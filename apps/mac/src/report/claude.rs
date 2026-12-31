use std::process::Command;

use objc2_foundation::{NSISO8601DateFormatter, NSString};
use protocol::{Quota, QuotaPeriod};
use serde::Deserialize;
use ureq::Agent;

use super::percent_left;
use crate::Result;

const USAGE: &str = "https://api.anthropic.com/api/oauth/usage";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Credentials {
    claude_ai_oauth: Session,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Session {
    access_token: String,
}

#[derive(Deserialize)]
struct Usage {
    five_hour: Option<Window>,
    seven_day: Option<Window>,
}

#[derive(Deserialize)]
struct Window {
    utilization: f64,
    resets_at: Option<String>,
}

// The session belongs to Claude Code, which also renews it. Here it is only read.
pub fn quotas(agent: &Agent) -> Result<Vec<Quota>> {
    let output = Command::new("/usr/bin/security")
        .args(["find-generic-password", "-s", "Claude Code-credentials", "-w"])
        .output()?;
    if !output.status.success() {
        return Err("Claude Code is not signed in".into());
    }
    // The error of the parser could quote the session.
    let Credentials { claude_ai_oauth: session } =
        serde_json::from_slice(&output.stdout).map_err(|_| "Claude Code has no session of a plan")?;
    let request = agent
        .get(USAGE)
        .header("authorization", format!("Bearer {}", session.access_token))
        .header("anthropic-beta", "oauth-2025-04-20");
    let Usage { five_hour, seven_day } = request.call()?.body_mut().read_json()?;
    [(QuotaPeriod::FiveHours, five_hour), (QuotaPeriod::Week, seven_day)]
        .into_iter()
        .filter_map(|(period, window)| Some((period, window?)))
        .map(|(period, window)| {
            let resets_at = window.resets_at.as_deref().map(parse_time).transpose()?;
            Ok(Quota { period, percent_left: percent_left(window.utilization), resets_at })
        })
        .collect()
}

/// Unix milliseconds.
pub fn parse_time(text: &str) -> Result<i64> {
    // The formatter takes either always a fraction or never one.
    let (seconds, rest) = text.split_at_checked(19).ok_or("unexpected time")?;
    let zone = rest.trim_start_matches(|character: char| character == '.' || character.is_ascii_digit());
    let date = NSISO8601DateFormatter::new()
        .dateFromString(&NSString::from_str(&format!("{seconds}{zone}")))
        .ok_or("unexpected time")?;
    Ok((date.timeIntervalSince1970() * 1000.0) as i64)
}
