import type { DiffFile } from "../types";

type FilePanelProps = {
  filesCount: number;
  fileFilter: string;
  onFilterChange: (value: string) => void;
  loading: boolean;
  fileOptions: DiffFile[];
  selectedFile: DiffFile | null;
  onSelectFile: (file: DiffFile) => void;
};

export function FilePanel({
  filesCount,
  fileFilter,
  onFilterChange,
  loading,
  fileOptions,
  selectedFile,
  onSelectFile,
}: FilePanelProps) {
  return (
    <aside className="panel file-panel">
      <div className="panel-header">
        <h2>Files</h2>
        <span className="pill">{filesCount}</span>
      </div>
      <input
        className="filter-input"
        value={fileFilter}
        onChange={(event) => onFilterChange(event.target.value)}
        placeholder="Filter by path..."
      />
      {loading ? (
        <div className="empty-state">Loading diff...</div>
      ) : fileOptions.length === 0 ? (
        <div className="empty-state">No changes for that range.</div>
      ) : (
        <ul className="file-list">
          {fileOptions.map((file) => {
            const label = file.oldPath
              ? `${file.oldPath} -> ${file.path}`
              : file.path;
            return (
              <li key={`${file.status}-${file.path}`}>
                <button
                  className={`file-item ${
                    selectedFile?.path === file.path ? "active" : ""
                  }`}
                  onClick={() => onSelectFile(file)}
                >
                  <span className={`status status-${file.status[0]}`}>
                    {file.status}
                  </span>
                  <span className="file-label">{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
