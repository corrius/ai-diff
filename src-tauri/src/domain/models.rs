use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct CommentThread {
    pub id: String,
    pub base: String,
    pub head: String,
    pub file: String,
    pub side: String,
    pub line: i64,
    pub author: String,
    pub body: String,
    pub created_at: String,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct CommentsStore {
    pub version: i64,
    pub threads: Vec<CommentThread>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct StartupContext {
    pub mode: String,
    pub repo: Option<String>,
    pub base: Option<String>,
    pub head: Option<String>,
    pub file: Option<String>,
    pub file_path: Option<String>,
    pub name: Option<String>,
    pub text: Option<String>,
    pub text_truncated: Option<bool>,
    pub export_path: Option<String>,
    pub export_stdout: Option<bool>,
    pub export_all: Option<bool>,
}
