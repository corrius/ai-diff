import { useEffect, useRef } from "react";

type JumpOverlayProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onClose: () => void;
};

export function JumpOverlay({
  value,
  onChange,
  onSubmit,
  onClose,
}: JumpOverlayProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <div className="jump-overlay" role="dialog" aria-modal="true">
      <div className="jump-card" aria-labelledby="jump-title">
        <span id="jump-title">Go to line (:)</span>
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="42, +42 or -42"
          aria-describedby="jump-hint"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              onClose();
              return;
            }
            if (event.key === "Enter") {
              onSubmit(value);
            }
          }}
        />
        <span className="jump-hint" id="jump-hint">
          Use + or - for diff side.
        </span>
      </div>
    </div>
  );
}
