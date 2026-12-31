mod date;
mod feeds;
mod health;
mod layout;
mod ledger;
mod notice;
#[cfg(test)]
mod openapi;
mod place;
mod presence;
mod report;
mod sign_in;

pub use date::*;
pub use feeds::*;
pub use health::*;
pub use layout::*;
pub use ledger::*;
pub use notice::*;
pub use place::*;
pub use presence::*;
pub use report::*;
pub use sign_in::*;

use std::collections::BTreeSet;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Refused(pub &'static str);

impl std::fmt::Display for Refused {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.0)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
pub struct Problem {
    pub error: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
pub struct Status {
    pub presence: Option<PresenceState>,
    pub place: Option<Place>,
    pub notice: Option<String>,
    pub layout: Layout,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(rename_all = "lowercase")]
pub enum Section {
    Presence,
    Place,
    Weather,
    Health,
    Spending,
    Contributions,
    Quotas,
    Balance,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
pub struct Admin {
    pub hidden: BTreeSet<Section>,
    pub notice: Option<Notice>,
    pub monzo: Monzo,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(rename_all = "lowercase")]
pub enum Monzo {
    Disconnected,
    Unapproved,
    Connected,
}
