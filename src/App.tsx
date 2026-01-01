import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { File, PatchDiff } from "@pierre/diffs/react";
import type { DiffLineAnnotation, LineAnnotation } from "@pierre/diffs/react";
import { CommentsPanel } from "./components/CommentsPanel";
import { FilePanel } from "./components/FilePanel";
import { JumpOverlay } from "./components/JumpOverlay";
import { AppFooter } from "./components/AppFooter";
import type { CommentThread, DiffFile } from "./types";
import { COMMENT_SIDE, DEFAULT_HEAD_REF } from "./types";
import {
  commentReducer,
  diffReducer,
  initialCommentState,
  initialDiffState,
} from "./state/reducers";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useSearch } from "./hooks/useSearch";
import { useConfig } from "./hooks/useConfig";
import { useStartupContext } from "./hooks/useStartupContext";
import { useExportOnClose } from "./hooks/useExportOnClose";
import { useCommentCreation } from "./hooks/useCommentCreation";
import { useRepoState } from "./hooks/useRepoState";
import { useAppUiState } from "./hooks/useAppUiState";
import { usePatchLoader } from "./hooks/usePatchLoader";
import { useCommentsLoader } from "./hooks/useCommentsLoader";
import { useRefsLoader } from "./hooks/useRefsLoader";
import { useCommitsLoader } from "./hooks/useCommitsLoader";
import { useFilesLoader } from "./hooks/useFilesLoader";
import { findLineNode, getLineNodes } from "./utils/diffDom";
import "./App.css";
import {
  DEFAULT_AUTHOR_NAME,
  DEFAULT_DIFF_STYLE,
  MAX_AUTHOR_LENGTH,
} from "./constants";
import {
  addComment,
  exportComments,
  getConfig,
  getStartupContext,
  getComments,
} from "./api/client";
import { createOptimisticId, createOptimisticIdState } from "./utils/id";
import { startClosePoll } from "./utils/windowClose";

const hasControlChars = (value: string) =>
  Array.from(value).some((char) => {
    const code = char.charCodeAt(0);
    return code <= 31 || code === 127;
  });
const isSafeAuthor = (value: string) =>
  value.length <= MAX_AUTHOR_LENGTH && !hasControlChars(value);

type InlineCommentEditorProps = {
  draftBody: string;
  saving: boolean;
  onBodyChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
};

function InlineCommentEditor({
  draftBody,
  saving,
  onBodyChange,
  onSave,
  onCancel,
}: InlineCommentEditorProps) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && event.shiftKey) {
      event.preventDefault();
      onSave();
    } else if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  };

  return (
    <div className="inline-comment-editor" onClick={(e) => e.stopPropagation()}>
      <textarea
        value={draftBody}
        onChange={(e) => onBodyChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Add your comment... (Shift+Enter to save, Esc to cancel)"
        rows={3}
        autoFocus
      />
      <div className="inline-comment-actions">
        <button className="button small" onClick={onCancel}>
          Cancel
        </button>
        <button
          className="button small primary"
          onClick={onSave}
          disabled={saving}
        >
          {saving ? "..." : "Save"}
        </button>
      </div>
    </div>
  );
}

