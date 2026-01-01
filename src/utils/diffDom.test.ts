import { describe, expect, it } from "vitest";
import { getLineNodes, findLineNode } from "./diffDom";

describe("diffDom utilities", () => {
  describe("getLineNodes", () => {
    it("returns empty array for empty container", () => {
      const container = document.createElement("div");
      const nodes = getLineNodes(container);
      expect(nodes).toEqual([]);
    });

    it("returns elements with data-line attribute", () => {
      const container = document.createElement("div");
      const line1 = document.createElement("div");
      const line2 = document.createElement("div");
      const noLine = document.createElement("div");

      line1.setAttribute("data-line", "1");
      line2.setAttribute("data-line", "2");

      container.appendChild(line1);
      container.appendChild(line2);
      container.appendChild(noLine);

      const nodes = getLineNodes(container);

      expect(nodes).toHaveLength(2);
      expect(nodes).toContain(line1);
      expect(nodes).toContain(line2);
      expect(nodes).not.toContain(noLine);
    });

    it("finds nested line elements", () => {
      const container = document.createElement("div");
      const wrapper = document.createElement("div");
      const line = document.createElement("div");

      line.setAttribute("data-line", "1");
      wrapper.appendChild(line);
      container.appendChild(wrapper);

      const nodes = getLineNodes(container);

      expect(nodes).toHaveLength(1);
      expect(nodes[0]).toBe(line);
    });

    it("returns HTMLElement array", () => {
      const container = document.createElement("div");
      const line = document.createElement("div");
      line.setAttribute("data-line", "1");
      container.appendChild(line);

      const nodes = getLineNodes(container);

      nodes.forEach((node) => {
        expect(node).toBeInstanceOf(HTMLElement);
      });
    });
  });

  describe("findLineNode", () => {
    const createLineNode = (
      lineNumber: number,
      type?: "addition" | "deletion" | "context"
    ) => {
      const node = document.createElement("div");
      node.setAttribute("data-line", String(lineNumber));
      if (type) {
        node.setAttribute("data-line-type", type);
      }

      const numberSpan = document.createElement("span");
      numberSpan.setAttribute("data-line-number-content", "");
      numberSpan.textContent = String(lineNumber);
      node.appendChild(numberSpan);

      return node;
    };

    it("returns undefined for empty nodes array", () => {
      const result = findLineNode([], 42);
      expect(result).toBeUndefined();
    });

    it("finds node by line number", () => {
      const line1 = createLineNode(1);
      const line42 = createLineNode(42);
      const line100 = createLineNode(100);

      const nodes = [line1, line42, line100];
      const result = findLineNode(nodes, 42);

      expect(result).toBe(line42);
    });

    it("returns undefined for non-existent line", () => {
      const line1 = createLineNode(1);
      const line2 = createLineNode(2);

      const nodes = [line1, line2];
      const result = findLineNode(nodes, 999);

      expect(result).toBeUndefined();
    });

    it("finds addition line when side is additions", () => {
      const additionLine = createLineNode(10, "addition");
      const deletionLine = createLineNode(10, "deletion");

      const nodes = [deletionLine, additionLine];
      const result = findLineNode(nodes, 10, "additions");

      expect(result).toBe(additionLine);
    });

    it("finds deletion line when side is deletions", () => {
      const additionLine = createLineNode(10, "addition");
      const deletionLine = createLineNode(10, "deletion");

      const nodes = [additionLine, deletionLine];
      const result = findLineNode(nodes, 10, "deletions");

      expect(result).toBe(deletionLine);
    });

    it("falls back to any matching line when side not found", () => {
      const contextLine = createLineNode(10, "context");

      const nodes = [contextLine];
      const result = findLineNode(nodes, 10, "additions");

      expect(result).toBe(contextLine);
    });

    it("ignores side when not specified", () => {
      const additionLine = createLineNode(10, "addition");
      const deletionLine = createLineNode(10, "deletion");

      const nodes = [deletionLine, additionLine];
      const result = findLineNode(nodes, 10);

      // Returns first match
      expect(result).toBe(deletionLine);
    });

    it("handles nodes without number span", () => {
      const nodeWithoutSpan = document.createElement("div");
      nodeWithoutSpan.setAttribute("data-line", "1");

      const validNode = createLineNode(2);

      const nodes = [nodeWithoutSpan, validNode];
      const result = findLineNode(nodes, 2);

      expect(result).toBe(validNode);
    });

    it("handles nodes with empty text content", () => {
      const emptyNode = document.createElement("div");
      emptyNode.setAttribute("data-line", "1");
      const emptySpan = document.createElement("span");
      emptySpan.setAttribute("data-line-number-content", "");
      emptySpan.textContent = "";
      emptyNode.appendChild(emptySpan);

      const validNode = createLineNode(42);

      const nodes = [emptyNode, validNode];
      const result = findLineNode(nodes, 42);

      expect(result).toBe(validNode);
    });

    it("matches exact line number string", () => {
      const line1 = createLineNode(1);
      const line12 = createLineNode(12);

      const nodes = [line1, line12];

      // Should not match 12 when looking for 1
      const result = findLineNode(nodes, 1);
      expect(result).toBe(line1);
    });

    it("handles multiple lines with same number but different sides", () => {
      const addition5 = createLineNode(5, "addition");
      const deletion5 = createLineNode(5, "deletion");
      const context5 = createLineNode(5, "context");

      const nodes = [addition5, deletion5, context5];

      expect(findLineNode(nodes, 5, "additions")).toBe(addition5);
      expect(findLineNode(nodes, 5, "deletions")).toBe(deletion5);
      expect(findLineNode(nodes, 5)).toBe(addition5); // First match
    });
  });
});
