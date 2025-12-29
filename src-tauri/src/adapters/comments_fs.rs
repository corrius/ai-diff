use crate::domain::models::CommentsStore;
use crate::ports::CommentsPort;
use std::fs;
use std::path::{Path, PathBuf};

pub struct CommentsFs;

impl CommentsFs {
  fn comments_path(repo: &Path) -> PathBuf {
    repo.join(".ai-diff").join("comments.json")
  }

  fn sanitize(store: CommentsStore) -> CommentsStore {
    let threads = store
      .threads
      .into_iter()
      .filter(|thread| {
        !thread.id.is_empty()
          && !thread.base.is_empty()
          && !thread.head.is_empty()
          && !thread.file.is_empty()
          && !thread.side.is_empty()
          && thread.line > 0
          && !thread.body.is_empty()
      })
      .collect();
    CommentsStore {
      version: store.version,
      threads,
    }
  }
}

impl CommentsPort for CommentsFs {
  fn load(&self, repo: &Path) -> Result<CommentsStore, String> {
    let file_path = Self::comments_path(repo);
    if !file_path.exists() {
      return Ok(CommentsStore {
        version: 1,
        threads: vec![],
      });
    }
    let raw = fs::read_to_string(&file_path).map_err(|err| err.to_string())?;
    let parsed: CommentsStore = serde_json::from_str(&raw).map_err(|err| err.to_string())?;
    Ok(Self::sanitize(parsed))
  }

  fn save(&self, repo: &Path, data: &CommentsStore) -> Result<(), String> {
    let file_path = Self::comments_path(repo);
    if let Some(parent) = file_path.parent() {
      fs::create_dir_all(parent).map_err(|err| err.to_string())?;
    }
    let json = serde_json::to_string_pretty(data).map_err(|err| err.to_string())?;
    fs::write(&file_path, json).map_err(|err| err.to_string())
  }
}
