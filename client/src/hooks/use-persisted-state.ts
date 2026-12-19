"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { z } from "zod";

const noopSubscribe = () => () => {};

/**
 * True only in the browser, after hydration. On the server and during the
 * hydration render it is false, so markup always matches the server HTML.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

function readStored<T>(key: string, schema: z.ZodType<T>, initial: () => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return initial();
    const parsed = schema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
    window.localStorage.removeItem(key); // stale or hand-edited data: drop it
  } catch {
    // Storage unavailable (private mode) or invalid JSON: fall back to the default.
  }
  return initial();
}

/**
 * useState that survives reloads via localStorage. Call it only from a
 * component that renders on the client (see `useIsClient`), because the
 * lazy initialiser reads `window.localStorage` on the first render.
 * Stored data is validated with `schema` so a corrupt entry can't crash the form.
 */
export function usePersistedState<T>(key: string, schema: z.ZodType<T>, initial: () => T) {
  const [value, setValue] = useState<T>(() => readStored(key, schema, initial));

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore write failures; the form still works for this session.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
