use worker::{Env, Method, Request, RequestInit, Response, Result, RouteContext, Router};

use crate::{
    account,
    answer::{Refusal, Reply, answer},
    health,
    ledger::{self, monzo},
    presence, report, services, status,
};

/// What a handler gets besides the request. The runtime's own context keeps work alive after an answer.
pub type Context = RouteContext<worker::Context>;

pub async fn run(req: Request, env: Env, runtime: worker::Context) -> Result<Response> {
    // The router tells HEAD from GET. The runtime leaves the body out of the answer.
    let req = if req.method() == Method::Head {
        Request::new_with_init(req.url()?.as_str(), RequestInit::new().with_headers(req.headers().clone()))?
    } else {
        req
    };
    let mut response = Router::with_data(runtime)
        .get_async("/api/status", |req, ctx| answer(status::status(req, ctx)))
        .get_async("/api/health", |req, ctx| answer(health::history(req, ctx)))
        .get_async("/api/purchases", |req, ctx| answer(ledger::purchases(req, ctx)))
        .get_async("/api/map", |req, ctx| answer(services::map(req, ctx)))
        .get_async("/api/rates", |req, ctx| answer(services::rates(req, ctx)))
        .get_async("/api/quotas", |req, ctx| answer(services::quotas(req, ctx)))
        .get_async("/api/weather", |req, ctx| answer(report::weather(req, ctx)))
        .get_async("/api/contributions", |req, ctx| answer(report::contributions(req, ctx)))
        .get_async("/api/memos", |req, ctx| answer(services::memos(req, ctx)))
        .get_async("/api/photos", |req, ctx| answer(services::photos(req, ctx)))
        // These two answer everyone, and the owner more.
        .get_async("/api/balance", |req, ctx| answer(services::balance(req, ctx)))
        .get_async("/api/admin", |req, ctx| answer(status::admin(req, ctx)))
        .put_async("/api/presence", |req, ctx| owner(req, ctx, presence::put))
        .post_async("/api/presence/clear", |req, ctx| owner(req, ctx, presence::clear))
        .put_async("/api/place", |req, ctx| owner(req, ctx, status::put_place))
        .put_async("/api/notice", |req, ctx| owner(req, ctx, status::put_notice))
        .put_async("/api/hidden", |req, ctx| owner(req, ctx, status::put_hidden))
        .put_async("/api/layout", |req, ctx| owner(req, ctx, status::put_layout))
        .put_async("/api/report", |req, ctx| owner(req, ctx, report::put))
        .get_async("/api/todos", |req, ctx| owner(req, ctx, report::todos))
        .get_async("/api/health/types", |req, ctx| owner(req, ctx, health::types))
        .get_async("/api/health/records", |req, ctx| owner(req, ctx, health::records))
        .put_async("/api/health/records", |req, ctx| owner(req, ctx, health::put_records))
        .put_async("/api/health/heart-rate", |req, ctx| owner(req, ctx, health::put_heart_rate))
        .get_async("/api/ledger", |req, ctx| owner(req, ctx, ledger::entries))
        .get_async("/api/spending", |req, ctx| owner(req, ctx, ledger::spending))
        .post_async("/api/monzo", |req, ctx| owner(req, ctx, monzo::connect))
        .delete_async("/api/monzo", |req, ctx| owner(req, ctx, monzo::disconnect))
        .get_async("/monzo/callback", |req, ctx| answer(monzo::finish_sign_in(req, ctx)))
        .post_async("/monzo/webhook/:key", |req, ctx| answer(monzo::receive(req, ctx)))
        .get_async("/auth/sign-in", |req, ctx| answer(account::sign_in(req, ctx)))
        .get_async("/auth/callback", |req, ctx| answer(account::finish_sign_in(req, ctx)))
        .get_async("/auth/device", |req, ctx| answer(account::device_sign_in(req, ctx)))
        .post_async("/auth/device", |req, ctx| answer(account::open_device_session(req, ctx)))
        .post_async("/auth/sign-out", |req, ctx| answer(account::sign_out(req, ctx)))
        .or_else_any_method_async("/*path", missing)
        .run(req, env)
        .await?;
    if response.status_code() == 405 {
        let allowed = response.headers().get("allow")?.unwrap_or_default();
        response = Refusal::new(405, "Method not allowed").response()?;
        response.headers_mut().set("allow", &allowed)?;
    }
    Ok(response)
}

// `_headers` would let caches keep a 404 for a year, and a deploy gives one while it spreads.
async fn missing(req: Request, ctx: Context) -> Result<Response> {
    let path = req.path();
    if req.method() != Method::Get || ["/api/", "/auth/", "/monzo/"].iter().any(|api| path.starts_with(api)) {
        return Refusal::new(404, "Not found").response();
    }
    let page = ctx.env.assets("ASSETS")?.fetch(req.url()?.join("/404")?, None).await?;
    let headers = page.headers().clone();
    headers.set("cache-control", "no-store, no-transform")?;
    Ok(page.with_status(404).with_headers(headers))
}

async fn owner<F: Future<Output = Reply>>(
    req: Request,
    ctx: Context,
    handler: fn(Request, Context) -> F,
) -> Result<Response> {
    answer(async {
        account::require_owner(&req, &ctx.env).await?;
        handler(req, ctx).await
    })
    .await
}
