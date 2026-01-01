export const isTauriRuntime = () => {
  if (typeof window === "undefined") {
    return false;
  }
  const value = (window as Window & { __TAURI_INTERNALS__?: unknown })
    .__TAURI_INTERNALS__;
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { invoke?: unknown }).invoke === "function"
  );
};
