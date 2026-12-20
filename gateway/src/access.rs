//! Invites, sessions and the daily count, all in memory (spec section 6): a restart clears the
//! day's count and the sessions, never extends an expiry.

use crate::config::{Invite, day_of, taipei_day};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::sync::Mutex;

/// Why a key or a request is turned away; the page shows one sentence for each.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Refusal {
    None,
    Invalid,
    Revoked,
    Expired,
    SessionsFull,
    Quota,
}

impl Refusal {
    pub fn state(self) -> &'static str {
        match self {
            Refusal::None => "none",
            Refusal::Invalid => "invalid",
            Refusal::Revoked => "revoked",
            Refusal::Expired => "expired",
            Refusal::SessionsFull => "sessions_full",
            Refusal::Quota => "quota",
        }
    }

    pub fn from_state(state: &str) -> Option<Refusal> {
        [
            Refusal::Invalid,
            Refusal::Revoked,
            Refusal::Expired,
            Refusal::SessionsFull,
        ]
        .into_iter()
        .find(|refusal| refusal.state() == state)
    }
}

/// Who a session belongs to: an invite by its place in the settings, or the master key.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Holder {
    Invite(usize),
    Master,
}

struct Session {
    holder: Holder,
    last_seen: i64,
}

#[derive(Default)]
struct State {
    sessions: HashMap<String, Session>,
    /// Requests counted today per invite: the Taipei day, then the count.
    used: HashMap<usize, (i64, u32)>,
}

pub struct Access {
    invites: Vec<Invite>,
    master_sha256: Option<String>,
    daily_limit: u32,
    max_sessions: usize,
    session_idle_s: i64,
    state: Mutex<State>,
}

pub fn sha256_hex(text: &str) -> String {
    hex::encode(Sha256::digest(text.as_bytes()))
}

impl Access {
    pub fn new(
        invites: Vec<Invite>,
        master_sha256: Option<String>,
        daily_limit: u32,
        max_sessions: usize,
        session_idle_s: u64,
    ) -> Access {
        Access {
            invites,
            master_sha256,
            daily_limit,
            max_sessions,
            session_idle_s: i64::try_from(session_idle_s).unwrap_or(i64::MAX),
            state: Mutex::new(State::default()),
        }
    }

    fn state(&self) -> std::sync::MutexGuard<'_, State> {
        self.state
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// Whether a holder may still use the service on a day, before counting anything.
    fn usable(&self, holder: Holder, now: i64) -> Result<(), Refusal> {
        let Holder::Invite(place) = holder else {
            return Ok(());
        };
        let invite = &self.invites[place];
        if invite.revoked {
            return Err(Refusal::Revoked);
        }
        let last_day = day_of(&invite.expires_on).ok_or(Refusal::Expired)?;
        (taipei_day(now) <= last_day)
            .then_some(())
            .ok_or(Refusal::Expired)
    }

    /// Exchanges a key for a new session id.
    pub fn open(&self, key: &str, now: i64) -> Result<String, Refusal> {
        let hash = sha256_hex(key);
        let master = self.master_sha256.as_deref() == Some(hash.as_str());
        let holder = match self.invites.iter().position(|invite| invite.sha256 == hash) {
            _ if master => Holder::Master,
            Some(place) => Holder::Invite(place),
            None => return Err(Refusal::Invalid),
        };
        self.usable(holder, now)?;
        let mut state = self.state();
        let idle = self.session_idle_s;
        state
            .sessions
            .retain(|_, session| now - session.last_seen < idle);
        let active = state
            .sessions
            .values()
            .filter(|session| session.holder == holder)
            .count();
        if holder != Holder::Master && active >= self.max_sessions {
            return Err(Refusal::SessionsFull);
        }
        let id = uuid::Uuid::new_v4().to_string();
        state.sessions.insert(
            id.clone(),
            Session {
                holder,
                last_seen: now,
            },
        );
        Ok(id)
    }

