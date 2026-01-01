use crate::domain::models::StartupContext;
use base64::Engine;
use std::fs;
use std::io::Read;
use std::path::Path;
use std::process::Command;

const DEFAULT_MAX_STDIN_BYTES: u64 = 5 * 1024 * 1024;

fn get_max_stdin_bytes() -> u64 {
    std::env::var("AI_DIFF_MAX_STDIN_BYTES")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(DEFAULT_MAX_STDIN_BYTES)
}

fn detect_git_root(path: &Path) -> Option<String> {
    let dir = if path.is_dir() { path } else { path.parent()? };
    if !dir.exists() {
        return None;
    }
    let output = Command::new("git")
        .arg("-C")
        .arg(dir)
        .arg("rev-parse")
        .arg("--show-toplevel")
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let root = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if root.is_empty() {
        None
    } else {
        let root_path = Path::new(&root);
        if root.contains('\0') || !root_path.is_absolute() || !root_path.exists() {
            return None;
        }
        Some(root)
    }
}

#[cfg(test)]
fn parse_args_from_strs(args: &[&str]) -> StartupContext {
    parse_args_from(args.iter().map(|value| value.to_string()))
}

pub fn parse_args() -> StartupContext {
    parse_args_from(std::env::args().skip(1))
}

fn parse_args_from<I>(args: I) -> StartupContext
where
    I: IntoIterator<Item = String>,
{
    let mut mode = "diff".to_string();
    let mut repo: Option<String> = None;
    let mut base: Option<String> = None;
    let mut head: Option<String> = None;
    let mut file: Option<String> = None;
    let mut file_path: Option<String> = None;
    let mut name: Option<String> = None;
    let mut text: Option<String> = None;
    let mut text_truncated: Option<bool> = None;
    let mut export_path: Option<String> = None;
    let mut export_stdout = false;
    let mut export_all = false;
    let mut args = args.into_iter();
    let mut has_args = false;
    let mut repo_arg = false;
    let mut mode_arg = false;

    while let Some(arg) = args.next() {
        has_args = true;
        match arg.as_str() {
            "--repo" => {
                repo_arg = true;
                repo = args.next();
            }
            "--base" => base = args.next(),
            "--head" => head = args.next(),
            "--file" => file = args.next(),
            "--open-file" => {
                mode = "file".to_string();
                file_path = args.next();
            }
            "--text" => {
                mode = "text".to_string();
                text = args.next();
            }
            "--text-base64" => {
                mode = "text".to_string();
                if let Some(encoded) = args.next() {
                    if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(encoded) {
                        text = String::from_utf8(decoded).ok();
                    }
                }
            }
            "--stdin" => {
                mode = "text".to_string();
                let mut buffer = String::new();
                let stdin = std::io::stdin();
                let handle = stdin.lock();
                let max_bytes = get_max_stdin_bytes();
                let mut limited = handle.take(max_bytes);
                match limited.read_to_string(&mut buffer) {
                    Ok(_) => {
                        let mut inner = limited.into_inner();
                        let mut extra = [0u8; 1];
                        let extra_read = inner.read(&mut extra).unwrap_or(0);
                        if extra_read > 0 {
                            eprintln!("Warning: stdin input truncated at {max_bytes} bytes.");
                            text_truncated = Some(true);
                        }
                        text = Some(buffer);
                    }
                    Err(err) => {
                        eprintln!("Warning: failed to read stdin for --stdin: {err}");
                    }
                }
            }
            "--name" => name = args.next(),
            "--mode" => {
                if let Some(value) = args.next() {
                    mode = value;
                    mode_arg = true;
                }
            }
            "--export" => export_path = args.next(),
            "--stdout" => export_stdout = true,
            "--export-all" => export_all = true,
            _ => {}
        }
    }

    // Explicit --repo should imply diff mode unless the caller forced a mode.
    let force_diff = repo_arg && !mode_arg;
    if force_diff {
        mode = "diff".to_string();
    }

    if mode == "file" {
        if let Some(path) = &file_path {
            if let Ok(contents) = fs::read_to_string(path) {
                text = Some(contents);
            }
            if name.is_none() {
                if let Some(file_name) = Path::new(path).file_name() {
                    name = Some(file_name.to_string_lossy().to_string());
                }
            }
            if file.is_none() {
                file = Some(path.clone());
            }
        }
    }

    if let Some(path) = &file_path {
        let detected_repo = detect_git_root(Path::new(path));
        if let Some(found) = detected_repo {
            repo = Some(found);
            let has_explicit_refs = base.is_some() || head.is_some();
            let should_force_diff_from_refs = !mode_arg && !force_diff && has_explicit_refs;
            if should_force_diff_from_refs {
                mode = "diff".to_string();
            }
        } else if !repo_arg {
            repo = None;
            if mode != "text" {
                mode = "file".to_string();
            }
        }
    }

    if mode == "text" && name.is_none() {
        name = Some("Scratch".to_string());
    }

    if export_path.is_none() && has_args && !export_stdout {
        export_stdout = true;
        eprintln!("Info: defaulting export output to stdout.");
    }

    StartupContext {
        mode,
        repo,
        base,
        head,
        file,
        file_path,
        name,
        text,
        text_truncated,
        export_path,
        export_stdout: Some(export_stdout),
        export_all: Some(export_all),
    }
}

#[cfg(test)]
mod tests {
    use super::parse_args_from_strs;

    #[test]
    fn open_file_prefers_file_mode_without_explicit_repo() {
        let context = parse_args_from_strs(&["--open-file", "/tmp/non-existent-file.txt"]);
        assert_eq!(context.mode, "file");
    }

    #[test]
    fn open_file_uses_diff_mode_when_repo_is_explicit() {
        let context = parse_args_from_strs(&["--repo", "/tmp/repo", "--open-file", "README.md"]);
        assert_eq!(context.mode, "diff");
    }

    #[test]
    fn open_file_keeps_file_mode_without_repo_even_with_refs() {
        let context = parse_args_from_strs(&[
            "--open-file",
            "/tmp/non-existent-file.txt",
            "--base",
            "main",
            "--head",
            "feature",
        ]);
        assert_eq!(context.mode, "file");
        assert!(context.repo.is_none());
    }
}
