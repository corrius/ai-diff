import { useEffect, useRef } from "react";
import type { RequestOptions } from "../api/client";
import type { SingleFileState, StartupContext, ViewMode } from "../types";
import { VIEW_MODES } from "../types";
import { reportError } from "../utils/telemetry";
import {
  MAX_URL_NAME_LENGTH,
  MAX_URL_PARAM_LENGTH,
  MAX_URL_QUERY_LENGTH,
  MAX_URL_TEXT_LENGTH,
} from "../constants";

const isViewMode = (value: string): value is ViewMode =>
  (VIEW_MODES as readonly string[]).includes(value);
const isSafePathParam = (value: string, allowLeadingSlash: boolean) => {
  if (!value || value.includes("\0")) {
    return false;
  }
  if (value.length > MAX_URL_PARAM_LENGTH) {
    return false;
  }
  if (!allowLeadingSlash && value.startsWith("/")) {
    return false;
  }
  return !value.split("/").includes("..");
};

const isSafeNameParam = (value: string) => {
  if (!value || value.includes("\0")) {
    return false;
  }
  return value.length <= MAX_URL_NAME_LENGTH;
};
const MAX_STARTUP_RETRIES = 2;
// With MAX_STARTUP_RETRIES=2, max base delay is 400ms plus jitter.
const RETRY_BASE_DELAY_MS = 200;
// Cap retry delay to avoid excessive waits during startup.
const MAX_RETRY_DELAY_MS = 1000;
const READY_FALLBACK_DELAY_MS = 5000;
export const getStartupRetryDelay = (
  baseDelay: number,
  randomFn: () => number = Math.random
) => {
  const cappedDelay = Math.min(baseDelay, MAX_RETRY_DELAY_MS);
  const minDelay = Math.max(50, Math.round(cappedDelay * 0.25));
  return Math.round(minDelay + randomFn() * (cappedDelay - minDelay));
};

type UseStartupParams = {
  getStartup: (options?: RequestOptions) => Promise<StartupContext | null>;
  setViewMode: (mode: ViewMode) => void;
  setRepo: (repo: string) => void;
  setBaseRef: (base: string) => void;
  setHeadRef: (head: string) => void;
  setExportPath: (path: string | null) => void;
  setExportStdout: (value: boolean) => void;
  setExportAll: (value: boolean) => void;
  setStartupFilePath: (path: string | null) => void;
  setSingleFile: (file: SingleFileState | null) => void;
  setAppReady: (ready: boolean) => void;
  onError?: (message: string) => void;
};

