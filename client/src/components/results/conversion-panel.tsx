import { BellRing, Handshake, Mail } from "lucide-react";
import type { ReactNode } from "react";
import { formatUsd } from "@/lib/format";
import { LOW_SAVINGS_THRESHOLD_MONTHLY, type ConversionBranch } from "./conversion";

interface Props {
  branch: ConversionBranch;
  selfServeMonthly: number;
  withCommitmentMonthly: number;
  /** The email form is plugged in here once lead capture exists. */
  children?: ReactNode;
}

const COPY: Record<ConversionBranch, { icon: typeof Mail; title: (p: Props) => string; body: (p: Props) => string }> = {
  "meterline-cta": {
    icon: Handshake,
    title: () => "This is worth a conversation",
    body: (p) =>
      `You could save ${formatUsd(p.selfServeMonthly)} a month on your own. Meterline's committed capacity could take that to about ${formatUsd(p.withCommitmentMonthly)} (based on our assumed 20% discount). Leave your email and we'll walk through it with you.`,
  },
  standard: {
    icon: Mail,
    title: () => "Keep this report",
    body: () => "Get a copy by email so you can work through the changes with your team.",
  },
  "already-lean": {
    icon: BellRing,
    title: () => "Your setup is already lean",
    body: (p) =>
      `We found ${formatUsd(p.selfServeMonthly)} a month in savings, which is below ${formatUsd(LOW_SAVINGS_THRESHOLD_MONTHLY)}. That's not worth a migration. Leave your email and we'll tell you when a price drop changes that.`,
  },
};

export function ConversionPanel(props: Props) {
  const { icon: Icon, title, body } = COPY[props.branch];
  const highlighted = props.branch === "meterline-cta";
  return (
    <section
      aria-labelledby="conversion-title"
      className={
        highlighted
          ? "rounded-xl border border-primary/30 bg-accent p-4 sm:p-6"
          : "rounded-xl border bg-card p-4 sm:p-6"
      }
      data-branch={props.branch}
    >
      <div className="flex gap-3">
        <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <h3 id="conversion-title" className="font-semibold">
            {title(props)}
          </h3>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">{body(props)}</p>
          {props.children}
        </div>
      </div>
    </section>
  );
}
