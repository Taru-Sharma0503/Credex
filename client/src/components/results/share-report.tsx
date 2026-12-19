"use client";

import { Check, Copy, ExternalLink, Link2, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ReportLink } from "@/hooks/use-report-link";

/**
 * "Get a shareable link". Sends only the workload; the server re-computes the
 * report itself and returns its public id.
 */
export function ShareReport({ link, disabled }: { link: ReportLink; disabled: boolean }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    const res = await link.ensureSaved();
    setSaving(false);
    if (!res.ok) setError(res.error.message);
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (permissions, non-secure origin): select the text so Ctrl+C works.
      inputRef.current?.select();
    }
  };

  if (link.url) {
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
            value={link.url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-8 min-w-0 flex-1 rounded-lg border bg-background px-2.5 font-mono text-xs"
          />
          <Button type="button" variant="outline" onClick={() => copy(link.url!)}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button asChild variant="ghost" size="icon">
            <a href={link.url} target="_blank" rel="noopener">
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
      <Button type="button" variant="outline" onClick={save} disabled={disabled || saving}>
        {saving ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Link2 aria-hidden="true" />}
        {saving ? "Creating link…" : "Get a shareable link"}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
