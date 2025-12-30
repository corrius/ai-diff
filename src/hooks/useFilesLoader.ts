import { useEffect } from "react";
import { getDiffFiles } from "../api/client";
import type { CommentAction, DiffAction } from "../state/reducers";
import { DEFAULT_BASE_REF, DEFAULT_HEAD_REF } from "../types";
import type { DiffFile } from "../types";

type UseFilesParams = {
  enabled: boolean;
  repo: string;
  baseRef: string;
  headRef: string;
  refreshToken: number;
  startupFilePath: string | null;
  setAppReady: (ready: boolean) => void;
  selectFile: (file: DiffFile | null) => void;
  dispatchDiff: React.Dispatch<DiffAction>;
  dispatchComment: React.Dispatch<CommentAction>;
  onError: (message: string) => void;
  onClearError: () => void;
};

export function useFilesLoader({
  enabled,
  repo,
  baseRef,
  headRef,
  refreshToken,
  startupFilePath,
  setAppReady,
  selectFile,
  dispatchDiff,
  dispatchComment,
  onError,
  onClearError,
}: UseFilesParams) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    const controller = new AbortController();
    const baseValue = baseRef || DEFAULT_BASE_REF;
    const headValue = headRef || DEFAULT_HEAD_REF;
    const loadFiles = async () => {
      try {
        dispatchDiff({ type: "setLoadingFiles", value: true });
        onClearError();
        const filesData = await getDiffFiles(repo, baseValue, headValue, {
          signal: controller.signal,
        });
        if (!active) {
          return;
        }
        dispatchDiff({ type: "setFiles", files: filesData });
        if (startupFilePath && repo) {
          const normalizedRepo = repo.replace(/\/+$/, "");
          const relative = startupFilePath.startsWith(normalizedRepo + "/")
            ? startupFilePath.slice(normalizedRepo.length + 1)
            : startupFilePath;
          const match = filesData.find((file) => file.path === relative);
          selectFile(match || filesData[0] || null);
        } else {
          selectFile(filesData[0] || null);
        }
        dispatchDiff({ type: "setPatch", patch: "" });
        dispatchComment({ type: "setDraftLine", line: null });
        dispatchComment({ type: "setDraftBody", body: "" });
        if (filesData.length === 0) {
          dispatchComment({ type: "setComments", comments: [] });
        }
      } catch (err) {
        if (active) {
          onError(err instanceof Error ? err.message : "Unexpected error");
        }
      } finally {
        if (active) {
          dispatchDiff({ type: "setLoadingFiles", value: false });
          setAppReady(true);
        }
      }
    };
    loadFiles();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    enabled,
    repo,
    baseRef,
    headRef,
    refreshToken,
    startupFilePath,
    selectFile,
    dispatchDiff,
    dispatchComment,
    setAppReady,
    onError,
    onClearError,
  ]);
}
