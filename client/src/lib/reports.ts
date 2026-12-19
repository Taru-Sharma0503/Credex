import { PublicIdSchema, type PublicReport } from "@meterline/shared";
import { cacheLife } from "next/cache";
import { API_URL, type ApiResult } from "./api";

/**
 * Server-side read of a saved report, for the public page and its OG image.
 *
 * A saved report never changes, so the result is cached for as long as Next
 * allows (`cacheLife("max")`): repeat visits and link-preview crawlers don't
 * hit the API. Only a real 404 is returned as `null` (and cached); network or
 * server errors throw, and thrown errors are never cached, so a brief API
 * outage can't turn a valid link into a permanent "not found".
 */
export async function getPublicReport(publicId: string): Promise<PublicReport | null> {
  "use cache";
  cacheLife("max");

  if (!PublicIdSchema.safeParse(publicId).success) return null;
  const res = await fetch(`${API_URL}/api/reports/${publicId}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Report API answered ${res.status}`);
  const body = (await res.json()) as ApiResult<PublicReport>;
  if (!body.ok) throw new Error(`Report API error: ${body.error.code}`);
  return body.data;
}

export const reportPath = (publicId: string) => `/r/${publicId}`;
