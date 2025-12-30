import { describe, expect, it } from "vitest";
import {
  commentReducer,
  diffReducer,
  initialCommentState,
  initialDiffState,
} from "./reducers";
import { COMMENT_SIDE } from "../types";
import type { DiffFile } from "../types";

describe("diffReducer", () => {
  it("sets files and selected file", () => {
    const files: DiffFile[] = [{ status: "M", path: "src/app.ts" }];
    const state = diffReducer(initialDiffState, { type: "setFiles", files });
    expect(state.files).toEqual(files);
  });

  it("resets state", () => {
    const state = diffReducer(
      { ...initialDiffState, fileFilter: "test" },
      { type: "reset" }
    );
    expect(state).toEqual(initialDiffState);
  });
});

describe("commentReducer", () => {
  it("sets comments", () => {
    const comments = [
      {
        id: "1",
        base: "main",
        head: "HEAD",
        file: "src/app.ts",
        side: COMMENT_SIDE.Additions,
        line: 10,
        author: "Me",
        body: "Check this",
        createdAt: "now",
      },
    ];
    const state = commentReducer(initialCommentState, {
      type: "setComments",
      comments,
    });
    expect(state.comments).toEqual(comments);
  });

  it("adds a comment", () => {
    const comment = {
      id: "2",
      base: "main",
      head: "HEAD",
      file: "src/app.ts",
      side: COMMENT_SIDE.Additions,
      line: 12,
      author: "Me",
      body: "Another note",
      createdAt: "now",
    };
    const state = commentReducer(initialCommentState, {
      type: "addComment",
      comment,
    });
    expect(state.comments).toEqual([comment]);
  });

  it("removes a comment", () => {
    const comment = {
      id: "3",
      base: "main",
      head: "HEAD",
      file: "src/app.ts",
      side: COMMENT_SIDE.Additions,
      line: 12,
      author: "Me",
      body: "Remove me",
      createdAt: "now",
    };
    const stateWith = commentReducer(initialCommentState, {
      type: "addComment",
      comment,
    });
    const state = commentReducer(stateWith, {
      type: "removeComment",
      id: "3",
    });
    expect(state.comments).toEqual([]);
  });

  it("replaces a comment by id", () => {
    const temp = {
      id: "temp",
      base: "main",
      head: "HEAD",
      file: "src/app.ts",
      side: COMMENT_SIDE.Additions,
      line: 12,
      author: "Me",
      body: "Temp",
      createdAt: "now",
    };
    const saved = { ...temp, id: "saved", body: "Saved" };
    const stateWith = commentReducer(initialCommentState, {
      type: "addComment",
      comment: temp,
    });
    const state = commentReducer(stateWith, {
      type: "replaceComment",
      tempId: "temp",
      comment: saved,
    });
    expect(state.comments).toEqual([saved]);
  });

  it("toggles loading state", () => {
    const state = commentReducer(initialCommentState, {
      type: "setLoadingComments",
      value: true,
    });
    expect(state.loadingComments).toBe(true);
  });
});
