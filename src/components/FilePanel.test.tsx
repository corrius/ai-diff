import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { FilePanel } from "./FilePanel";
import type { DiffFile } from "../types";

const createFile = (overrides: Partial<DiffFile> = {}): DiffFile => ({
  status: "M",
  path: "src/app.ts",
  ...overrides,
});

describe("FilePanel", () => {
  const defaultProps = {
    filesCount: 0,
    fileFilter: "",
    onFilterChange: vi.fn(),
    loading: false,
    fileOptions: [] as DiffFile[],
    selectedFile: null,
    onSelectFile: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  describe("rendering states", () => {
    it("renders header with files count", () => {
      render(<FilePanel {...defaultProps} filesCount={5} />);
      expect(screen.getByRole("heading", { name: "Files" })).toBeInTheDocument();
      expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("renders filter input", () => {
      render(<FilePanel {...defaultProps} />);
      expect(screen.getByPlaceholderText("Filter by path...")).toBeInTheDocument();
    });

    it("shows loading state", () => {
      render(<FilePanel {...defaultProps} loading={true} />);
      expect(screen.getByText("Loading diff...")).toBeInTheDocument();
    });

    it("shows empty state when no files match filter", () => {
      render(<FilePanel {...defaultProps} fileOptions={[]} />);
      expect(screen.getByText("No changes for that range.")).toBeInTheDocument();
    });
  });

  describe("filter input", () => {
    it("displays current filter value", () => {
      render(<FilePanel {...defaultProps} fileFilter="src/" />);
      expect(screen.getByDisplayValue("src/")).toBeInTheDocument();
    });

    it("calls onFilterChange when typing", () => {
      const onFilterChange = vi.fn();
      render(<FilePanel {...defaultProps} onFilterChange={onFilterChange} />);

      const input = screen.getByPlaceholderText("Filter by path...");
      fireEvent.change(input, { target: { value: "test" } });

      expect(onFilterChange).toHaveBeenCalledWith("test");
    });
  });

  describe("file list", () => {
    it("renders file items", () => {
      const fileOptions = [
        createFile({ path: "src/app.ts", status: "M" }),
        createFile({ path: "src/utils.ts", status: "A" }),
      ];
      render(<FilePanel {...defaultProps} fileOptions={fileOptions} />);

      expect(screen.getByText("src/app.ts")).toBeInTheDocument();
      expect(screen.getByText("src/utils.ts")).toBeInTheDocument();
    });

    it("displays status badge for each file", () => {
      const fileOptions = [
        createFile({ status: "M" }),
        createFile({ path: "new.ts", status: "A" }),
        createFile({ path: "old.ts", status: "D" }),
      ];
      render(<FilePanel {...defaultProps} fileOptions={fileOptions} />);

      expect(screen.getByText("M")).toBeInTheDocument();
      expect(screen.getByText("A")).toBeInTheDocument();
      expect(screen.getByText("D")).toBeInTheDocument();
    });

    it("shows rename path format", () => {
      const fileOptions = [
        createFile({ path: "new-name.ts", oldPath: "old-name.ts", status: "R100" }),
      ];
      render(<FilePanel {...defaultProps} fileOptions={fileOptions} />);

      expect(screen.getByText("old-name.ts -> new-name.ts")).toBeInTheDocument();
    });

    it("highlights selected file", () => {
      const file = createFile({ path: "selected.ts" });
      render(
        <FilePanel
          {...defaultProps}
          fileOptions={[file]}
          selectedFile={file}
        />
      );

      const button = screen.getByRole("button", { name: /selected\.ts/i });
      expect(button).toHaveClass("active");
    });

    it("does not highlight non-selected files", () => {
      const file1 = createFile({ path: "file1.ts" });
      const file2 = createFile({ path: "file2.ts" });
      render(
        <FilePanel
          {...defaultProps}
          fileOptions={[file1, file2]}
          selectedFile={file1}
        />
      );

      const button = screen.getByRole("button", { name: /file2\.ts/i });
      expect(button).not.toHaveClass("active");
    });

    it("calls onSelectFile when clicking a file", () => {
      const onSelectFile = vi.fn();
      const file = createFile({ path: "clickable.ts" });
      render(
        <FilePanel
          {...defaultProps}
          fileOptions={[file]}
          onSelectFile={onSelectFile}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: /clickable\.ts/i }));

      expect(onSelectFile).toHaveBeenCalledWith(file);
    });
  });

  describe("file status styles", () => {
    it("applies correct status class for modified files", () => {
      render(<FilePanel {...defaultProps} fileOptions={[createFile({ status: "M" })]} />);
      expect(screen.getByText("M")).toHaveClass("status-M");
    });

    it("applies correct status class for added files", () => {
      render(<FilePanel {...defaultProps} fileOptions={[createFile({ status: "A" })]} />);
      expect(screen.getByText("A")).toHaveClass("status-A");
    });

    it("applies correct status class for deleted files", () => {
      render(<FilePanel {...defaultProps} fileOptions={[createFile({ status: "D" })]} />);
      expect(screen.getByText("D")).toHaveClass("status-D");
    });

    it("handles rename status correctly", () => {
      render(<FilePanel {...defaultProps} fileOptions={[createFile({ status: "R100" })]} />);
      expect(screen.getByText("R100")).toHaveClass("status-R");
    });
  });

  describe("accessibility", () => {
    it("renders as aside element", () => {
      const { container } = render(<FilePanel {...defaultProps} />);
      expect(container.querySelector("aside")).toBeInTheDocument();
    });

    it("uses list structure for files", () => {
      render(<FilePanel {...defaultProps} fileOptions={[createFile()]} />);
      expect(screen.getByRole("list")).toBeInTheDocument();
      expect(screen.getAllByRole("listitem")).toHaveLength(1);
    });

    it("uses buttons for file selection", () => {
      render(<FilePanel {...defaultProps} fileOptions={[createFile()]} />);
      expect(screen.getByRole("button")).toBeInTheDocument();
    });
  });
});
