export function getLineNodes(root: ParentNode) {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-line]"));
}

export function findLineNode(
  nodes: HTMLElement[],
  lineNumber: number,
  side?: "additions" | "deletions"
) {
  const match = nodes.find((node) => {
    const numberSpan = node.querySelector("[data-line-number-content]");
    if (!numberSpan || numberSpan.textContent !== String(lineNumber)) {
      return false;
    }
    if (!side) {
      return true;
    }
    const type = node.getAttribute("data-line-type") || "";
    if (side === "additions") {
      return type.includes("addition");
    }
    return type.includes("deletion");
  });
  if (match) {
    return match;
  }
  return nodes.find((node) => {
    const numberSpan = node.querySelector("[data-line-number-content]");
    return numberSpan?.textContent === String(lineNumber);
  });
}
