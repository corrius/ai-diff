import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { startClosePoll } from "./windowClose";

describe("windowClose utilities", () => {
  describe("startClosePoll", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("calls onClosed when window.closed is true", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: false,
        writable: true,
        configurable: true,
      });

      startClosePoll({ onClosed, onBlocked });

      // Simulate window being closed
      Object.defineProperty(window, "closed", {
        value: true,
        writable: true,
        configurable: true,
      });

      vi.advanceTimersByTime(300);

      expect(onClosed).toHaveBeenCalledTimes(1);
      expect(onBlocked).not.toHaveBeenCalled();
    });

    it("calls onClosed when document is hidden", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: false,
        writable: true,
        configurable: true,
      });
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
        configurable: true,
      });

      startClosePoll({ onClosed, onBlocked });

      // Simulate document becoming hidden
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        writable: true,
        configurable: true,
      });

      vi.advanceTimersByTime(300);

      expect(onClosed).toHaveBeenCalledTimes(1);
      expect(onBlocked).not.toHaveBeenCalled();
    });

    it("calls onBlocked after max attempts", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: false,
        writable: true,
        configurable: true,
      });
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
        configurable: true,
      });

      startClosePoll({ onClosed, onBlocked, maxAttempts: 2 });

      // First interval - attempt 1
      vi.advanceTimersByTime(300);
      expect(onBlocked).not.toHaveBeenCalled();

      // Second interval - attempt 2 (max reached)
      vi.advanceTimersByTime(300);
      expect(onBlocked).toHaveBeenCalledTimes(1);
      expect(onClosed).not.toHaveBeenCalled();
    });

    it("respects custom intervalMs", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: false,
        writable: true,
        configurable: true,
      });
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
        configurable: true,
      });

      startClosePoll({ onClosed, onBlocked, intervalMs: 500, maxAttempts: 1 });

      // Not enough time
      vi.advanceTimersByTime(400);
      expect(onBlocked).not.toHaveBeenCalled();

      // Now enough time
      vi.advanceTimersByTime(100);
      expect(onBlocked).toHaveBeenCalledTimes(1);
    });

    it("returns cancel function", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: false,
        writable: true,
        configurable: true,
      });

      const cancel = startClosePoll({ onClosed, onBlocked, maxAttempts: 2 });

      // Cancel before any checks
      cancel();

      // Advance time past max attempts
      vi.advanceTimersByTime(1000);

      expect(onClosed).not.toHaveBeenCalled();
      expect(onBlocked).not.toHaveBeenCalled();
    });

    it("cancel function is idempotent", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: false,
        writable: true,
        configurable: true,
      });

      const cancel = startClosePoll({ onClosed, onBlocked });

      // Call cancel multiple times - should not throw
      cancel();
      cancel();
      cancel();

      expect(onClosed).not.toHaveBeenCalled();
      expect(onBlocked).not.toHaveBeenCalled();
    });

    it("stops polling after onClosed is called", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: true,
        writable: true,
        configurable: true,
      });

      startClosePoll({ onClosed, onBlocked });

      vi.advanceTimersByTime(300);
      expect(onClosed).toHaveBeenCalledTimes(1);

      // Further intervals should not call again
      vi.advanceTimersByTime(600);
      expect(onClosed).toHaveBeenCalledTimes(1);
    });

    it("stops polling after onBlocked is called", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: false,
        writable: true,
        configurable: true,
      });
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
        configurable: true,
      });

      startClosePoll({ onClosed, onBlocked, maxAttempts: 2 });

      vi.advanceTimersByTime(600); // Reach max attempts
      expect(onBlocked).toHaveBeenCalledTimes(1);

      // Further intervals should not call again
      vi.advanceTimersByTime(600);
      expect(onBlocked).toHaveBeenCalledTimes(1);
    });

    it("uses default maxAttempts of 2", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: false,
        writable: true,
        configurable: true,
      });
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
        configurable: true,
      });

      startClosePoll({ onClosed, onBlocked });

      vi.advanceTimersByTime(300); // Attempt 1
      expect(onBlocked).not.toHaveBeenCalled();

      vi.advanceTimersByTime(300); // Attempt 2 - should block
      expect(onBlocked).toHaveBeenCalledTimes(1);
    });

    it("uses default intervalMs of 300", () => {
      const onClosed = vi.fn();
      const onBlocked = vi.fn();

      Object.defineProperty(window, "closed", {
        value: true,
        writable: true,
        configurable: true,
      });

      startClosePoll({ onClosed, onBlocked });

      // Not enough time
      vi.advanceTimersByTime(299);
      expect(onClosed).not.toHaveBeenCalled();

      // Now enough
      vi.advanceTimersByTime(1);
      expect(onClosed).toHaveBeenCalledTimes(1);
    });
  });
});
