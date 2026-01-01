import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { JumpOverlay } from "./JumpOverlay";

describe("JumpOverlay", () => {
  const defaultProps = {
    value: "",
    onChange: vi.fn(),
    onSubmit: vi.fn(),
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  describe("rendering", () => {
    it("renders overlay with dialog role", () => {
      render(<JumpOverlay {...defaultProps} />);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("renders title", () => {
      render(<JumpOverlay {...defaultProps} />);
      expect(screen.getByText("Go to line (:)")).toBeInTheDocument();
    });

    it("renders input with placeholder", () => {
      render(<JumpOverlay {...defaultProps} />);
      expect(screen.getByPlaceholderText("42, +42 or -42")).toBeInTheDocument();
    });

    it("renders hint text", () => {
      render(<JumpOverlay {...defaultProps} />);
      expect(screen.getByText("Use + or - for diff side.")).toBeInTheDocument();
    });

    it("displays current value", () => {
      render(<JumpOverlay {...defaultProps} value="123" />);
      expect(screen.getByDisplayValue("123")).toBeInTheDocument();
    });
  });

  describe("input interactions", () => {
    it("calls onChange when typing", () => {
      const onChange = vi.fn();
      render(<JumpOverlay {...defaultProps} onChange={onChange} />);

      const input = screen.getByRole("textbox");
      fireEvent.change(input, { target: { value: "42" } });

      expect(onChange).toHaveBeenCalledWith("42");
    });

    it("calls onSubmit when pressing Enter", () => {
      const onSubmit = vi.fn();
      render(<JumpOverlay {...defaultProps} value="100" onSubmit={onSubmit} />);

      const input = screen.getByRole("textbox");
      fireEvent.keyDown(input, { key: "Enter" });

      expect(onSubmit).toHaveBeenCalledWith("100");
    });

    it("calls onClose when pressing Escape", () => {
      const onClose = vi.fn();
      render(<JumpOverlay {...defaultProps} onClose={onClose} />);

      const input = screen.getByRole("textbox");
      fireEvent.keyDown(input, { key: "Escape" });

      expect(onClose).toHaveBeenCalled();
    });

    it("does not call onSubmit on Escape", () => {
      const onSubmit = vi.fn();
      const onClose = vi.fn();
      render(<JumpOverlay {...defaultProps} onSubmit={onSubmit} onClose={onClose} />);

      const input = screen.getByRole("textbox");
      fireEvent.keyDown(input, { key: "Escape" });

      expect(onClose).toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("ignores other key presses", () => {
      const onSubmit = vi.fn();
      const onClose = vi.fn();
      render(<JumpOverlay {...defaultProps} onSubmit={onSubmit} onClose={onClose} />);

      const input = screen.getByRole("textbox");
      fireEvent.keyDown(input, { key: "a" });
      fireEvent.keyDown(input, { key: "Tab" });

      expect(onSubmit).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe("focus behavior", () => {
    it("focuses input on mount", () => {
      render(<JumpOverlay {...defaultProps} />);
      expect(screen.getByRole("textbox")).toHaveFocus();
    });
  });

  describe("accessibility", () => {
    it("has aria-modal attribute", () => {
      render(<JumpOverlay {...defaultProps} />);
      expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    });

    it("has aria-labelledby pointing to title", () => {
      render(<JumpOverlay {...defaultProps} />);
      const card = screen.getByRole("dialog").querySelector(".jump-card");
      expect(card).toHaveAttribute("aria-labelledby", "jump-title");
    });

    it("has aria-describedby pointing to hint", () => {
      render(<JumpOverlay {...defaultProps} />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("aria-describedby", "jump-hint");
    });
  });

  describe("value formats", () => {
    it("accepts positive line numbers", () => {
      const onSubmit = vi.fn();
      render(<JumpOverlay {...defaultProps} value="+42" onSubmit={onSubmit} />);

      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });

      expect(onSubmit).toHaveBeenCalledWith("+42");
    });

    it("accepts negative line numbers", () => {
      const onSubmit = vi.fn();
      render(<JumpOverlay {...defaultProps} value="-15" onSubmit={onSubmit} />);

      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });

      expect(onSubmit).toHaveBeenCalledWith("-15");
    });

    it("accepts plain line numbers", () => {
      const onSubmit = vi.fn();
      render(<JumpOverlay {...defaultProps} value="100" onSubmit={onSubmit} />);

      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });

      expect(onSubmit).toHaveBeenCalledWith("100");
    });
  });
});
