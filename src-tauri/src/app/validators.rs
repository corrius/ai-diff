pub fn validate_ref(input: &str, name: &str) -> Result<(), String> {
  if input.trim().is_empty() {
    return Err(format!("{name} is empty"));
  }
  if input.starts_with('-') {
    return Err(format!("{name} cannot start with '-'"));
  }
  if input.chars().any(|ch| ch.is_control() || ch.is_whitespace()) {
    return Err(format!("{name} contains invalid characters"));
  }
  if input.contains("..") {
    return Err(format!("{name} contains invalid sequences"));
  }
  if input.contains(':') {
    return Err(format!("{name} contains invalid characters"));
  }
  Ok(())
}

pub fn validate_diff_path(path: &str) -> Result<(), String> {
  if path.trim().is_empty() {
    return Err("Path is empty".into());
  }
  if path.starts_with('/') || path.contains("..") {
    return Err("Path must be repo-relative".into());
  }
  if path.chars().any(|ch| ch == '\0' || ch.is_control()) {
    return Err("Path contains invalid characters".into());
  }
  Ok(())
}

pub fn validate_side(side: &str) -> Result<(), String> {
  if side != "additions" && side != "deletions" {
    return Err("Side must be additions or deletions".into());
  }
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn validate_ref_rejects_invalid() {
    assert!(validate_ref("", "ref").is_err());
    assert!(validate_ref("-bad", "ref").is_err());
    assert!(validate_ref("bad ref", "ref").is_err());
    assert!(validate_ref("bad..ref", "ref").is_err());
    assert!(validate_ref("bad:ref", "ref").is_err());
    assert!(validate_ref("main", "ref").is_ok());
  }

  #[test]
  fn validate_diff_path_rejects_traversal() {
    assert!(validate_diff_path("../secret").is_err());
    assert!(validate_diff_path("/abs/path").is_err());
    assert!(validate_diff_path("src/app.ts").is_ok());
  }

  #[test]
  fn validate_side_accepts_only_two_values() {
    assert!(validate_side("additions").is_ok());
    assert!(validate_side("deletions").is_ok());
    assert!(validate_side("other").is_err());
  }
}
