import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { validateRepoPath } from "./validators.js";

const execFileAsync = promisify(execFile);

export async function runGit(repo, args) {
  const { stdout } = await execFileAsync("git", ["-C", repo, ...args], {
    maxBuffer: 20 * 1024 * 1024,
  });
  return stdout.trimEnd();
}

export async function ensureRepo(repo) {
  validateRepoPath(repo);
  const resolved = path.resolve(repo);
  await fs.access(resolved);
  const stats = await fs.stat(resolved);
  if (!stats.isDirectory()) {
    throw new Error("Repo path is not a directory");
  }
  const inside = await runGit(resolved, ["rev-parse", "--is-inside-work-tree"]);
  if (inside.trim() !== "true") {
    throw new Error("Not a git repository");
  }
  return resolved;
}

export async function readComments(repo) {
  const filePath = path.join(repo, ".ai-diff", "comments.json");
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === "ENOENT") {
      return { version: 1, threads: [] };
    }
    throw error;
  }
}

export async function writeComments(repo, data) {
  const dirPath = path.join(repo, ".ai-diff");
  const filePath = path.join(dirPath, "comments.json");
  await fs.mkdir(dirPath, { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

export function parseNameStatus(output) {
  if (!output.trim()) {
    return [];
  }
  return output
    .trim()
    .split("\n")
    .map((line) => {
      const parts = line.split("\t");
      const status = parts[0];
      if (status.startsWith("R")) {
        return { status, oldPath: parts[1], path: parts[2] };
      }
      return { status, path: parts[1] };
    });
}
