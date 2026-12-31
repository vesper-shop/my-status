mod agent;
mod files;
mod reading;
mod report;
mod sign_in;
mod watch;

use std::env;
use std::error::Error;
use std::process::ExitCode;

const SERVER: &str = "https://status.kawa.ee";

const USAGE: &str = "\
Tells the status page which listed app, site and song are in use on this Mac, and
what it finds out about coding agents, the weather, GitHub and to-dos.

my-status sign-in   Sign in with my-auth in the browser
my-status start     Run in the background, now and after every login
my-status stop      Stop, and clear the page
my-status status    Say what is happening
my-status edit      Open the list of apps and sites that may be shown";

type Result<T> = std::result::Result<T, Box<dyn Error>>;

fn main() -> ExitCode {
    let command = env::args().nth(1);
    let done = match command.as_deref() {
        Some("sign-in") => sign_in::sign_in(),
        Some("start") => agent::start(),
        Some("stop") => agent::stop().and_then(|()| watch::clear()),
        Some("status") => agent::status(),
        Some("edit") => files::edit_rules(),
        Some("watch") => watch::watch(),
        _ => {
            eprintln!("{USAGE}");
            return ExitCode::from(2);
        }
    };
    match done {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}
