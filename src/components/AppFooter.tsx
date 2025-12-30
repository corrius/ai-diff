type AppFooterProps = {
  baseRef: string;
  headRef: string;
  repo: string;
  error: string | null;
};

export function AppFooter({ baseRef, headRef, repo, error }: AppFooterProps) {
  return (
    <footer className="footer">
      <div className="footer-row">
        <span>Base: {baseRef || "-"}</span>
        <span>Head: {headRef || "-"}</span>
        <span>{repo || "No repo detected"}</span>
      </div>
      <div className="footer-row footer-hints" aria-label="Keyboard shortcuts">
        <span>Shortcuts:</span>
        <span>
          <kbd>/</kbd> search
        </span>
        <span>
          <kbd>n</kbd>/<kbd>N</kbd> next/prev
        </span>
        <span>
          <kbd>j</kbd>/<kbd>k</kbd> files
        </span>
        <span>
          <kbd>g</kbd><kbd>g</kbd>/<kbd>G</kbd> top/bottom
        </span>
        <span>
          <kbd>:</kbd> jump
        </span>
        <span>
          <kbd>Meta</kbd>/<kbd>Ctrl</kbd>+<kbd>W</kbd> close
        </span>
      </div>
      {error ? (
        <div className="error-banner" role="alert">
          {error}
        </div>
      ) : null}
    </footer>
  );
}
