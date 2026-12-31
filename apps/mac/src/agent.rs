use std::ffi::OsStr;
use std::os::unix::fs::MetadataExt;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::{env, fs};

use crate::{Result, files};

const LABEL: &str = "me.youfind.status.mac";
const LAUNCHCTL: &str = "/bin/launchctl";

pub fn start() -> Result<()> {
    let program = env::current_exe()?;
    let program = program.to_str().ok_or("the path of this command is not text")?;
    if is_loaded()? {
        run(LAUNCHCTL, &["kickstart".as_ref(), "-k".as_ref(), service()?.as_ref()])?;
    } else {
        let file = file()?;
        fs::write(&file, description(program))?;
        run(LAUNCHCTL, &["bootstrap".as_ref(), domain()?.as_ref(), file.as_ref()])?;
    }
    println!("Running in the background, also after every login");
    Ok(())
}

pub fn stop() -> Result<()> {
    if is_loaded()? {
        run(LAUNCHCTL, &["bootout".as_ref(), service()?.as_ref()])?;
        fs::remove_file(file()?)?;
    }
    println!("Stopped");
    Ok(())
}

pub fn status() -> Result<()> {
    if is_loaded()? {
        println!("{}", fs::read_to_string(files::status()?)?);
        print!("{}", fs::read_to_string(files::problems()?)?);
    } else {
        println!("Not running. Start it with: my-status start");
    }
    Ok(())
}

pub fn run(program: &str, arguments: &[&OsStr]) -> Result<()> {
    let status = Command::new(program).args(arguments).status()?;
    if status.success() { Ok(()) } else { Err(format!("{program}: {status}").into()) }
}

fn is_loaded() -> Result<bool> {
    let mut print = Command::new(LAUNCHCTL);
    print.args(["print", &service()?]).stdout(Stdio::null()).stderr(Stdio::null());
    Ok(print.status()?.success())
}

fn domain() -> Result<String> {
    Ok(format!("gui/{}", fs::metadata(files::home()?)?.uid()))
}

fn service() -> Result<String> {
    Ok(format!("{}/{LABEL}", domain()?))
}

fn file() -> Result<PathBuf> {
    Ok(files::home()?.join(format!("Library/LaunchAgents/{LABEL}.plist")))
}

fn description(program: &str) -> String {
    let program = program.replace('&', "&amp;").replace('<', "&lt;");
    format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>{LABEL}</string>
	<key>ProgramArguments</key>
	<array>
		<string>{program}</string>
		<string>watch</string>
	</array>
	<key>RunAtLoad</key>
	<true/>
	<key>KeepAlive</key>
	<true/>
</dict>
</plist>
"#
    )
}
