use crate::domain::dto::{CommitEntry, DiffFileEntry};
use crate::domain::models::CommentsStore;

pub trait GitPort {
    fn is_repo(&self, repo: &std::path::Path) -> Result<bool, String>;
    fn head(&self, repo: &std::path::Path) -> Result<String, String>;
    fn branches(&self, repo: &std::path::Path) -> Result<Vec<String>, String>;
    fn verify_ref(&self, repo: &std::path::Path, reference: &str) -> Result<(), String>;
    fn commits(
        &self,
        repo: &std::path::Path,
        reference: &str,
        limit: i64,
    ) -> Result<Vec<CommitEntry>, String>;
    fn diff_files(
        &self,
        repo: &std::path::Path,
        base: &str,
        head: &str,
    ) -> Result<Vec<DiffFileEntry>, String>;
    fn diff_file(
        &self,
        repo: &std::path::Path,
        base: &str,
        head: &str,
        path: &str,
    ) -> Result<String, String>;
    fn show_file(
        &self,
        repo: &std::path::Path,
        reference: &str,
        path: &str,
    ) -> Result<String, String>;
}

pub trait CommentsPort {
    fn load(&self, repo: &std::path::Path) -> Result<CommentsStore, String>;
    fn save(&self, repo: &std::path::Path, data: &CommentsStore) -> Result<(), String>;
}
