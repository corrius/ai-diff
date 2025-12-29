export type DiffFile = {
  status: string;
  path: string;
  oldPath?: string;
};

export enum CommentSide {
  Additions = "additions",
  Deletions = "deletions",
}

export type Commit = {
  sha: string;
  subject: string;
  date: string;
};

export type CommentThread = {
  id: string;
  base: string;
  head: string;
  file: string;
  side: CommentSide;
  line: number;
  author: string;
  body: string;
  createdAt: string;
};

export type DraftLine = {
  side: CommentSide;
  line: number;
} | null;

export type ViewMode = "diff" | "file" | "text";

export type StartupContext = {
  mode: ViewMode;
  repo?: string;
  base?: string;
  head?: string;
  file?: string;
  filePath?: string;
  name?: string;
  text?: string;
  exportPath?: string;
  exportStdout?: boolean;
  exportAll?: boolean;
};

export type SingleFileState = {
  name: string;
  contents: string;
  key: string;
};