    /// What is left today for a session's holder: `None` means no limit.
    fn remaining(&self, state: &State, holder: Holder, now: i64) -> Option<u32> {
        let Holder::Invite(place) = holder else {
            return None;
        };
        let today = taipei_day(now);
        let used = state
            .used
            .get(&place)
            .filter(|(day, _)| *day == today)
            .map_or(0, |(_, count)| *count);
        Some(self.daily_limit.saturating_sub(used))
    }

    fn holder(&self, state: &mut State, session: &str, now: i64) -> Result<Holder, Refusal> {
        let found = state
            .sessions
            .get_mut(session)
            .filter(|found| now - found.last_seen < self.session_idle_s);
        let found = found.ok_or(Refusal::None)?;
        found.last_seen = now;
        let holder = found.holder;
        self.usable(holder, now)?;
        Ok(holder)
    }

    /// A session's standing: what is left today, or why it cannot be used.
    pub fn status(&self, session: &str, now: i64) -> Result<Option<u32>, Refusal> {
        let mut state = self.state();
        let holder = self.holder(&mut state, session, now)?;
        Ok(self.remaining(&state, holder, now))
    }

    /// Counts one accepted round and returns what is left.
    pub fn charge(&self, session: &str, now: i64) -> Result<Option<u32>, Refusal> {
        let mut state = self.state();
        let holder = self.holder(&mut state, session, now)?;
        let left = self.remaining(&state, holder, now);
        let Holder::Invite(place) = holder else {
            return Ok(None);
        };
        if left == Some(0) {
            return Err(Refusal::Quota);
        }
        let today = taipei_day(now);
        let entry = state.used.entry(place).or_insert((today, 0));
        *entry = (today, if entry.0 == today { entry.1 + 1 } else { 1 });
        Ok(left.map(|left| left - 1))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::DAY_S;

    const KEY: &str = "invite-key";
    /// 2027-01-10 12:00 in Taipei.
    const NOON: i64 = 1_799_553_600;

    fn access(limit: u32, sessions: usize) -> Access {
        let invite = Invite {
            name: "example".into(),
            sha256: sha256_hex(KEY),
            expires_on: "2027-01-10".into(),
            revoked: false,
        };
        Access::new(
            vec![invite],
            Some(sha256_hex("master")),
            limit,
            sessions,
            1800,
        )
    }

    #[test]
    fn a_key_opens_a_session_that_counts_down_and_stops_at_the_limit() {
        let access = access(2, 5);
        assert_eq!(access.open("wrong", NOON), Err(Refusal::Invalid));
        let session = access.open(KEY, NOON).expect("the invite opens a session");
        assert_eq!(access.status(&session, NOON), Ok(Some(2)));
        assert_eq!(access.charge(&session, NOON), Ok(Some(1)));
        assert_eq!(access.charge(&session, NOON), Ok(Some(0)));
        assert_eq!(access.charge(&session, NOON), Err(Refusal::Quota));
        assert_eq!(access.status("unknown", NOON), Err(Refusal::None));
    }

    #[test]
    fn the_count_resets_at_taipei_midnight_and_the_key_ends_after_its_last_day() {
        let access = access(1, 5);
        let session = access
            .open(KEY, NOON - DAY_S)
            .expect("the invite opens a session");
        assert_eq!(access.charge(&session, NOON - DAY_S), Ok(Some(0)));
        let next = access
            .open(KEY, NOON)
            .expect("the invite still opens a session");
        assert_eq!(access.status(&next, NOON), Ok(Some(1)));
        assert_eq!(access.open(KEY, NOON + DAY_S), Err(Refusal::Expired));
    }

    #[test]
    fn an_invite_holds_at_most_its_sessions_and_the_master_key_has_no_limits() {
        let access = access(1, 1);
        access.open(KEY, NOON).expect("the first session opens");
        assert_eq!(access.open(KEY, NOON), Err(Refusal::SessionsFull));
        let master = access
            .open("master", NOON)
            .expect("the master key opens a session");
        assert_eq!(access.charge(&master, NOON), Ok(None));
        assert_eq!(access.charge(&master, NOON), Ok(None));
    }
}
