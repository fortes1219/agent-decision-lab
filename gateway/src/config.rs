//! The settings file and the decision file, both read once at start.

use serde::Deserialize;
use serde_json::Value;
use std::path::{Path, PathBuf};

/// One llama-server service on the internal network.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Model {
    /// `base` or `ft`: the page shows `base` on the left.
    pub id: String,
    /// What the page calls it, such as the GGUF file and its quantization.
    pub label: String,
    pub url: String,
}

/// One invited company: only the SHA-256 of its key is kept.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Invite {
    pub name: String,
    pub sha256: String,
    /// The last day the key works, in Taipei time, as `YYYY-MM-DD`.
    pub expires_on: String,
    #[serde(default)]
    pub revoked: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Config {
    pub listen: String,
    pub static_dir: PathBuf,
    pub decision_file: PathBuf,
    pub models: Vec<Model>,
    pub invites: Vec<Invite>,
    pub daily_limit: u32,
    pub max_sessions: usize,
    pub session_idle_s: u64,
    /// Requests waiting for one model before new ones are turned away.
    pub queue_max: usize,
    /// Queue and inference together, per side.
    pub timeout_s: u64,
    pub max_input_chars: usize,
    pub secure_cookie: bool,
}

/// The system prompt, the decoding schema and the sampling settings, exported from the Python code
/// so the live comparison sends what the evaluation sent.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Decision {
    pub system_prompt: String,
    pub schema: Value,
    pub sampling: serde_json::Map<String, Value>,
}

fn read_json<T: for<'de> Deserialize<'de>>(path: &Path) -> Result<T, String> {
    let text =
        std::fs::read_to_string(path).map_err(|error| format!("{}: {error}", path.display()))?;
    serde_json::from_str(&text).map_err(|error| format!("{}: {error}", path.display()))
}

impl Config {
    pub fn load(path: &Path) -> Result<Config, String> {
        let config: Config = read_json(path)?;
        let ids: Vec<&str> = config
            .models
            .iter()
            .map(|model| model.id.as_str())
            .collect();
        if ids != ["base", "ft"] {
            return Err(format!("{}: models must be base, then ft", path.display()));
        }
        if let Some(invite) = config
            .invites
            .iter()
            .find(|invite| !is_sha256(&invite.sha256))
        {
            return Err(format!(
                "{}: invite {} needs the SHA-256 of its key, 64 lowercase hex digits",
                path.display(),
                invite.name
            ));
        }
        if let Some(invite) = config
            .invites
            .iter()
            .find(|invite| day_of(&invite.expires_on).is_none())
        {
            return Err(format!(
                "{}: invite {} has no YYYY-MM-DD expires_on",
                path.display(),
                invite.name
            ));
        }
        Ok(config)
    }
}

impl Decision {
    pub fn load(path: &Path) -> Result<Decision, String> {
        read_json(path)
    }
}

/// A SHA-256 as `sha256_hex` writes it: 64 lowercase hex digits.
pub fn is_sha256(text: &str) -> bool {
    const HEX_DIGITS: usize = 64;
    text.len() == HEX_DIGITS
        && text
            .bytes()
            .all(|byte| matches!(byte, b'0'..=b'9' | b'a'..=b'f'))
}

/// Days since 1970-01-01 for a `YYYY-MM-DD` date (H. Hinnant's days_from_civil).
pub fn day_of(date: &str) -> Option<i64> {
    let mut parts = date.splitn(3, '-').map(|part| part.parse::<i64>().ok());
    let (year, month, day) = (parts.next()??, parts.next()??, parts.next()??);
    let valid = (1..=12).contains(&month) && (1..=31).contains(&day);
    valid.then(|| {
        let year = if month <= 2 { year - 1 } else { year };
        let era = year.div_euclid(400);
        let year_of_era = year - era * 400;
        let shifted_month = (month + 9) % 12;
        let day_of_year = (153 * shifted_month + 2) / 5 + day - 1;
        let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
        era * 146_097 + day_of_era - 719_468
    })
}

/// Taipei is UTC+8 all year, so its day is a fixed offset from UTC.
pub const TAIPEI_OFFSET_S: i64 = 8 * 3600;
pub const DAY_S: i64 = 86_400;

/// The day in Taipei for a moment in Unix seconds.
pub fn taipei_day(unix_s: i64) -> i64 {
    (unix_s + TAIPEI_OFFSET_S).div_euclid(DAY_S)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_shipped_settings_and_decision_files_load() {
        let config =
            Config::load(Path::new("config.example.json")).expect("the example settings load");
        let decision = Decision::load(&config.decision_file).expect("the decision file loads");
        assert!(
            config.invites.is_empty(),
            "the example settings hold no working invite"
        );
        assert!(decision.system_prompt.contains("tool_calls"));
        assert_eq!(decision.sampling.get("temperature"), Some(&Value::from(0)));
        assert_eq!(day_of("1970-01-01"), Some(0));
        assert_eq!(taipei_day(DAY_S - TAIPEI_OFFSET_S), 1);
    }
}
