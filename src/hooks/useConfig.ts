import { useEffect, useState } from "react";
import type { z } from "zod";
import { commentsEnabledSchema } from "../api/schemas";

type GetConfig = () => Promise<z.infer<typeof commentsEnabledSchema>>;

export function useConfig(getConfig: GetConfig) {
  const [commentsEnabled, setCommentsEnabled] = useState(false);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const data = await getConfig();
        setCommentsEnabled(Boolean(data.commentsEnabled));
      } catch {
        setCommentsEnabled(false);
      }
    };
    loadConfig();
  }, [getConfig]);

  return { commentsEnabled };
}
