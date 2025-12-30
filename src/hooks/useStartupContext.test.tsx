import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { useStartupContext } from "./useStartupContext";
import type { RequestOptions } from "../api/client";
import type { SingleFileState, StartupContext, ViewMode } from "../types";

type HarnessProps = {
  getStartup: (options?: RequestOptions) => Promise<StartupContext | null>;
  onSetViewMode: (mode: ViewMode) => void;
  onSetRepo: (repo: string) => void;
  onSetBaseRef: (base: string) => void;
  onSetHeadRef: (head: string) => void;
  onSetExportPath: (path: string | null) => void;
  onSetExportStdout: (value: boolean) => void;
  onSetExportAll: (value: boolean) => void;
  onSetStartupFilePath: (path: string | null) => void;
  onSetSingleFile: (file: SingleFileState | null) => void;
  onSetAppReady: (ready: boolean) => void;
};

function Harness({
  getStartup,
  onSetViewMode,
  onSetRepo,
  onSetBaseRef,
  onSetHeadRef,
  onSetExportPath,
  onSetExportStdout,
  onSetExportAll,
  onSetStartupFilePath,
  onSetSingleFile,
  onSetAppReady,
}: HarnessProps) {
  useStartupContext({
    getStartup,
    setViewMode: onSetViewMode,
    setRepo: onSetRepo,
    setBaseRef: onSetBaseRef,
    setHeadRef: onSetHeadRef,
    setExportPath: onSetExportPath,
    setExportStdout: onSetExportStdout,
    setExportAll: onSetExportAll,
    setStartupFilePath: onSetStartupFilePath,
    setSingleFile: onSetSingleFile,
    setAppReady: onSetAppReady,
  });
  return null;
}

describe("useStartupContext", () => {
  const originalUrl = window.location.href;
  const renderHarness = (getStartup: HarnessProps["getStartup"]) => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const spies = {
      onSetViewMode: vi.fn(),
      onSetRepo: vi.fn(),
      onSetBaseRef: vi.fn(),
      onSetHeadRef: vi.fn(),
      onSetExportPath: vi.fn(),
      onSetExportStdout: vi.fn(),
      onSetExportAll: vi.fn(),
      onSetStartupFilePath: vi.fn(),
      onSetSingleFile: vi.fn(),
      onSetAppReady: vi.fn(),
    };
    act(() => {
      root.render(<Harness getStartup={getStartup} {...spies} />);
    });
    return { root, container, spies };
  };

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    window.history.replaceState({}, "", originalUrl);
    vi.restoreAllMocks();
  });

  it("ignores oversized text payloads", async () => {
    const text = "a".repeat(60000);
    window.history.replaceState({}, "", `?text=${text}`);
    const harness = renderHarness(async () => null);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetSingleFile).not.toHaveBeenCalled();
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("short-circuits oversized query strings", async () => {
    const query = "a".repeat(6000);
    window.history.replaceState({}, "", `?${query}`);
    const harness = renderHarness(async () => null);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetRepo).not.toHaveBeenCalled();
      expect(harness.spies.onSetSingleFile).not.toHaveBeenCalled();
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("rejects oversized repo params", async () => {
    const repo = "r".repeat(2000);
    window.history.replaceState({}, "", `?repo=${repo}`);
    const harness = renderHarness(async () => null);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetRepo).not.toHaveBeenCalled();
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("ignores traversal base params", async () => {
    window.history.replaceState({}, "", "?repo=/safe/repo&base=../evil");
    const harness = renderHarness(async () => null);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetRepo).toHaveBeenCalledWith("/safe/repo");
      expect(harness.spies.onSetBaseRef).not.toHaveBeenCalled();
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("marks app ready on startup failures", async () => {
    const harness = renderHarness(async () => {
      throw new Error("boom");
    });
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });
});
