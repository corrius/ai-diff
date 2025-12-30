import { useEffect } from "react";
import { getCommits } from "../api/client";
import type { Commit } from "../types";

type UseCommitsParams = {
  enabled: boolean;
  repo: string;
  reference: string;
  refreshToken: number;
  setCommits: (commits: Commit[]) => void;
  onError: (message: string) => void;
  onClearError: () => void;
};

export function useCommitsLoader({
  enabled,
  repo,
  reference,
  refreshToken,
  setCommits,
  onError,
  onClearError,
}: UseCommitsParams) {
  useEffect(() => {
    if (!enabled || !reference) {
      return;
    }
    let active = true;
    const controller = new AbortController();
    const loadCommits = async () => {
      try {
        onClearError();
        const data = await getCommits(repo, reference, 50, {
          signal: controller.signal,
        });
        if (!active) {
          return;
        }
        setCommits(data.commits);
      } catch (err) {
        if (active) {
          onError(err instanceof Error ? err.message : "Unexpected error");
        }
      }
    };
    loadCommits();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    enabled,
    repo,
    reference,
    refreshToken,
    setCommits,
    onError,
    onClearError,
  ]);
}
