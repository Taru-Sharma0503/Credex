import type { ReactElement } from "react";
import { cloneElement } from "react";
import { Label } from "@/components/ui/label";

interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | undefined;
  /** Value was estimated by AI from the user's description; flagged until the user edits it. */
  aiGuess?: boolean;
  /** A single input/select; it receives id, aria-invalid and aria-describedby. */
  children: ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}

/** Label + control + hint + error, wired together for screen readers. */
export function FormField({ id, label, hint, error, aiGuess, children }: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const guessId = aiGuess ? `${id}-ai` : undefined;
  const describedBy = [errorId, guessId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex h-5 items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {aiGuess ? (
          <span
            id={guessId}
            className="inline-flex h-5 shrink-0 items-center rounded-full bg-chart-3/15 px-2 text-xs leading-none font-medium text-foreground"
          >
            AI guess<span className="sr-only">: estimated from your description, please check</span>
          </span>
        ) : null}
      </div>
      {cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
      })}
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
