type TelemetryContext = Record<string, unknown> | undefined;
type TelemetryHandler = {
  logEvent?: (name: string, context?: TelemetryContext) => void;
  reportError?: (error: unknown, context: string, data?: TelemetryContext) => void;
};

const isDev = import.meta.env.DEV;

const getHandler = (): TelemetryHandler | undefined => {
  if (typeof globalThis === "undefined") {
    return undefined;
  }
  return (globalThis as { __AI_DIFF_TELEMETRY__?: TelemetryHandler })
    .__AI_DIFF_TELEMETRY__;
};

export function logEvent(name: string, context?: TelemetryContext) {
  const handler = getHandler();
  handler?.logEvent?.(name, context);
  if (!isDev || typeof console === "undefined") {
    return;
  }
  console.info(`[telemetry] ${name}`, context || {});
}

export function reportError(
  error: unknown,
  context: string,
  data?: TelemetryContext
) {
  const handler = getHandler();
  handler?.reportError?.(error, context, data);
  if (!isDev || typeof console === "undefined") {
    return;
  }
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[telemetry] ${context}: ${message}`, data || {});
}
