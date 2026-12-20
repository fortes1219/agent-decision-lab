//! The demo's gateway: serves the built page and `/api`, checks invites, counts each invite's
//! daily rounds, and queues each round on the two llama-server services.

mod access;
mod config;
mod decide;
mod routes;

use config::{Config, Decision};
use std::path::PathBuf;
use std::sync::Arc;

/// The environment variable holding the SHA-256 of the master key; unset means there is none.
const MASTER_ENV: &str = "ADL_MASTER_KEY_SHA256";
/// The environment variable naming the settings file.
const CONFIG_ENV: &str = "ADL_CONFIG";

#[tokio::main]
async fn main() -> Result<(), String> {
    let config_path =
        PathBuf::from(std::env::var(CONFIG_ENV).unwrap_or_else(|_| "config.json".into()));
    let config = Config::load(&config_path)?;
    let decision = Decision::load(&config.decision_file)?;
    let master = std::env::var(MASTER_ENV)
        .ok()
        .filter(|hash| !hash.is_empty());
    let listener = tokio::net::TcpListener::bind(&config.listen)
        .await
        .map_err(|error| error.to_string())?;
    println!("listening on {}", config.listen);
    let app = routes::router(Arc::new(routes::App::new(config, decision, master)));
    axum::serve(listener, app)
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
        .map_err(|error| error.to_string())
}
