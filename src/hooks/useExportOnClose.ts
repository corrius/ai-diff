import { useEffect, useRef } from "react";
import { reportError } from "../utils/telemetry";
import { isTauriRuntime } from "../utils/tauri";

type WindowHandle = Awaited<
  ReturnType<typeof import("@tauri-apps/api/window")["getCurrentWindow"]>
>;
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

const sanitizeMessage = (message: string) => message.replace(/\s+/g, " ").trim();
// After a few failures, allow exit to avoid trapping the user in a retry loop.
const MAX_EXPORT_FAILURES = 3;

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
  const exportFailureCountRef = useRef(0);
  const allowCloseWithoutExportRef = useRef(false);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    exportFailureCountRef.current = 0;
    let cleanup: (() => void) | null = null;
    const startListener = async () => {
      let windowHandle: WindowHandle | null = null;
      let unlisten: (() => void) | null = null;
      const removeListener = () => {
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
      try {
        if (!isTauriRuntime()) {
          onError("Export on close is only available in the Tauri app.");
          return;
        }
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        windowHandle = getCurrentWindow();
      } catch (error) {
        reportError(error, "export.onClose.import");
        onError("Export on close is only available in the Tauri app.");
        return;
      }
      const attemptExport = async () => {
        try {
          if (allowCloseWithoutExportRef.current) {
            return true;
          }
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
          exportFailureCountRef.current = 0;
          allowCloseWithoutExportRef.current = false;
          return true;
        } catch (err) {
          exportFailureCountRef.current += 1;
          const message = sanitizeMessage(
            err instanceof Error ? err.message : "Export failed"
          );
          reportError(err, "export.onClose", {
            attempt: exportFailureCountRef.current,
          });
          if (exportFailureCountRef.current >= MAX_EXPORT_FAILURES) {
            allowCloseWithoutExportRef.current = true;
            onError(`${message} Close again to exit without export.`);
            return false;
          }
          onError(`${message} Close again to retry or force exit.`);
          return false;
        }
      };
      const closeWindow = async () => {
        removeListener();
        try {
          await windowHandle?.close();
        } catch (closeError) {
          reportError(closeError, "export.onClose.close");
        }
      };
      const handleCloseRequest = async (event: { preventDefault: () => void }) => {
        // Prevent default so we can finish export before deciding to close.
        event.preventDefault();
        const shouldClose = await attemptExport();
        if (shouldClose) {
          await closeWindow();
        }
      };
      unlisten = await windowHandle.onCloseRequested((event) => {
        void handleCloseRequest(event);
      });
      if (active) {
        cleanup = removeListener;
      } else {
        removeListener();
      }
    };
    void startListener().catch((error) => {
      reportError(error, "export.onClose.attach");
      onError("Export on close is only available in the Tauri app.");
    });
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
