//! What the Mac looks up for the page: coding agents, weather, GitHub and to-dos.

use futures_util::future::try_join3;
use protocol::{ContributionDay, Quota, Report, Section, Todo, Weather};
use worker::{Request, Result};

use crate::{
    answer::{Reply, body, done, private, public, unprocessable},
    clock,
    routes::Context,
    store::Store,
};

const LIMIT: usize = 64 * 1024;
const WEATHER_AGE: i64 = 3 * 3_600_000;

pub async fn put(mut req: Request, ctx: Context) -> Reply {
    let report: Report = body(&mut req, LIMIT).await?;
    report.check().map_err(unprocessable)?;
    Store::new(&ctx.env)?.set_report(&report, clock::now()).await?;
    done()
}

/// Claude, Codex and Grok.
pub async fn agents(store: &Store) -> Result<[Option<Vec<Quota>>; 3]> {
    let (claude, codex, grok) =
        try_join3(store.report("claude", 0), store.report("codex", 0), store.report("grok", 0)).await?;
    let now = clock::now();
    Ok([claude, codex, grok].map(|quotas| current(quotas?, now)))
}

// While the Mac sleeps, a window can end, and what was left of it says nothing about the next one.
fn current(mut quotas: Vec<Quota>, now: i64) -> Option<Vec<Quota>> {
    quotas.retain(|quota| quota.resets_at.is_none_or(|at| at > now));
    (!quotas.is_empty()).then_some(quotas)
}

pub async fn weather(_req: Request, ctx: Context) -> Reply {
    let store = Store::new(&ctx.env)?;
    let hidden = store.hidden().await?;
    if hidden.contains(&Section::Weather) || hidden.contains(&Section::Place) {
        return public(&None::<Weather>);
    }
    public(&store.report::<Weather>("weather", clock::now() - WEATHER_AGE).await?)
}

pub async fn contributions(_req: Request, ctx: Context) -> Reply {
    let store = Store::new(&ctx.env)?;
    if store.hidden().await?.contains(&Section::Contributions) {
        return public(&None::<Vec<ContributionDay>>);
    }
    public(&store.report::<Vec<ContributionDay>>("contributions", 0).await?)
}

pub async fn todos(_req: Request, ctx: Context) -> Reply {
    let today = clock::local_date(&ctx.env, clock::now())?;
    let mut todos: Vec<Todo> = Store::new(&ctx.env)?.report("todos", 0).await?.unwrap_or_default();
    todos.retain(|todo| todo.date >= today);
    private(&todos)
}
