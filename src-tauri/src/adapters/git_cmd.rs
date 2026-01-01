use crate::app::validators::validate_ref;
use crate::domain::dto::{CommitEntry, DiffFileEntry};
use crate::ports::GitPort;
use std::path::Path;
use std::process::Command;

pub struct GitCmd;

impl GitCmd {
    fn run(repo: &Path, args: &[&str]) -> Result<String, String> {
        let repo_display = repo.to_string_lossy().to_string();
        let output = Command::new("git")
            .arg("-C")
            .arg(repo)
            .args(args)
            .output()
            .map_err(|err| err.to_string())?;
        if !output.status.success() {
            let message = String::from_utf8_lossy(&output.stderr);
            let sanitized = message.replace(&repo_display, "<repo>").trim().to_string();
            if sanitized.is_empty() {
                return Err("Git command failed".to_string());
            }
            return Err(sanitized);
        }
        Ok(String::from_utf8_lossy(&output.stdout)
            .trim_end()
            .to_string())
    }

    fn parse_name_status(output: &str) -> Vec<DiffFileEntry> {
        output
            .lines()
            .filter_map(|line| {
                let mut parts = line.split('\t');
                let status = parts.next()?.to_string();
                if status.starts_with('R') {
                    let old_path = parts.next()?.to_string();
                    let path = parts.next()?.to_string();
                    return Some(DiffFileEntry {
                        status,
                        path,
                        old_path: Some(old_path),
                    });
                }
                let path = parts.next()?.to_string();
                Some(DiffFileEntry {
                    status,
                    path,
                    old_path: None,
                })
            })
            .collect()
    }
}

impl GitPort for GitCmd {
    fn is_repo(&self, repo: &Path) -> Result<bool, String> {
        let inside = Self::run(repo, &["rev-parse", "--is-inside-work-tree"])?;
        Ok(inside.trim() == "true")
    }

    fn head(&self, repo: &Path) -> Result<String, String> {
        Self::run(repo, &["symbolic-ref", "--short", "HEAD"])
    }

    fn branches(&self, repo: &Path) -> Result<Vec<String>, String> {
        let branches_raw = Self::run(
            repo,
            &["for-each-ref", "--format=%(refname:short)", "refs/heads"],
        )?;
        Ok(branches_raw
            .lines()
            .map(|line| line.trim().to_string())
            .filter(|line| !line.is_empty())
            .collect())
    }

    fn verify_ref(&self, repo: &Path, reference: &str) -> Result<(), String> {
        Self::run(repo, &["rev-parse", "--verify", reference])?;
        Ok(())
    }

    fn commits(
        &self,
        repo: &Path,
        reference: &str,
        limit: i64,
    ) -> Result<Vec<CommitEntry>, String> {
        let count = if limit > 0 { limit } else { 50 };
        let raw = Self::run(
            repo,
            &[
                "log",
                "--pretty=format:%H\t%s\t%ad",
                "--date=short",
                "-n",
                &count.to_string(),
                reference,
            ],
        )?;
        Ok(raw
            .lines()
            .filter_map(|line| {
                let mut parts = line.split('\t');
                Some(CommitEntry {
                    sha: parts.next()?.to_string(),
                    subject: parts.next()?.to_string(),
                    date: parts.next().unwrap_or("").to_string(),
                })
            })
            .collect())
    }

    fn diff_files(
        &self,
        repo: &Path,
        base: &str,
        head: &str,
    ) -> Result<Vec<DiffFileEntry>, String> {
        validate_ref(base, "base")?;
        validate_ref(head, "head")?;
        let range = format!("{}..{}", base, head);
        let raw = Self::run(repo, &["diff", "--name-status", "--find-renames", &range])?;
        Ok(Self::parse_name_status(&raw))
    }

    fn diff_file(&self, repo: &Path, base: &str, head: &str, path: &str) -> Result<String, String> {
        validate_ref(base, "base")?;
        validate_ref(head, "head")?;
        let range = format!("{}..{}", base, head);
        Self::run(repo, &["diff", "--unified=3", &range, "--", path])
    }

    fn show_file(&self, repo: &Path, reference: &str, path: &str) -> Result<String, String> {
        validate_ref(reference, "reference")?;
        Self::run(repo, &["show", &format!("{reference}:{path}")])
    }
}
