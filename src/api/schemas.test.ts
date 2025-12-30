import { describe, expect, it } from "vitest";
import {
  addCommentResponseSchema,
  diffFilesResponseSchema,
} from "./schemas";

describe("api schemas", () => {
  it("accepts diff files with nullable oldPath", () => {
    const payload = {
      files: [
        { status: "R80", path: "next.ts", oldPath: null },
        { status: "A", path: "new.ts" },
      ],
    };
    const parsed = diffFilesResponseSchema.parse(payload);
    expect(parsed.files[0].oldPath).toBeUndefined();
  });

  it("accepts rename statuses with scores", () => {
    const payload = { files: [{ status: "R100", path: "new.ts", oldPath: "old.ts" }] };
    expect(() => diffFilesResponseSchema.parse(payload)).not.toThrow();
  });

  it("accepts add_comment response as thread or wrapped thread", () => {
    const thread = {
      id: "123",
      base: "main",
      head: "feature",
      file: "src/app.ts",
      side: "additions",
      line: 10,
      author: "Me",
      body: "Looks good",
      createdAt: new Date().toISOString(),
    };
    expect(() => addCommentResponseSchema.parse(thread)).not.toThrow();
    expect(() =>
      addCommentResponseSchema.parse({ thread })
    ).not.toThrow();
  });

  it("rejects diff files with invalid status", () => {
    const payload = { files: [{ status: "Q", path: "bad.ts" }] };
    expect(() => diffFilesResponseSchema.parse(payload)).toThrow();
  });

  it("rejects rename statuses without scores", () => {
    const payload = { files: [{ status: "R", path: "bad.ts" }] };
    expect(() => diffFilesResponseSchema.parse(payload)).toThrow();
  });

  it("rejects add_comment response with missing fields", () => {
    const thread = {
      id: "123",
      base: "main",
      head: "feature",
      file: "src/app.ts",
      side: "additions",
    };
    expect(() => addCommentResponseSchema.parse(thread)).toThrow();
  });
});
