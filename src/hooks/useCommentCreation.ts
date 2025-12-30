import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch } from "react";
import type { CommentThread, DraftLine } from "../types";
import type { CommentAction } from "../state/reducers";

type AddComment = typeof import("../api/client").addComment;
type GetComments = typeof import("../api/client").getComments;

type UseCommentCreationParams = {
  commentsActive: boolean;
  repo: string;
  commentBase: string;
  commentHead: string;
  commentFilePath?: string;
  draftLine: DraftLine;
  draftBody: string;
  author: string;
  getOptimisticId: () => string;
  addComment: AddComment;
  getComments: GetComments;
  dispatchComment: Dispatch<CommentAction>;
  onError: (message: string) => void;
  onClearError: () => void;
  getErrorMessage: (err: unknown) => string;
};

export function useCommentCreation({
  commentsActive,
  repo,
  commentBase,
  commentHead,
  commentFilePath,
  draftLine,
  draftBody,
  author,
  getOptimisticId,
  addComment,
  getComments,
  dispatchComment,
  onError,
  onClearError,
  getErrorMessage,
}: UseCommentCreationParams) {
  const [savingComment, setSavingComment] = useState(false);
  const savingRef = useRef(false);
  const commentSaveRef = useRef(0);
  const commentSaveControllersRef = useRef(new Set<AbortController>());

  useEffect(() => {
    const controllers = commentSaveControllersRef.current;
    return () => {
      for (const controller of controllers) {
        controller.abort();
      }
    };
  }, []);

  const createComment = useCallback(async () => {
    const wasSaving = savingRef.current;
    savingRef.current = true;
    if (wasSaving) {
      onError("A comment save is already in progress. Please wait.");
      return;
    }
    if (!commentsActive || !commentFilePath || !draftLine || !draftBody.trim()) {
      savingRef.current = false;
      return;
    }
    const controller = new AbortController();
    commentSaveControllersRef.current.add(controller);
    setSavingComment(true);
    try {
      const saveId = commentSaveRef.current + 1;
      commentSaveRef.current = saveId;
      const optimisticId = getOptimisticId();
      const optimisticThread: CommentThread = {
        id: optimisticId,
        base: commentBase,
        head: commentHead,
        file: commentFilePath,
        side: draftLine.side,
        line: draftLine.line,
        author,
        body: draftBody.trim(),
        createdAt: new Date().toISOString(),
        pending: true,
      };
      onClearError();
      dispatchComment({ type: "addComment", comment: optimisticThread });
      let savedThread: CommentThread;
      try {
        savedThread = await addComment(
          {
            repo,
            base: commentBase,
            head: commentHead,
            file: commentFilePath,
            side: draftLine.side,
            line: draftLine.line,
            body: draftBody.trim(),
            author,
          },
          { signal: controller.signal }
        );
        if (
          !savedThread.id ||
          !savedThread.file ||
          !Number.isFinite(savedThread.line)
        ) {
          throw new Error("Invalid comment response");
        }
      } catch (err) {
        if (err instanceof Error && err.message === "Request aborted") {
          dispatchComment({ type: "removeComment", id: optimisticThread.id });
          return;
        }
        onError(getErrorMessage(err));
        dispatchComment({ type: "removeComment", id: optimisticThread.id });
        return;
      }
      dispatchComment({
        type: "replaceComment",
        tempId: optimisticThread.id,
        comment: savedThread,
      });
      try {
        const shouldRefresh = commentSaveRef.current === saveId;
        if (shouldRefresh) {
          const data = await getComments(
            repo,
            commentBase,
            commentHead,
            commentFilePath,
            { signal: controller.signal }
          );
          if (commentSaveRef.current === saveId) {
            dispatchComment({ type: "setComments", comments: data.threads });
          }
        }
      } catch (err) {
        if (!(err instanceof Error && err.message === "Request aborted")) {
          onError(`Comment saved, but refresh failed: ${getErrorMessage(err)}`);
        }
      }
      dispatchComment({ type: "setDraftLine", line: null });
      dispatchComment({ type: "setDraftBody", body: "" });
    } finally {
      commentSaveControllersRef.current.delete(controller);
      if (!controller.signal.aborted) {
        setSavingComment(false);
      }
      savingRef.current = false;
    }
  }, [
    addComment,
    commentBase,
    commentFilePath,
    commentHead,
    commentsActive,
    draftBody,
    draftLine,
    author,
    dispatchComment,
    getComments,
    getErrorMessage,
    getOptimisticId,
    onClearError,
    onError,
    repo,
  ]);

  return { createComment, savingComment };
}
