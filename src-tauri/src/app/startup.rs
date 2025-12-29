use base64::Engine;
use crate::domain::models::StartupContext;
use std::fs;
use std::io::Read;
use std::path::Path;
use std::process::Command;

fn detect_git_root(path: &Path) -> Option<String> {
  let dir = if path.is_dir() {
    path
  } else {
    path.parent()?
  };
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
    Some(root)
  }
}

pub fn parse_args() -> StartupContext {
  let mut mode = "diff".to_string();
  let mut repo: Option<String> = None;
  let mut base: Option<String> = None;
  let mut head: Option<String> = None;
  let mut file: Option<String> = None;
  let mut file_path: Option<String> = None;
  let mut name: Option<String> = None;
  let mut text: Option<String> = None;
  let mut export_path: Option<String> = None;
  let mut export_stdout = false;
  let mut export_all = false;
  let mut args = std::env::args().skip(1).peekable();
  let mut has_args = false;

  while let Some(arg) = args.next() {
    has_args = true;
    match arg.as_str() {
      "--repo" => repo = args.next(),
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
        if std::io::stdin().read_to_string(&mut buffer).is_ok() {
          text = Some(buffer);
        }
      }
      "--name" => name = args.next(),
      "--mode" => {
        if let Some(value) = args.next() {
          mode = value;
        }
      }
      "--export" => export_path = args.next(),
      "--stdout" => export_stdout = true,
      "--export-all" => export_all = true,
      _ => {}
    }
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
      mode = "diff".to_string();
    } else {
      repo = None;
      if mode != "text" {
        mode = "file".to_string();
      }
    }
  }

  if mode == "text" && name.is_none() {
    name = Some("Scratch".to_string());
  }

  if export_path.is_none() && has_args {
    export_stdout = true;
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
    export_path,
    export_stdout: Some(export_stdout),
    export_all: Some(export_all),
  }
}
