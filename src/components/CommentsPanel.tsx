import { CommentSide } from "../types";
import type { CommentThread, DraftLine } from "../types";

type CommentsPanelProps = {
  commentsEnabled: boolean;
  hasRepo: boolean;
  comments: CommentThread[];
  draftLine: DraftLine;
  draftBody: string;
  onDraftBodyChange: (value: string) => void;
  onCancelDraft: () => void;
  onSaveDraft: () => void;
  selectedFileLabel: string;
};

export function CommentsPanel({
  commentsEnabled,
  hasRepo,
  comments,
  draftLine,
  draftBody,
  onDraftBodyChange,
  onCancelDraft,
  onSaveDraft,
  selectedFileLabel,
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
      ) : draftLine ? (
        <div className="comment-editor">
          <div className="comment-meta">
            <span>
              {selectedFileLabel} - L{draftLine.line} -{" "}
              {draftLine.side === CommentSide.Additions ? "+" : "-"}
            </span>
          </div>
          <textarea
            value={draftBody}
            onChange={(event) => onDraftBodyChange(event.target.value)}
            placeholder="Add your comment..."
            rows={5}
          />
          <div className="comment-actions">
            <button className="button" onClick={onCancelDraft}>
              Cancel
            </button>
            <button className="button primary" onClick={onSaveDraft}>
              Save
            </button>
          </div>
        </div>
      ) : (
        <div className="empty-state">Select a line number to comment.</div>
      )}
      <div className="comment-list">
        {comments.map((thread) => (
          <div key={thread.id} className="comment-card">
            <div className="comment-header">
              <span className="comment-author">{thread.author}</span>
              <span className="comment-line">
                L{thread.line}{" "}
                {thread.side === CommentSide.Additions ? "+" : "-"}
              </span>
            </div>
            <p>{thread.body}</p>
            <span className="comment-date">
              {new Date(thread.createdAt).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}
