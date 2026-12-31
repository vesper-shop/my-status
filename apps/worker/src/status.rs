use std::collections::BTreeSet;

use futures_util::future::try_join;
use protocol::{Layout, Notice, Place, Section, Status};
use worker::Request;

use crate::{
    account,
    answer::{BODY_LIMIT, Reply, body, done, private, public, unprocessable},
    clock, presence,
    routes::Context,
    store::{Settings, Store},
};

pub async fn status(_req: Request, ctx: Context) -> Reply {
    let store = Store::new(&ctx.env)?;
    let (Settings { hidden, place, notice, layout }, presence) =
        try_join(store.settings(clock::now()), presence::read(&ctx.env)).await?;
    public(&Status {
        presence: (!hidden.contains(&Section::Presence)).then_some(presence),
        place: place.filter(|_| !hidden.contains(&Section::Place)),
        notice: notice.map(|notice| notice.text),
        layout,
    })
}

pub async fn put_place(mut req: Request, ctx: Context) -> Reply {
    let place: Option<Place> = body(&mut req, BODY_LIMIT).await?;
    if let Some(place) = place {
        place.check().map_err(unprocessable)?;
    }
    Store::new(&ctx.env)?.set_place(place).await?;
    done()
}

pub async fn put_notice(mut req: Request, ctx: Context) -> Reply {
    let notice: Option<Notice> = body(&mut req, BODY_LIMIT).await?;
    if let Some(notice) = &notice {
        notice.check().map_err(unprocessable)?;
    }
    Store::new(&ctx.env)?.set_notice(notice).await?;
    done()
}

pub async fn admin(req: Request, ctx: Context) -> Reply {
    let admin = match account::is_owner(&req, &ctx.env).await? {
        true => Some(Store::new(&ctx.env)?.admin(clock::now()).await?),
        false => None,
    };
    private(&admin)
}

pub async fn put_hidden(mut req: Request, ctx: Context) -> Reply {
    let sections: BTreeSet<Section> = body(&mut req, BODY_LIMIT).await?;
    Store::new(&ctx.env)?.set_hidden(&sections).await?;
    done()
}

pub async fn put_layout(mut req: Request, ctx: Context) -> Reply {
    let layout: Layout = body(&mut req, BODY_LIMIT).await?;
    layout.check().map_err(unprocessable)?;
    Store::new(&ctx.env)?.set_layout(&layout).await?;
    done()
}
