"use client";

import type { SavedReportRef, Workload } from "@meterline/shared";
import { Check, Copy, ExternalLink, Link2, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiPost } from "@/lib/api";
import { site } from "@/lib/site";

type State =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; url: string; copied: boolean }
  | { kind: "error"; message: string };

/**
 * "Get a shareable link". Sends only the workload; the server re-computes the
 * report itself and returns its public id. The parent remounts this component
 * (via `key`) after every new calculation, so a link always matches what is
 * on screen.
 */
export function ShareReport({ workload, disabled }: { workload: Workload; disabled: boolean }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);

  const save = async () => {
    setState({ kind: "saving" });
    const res = await apiPost<SavedReportRef>("/api/reports", workload);
    setState(
      res.ok
        ? { kind: "saved", url: `${site.url}/r/${res.data.publicId}`, copied: false }
        : {
            kind: "error",
            // The shared network message talks about the AI form; say something that fits here.
            message: res.error.code === "NETWORK" ? "We couldn't reach our server. Please try again." : res.error.message,
          },
    );
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setState({ kind: "saved", url, copied: true });
    } catch {
      // Clipboard can be blocked (permissions, non-secure origin): select the text so Ctrl+C works.
      inputRef.current?.select();
    }
  };

  if (state.kind === "saved") {
    return (
      <div className="flex w-full flex-col gap-2 sm:max-w-md">
        <label htmlFor="share-url" className="text-sm font-medium">
          Public link to this report
        </label>
        <div className="flex gap-2">
          <input
            id="share-url"
            ref={inputRef}
            readOnly
            value={state.url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-8 min-w-0 flex-1 rounded-lg border bg-background px-2.5 font-mono text-xs"
          />
          <Button type="button" variant="outline" onClick={() => copy(state.url)}>
            {state.copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {state.copied ? "Copied" : "Copy"}
          </Button>
          <Button asChild variant="ghost" size="icon">
            <a href={state.url} target="_blank" rel="noopener">
              <ExternalLink aria-hidden="true" />
              <span className="sr-only">Open the public report in a new tab</span>
            </a>
          </Button>
        </div>
        <p role="status" className="text-xs text-muted-foreground">
          Anyone with this link sees models, volumes and savings. Workload names are not included.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button type="button" variant="outline" onClick={save} disabled={disabled || state.kind === "saving"}>
        {state.kind === "saving" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Link2 aria-hidden="true" />}
        {state.kind === "saving" ? "Creating link…" : "Get a shareable link"}
      </Button>
      {state.kind === "error" ? (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
