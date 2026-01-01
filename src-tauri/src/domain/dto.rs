use serde::{Deserialize, Serialize};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RefsResponse {
    pub head: String,
    pub default_base: String,
    pub branches: Vec<String>,
}

#[derive(Serialize)]
pub struct CommitsResponse {
    pub commits: Vec<CommitEntry>,
}

#[derive(Serialize)]
pub struct DiffFilesResponse {
    pub files: Vec<DiffFileEntry>,
}

#[derive(Serialize)]
pub struct DiffFileResponse {
    pub patch: String,
}

#[derive(Serialize)]
pub struct CommentsResponse {
    pub threads: Vec<super::models::CommentThread>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfigResponse {
    pub comments_enabled: bool,
}

#[derive(Deserialize)]
pub struct AddCommentRequest {
    pub repo: String,
    pub base: String,
    pub head: String,
    pub file: String,
    pub side: String,
    pub line: i64,
    pub body: String,
    pub author: Option<String>,
}

#[derive(Deserialize)]
pub struct ExportCommentsRequest {
    pub repo: String,
    pub base: String,
    pub head: String,
    pub file: String,
    pub path: Option<String>,
    pub all: Option<bool>,
    pub stdout: Option<bool>,
}

#[derive(Serialize)]
pub struct CommitEntry {
    pub sha: String,
    pub subject: String,
    pub date: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffFileEntry {
    pub status: String,
    pub path: String,
    pub old_path: Option<String>,
}
