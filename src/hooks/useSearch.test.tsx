import { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSearch } from "./useSearch";

type HarnessProps = {
  root: HTMLElement;
  onReady: (setSearchTerm: (value: string) => void) => void;
};

function Harness({ root, onReady }: HarnessProps) {
  const searchInputRef = { current: document.createElement("input") };
  const { setSearchTerm } = useSearch({
    getDiffRoot: () => root,
    searchInputRef,
    patch: "patch",
  });
  useEffect(() => {
    onReady(setSearchTerm);
  }, [onReady, setSearchTerm]);
  return null;
}

describe("useSearch", () => {
  let setSearchTermRef: ((value: string) => void) | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    setSearchTermRef = null;
  });

  it("clears highlights when search term is cleared", async () => {
    const container = document.createElement("div");
    const line = document.createElement("div");
    line.setAttribute("data-line", "1");
    line.textContent = "Target line";
    container.appendChild(line);
    document.body.appendChild(container);
    const root = createRoot(document.createElement("div"));
    act(() => {
      root.render(
        <Harness
          root={container}
          onReady={(setter) => {
            setSearchTermRef = setter;
          }}
        />
      );
    });
    try {
      act(() => {
        setSearchTermRef?.("Target");
      });
      await act(async () => {
        vi.runAllTimers();
        await Promise.resolve();
      });
      expect(container.querySelectorAll(".ai-diff-search-hit")).toHaveLength(1);
      act(() => {
        setSearchTermRef?.("");
      });
      await act(async () => {
        vi.runAllTimers();
        await Promise.resolve();
      });
      expect(container.querySelectorAll(".ai-diff-search-hit")).toHaveLength(0);
    } finally {
      act(() => root.unmount());
      document.body.removeChild(container);
    }
  });
});
