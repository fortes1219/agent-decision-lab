//! One side of a round: wait for the model's turn, ask llama-server, report each step as one
//! NDJSON line. A side stops when the page goes away or its time runs out, which drops the request
//! to llama-server and frees its turn.

use crate::config::{Decision, Model};
use serde::Serialize;
use serde_json::{Value, json};
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::{Duration, Instant};
use tokio::sync::{Semaphore, mpsc};

/// One llama-server service and its queue: one request at a time, as it runs with `-np 1`.
pub struct Upstream {
    pub model: Model,
    turn: Arc<Semaphore>,
    waiting: AtomicUsize,
}

impl Upstream {
    pub fn new(model: Model) -> Upstream {
        Upstream {
            model,
            turn: Arc::new(Semaphore::new(1)),
            waiting: AtomicUsize::new(0),
        }
    }
}

/// What one side reports, in order: queued, started, then done or failed.
#[derive(Debug, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Line {
    Accepted {
        remaining: Option<u32>,
    },
    Queued {
        model: String,
    },
    Started {
        model: String,
        queued_ms: u64,
    },
    Done {
        model: String,
        raw: String,
        input_tokens: Option<u64>,
        output_tokens: Option<u64>,
        /// The output stopped at the sampling's `max_tokens`, so its JSON may be unfinished.
        truncated: bool,
        queued_ms: u64,
        infer_ms: u64,
    },
    Failed {
        model: String,
        reason: &'static str,
    },
}

impl Line {
    pub fn text(&self) -> String {
        serde_json::to_string(self).unwrap_or_default() + "\n"
    }
}

/// llama-server's answer: the raw output, the token counts, and whether the length limit cut it.
struct Answer {
    raw: String,
    input_tokens: Option<u64>,
    output_tokens: Option<u64>,
    truncated: bool,
}

async fn ask(
    client: &reqwest::Client,
    url: &str,
    decision: &Decision,
    prompt: &str,
) -> Result<Answer, &'static str> {
    let mut body = json!({
        "messages": [
            {"role": "system", "content": decision.system_prompt},
            {"role": "user", "content": prompt}
        ],
        "response_format": {"type": "json_schema", "json_schema": {"name": "decision", "schema": decision.schema}},
        "cache_prompt": true
    });
    if let Some(fields) = body.as_object_mut() {
        fields.extend(decision.sampling.clone());
    }
    let reply = client
        .post(format!("{url}/v1/chat/completions"))
        .json(&body)
        .send()
        .await;
    let reply = reply.map_err(|_| "offline")?;
    let reply: Value = reply
        .error_for_status()
        .map_err(|_| "upstream")?
        .json()
        .await
        .map_err(|_| "upstream")?;
    let raw = reply
        .pointer("/choices/0/message/content")
        .and_then(Value::as_str)
        .ok_or("upstream")?;
    Ok(Answer {
        raw: raw.to_owned(),
        input_tokens: reply
            .pointer("/usage/prompt_tokens")
            .and_then(Value::as_u64),
        output_tokens: reply
            .pointer("/usage/completion_tokens")
            .and_then(Value::as_u64),
        truncated: reply
            .pointer("/choices/0/finish_reason")
            .and_then(Value::as_str)
            == Some("length"),
    })
}

fn millis(duration: Duration) -> u64 {
    u64::try_from(duration.as_millis()).unwrap_or(u64::MAX)
}

/// Runs one side and sends its lines; returns when it is done, failed, or nobody is listening.
pub async fn run_side(
    upstream: Arc<Upstream>,
    client: reqwest::Client,
    decision: Arc<Decision>,
    prompt: String,
    timeout: Duration,
    lines: mpsc::Sender<String>,
) {
    let model = upstream.model.id.clone();
    let failed = |reason| {
        Line::Failed {
            model: model.clone(),
            reason,
        }
        .text()
    };
    let began = Instant::now();
    let work = async {
        let waiting = Waiting(&upstream.waiting);
        let turn = upstream.turn.clone().acquire_owned().await;
        drop(waiting);
        let _turn = turn.map_err(|_| "upstream")?;
        let queued_ms = millis(began.elapsed());
        let _ = lines
            .send(
                Line::Started {
                    model: model.clone(),
                    queued_ms,
                }
                .text(),
            )
            .await;
        let started = Instant::now();
        let answer = ask(&client, &upstream.model.url, &decision, &prompt).await?;
        let infer_ms = millis(started.elapsed());
        Ok(Line::Done {
            model: model.clone(),
            raw: answer.raw,
            input_tokens: answer.input_tokens,
            output_tokens: answer.output_tokens,
            truncated: answer.truncated,
            queued_ms,
            infer_ms,
        })
    };
    let outcome = tokio::select! {
        outcome = tokio::time::timeout(timeout, work) => outcome,
        () = lines.closed() => return,
    };
    let text = match outcome {
        Ok(Ok(line)) => line.text(),
        Ok(Err(reason)) => failed(reason),
        Err(_) => failed("timeout"),
    };
    let _ = lines.send(text).await;
}

/// A queue place, given back when the side gets its turn or stops waiting.
struct Waiting<'a>(&'a AtomicUsize);

impl Drop for Waiting<'_> {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::SeqCst);
    }
}

/// Takes a place in a model's queue before the round is counted; `false` when the queue is full.
pub fn enqueue(upstream: &Upstream, queue_max: usize) -> bool {
    let taken = upstream
        .waiting
        .fetch_update(Ordering::SeqCst, Ordering::SeqCst, |waiting| {
            (waiting < queue_max).then_some(waiting + 1)
        });
    taken.is_ok()
}

/// Gives back a queue place taken for a round that was then refused.
pub fn leave(upstream: &Upstream) {
    upstream.waiting.fetch_sub(1, Ordering::SeqCst);
}
