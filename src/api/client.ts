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
  startupContextSchema,
} from "./schemas";
import { z } from "zod";
import type { CommentThread, DiffFile } from "../types";
import { logEvent, reportError } from "../utils/telemetry";
import { MAX_URL_PARAM_LENGTH } from "../constants";

const isTopLevelWindow = () => {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.top === window;
  } catch (error) {
    if (import.meta.env.DEV) {
      reportError(error, "api.topLevelWindow");
    }
    return false;
  }
};

const getApiBase = () => {
  const configured = import.meta.env.VITE_AI_DIFF_API_BASE as string | undefined;
  if (configured) {
    return configured;
  }
  if (typeof window !== "undefined") {
    const isHttp =
      window.location.protocol === "http:" ||
      window.location.protocol === "https:";
    const isLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (isHttp && (import.meta.env.DEV || isLocalhost || isTopLevelWindow())) {
      // Allow same-origin HTTP in dev/tests for browser and E2E usage.
      return window.location.origin;
    }
  }
  return "";
};

const getFallbackMode = (flag: string | undefined) => {
  if (flag === "0") {
    return "disabled";
  }
  if (flag === "1") {
    return "forced";
  }
  return "auto";
};
const DEFAULT_REQUEST_TIMEOUT_MS = 15000;
const MIN_REQUEST_TIMEOUT_MS = 1000;
const MAX_REQUEST_TIMEOUT_MS = 60000;

const getRequestTimeoutMs = () => {
  const raw = import.meta.env.VITE_AI_DIFF_REQUEST_TIMEOUT_MS;
  if (!raw) {
    return DEFAULT_REQUEST_TIMEOUT_MS;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_REQUEST_TIMEOUT_MS;
  }
  return Math.min(
    MAX_REQUEST_TIMEOUT_MS,
    Math.max(MIN_REQUEST_TIMEOUT_MS, parsed)
  );
};
export type RequestOptions = {
  signal?: AbortSignal;
};

const HTTP_COMMANDS_REQUIRING_REPO = new Set([
  "get_refs",
  "get_commits",
  "get_diff_files",
  "get_diff_file",
  "get_comments",
]);
const isSafeRepoParam = (value: unknown) => {
  if (typeof value !== "string") {
    return false;
  }
  if (!value || value.includes("\0")) {
    return false;
  }
  if (value.length > MAX_URL_PARAM_LENGTH) {
    return false;
  }
  return !value.split("/").includes("..");
};
const buildQueryString = (params: Record<string, unknown>) =>
  new URLSearchParams(
    Object.entries(params)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => [key, String(value)])
  ).toString();

const ensureValidRepo = (repo: string) => {
  if (!isSafeRepoParam(repo)) {
    throw new Error("Invalid repo parameter");
  }
};

