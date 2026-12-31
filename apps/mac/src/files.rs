use std::path::PathBuf;
use std::{env, fs};

use device::Rules;

use crate::{Result, agent};

const DEFAULT_RULES: &str = include_str!("../rules.json");

pub fn home() -> Result<PathBuf> {
    env::home_dir().ok_or_else(|| "no home folder".into())
}

pub fn folder() -> Result<PathBuf> {
    let folder = home()?.join("Library/Application Support/my-status");
    fs::create_dir_all(&folder)?;
    Ok(folder)
}

pub fn status() -> Result<PathBuf> {
    Ok(folder()?.join("status.txt"))
}

pub fn problems() -> Result<PathBuf> {
    Ok(folder()?.join("problems.txt"))
}

// The list says what the owner uses, so it stays on this Mac.
fn rules() -> Result<PathBuf> {
    let file = folder()?.join("rules.json");
    if !file.exists() {
        fs::write(&file, DEFAULT_RULES)?;
    }
    Ok(file)
}

pub fn load_rules() -> Result<Rules> {
    Ok(serde_json::from_str(&fs::read_to_string(rules()?)?)?)
}

pub fn edit_rules() -> Result<()> {
    agent::run("/usr/bin/open", &["-t".as_ref(), rules()?.as_ref()])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_rules() {
        let rules: Rules = serde_json::from_str(DEFAULT_RULES).unwrap();
        assert!(rules.apps.contains_key("com.mitchellh.ghostty"));
        assert!(!rules.apps.contains_key("com.tencent.xinWeChat"));
    }
}
