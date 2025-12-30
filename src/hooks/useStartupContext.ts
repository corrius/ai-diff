import { useEffect } from "react";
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
}: UseStartupParams) {
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const loadStartup = async () => {
      try {
        const context = await getStartup({ signal: controller.signal });
        if (!active) {
          return;
        }
        if (!context) {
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
            const rawName = params.get("name");
            const name = rawName && isSafeNameParam(rawName) ? rawName : "Document";
            setViewMode("file");
            setSingleFile({ name, contents: text, key: name });
            setAppReady(true);
            return;
          }
          if (!safeRepo) {
            setAppReady(true);
          }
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
        if (mode === "diff") {
          if (context.text && !context.repo) {
            setSingleFile({
              name: context.name || context.file || "Scratch",
              contents: context.text,
              key: context.file || context.name || "Scratch",
            });
            setViewMode("file");
            setAppReady(true);
          }
        } else if (context.text) {
          setSingleFile({
            name: context.name || context.file || "Scratch",
            contents: context.text,
            key: context.file || context.name || "Scratch",
          });
          setAppReady(true);
        }
      } catch (error) {
        reportError(error, "startup.context");
        if (active) {
          setAppReady(true);
        }
      }
    };
    loadStartup();
    return () => {
      active = false;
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
