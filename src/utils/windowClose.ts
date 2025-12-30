type ClosePollOptions = {
  maxAttempts?: number;
  intervalMs?: number;
  onClosed: () => void;
  onBlocked: () => void;
};

export function startClosePoll({
  maxAttempts = 2,
  intervalMs = 300,
  onClosed,
  onBlocked,
}: ClosePollOptions) {
  let attempts = 0;
  let active = true;
  const timerId = window.setInterval(() => {
    if (!active) {
      return;
    }
    if (window.closed || document.visibilityState === "hidden") {
      active = false;
      window.clearInterval(timerId);
      onClosed();
      return;
    }
    attempts += 1;
    if (attempts >= maxAttempts) {
      active = false;
      window.clearInterval(timerId);
      onBlocked();
    }
  }, intervalMs);
  return () => {
    if (!active) {
      return;
    }
    active = false;
    window.clearInterval(timerId);
  };
}
