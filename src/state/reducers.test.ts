import { describe, expect, it } from "vitest";
import {
  commentReducer,
  diffReducer,
  initialCommentState,
  initialDiffState,
} from "./reducers";

describe("diffReducer", () => {
  it("sets files and selected file", () => {
    const files = [{ status: "M", path: "src/app.ts" }];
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
        side: "additions",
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
});
