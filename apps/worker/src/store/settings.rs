use std::collections::BTreeSet;

use protocol::{Admin, Layout, Monzo, Notice, Place, Section};
use serde::Deserialize;
use wasm_bindgen::JsValue;
use worker::{D1PreparedStatement, Error, Result};

use super::{HIDDEN, Store, json, name, sections};

pub struct Settings {
    pub hidden: BTreeSet<Section>,
    pub place: Option<Place>,
    pub notice: Option<Notice>,
    pub layout: Layout,
}

#[derive(Deserialize)]
struct LayoutRow {
    widgets: String,
}

#[derive(Deserialize)]
struct MonzoRow {
    approved: u8,
}

impl Store {
    fn notice(&self, now: i64) -> Result<D1PreparedStatement> {
        self.0
            .prepare("SELECT text, until FROM notice WHERE until IS NULL OR until > ?")
            .bind(&[(now as f64).into()])
    }

    pub async fn settings(&self, now: i64) -> Result<Settings> {
        let results = self
            .0
            .batch(vec![
                self.0.prepare(HIDDEN),
                self.0.prepare("SELECT latitude, longitude FROM place"),
                self.notice(now)?,
                self.0.prepare("SELECT widgets FROM layout"),
            ])
            .await?;
        let [hidden, place, notice, layout] = &results[..] else {
            return Err(Error::RustError("D1 answered with another number of results".into()));
        };
        let layout = match layout.results::<LayoutRow>()?.pop() {
            Some(row) => serde_json::from_str(&row.widgets)?,
            None => Layout::default(),
        };
        Ok(Settings {
            hidden: sections(hidden.results()?),
            place: place.results()?.pop(),
            notice: notice.results()?.pop(),
            layout,
        })
    }

    pub async fn hidden(&self) -> Result<BTreeSet<Section>> {
        Ok(sections(self.0.prepare(HIDDEN).all().await?.results()?))
    }

    pub async fn admin(&self, now: i64) -> Result<Admin> {
        let results = self
            .0
            .batch(vec![
                self.0.prepare(HIDDEN),
                self.0.prepare("SELECT approved FROM monzo"),
                self.notice(now)?,
            ])
            .await?;
        let [hidden, monzo, notice] = &results[..] else {
            return Err(Error::RustError("D1 answered with another number of results".into()));
        };
        let monzo = match monzo.results::<MonzoRow>()?.pop() {
            Some(row) if row.approved == 1 => Monzo::Connected,
            Some(_) => Monzo::Unapproved,
            None => Monzo::Disconnected,
        };
        Ok(Admin { hidden: sections(hidden.results()?), notice: notice.results()?.pop(), monzo })
    }

    pub async fn set_hidden(&self, sections: &BTreeSet<Section>) -> Result<()> {
        let mut statements = vec![self.0.prepare("DELETE FROM hidden")];
        for section in sections {
            statements.push(
                self.0
                    .prepare("INSERT OR IGNORE INTO hidden (section) VALUES (?)")
                    .bind(&[name(section)?])?,
            );
        }
        self.0.batch(statements).await?;
        Ok(())
    }

    pub async fn set_layout(&self, layout: &Layout) -> Result<()> {
        self.0
            .prepare(
                "INSERT INTO layout (id, widgets) VALUES (1, ?)
                 ON CONFLICT (id) DO UPDATE SET widgets = excluded.widgets",
            )
            .bind(&[json(layout)?])?
            .run()
            .await?;
        Ok(())
    }

    pub async fn set_notice(&self, notice: Option<Notice>) -> Result<()> {
        let statement = match notice {
            Some(Notice { text, until }) => self
                .0
                .prepare(
                    "INSERT INTO notice (id, text, until) VALUES (1, ?, ?)
                     ON CONFLICT (id) DO UPDATE SET text = excluded.text, until = excluded.until",
                )
                .bind(&[text.into(), until.map_or(JsValue::NULL, |until| (until as f64).into())])?,
            None => self.0.prepare("DELETE FROM notice"),
        };
        statement.run().await?;
        Ok(())
    }

    pub async fn set_place(&self, place: Option<Place>) -> Result<()> {
        let statement = match place {
            Some(Place { latitude, longitude }) => self
                .0
                .prepare(
                    "INSERT INTO place (id, latitude, longitude) VALUES (1, ?, ?)
                     ON CONFLICT (id) DO UPDATE SET latitude = excluded.latitude, longitude = excluded.longitude",
                )
                .bind(&[latitude.into(), longitude.into()])?,
            None => self.0.prepare("DELETE FROM place"),
        };
        statement.run().await?;
        Ok(())
    }
}
