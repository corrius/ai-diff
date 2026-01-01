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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::dto::AddCommentRequest;
    use crate::ports::{CommentsPort, GitPort};
    use std::cell::RefCell;
    use std::path::Path;

    struct MockGit;
    impl GitPort for MockGit {
        fn is_repo(&self, _repo: &Path) -> Result<bool, String> {
            Ok(true)
        }
        fn head(&self, _repo: &Path) -> Result<String, String> {
            Ok("main".to_string())
        }
        fn branches(&self, _repo: &Path) -> Result<Vec<String>, String> {
            Ok(vec!["main".to_string(), "feature".to_string()])
        }
        fn verify_ref(&self, _repo: &Path, _reference: &str) -> Result<(), String> {
            Ok(())
        }
        fn commits(
            &self,
            _repo: &Path,
            _reference: &str,
            _limit: i64,
        ) -> Result<Vec<crate::domain::dto::CommitEntry>, String> {
            Ok(vec![])
        }
        fn diff_files(
            &self,
            _repo: &Path,
            _base: &str,
            _head: &str,
        ) -> Result<Vec<crate::domain::dto::DiffFileEntry>, String> {
            Ok(vec![])
        }
        fn diff_file(
            &self,
            _repo: &Path,
            _base: &str,
            _head: &str,
            _path: &str,
        ) -> Result<String, String> {
            Ok("".to_string())
        }
        fn show_file(&self, _repo: &Path, _reference: &str, _path: &str) -> Result<String, String> {
            Ok("".to_string())
        }
    }

    struct MockComments {
        store: RefCell<CommentsStore>,
    }

    impl MockComments {
        fn new() -> Self {
            Self {
                store: RefCell::new(CommentsStore {
                    version: 1,
                    threads: vec![],
                }),
            }
        }
    }

    impl CommentsPort for MockComments {
        fn load(&self, _repo: &Path) -> Result<CommentsStore, String> {
            Ok(self.store.borrow().clone())
        }
        fn save(&self, _repo: &Path, data: &CommentsStore) -> Result<(), String> {
            *self.store.borrow_mut() = data.clone();
            Ok(())
        }
    }

    #[test]
    fn add_comment_creates_thread() {
        let services = AppServices {
            git: MockGit,
            comments: MockComments::new(),
            comments_enabled: true,
        };

        let request = AddCommentRequest {
            repo: "/test/repo".to_string(),
            base: "main".to_string(),
            head: "HEAD".to_string(),
            file: "src/app.ts".to_string(),
            side: "additions".to_string(),
            line: 42,
            body: "This is a test comment".to_string(),
            author: Some("TestUser".to_string()),
        };

        let store = services.comments.load(Path::new("/test/repo")).unwrap();
        let result = services.add_comment(Path::new("/test/repo"), store, &request);

        assert!(result.is_ok());
        let thread = result.unwrap();
        assert_eq!(thread.base, "main");
        assert_eq!(thread.head, "HEAD");
        assert_eq!(thread.file, "src/app.ts");
        assert_eq!(thread.side, "additions");
        assert_eq!(thread.line, 42);
        assert_eq!(thread.body, "This is a test comment");
        assert_eq!(thread.author, "TestUser");
        assert!(!thread.id.is_empty());
        assert!(!thread.created_at.is_empty());
    }

    #[test]
    fn add_comment_fails_when_disabled() {
        let services = AppServices {
            git: MockGit,
            comments: MockComments::new(),
            comments_enabled: false,
        };

        let request = AddCommentRequest {
            repo: "/test/repo".to_string(),
            base: "main".to_string(),
            head: "HEAD".to_string(),
            file: "src/app.ts".to_string(),
            side: "additions".to_string(),
            line: 42,
            body: "Test".to_string(),
            author: None,
        };

        let store = CommentsStore {
            version: 1,
            threads: vec![],
        };
        let result = services.add_comment(Path::new("/test/repo"), store, &request);

        assert!(result.is_err());
        assert_eq!(result.unwrap_err(), "Comments disabled");
    }

    #[test]
    fn add_comment_validates_side() {
        let services = AppServices {
            git: MockGit,
            comments: MockComments::new(),
            comments_enabled: true,
        };

        let request = AddCommentRequest {
            repo: "/test/repo".to_string(),
            base: "main".to_string(),
            head: "HEAD".to_string(),
            file: "src/app.ts".to_string(),
            side: "invalid".to_string(),
            line: 42,
            body: "Test".to_string(),
            author: None,
        };

        let store = CommentsStore {
            version: 1,
            threads: vec![],
        };
        let result = services.add_comment(Path::new("/test/repo"), store, &request);

        assert!(result.is_err());
        assert!(result.unwrap_err().contains("additions or deletions"));
    }

    #[test]
    fn add_comment_validates_line_number() {
        let services = AppServices {
            git: MockGit,
            comments: MockComments::new(),
            comments_enabled: true,
        };

        let request = AddCommentRequest {
            repo: "/test/repo".to_string(),
            base: "main".to_string(),
            head: "HEAD".to_string(),
            file: "src/app.ts".to_string(),
            side: "additions".to_string(),
            line: 0,
            body: "Test".to_string(),
            author: None,
        };

        let store = CommentsStore {
            version: 1,
            threads: vec![],
        };
        let result = services.add_comment(Path::new("/test/repo"), store, &request);

        assert!(result.is_err());
        assert!(result.unwrap_err().contains("positive"));
    }

    #[test]
    fn add_comment_request_deserializes_from_json() {
        // This test verifies the exact JSON format the frontend sends
        let json = r#"{
      "repo": "/home/user/repo",
      "base": "FILE",
      "head": "FILE",
      "file": "README.md",
      "side": "additions",
      "line": 10,
      "body": "Test comment",
      "author": "Me"
    }"#;

        let request: Result<AddCommentRequest, _> = serde_json::from_str(json);
        assert!(
            request.is_ok(),
            "Failed to deserialize: {:?}",
            request.err()
        );

        let req = request.unwrap();
        assert_eq!(req.repo, "/home/user/repo");
        assert_eq!(req.base, "FILE");
        assert_eq!(req.head, "FILE");
        assert_eq!(req.file, "README.md");
        assert_eq!(req.side, "additions");
        assert_eq!(req.line, 10);
        assert_eq!(req.body, "Test comment");
        assert_eq!(req.author, Some("Me".to_string()));
    }

    #[test]
    fn comment_thread_serializes_to_json() {
        let thread = CommentThread {
            id: "test-id".to_string(),
            base: "main".to_string(),
            head: "HEAD".to_string(),
            file: "src/app.ts".to_string(),
            side: "additions".to_string(),
            line: 42,
            author: "TestUser".to_string(),
            body: "Test comment".to_string(),
            created_at: "2024-01-01T00:00:00Z".to_string(),
        };

        let json = serde_json::to_string(&thread).unwrap();

        // Verify camelCase serialization
        assert!(
            json.contains("\"createdAt\""),
            "Should use camelCase: {}",
            json
        );
        assert!(
            !json.contains("\"created_at\""),
            "Should not use snake_case: {}",
            json
        );

        // Verify all fields are present
        assert!(json.contains("\"id\":\"test-id\""));
        assert!(json.contains("\"base\":\"main\""));
        assert!(json.contains("\"head\":\"HEAD\""));
        assert!(json.contains("\"file\":\"src/app.ts\""));
        assert!(json.contains("\"side\":\"additions\""));
        assert!(json.contains("\"line\":42"));
        assert!(json.contains("\"author\":\"TestUser\""));
        assert!(json.contains("\"body\":\"Test comment\""));
    }
}
