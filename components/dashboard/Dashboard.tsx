"use client";

import type { PartialPage, PartialReagent, ProcedureStep } from "@/lib/types";
import type { VerificationSummary } from "@/lib/verify";
import { Panel, PanelHeader } from "@/components/ui/Panel";
import { StatStrip } from "./StatStrip";
import { ReagentTable } from "./ReagentTable";
import { VerificationRail } from "./VerificationRail";
import { ProcedureSteps } from "./ProcedureSteps";
import { MoleculeViewer } from "./MoleculeViewer";

export function Dashboard({
  page,
  reagents,
  steps,
  summary,
  moleculeNames,
  moleculeKey,
  streaming,
  photo,
}: {
  page: PartialPage["page"];
  reagents: PartialReagent[];
  steps: ProcedureStep[];
  summary: VerificationSummary;
  moleculeNames: string[];
  moleculeKey: string;
  streaming: boolean;
  photo: string | null;
}) {
  return (
    <div className="mt-4 space-y-3">
      {(page?.title || page?.aim) && (
        <div className="row-in">
          {page?.title && (
            <h2 className="text-lg font-semibold tracking-tight">
              {page.title}
            </h2>
          )}
          {page?.aim && <p className="mt-0.5 text-sm text-muted">{page.aim}</p>}
        </div>
      )}

      <StatStrip reagents={reagents} steps={steps} summary={summary} />

      {summary.issues > 0 && (
        <p className="row-in rounded-lg border border-accent/40 bg-accent-soft px-4 py-2.5 text-sm font-medium text-accent">
          {summary.passed} of {summary.checked} rows verified themselves. Check{" "}
          {summary.issues}.
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ReagentTable
            reagents={reagents}
            checks={summary.rows}
            streaming={streaming}
          />
        </div>
        <VerificationRail reagents={reagents} summary={summary} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <ProcedureSteps steps={steps} streaming={streaming} />
        <MoleculeViewer key={moleculeKey} names={moleculeNames} />
        <Panel className="h-full">
          <PanelHeader title="Source" />
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt="Uploaded notebook page"
              className="max-h-96 w-full rounded border border-border object-contain"
            />
          ) : (
            <p className="text-xs text-muted">
              Saved sessions keep only a thumbnail-sized copy of the photo, and
              only in your browser.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}
