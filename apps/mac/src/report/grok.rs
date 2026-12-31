use protocol::{Quota, QuotaPeriod};
use serde::Deserialize;
use serde_json::json;

use super::{claude::parse_time, percent_left, programs::Programs};
use crate::Result;

#[derive(Deserialize)]
struct Billing {
    config: Plan,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Plan {
    credit_usage_percent: Option<f64>,
    is_unified_billing_user: Option<bool>,
    current_period: Period,
}

#[derive(Deserialize)]
struct Period {
    r#type: PeriodType,
    end: String,
}

#[derive(Deserialize)]
enum PeriodType {
    #[serde(rename = "USAGE_PERIOD_TYPE_WEEKLY")]
    Weekly,
    #[serde(rename = "USAGE_PERIOD_TYPE_MONTHLY")]
    Monthly,
}

pub fn quotas(programs: &Programs) -> Result<Vec<Quota>> {
    let Billing { config } = programs.ask(
        "grok",
        &["agent", "stdio"],
        &[
            json!({
                "jsonrpc": "2.0", "id": 1, "method": "initialize",
                "params": { "protocolVersion": 1, "clientCapabilities": {} }
            }),
            json!({ "jsonrpc": "2.0", "id": 2, "method": "_x.ai/billing", "params": {} }),
        ],
    )?;
    // Grok leaves out a zero.
    let used = match (config.credit_usage_percent, config.is_unified_billing_user) {
        (Some(percent), _) => percent,
        (None, Some(true)) => 0.0,
        _ => return Err("the plan has no quota".into()),
    };
    let period = match config.current_period.r#type {
        PeriodType::Weekly => QuotaPeriod::Week,
        PeriodType::Monthly => QuotaPeriod::Month,
    };
    let resets_at = Some(parse_time(&config.current_period.end)?);
    Ok(vec![Quota { period, percent_left: percent_left(used), resets_at }])
}
