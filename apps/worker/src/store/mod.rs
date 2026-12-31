//! D1. Each file holds the queries of one part of the site.

mod health;
mod heart_rate;
mod ledger;
mod monzo;
mod report;
mod session;
mod settings;

use std::collections::BTreeSet;

use protocol::Section;
use serde::{Deserialize, Serialize};
use wasm_bindgen::JsValue;
use worker::{D1Database, Env, Error, Result};

pub use self::{ledger::Coverage, monzo::Tokens, settings::Settings};

const HIDDEN: &str = "SELECT section FROM hidden";

pub struct Store(D1Database);

impl Store {
    pub fn new(env: &Env) -> Result<Self> {
        Ok(Self(env.d1("DB")?))
    }
}

#[derive(Deserialize)]
struct SectionRow {
    section: Section,
}

fn sections(rows: Vec<SectionRow>) -> BTreeSet<Section> {
    rows.into_iter().map(|row| row.section).collect()
}

fn json(value: &impl Serialize) -> Result<JsValue> {
    Ok(serde_json::to_string(value)?.into())
}

fn text(value: Option<&str>) -> JsValue {
    value.map_or(JsValue::NULL, Into::into)
}

fn name(value: &impl Serialize) -> Result<JsValue> {
    match serde_json::to_value(value)? {
        serde_json::Value::String(text) => Ok(text.into()),
        other => Err(Error::RustError(format!("not a name: {other}"))),
    }
}
