"use client";

import type { MwCheck } from "@/hooks/useMwChecks";
import { download, exportFilename, toCsv, toJson } from "@/lib/export";
import type { PartialPage, PartialReagent, ProcedureStep } from "@/lib/types";
import type { VerificationSummary } from "@/lib/verify";

export function ExportButtons({
  page,
  reagents,
  steps,
  summary,
  mwChecks,
  disabled,
}: {
  page: PartialPage["page"];
  reagents: PartialReagent[];
  steps: ProcedureStep[];
  summary: VerificationSummary;
  mwChecks: MwCheck[];
  disabled: boolean;
}) {
  const input = { page, reagents, steps, summary, mwChecks };

  const buttonClass =
    "rounded border border-border bg-card px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-muted transition-colors hover:border-accent/50 hover:text-foreground disabled:pointer-events-none disabled:opacity-50";

  return (
    <div className="flex items-center gap-1.5">
      <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-muted">
        Export:
      </span>
      <button
        disabled={disabled}
        className={buttonClass}
        onClick={() =>
          download(
            exportFilename(page, "json"),
            toJson(input),
            "application/json"
          )
        }
      >
        JSON
      </button>
      <button
        disabled={disabled}
        className={buttonClass}
        onClick={() =>
          download(exportFilename(page, "csv"), toCsv(input), "text/csv")
        }
      >
        CSV
      </button>
    </div>
  );
}
