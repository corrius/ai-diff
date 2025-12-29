import { useEffect } from "react";
import type { SingleFileState, StartupContext, ViewMode } from "../types";

type UseStartupParams = {
  getStartup: () => Promise<StartupContext | null>;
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
    const loadStartup = async () => {
      try {
        const context = await getStartup();
        if (!context) {
          const params = new URLSearchParams(window.location.search);
          const text = params.get("text");
          const repoParam = params.get("repo");
          const baseParam = params.get("base");
          const headParam = params.get("head");
          if (repoParam) {
            setViewMode("diff");
            setRepo(repoParam);
            if (baseParam) {
              setBaseRef(baseParam);
            }
            if (headParam) {
              setHeadRef(headParam);
            }
          }
          if (text) {
            const name = params.get("name") || "Document";
            setViewMode("file");
            setSingleFile({ name, contents: text, key: name });
            setAppReady(true);
            return;
          }
          if (!repoParam) {
            setAppReady(true);
          }
          return;
        }
        const mode = (context.mode || "diff") as ViewMode;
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
      } catch {
        setAppReady(true);
      }
    };
    loadStartup();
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
