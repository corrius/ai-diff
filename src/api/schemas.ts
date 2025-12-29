import { z } from "zod";
import { CommentSide } from "../types";

export const commentsEnabledSchema = z.object({
  commentsEnabled: z.boolean(),
});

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

export const diffFileSchema = z.object({
  status: z.string(),
  path: z.string(),
  oldPath: z.string().optional(),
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
  side: z.nativeEnum(CommentSide),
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
  side: z.nativeEnum(CommentSide),
  line: z.number(),
  body: z.string(),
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
