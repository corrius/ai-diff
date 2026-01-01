import { COMMENT_SIDE } from "../types";
import type { CommentThread, DraftLine } from "../types";
import { reportError } from "../utils/telemetry";

const formatCommentDate = (value: string) => {
  const date = new Date(value);
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZoneName: "short",
    }).format(date);
  } catch (error) {
    reportError(error, "comments.formatDate", { value });
    return date.toLocaleString();
  }
};

type CommentsPanelProps = {
  commentsEnabled: boolean;
  hasRepo: boolean;
  loading: boolean;
  comments: CommentThread[];
  draftLine: DraftLine;
};

export function CommentsPanel({
  commentsEnabled,
  hasRepo,
  loading,
  comments,
  draftLine,
}: CommentsPanelProps) {
  return (
    <aside className="panel comment-panel">
      <div className="panel-header">
        <h2>Comments</h2>
        <span className="pill">{comments.length}</span>
      </div>
      {!commentsEnabled ? (
        <div className="empty-state">
          Comments disabled. Start the app with <code>AI_DIFF_COMMENTS=1</code>.
        </div>
      ) : !hasRepo ? (
        <div className="empty-state">
          Comments require a repo to store in .ai-diff.
        </div>
      ) : loading ? (
        <div className="empty-state">Loading comments...</div>
      ) : draftLine ? (
        <div className="empty-state muted">
          Editing comment on line {draftLine.line} (
          {draftLine.side === COMMENT_SIDE.Additions ? "+" : "-"}).
        </div>
      ) : (
        <div className="empty-state">Click a line to add a comment.</div>
      )}
      <div className="comment-list">
        {comments.map((thread) => (
          <div key={thread.id} className="comment-card">
            <div className="comment-header">
              <span className="comment-author">{thread.author}</span>
              <span className="comment-line">
                L{thread.line}{" "}
                {thread.side === COMMENT_SIDE.Additions ? "+" : "-"}
              </span>
            </div>
            <p>{thread.body}</p>
            <span className="comment-date">
              {thread.pending ? "Saving..." : formatCommentDate(thread.createdAt)}
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}
