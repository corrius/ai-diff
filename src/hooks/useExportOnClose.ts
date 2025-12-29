import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

type UseExportParams = {
  enabled: boolean;
  repo: string;
  commentBase: string;
  commentHead: string;
  commentFilePath: string;
  exportPath: string | null;
  exportStdout: boolean;
  exportAll: boolean;
  exportComments: (payload: {
    repo: string;
    base: string;
    head: string;
    file: string;
    path: string | null;
    all: boolean;
    stdout: boolean;
  }) => Promise<void>;
  onError: (message: string) => void;
};

export function useExportOnClose({
  enabled,
  repo,
  commentBase,
  commentHead,
  commentFilePath,
  exportPath,
  exportStdout,
  exportAll,
  exportComments,
  onError,
}: UseExportParams) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    let cleanup: (() => void) | null = null;
    const windowHandle = getCurrentWindow();
    void (async () => {
      const unlisten = await windowHandle.onCloseRequested(async (event) => {
        event.preventDefault();
        try {
          if (repo && (commentFilePath || exportAll)) {
            await exportComments({
              repo,
              base: commentBase,
              head: commentHead,
              file: commentFilePath || "",
              path: exportPath,
              all: exportAll,
              stdout: exportStdout && !exportPath,
            });
          }
        } catch (err) {
          onError(err instanceof Error ? err.message : "Export failed");
        } finally {
          await windowHandle.close();
        }
      });
      if (active) {
        cleanup = unlisten;
      } else {
        unlisten();
      }
    })();
    return () => {
      active = false;
      if (cleanup) {
        cleanup();
      }
    };
  }, [
    enabled,
    repo,
    commentBase,
    commentHead,
    commentFilePath,
    exportPath,
    exportStdout,
    exportAll,
    exportComments,
    onError,
  ]);
}
