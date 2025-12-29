use crate::app::validators::{validate_diff_path, validate_ref, validate_side};
use crate::domain::dto::{
  AddCommentRequest, CommentsResponse, CommitsResponse, ConfigResponse, DiffFileResponse,
  DiffFilesResponse, RefsResponse,
};
use crate::domain::models::{CommentThread, CommentsStore};
use crate::ports::{CommentsPort, GitPort};
use chrono::Utc;
use std::path::Path;
use uuid::Uuid;

pub struct AppServices<G: GitPort, C: CommentsPort> {
  pub git: G,
  pub comments: C,
  pub comments_enabled: bool,
}

impl<G: GitPort, C: CommentsPort> AppServices<G, C> {
  pub fn get_config(&self) -> Result<ConfigResponse, String> {
    Ok(ConfigResponse {
      comments_enabled: self.comments_enabled,
    })
  }

  pub fn get_refs(&self, repo: &Path) -> Result<RefsResponse, String> {
    let head = self.git.head(repo).unwrap_or_else(|_| "HEAD".to_string());
    let branches = self.git.branches(repo)?;
    let candidates = vec!["origin/main", "main", "origin/master", "master", &head];
    let mut default_base = head.clone();
    for candidate in candidates {
      if self.git.verify_ref(repo, candidate).is_ok() {
        default_base = candidate.to_string();
        break;
      }
    }
    Ok(RefsResponse {
      head,
      default_base,
      branches,
    })
  }

  pub fn get_commits(
    &self,
    repo: &Path,
    reference: &str,
    limit: i64,
  ) -> Result<CommitsResponse, String> {
    validate_ref(reference, "reference")?;
    let commits = self.git.commits(repo, reference, limit)?;
    Ok(CommitsResponse { commits })
  }

  pub fn get_diff_files(
    &self,
    repo: &Path,
    base: &str,
    head: &str,
  ) -> Result<DiffFilesResponse, String> {
    validate_ref(base, "base")?;
    validate_ref(head, "head")?;
    let files = self.git.diff_files(repo, base, head)?;
    Ok(DiffFilesResponse { files })
  }

  pub fn get_diff_file(
    &self,
    repo: &Path,
    base: &str,
    head: &str,
    path: &str,
  ) -> Result<DiffFileResponse, String> {
    validate_ref(base, "base")?;
    validate_ref(head, "head")?;
    validate_diff_path(path)?;
    let patch = self.git.diff_file(repo, base, head, path)?;
    Ok(DiffFileResponse { patch })
  }

  pub fn get_comments(
    &self,
    repo: &Path,
    base: &str,
    head: &str,
    file: &str,
  ) -> Result<CommentsResponse, String> {
    if !self.comments_enabled {
      return Err("Comments disabled".into());
    }
    validate_ref(base, "base")?;
    validate_ref(head, "head")?;
    let data = self.comments.load(repo)?;
    let threads = data
      .threads
      .into_iter()
      .filter(|thread| thread.base == base && thread.head == head && thread.file == file)
      .collect();
    Ok(CommentsResponse { threads })
  }

  pub fn add_comment(
    &self,
    repo: &Path,
    store: CommentsStore,
    payload: &AddCommentRequest,
  ) -> Result<CommentThread, String> {
    if !self.comments_enabled {
      return Err("Comments disabled".into());
    }
    validate_ref(&payload.base, "base")?;
    validate_ref(&payload.head, "head")?;
    validate_side(&payload.side)?;
    if payload.line <= 0 {
      return Err("Line number must be positive".into());
    }
    let author = payload.author.as_deref().unwrap_or("Me");
    let mut data = store;
    let thread = CommentThread {
      id: Uuid::new_v4().to_string(),
      base: payload.base.to_string(),
      head: payload.head.to_string(),
      file: payload.file.to_string(),
      side: payload.side.to_string(),
      line: payload.line,
      author: author.to_string(),
      body: payload.body.to_string(),
      created_at: Utc::now().to_rfc3339(),
    };
    data.threads.push(thread.clone());
    self.comments.save(repo, &data)?;
    Ok(thread)
  }

  pub fn export_comments(
    &self,
    _repo: &Path,
    store: CommentsStore,
    base: &str,
    head: &str,
    file: &str,
    all: bool,
  ) -> Result<Vec<CommentThread>, String> {
    if !all {
      validate_ref(base, "base")?;
      validate_ref(head, "head")?;
    }
    if all {
      return Ok(store.threads);
    }
    Ok(store
      .threads
      .into_iter()
      .filter(|thread| thread.base == base && thread.head == head && thread.file == file)
      .collect())
  }
}