export function useStartupContext({
  getStartup,
  setViewMode,
  setRepo,
  setBaseRef,
  setHeadRef,
  setExportPath,
  setExportStdout,
  setExportAll,
  setStartupFilePath,
  setSingleFile,
  setAppReady,
  onError,
}: UseStartupParams) {
  const retryCountRef = useRef(0);
  const retryTimeoutRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(
    null
  );
  const readyTimeoutRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(
    null
  );
  const reportedErrorRef = useRef(false);
  const onErrorRef = useRef(onError);
  // Keep a stable ref so onError does not force effect restarts.
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);
  useEffect(() => {
    let active = true;
    retryCountRef.current = 0;
    reportedErrorRef.current = false;
    if (retryTimeoutRef.current !== null) {
      globalThis.clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    if (readyTimeoutRef.current !== null) {
      globalThis.clearTimeout(readyTimeoutRef.current);
      readyTimeoutRef.current = null;
    }
    const controller = new AbortController();
    const reportFallback = () => {
      const hasQuery =
        typeof window !== "undefined" && window.location.search.length > 0;
      if (!hasQuery) {
        return;
      }
      if (reportedErrorRef.current) {
        return;
      }
      reportedErrorRef.current = true;
      const retries = retryCountRef.current;
      const label = retries === 1 ? "retry" : "retries";
      onErrorRef.current?.(
        `Startup context unavailable after ${retries} ${label}. Using URL parameters; check startup args or reload.`
      );
    };
    const scheduleAppReadyFallback = () => {
      if (readyTimeoutRef.current !== null) {
        return;
      }
      readyTimeoutRef.current = globalThis.setTimeout(() => {
        if (active) {
          setAppReady(true);
        }
      }, READY_FALLBACK_DELAY_MS);
    };
    const applyUrlParams = () => {
      if (window.location.search.length > MAX_URL_QUERY_LENGTH) {
        reportError(
          new Error("Startup query string exceeds size limit."),
          "startup.context",
          { length: window.location.search.length }
        );
        setAppReady(true);
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const text = params.get("text");
      const repoParam = params.get("repo");
      const baseParam = params.get("base");
      const headParam = params.get("head");
      const safeRepo = repoParam
        ? isSafePathParam(repoParam, true)
          ? repoParam
          : null
        : null;
      const safeBase = baseParam
        ? isSafePathParam(baseParam, false)
          ? baseParam
          : null
        : null;
      const safeHead = headParam
        ? isSafePathParam(headParam, false)
          ? headParam
          : null
        : null;
      if (safeRepo) {
        setViewMode("diff");
        setRepo(safeRepo);
        if (safeBase) {
          setBaseRef(safeBase);
        }
        if (safeHead) {
          setHeadRef(safeHead);
        }
      }
      if (text) {
        // URL text is treated as plain text and length-limited before use.
        if (text.length > MAX_URL_TEXT_LENGTH) {
          reportError(
            new Error("Startup text parameter exceeds size limit."),
            "startup.context",
            { length: text.length }
          );
          setAppReady(true);
          return;
        }
        if (text.includes("\0")) {
          reportError(
            new Error("Startup text parameter contains null bytes."),
            "startup.context"
          );
          setAppReady(true);
          return;
        }
        const rawName = params.get("name");
        const name = rawName && isSafeNameParam(rawName) ? rawName : "Document";
        setViewMode("file");
        setSingleFile({ name, contents: text, key: name });
        setAppReady(true);
        return;
      }
      if (safeRepo) {
        scheduleAppReadyFallback();
        return;
      }
      setAppReady(true);
    };
    const loadStartup = async () => {
      if (!active) {
        return;
      }
      try {
        const context = await getStartup({ signal: controller.signal });
        if (!active) {
          return;
        }
        if (!context) {
          applyUrlParams();
          return;
        }
        const modeValue = context.mode || "diff";
        const mode: ViewMode = isViewMode(modeValue) ? modeValue : "diff";
        setViewMode(mode);
        if (context.repo) {
          setRepo(context.repo);
        }
        if (context.filePath) {
          setStartupFilePath(context.filePath);
        }
        if (context.base) {
          setBaseRef(context.base);
        }
        if (context.head) {
          setHeadRef(context.head);
        }
        if (context.exportPath) {
          setExportPath(context.exportPath);
        }
        if (context.exportStdout) {
          setExportStdout(true);
        }
        if (context.exportAll) {
          setExportAll(true);
        }
        if (context.textTruncated) {
          onErrorRef.current?.("Startup text was truncated to fit size limits.");
        }
        // Use name (filename) as key to avoid absolute path validation issues
        const fileKey = context.name || "Scratch";
        if (mode === "diff") {
          if (context.repo && !context.text) {
            scheduleAppReadyFallback();
          }
          if (context.text && !context.repo) {
            setSingleFile({
              name: context.name || context.file || "Scratch",
              contents: context.text,
              key: fileKey,
            });
            setViewMode("file");
            setAppReady(true);
          }
        } else if (context.text) {
          setSingleFile({
            name: context.name || context.file || "Scratch",
            contents: context.text,
            key: fileKey,
          });
          setAppReady(true);
        }
      } catch (error) {
        if (error instanceof Error && error.message === "Request aborted") {
          if (active) {
            setAppReady(true);
          }
          return;
        }
        reportError(error, "startup.context");
        if (active && retryCountRef.current < MAX_STARTUP_RETRIES) {
          const baseDelay = RETRY_BASE_DELAY_MS * 2 ** retryCountRef.current;
          // Spread retries between 25% and 100% of the base delay.
          const delay = getStartupRetryDelay(baseDelay);
          retryCountRef.current += 1;
          retryTimeoutRef.current = globalThis.setTimeout(loadStartup, delay);
          return;
        }
        if (active) {
          reportFallback();
          applyUrlParams();
        }
      }
    };
    loadStartup();
    return () => {
      active = false;
      if (retryTimeoutRef.current !== null) {
        globalThis.clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
      if (readyTimeoutRef.current !== null) {
        globalThis.clearTimeout(readyTimeoutRef.current);
        readyTimeoutRef.current = null;
      }
      controller.abort();
    };
  }, [
    getStartup,
    setAppReady,
    setBaseRef,
    setExportAll,
    setExportPath,
    setExportStdout,
    setHeadRef,
    setRepo,
    setSingleFile,
    setStartupFilePath,
    setViewMode,
  ]);
}
