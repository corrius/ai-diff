import express from "express";
import { randomUUID } from "node:crypto";
import { ensureRepo, parseNameStatus, readComments, runGit, writeComments } from "./shared.js";
import { validateFilePath, validateLine, validateRef, validateSide } from "./validators.js";
const app = express();
const port = Number(process.env.PORT || 8787);
// Use PORT to override the default dev server port.
const commentsEnabled = process.env.AI_DIFF_COMMENTS === "1";
const allowedOrigins = (process.env.AI_DIFF_CORS || "*")
  .split(",")
  .map((entry) => entry.trim())
  .filter(Boolean);
const rateWindowMs = Number(process.env.AI_DIFF_RATE_WINDOW || 60_000);
const rateLimit = Number(process.env.AI_DIFF_RATE_LIMIT || 240);
const rateBuckets = new Map();
let lastCleanup = 0;

app.use(express.json({ limit: "2mb" }));

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    const allowAny = allowedOrigins.includes("*");
    if (!allowAny && !allowedOrigins.includes(origin)) {
      res.status(403).json({ error: "CORS not allowed" });
      return;
    }
    res.setHeader("Access-Control-Allow-Origin", allowAny ? "*" : origin);
    res.setHeader("Vary", "Origin");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization"
    );
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
  }
  next();
});

app.use((req, res, next) => {
  const now = Date.now();
  if (now - lastCleanup > rateWindowMs) {
    for (const [key, bucket] of rateBuckets.entries()) {
      if (now > bucket.resetAt) {
        rateBuckets.delete(key);
      }
    }
    lastCleanup = now;
  }
  const key = req.socket.remoteAddress || "unknown";
  const bucket =
    rateBuckets.get(key) || { count: 0, resetAt: now + rateWindowMs };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + rateWindowMs;
  }
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  if (rateBuckets.size > 10000) {
    for (const [entryKey, entry] of rateBuckets.entries()) {
      if (now > entry.resetAt) {
        rateBuckets.delete(entryKey);
      }
    }
  }
  if (bucket.count > rateLimit) {
    res.status(429).json({ error: "Rate limit exceeded" });
    return;
  }
  next();
});


function safeErrorMessage(error) {
  const message = error instanceof Error ? error.message : "Request failed";
  if (process.env.AI_DIFF_DEBUG_ERRORS === "1") {
    return message;
  }
  return "Request failed";
}

function handleError(res, error, status = 400) {
  res.status(status).json({ error: safeErrorMessage(error) });
}

app.get("/api/refs", async (req, res) => {
  try {
    const repo = await ensureRepo(req.query.repo);
    const head = await runGit(repo, ["symbolic-ref", "--short", "HEAD"]);
    const branchesRaw = await runGit(repo, [
      "for-each-ref",
      "--format=%(refname:short)",
      "refs/heads",
    ]);
    const branches = branchesRaw.split("\n").filter(Boolean);
    const defaultCandidates = [
      "origin/main",
      "main",
      "origin/master",
      "master",
      head,
    ];
    let defaultBase = head;
    for (const candidate of defaultCandidates) {
      try {
        await runGit(repo, ["rev-parse", "--verify", candidate]);
        defaultBase = candidate;
        break;
      } catch {
        // Ignore missing refs.
      }
    }
    res.json({ head, defaultBase, branches });
  } catch (error) {
    handleError(res, error);
  }
});

app.get("/api/config", (_req, res) => {
  res.json({ commentsEnabled });
});

app.get("/api/commits", async (req, res) => {
  try {
    const repo = await ensureRepo(req.query.repo);
    const ref = String(req.query.ref || "HEAD");
    validateRef(ref, "ref");
    const limit = Number(req.query.limit || 50);
    const raw = await runGit(repo, [
      "log",
      "--pretty=format:%H\t%s\t%ad",
      "--date=short",
      `-n`,
      String(limit),
      ref,
    ]);
    const commits = raw
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [sha, subject, date] = line.split("\t");
        return { sha, subject, date };
      });
    res.json({ commits });
  } catch (error) {
    handleError(res, error);
  }
});

app.get("/api/diff-files", async (req, res) => {
  try {
    const repo = await ensureRepo(req.query.repo);
    const base = String(req.query.base || "HEAD~1");
    const head = String(req.query.head || "HEAD");
    validateRef(base, "base");
    validateRef(head, "head");
    const raw = await runGit(repo, [
      "diff",
      "--name-status",
      "--find-renames",
      `${base}..${head}`,
    ]);
    res.json({ files: parseNameStatus(raw) });
  } catch (error) {
    handleError(res, error);
  }
});

app.get("/api/diff-file", async (req, res) => {
  try {
    const repo = await ensureRepo(req.query.repo);
    const base = String(req.query.base || "HEAD~1");
    const head = String(req.query.head || "HEAD");
    const filePath = String(req.query.path || "");
    validateRef(base, "base");
    validateRef(head, "head");
    validateFilePath(filePath);
    const patch = await runGit(repo, [
      "diff",
      "--unified=3",
      `${base}..${head}`,
      "--",
      filePath,
    ]);
    res.json({ patch });
  } catch (error) {
    handleError(res, error);
  }
});

app.get("/api/comments", async (req, res) => {
  try {
    if (!commentsEnabled) {
      res.status(403).json({ error: "Comments disabled" });
      return;
    }
    const repo = await ensureRepo(req.query.repo);
    const base = String(req.query.base || "HEAD~1");
    const head = String(req.query.head || "HEAD");
    const file = String(req.query.file || "");
    validateRef(base, "base");
    validateRef(head, "head");
    validateFilePath(file);
    const data = await readComments(repo);
    const threads = data.threads.filter(
      (thread) =>
        thread.base === base && thread.head === head && thread.file === file
    );
    res.json({ threads });
  } catch (error) {
    handleError(res, error);
  }
});

app.post("/api/comments", async (req, res) => {
  try {
    if (!commentsEnabled) {
      res.status(403).json({ error: "Comments disabled" });
      return;
    }
    const repo = await ensureRepo(req.body.repo);
    const { base, head, file, side, line, body, author } = req.body;
    if (!base || !head || !file || !side || !line || !body) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }
    validateRef(base, "base");
    validateRef(head, "head");
    validateFilePath(file);
    validateSide(side);
    const lineNumber = validateLine(line);
    const data = await readComments(repo);
    const now = new Date().toISOString();
    const thread = {
      id: randomUUID(),
      base,
      head,
      file,
      side,
      line: lineNumber,
      author: author || "Me",
      body,
      createdAt: now,
    };
    data.threads.push(thread);
    await writeComments(repo, data);
    res.json({ thread });
  } catch (error) {
    handleError(res, error);
  }
});

app.listen(port, () => {
  console.log(`AI Diff server listening on :${port}`);
});
