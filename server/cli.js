import { randomUUID } from "node:crypto";
import path from "node:path";
import { ensureRepo, readComments, writeComments, runGit } from "./shared.js";
import { validateFilePath, validateLine, validateRef, validateSide } from "./validators.js";

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const value = argv[i];
    if (!value.startsWith("--")) {
      continue;
    }
    const key = value.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

async function getFileAtRef(repo, ref, filePath) {
  try {
    const output = await runGit(repo, ["show", `${ref}:${filePath}`]);
    return output;
  } catch {
    return "";
  }
}

function getContextSnippet(text, lineNumber, contextLines) {
  if (!text) {
    return { before: [], line: "", after: [] };
  }
  const lines = text.split("\n");
  const index = Math.max(0, lineNumber - 1);
  const start = Math.max(0, index - contextLines);
  const end = Math.min(lines.length, index + contextLines + 1);
  return {
    before: lines.slice(start, index),
    line: lines[index] || "",
    after: lines.slice(index + 1, end),
  };
}

function buildSttContext(thread, context) {
  const before = context.before.join("\n");
  const after = context.after.join("\n");
  return [
    `Repo file: ${thread.file}`,
    `Line: ${thread.line} (${thread.side})`,
    "Context:",
    before ? before : "<no lines before>",
    `> ${context.line || "<empty line>"}`,
    after ? after : "<no lines after>",
  ].join("\n");
}

function toTable(threads) {
  const headers = ["file", "line", "side", "author", "body"];
  const rows = threads.map((thread) => [
    thread.file,
    String(thread.line),
    thread.side,
    thread.author,
    thread.body.replace(/\s+/g, " ").slice(0, 80),
  ]);
  const widths = headers.map((header, index) =>
    Math.max(
      header.length,
      ...rows.map((row) => (row[index] || "").length)
    )
  );
  const line = (row) =>
    row
      .map((cell, index) => cell.padEnd(widths[index]))
      .join(" | ")
      .trimEnd();
  const sep = widths.map((w) => "-".repeat(w)).join("-+-");
  return [line(headers), sep, ...rows.map(line)].join("\n");
}

async function main() {
  const args = parseArgs(process.argv);
  const repo = args.repo ? path.resolve(args.repo) : "";
  if (!repo) {
    console.error("Missing --repo");
    process.exit(1);
  }

  const repoPath = await ensureRepo(repo);
  const data = await readComments(repoPath);
  const base = typeof args.base === "string" ? args.base : null;
  const head = typeof args.head === "string" ? args.head : null;
  const file = typeof args.file === "string" ? args.file : null;

  const shouldAdd =
    args.add ||
    args.body ||
    args["body-from-stdin"] ||
    args.line ||
    args.side;

  if (shouldAdd) {
    const lineNumber = validateLine(args.line);
    const side = args.side;
    const author = typeof args.author === "string" ? args.author : "Me";
    let body = typeof args.body === "string" ? args.body : "";
    if (!body && args["body-from-stdin"]) {
      body = await readStdin();
    }
    if (!base || !head || !file || !side || !lineNumber || !body) {
      console.error(
        "Missing fields. Required: --base --head --file --side --line --body/--body-from-stdin"
      );
      process.exit(1);
    }
    validateRef(base, "base");
    validateRef(head, "head");
    validateFilePath(file);
    validateSide(side);
    const thread = {
      id: randomUUID(),
      base,
      head,
      file,
      side,
      line: lineNumber,
      author,
      body,
      createdAt: new Date().toISOString(),
    };
    data.threads.push(thread);
    await writeComments(repoPath, data);
  }

  let threads = data.threads;
  if (base) {
    threads = threads.filter((thread) => thread.base === base);
  }
  if (head) {
    threads = threads.filter((thread) => thread.head === head);
  }
  if (file) {
    threads = threads.filter((thread) => thread.file === file);
  }

  if (args.format === "table") {
    console.log(toTable(threads));
    return;
  }
  const contextLines = Number(args["context-lines"] || 0);
  const includeContext = Number.isFinite(contextLines) && contextLines > 0;
  const includeSttContext = Boolean(args["stt-context"]);

  if (includeContext || includeSttContext) {
    const cachedFiles = new Map();
    const readFileForThread = async (thread) => {
      const ref = thread.side === "deletions" ? thread.base : thread.head;
      const key = `${ref}:${thread.file}`;
      if (cachedFiles.has(key)) {
        return cachedFiles.get(key);
      }
      const text = await getFileAtRef(repoPath, ref, thread.file);
      cachedFiles.set(key, text);
      return text;
    };

    const enriched = [];
    for (const thread of threads) {
      const text = await readFileForThread(thread);
      const context = includeContext
        ? getContextSnippet(text, thread.line, contextLines)
        : undefined;
      const entry = { ...thread };
      if (context) {
        entry.context = context;
      }
      if (includeSttContext) {
        entry.sttContext = buildSttContext(thread, context || { before: [], line: "", after: [] });
      }
      enriched.push(entry);
    }
    console.log(JSON.stringify(enriched, null, 2));
    return;
  }

  console.log(JSON.stringify(threads, null, 2));
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
