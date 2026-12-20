//! The gateway's routes: the invite link, the session, one round of the live comparison, and the
//! built page for every other path.

use crate::access::{Access, Refusal};
use crate::config::{Config, Decision};
use crate::decide::{Line, Upstream, enqueue, leave, run_side};
use axum::body::Body;
use axum::extract::{Path, Request, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tokio::sync::mpsc;
use tokio_stream::wrappers::ReceiverStream;
use tower_http::services::{ServeDir, ServeFile};

const SESSION_COOKIE: &str = "adl_session";
/// Why the last invite link did not work, read once by `GET /api/session`.
const INVITE_COOKIE: &str = "adl_invite";
/// Where an invite link sends the reader: the analysis screen, with the live comparison on it.
const LANDING: &str = "/#analysis";
const HEALTH_TIMEOUT: Duration = Duration::from_secs(1);
/// Up to the two sides' four lines each, plus the first, wait without blocking a side.
const LINE_BUFFER: usize = 16;

pub struct App {
    pub config: Config,
    pub access: Access,
    pub upstreams: Vec<Arc<Upstream>>,
    pub decision: Arc<Decision>,
    pub client: reqwest::Client,
}

impl App {
    pub fn new(config: Config, decision: Decision, master_sha256: Option<String>) -> App {
        let access = Access::new(
            config.invites.clone(),
            master_sha256,
            config.daily_limit,
            config.max_sessions,
            config.session_idle_s,
        );
        let upstreams = config
            .models
            .iter()
            .cloned()
            .map(|model| Arc::new(Upstream::new(model)))
            .collect();
        App {
            config,
            access,
            upstreams,
            decision: Arc::new(decision),
            client: reqwest::Client::new(),
        }
    }
}

fn now() -> i64 {
    let since = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    i64::try_from(since.as_secs()).unwrap_or(i64::MAX)
}

fn cookie<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    let all = headers
        .get_all(header::COOKIE)
        .into_iter()
        .filter_map(|value| value.to_str().ok());
    all.flat_map(|line| line.split(';'))
        .find_map(|pair| pair.trim().strip_prefix(name)?.strip_prefix('='))
}

fn set_cookie(app: &App, name: &str, value: &str, max_age_s: u64) -> HeaderValue {
    let secure = if app.config.secure_cookie {
        "; Secure"
    } else {
        ""
    };
    let text =
        format!("{name}={value}; Path=/; HttpOnly; SameSite=Strict; Max-Age={max_age_s}{secure}");
    HeaderValue::from_str(&text).unwrap_or(HeaderValue::from_static(""))
}

/// `/invite/<token>`: exchanges the key for a session cookie, then sends the reader to a clean address.
async fn invite(State(app): State<Arc<App>>, Path(token): Path<String>) -> Response {
    const SESSION_DAYS_S: u64 = 30 * 86_400;
    const NOTE_S: u64 = 60;
    let cookie = match app.access.open(&token, now()) {
        Ok(session) => set_cookie(&app, SESSION_COOKIE, &session, SESSION_DAYS_S),
        Err(refusal) => set_cookie(&app, INVITE_COOKIE, refusal.state(), NOTE_S),
    };
    let mut response = (StatusCode::SEE_OTHER, [(header::LOCATION, LANDING)]).into_response();
    response.headers_mut().append(header::SET_COOKIE, cookie);
    response
}

/// Whether at least one model answers; a model that does not fails on its own side, with a retry.
async fn online(app: &App) -> bool {
    let checks = app.upstreams.iter().map(|upstream| {
        let request = app
            .client
            .get(format!("{}/health", upstream.model.url))
            .timeout(HEALTH_TIMEOUT)
            .send();
        async move { request.await.is_ok_and(|reply| reply.status().is_success()) }
    });
    let mut any = false;
    for check in checks {
        any |= check.await;
    }
    any
}

