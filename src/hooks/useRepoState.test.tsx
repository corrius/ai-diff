import { describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRepoState } from "./useRepoState";

describe("useRepoState", () => {
  describe("initial state", () => {
    it("returns empty repo", () => {
      const { result } = renderHook(() => useRepoState());
      expect(result.current.repo).toBe("");
    });

    it("returns empty branches array", () => {
      const { result } = renderHook(() => useRepoState());
      expect(result.current.branches).toEqual([]);
    });

    it("returns empty baseRef", () => {
      const { result } = renderHook(() => useRepoState());
      expect(result.current.baseRef).toBe("");
    });

    it("returns HEAD as default headRef", () => {
      const { result } = renderHook(() => useRepoState());
      expect(result.current.headRef).toBe("HEAD");
    });

    it("returns empty baseCommits array", () => {
      const { result } = renderHook(() => useRepoState());
      expect(result.current.baseCommits).toEqual([]);
    });

    it("returns empty headCommits array", () => {
      const { result } = renderHook(() => useRepoState());
      expect(result.current.headCommits).toEqual([]);
    });
  });

  describe("setRepo", () => {
    it("updates repo value", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setRepo("/test/repo");
      });

      expect(result.current.repo).toBe("/test/repo");
    });

    it("handles empty string", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setRepo("/test/repo");
      });

      act(() => {
        result.current.setRepo("");
      });

      expect(result.current.repo).toBe("");
    });

    it("handles special characters in path", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setRepo("/path/with spaces/repo-name_123");
      });

      expect(result.current.repo).toBe("/path/with spaces/repo-name_123");
    });
  });

  describe("setBranches", () => {
    it("updates branches array", () => {
      const { result } = renderHook(() => useRepoState());
      const branches = ["main", "develop", "feature/test"];

      act(() => {
        result.current.setBranches(branches);
      });

      expect(result.current.branches).toEqual(branches);
    });

    it("handles empty array", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setBranches(["main"]);
      });

      act(() => {
        result.current.setBranches([]);
      });

      expect(result.current.branches).toEqual([]);
    });

    it("handles large branch list", () => {
      const { result } = renderHook(() => useRepoState());
      const branches = Array.from({ length: 100 }, (_, i) => `branch-${i}`);

      act(() => {
        result.current.setBranches(branches);
      });

      expect(result.current.branches).toHaveLength(100);
    });

    it("handles branches with special characters", () => {
      const { result } = renderHook(() => useRepoState());
      const branches = ["feature/JIRA-123", "release/v1.0.0", "hotfix/bug_fix"];

      act(() => {
        result.current.setBranches(branches);
      });

      expect(result.current.branches).toEqual(branches);
    });
  });

  describe("setBaseRef", () => {
    it("updates baseRef value", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setBaseRef("main");
      });

      expect(result.current.baseRef).toBe("main");
    });

    it("handles commit SHA", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setBaseRef("abc123def456");
      });

      expect(result.current.baseRef).toBe("abc123def456");
    });

    it("handles HEAD references", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setBaseRef("HEAD~3");
      });

      expect(result.current.baseRef).toBe("HEAD~3");
    });
  });

  describe("setHeadRef", () => {
    it("updates headRef value", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setHeadRef("feature/new");
      });

      expect(result.current.headRef).toBe("feature/new");
    });

    it("supports functional updates", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setHeadRef((prev) => prev + "-modified");
      });

      expect(result.current.headRef).toBe("HEAD-modified");
    });
  });

  describe("setBaseCommits", () => {
    it("updates baseCommits array", () => {
      const { result } = renderHook(() => useRepoState());
      const commits = [
        { sha: "abc123", subject: "Commit 1", date: "2025-01-01" },
        { sha: "def456", subject: "Commit 2", date: "2025-01-02" },
      ];

      act(() => {
        result.current.setBaseCommits(commits);
      });

      expect(result.current.baseCommits).toEqual(commits);
    });

    it("handles empty array", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setBaseCommits([
          { sha: "abc", subject: "Test", date: "2025-01-01" },
        ]);
      });

      act(() => {
        result.current.setBaseCommits([]);
      });

      expect(result.current.baseCommits).toEqual([]);
    });
  });

  describe("setHeadCommits", () => {
    it("updates headCommits array", () => {
      const { result } = renderHook(() => useRepoState());
      const commits = [
        { sha: "ghi789", subject: "Head commit", date: "2025-01-03" },
      ];

      act(() => {
        result.current.setHeadCommits(commits);
      });

      expect(result.current.headCommits).toEqual(commits);
    });
  });

  describe("state independence", () => {
    it("maintains independent state values", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setRepo("/repo");
        result.current.setBranches(["main", "develop"]);
        result.current.setBaseRef("main");
        result.current.setHeadRef("develop");
      });

      expect(result.current.repo).toBe("/repo");
      expect(result.current.branches).toEqual(["main", "develop"]);
      expect(result.current.baseRef).toBe("main");
      expect(result.current.headRef).toBe("develop");
    });

    it("updates are isolated", () => {
      const { result } = renderHook(() => useRepoState());

      act(() => {
        result.current.setRepo("/test");
      });

      // Other values should remain unchanged
      expect(result.current.branches).toEqual([]);
      expect(result.current.baseRef).toBe("");
      expect(result.current.headRef).toBe("HEAD");
    });
  });

  describe("reference stability", () => {
    it("setter functions are stable across renders", () => {
      const { result, rerender } = renderHook(() => useRepoState());

      const setters1 = {
        setRepo: result.current.setRepo,
        setBranches: result.current.setBranches,
        setBaseRef: result.current.setBaseRef,
        setHeadRef: result.current.setHeadRef,
        setBaseCommits: result.current.setBaseCommits,
        setHeadCommits: result.current.setHeadCommits,
      };

      rerender();

      expect(result.current.setRepo).toBe(setters1.setRepo);
      expect(result.current.setBranches).toBe(setters1.setBranches);
      expect(result.current.setBaseRef).toBe(setters1.setBaseRef);
      expect(result.current.setHeadRef).toBe(setters1.setHeadRef);
      expect(result.current.setBaseCommits).toBe(setters1.setBaseCommits);
      expect(result.current.setHeadCommits).toBe(setters1.setHeadCommits);
    });
  });
});
