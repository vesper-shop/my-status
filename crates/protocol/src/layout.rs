use std::collections::BTreeSet;

use serde::{Deserialize, Serialize};

use crate::Refused;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(rename_all = "lowercase")]
pub enum Widget {
    Calendar,
    Clock,
    Place,
    Goals,
    Weather,
    Contributions,
    Heart,
    Health,
    Purchases,
    Quotas,
    Rates,
    Memos,
    Moment,
    Todos,
    Records,
    Ledger,
}

/// The widgets of the page, in the order they are shown.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
pub struct Layout(pub Vec<Widget>);

impl Default for Layout {
    fn default() -> Self {
        Self(vec![
            Widget::Calendar,
            Widget::Clock,
            Widget::Place,
            Widget::Goals,
            Widget::Weather,
            Widget::Contributions,
            Widget::Heart,
            Widget::Health,
            Widget::Purchases,
            Widget::Quotas,
            Widget::Rates,
            Widget::Memos,
            Widget::Moment,
            Widget::Todos,
            Widget::Records,
            Widget::Ledger,
        ])
    }
}

impl Layout {
    pub fn check(&self) -> Result<(), Refused> {
        let widgets: BTreeSet<&Widget> = self.0.iter().collect();
        if widgets.len() == self.0.len() { Ok(()) } else { Err(Refused("a widget is there twice")) }
    }
}
