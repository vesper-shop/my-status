use std::time::{Duration, SystemTime};
use std::{fs, thread};

use device::{Publisher, SendError, Server, session};
use objc2_core_foundation::{CFRunLoop, CFRunLoopRunResult, kCFRunLoopDefaultMode};
use protocol::ClearReason;

use crate::reading::Mac;
use crate::{Result, SERVER, files, report};

const INTERVAL: Duration = Duration::from_secs(5);

const SHARED: &str = "Showing what you use";
const NOT_LISTED: &str = "The app in front is not on the list";
const AWAY: &str = "Away";
const SIGNED_OUT: &str = "Not signed in. Sign in with: my-status sign-in";

pub fn watch() -> Result<()> {
    let mut watcher = Watcher { mac: Mac::new()?, publisher: None };
    let mut reported = String::new();
    fs::write(files::problems()?, "")?;
    thread::spawn(report::repeat);
    loop {
        let status = watcher.publish().map_or_else(|error| error.to_string(), Into::into);
        if status != reported {
            fs::write(files::status()?, &status)?;
            reported = status;
        }
        thread::sleep(INTERVAL);
        receive_app_switches();
    }
}

pub fn clear() -> Result<()> {
    if let Some(session) = session::load()? {
        Publisher::new(Server::new(SERVER, &session)?).clear(ClearReason::Shutdown, now()?)?;
    }
    Ok(())
}

// Without this, `NSWorkspace` keeps naming the app that was in front at the start.
fn receive_app_switches() {
    let mode = unsafe { kCFRunLoopDefaultMode };
    while CFRunLoop::run_in_mode(mode, 0.0, true) == CFRunLoopRunResult::HandledSource {}
}

struct Watcher {
    mac: Mac,
    publisher: Option<Publisher<Server>>,
}

impl Watcher {
    fn publish(&mut self) -> Result<&'static str> {
        let publisher = match &mut self.publisher {
            Some(publisher) => publisher,
            None => {
                let Some(session) = session::load()? else { return Ok(SIGNED_OUT) };
                self.publisher.insert(Publisher::new(Server::new(SERVER, &session)?))
            }
        };
        let rules = match files::load_rules() {
            Ok(rules) => rules,
            Err(error) => {
                publisher.clear(ClearReason::PrivacyChanged, now()?)?;
                return Err(format!("The list cannot be read: {error}").into());
            }
        };
        let (sent, status) = match self.mac.observe() {
            Some(observation) => {
                let status = if rules.shows(&observation) { SHARED } else { NOT_LISTED };
                (publisher.publish(&rules, observation, now()?), status)
            }
            None => (publisher.clear(ClearReason::Sleep, now()?), AWAY),
        };
        if sent == Err(SendError::SignedOut) {
            self.publisher = None;
            session::delete()?;
            return Ok(SIGNED_OUT);
        }
        sent?;
        Ok(status)
    }
}

fn now() -> Result<Duration> {
    Ok(SystemTime::now().duration_since(SystemTime::UNIX_EPOCH)?)
}
