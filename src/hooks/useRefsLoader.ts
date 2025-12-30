import { useEffect } from "react";
import type { Dispatch, SetStateAction } from "react";
import { getRefs } from "../api/client";
import { DEFAULT_BASE_REF, DEFAULT_HEAD_REF } from "../types";

type UseRefsParams = {
  enabled: boolean;
  repo: string;
  refreshToken: number;
  setBranches: (branches: string[]) => void;
  setHeadRef: Dispatch<SetStateAction<string>>;
  setBaseRef: Dispatch<SetStateAction<string>>;
  onError: (message: string) => void;
  onClearError: () => void;
};

export function useRefsLoader({
  enabled,
  repo,
  refreshToken,
  setBranches,
  setHeadRef,
  setBaseRef,
  onError,
  onClearError,
}: UseRefsParams) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    const controller = new AbortController();
    const loadRefs = async () => {
      try {
        onClearError();
        const refs = await getRefs(repo, { signal: controller.signal });
        if (!active) {
          return;
        }
        setBranches(refs.branches);
        setHeadRef((prev) =>
          !prev || prev === DEFAULT_HEAD_REF ? refs.head || DEFAULT_HEAD_REF : prev
        );
        setBaseRef((prev) => prev || refs.defaultBase || DEFAULT_BASE_REF);
      } catch (err) {
        if (active) {
          onError(err instanceof Error ? err.message : "Unexpected error");
        }
      }
    };
    loadRefs();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    enabled,
    repo,
    refreshToken,
    setBranches,
    setHeadRef,
    setBaseRef,
    onError,
    onClearError,
  ]);
}
