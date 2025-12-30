import { useState } from "react";
import type { Commit } from "../types";
import { DEFAULT_HEAD_REF } from "../types";

export function useRepoState() {
  const [repo, setRepo] = useState("");
  const [branches, setBranches] = useState<string[]>([]);
  const [baseRef, setBaseRef] = useState("");
  const [headRef, setHeadRef] = useState(DEFAULT_HEAD_REF);
  const [baseCommits, setBaseCommits] = useState<Commit[]>([]);
  const [headCommits, setHeadCommits] = useState<Commit[]>([]);

  return {
    repo,
    setRepo,
    branches,
    setBranches,
    baseRef,
    setBaseRef,
    headRef,
    setHeadRef,
    baseCommits,
    setBaseCommits,
    headCommits,
    setHeadCommits,
  };
}
