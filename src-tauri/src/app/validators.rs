pub fn validate_ref(input: &str, name: &str) -> Result<(), String> {
    if input.trim().is_empty() {
        return Err(format!("{name} is empty"));
    }
    if input.starts_with('-') {
        return Err(format!("{name} cannot start with '-'"));
    }
    if input
        .chars()
        .any(|ch| ch.is_control() || ch.is_whitespace())
    {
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

    mod validate_ref_tests {
        use super::*;

        #[test]
        fn rejects_empty_string() {
            assert!(validate_ref("", "ref").is_err());
            assert!(validate_ref("   ", "ref").is_err());
        }

        #[test]
        fn rejects_starting_with_dash() {
            assert!(validate_ref("-bad", "ref").is_err());
            assert!(validate_ref("--verbose", "ref").is_err());
        }

        #[test]
        fn rejects_whitespace() {
            assert!(validate_ref("bad ref", "ref").is_err());
            assert!(validate_ref("ref\twith\ttabs", "ref").is_err());
            assert!(validate_ref("ref\nwith\nnewlines", "ref").is_err());
        }

        #[test]
        fn rejects_double_dots() {
            assert!(validate_ref("bad..ref", "ref").is_err());
            assert!(validate_ref("..ref", "ref").is_err());
            assert!(validate_ref("ref..", "ref").is_err());
        }

        #[test]
        fn rejects_colon() {
            assert!(validate_ref("bad:ref", "ref").is_err());
            assert!(validate_ref("origin:main", "ref").is_err());
        }

        #[test]
        fn rejects_control_characters() {
            assert!(validate_ref("ref\x00with\x00nulls", "ref").is_err());
            assert!(validate_ref("ref\x07bell", "ref").is_err());
        }

        #[test]
        fn accepts_valid_branch_names() {
            assert!(validate_ref("main", "ref").is_ok());
            assert!(validate_ref("feature/add-login", "ref").is_ok());
            assert!(validate_ref("release-v1.0.0", "ref").is_ok());
            assert!(validate_ref("HEAD", "ref").is_ok());
            assert!(validate_ref("HEAD~1", "ref").is_ok());
            assert!(validate_ref("abc123def456", "ref").is_ok());
        }

        #[test]
        fn accepts_refs_with_single_dot() {
            assert!(validate_ref("v1.0.0", "ref").is_ok());
            assert!(validate_ref("feature.name", "ref").is_ok());
        }

        #[test]
        fn includes_field_name_in_error() {
            let result = validate_ref("", "base");
            assert!(result.is_err());
            assert!(result.unwrap_err().contains("base"));
        }
    }

    mod validate_diff_path_tests {
        use super::*;

        #[test]
        fn rejects_empty_path() {
            assert!(validate_diff_path("").is_err());
            assert!(validate_diff_path("   ").is_err());
        }

        #[test]
        fn rejects_absolute_paths() {
            assert!(validate_diff_path("/abs/path").is_err());
            assert!(validate_diff_path("/etc/passwd").is_err());
        }

        #[test]
        fn rejects_path_traversal() {
            assert!(validate_diff_path("../secret").is_err());
            assert!(validate_diff_path("src/../../../etc/passwd").is_err());
            assert!(validate_diff_path("a/b/../../../c").is_err());
        }

        #[test]
        fn rejects_null_bytes() {
            assert!(validate_diff_path("file\x00name").is_err());
        }

        #[test]
        fn rejects_control_characters() {
            assert!(validate_diff_path("file\x07name").is_err());
            assert!(validate_diff_path("file\x1bname").is_err());
        }

        #[test]
        fn accepts_valid_relative_paths() {
            assert!(validate_diff_path("src/app.ts").is_ok());
            assert!(validate_diff_path("package.json").is_ok());
            assert!(validate_diff_path("src/components/Button.tsx").is_ok());
            assert!(validate_diff_path(".gitignore").is_ok());
        }

        #[test]
        fn accepts_paths_with_special_characters() {
            assert!(validate_diff_path("file-name.ts").is_ok());
            assert!(validate_diff_path("file_name.ts").is_ok());
            assert!(validate_diff_path("file.test.ts").is_ok());
        }
    }

    mod validate_side_tests {
        use super::*;

        #[test]
        fn accepts_additions() {
            assert!(validate_side("additions").is_ok());
        }

        #[test]
        fn accepts_deletions() {
            assert!(validate_side("deletions").is_ok());
        }

        #[test]
        fn rejects_other_values() {
            assert!(validate_side("other").is_err());
            assert!(validate_side("").is_err());
            assert!(validate_side("ADDITIONS").is_err());
            assert!(validate_side("add").is_err());
            assert!(validate_side("del").is_err());
        }
    }
}
