import { useState } from "react";
import type { AppError, SingleFileState, ViewMode } from "../types";

export function useAppUiState() {
  const [error, setError] = useState<AppError | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [jumpInputOpen, setJumpInputOpen] = useState(false);
  const [jumpValue, setJumpValue] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("diff");
  const [singleFile, setSingleFile] = useState<SingleFileState | null>(null);
  const [exportPath, setExportPath] = useState<string | null>(null);
  const [exportStdout, setExportStdout] = useState(false);
  const [exportAll, setExportAll] = useState(false);
  const [startupFilePath, setStartupFilePath] = useState<string | null>(null);
  const [appReady, setAppReady] = useState(false);

  return {
    error,
    setError,
    refreshToken,
    setRefreshToken,
    jumpInputOpen,
    setJumpInputOpen,
    jumpValue,
    setJumpValue,
    viewMode,
    setViewMode,
    singleFile,
    setSingleFile,
    exportPath,
    setExportPath,
    exportStdout,
    setExportStdout,
    exportAll,
    setExportAll,
    startupFilePath,
    setStartupFilePath,
    appReady,
    setAppReady,
  };
}
