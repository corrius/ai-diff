use crate::app::validators::validate_diff_path;
use crate::domain::dto::{
    AddCommentRequest, CommentsResponse, CommitsResponse, ConfigResponse, DiffFileResponse,
    DiffFilesResponse, ExportCommentsRequest, RefsResponse,
};
use crate::domain::models::{CommentThread, StartupContext};
use crate::ports::CommentsPort;
use crate::AppState;
use std::fs;

#[tauri::command]
pub fn get_startup_context(state: tauri::State<AppState>) -> Option<StartupContext> {
    state.startup.clone()
}

#[tauri::command]
pub fn get_config(state: tauri::State<AppState>) -> Result<ConfigResponse, String> {
    state.services.get_config()
}

#[tauri::command]
pub fn get_refs(state: tauri::State<AppState>, repo: String) -> Result<RefsResponse, String> {
    let repo = crate::state::ensure_repo(&state.services.git, &repo)?;
    state.services.get_refs(&repo)
}

#[tauri::command]
pub fn get_commits(
    state: tauri::State<AppState>,
    repo: String,
    reference: String,
    limit: i64,
) -> Result<CommitsResponse, String> {
    let repo = crate::state::ensure_repo(&state.services.git, &repo)?;
    state.services.get_commits(&repo, &reference, limit)
}

#[tauri::command]
pub fn get_diff_files(
    state: tauri::State<AppState>,
    repo: String,
    base: String,
    head: String,
) -> Result<DiffFilesResponse, String> {
    let repo = crate::state::ensure_repo(&state.services.git, &repo)?;
    state.services.get_diff_files(&repo, &base, &head)
}

#[tauri::command]
pub fn get_diff_file(
    state: tauri::State<AppState>,
    repo: String,
    base: String,
    head: String,
    path: String,
) -> Result<DiffFileResponse, String> {
    let repo = crate::state::ensure_repo(&state.services.git, &repo)?;
    state.services.get_diff_file(&repo, &base, &head, &path)
}

#[tauri::command]
pub fn get_comments(
    state: tauri::State<AppState>,
    repo: String,
    base: String,
    head: String,
    file: String,
) -> Result<CommentsResponse, String> {
    validate_diff_path(&file)?;
    let repo = crate::state::ensure_repo(&state.services.git, &repo)?;
    state.services.get_comments(&repo, &base, &head, &file)
}

#[tauri::command]
pub fn add_comment(
    state: tauri::State<AppState>,
    payload: AddCommentRequest,
) -> Result<CommentThread, String> {
    validate_diff_path(&payload.file)?;
    let repo = crate::state::ensure_repo(&state.services.git, &payload.repo)?;
    let store = state.services.comments.load(&repo)?;
    state.services.add_comment(&repo, store, &payload)
}

#[tauri::command]
pub fn export_comments(
    state: tauri::State<AppState>,
    payload: ExportCommentsRequest,
) -> Result<(), String> {
    validate_diff_path(&payload.file)?;
    let repo = crate::state::ensure_repo(&state.services.git, &payload.repo)?;
    let store = state.services.comments.load(&repo)?;
    let threads = state.services.export_comments(
        &repo,
        store,
        &payload.base,
        &payload.head,
        &payload.file,
        payload.all.unwrap_or(false),
    )?;
    let json = serde_json::to_string_pretty(&threads).map_err(|err| err.to_string())?;
    let has_path = payload.path.is_some();
    if let Some(path_value) = payload.path {
        let safe_path = crate::state::resolve_export_path(&repo, &path_value)?;
        if let Some(parent) = safe_path.parent() {
            fs::create_dir_all(parent).map_err(|err| err.to_string())?;
        }
        fs::write(safe_path, &json).map_err(|err| err.to_string())?;
    }
    if payload.stdout.unwrap_or(false) && !has_path {
        println!("{json}");
    }
    Ok(())
}
