import { invoke } from "@tauri-apps/api/core";
import {
  addCommentRequestSchema,
  addCommentResponseSchema,
  commentsEnabledSchema,
  commentsResponseSchema,
  commitsResponseSchema,
  diffFileResponseSchema,
  diffFilesResponseSchema,
  exportCommentsRequestSchema,
  refsResponseSchema,
} from "./schemas";
import { z } from "zod";
import type { CommentThread, DiffFile, StartupContext } from "../types";

const apiBase =
  (import.meta.env.VITE_AI_DIFF_API_BASE as string | undefined) ||
  (typeof window !== "undefined" && window.location.origin.startsWith("http")
    ? window.location.origin
    : "http://localhost:8787");

let tauriInvokeAvailable = true;
let tauriFallbackWarned = false;

async function safeInvoke<T>(
  command: string,
  payload?: Record<string, unknown>
): Promise<T> {
  if (tauriInvokeAvailable) {
    try {
      return await invoke<T>(command, payload);
    } catch (error) {
      tauriInvokeAvailable = false;
      if (import.meta.env.DEV && !tauriFallbackWarned) {
        tauriFallbackWarned = true;
        console.warn("Tauri invoke failed, falling back to HTTP", error);
      }
    }
  }
  return await apiHttp<T>(command, payload);
}

async function apiHttp<T>(
  command: string,
  payload?: Record<string, unknown>
): Promise<T> {
  const qs = (params: Record<string, unknown>) =>
    new URLSearchParams(
      Object.entries(params)
        .filter(([, value]) => value !== undefined && value !== null)
        .map(([key, value]) => [key, String(value)])
    ).toString();
  const request = async (input: string, init?: RequestInit) => {
    const response = await fetch(input, init);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const message = data?.error || `Request failed (${response.status})`;
      throw new Error(message);
    }
    return (await response.json()) as T;
  };
  switch (command) {
    case "get_startup_context":
      return null as T;
    case "get_config":
      return await request(`${apiBase}/api/config`);
    case "get_refs":
      return await request(`${apiBase}/api/refs?${qs(payload || {})}`);
    case "get_commits":
      return await request(`${apiBase}/api/commits?${qs(payload || {})}`);
    case "get_diff_files":
      return await request(`${apiBase}/api/diff-files?${qs(payload || {})}`);
    case "get_diff_file":
      return await request(`${apiBase}/api/diff-file?${qs(payload || {})}`);
    case "get_comments":
      return await request(`${apiBase}/api/comments?${qs(payload || {})}`);
    case "add_comment":
      return await request(`${apiBase}/api/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      });
    case "export_comments":
      return {} as T;
    default:
      throw new Error(`Unknown command: ${command}`);
  }
}

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error("Invalid API response");
  }
  return result.data;
}

export async function getConfig() {
  const data = await safeInvoke<unknown>("get_config");
  return parse(commentsEnabledSchema, data);
}

export async function getStartupContext() {
  return await safeInvoke<StartupContext | null>("get_startup_context");
}

export async function getRefs(repo: string) {
  const data = await safeInvoke<unknown>("get_refs", { repo });
  return parse(refsResponseSchema, data);
}

export async function getCommits(repo: string, reference: string, limit = 50) {
  const data = await safeInvoke<unknown>("get_commits", { repo, reference, limit });
  return parse(commitsResponseSchema, data);
}

export async function getDiffFiles(repo: string, base: string, head: string) {
  const data = await safeInvoke<unknown>("get_diff_files", { repo, base, head });
  const parsed = parse(diffFilesResponseSchema, data);
  return parsed.files as DiffFile[];
}

export async function getDiffFile(
  repo: string,
  base: string,
  head: string,
  path: string
) {
  const data = await safeInvoke<unknown>("get_diff_file", {
    repo,
    base,
    head,
    path,
  });
  return parse(diffFileResponseSchema, data);
}

export async function getComments(
  repo: string,
  base: string,
  head: string,
  file: string
) {
  const data = await safeInvoke<unknown>("get_comments", {
    repo,
    base,
    head,
    file,
  });
  return parse(commentsResponseSchema, data);
}

export async function addComment(payload: z.infer<typeof addCommentRequestSchema>) {
  const parsed = addCommentRequestSchema.parse(payload);
  const data = await safeInvoke<unknown>("add_comment", parsed);
  const response = parse(addCommentResponseSchema, data);
  if ("thread" in response) {
    return response.thread as CommentThread;
  }
  return response as CommentThread;
}

export async function exportComments(
  payload: z.infer<typeof exportCommentsRequestSchema>
) {
  const parsed = exportCommentsRequestSchema.parse(payload);
  await safeInvoke<void>("export_comments", parsed);
}
