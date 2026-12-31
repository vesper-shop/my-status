use protocol::{Quota, QuotaPeriod};
use serde::Deserialize;
use serde_json::json;

use super::{percent_left, programs::Programs};
use crate::Result;

const HOUR: u32 = 60;
const DAY: u32 = 24 * HOUR;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Limits {
    rate_limits: Windows,
}

#[derive(Deserialize)]
struct Windows {
    primary: Option<Window>,
    secondary: Option<Window>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Window {
    used_percent: f64,
    window_duration_mins: u32,
    /// Unix seconds.
    resets_at: Option<i64>,
}

pub fn quotas(programs: &Programs) -> Result<Vec<Quota>> {
    let client = json!({ "name": "my-status", "title": "my-status", "version": env!("CARGO_PKG_VERSION") });
    let Limits { rate_limits: Windows { primary, secondary } } = programs.ask(
        "codex",
        &["app-server", "--stdio"],
        &[
            json!({ "id": 1, "method": "initialize", "params": { "clientInfo": client } }),
            json!({ "method": "initialized" }),
            json!({ "id": 2, "method": "account/rateLimits/read" }),
        ],
    )?;
    let windows = [primary, secondary].into_iter().flatten();
    windows
        .map(|window| {
            Ok(Quota {
                period: period(window.window_duration_mins)?,
                percent_left: percent_left(window.used_percent),
                resets_at: window.resets_at.map(|seconds| seconds * 1000),
            })
        })
        .collect()
}

fn period(minutes: u32) -> Result<QuotaPeriod> {
    if minutes == 5 * HOUR {
        Ok(QuotaPeriod::FiveHours)
    } else if minutes == 7 * DAY {
        Ok(QuotaPeriod::Week)
    } else if (28 * DAY..=31 * DAY).contains(&minutes) {
        Ok(QuotaPeriod::Month)
    } else {
        Err(format!("unexpected window of {minutes} minutes").into())
    }
}
