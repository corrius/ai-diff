type CounterRef = { current: number; seed?: string; warned?: boolean };

const getFallbackSeed = (counterRef: CounterRef) => {
  if (counterRef.seed) {
    return counterRef.seed;
  }
  const timestamp = Date.now().toString(16);
  const perf =
    typeof performance !== "undefined"
      ? Math.floor(performance.now() * 1000).toString(16)
      : "0";
  // Math.random is only used to reduce collisions when crypto is unavailable.
  const random = Math.random().toString(16).slice(2);
  counterRef.seed = `${timestamp}-${perf}-${random}`;
  return counterRef.seed;
};

export function createOptimisticIdState(): CounterRef {
  const state: CounterRef = { current: 0 };
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (!cryptoObj?.randomUUID && !cryptoObj?.getRandomValues) {
    getFallbackSeed(state);
  }
  return state;
}

export function createOptimisticId(counterRef: CounterRef) {
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj?.randomUUID) {
    return cryptoObj.randomUUID();
  }
  counterRef.current += 1;
  let entropy: string;
  if (cryptoObj?.getRandomValues) {
    const bytes = new Uint8Array(8);
    cryptoObj.getRandomValues(bytes);
    entropy = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 16);
  } else {
    entropy = `${getFallbackSeed(counterRef)}-${counterRef.current.toString(16)}`;
    if (import.meta.env.DEV && !counterRef.warned) {
      counterRef.warned = true;
      console.warn(
        "[ai-diff] crypto.getRandomValues unavailable; using Math.random fallback."
      );
    }
  }
  return `optimistic-${counterRef.current}-${entropy}`;
}
