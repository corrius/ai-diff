import { z } from "zod";
import {
  COMMENT_SIDE_VALUES,
  DIFF_STATUS_VALUES,
  RENAME_STATUS_REGEX,
  VIEW_MODES,
} from "../types";
import type { DiffStatus } from "../types";
import { MAX_AUTHOR_LENGTH } from "../constants";

export const commentsEnabledSchema = z.object({
  commentsEnabled: z.boolean(),
});

// Helper to handle Rust Option<T> which serializes as null when None
const nullableString = z.string().nullable().optional().transform(v => v ?? undefined);
const nullableBoolean = z.boolean().nullable().optional().transform(v => v ?? undefined);

export const startupContextSchema = z
  .object({
    mode: z.enum(VIEW_MODES),
    repo: nullableString,
    base: nullableString,
    head: nullableString,
    file: nullableString,
    filePath: nullableString,
    name: nullableString,
    text: nullableString,
    textTruncated: nullableBoolean,
    exportPath: nullableString,
    exportStdout: nullableBoolean,
    exportAll: nullableBoolean,
  })
  .nullable();

export const refsResponseSchema = z.object({
  head: z.string(),
  defaultBase: z.string(),
  branches: z.array(z.string()),
});

export const commitSchema = z.object({
  sha: z.string(),
  subject: z.string(),
  date: z.string(),
});

export const commitsResponseSchema = z.object({
  commits: z.array(commitSchema),
});

const diffStatusSchema = z.custom<DiffStatus>((value) => {
  if (typeof value !== "string") {
    return false;
  }
  if ((DIFF_STATUS_VALUES as readonly string[]).includes(value)) {
    return true;
  }
  return RENAME_STATUS_REGEX.test(value);
}, "Invalid diff status");

export const diffFileSchema = z.object({
  status: diffStatusSchema,
  path: z.string(),
  oldPath: z
    .string()
    .nullable()
    .optional()
    .transform((value) => value ?? undefined),
});

export const diffFilesResponseSchema = z.object({
  files: z.array(diffFileSchema),
});

export const diffFileResponseSchema = z.object({
  patch: z.string(),
});

export const commentThreadSchema = z.object({
  id: z.string(),
  base: z.string(),
  head: z.string(),
  file: z.string(),
  side: z.enum(COMMENT_SIDE_VALUES),
  line: z.number(),
  author: z.string(),
  body: z.string(),
  createdAt: z.string(),
});

export const commentsResponseSchema = z.object({
  threads: z.array(commentThreadSchema),
});

export const addCommentRequestSchema = z.object({
  repo: z.string(),
  base: z.string(),
  head: z.string(),
  file: z.string(),
  side: z.enum(COMMENT_SIDE_VALUES),
  line: z.number(),
  body: z.string(),
  author: z.string().max(MAX_AUTHOR_LENGTH).optional(),
});

export const addCommentResponseSchema = z.union([
  commentThreadSchema,
  z.object({ thread: commentThreadSchema }),
]);

export const exportCommentsRequestSchema = z.object({
  repo: z.string(),
  base: z.string(),
  head: z.string(),
  file: z.string(),
  path: z.string().nullable(),
  all: z.boolean(),
  stdout: z.boolean(),
});
