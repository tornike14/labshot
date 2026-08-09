"use client";

import type { PartialReagent, ProcedureStep } from "@/lib/types";
import type { VerificationSummary } from "@/lib/verify";

function Tile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "accent" | "pass";
}) {
  const toneClass =
    tone === "accent" ? "text-accent" : tone === "pass" ? "text-pass" : "";
  return (
    <div className="row-in flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-card px-4 py-3">
      <span className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
        {label}
      </span>
      <span
        className={`font-mono text-xl tabular-nums leading-none ${toneClass}`}
      >
        {value}
      </span>
    </div>
  );
}

export function StatStrip({
  reagents,
  steps,
  summary,
}: {
  reagents: PartialReagent[];
  steps: ProcedureStep[];
  summary: VerificationSummary;
}) {
  const totalMass = reagents.reduce(
    (sum, r) => sum + (typeof r.mass_g === "number" ? r.mass_g : 0),
    0
  );

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      <Tile label="Reagents" value={String(reagents.length)} />
      <Tile label="Steps" value={String(steps.length)} />
      <Tile
        label="Verified"
        value={`${summary.passed}/${summary.checked}`}
        tone={summary.checked > 0 && summary.issues === 0 ? "pass" : undefined}
      />
      <Tile
        label="Flags"
        value={String(summary.issues)}
        tone={summary.issues > 0 ? "accent" : "pass"}
      />
      <Tile
        label="Total mass"
        value={totalMass > 0 ? `${totalMass.toFixed(2)} g` : "—"}
      />
    </div>
  );
}
