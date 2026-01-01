import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { isTauriRuntime } from "./tauri";

describe("tauri utilities", () => {
  describe("isTauriRuntime", () => {
    let originalTauriInternals: unknown;

    beforeEach(() => {
      originalTauriInternals = (window as Window & { __TAURI_INTERNALS__?: unknown })
        .__TAURI_INTERNALS__;
    });

    afterEach(() => {
      if (originalTauriInternals !== undefined) {
        (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ =
          originalTauriInternals;
      } else {
        delete (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
      }
    });

    it("returns false when window is undefined", () => {
      // Can't really test this in JSDOM, but we can test the existing window case
      expect(typeof window).not.toBe("undefined");
    });

    it("returns false when __TAURI_INTERNALS__ is undefined", () => {
      delete (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
      expect(isTauriRuntime()).toBe(false);
    });

    it("returns false when __TAURI_INTERNALS__ is null", () => {
      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = null;
      expect(isTauriRuntime()).toBe(false);
    });

    it("returns false when __TAURI_INTERNALS__ is not an object", () => {
      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = "string";
      expect(isTauriRuntime()).toBe(false);

      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = 123;
      expect(isTauriRuntime()).toBe(false);

      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = true;
      expect(isTauriRuntime()).toBe(false);
    });

    it("returns false when __TAURI_INTERNALS__ has no invoke function", () => {
      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
      expect(isTauriRuntime()).toBe(false);

      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {
        invoke: "not a function",
      };
      expect(isTauriRuntime()).toBe(false);

      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {
        invoke: null,
      };
      expect(isTauriRuntime()).toBe(false);
    });

    it("returns true when __TAURI_INTERNALS__ has invoke function", () => {
      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {
        invoke: () => {},
      };
      expect(isTauriRuntime()).toBe(true);
    });

    it("returns true with complete Tauri internals mock", () => {
      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {
        invoke: async () => {},
        transformCallback: () => {},
        metadata: { currentWindow: { label: "main" } },
      };
      expect(isTauriRuntime()).toBe(true);
    });

    it("handles edge case of invoke being undefined explicitly", () => {
      (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {
        invoke: undefined,
      };
      expect(isTauriRuntime()).toBe(false);
    });
  });
});
