import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import { getLineNodes } from "../utils/diffDom";
import { SEARCH_DEBOUNCE_MS } from "../constants";

type UseSearchParams = {
  getDiffRoot: () => ParentNode | null;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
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
  const lastHighlightRef = useRef<HTMLElement | null>(null);
  const highlightedNodesRef = useRef<Set<HTMLElement>>(new Set());
  const searchTermRef = useRef(searchTerm);
  const debounceTimeoutRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(
    null
  );

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  }, [searchInputRef]);

  const clearHighlights = useCallback(() => {
    highlightedNodesRef.current.forEach((node) => {
      if (node.isConnected) {
        node.classList.remove("ai-diff-search-hit");
      }
    });
    highlightedNodesRef.current.clear();
    lastHighlightRef.current = null;
  }, []);

  const rebuildSearchResults = useCallback(
    (term: string) => {
      clearHighlights();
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
      setSearchResults(matches);
      setSearchIndex(0);
    },
    [clearHighlights, getDiffRoot]
  );

  const highlightSearchResult = useCallback(
    (index: number) => {
      const root = getDiffRoot();
      if (!root || searchResults.length === 0) {
        return;
      }
      clearHighlights();
      const target = searchResults[index];
      if (target && target.isConnected) {
        target.classList.add("ai-diff-search-hit");
        highlightedNodesRef.current.add(target);
        lastHighlightRef.current = target;
        target.scrollIntoView({ block: "center" });
      }
    },
    [clearHighlights, getDiffRoot, searchResults]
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
    searchTermRef.current = searchTerm;
  }, [searchTerm]);

  useEffect(() => {
    if (debounceTimeoutRef.current !== null) {
      globalThis.clearTimeout(debounceTimeoutRef.current);
    }
    debounceTimeoutRef.current = globalThis.setTimeout(() => {
      rebuildSearchResults(searchTerm);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (debounceTimeoutRef.current !== null) {
        globalThis.clearTimeout(debounceTimeoutRef.current);
        debounceTimeoutRef.current = null;
      }
    };
  }, [rebuildSearchResults, searchTerm]);

  useEffect(() => {
    const term = searchTermRef.current;
    // Keep patch/contents updates reactive without re-running on every keystroke.
    const rafId = window.requestAnimationFrame(() => {
      rebuildSearchResults(term);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [rebuildSearchResults, patch, contents]);

  useEffect(() => {
    if (searchResults.length === 0) {
      clearHighlights();
      return;
    }
    highlightSearchResult(searchIndex);
    return () => {
      clearHighlights();
    };
  }, [clearHighlights, highlightSearchResult, searchResults, searchIndex]);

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
