import { useCallback, useEffect, useState } from "react";
import type React from "react";
import { getLineNodes } from "../utils/diffDom";

type UseSearchParams = {
  getDiffRoot: () => ParentNode | null;
  searchInputRef: React.RefObject<HTMLInputElement>;
  patch: string;
  contents?: string;
};

export function useSearch({
  getDiffRoot,
  searchInputRef,
  patch,
  contents,
}: UseSearchParams) {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<HTMLElement[]>([]);
  const [searchIndex, setSearchIndex] = useState(0);

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  }, [searchInputRef]);

  const rebuildSearchResults = useCallback(
    (term: string) => {
      const root = getDiffRoot();
      if (!root || !term.trim()) {
        setSearchResults([]);
        setSearchIndex(0);
        return;
      }
      const lowerTerm = term.toLowerCase();
      const lines = getLineNodes(root);
      const matches = lines.filter((node) => {
        const text = node.textContent?.toLowerCase() || "";
        return text.includes(lowerTerm);
      });
      setSearchResults(matches as HTMLElement[]);
      setSearchIndex(0);
    },
    [getDiffRoot]
  );

  const highlightSearchResult = useCallback(
    (index: number) => {
      const root = getDiffRoot();
      if (!root || searchResults.length === 0) {
        return;
      }
      Array.from(root.querySelectorAll(".ai-diff-search-hit")).forEach(
        (node) => {
          node.classList.remove("ai-diff-search-hit");
        }
      );
      const target = searchResults[index];
      if (target) {
        target.classList.add("ai-diff-search-hit");
        target.scrollIntoView({ block: "center" });
      }
    },
    [getDiffRoot, searchResults]
  );

  const moveSearch = useCallback(
    (direction: 1 | -1) => {
      if (searchResults.length === 0) {
        return;
      }
      const nextIndex =
        (searchIndex + direction + searchResults.length) % searchResults.length;
      setSearchIndex(nextIndex);
      highlightSearchResult(nextIndex);
    },
    [highlightSearchResult, searchIndex, searchResults]
  );

  const onSearchKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter" || event.key === "n") {
        event.preventDefault();
        moveSearch(1);
        return;
      }
      if (event.key === "N") {
        event.preventDefault();
        moveSearch(-1);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.currentTarget.blur();
      }
    },
    [moveSearch]
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      rebuildSearchResults(searchTerm);
    }, 30);
    return () => window.clearTimeout(timeout);
  }, [rebuildSearchResults, searchTerm, patch, contents]);

  useEffect(() => {
    if (searchResults.length > 0) {
      highlightSearchResult(searchIndex);
    }
  }, [highlightSearchResult, searchResults, searchIndex]);

  return {
    searchTerm,
    setSearchTerm,
    searchResults,
    searchIndex,
    focusSearch,
    moveSearch,
    onSearchKeyDown,
  };
}
