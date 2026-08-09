"use client";

import { useEffect, useRef, useState } from "react";
import type { MwCheck } from "@/hooks/useMwChecks";
import { download, exportFilename, toCsv, toJson } from "@/lib/export";
import type { PartialPage, PartialReagent, ProcedureStep } from "@/lib/types";
import type { VerificationSummary } from "@/lib/verify";

type Format = "json" | "csv";

const COOLDOWN_MS = 1200;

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
  const [justExported, setJustExported] = useState<Format | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const handleExport = (format: Format) => {
    if (justExported) return;
    const input = { page, reagents, steps, summary, mwChecks };
    if (format === "json") {
      download(exportFilename(page, "json"), toJson(input), "application/json");
    } else {
      download(exportFilename(page, "csv"), toCsv(input), "text/csv");
    }
    setJustExported(format);
    timer.current = setTimeout(() => setJustExported(null), COOLDOWN_MS);
  };

  const buttonClass =
    "rounded border border-border bg-card px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-muted transition-colors hover:border-accent/50 hover:text-foreground disabled:pointer-events-none disabled:opacity-50";

  return (
    <div className="flex items-center gap-1.5">
      <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-muted">
        Export:
      </span>
      {(["json", "csv"] as const).map((format) => (
        <button
          key={format}
          disabled={disabled || justExported != null}
          className={buttonClass}
          onClick={() => handleExport(format)}
        >
          {justExported === format ? "saved ✓" : format}
        </button>
      ))}
    </div>
  );
}
