import { describe, expect, it } from "vitest";
import { createOptimisticIdState, createOptimisticId } from "./id";

describe("id utilities", () => {
  describe("createOptimisticIdState", () => {
    it("creates state with counter starting at 0", () => {
      const state = createOptimisticIdState();
      expect(state.current).toBe(0);
    });

    it("does not initialize seed when crypto.randomUUID is available", () => {
      const state = createOptimisticIdState();
      // In modern browsers/node, crypto.randomUUID is available
      if (typeof globalThis.crypto?.randomUUID === "function") {
        expect(state.seed).toBeUndefined();
      }
    });
  });

  describe("createOptimisticId", () => {
    describe("with crypto.randomUUID", () => {
      it("returns UUID format when available", () => {
        const state = createOptimisticIdState();
        const id = createOptimisticId(state);

        if (typeof globalThis.crypto?.randomUUID === "function") {
          // UUID v4 format
          expect(id).toMatch(
            /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
          );
        }
      });

      it("returns unique IDs", () => {
        const state = createOptimisticIdState();
        const ids = new Set<string>();

        for (let i = 0; i < 100; i++) {
          ids.add(createOptimisticId(state));
        }

        expect(ids.size).toBe(100);
      });
    });

    describe("uniqueness", () => {
      it("generates unique IDs even with same state", () => {
        const state = createOptimisticIdState();
        const ids: string[] = [];

        for (let i = 0; i < 50; i++) {
          ids.push(createOptimisticId(state));
        }

        const uniqueIds = new Set(ids);
        expect(uniqueIds.size).toBe(50);
      });

      it("IDs are non-empty strings", () => {
        const state = createOptimisticIdState();

        for (let i = 0; i < 10; i++) {
          const id = createOptimisticId(state);
          expect(typeof id).toBe("string");
          expect(id.length).toBeGreaterThan(0);
        }
      });
    });

    describe("counter behavior", () => {
      it("counter stays at 0 when crypto.randomUUID is available", () => {
        // When crypto.randomUUID is available, counter is not used
        const state = createOptimisticIdState();
        const initialCounter = state.current;

        createOptimisticId(state);
        createOptimisticId(state);
        createOptimisticId(state);

        // Counter is only incremented when using fallback
        if (typeof globalThis.crypto?.randomUUID === "function") {
          expect(state.current).toBe(initialCounter);
        }
      });

      it("state object maintains structure", () => {
        const state = createOptimisticIdState();

        expect(state).toHaveProperty("current");
        expect(typeof state.current).toBe("number");
        expect(state.current).toBeGreaterThanOrEqual(0);
      });
    });

    describe("state isolation", () => {
      it("separate states produce independent sequences", () => {
        const state1 = createOptimisticIdState();
        const state2 = createOptimisticIdState();

        const id1a = createOptimisticId(state1);
        const id1b = createOptimisticId(state1);
        const id2a = createOptimisticId(state2);

        // All IDs should be unique
        expect(new Set([id1a, id1b, id2a]).size).toBe(3);
      });
    });

    describe("format validation", () => {
      it("produces valid string IDs", () => {
        const state = createOptimisticIdState();

        for (let i = 0; i < 20; i++) {
          const id = createOptimisticId(state);
          expect(typeof id).toBe("string");
          expect(id.trim()).toBe(id);
          expect(id.length).toBeGreaterThan(5);
        }
      });

      it("IDs do not contain problematic characters", () => {
        const state = createOptimisticIdState();

        for (let i = 0; i < 20; i++) {
          const id = createOptimisticId(state);
          expect(id).not.toContain(" ");
          expect(id).not.toContain("\n");
          expect(id).not.toContain("\t");
        }
      });
    });
  });
});
