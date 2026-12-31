use std::env;
use std::ffi::OsString;
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::Instant;

use serde::Deserialize;
use serde::de::DeserializeOwned;
use serde_json::Value;

use super::TIMEOUT;
use crate::Result;

/// The command line programs of the owner. A launch agent does not get the PATH of a terminal.
pub struct Programs {
    path: String,
}

#[derive(Deserialize)]
struct Answer {
    id: Option<Value>,
    result: Option<Value>,
    error: Option<AnswerError>,
}

#[derive(Deserialize)]
struct AnswerError {
    message: String,
}

struct Running(Child);

impl Drop for Running {
    fn drop(&mut self) {
        // It fails only when the program has already ended.
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

impl Programs {
    pub fn find() -> Result<Self> {
        let shell: OsString = env::var_os("SHELL").ok_or("no login shell")?;
        let output = Command::new(shell).args(["-lc", r#"printf '\n%s' "$PATH""#]).output()?;
        let text = String::from_utf8(output.stdout)?;
        let path = text.lines().last().ok_or("the login shell has no PATH")?;
        Ok(Self { path: path.to_owned() })
    }

    pub fn command(&self, program: &str) -> Command {
        let mut command = Command::new(program);
        command.env("PATH", &self.path);
        command
    }

    /// Sends each message to a JSON-RPC server on standard input, and waits for the answer to those
    /// that have an id. Returns the last answer.
    pub fn ask<T: DeserializeOwned>(
        &self,
        program: &str,
        arguments: &[&str],
        messages: &[Value],
    ) -> Result<T> {
        let mut command = self.command(program);
        command.args(arguments).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
        let mut running = Running(command.spawn()?);
        let mut input = running.0.stdin.take().ok_or("no input")?;
        let output = BufReader::new(running.0.stdout.take().ok_or("no output")?);
        let (sender, lines) = mpsc::channel();
        thread::spawn(move || {
            output.lines().map_while(|line| line.ok()).try_for_each(|line| sender.send(line))
        });

        let deadline = Instant::now() + TIMEOUT;
        let mut last = Value::Null;
        for message in messages {
            writeln!(input, "{message}")?;
            let Some(id) = message.get("id") else { continue };
            last = loop {
                let line = lines.recv_timeout(deadline.saturating_duration_since(Instant::now()))?;
                // Notifications and requests of the server come in between.
                let Ok(answer) = serde_json::from_str::<Answer>(&line) else { continue };
                if answer.id.as_ref() != Some(id) {
                    continue;
                }
                match answer {
                    Answer { error: Some(error), .. } => return Err(error.message.into()),
                    Answer { result: Some(result), .. } => break result,
                    _ => continue,
                }
            };
        }
        Ok(serde_json::from_value(last)?)
    }
}
