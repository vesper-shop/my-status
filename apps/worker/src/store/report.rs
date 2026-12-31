use protocol::Report;
use serde::{Deserialize, de::DeserializeOwned};
use serde_json::{Map, Value};
use worker::{Error, Result};

use super::Store;

#[derive(Deserialize)]
struct ReportRow {
    body: String,
}

impl Store {
    pub async fn set_report(&self, report: &Report, now: i64) -> Result<()> {
        let parts: Map<String, Value> = serde_json::from_value(serde_json::to_value(report)?)?;
        let mut statements = Vec::new();
        for (part, body) in parts.into_iter().filter(|(_, body)| !body.is_null()) {
            statements.push(
                self.0
                    .prepare(
                        "INSERT INTO report (part, body, read_at) VALUES (?, ?, ?)
                         ON CONFLICT (part) DO UPDATE SET body = excluded.body, read_at = excluded.read_at",
                    )
                    .bind(&[part.into(), body.to_string().into(), (now as f64).into()])?,
            );
        }
        if !statements.is_empty() {
            self.0.batch(statements).await?;
        }
        Ok(())
    }

    /// A part of the last report, if the Mac read it after `since`.
    pub async fn report<T: DeserializeOwned>(&self, part: &str, since: i64) -> Result<Option<T>> {
        let row: Option<ReportRow> = self
            .0
            .prepare("SELECT body FROM report WHERE part = ? AND read_at > ?")
            .bind(&[part.into(), (since as f64).into()])?
            .first(None)
            .await?;
        row.map(|row| serde_json::from_str(&row.body).map_err(Error::from)).transpose()
    }
}
