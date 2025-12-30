import { useEffect } from "react";
import type { DiffAction } from "../state/reducers";
import { getDiffFile } from "../api/client";
import { normalizePatch } from "../utils/patch";
import type { DiffFile } from "../types";

type UsePatchParams = {
  enabled: boolean;
  repoLoaded: boolean;
  repo: string;
  baseRef: string;
  headRef: string;
  refreshToken: number;
  selectedFile: DiffFile | null;
  dispatchDiff: React.Dispatch<DiffAction>;
  onError: (message: string) => void;
  onClearError: () => void;
};

export function usePatchLoader({
  enabled,
  repoLoaded,
  repo,
  baseRef,
  headRef,
  refreshToken,
  selectedFile,
  dispatchDiff,
  onError,
  onClearError,
}: UsePatchParams) {
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const stop = () => {
      active = false;
      controller.abort();
    };
    if (!enabled) {
      if (active) {
        dispatchDiff({ type: "setPatch", patch: "" });
      }
      return stop;
    }
    if (!repoLoaded) {
      return stop;
    }
    if (!selectedFile?.path) {
      if (active) {
        dispatchDiff({ type: "setPatch", patch: "" });
      }
      return stop;
    }
    const loadPatch = async () => {
      try {
        if (active) {
          dispatchDiff({ type: "setLoadingPatch", value: true });
        }
        const data = await getDiffFile(
          repo,
          baseRef,
          headRef,
          selectedFile.path,
          { signal: controller.signal }
        );
        if (!active) {
          return;
        }
        onClearError();
        dispatchDiff({
          type: "setPatch",
          patch: normalizePatch(data.patch || ""),
        });
      } catch (err) {
        if (active) {
          onError(err instanceof Error ? err.message : "Unexpected error");
        }
      } finally {
        if (active) {
          dispatchDiff({ type: "setLoadingPatch", value: false });
        }
      }
    };
    loadPatch();
    return stop;
  }, [
    enabled,
    repoLoaded,
    repo,
    baseRef,
    headRef,
    refreshToken,
    selectedFile,
    dispatchDiff,
    onError,
    onClearError,
  ]);
}