function App() {
  const {
    repo,
    setRepo,
    branches,
    setBranches,
    baseRef,
    setBaseRef,
    headRef,
    setHeadRef,
    baseCommits,
    setBaseCommits,
    headCommits,
    setHeadCommits,
  } = useRepoState();
  const [diffState, dispatchDiff] = useReducer(diffReducer, initialDiffState);
  const [commentState, dispatchComment] = useReducer(
    commentReducer,
    initialCommentState
  );
  const diffStyle = DEFAULT_DIFF_STYLE;
  const {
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
  } = useAppUiState();
  const diffWrapperRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const keyBufferRef = useRef<{ key: string; time: number } | null>(null);
  const optimisticIdRef = useRef(createOptimisticIdState());
  const closeTimeoutRef = useRef<(() => void) | null>(null);
  const closeInProgressRef = useRef(false);
  const clearClosePoll = useCallback(() => {
    if (closeTimeoutRef.current) {
      closeTimeoutRef.current();
      closeTimeoutRef.current = null;
    }
  }, []);

  const {
    files,
    selectedFile,
    patch,
    fileFilter,
    loadingFiles,
    loadingPatch,
  } = diffState;
  const { comments, draftLine, draftBody, loadingComments } = commentState;
  const deferredFileFilter = useDeferredValue(fileFilter);

  const getErrorMessage = useCallback(
    (err: unknown) => (err instanceof Error ? err.message : "Unexpected error"),
    []
  );
  const setErrorMessage = useCallback(
    (message: string, source: string) => {
      setError({ message, source });
    },
    [setError]
  );
  const clearError = useCallback(
    (source: string) => {
      setError((prev) => (prev?.source === source ? null : prev));
    },
    [setError]
  );
  const errorHandlers = useMemo(() => {
    const makeHandlers = (source: string) => ({
      onError: (message: string) => setErrorMessage(message, source),
      onClear: () => clearError(source),
    });
    return {
      refs: makeHandlers("refs"),
      commits: makeHandlers("commits"),
      files: makeHandlers("files"),
      patch: makeHandlers("patch"),
      comments: makeHandlers("comments"),
      startup: {
        onError: (message: string) => setErrorMessage(message, "startup"),
      },
    };
  }, [clearError, setErrorMessage]);
  const handleExportError = useCallback(
    (message: string) => {
      setErrorMessage(message, "export");
    },
    [setErrorMessage]
  );
  const rawAuthor = import.meta.env.VITE_AI_DIFF_AUTHOR?.trim() || "";
  const commentAuthor =
    rawAuthor && isSafeAuthor(rawAuthor)
      ? rawAuthor
      : DEFAULT_AUTHOR_NAME;

  const getOptimisticId = useCallback(
    () => createOptimisticId(optimisticIdRef.current),
    []
  );

  const { commentsEnabled } = useConfig(getConfig);

  const isDiffMode = viewMode === "diff";
  const repoLoaded = Boolean(repo);
  const commentFilePath = isDiffMode
    ? selectedFile?.path
    : singleFile?.key || singleFile?.name || "Scratch";
  const commentBase = isDiffMode
    ? baseRef
    : baseRef || viewMode.toUpperCase();
  const commentHead = isDiffMode
    ? headRef
    : headRef || viewMode.toUpperCase();
  const commentsActive = commentsEnabled && Boolean(repo);

  const baseCommitOptions = useMemo(
    () => baseCommits.map((commit) => `${commit.sha} ${commit.subject}`),
    [baseCommits]
  );

  const headCommitOptions = useMemo(
    () => headCommits.map((commit) => `${commit.sha} ${commit.subject}`),
    [headCommits]
  );

  const fileOptions = useMemo(() => {
    const normalized = deferredFileFilter.trim().toLowerCase();
    if (!normalized) {
      return files;
    }
    return files.filter((file) =>
      `${file.oldPath ? `${file.oldPath}->` : ""}${file.path}`
        .toLowerCase()
        .includes(normalized)
    );
  }, [files, deferredFileFilter]);

  const lineAnnotations = useMemo<DiffLineAnnotation<CommentThread>[]>(() => {
    const annotations = comments.map((thread) => ({
      side: thread.side,
      lineNumber: thread.line,
      metadata: thread,
    }));
    // Add draft annotation if editing
    if (draftLine) {
      annotations.push({
        side: draftLine.side,
        lineNumber: draftLine.line,
        metadata: {
          id: "__draft__",
          base: commentBase,
          head: commentHead,
          file: commentFilePath || "",
          side: draftLine.side,
          line: draftLine.line,
          author: commentAuthor,
          body: "",
          createdAt: "",
          pending: true,
        },
      });
    }
    return annotations;
  }, [comments, draftLine, commentBase, commentHead, commentFilePath, commentAuthor]);

  const fileLineAnnotations = useMemo<LineAnnotation<CommentThread>[]>(() => {
    const annotations = comments.map((thread) => ({
      lineNumber: thread.line,
      metadata: thread,
    }));
    // Add draft annotation if editing
    if (draftLine) {
      annotations.push({
        lineNumber: draftLine.line,
        metadata: {
          id: "__draft__",
          base: commentBase,
          head: commentHead,
          file: commentFilePath || "",
          side: draftLine.side,
          line: draftLine.line,
          author: commentAuthor,
          body: "",
          createdAt: "",
          pending: true,
        },
      });
    }
    return annotations;
  }, [comments, draftLine, commentBase, commentHead, commentFilePath, commentAuthor]);

  const getDiffElement = useCallback(() => {
    const wrapper = diffWrapperRef.current;
    if (!wrapper) {
      return null;
    }
    const element = wrapper.querySelector("diffs-container");
    return element ?? wrapper;
  }, []);

  const getDiffRoot = useCallback(() => {
    const element = getDiffElement();
    if (!element) {
      return null;
    }
    return element.shadowRoot ?? element;
  }, [getDiffElement]);

  const scrollLineIntoView = useCallback(
    (lineNumber: number, side?: "additions" | "deletions") => {
      const root = getDiffRoot();
      if (!root) {
        return;
      }
      const lineNodes = getLineNodes(root);
      const match = findLineNode(lineNodes, lineNumber, side);
      if (match) {
        match.scrollIntoView({ block: "center" });
      }
    },
    [getDiffRoot]
  );

  const moveFileSelection = useCallback(
    (direction: 1 | -1) => {
      if (fileOptions.length === 0) {
        return;
      }
      const currentIndex = Math.max(
        0,
        fileOptions.findIndex((file) => file.path === selectedFile?.path)
      );
      const nextIndex = Math.min(
        fileOptions.length - 1,
        Math.max(0, currentIndex + direction)
      );
      dispatchDiff({ type: "selectFile", file: fileOptions[nextIndex] });
    },
    [fileOptions, selectedFile]
  );

  const selectFile = useCallback((file: DiffFile | null) => {
    dispatchDiff({ type: "selectFile", file });
  }, []);

  const openJumpInput = useCallback(() => {
    setJumpInputOpen(true);
  }, [setJumpInputOpen]);

  const closeWindow = useCallback(async () => {
    const hasTauri =
      typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    const markCloseRequested = () => {
      if (import.meta.env.DEV) {
        (window as Window & { __aiDiffCloseRequested?: boolean }).__aiDiffCloseRequested =
          true;
      }
    };
    if (closeInProgressRef.current) {
      markCloseRequested();
      return;
    }
    closeInProgressRef.current = true;
    const finalizeClose = () => {
      closeInProgressRef.current = false;
    };
    const markClosed = () => {
      if (import.meta.env.DEV) {
        (window as Window & { __aiDiffClosed?: boolean }).__aiDiffClosed = true;
      }
    };
    if (hasTauri) {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        await getCurrentWindow().close();
        markCloseRequested();
        markClosed();
        finalizeClose();
        return;
      } catch (error) {
        const reason =
          error instanceof Error && error.message ? ` (${error.message})` : "";
        setErrorMessage(`Close failed${reason}. Please retry.`, "window");
        finalizeClose();
        return;
      }
    }
    if (typeof window.close !== "function") {
      setErrorMessage("Close request blocked by the browser.", "window");
      finalizeClose();
      return;
    }
    window.close();
    markCloseRequested();
    clearClosePoll();
    closeTimeoutRef.current = startClosePoll({
      onClosed: () => {
        clearClosePoll();
        markClosed();
        finalizeClose();
      },
      onBlocked: () => {
        clearClosePoll();
        setErrorMessage(
          "Close request blocked by the browser. Use your window manager to close the app.",
          "window"
        );
        finalizeClose();
      },
    });
  }, [clearClosePoll, setErrorMessage]);

  useEffect(() => {
    return () => {
      clearClosePoll();
    };
  }, [clearClosePoll]);

  useStartupContext({
    getStartup: getStartupContext,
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
    onError: errorHandlers.startup.onError,
  });

  useExportOnClose({
    enabled: Boolean(exportPath || exportStdout),
    repo,
    commentBase,
    commentHead,
    commentFilePath: commentFilePath || "",
    exportPath,
    exportStdout,
    exportAll,
    exportComments,
    onError: handleExportError,
  });

  const {
    searchTerm,
    setSearchTerm,
    searchResults,
    searchIndex,
    focusSearch,
    moveSearch,
    onSearchKeyDown,
  } = useSearch({
    getDiffRoot,
    searchInputRef,
    patch,
    contents: singleFile?.contents,
  });

  useKeyboardShortcuts({
    focusSearch,
    openJumpInput,
    moveSearch,
    moveFileSelection,
    getDiffRoot,
    selectFile,
    selectedFile,
    keyBufferRef,
    closeWindow,
  });

  useRefsLoader({
    enabled: isDiffMode && repoLoaded,
    repo,
    refreshToken,
    setBranches,
    setHeadRef,
    setBaseRef,
    onError: errorHandlers.refs.onError,
    onClearError: errorHandlers.refs.onClear,
  });

  useCommitsLoader({
    enabled: isDiffMode && repoLoaded,
    repo,
    reference: headRef,
    refreshToken,
    setCommits: setHeadCommits,
    onError: errorHandlers.commits.onError,
    onClearError: errorHandlers.commits.onClear,
  });

  useCommitsLoader({
    enabled: isDiffMode && repoLoaded,
    repo,
    reference: baseRef,
    refreshToken,
    setCommits: setBaseCommits,
    onError: errorHandlers.commits.onError,
    onClearError: errorHandlers.commits.onClear,
  });

  useFilesLoader({
    enabled: isDiffMode && repoLoaded,
    repo,
    baseRef,
    headRef,
    refreshToken,
    startupFilePath,
    setAppReady,
    selectFile,
    dispatchDiff,
    dispatchComment,
    onError: errorHandlers.files.onError,
    onClearError: errorHandlers.files.onClear,
  });

  usePatchLoader({
    enabled: isDiffMode,
    repoLoaded,
    repo,
    baseRef,
    headRef,
    refreshToken,
    selectedFile,
    dispatchDiff,
    onError: errorHandlers.patch.onError,
    onClearError: errorHandlers.patch.onClear,
  });

  useCommentsLoader({
    enabled: commentsActive,
    repo,
    base: commentBase,
    head: commentHead,
    filePath: commentFilePath || "",
    refreshToken,
    dispatchComment,
    onError: errorHandlers.comments.onError,
    onClearError: errorHandlers.comments.onClear,
  });

  const handleLineNumberClick = useCallback(
    (lineNumber: number, side: "additions" | "deletions") => {
      if (!commentsActive) {
        return;
      }
      dispatchComment({
        type: "setDraftLine",
        line: {
          line: lineNumber,
          side:
            side === "additions"
              ? COMMENT_SIDE.Additions
              : COMMENT_SIDE.Deletions,
        },
      });
      dispatchComment({ type: "setDraftBody", body: "" });
    },
    [commentsActive]
  );

  const handleFileLineClick = useCallback(
    (lineNumber: number) => {
      if (!commentsActive) {
        return;
      }
      dispatchComment({
        type: "setDraftLine",
        line: { line: lineNumber, side: COMMENT_SIDE.Additions },
      });
      dispatchComment({ type: "setDraftBody", body: "" });
    },
    [commentsActive]
  );

  const handleDiffClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!commentsActive) {
        return;
      }
      // Use composedPath to handle shadow DOM
      const path = event.nativeEvent.composedPath();
      const target = path[0] as HTMLElement;
      if (!target || typeof target.closest !== "function") {
        return;
      }
      // Don't trigger if clicking on an annotation or interactive element
      if (
        target.closest(".annotation-card") ||
        target.closest("button") ||
        target.closest("textarea") ||
        target.closest("input")
      ) {
        return;
      }
      // Find the line element from the click target
      let lineElement: Element | null = null;
      for (const el of path) {
        if (el instanceof Element && el.hasAttribute?.("data-line")) {
          lineElement = el;
          break;
        }
      }
      if (!lineElement) {
        return;
      }
      // Get line number
      const numberSpan = lineElement.querySelector("[data-line-number-content]");
      if (!numberSpan || !numberSpan.textContent) {
        return;
      }
      const lineNumber = parseInt(numberSpan.textContent, 10);
      if (!Number.isFinite(lineNumber) || lineNumber <= 0) {
        return;
      }
      // Get side (additions or deletions)
      const lineType = lineElement.getAttribute("data-line-type") || "";
      if (isDiffMode) {
        if (!selectedFile) {
          return;
        }
        const side: "additions" | "deletions" = lineType.includes("addition")
          ? "additions"
          : "deletions";
        handleLineNumberClick(lineNumber, side);
      } else {
        handleFileLineClick(lineNumber);
      }
    },
    [commentsActive, isDiffMode, selectedFile, handleLineNumberClick, handleFileLineClick]
  );

  const { createComment: handleCreateComment, savingComment } =
    useCommentCreation({
      commentsActive,
      repo,
      commentBase,
      commentHead,
      commentFilePath,
      draftLine,
      draftBody,
      author: commentAuthor,
      getOptimisticId,
      addComment,
      getComments,
      dispatchComment,
      onError: errorHandlers.comments.onError,
      onClearError: errorHandlers.comments.onClear,
      getErrorMessage,
    });

  const diffOptions = useMemo(
    () => ({
      diffStyle,
      themeType: "light" as const,
      theme: { light: "pierre-light", dark: "pierre-dark" },
      overflow: "scroll" as const,
      lineDiffType: "word" as const,
      onLineNumberClick: commentsActive
        ? ({
            lineNumber,
            annotationSide,
          }: {
            lineNumber: number;
            annotationSide: "additions" | "deletions";
          }) => {
            if (!selectedFile) {
              return;
            }
            handleLineNumberClick(lineNumber, annotationSide);
          }
        : undefined,
    }),
    [commentsActive, diffStyle, handleLineNumberClick, selectedFile]
  );

  const fileViewOptions = useMemo(
    () => ({
      themeType: "light" as const,
      theme: { light: "pierre-light", dark: "pierre-dark" },
      overflow: "scroll" as const,
      onLineNumberClick: commentsActive
        ? ({ lineNumber }: { lineNumber: number }) => {
            handleFileLineClick(lineNumber);
          }
        : undefined,
    }),
    [commentsActive, handleFileLineClick]
  );

  return (
    <div className="app-shell">
      {!appReady ? (
        <div className="app-loading">
          <div className="spinner" />
          <p>Loading review data…</p>
        </div>
      ) : null}
      <main className={`main-grid ${isDiffMode ? "" : "single"}`}>
        {isDiffMode ? (
          <FilePanel
            filesCount={files.length}
            fileFilter={fileFilter}
            onFilterChange={(value) =>
              dispatchDiff({ type: "setFileFilter", value })
            }
            loading={loadingFiles}
            fileOptions={fileOptions}
            selectedFile={selectedFile}
            onSelectFile={selectFile}
          />
        ) : null}

        <section className="panel diff-panel">
          <div className="panel-header">
            <div>
              <h2>Diff</h2>
              <p className="muted">
                {isDiffMode
                  ? selectedFile?.path || "No file selected"
                  : singleFile?.name || "Untitled document"}
              </p>
            </div>
            <div className="panel-actions">
              <div className="search-wrap">
                <input
                  ref={searchInputRef}
                  className="search-input"
                  placeholder="Search in diff (/)"
                  aria-label="Search diff"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  onKeyDown={onSearchKeyDown}
                />
                <span className="search-count" aria-live="polite">
                  {searchResults.length > 0
                    ? `${searchIndex + 1}/${searchResults.length}`
                    : "0"}
                </span>
              </div>
              <button
                className="button ghost"
                onClick={() => setRefreshToken((token) => token + 1)}
              >
                Refresh
              </button>
            </div>
          </div>
          <div className="diff-body">
            {!repoLoaded && isDiffMode ? (
              <div className="empty-state">No git repo detected.</div>
            ) : isDiffMode && loadingPatch ? (
              <div className="empty-state">Loading file...</div>
            ) : isDiffMode && !patch ? (
              <div className="empty-state">No diff for this file.</div>
            ) : !isDiffMode && !singleFile ? (
              <div className="empty-state">No document loaded.</div>
            ) : (
              <div ref={diffWrapperRef} onClick={handleDiffClick}>
                {isDiffMode ? (
                  <PatchDiff
                    className="diff-view"
                    patch={patch}
                    options={diffOptions}
                    lineAnnotations={commentsActive ? lineAnnotations : []}
                    renderAnnotation={
                      commentsActive
                        ? (annotation) => {
                            if (!annotation.metadata) {
                              return null;
                            }
                            // Render inline editor for draft
                            if (annotation.metadata.id === "__draft__") {
                              return (
                                <InlineCommentEditor
                                  draftBody={draftBody}
                                  saving={savingComment}
                                  onBodyChange={(value) =>
                                    dispatchComment({ type: "setDraftBody", body: value })
                                  }
                                  onSave={handleCreateComment}
                                  onCancel={() =>
                                    dispatchComment({ type: "setDraftLine", line: null })
                                  }
                                />
                              );
                            }
                            return (
                              <div className="annotation-card">
                                <div className="annotation-meta">
                                  <span>{annotation.metadata.author}</span>
                                  <span>
                                    L{annotation.metadata.line} -{" "}
                                    {annotation.metadata.side === "additions"
                                      ? "+"
                                      : "-"}
                                  </span>
                                </div>
                                <p>{annotation.metadata.body}</p>
                              </div>
                            );
                          }
                        : undefined
                    }
                  />
                ) : (
                  <File
                    className="diff-view"
                    file={{
                      name: singleFile?.name || "Document",
                      contents: singleFile?.contents || "",
                    }}
                    options={fileViewOptions}
                    lineAnnotations={commentsActive ? fileLineAnnotations : []}
                    renderAnnotation={
                      commentsActive
                        ? (annotation) => {
                            if (!annotation.metadata) {
                              return null;
                            }
                            // Render inline editor for draft
                            if (annotation.metadata.id === "__draft__") {
                              return (
                                <InlineCommentEditor
                                  draftBody={draftBody}
                                  saving={savingComment}
                                  onBodyChange={(value) =>
                                    dispatchComment({ type: "setDraftBody", body: value })
                                  }
                                  onSave={handleCreateComment}
                                  onCancel={() =>
                                    dispatchComment({ type: "setDraftLine", line: null })
                                  }
                                />
                              );
                            }
                            return (
                              <div className="annotation-card">
                                <div className="annotation-meta">
                                  <span>{annotation.metadata.author}</span>
                                  <span>L{annotation.metadata.line}</span>
                                </div>
                                <p>{annotation.metadata.body}</p>
                              </div>
                            );
                          }
                        : undefined
                    }
                  />
                )}
              </div>
            )}
          </div>
        </section>

        <CommentsPanel
          commentsEnabled={commentsEnabled}
          hasRepo={Boolean(repo)}
          loading={loadingComments}
          comments={comments}
          draftLine={draftLine}
        />
      </main>

      <AppFooter
        baseRef={baseRef}
        headRef={headRef}
        repo={repo}
        error={error?.message || null}
      />
      {jumpInputOpen ? (
        <JumpOverlay
          value={jumpValue}
          onChange={setJumpValue}
          onSubmit={(raw) => {
            const value = raw.trim();
            if (!value) {
              setJumpInputOpen(false);
              setJumpValue("");
              return;
            }
            let side: "additions" | "deletions" | undefined;
            let numberText = value;
            if (value.startsWith("+")) {
              side = "additions";
              numberText = value.slice(1);
            } else if (value.startsWith("-")) {
              side = "deletions";
              numberText = value.slice(1);
            }
            const lineNumber = Number(numberText);
            if (Number.isFinite(lineNumber)) {
              scrollLineIntoView(lineNumber, side);
            }
            setJumpInputOpen(false);
            setJumpValue("");
          }}
          onClose={() => {
            setJumpInputOpen(false);
            setJumpValue("");
          }}
        />
      ) : null}

      <datalist id="base-options">
        {branches.map((branch) => (
          <option key={branch} value={branch} />
        ))}
        {baseCommitOptions.map((commit) => (
          <option key={commit} value={commit.split(" ")[0]} />
        ))}
      </datalist>
      <datalist id="head-options">
        <option value={DEFAULT_HEAD_REF} />
        {branches.map((branch) => (
          <option key={branch} value={branch} />
        ))}
        {headCommitOptions.map((commit) => (
          <option key={commit} value={commit.split(" ")[0]} />
        ))}
      </datalist>
    </div>
  );
}

export default App;
