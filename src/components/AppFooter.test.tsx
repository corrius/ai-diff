import { describe, expect, it, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { AppFooter } from "./AppFooter";

describe("AppFooter", () => {
  const defaultProps = {
    baseRef: "main",
    headRef: "HEAD",
    repo: "/path/to/repo",
    error: null,
  };

  afterEach(() => {
    cleanup();
  });

  describe("refs display", () => {
    it("displays base ref", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText(/Base:.*main/)).toBeInTheDocument();
    });

    it("displays head ref", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText(/Head:.*HEAD/)).toBeInTheDocument();
    });

    it("displays repo path", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText("/path/to/repo")).toBeInTheDocument();
    });

    it("shows dash when base ref is empty", () => {
      render(<AppFooter {...defaultProps} baseRef="" />);
      expect(screen.getByText(/Base:.*-/)).toBeInTheDocument();
    });

    it("shows dash when head ref is empty", () => {
      render(<AppFooter {...defaultProps} headRef="" />);
      expect(screen.getByText(/Head:.*-/)).toBeInTheDocument();
    });

    it("shows fallback when repo is empty", () => {
      render(<AppFooter {...defaultProps} repo="" />);
      expect(screen.getByText("No repo detected")).toBeInTheDocument();
    });
  });

  describe("keyboard shortcuts", () => {
    it("displays shortcuts label", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText("Shortcuts:")).toBeInTheDocument();
    });

    it("displays search shortcut with key", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText("/")).toBeInTheDocument();
    });

    it("displays navigation keys", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText("n")).toBeInTheDocument();
      expect(screen.getByText("N")).toBeInTheDocument();
    });

    it("displays file navigation keys", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText("j")).toBeInTheDocument();
      expect(screen.getByText("k")).toBeInTheDocument();
    });

    it("displays scroll keys", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText("G")).toBeInTheDocument();
    });

    it("displays jump key", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText(":")).toBeInTheDocument();
    });

    it("displays close key info", () => {
      render(<AppFooter {...defaultProps} />);
      expect(screen.getByText("W")).toBeInTheDocument();
    });
  });

  describe("error banner", () => {
    it("does not show error banner when no error", () => {
      render(<AppFooter {...defaultProps} error={null} />);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("shows error banner when error is present", () => {
      render(<AppFooter {...defaultProps} error="Something went wrong" />);
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    });

    it("error banner has proper styling class", () => {
      render(<AppFooter {...defaultProps} error="Error message" />);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("error-banner");
    });
  });

  describe("accessibility", () => {
    it("renders as footer element", () => {
      const { container } = render(<AppFooter {...defaultProps} />);
      expect(container.querySelector("footer")).toBeInTheDocument();
    });

    it("has aria-label for shortcuts section", () => {
      render(<AppFooter {...defaultProps} />);
      expect(
        screen.getByLabelText("Keyboard shortcuts")
      ).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles very long repo paths", () => {
      const longPath = "/very/long/path/to/some/deeply/nested/repository";
      render(<AppFooter {...defaultProps} repo={longPath} />);
      expect(screen.getByText(longPath)).toBeInTheDocument();
    });

    it("handles special characters in error message", () => {
      render(<AppFooter {...defaultProps} error="Error: <script>alert('xss')</script>" />);
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });
});
