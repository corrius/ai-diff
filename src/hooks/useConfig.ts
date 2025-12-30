import { useEffect, useState } from "react";
import type { z } from "zod";
import { commentsEnabledSchema } from "../api/schemas";
import type { RequestOptions } from "../api/client";
import { reportError } from "../utils/telemetry";

type GetConfig = (
  options?: RequestOptions
) => Promise<z.infer<typeof commentsEnabledSchema>>;

export function useConfig(getConfig: GetConfig) {
  const [commentsEnabled, setCommentsEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const loadConfig = async () => {
      try {
        const data = await getConfig({ signal: controller.signal });
        if (active) {
          setCommentsEnabled(Boolean(data.commentsEnabled));
        }
      } catch (error) {
        if (error instanceof Error && error.message === "Request aborted") {
          return;
        }
        reportError(error, "config.load");
        if (active) {
          setCommentsEnabled(false);
        }
      }
    };
    loadConfig();
    return () => {
      active = false;
      controller.abort();
    };
  }, [getConfig]);

  return { commentsEnabled };
}
