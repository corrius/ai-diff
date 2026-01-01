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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::models::CommentThread;
    use std::fs;
    use tempfile::TempDir;

    fn create_test_thread(id: &str) -> CommentThread {
        CommentThread {
            id: id.to_string(),
            base: "main".to_string(),
            head: "feature".to_string(),
            file: "src/app.ts".to_string(),
            side: "additions".to_string(),
            line: 42,
            author: "TestUser".to_string(),
            body: "Test comment".to_string(),
            created_at: "2025-01-01T12:00:00Z".to_string(),
        }
    }

    #[test]
    fn comments_path_returns_correct_location() {
        let path = CommentsFs::comments_path(Path::new("/test/repo"));
        assert_eq!(path, PathBuf::from("/test/repo/.ai-diff/comments.json"));
    }

    #[test]
    fn load_returns_empty_store_when_file_missing() {
        let temp_dir = TempDir::new().unwrap();
        let fs = CommentsFs;

        let result = fs.load(temp_dir.path());

        assert!(result.is_ok());
        let store = result.unwrap();
        assert_eq!(store.version, 1);
        assert!(store.threads.is_empty());
    }

    #[test]
    fn save_creates_directory_structure() {
        let temp_dir = TempDir::new().unwrap();
        let fs = CommentsFs;
        let store = CommentsStore {
            version: 1,
            threads: vec![create_test_thread("test-1")],
        };

        let result = fs.save(temp_dir.path(), &store);

        assert!(result.is_ok());
        assert!(temp_dir.path().join(".ai-diff").exists());
        assert!(temp_dir.path().join(".ai-diff/comments.json").exists());
    }

    #[test]
    fn save_and_load_roundtrip() {
        let temp_dir = TempDir::new().unwrap();
        let fs = CommentsFs;
        let store = CommentsStore {
            version: 1,
            threads: vec![
                create_test_thread("test-1"),
                create_test_thread("test-2"),
            ],
        };

        fs.save(temp_dir.path(), &store).unwrap();
        let loaded = fs.load(temp_dir.path()).unwrap();

        assert_eq!(loaded.version, 1);
        assert_eq!(loaded.threads.len(), 2);
        assert_eq!(loaded.threads[0].id, "test-1");
        assert_eq!(loaded.threads[1].id, "test-2");
    }

    #[test]
    fn sanitize_filters_invalid_threads() {
        let mut store = CommentsStore {
            version: 1,
            threads: vec![
                create_test_thread("valid"),
                CommentThread {
                    id: "".to_string(), // Invalid: empty id
                    ..create_test_thread("invalid")
                },
                CommentThread {
                    base: "".to_string(), // Invalid: empty base
                    ..create_test_thread("invalid2")
                },
                CommentThread {
                    line: 0, // Invalid: non-positive line
                    ..create_test_thread("invalid3")
                },
                CommentThread {
                    body: "".to_string(), // Invalid: empty body
                    ..create_test_thread("invalid4")
                },
            ],
        };

        store = CommentsFs::sanitize(store);

        assert_eq!(store.threads.len(), 1);
        assert_eq!(store.threads[0].id, "valid");
    }

    #[test]
    fn sanitize_preserves_version() {
        let store = CommentsStore {
            version: 42,
            threads: vec![create_test_thread("test")],
        };

        let sanitized = CommentsFs::sanitize(store);

        assert_eq!(sanitized.version, 42);
    }

    #[test]
    fn load_handles_malformed_json() {
        let temp_dir = TempDir::new().unwrap();
        let comments_dir = temp_dir.path().join(".ai-diff");
        fs::create_dir_all(&comments_dir).unwrap();
        fs::write(comments_dir.join("comments.json"), "not valid json").unwrap();

        let fs = CommentsFs;
        let result = fs.load(temp_dir.path());

        assert!(result.is_err());
    }

    #[test]
    fn load_sanitizes_data_on_read() {
        let temp_dir = TempDir::new().unwrap();
        let comments_dir = temp_dir.path().join(".ai-diff");
        fs::create_dir_all(&comments_dir).unwrap();

        // Write store with invalid threads
        let raw_store = r#"{
            "version": 1,
            "threads": [
                {"id": "valid", "base": "main", "head": "feat", "file": "a.ts", "side": "additions", "line": 1, "author": "me", "body": "test", "createdAt": "2025-01-01"},
                {"id": "", "base": "main", "head": "feat", "file": "a.ts", "side": "additions", "line": 1, "author": "me", "body": "test", "createdAt": "2025-01-01"}
            ]
        }"#;
        fs::write(comments_dir.join("comments.json"), raw_store).unwrap();

        let fs = CommentsFs;
        let result = fs.load(temp_dir.path()).unwrap();

        // Should have filtered out the invalid thread
        assert_eq!(result.threads.len(), 1);
        assert_eq!(result.threads[0].id, "valid");
    }
}
