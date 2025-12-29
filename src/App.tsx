import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useOptimistic,
  useReducer,
  useRef,
  useState,
} from "react";
import { File, PatchDiff } from "@pierre/diffs/react";
import type { DiffLineAnnotation, LineAnnotation } from "@pierre/diffs/react";
import { CommentsPanel } from "./components/CommentsPanel";
import { FilePanel } from "./components/FilePanel";
import { JumpOverlay } from "./components/JumpOverlay";
import type {
  CommentThread,
  Commit,
  DiffFile,
  SingleFileState,
  ViewMode,
} from "./types";
import { CommentSide } from "./types";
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
import { findLineNode, getLineNodes } from "./utils/diffDom";
import "./App.css";
import {
  addComment,
  exportComments,
  getCommits,
  getConfig,
  getDiffFile,
  getDiffFiles,
  getRefs,
  getStartupContext,
  getComments,
} from "./api/client";

function App() {
  const [repo, setRepo] = useState("");
  const [branches, setBranches] = useState<string[]>([]);
  const [baseRef, setBaseRef] = useState("");
  const [headRef, setHeadRef] = useState("HEAD");
  const [baseCommits, setBaseCommits] = useState<Commit[]>([]);
  const [headCommits, setHeadCommits] = useState<Commit[]>([]);
  const [diffState, dispatchDiff] = useReducer(diffReducer, initialDiffState);
  const [commentState, dispatchComment] = useReducer(
    commentReducer,
    initialCommentState
  );
  const [diffStyle] = useState<"split" | "unified">("split");
  const [error, setError] = useState<string | null>(null);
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
  const diffWrapperRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const keyBufferRef = useRef<{ key: string; time: number } | null>(null);

  const {
    files,
    selectedFile,
    patch,
    fileFilter,
    loadingFiles,
    loadingPatch,
  } = diffState;
  const { comments, draftLine, draftBody } = commentState;
  const deferredFileFilter = useDeferredValue(fileFilter);
  const [optimisticComments, addOptimisticComment] = useOptimistic(
    comments,
    (state, next: CommentThread) => [...state, next]
  );

  const getErrorMessage = useCallback(
    (err: unknown) => (err instanceof Error ? err.message : "Unexpected error"),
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
    return optimisticComments.map((thread) => ({
      side: thread.side,
      lineNumber: thread.line,
      metadata: thread,
    }));
  }, [optimisticComments]);

  const fileLineAnnotations = useMemo<LineAnnotation<CommentThread>[]>(() => {
    return optimisticComments.map((thread) => ({
      lineNumber: thread.line,
      metadata: thread,
    }));
  }, [optimisticComments]);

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
  }, []);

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
    onError: (message) => {
      if (import.meta.env.DEV) {
        console.warn(message);
      }
    },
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
  });

  useEffect(() => {
    if (!isDiffMode) {
      return;
    }
    if (!repoLoaded) {
      return;
    }
    const loadRefs = async () => {
      try {
        setError(null);
        const refs = await getRefs(repo);
        setBranches(refs.branches);
        setHeadRef((prev) =>
          !prev || prev === "HEAD" ? refs.head || "HEAD" : prev
        );
        setBaseRef((prev) => prev || refs.defaultBase || "main");
      } catch (err) {
        setError(getErrorMessage(err));
      }
    };
    loadRefs();
  }, [repoLoaded, repo, refreshToken, isDiffMode, getErrorMessage]);

  useEffect(() => {
    if (!isDiffMode) {
      return;
    }
    if (!repoLoaded || !headRef) {
      return;
    }
    const loadHeadCommits = async () => {
      try {
        const data = await getCommits(repo, headRef, 50);
        setHeadCommits(data.commits);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    };
    loadHeadCommits();
  }, [repoLoaded, repo, headRef, refreshToken, isDiffMode, getErrorMessage]);

  useEffect(() => {
    if (!isDiffMode) {
      return;
    }
    if (!repoLoaded || !baseRef) {
      return;
    }
    const loadBaseCommits = async () => {
      try {
        const data = await getCommits(repo, baseRef, 50);
        setBaseCommits(data.commits);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    };
    loadBaseCommits();
  }, [repoLoaded, repo, baseRef, refreshToken, isDiffMode, getErrorMessage]);

  useEffect(() => {
    if (!isDiffMode) {
      return;
    }
    if (!repoLoaded || !baseRef || !headRef) {
      return;
    }
    const loadFiles = async () => {
      try {
        dispatchDiff({ type: "setLoadingFiles", value: true });
        setError(null);
        const filesData = await getDiffFiles(repo, baseRef, headRef);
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
        dispatchComment({ type: "setComments", comments: [] });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        dispatchDiff({ type: "setLoadingFiles", value: false });
        setAppReady(true);
      }
    };
    loadFiles();
  }, [
    repoLoaded,
    repo,
    baseRef,
    headRef,
    refreshToken,
    isDiffMode,
    startupFilePath,
    getErrorMessage,
    selectFile,
  ]);

  useEffect(() => {
    if (isDiffMode && (!repoLoaded || !selectedFile)) {
      return;
    }
    if (!commentFilePath) {
      return;
    }
    const loadPatch = async () => {
      if (!isDiffMode) {
        dispatchDiff({ type: "setPatch", patch: "" });
        return;
      }
      try {
        dispatchDiff({ type: "setLoadingPatch", value: true });
        setError(null);
        const data = await getDiffFile(repo, baseRef, headRef, selectedFile.path);
        dispatchDiff({ type: "setPatch", patch: data.patch || "" });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        dispatchDiff({ type: "setLoadingPatch", value: false });
      }
    };
    const loadComments = async () => {
      if (!commentsActive) {
        dispatchComment({ type: "setComments", comments: [] });
        return;
      }
      try {
        const data = await getComments(
          repo,
          commentBase,
          commentHead,
          commentFilePath
        );
        dispatchComment({ type: "setComments", comments: data.threads });
      } catch (err) {
        setError(getErrorMessage(err));
      }
    };
    loadPatch();
    loadComments();
  }, [
    repoLoaded,
    repo,
    baseRef,
    headRef,
    selectedFile,
    refreshToken,
    commentsEnabled,
    commentsActive,
    commentBase,
    commentHead,
    commentFilePath,
    isDiffMode,
    getErrorMessage,
  ]);

  const handleLineNumberClick = useCallback(
    (lineNumber: number, side: "additions" | "deletions") => {
      if (!commentsActive) {
        return;
      }
      dispatchComment({
        type: "setDraftLine",
        line: { line: lineNumber, side: side as CommentSide },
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
        line: { line: lineNumber, side: CommentSide.Additions },
      });
      dispatchComment({ type: "setDraftBody", body: "" });
    },
    [commentsActive]
  );

  const handleCreateComment = useCallback(async () => {
    if (!commentsActive || !commentFilePath || !draftLine || !draftBody.trim()) {
      return;
    }
    try {
      setError(null);
      const optimisticThread: CommentThread = {
        id: `optimistic-${Date.now()}`,
        base: commentBase,
        head: commentHead,
        file: commentFilePath,
        side: draftLine.side,
        line: draftLine.line,
        author: "Me",
        body: draftBody.trim(),
        createdAt: new Date().toISOString(),
      };
      addOptimisticComment(optimisticThread);
      await addComment({
        repo,
        base: commentBase,
        head: commentHead,
        file: commentFilePath,
        side: draftLine.side,
        line: draftLine.line,
        body: draftBody.trim(),
      });
      const data = await getComments(
        repo,
        commentBase,
        commentHead,
        commentFilePath
      );
      dispatchComment({ type: "setComments", comments: data.threads });
      dispatchComment({ type: "setDraftLine", line: null });
      dispatchComment({ type: "setDraftBody", body: "" });
    } catch (err) {
      setError(getErrorMessage(err));
      dispatchComment({ type: "setComments", comments: [...comments] });
    }
  }, [
    addOptimisticComment,
    commentBase,
    commentFilePath,
    commentHead,
    commentsActive,
    comments,
    draftBody,
    draftLine,
    getErrorMessage,
    repo,
  ]);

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
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  onKeyDown={onSearchKeyDown}
                />
                <span className="search-count">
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
              <div ref={diffWrapperRef}>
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
          comments={optimisticComments}
          draftLine={draftLine}
          draftBody={draftBody}
          onDraftBodyChange={(value) =>
            dispatchComment({ type: "setDraftBody", body: value })
          }
          onCancelDraft={() =>
            dispatchComment({ type: "setDraftLine", line: null })
          }
          onSaveDraft={handleCreateComment}
          selectedFileLabel={
            isDiffMode
              ? selectedFile?.path || "No file selected"
              : singleFile?.name || "Untitled document"
          }
        />
      </main>

      <footer className="footer">
        <div className="footer-row">
          <span>Base: {baseRef || "-"}</span>
          <span>Head: {headRef || "-"}</span>
          <span>{repo || "No repo detected"}</span>
        </div>
        {error ? <div className="error-banner">{error}</div> : null}
      </footer>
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
        <option value="HEAD" />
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
