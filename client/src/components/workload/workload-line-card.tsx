"use client";

import {
  PROVIDER_IDS,
  PROVIDER_LABELS,
  QUALITY_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
  modelsForProvider,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "@meterline/shared";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { FormField } from "./form-field";
import type { DraftField, LineErrors, WorkloadLineDraft } from "./draft";

interface WorkloadLineCardProps {
  line: WorkloadLineDraft;
  index: number;
  errors: LineErrors;
  canRemove: boolean;
  onChange: (id: string, patch: Partial<WorkloadLineDraft>) => void;
  onBlurField: (id: string, field: DraftField) => void;
  onRemove: (id: string) => void;
}

const inputClass = "h-10 bg-card";

export function WorkloadLineCard({
  line,
  index,
  errors,
  canRemove,
  onChange,
  onBlurField,
  onRemove,
}: WorkloadLineCardProps) {
  const fieldId = (field: DraftField) => `line-${line.id}-${field}`;
  const models = line.provider ? modelsForProvider(line.provider) : [];
  const title = line.label.trim() || `Workload ${index + 1}`;
  const guessed = (field: DraftField) => line.aiInferred?.includes(field) ?? false;

  const text = (field: DraftField) => ({
    value: line[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(line.id, { [field]: e.target.value }),
    onBlur: () => onBlurField(line.id, field),
  });

  return (
    <fieldset className="relative min-w-0 rounded-xl border bg-card p-4 shadow-xs sm:p-6">
      <legend className="sr-only">{title}</legend>
      <div className="mb-5 flex min-h-8 items-center justify-between gap-3">
        <p aria-hidden="true" className="truncate text-base font-semibold">
          {title}
        </p>
        {canRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onRemove(line.id)}
            aria-label={`Remove ${title}`}
            className="-mr-2 shrink-0 text-muted-foreground hover:text-destructive"
          >
            <Trash2 aria-hidden="true" />
            <span className="hidden sm:inline">Remove</span>
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField id={fieldId("label")} label="Name (optional)" hint="e.g. Support bot" error={errors.label} aiGuess={guessed("label")}>
          <Input className={inputClass} maxLength={80} autoComplete="off" {...text("label")} />
        </FormField>

        <FormField id={fieldId("provider")} label="Provider" error={errors.provider} aiGuess={guessed("provider")}>
          <NativeSelect
            value={line.provider}
            onChange={(e) => onChange(line.id, { provider: e.target.value as ProviderId | "", modelId: "" })}
            onBlur={() => onBlurField(line.id, "provider")}
          >
            <option value="">Select a provider</option>
            {PROVIDER_IDS.map((id) => (
              <option key={id} value={id}>
                {PROVIDER_LABELS[id]}
              </option>
            ))}
          </NativeSelect>
        </FormField>

        <FormField
          id={fieldId("modelId")}
          label="Current model"
          hint={line.provider && models.length === 0 ? "Verified model list coming soon." : undefined}
          error={errors.modelId} aiGuess={guessed("modelId")}
        >
          <NativeSelect
            value={line.modelId}
            disabled={!line.provider || models.length === 0}
            onChange={(e) => onChange(line.id, { modelId: e.target.value })}
            onBlur={() => onBlurField(line.id, "modelId")}
          >
            <option value="">{line.provider ? "Select a model" : "Choose a provider first"}</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </NativeSelect>
        </FormField>

        <FormField
          id={fieldId("requestsPerMonth")}
          label="Requests per month"
          hint="API calls, not users"
          error={errors.requestsPerMonth} aiGuess={guessed("requestsPerMonth")}
        >
          <Input className={inputClass} inputMode="numeric" placeholder="40,000" autoComplete="off" {...text("requestsPerMonth")} />
        </FormField>

        <FormField
          id={fieldId("avgInputTokens")}
          label="Avg input tokens / request"
          hint="Prompt + context. ~750 words ≈ 1,000 tokens"
          error={errors.avgInputTokens} aiGuess={guessed("avgInputTokens")}
        >
          <Input className={inputClass} inputMode="numeric" placeholder="2,000" autoComplete="off" {...text("avgInputTokens")} />
        </FormField>

        <FormField
          id={fieldId("avgOutputTokens")}
          label="Avg output tokens / request"
          hint="Length of the model's reply"
          error={errors.avgOutputTokens} aiGuess={guessed("avgOutputTokens")}
        >
          <Input className={inputClass} inputMode="numeric" placeholder="300" autoComplete="off" {...text("avgOutputTokens")} />
        </FormField>

        <FormField id={fieldId("taskType")} label="Task type" error={errors.taskType} aiGuess={guessed("taskType")}>
          <NativeSelect
            value={line.taskType}
            onChange={(e) => onChange(line.id, { taskType: e.target.value as TaskType | "" })}
            onBlur={() => onBlurField(line.id, "taskType")}
          >
            <option value="">Select a task type</option>
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {TASK_TYPE_LABELS[t]}
              </option>
            ))}
          </NativeSelect>
        </FormField>

        <FormField id={fieldId("quality")} label="Quality requirement" error={errors.quality} aiGuess={guessed("quality")}>
          <NativeSelect
            value={line.quality}
            onChange={(e) => onChange(line.id, { quality: e.target.value as QualityRequirement | "" })}
            onBlur={() => onBlurField(line.id, "quality")}
          >
            <option value="">Select a requirement</option>
            {QUALITY_REQUIREMENTS.map((q) => (
              <option key={q} value={q}>
                {QUALITY_LABELS[q]}
              </option>
            ))}
          </NativeSelect>
        </FormField>

        <div aria-hidden="true" className="hidden lg:block" />

        <FormField
          id={fieldId("cacheablePrefixPercent")}
          label="Repeated prefix (% of input)"
          hint="System prompt or shared context sent on every call"
          error={errors.cacheablePrefixPercent} aiGuess={guessed("cacheablePrefixPercent")}
        >
          <PercentInput {...text("cacheablePrefixPercent")} />
        </FormField>

        <FormField
          id={fieldId("batchablePercent")}
          label="Can wait 24h (% of requests)"
          hint="Nightly jobs, back-fills, offline evals"
          error={errors.batchablePercent} aiGuess={guessed("batchablePercent")}
        >
          <PercentInput {...text("batchablePercent")} />
        </FormField>
      </div>
    </fieldset>
  );
}

function PercentInput(props: React.ComponentProps<typeof Input>) {
  return (
    <div className="relative">
      <Input className={`${inputClass} pr-8`} inputMode="decimal" autoComplete="off" {...props} />
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
        %
      </span>
    </div>
  );
}
