type CounterRef = { current: number };

const FALLBACK_SEED = (() => {
  const timestamp = Date.now().toString(16);
  const perf =
    typeof performance !== "undefined"
      ? Math.floor(performance.now() * 1000).toString(16)
      : "0";
  // Math.random is only used to reduce collisions when crypto is unavailable.
  const random = Math.random().toString(16).slice(2);
  return `${timestamp}-${perf}-${random}`;
})();

export function createOptimisticId(counterRef: CounterRef) {
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj?.randomUUID) {
    return cryptoObj.randomUUID();
  }
  counterRef.current += 1;
  let entropy = `${FALLBACK_SEED}-${counterRef.current.toString(16)}`;
  if (cryptoObj?.getRandomValues) {
    const bytes = new Uint8Array(8);
    cryptoObj.getRandomValues(bytes);
    entropy = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 16);
  }
  return `optimistic-${Date.now()}-${counterRef.current}-${entropy}`;
}
