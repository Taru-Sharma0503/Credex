import type { PublicReport } from "@meterline/shared";
import { ImageResponse } from "next/og";
import { formatUsd, percentSaved } from "@/lib/format";
import { site } from "@/lib/site";

/**
 * The link-preview card for a shared report (Open Graph and Twitter/X use the
 * same picture). Rendered by Satori, which supports a subset of CSS: every
 * element with several children needs `display: flex`, and colours are hex
 * versions of the theme tokens in globals.css.
 */
export const REPORT_IMAGE_SIZE = { width: 1200, height: 630 };
export const REPORT_IMAGE_ALT = `LLM savings report from ${site.productName}`;

const COLORS = {
  background: "#f9fafb",
  foreground: "#0f171c",
  muted: "#535d62",
  primary: "#005b57",
  accent: "#e0f3f1",
  border: "#dae1e3",
  savings: "#00713e",
  savingsMuted: "#daf7e3",
};

/** "GPT-6.3 Astra → Gemini 3.5 Flash" for up to two switched lines, so the card says what changed. */
function modelMoves(report: PublicReport): string[] {
  const moves = report.analysis.lines
    .filter((l) => l.switchesModel)
    .map((l) => `${l.currentModelName} → ${l.recommendedModelName}`);
  const unique = [...new Set(moves)];
  return unique.length > 2 ? [...unique.slice(0, 2), `+${unique.length - 2} more`] : unique;
}

export function renderReportImage(report: PublicReport | null): ImageResponse {
  const t = report?.analysis.totals;
  const hasSavings = !!t && t.monthlySavings >= 0.005;
  const moves = report ? modelMoves(report) : [];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: COLORS.background,
          color: COLORS.foreground,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 600 }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: COLORS.primary, display: "flex" }} />
          {site.productName}
        </div>

        {t ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 34, color: COLORS.muted }}>
              {hasSavings ? "LLM savings found" : "This LLM setup is already lean"}
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 20, marginTop: 8 }}>
              <div style={{ fontSize: 132, fontWeight: 700, letterSpacing: -4, color: hasSavings ? COLORS.savings : COLORS.foreground }}>
                {formatUsd(hasSavings ? t.monthlySavings : t.currentMonthly)}
              </div>
              <div style={{ fontSize: 44, color: COLORS.muted }}>/month</div>
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 16, fontSize: 30 }}>
              {hasSavings ? (
                <>
                  <div style={{ display: "flex", padding: "6px 16px", borderRadius: 999, background: COLORS.savingsMuted, color: COLORS.savings }}>
                    {`${percentSaved(t.currentMonthly, t.optimizedMonthly)}% less`}
                  </div>
                  <div style={{ display: "flex", padding: "6px 16px", color: COLORS.muted }}>
                    {`${formatUsd(t.annualSavings)} a year · from ${formatUsd(t.currentMonthly)}/month today`}
                  </div>
                </>
              ) : (
                <div style={{ display: "flex", color: COLORS.muted }}>current monthly spend, already close to the cheapest option</div>
              )}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 64, fontWeight: 700 }}>What should your LLM bill cost?</div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `2px solid ${COLORS.border}`,
            paddingTop: 24,
            fontSize: 26,
            color: COLORS.muted,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {moves.length ? moves.map((m) => <div key={m}>{m}</div>) : <div>Priced from official provider rates</div>}
          </div>
          <div style={{ display: "flex", padding: "10px 20px", borderRadius: 12, background: COLORS.accent, color: COLORS.primary, fontWeight: 600 }}>
            Check your own bill →
          </div>
        </div>
      </div>
    ),
    REPORT_IMAGE_SIZE,
  );
}
