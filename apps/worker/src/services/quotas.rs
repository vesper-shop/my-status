use futures_util::future::join;
use protocol::{Balance, Quota, QuotaPeriod};
use serde::Deserialize;
use worker::{Env, Error, Result, console_error};

use crate::{ai, clock};

#[derive(Deserialize)]
struct OpencodeGo {
    usage: OpencodeUsage,
}

#[derive(Deserialize)]
struct OpencodeUsage {
    rolling: OpencodeWindow,
    weekly: OpencodeWindow,
    monthly: OpencodeWindow,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct OpencodeWindow {
    percent: f64,
    resets_at: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CommandCode {
    window_limits: CommandCodeLimits,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CommandCodeLimits {
    five_hour: Option<CommandCodeWindow>,
    weekly: Option<CommandCodeWindow>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CommandCodeWindow {
    used: f64,
    cap: f64,
    reset_at: i64,
}

#[derive(Deserialize)]
struct Deepseek {
    balance_infos: Vec<DeepseekBalance>,
}

#[derive(Deserialize)]
struct DeepseekBalance {
    currency: String,
    total_balance: String,
}

/// OpenCode Go and Command Code.
pub async fn plans(env: &Env) -> (Option<Vec<Quota>>, Option<Vec<Quota>>) {
    let (opencode_go, command_code) = join(opencode_go(env), command_code(env)).await;
    (known("OpenCode Go", opencode_go), known("Command Code", command_code))
}

fn known<T>(service: &str, answer: Result<T>) -> Option<T> {
    answer.inspect_err(|error| console_error!("{service} quota: {error}")).ok()
}

async fn opencode_go(env: &Env) -> Result<Vec<Quota>> {
    let OpencodeGo { usage } = ai::provider(env, "custom-opencode", "usage").await?;
    [
        (QuotaPeriod::FiveHours, usage.rolling),
        (QuotaPeriod::Week, usage.weekly),
        (QuotaPeriod::Month, usage.monthly),
    ]
    .into_iter()
    .map(|(period, window)| {
        let resets_at = clock::parse(&window.resets_at)?;
        Ok(Quota { period, percent_left: percent_left(window.percent), resets_at: Some(resets_at) })
    })
    .collect()
}

async fn command_code(env: &Env) -> Result<Vec<Quota>> {
    let CommandCode { window_limits } =
        ai::provider(env, "custom-commandcode-api", "billing/credits").await?;
    Ok(command_code_quotas(window_limits))
}

pub async fn balance(env: &Env) -> Result<Vec<Balance>> {
    let Deepseek { balance_infos } = ai::provider(env, "deepseek", "user/balance").await?;
    balances(balance_infos).ok_or_else(|| Error::RustError("unexpected balance".into()))
}

fn command_code_quotas(limits: CommandCodeLimits) -> Vec<Quota> {
    [(QuotaPeriod::FiveHours, limits.five_hour), (QuotaPeriod::Week, limits.weekly)]
        .into_iter()
        .filter_map(|(period, window)| {
            let window = window.filter(|window| window.cap > 0.0)?;
            let percent_left = percent_left(window.used / window.cap * 100.0);
            let resets_at = Some(window.reset_at).filter(|at| *at > 0);
            Some(Quota { period, percent_left, resets_at })
        })
        .collect()
}

fn balances(infos: Vec<DeepseekBalance>) -> Option<Vec<Balance>> {
    infos
        .into_iter()
        .map(|info| {
            let amount = info.total_balance.parse().ok().filter(|amount: &f64| amount.is_finite())?;
            Some(Balance { currency: info.currency, amount })
        })
        .collect()
}

fn percent_left(used: f64) -> u32 {
    (100.0 - used).clamp(0.0, 100.0).floor() as u32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn remaining_percent() {
        assert_eq!([12.5, 0.0, 100.0, 130.0].map(percent_left), [87, 100, 0, 0]);
    }

    #[test]
    fn command_code_windows() {
        let limits = |json: &str| serde_json::from_str::<CommandCode>(json).unwrap().window_limits;
        let used = limits(
            r#"{"windowLimits":{"limited":true,"fiveHour":{"used":3.5,"cap":14,"resetAt":5},"weekly":{"used":35,"cap":35,"resetAt":0}}}"#,
        );
        assert_eq!(
            command_code_quotas(used),
            [
                Quota { period: QuotaPeriod::FiveHours, percent_left: 75, resets_at: Some(5) },
                Quota { period: QuotaPeriod::Week, percent_left: 0, resets_at: None },
            ]
        );
        let unlimited = limits(r#"{"windowLimits":{"limited":false,"fiveHour":null,"weekly":null}}"#);
        assert_eq!(command_code_quotas(unlimited), []);
    }

    #[test]
    fn deepseek_balances() {
        let info = |amount: &str| {
            balances(vec![DeepseekBalance { currency: "CNY".into(), total_balance: amount.into() }])
        };
        assert_eq!(info("110.05"), Some(vec![Balance { currency: "CNY".into(), amount: 110.05 }]));
        for amount in ["", "NaN", "much"] {
            assert_eq!(info(amount), None, "{amount}");
        }
    }
}
