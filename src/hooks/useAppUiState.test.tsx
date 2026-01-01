import { describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useAppUiState } from "./useAppUiState";

describe("useAppUiState", () => {
  describe("initial state", () => {
    it("returns null error", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.error).toBeNull();
    });

    it("returns 0 refreshToken", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.refreshToken).toBe(0);
    });

    it("returns closed jumpInputOpen", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.jumpInputOpen).toBe(false);
    });

    it("returns empty jumpValue", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.jumpValue).toBe("");
    });

    it("returns diff viewMode", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.viewMode).toBe("diff");
    });

    it("returns null singleFile", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.singleFile).toBeNull();
    });

    it("returns null exportPath", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.exportPath).toBeNull();
    });

    it("returns false exportStdout", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.exportStdout).toBe(false);
    });

    it("returns false exportAll", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.exportAll).toBe(false);
    });

    it("returns null startupFilePath", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.startupFilePath).toBeNull();
    });

    it("returns false appReady", () => {
      const { result } = renderHook(() => useAppUiState());
      expect(result.current.appReady).toBe(false);
    });
  });

  describe("setError", () => {
    it("sets error object", () => {
      const { result } = renderHook(() => useAppUiState());
      const error = { message: "Something went wrong", source: "network" };

      act(() => {
        result.current.setError(error);
      });

      expect(result.current.error).toEqual(error);
    });

    it("clears error with null", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setError({ message: "Error", source: "network" });
      });

      act(() => {
        result.current.setError(null);
      });

      expect(result.current.error).toBeNull();
    });

    it("handles different error sources", () => {
      const { result } = renderHook(() => useAppUiState());

      const errorSources = ["network", "validation", "unknown"];

      for (const source of errorSources) {
        act(() => {
          result.current.setError({ message: `Error from ${source}`, source });
        });
        expect(result.current.error?.source).toBe(source);
      }
    });
  });

  describe("setRefreshToken", () => {
    it("updates refreshToken", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setRefreshToken(1);
      });

      expect(result.current.refreshToken).toBe(1);
    });

    it("supports functional updates", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setRefreshToken((prev) => prev + 1);
      });

      expect(result.current.refreshToken).toBe(1);

      act(() => {
        result.current.setRefreshToken((prev) => prev + 1);
      });

      expect(result.current.refreshToken).toBe(2);
    });
  });

  describe("setJumpInputOpen", () => {
    it("opens jump input", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setJumpInputOpen(true);
      });

      expect(result.current.jumpInputOpen).toBe(true);
    });

    it("closes jump input", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setJumpInputOpen(true);
      });

      act(() => {
        result.current.setJumpInputOpen(false);
      });

      expect(result.current.jumpInputOpen).toBe(false);
    });
  });

  describe("setJumpValue", () => {
    it("sets jump value string", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setJumpValue("42");
      });

      expect(result.current.jumpValue).toBe("42");
    });

    it("handles empty string", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setJumpValue("100");
      });

      act(() => {
        result.current.setJumpValue("");
      });

      expect(result.current.jumpValue).toBe("");
    });

    it("handles non-numeric values", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setJumpValue("abc");
      });

      expect(result.current.jumpValue).toBe("abc");
    });
  });

  describe("setViewMode", () => {
    it("sets viewMode to file", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setViewMode("file");
      });

      expect(result.current.viewMode).toBe("file");
    });

    it("sets viewMode to diff", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setViewMode("file");
      });

      act(() => {
        result.current.setViewMode("diff");
      });

      expect(result.current.viewMode).toBe("diff");
    });
  });

  describe("setSingleFile", () => {
    it("sets single file state", () => {
      const { result } = renderHook(() => useAppUiState());
      const singleFile = {
        name: "Document Title",
        contents: "File contents here",
        key: "file-1",
      };

      act(() => {
        result.current.setSingleFile(singleFile);
      });

      expect(result.current.singleFile).toEqual(singleFile);
    });

    it("clears single file with null", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setSingleFile({ name: "Title", contents: "text", key: "k1" });
      });

      act(() => {
        result.current.setSingleFile(null);
      });

      expect(result.current.singleFile).toBeNull();
    });
  });

  describe("setExportPath", () => {
    it("sets export path", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setExportPath("/output/comments.json");
      });

      expect(result.current.exportPath).toBe("/output/comments.json");
    });

    it("clears export path with null", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setExportPath("/path");
      });

      act(() => {
        result.current.setExportPath(null);
      });

      expect(result.current.exportPath).toBeNull();
    });
  });

  describe("setExportStdout", () => {
    it("enables stdout export", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setExportStdout(true);
      });

      expect(result.current.exportStdout).toBe(true);
    });

    it("disables stdout export", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setExportStdout(true);
      });

      act(() => {
        result.current.setExportStdout(false);
      });

      expect(result.current.exportStdout).toBe(false);
    });
  });

  describe("setExportAll", () => {
    it("enables export all", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setExportAll(true);
      });

      expect(result.current.exportAll).toBe(true);
    });
  });

  describe("setStartupFilePath", () => {
    it("sets startup file path", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setStartupFilePath("/src/app.ts");
      });

      expect(result.current.startupFilePath).toBe("/src/app.ts");
    });

    it("clears startup file path with null", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setStartupFilePath("/path");
      });

      act(() => {
        result.current.setStartupFilePath(null);
      });

      expect(result.current.startupFilePath).toBeNull();
    });
  });

  describe("setAppReady", () => {
    it("marks app as ready", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setAppReady(true);
      });

      expect(result.current.appReady).toBe(true);
    });

    it("marks app as not ready", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setAppReady(true);
      });

      act(() => {
        result.current.setAppReady(false);
      });

      expect(result.current.appReady).toBe(false);
    });
  });

  describe("state independence", () => {
    it("maintains independent state values", () => {
      const { result } = renderHook(() => useAppUiState());

      act(() => {
        result.current.setError({ message: "Error", source: "network" });
        result.current.setJumpInputOpen(true);
        result.current.setViewMode("file");
        result.current.setAppReady(true);
      });

      expect(result.current.error?.message).toBe("Error");
      expect(result.current.jumpInputOpen).toBe(true);
      expect(result.current.viewMode).toBe("file");
      expect(result.current.appReady).toBe(true);
    });
  });

  describe("reference stability", () => {
    it("setter functions are stable across renders", () => {
      const { result, rerender } = renderHook(() => useAppUiState());

      const setters1 = {
        setError: result.current.setError,
        setRefreshToken: result.current.setRefreshToken,
        setJumpInputOpen: result.current.setJumpInputOpen,
        setJumpValue: result.current.setJumpValue,
        setViewMode: result.current.setViewMode,
        setSingleFile: result.current.setSingleFile,
        setExportPath: result.current.setExportPath,
        setExportStdout: result.current.setExportStdout,
        setExportAll: result.current.setExportAll,
        setStartupFilePath: result.current.setStartupFilePath,
        setAppReady: result.current.setAppReady,
      };

      rerender();

      expect(result.current.setError).toBe(setters1.setError);
      expect(result.current.setRefreshToken).toBe(setters1.setRefreshToken);
      expect(result.current.setJumpInputOpen).toBe(setters1.setJumpInputOpen);
      expect(result.current.setJumpValue).toBe(setters1.setJumpValue);
      expect(result.current.setViewMode).toBe(setters1.setViewMode);
      expect(result.current.setSingleFile).toBe(setters1.setSingleFile);
      expect(result.current.setExportPath).toBe(setters1.setExportPath);
      expect(result.current.setExportStdout).toBe(setters1.setExportStdout);
      expect(result.current.setExportAll).toBe(setters1.setExportAll);
      expect(result.current.setStartupFilePath).toBe(setters1.setStartupFilePath);
      expect(result.current.setAppReady).toBe(setters1.setAppReady);
    });
  });
});