/// The live comparison's standing for this reader: ready with what is left today, or why not.
async fn session(State(app): State<Arc<App>>, headers: HeaderMap) -> Response {
    let note = cookie(&headers, INVITE_COOKIE).and_then(Refusal::from_state);
    let standing = cookie(&headers, SESSION_COOKIE).map(|id| app.access.status(id, now()));
    let body = match (standing, note) {
        (Some(Ok(remaining)), _) => json!({
            "state": "ready",
            "remaining": remaining,
            "online": online(&app).await,
            "models": app.config.models.iter().map(|model| json!({"id": model.id, "label": model.label})).collect::<Vec<_>>(),
            "max_input_chars": app.config.max_input_chars
        }),
        (_, Some(refusal)) | (Some(Err(refusal)), None) => json!({"state": refusal.state()}),
        (None, None) => json!({"state": Refusal::None.state()}),
    };
    let mut response = Json(body).into_response();
    if note.is_some() {
        response
            .headers_mut()
            .append(header::SET_COOKIE, set_cookie(&app, INVITE_COOKIE, "", 0));
    }
    response
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Side {
    model: String,
    prompt: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Round {
    sides: Vec<Side>,
}

fn refused(refusal: Refusal) -> Response {
    let status = match refusal {
        Refusal::Quota | Refusal::SessionsFull => StatusCode::TOO_MANY_REQUESTS,
        Refusal::Revoked | Refusal::Expired => StatusCode::FORBIDDEN,
        Refusal::None | Refusal::Invalid => StatusCode::UNAUTHORIZED,
    };
    (status, Json(json!({"state": refusal.state()}))).into_response()
}

/// Checks a round's sides: one or two, each a different model, each with a question within the limit.
fn sides_of(app: &App, round: Round) -> Result<Vec<(Arc<Upstream>, String)>, StatusCode> {
    let count_ok = (1..=app.upstreams.len()).contains(&round.sides.len());
    let distinct = round
        .sides
        .first()
        .zip(round.sides.get(1))
        .is_none_or(|(one, two)| one.model != two.model);
    if !count_ok || !distinct {
        return Err(StatusCode::BAD_REQUEST);
    }
    round
        .sides
        .into_iter()
        .map(|side| {
            let upstream = app
                .upstreams
                .iter()
                .find(|upstream| upstream.model.id == side.model);
            let upstream = upstream.ok_or(StatusCode::BAD_REQUEST)?;
            let length = side.prompt.trim().chars().count();
            if length == 0 {
                return Err(StatusCode::BAD_REQUEST);
            }
            (length <= app.config.max_input_chars)
                .then(|| (upstream.clone(), side.prompt))
                .ok_or(StatusCode::PAYLOAD_TOO_LARGE)
        })
        .collect()
}

/// One round: each side queues on its own model and reports as an NDJSON line the moment it moves.
/// A round turned away before queueing is not counted.
async fn decide(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Json(round): Json<Round>,
) -> Response {
    let session = cookie(&headers, SESSION_COOKIE)
        .unwrap_or_default()
        .to_owned();
    if let Err(refusal) = app.access.status(&session, now()) {
        return refused(refusal);
    }
    let sides = match sides_of(&app, round) {
        Ok(sides) => sides,
        Err(status) => return status.into_response(),
    };
    let queued: Vec<&Arc<Upstream>> = sides
        .iter()
        .map(|(upstream, _)| upstream)
        .take_while(|upstream| enqueue(upstream, app.config.queue_max))
        .collect();
    let give_back = || queued.iter().for_each(|upstream| leave(upstream));
    if queued.len() < sides.len() {
        give_back();
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(json!({"state": "busy"})),
        )
            .into_response();
    }
    let remaining = match app.access.charge(&session, now()) {
        Ok(remaining) => remaining,
        Err(refusal) => {
            give_back();
            return refused(refusal);
        }
    };
    let (sender, receiver) = mpsc::channel(LINE_BUFFER);
    let _ = sender.try_send(Line::Accepted { remaining }.text());
    for (upstream, prompt) in sides {
        let _ = sender.try_send(
            Line::Queued {
                model: upstream.model.id.clone(),
            }
            .text(),
        );
        let timeout = Duration::from_secs(app.config.timeout_s);
        tokio::spawn(run_side(
            upstream,
            app.client.clone(),
            app.decision.clone(),
            prompt,
            timeout,
            sender.clone(),
        ));
    }
    let stream = tokio_stream::StreamExt::map(
        ReceiverStream::new(receiver),
        Ok::<_, std::convert::Infallible>,
    );
    (
        [
            (header::CONTENT_TYPE, "application/x-ndjson"),
            (header::CACHE_CONTROL, "no-store"),
        ],
        Body::from_stream(stream),
    )
        .into_response()
}

/// The path as the log writes it: an invite link's key is never written.
fn logged_path(path: &str) -> &str {
    if path.starts_with("/invite/") {
        "/invite/{token}"
    } else {
        path
    }
}

/// One log line per request: method, path without the query, status and time. No body, no cookie.
async fn log(request: Request, next: Next) -> Response {
    let method = request.method().clone();
    let path = logged_path(request.uri().path()).to_owned();
    let began = Instant::now();
    let response = next.run(request).await;
    println!(
        "{method} {path} {} {}ms",
        response.status().as_u16(),
        began.elapsed().as_millis()
    );
    response
}

pub fn router(app: Arc<App>) -> Router {
    let index = ServeFile::new(app.config.static_dir.join("index.html"));
    let page = ServeDir::new(&app.config.static_dir).not_found_service(index);
    Router::new()
        .route("/invite/{token}", get(invite))
        .route("/api/session", get(session))
        .route("/api/decide", post(decide))
        .fallback_service(page)
        .with_state(app)
        .layer(middleware::from_fn(log))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::access::sha256_hex;
    use crate::config::{Invite, Model};
    use axum::http::Request;
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    fn app() -> Router {
        let model = |id: &str| Model {
            id: id.into(),
            label: id.into(),
            url: "http://127.0.0.1:9".into(),
        };
        let config = Config {
            listen: "127.0.0.1:0".into(),
            static_dir: "dist".into(),
            decision_file: "decision.json".into(),
            models: vec![model("base"), model("ft")],
            invites: vec![Invite {
                name: "example".into(),
                sha256: sha256_hex("good-key"),
                expires_on: "2999-12-31".into(),
                revoked: false,
            }],
            daily_limit: 200,
            max_sessions: 5,
            session_idle_s: 1800,
            queue_max: 4,
            timeout_s: 1,
            max_input_chars: 200,
            secure_cookie: false,
        };
        let decision = Decision {
            system_prompt: String::new(),
            schema: json!({}),
            sampling: Default::default(),
        };
        router(Arc::new(App::new(config, decision, None)))
    }

    async fn state_of(app: &Router, cookie: Option<&str>) -> String {
        let request = Request::get("/api/session");
        let request = cookie.into_iter().fold(request, |request, cookie| {
            request.header(header::COOKIE, cookie)
        });
        let response = app
            .clone()
            .oneshot(request.body(Body::empty()).expect("a request"))
            .await
            .expect("a reply");
        let body = response
            .into_body()
            .collect()
            .await
            .expect("a body")
            .to_bytes();
        let body: serde_json::Value = serde_json::from_slice(&body).expect("json");
        body["state"].as_str().unwrap_or_default().to_owned()
    }

    async fn open(app: &Router, key: &str) -> String {
        let request = Request::get(format!("/invite/{key}"))
            .body(Body::empty())
            .expect("a request");
        let response = app.clone().oneshot(request).await.expect("a reply");
        assert_eq!(response.status(), StatusCode::SEE_OTHER);
        assert_eq!(response.headers()[header::LOCATION], LANDING);
        let cookie = response.headers()[header::SET_COOKIE]
            .to_str()
            .expect("text")
            .to_owned();
        assert!(cookie.contains("HttpOnly"));
        assert!(!cookie.contains(key));
        cookie.split(';').next().unwrap_or_default().to_owned()
    }

    #[tokio::test]
    async fn an_invite_link_becomes_a_cookie_and_a_wrong_one_says_why_once() {
        let app = app();
        assert_eq!(state_of(&app, None).await, "none");
        let good = open(&app, "good-key").await;
        assert_eq!(state_of(&app, Some(&good)).await, "ready");
        let wrong = open(&app, "wrong-key").await;
        assert_eq!(state_of(&app, Some(&wrong)).await, "invalid");
        let round = Request::post("/api/decide")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(
                r#"{"sides":[{"model":"base","prompt":"台積電股價"}]}"#,
            ))
            .expect("a request");
        let response = app.clone().oneshot(round).await.expect("a reply");
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
        assert_eq!(logged_path("/invite/good-key"), "/invite/{token}");
    }
}
