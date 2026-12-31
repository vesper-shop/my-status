use std::collections::BTreeMap;

use protocol::{
    Activity, AppCategory, Application, Availability, Icon, LEASE_SECONDS, Lease, Load, Media, Playback,
    PlaybackState, PresenceData,
};
use serde::{Deserialize, Serialize};

// Raw readings implement neither Serialize nor Debug, so they can be neither sent nor logged.
// `Rules::apply` is the only way out of them.
pub struct Observation {
    pub app: Option<FrontApp>,
    pub track: Option<Track>,
    pub load: Option<Load>,
}

pub struct FrontApp {
    pub bundle_id: String,
    pub category: Option<AppCategory>,
    pub host: Option<String>,
}

#[derive(Clone, PartialEq)]
pub struct Track {
    pub title: String,
    pub artist: String,
    pub state: PlaybackState,
}

#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rules {
    pub apps: BTreeMap<String, AppRule>,
    pub sites: BTreeMap<String, String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AppRule {
    pub display_name: String,
    pub icon: Option<Icon>,
}

impl Rules {
    pub fn apply(&self, observation: Observation) -> PresenceData {
        let application = observation.app.and_then(|app| self.application(app));
        let media = observation.track.and_then(media);
        let shared = application.is_some() || media.is_some();
        PresenceData {
            availability: if shared { Availability::Active } else { Availability::Idle },
            lease: Lease { ttl_seconds: LEASE_SECONDS },
            application,
            media,
            load: observation.load,
        }
    }

    pub fn shows(&self, observation: &Observation) -> bool {
        observation.app.as_ref().is_some_and(|app| self.apps.contains_key(&app.bundle_id))
    }

    fn application(&self, app: FrontApp) -> Option<Application> {
        let rule = self.apps.get(&app.bundle_id)?;
        let custom_label = app.host.and_then(|host| self.site(&host));
        Some(Application {
            display_name: rule.display_name.clone(),
            activity: (app.category.is_some() || custom_label.is_some())
                .then_some(Activity { key: app.category, custom_label }),
            icon: rule.icon.clone(),
        })
    }

    fn site(&self, host: &str) -> Option<String> {
        let parents = host.match_indices('.').map(|(dot, _)| &host[dot + 1..]);
        std::iter::once(host).chain(parents).find_map(|name| self.sites.get(name)).cloned()
    }
}

pub fn plain_text(raw: &str) -> Option<String> {
    let text: String = raw.chars().filter(|c| !c.is_control()).collect();
    let text = text.trim();
    (!text.is_empty()).then(|| text.to_owned())
}

fn media(track: Track) -> Option<Media> {
    let (title, artist) = (plain_text(&track.title), plain_text(&track.artist));
    (title.is_some() || artist.is_some()).then_some(Media {
        title,
        artist,
        playback: Playback { state: track.state },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rules() -> Rules {
        serde_json::from_str(
            r#"{
                "apps": {
                    "com.google.Chrome": {
                        "displayName": "Google Chrome",
                        "icon": {"url": "/icons/google-chrome.png"}
                    }
                },
                "sites": {"github.com": "GitHub", "gist.github.com": "Gist"}
            }"#,
        )
        .unwrap()
    }

    fn page(host: Option<&str>) -> PresenceData {
        let app = FrontApp {
            bundle_id: "com.google.Chrome".into(),
            category: Some(AppCategory::Productivity),
            host: host.map(Into::into),
        };
        rules().apply(Observation { app: Some(app), track: None, load: None })
    }

    fn label(host: Option<&str>) -> Option<String> {
        page(host).application.unwrap().activity.unwrap().custom_label
    }

    #[test]
    fn listed_app() {
        let data = page(None);
        assert_eq!(data.check(), Ok(()));
        assert_eq!(data.availability, Availability::Active);
        assert_eq!(data.application.unwrap().display_name, "Google Chrome");
    }

    #[test]
    fn unlisted_app() {
        let app =
            FrontApp { bundle_id: "com.bank.app".into(), category: Some(AppCategory::Finance), host: None };
        let data = rules().apply(Observation { app: Some(app), track: None, load: None });
        assert_eq!(data.check(), Ok(()));
        assert_eq!(data.availability, Availability::Idle);
        assert!(!serde_json::to_string(&data).unwrap().contains("bank"));
    }

    #[test]
    fn listed_sites() {
        assert_eq!(label(Some("github.com")).as_deref(), Some("GitHub"));
        assert_eq!(label(Some("docs.github.com")).as_deref(), Some("GitHub"));
        assert_eq!(label(Some("gist.github.com")).as_deref(), Some("Gist"));
    }

    #[test]
    fn unlisted_sites() {
        for host in [Some("mybank.com"), Some("notgithub.com"), Some("github.com.evil.io"), Some(""), None] {
            assert_eq!(label(host), None);
        }
        assert!(!serde_json::to_string(&page(Some("mybank.com"))).unwrap().contains("bank"));
    }

    #[test]
    fn media_text() {
        let track = |title: &str, artist: &str| {
            let track = Track { title: title.into(), artist: artist.into(), state: PlaybackState::Playing };
            rules().apply(Observation { app: None, track: Some(track), load: None })
        };
        let named = track(" Song\n", "");
        assert_eq!(named.check(), Ok(()));
        let media = named.media.unwrap();
        assert_eq!((media.title.as_deref(), media.artist), (Some("Song"), None));
        assert!(track(" ", "").media.is_none());
    }
}
