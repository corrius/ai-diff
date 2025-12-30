import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act, useRef } from "react";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";
import type { DiffFile } from "../types";

function Harness({
  onMove,
  onSearch,
  onJump,
  onMoveSearch,
  onSelectFile,
  onGetDiffRoot,
  selectedFile,
}: {
  onMove: (direction: 1 | -1) => void;
  onSearch: () => void;
  onJump: () => void;
  onMoveSearch: (direction: 1 | -1) => void;
  onSelectFile: (file: DiffFile | null) => void;
  onGetDiffRoot: () => ParentNode | null;
  selectedFile: DiffFile | null;
}) {
  const keyBufferRef = useRef<{ key: string; time: number } | null>(null);
  useKeyboardShortcuts({
    focusSearch: onSearch,
    openJumpInput: onJump,
    moveSearch: onMoveSearch,
    moveFileSelection: onMove,
    getDiffRoot: onGetDiffRoot,
    selectFile: onSelectFile,
    selectedFile,
    keyBufferRef,
  });
  return null;
}

describe("useKeyboardShortcuts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const renderHarness = (options: {
    onMove?: (direction: 1 | -1) => void;
    onSearch?: () => void;
    onJump?: () => void;
    onMoveSearch?: (direction: 1 | -1) => void;
    onSelectFile?: (file: DiffFile | null) => void;
    onGetDiffRoot?: () => ParentNode | null;
    selectedFile?: DiffFile | null;
  }) => {
    const {
      onMove = vi.fn(),
      onSearch = vi.fn(),
      onJump = vi.fn(),
      onMoveSearch = vi.fn(),
      onSelectFile = vi.fn(),
      onGetDiffRoot = () => null,
      selectedFile = null,
    } = options;
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(
        <Harness
          onMove={onMove}
          onSearch={onSearch}
          onJump={onJump}
          onMoveSearch={onMoveSearch}
          onSelectFile={onSelectFile}
          onGetDiffRoot={onGetDiffRoot}
          selectedFile={selectedFile}
        />
      );
    });
    return {
      container,
      root,
      onMove,
      onSearch,
      onJump,
      onMoveSearch,
      onSelectFile,
    };
  };

  it("moves selection with j/k", () => {
    const harness = renderHarness({});
    try {
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "j" }));
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "k" }));
      });
      expect(harness.onMove).toHaveBeenCalledWith(1);
      expect(harness.onMove).toHaveBeenCalledWith(-1);
    } finally {
      act(() => {
        harness.root.unmount();
      });
      document.body.removeChild(harness.container);
    }
  });

  it("opens search and jump inputs", () => {
    const harness = renderHarness({});
    try {
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "/" }));
        window.dispatchEvent(new KeyboardEvent("keydown", { key: ":" }));
      });
      expect(harness.onSearch).toHaveBeenCalledTimes(1);
      expect(harness.onJump).toHaveBeenCalledTimes(1);
    } finally {
      act(() => {
        harness.root.unmount();
      });
      document.body.removeChild(harness.container);
    }
  });

  it("moves search results with n/N", () => {
    const harness = renderHarness({});
    try {
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "n" }));
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "N" }));
      });
      expect(harness.onMoveSearch).toHaveBeenCalledWith(1);
      expect(harness.onMoveSearch).toHaveBeenCalledWith(-1);
    } finally {
      act(() => {
        harness.root.unmount();
      });
      document.body.removeChild(harness.container);
    }
  });

  it("selects the current file on Enter", () => {
    const selectedFile: DiffFile = { status: "M", path: "src/app.ts" };
    const harness = renderHarness({ selectedFile });
    try {
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      });
      expect(harness.onSelectFile).toHaveBeenCalledWith(selectedFile);
    } finally {
      act(() => {
        harness.root.unmount();
      });
      document.body.removeChild(harness.container);
    }
  });

  it("scrolls to top and bottom with gg/G", () => {
    const rootNode = document.createElement("div");
    const first = document.createElement("div");
    const last = document.createElement("div");
    first.setAttribute("data-line", "1");
    last.setAttribute("data-line", "2");
    rootNode.appendChild(first);
    rootNode.appendChild(last);
    const scrollSpy = vi.fn();
    first.scrollIntoView = scrollSpy;
    last.scrollIntoView = scrollSpy;
    const harness = renderHarness({
      onGetDiffRoot: () => rootNode,
    });
    try {
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "g" }));
      });
      act(() => {
        vi.advanceTimersByTime(100);
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "g" }));
      });
      expect(scrollSpy).toHaveBeenCalled();
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "G" }));
      });
      expect(scrollSpy).toHaveBeenCalled();
    } finally {
      act(() => {
        harness.root.unmount();
      });
      document.body.removeChild(harness.container);
    }
  });
});
