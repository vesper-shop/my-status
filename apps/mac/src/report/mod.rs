//! What the Mac looks up for the page every few minutes, apart from what is in use on it.

mod claude;
mod codex;
mod github;
mod grok;
mod programs;
mod todos;
mod weather;

use std::time::Duration;
use std::{fs, thread};

use device::{Server, session};
use protocol::Report;
use ureq::Agent;

use self::programs::Programs;
use crate::{Result, SERVER, files};

const INTERVAL: Duration = Duration::from_secs(5 * 60);
const TIMEOUT: Duration = Duration::from_secs(15);

pub fn repeat() {
    loop {
        let mut problems = Problems(String::new());
        if let Err(error) = send(&mut problems) {
            problems.add("Report", &*error);
        }
        if let Err(error) = files::problems().and_then(|file| Ok(fs::write(file, problems.0)?)) {
            eprintln!("{error}");
        }
        thread::sleep(INTERVAL);
    }
}

fn send(problems: &mut Problems) -> Result<()> {
    let Some(session) = session::load()? else { return Ok(()) };
    let server = Server::new(SERVER, &session)?;
    let agent: Agent =
        Agent::config_builder().timeout_global(Some(TIMEOUT)).user_agent("my-status").build().into();
    let programs = Programs::find()?;
    let report = Report {
        claude: problems.known("Claude", claude::quotas(&agent)),
        codex: problems.known("Codex", codex::quotas(&programs)),
        grok: problems.known("Grok", grok::quotas(&programs)),
        weather: problems.known("Weather", weather::around(&server, &agent)).flatten(),
        contributions: problems.known("GitHub", github::contributions(&programs)),
        todos: problems.known("To-dos", todos::open()),
    };
    Ok(server.put_report(&report)?)
}

struct Problems(String);

impl Problems {
    fn add(&mut self, source: &str, error: &dyn std::error::Error) {
        self.0.push_str(&format!("{source}: {error}\n"));
    }

    fn known<T>(&mut self, source: &str, answer: Result<T>) -> Option<T> {
        answer.inspect_err(|error| self.add(source, &**error)).ok()
    }
}

fn percent_left(used: f64) -> u32 {
    (100.0 - used).clamp(0.0, 100.0).floor() as u32
}
