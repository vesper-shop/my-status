use serde::{Deserialize, Serialize};

use crate::{CalendarDate, Quota, Refused, presence::text};

const CONTRIBUTION_DAYS: usize = 371;
const FORECAST_HOURS: usize = 24;
const TODOS: usize = 50;
const TODO_TEXT: usize = 120;

/// What the Mac looks up every few minutes. A part it could not read is `None`, and the last one stays.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(deny_unknown_fields)]
pub struct Report {
    pub claude: Option<Vec<Quota>>,
    pub codex: Option<Vec<Quota>>,
    pub grok: Option<Vec<Quota>>,
    pub weather: Option<Weather>,
    pub contributions: Option<Vec<ContributionDay>>,
    pub todos: Option<Vec<Todo>>,
}

/// In degrees Celsius, percent and km/h.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Weather {
    pub temperature: f64,
    pub feels_like: f64,
    pub lowest: f64,
    pub highest: f64,
    pub humidity: f64,
    pub wind_speed: f64,
    pub sky: Sky,
    pub hours: Vec<WeatherHour>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(deny_unknown_fields)]
pub struct WeatherHour {
    /// Unix milliseconds.
    pub start: i64,
    pub temperature: f64,
    pub sky: Sky,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(rename_all = "lowercase")]
pub enum Sky {
    Sun,
    Moon,
    Cloud,
    Fog,
    Rain,
    Snow,
    Thunder,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(deny_unknown_fields)]
pub struct ContributionDay {
    pub date: CalendarDate,
    pub count: u32,
}

/// For the owner only.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS, utoipa::ToSchema), ts(export, export_to = "protocol.ts"))]
#[serde(deny_unknown_fields)]
pub struct Todo {
    pub date: CalendarDate,
    pub text: String,
    pub completed: bool,
}

impl Report {
    pub fn check(&self) -> Result<(), Refused> {
        let mut quotas = [&self.claude, &self.codex, &self.grok].into_iter().flatten().flatten();
        if quotas.any(|quota| quota.percent_left > 100) {
            return Err(Refused("quota"));
        }
        if self.weather.as_ref().is_some_and(|weather| weather.hours.len() > FORECAST_HOURS) {
            return Err(Refused("weather"));
        }
        if self.contributions.as_ref().is_some_and(|days| days.len() > CONTRIBUTION_DAYS) {
            return Err(Refused("contributions"));
        }
        if self.todos.as_ref().is_some_and(|todos| todos.len() > TODOS) {
            return Err(Refused("todos"));
        }
        self.todos.iter().flatten().try_for_each(|todo| text(&todo.text, TODO_TEXT))
    }
}
