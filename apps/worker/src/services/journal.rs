use protocol::{Memo, Photo};
use serde::Deserialize;
use worker::Result;

use crate::http;

const MEMOS: usize = 4;
const PHOTOS: usize = 6;
// Pinned memos come first, so more than are shown.
const MEMOS_READ: usize = 20;

#[derive(Deserialize)]
struct MemoPage {
    memos: Vec<MemoEntry>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct MemoEntry {
    id: String,
    content: String,
    created_at: String,
}

#[derive(Deserialize)]
struct PhotoPage {
    photos: Vec<PhotoEntry>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PhotoEntry {
    id: String,
    title: String,
    thumbnail_url: String,
}

// Both sites answer without a credential, so nothing private can come along.
pub async fn memos(site: &str) -> Result<Vec<Memo>> {
    let url = format!("{site}/api/memos?limit={MEMOS_READ}");
    let MemoPage { mut memos } = http::ok(http::get(&url, None).await?)?.json().await?;
    memos.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    memos.truncate(MEMOS);
    Ok(memos
        .into_iter()
        .map(|MemoEntry { id, content, created_at }| Memo {
            url: format!("{site}/#memo-{id}"),
            content,
            created_at,
        })
        .collect())
}

pub async fn photos(site: &str) -> Result<Vec<Photo>> {
    let url = format!("{site}/api/photos?limit={PHOTOS}");
    let PhotoPage { photos } = http::ok(http::get(&url, None).await?)?.json().await?;
    Ok(photos
        .into_iter()
        .map(|PhotoEntry { id, title, thumbnail_url }| Photo {
            url: format!("{site}/?photo={id}"),
            title,
            thumbnail: format!("{site}{thumbnail_url}"),
        })
        .collect())
}
