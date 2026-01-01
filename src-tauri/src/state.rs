use crate::ports::GitPort;
use std::path::{Path, PathBuf};

pub fn ensure_repo(git: &dyn GitPort, repo: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(repo);
    if !path.exists() {
        return Err("Repo path does not exist".into());
    }
    let canonical = path
        .canonicalize()
        .map_err(|err| format!("Failed to resolve repo path: {err}"))?;
    if !canonical.is_dir() {
        return Err("Repo path is not a directory".into());
    }
    let inside = git.is_repo(&canonical)?;
    if !inside {
        return Err("Not a git repository".into());
    }
    Ok(canonical)
}

pub fn resolve_export_path(repo: &Path, raw: &str) -> Result<PathBuf, String> {
    if raw.trim().is_empty() {
        return Err("Export path is empty".into());
    }
    let candidate = Path::new(raw);
    if candidate.is_absolute() {
        return Err("Export path must be relative".into());
    }
    if candidate
        .components()
        .any(|component| matches!(component, std::path::Component::ParentDir))
    {
        return Err("Export path cannot contain '..'".into());
    }
    if raw.contains('\0') {
        return Err("Export path contains invalid characters".into());
    }
    let exports_dir = repo.join(".ai-diff").join("exports");
    Ok(exports_dir.join(candidate))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_export_path_rejects_absolute() {
        let repo = std::env::temp_dir().join("ai-diff-test-repo");
        let result = resolve_export_path(&repo, "/etc/passwd");
        assert!(result.is_err());
    }

    #[test]
    fn resolve_export_path_rejects_parent_dir() {
        let repo = std::env::temp_dir().join("ai-diff-test-repo");
        let result = resolve_export_path(&repo, "../escape.json");
        assert!(result.is_err());
    }

    #[test]
    fn resolve_export_path_accepts_relative() {
        let repo = std::env::temp_dir().join("ai-diff-test-repo");
        let result = resolve_export_path(&repo, "review/output.json").unwrap();
        assert_eq!(result, repo.join(".ai-diff/exports/review/output.json"));
    }
}
