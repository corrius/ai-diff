import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { CommentsPanel } from "./CommentsPanel";
import { COMMENT_SIDE, type CommentThread, type DraftLine } from "../types";

vi.mock("../utils/telemetry", () => ({
  reportError: vi.fn(),
}));

describe("CommentsPanel", () => {
  afterEach(() => {
    cleanup();
  });
  const createMockComment = (overrides: Partial<CommentThread> = {}): CommentThread => ({
    id: "comment-1",
    base: "main",
    head: "HEAD",
    file: "src/app.ts",
    side: COMMENT_SIDE.Additions,
    line: 42,
    author: "TestUser",
    body: "This is a test comment",
    createdAt: "2025-01-01T12:00:00Z",
    ...overrides,
  });

  const defaultProps = {
    commentsEnabled: true,
    hasRepo: true,
    loading: false,
    comments: [] as CommentThread[],
    draftLine: null as DraftLine,
  };

  describe("rendering states", () => {
    it("renders header with comments count", () => {
      const comments = [createMockComment({ id: "1" }), createMockComment({ id: "2" })];
      render(<CommentsPanel {...defaultProps} comments={comments} />);

      expect(screen.getByRole("heading", { name: "Comments" })).toBeInTheDocument();
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    it("shows disabled message when comments are disabled", () => {
      render(<CommentsPanel {...defaultProps} commentsEnabled={false} />);
      expect(screen.getByText(/Comments disabled/)).toBeInTheDocument();
      expect(screen.getByText("AI_DIFF_COMMENTS=1")).toBeInTheDocument();
    });

    it("shows repo required message when no repo", () => {
      render(<CommentsPanel {...defaultProps} hasRepo={false} />);
      expect(screen.getByText(/Comments require a repo/)).toBeInTheDocument();
    });

    it("shows loading state", () => {
      render(<CommentsPanel {...defaultProps} loading={true} />);
      expect(screen.getByText("Loading comments...")).toBeInTheDocument();
    });

    it("shows editing indicator when draft line is set", () => {
      const draftLine: DraftLine = { line: 15, side: COMMENT_SIDE.Additions };
      render(<CommentsPanel {...defaultProps} draftLine={draftLine} />);
      expect(screen.getByText(/Editing comment on line 15/)).toBeInTheDocument();
      expect(screen.getByText(/\(\+\)/)).toBeInTheDocument();
    });

    it("shows deletion side indicator for draft on deletions", () => {
      const draftLine: DraftLine = { line: 20, side: COMMENT_SIDE.Deletions };
      render(<CommentsPanel {...defaultProps} draftLine={draftLine} />);
      expect(screen.getByText(/Editing comment on line 20/)).toBeInTheDocument();
      expect(screen.getByText(/\(-\)/)).toBeInTheDocument();
    });

    it("shows empty state when no draft and no comments", () => {
      render(<CommentsPanel {...defaultProps} />);
      expect(screen.getByText(/Click a line to add a comment/)).toBeInTheDocument();
    });
  });

  describe("comment list", () => {
    it("renders comment cards", () => {
      const comments = [createMockComment()];
      render(<CommentsPanel {...defaultProps} comments={comments} />);
      expect(screen.getByText("This is a test comment")).toBeInTheDocument();
    });

    it("displays author for each comment", () => {
      const comments = [createMockComment({ author: "JohnDoe" })];
      render(<CommentsPanel {...defaultProps} comments={comments} />);
      expect(screen.getByText("JohnDoe")).toBeInTheDocument();
    });

    it("displays line number for each comment", () => {
      const comments = [createMockComment({ line: 99 })];
      render(<CommentsPanel {...defaultProps} comments={comments} />);
      expect(screen.getByText(/L99/)).toBeInTheDocument();
    });

    it("shows + for additions side", () => {
      const comments = [createMockComment({ side: COMMENT_SIDE.Additions })];
      render(<CommentsPanel {...defaultProps} comments={comments} />);
      const lineIndicator = screen.getByText(/L42/);
      expect(lineIndicator).toHaveTextContent("+");
    });

    it("shows - for deletions side", () => {
      const comments = [createMockComment({ side: COMMENT_SIDE.Deletions })];
      render(<CommentsPanel {...defaultProps} comments={comments} />);
      const lineIndicator = screen.getByText(/L42/);
      expect(lineIndicator).toHaveTextContent("-");
    });

    it("shows Saving for pending comments", () => {
      const comments = [createMockComment({ pending: true })];
      render(<CommentsPanel {...defaultProps} comments={comments} />);
      expect(screen.getByText("Saving...")).toBeInTheDocument();
    });

    it("renders multiple comments", () => {
      const comments = [
        createMockComment({ id: "1", body: "First comment" }),
        createMockComment({ id: "2", body: "Second comment" }),
        createMockComment({ id: "3", body: "Third comment" }),
      ];
      render(<CommentsPanel {...defaultProps} comments={comments} />);

      expect(screen.getByText("First comment")).toBeInTheDocument();
      expect(screen.getByText("Second comment")).toBeInTheDocument();
      expect(screen.getByText("Third comment")).toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it("renders as aside element", () => {
      const { container } = render(<CommentsPanel {...defaultProps} />);
      expect(container.querySelector("aside")).toBeInTheDocument();
    });

    it("has proper heading hierarchy", () => {
      render(<CommentsPanel {...defaultProps} />);
      expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
    });
  });

  describe("priority order", () => {
    it("shows disabled before no repo", () => {
      render(<CommentsPanel {...defaultProps} commentsEnabled={false} hasRepo={false} />);
      expect(screen.getByText(/Comments disabled/)).toBeInTheDocument();
      expect(screen.queryByText(/Comments require a repo/)).not.toBeInTheDocument();
    });

    it("shows no repo before loading", () => {
      render(<CommentsPanel {...defaultProps} hasRepo={false} loading={true} />);
      expect(screen.getByText(/Comments require a repo/)).toBeInTheDocument();
      expect(screen.queryByText(/Loading/)).not.toBeInTheDocument();
    });

    it("shows loading before draft", () => {
      const draftLine: DraftLine = { line: 10, side: COMMENT_SIDE.Additions };
      render(<CommentsPanel {...defaultProps} loading={true} draftLine={draftLine} />);
      expect(screen.getByText(/Loading/)).toBeInTheDocument();
      expect(screen.queryByText(/Editing/)).not.toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles empty comment body gracefully", () => {
      const comments = [createMockComment({ body: "" })];
      render(<CommentsPanel {...defaultProps} comments={comments} />);
      expect(screen.getByText("TestUser")).toBeInTheDocument();
    });

    it("handles zero comments count", () => {
      render(<CommentsPanel {...defaultProps} comments={[]} />);
      const pill = screen.getByRole("heading", { name: "Comments" }).parentElement?.querySelector(".pill");
      expect(pill).toHaveTextContent("0");
    });
  });
});
