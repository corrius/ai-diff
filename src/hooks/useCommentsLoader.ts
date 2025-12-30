import { useEffect, useRef } from "react";
import type { CommentAction } from "../state/reducers";
import { getComments } from "../api/client";

type UseCommentsParams = {
  enabled: boolean;
  repo: string;
  base: string;
  head: string;
  filePath: string;
  refreshToken: number;
  dispatchComment: React.Dispatch<CommentAction>;
  onError: (message: string) => void;
  onClearError: () => void;
};

export function useCommentsLoader({
  enabled,
  repo,
  base,
  head,
  filePath,
  refreshToken,
  dispatchComment,
  onError,
  onClearError,
}: UseCommentsParams) {
  // Avoid repeated clears when comments are disabled or the file path is empty.
  const resetKeyRef = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const stop = () => {
      active = false;
      controller.abort();
    };
    if (!enabled || !filePath) {
      const resetKey = `${enabled ? "on" : "off"}:${filePath || ""}`;
      if (resetKeyRef.current !== resetKey) {
        dispatchComment({ type: "setComments", comments: [] });
        dispatchComment({ type: "setLoadingComments", value: false });
        resetKeyRef.current = resetKey;
      }
      return stop;
    }
    resetKeyRef.current = null;
    const loadComments = async () => {
      try {
        if (active) {
          dispatchComment({ type: "setLoadingComments", value: true });
        }
        const data = await getComments(repo, base, head, filePath, {
          signal: controller.signal,
        });
        if (!active) {
          return;
        }
        onClearError();
        dispatchComment({ type: "setComments", comments: data.threads });
      } catch (err) {
        if (active) {
          onError(err instanceof Error ? err.message : "Unexpected error");
        }
      } finally {
        if (active) {
          dispatchComment({ type: "setLoadingComments", value: false });
        }
      }
    };
    loadComments();
    return stop;
  }, [
    enabled,
    repo,
    base,
    head,
    filePath,
    refreshToken,
    dispatchComment,
    onError,
    onClearError,
  ]);
}