const requestJson = async (
  input: string,
  init: RequestInit | undefined,
  options?: RequestOptions
) => {
  const controller = new AbortController();
  const TIMEOUT_REASON = "timeout";
  // Track timeout status so AbortError messages can be classified.
  let didTimeout = false;
  let timeoutId: ReturnType<typeof globalThis.setTimeout> | null = null;
  let abortListener: (() => void) | null = null;
  const abortWithReason = (reason: unknown) => {
    try {
      controller.abort(reason);
    } catch (error) {
      reportError(error, "api.abort");
      controller.abort();
    }
  };
  const signal = options?.signal;
  if (signal) {
    const handleAbort = () => {
      if (timeoutId !== null) {
        globalThis.clearTimeout(timeoutId);
        timeoutId = null;
      }
      abortWithReason(signal.reason ?? "abort");
    };
    abortListener = handleAbort;
    signal.addEventListener("abort", handleAbort, { once: true });
    if (signal.aborted) {
      handleAbort();
    }
  }
  if (controller.signal.aborted) {
    throw new Error("Request aborted");
  }
  timeoutId = globalThis.setTimeout(
    () => {
      didTimeout = true;
      timeoutId = null;
      abortWithReason(TIMEOUT_REASON);
    },
    getRequestTimeoutMs()
  );
  try {
    const defaultMode = (() => {
      if (typeof window === "undefined") {
        return "same-origin" as const;
      }
      try {
        const resolved = new URL(input, window.location.origin);
        return resolved.origin === window.location.origin ? "same-origin" : "cors";
      } catch {
        return "same-origin" as const;
      }
    })();
    const response = await fetch(input, {
      ...init,
      mode: init?.mode ?? defaultMode,
      signal: controller.signal,
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const rawMessage = typeof data?.error === "string" ? data.error : "";
      const sanitized = rawMessage
        .replace(/(?:^|[\s"'`])([A-Za-z]:)?[/\\][\w./\\-]+/g, (match: string) => {
          const trimmed = match.trimStart();
          const parts = trimmed.split(/[/\\]/);
          const filename = parts[parts.length - 1] || parts[parts.length - 2];
          return match.slice(0, match.length - trimmed.length) + (filename || "[path]");
        })
        .trim();
      const message =
        sanitized && sanitized.length <= 200
          ? sanitized
          : `Request failed (${response.status})`;
      throw new Error(message);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      if (didTimeout || controller.signal.reason === TIMEOUT_REASON) {
        throw new Error("Request timed out");
      }
      if (import.meta.env.DEV) {
        const safeInput = input.split("?")[0];
        reportError(error, "api.abort", {
          input: safeInput,
          reason: controller.signal.reason ?? "abort",
        });
      }
      throw new Error("Request aborted");
    }
    throw error;
  } finally {
    if (signal && abortListener) {
      signal.removeEventListener("abort", abortListener);
    }
    if (timeoutId !== null) {
      // Clear timers once the request settles to avoid late aborts.
      globalThis.clearTimeout(timeoutId);
    }
  }
};

export function resetTauriInvokeState() {
  // No-op, kept for test compatibility
}

async function safeInvoke(
  command: string,
  payload?: Record<string, unknown>,
  options?: RequestOptions
): Promise<unknown> {
  if (options?.signal?.aborted) {
    throw new Error("Request aborted");
  }
  try {
    return await invoke(command, payload);
  } catch (error) {
    const fallbackFlag = import.meta.env.VITE_AI_DIFF_TAURI_FALLBACK;
    const fallbackMode = getFallbackMode(fallbackFlag);
    const allowFallback =
      import.meta.env.DEV && fallbackMode !== "disabled" && Boolean(getApiBase());
    if (allowFallback) {
      logEvent("api.invoke.fallback", { command, fallbackMode });
      return await apiHttp(command, payload, options);
    }
    reportError(error, "api.invoke", { command, fallback: false, fallbackMode });
    throw error instanceof Error ? error : new Error("Tauri invoke failed");
  }
}

function ensureApiBase() {
  const apiBase = getApiBase();
  if (!apiBase) {
    throw new Error(
      "HTTP API base URL is not configured. Set VITE_AI_DIFF_API_BASE or run with Tauri."
    );
  }
  return apiBase;
}

async function apiHttp(
  command: string,
  payload?: Record<string, unknown>,
  options?: RequestOptions
): Promise<unknown> {
  if (command === "get_startup_context") {
    // startupContextSchema is nullable; HTTP mode returns null to trigger URL parsing.
    logEvent("startup.context.http", {
      hasQuery:
        typeof window !== "undefined" ? window.location.search.length > 0 : false,
    });
    return null;
  }
  if (command === "export_comments") {
    throw new Error("Export on close is only available in the Tauri app.");
  }
  if (HTTP_COMMANDS_REQUIRING_REPO.has(command) && !isSafeRepoParam(payload?.repo)) {
    throw new Error("Invalid repo parameter");
  }
  const apiBase = ensureApiBase();
  const request = (input: string, init?: RequestInit) =>
    requestJson(input, init, options);
  const handlers: Record<string, () => Promise<unknown>> = {
    get_config: () => request(`${apiBase}/api/config`),
    get_refs: () => request(`${apiBase}/api/refs?${buildQueryString(payload || {})}`),
    get_commits: () =>
      request(`${apiBase}/api/commits?${buildQueryString(payload || {})}`),
    get_diff_files: () =>
      request(`${apiBase}/api/diff-files?${buildQueryString(payload || {})}`),
    get_diff_file: () =>
      request(`${apiBase}/api/diff-file?${buildQueryString(payload || {})}`),
    get_comments: () =>
      request(`${apiBase}/api/comments?${buildQueryString(payload || {})}`),
    add_comment: () =>
      request(`${apiBase}/api/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      }),
  };
  const handler = handlers[command];
  if (!handler) {
    throw new Error(`Unknown command: ${command}`);
  }
  return await handler();
}

function parse<T extends z.ZodTypeAny>(
  schema: T,
  data: unknown,
  context: string
): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    reportError(result.error, "api.parse", { context });
    throw new Error(`Invalid API response (${context})`);
  }
  return result.data;
}

export async function getConfig(options?: RequestOptions) {
  const data = await safeInvoke("get_config", undefined, options);
  return parse(commentsEnabledSchema, data, "config");
}

export async function getStartupContext(options?: RequestOptions) {
  const data = await safeInvoke("get_startup_context", undefined, options);
  return parse(startupContextSchema, data, "startup");
}

export async function getRefs(repo: string, options?: RequestOptions) {
  ensureValidRepo(repo);
  const data = await safeInvoke("get_refs", { repo }, options);
  return parse(refsResponseSchema, data, "refs");
}

export async function getCommits(
  repo: string,
  reference: string,
  limit = 50,
  options?: RequestOptions
) {
  ensureValidRepo(repo);
  const data = await safeInvoke("get_commits", { repo, reference, limit }, options);
  return parse(commitsResponseSchema, data, "commits");
}

export async function getDiffFiles(
  repo: string,
  base: string,
  head: string,
  options?: RequestOptions
) {
  ensureValidRepo(repo);
  const data = await safeInvoke("get_diff_files", { repo, base, head }, options);
  const parsed = parse(diffFilesResponseSchema, data, "diff-files");
  const files: DiffFile[] = parsed.files;
  return files;
}

export async function getDiffFile(
  repo: string,
  base: string,
  head: string,
  path: string,
  options?: RequestOptions
) {
  ensureValidRepo(repo);
  const data = await safeInvoke("get_diff_file", {
    repo,
    base,
    head,
    path,
  }, options);
  return parse(diffFileResponseSchema, data, "diff-file");
}

export async function getComments(
  repo: string,
  base: string,
  head: string,
  file: string,
  options?: RequestOptions
) {
  ensureValidRepo(repo);
  const data = await safeInvoke("get_comments", {
    repo,
    base,
    head,
    file,
  }, options);
  return parse(commentsResponseSchema, data, "comments");
}

type AddCommentResponse = z.infer<typeof addCommentResponseSchema>;

export async function addComment(
  payload: z.infer<typeof addCommentRequestSchema>,
  options?: RequestOptions
): Promise<CommentThread> {
  const parsed = addCommentRequestSchema.parse(payload);
  ensureValidRepo(parsed.repo);
  const data = await safeInvoke("add_comment", { payload: parsed }, options);
  const response: AddCommentResponse = parse(addCommentResponseSchema, data, "add-comment");
  return "thread" in response ? response.thread : response;
}

export async function exportComments(
  payload: z.infer<typeof exportCommentsRequestSchema>,
  options?: RequestOptions
) {
  const parsed = exportCommentsRequestSchema.parse(payload);
  ensureValidRepo(parsed.repo);
  await safeInvoke("export_comments", { payload: parsed }, options);
}
