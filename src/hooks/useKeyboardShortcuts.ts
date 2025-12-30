import { useEffect } from "react";
import type React from "react";
import type { DiffFile } from "../types";
import { getLineNodes } from "../utils/diffDom";

import { DOUBLE_TAP_THRESHOLD_MS } from "../constants";

type UseKeyboardShortcutsParams = {
  focusSearch: () => void;
  openJumpInput: () => void;
  moveSearch: (direction: 1 | -1) => void;
  moveFileSelection: (direction: 1 | -1) => void;
  getDiffRoot: () => ParentNode | null;
  selectFile: (file: DiffFile | null) => void;
  selectedFile: DiffFile | null;
  keyBufferRef: React.MutableRefObject<{ key: string; time: number } | null>;
  closeWindow?: () => void;
};

export function useKeyboardShortcuts({
  focusSearch,
  openJumpInput,
  moveSearch,
  moveFileSelection,
  getDiffRoot,
  selectFile,
  selectedFile,
  keyBufferRef,
  closeWindow,
}: UseKeyboardShortcutsParams) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) {
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "w") {
        event.preventDefault();
        closeWindow?.();
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable;
      if (isEditable) {
        return;
      }
      if (event.key === "/") {
        event.preventDefault();
        focusSearch();
        return;
      }
      if (event.key === ":") {
        event.preventDefault();
        openJumpInput();
        return;
      }
      if (event.key === "n") {
        event.preventDefault();
        moveSearch(1);
        return;
      }
      if (event.key === "N") {
        event.preventDefault();
        moveSearch(-1);
        return;
      }
      if (event.key === "j") {
        event.preventDefault();
        moveFileSelection(1);
        return;
      }
      if (event.key === "k") {
        event.preventDefault();
        moveFileSelection(-1);
        return;
      }
      if (event.key === "g") {
        const now = Date.now();
        const buffer = keyBufferRef.current;
        if (buffer?.key === "g" && now - buffer.time < DOUBLE_TAP_THRESHOLD_MS) {
          keyBufferRef.current = null;
          const root = getDiffRoot();
          if (!root) {
            return;
          }
          const lineNodes = getLineNodes(root);
          const first = lineNodes[0];
          if (first) {
            first.scrollIntoView({ block: "center" });
          }
          return;
        }
        keyBufferRef.current = { key: "g", time: now };
        return;
      }
      if (event.key === "G") {
        const root = getDiffRoot();
        if (!root) {
          return;
        }
        const lineNodes = getLineNodes(root);
        const last = lineNodes[lineNodes.length - 1];
        if (last) {
          last.scrollIntoView({ block: "center" });
        }
        return;
      }
      if (event.key === "Enter" && selectedFile) {
        event.preventDefault();
        selectFile(selectedFile);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    focusSearch,
    openJumpInput,
    moveSearch,
    moveFileSelection,
    getDiffRoot,
    selectFile,
    selectedFile,
    keyBufferRef,
    closeWindow,
  ]);
}
