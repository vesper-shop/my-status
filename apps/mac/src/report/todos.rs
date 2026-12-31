use std::process::Command;

use device::plain_text;
use protocol::Todo;

use crate::{Result, files};

const DATABASE: &str = "Library/Application Support/me.you-find.vesper/vesper.sqlite3";
const OPEN: &str = "SELECT json_group_array(json_object('date', date, 'text', text,
        'completed', json(iif(completed, 'true', 'false'))))
    FROM (SELECT date, text, completed FROM todo_items WHERE date >= date('now', 'localtime')
        ORDER BY date, position LIMIT 20)";

/// The to-dos of my-workspace for today and later, without their calendar, place and description.
pub fn open() -> Result<Vec<Todo>> {
    let output = Command::new("/usr/bin/sqlite3")
        .arg("-readonly")
        .arg(files::home()?.join(DATABASE))
        .arg(OPEN)
        .output()?;
    if !output.status.success() {
        return Err("the database of my-workspace cannot be read".into());
    }
    let todos: Vec<Todo> = serde_json::from_slice(&output.stdout)?;
    Ok(todos.into_iter().filter_map(|todo| Some(Todo { text: plain_text(&todo.text)?, ..todo })).collect())
}
