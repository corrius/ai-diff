// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod adapters;
mod app;
mod commands;
mod domain;
mod ports;
mod state;

use adapters::comments_fs::CommentsFs;
use adapters::git_cmd::GitCmd;
use app::services::AppServices;
use app::startup::parse_args;
use domain::models::StartupContext;

pub struct AppState {
  pub startup: Option<StartupContext>,
  pub services: AppServices<GitCmd, CommentsFs>,
}

fn comments_enabled() -> bool {
  std::env::var("AI_DIFF_COMMENTS")
    .map(|value| value == "1")
    .unwrap_or(false)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let startup = parse_args();
  let services = AppServices {
    git: GitCmd,
    comments: CommentsFs,
    comments_enabled: comments_enabled(),
  };

  tauri::Builder::default()
    .manage(AppState {
      startup: Some(startup),
      services,
    })
    .invoke_handler(tauri::generate_handler![
      commands::get_startup_context,
      commands::get_config,
      commands::get_refs,
      commands::get_commits,
      commands::get_diff_files,
      commands::get_diff_file,
      commands::get_comments,
      commands::add_comment,
      commands::export_comments
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
        #[cfg(feature = "mcp-debug")]
        app.handle().plugin(tauri_plugin_mcp_bridge::init())?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
