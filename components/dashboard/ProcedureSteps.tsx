"use client";

import type { ProcedureStep } from "@/lib/types";
import { Panel, PanelHeader } from "@/components/ui/Panel";

export function ProcedureSteps({
  steps,
  streaming,
}: {
  steps: ProcedureStep[];
  streaming: boolean;
}) {
  return (
    <Panel className="h-full">
      <PanelHeader
        title="Procedure"
        meta={steps.length > 0 ? `${steps.length} steps` : undefined}
      />
      {steps.length === 0 && streaming && (
        <div className="space-y-2.5">
          <div className="skeleton h-3.5 w-full" />
          <div className="skeleton h-3.5 w-5/6" />
          <div className="skeleton h-3.5 w-4/6" />
        </div>
      )}
      {steps.length === 0 && !streaming && (
        <p className="text-sm text-muted">No procedure found on this page.</p>
      )}
      <ol className="divide-y divide-border">
        {steps.map((s, i) => (
          <li
            key={i}
            className="row-in flex gap-3 py-1.5 text-[13px] leading-relaxed first:pt-0"
          >
            <span className="mt-px w-6 shrink-0 text-right font-mono text-xs tabular-nums text-muted">
              {String(s.n ?? i + 1).padStart(2, "0")}
            </span>
            <span>{s.text ?? "…"}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
