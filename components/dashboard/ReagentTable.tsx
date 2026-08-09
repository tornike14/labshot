"use client";

import type { PartialReagent } from "@/lib/types";
import { fieldStatus, type RowCheck, type CellStatus } from "@/lib/verify";
import { Panel, PanelHeader } from "@/components/ui/Panel";

const COLUMNS = [
  { key: "mw", label: "MW g/mol" },
  { key: "equiv", label: "Equiv" },
  { key: "mmol", label: "mmol" },
  { key: "mass_g", label: "Mass g" },
] as const;

function cellClasses(status: CellStatus): string {
  switch (status) {
    case "pass":
      return "bg-pass-soft text-pass";
    case "warn":
      return "bg-warn-soft text-warn";
    case "fail":
    case "flagged":
      return "bg-accent-soft text-accent ring-1 ring-accent/50";
    default:
      return "text-foreground/80";
  }
}

function rowDot(check: RowCheck | undefined): string {
  if (!check || check.massStatus === "unchecked") return "bg-border";
  if (check.massStatus === "fail" || check.flaggedFields.length > 0)
    return "bg-accent";
  if (check.massStatus === "warn" || check.equivOutlier) return "bg-warn";
  return "bg-pass";
}

export function ReagentTable({
  reagents,
  checks,
  streaming,
}: {
  reagents: PartialReagent[];
  checks: RowCheck[];
  streaming: boolean;
}) {
  return (
    <Panel>
      <PanelHeader
        title="Reagents"
        meta={reagents.length > 0 ? `${reagents.length} rows` : undefined}
      />
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-muted">
              <th className="w-4 pb-2" />
              <th className="pb-2 pr-4 text-left font-mono text-[10px] font-medium uppercase tracking-[0.12em]">
                Reagent
              </th>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  className="pb-2 pl-2 text-right font-mono text-[10px] font-medium uppercase tracking-[0.12em]"
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {reagents.map((r, i) => (
              <tr
                key={i}
                className="row-in border-t border-border hover:bg-background/70"
              >
                <td className="py-2">
                  <span
                    className={`block h-1.5 w-1.5 rounded-full ${rowDot(checks[i])}`}
                  />
                </td>
                <td className="py-2 pr-4 font-medium">{r.name ?? "…"}</td>
                {COLUMNS.map((c) => (
                  <td key={c.key} className="py-1 pl-2 text-right">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 font-mono tabular-nums ${cellClasses(
                        fieldStatus(checks[i], c.key)
                      )}`}
                    >
                      {r[c.key] ?? "—"}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
            {streaming && (
              <tr className="border-t border-border">
                <td colSpan={6} className="py-2.5">
                  <div className="skeleton h-3.5 w-2/3" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {reagents.length === 0 && !streaming && (
          <p className="py-3 text-sm text-muted">No reagent table found.</p>
        )}
      </div>
    </Panel>
  );
}
