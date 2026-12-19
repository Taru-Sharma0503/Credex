"use client";

import type { SavedReportRef, Workload } from "@meterline/shared";
import { useCallback, useRef, useState } from "react";
import { apiPost, type ApiResult } from "@/lib/api";
import { site } from "@/lib/site";

export interface ReportLink {
  publicId: string | null;
  url: string | null;
  /** Saves the report once (later calls reuse the same id) and resolves to its public id. */
  ensureSaved: () => Promise<ApiResult<string>>;
}

/**
 * One saved report per calculation, shared by "Get a shareable link" and the
 * email form, so using both never creates two reports. The owner component is
 * remounted for each new calculation, which resets this state.
 */
export function useReportLink(workload: Workload): ReportLink {
  const [publicId, setPublicId] = useState<string | null>(null);
  // Both buttons clicked quickly → one request, not two.
  const inflight = useRef<Promise<ApiResult<string>> | null>(null);

  const ensureSaved = useCallback((): Promise<ApiResult<string>> => {
    if (publicId) return Promise.resolve({ ok: true, data: publicId });
    inflight.current ??= apiPost<SavedReportRef>("/api/reports", workload).then((res): ApiResult<string> => {
      if (res.ok) {
        setPublicId(res.data.publicId);
        return { ok: true, data: res.data.publicId };
      }
      inflight.current = null; // allow a retry
      // The shared network message talks about the AI form; say something that fits here.
      return res.error.code === "NETWORK"
        ? { ok: false, error: { code: "NETWORK", message: "We couldn't reach our server. Please try again." } }
        : res;
    });
    return inflight.current;
  }, [publicId, workload]);

  return { publicId, url: publicId ? `${site.url}/r/${publicId}` : null, ensureSaved };
}
