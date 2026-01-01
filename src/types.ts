export const DIFF_STATUS_VALUES = [
  "A",
  "C",
  "D",
  "M",
  "T",
  "U",
  "X",
  "B",
] as const;
export const RENAME_STATUS_REGEX = /^R(100|[1-9]?\d)$/;

export type DiffStatus =
  | (typeof DIFF_STATUS_VALUES)[number]
  | `R${number}`;

export type DiffFile = {
  status: DiffStatus;
  path: string;
  oldPath?: string;
};

export const COMMENT_SIDE = {
  Additions: "additions",
  Deletions: "deletions",
} as const;

export const COMMENT_SIDE_VALUES = [
  COMMENT_SIDE.Additions,
  COMMENT_SIDE.Deletions,
] as const;

export type CommentSide = (typeof COMMENT_SIDE)[keyof typeof COMMENT_SIDE];

export const VIEW_MODES = ["diff", "file", "text"] as const;
export const DEFAULT_BASE_REF = "main";
export const DEFAULT_HEAD_REF = "HEAD";

export type AppError = {
  message: string;
  source: string;
};

export type Commit = {
  sha: string;
  subject: string;
  date: string;
};

/**
 * Thread stored in .ai-diff, used for rendering annotations and comment lists.
 * Timestamps are ISO strings; line numbers are 1-based.
 * `pending` is local-only for optimistic UI.
 */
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
  pending?: boolean;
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
  textTruncated?: boolean;
  exportPath?: string;
  exportStdout?: boolean;
  exportAll?: boolean;
};

export type SingleFileState = {
  name: string;
  contents: string;
  key: string;
};
