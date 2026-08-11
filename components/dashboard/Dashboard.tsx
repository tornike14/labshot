"use client";

import { useMwChecks } from "@/hooks/useMwChecks";
import {
  isNotLabPage,
  type PartialPage,
  type PartialReagent,
  type ProcedureStep,
} from "@/lib/types";
import type { VerificationSummary } from "@/lib/verify";
import { StatStrip } from "./StatStrip";
import { ReagentTable } from "./ReagentTable";
import { VerificationRail } from "./VerificationRail";
import { ProcedureSteps } from "./ProcedureSteps";
import { MoleculeViewer } from "./MoleculeViewer";
import { ExportButtons } from "./ExportButtons";
import { SourceImage } from "./SourceImage";

export function Dashboard({
  pageId,
  page,
  reagents,
  steps,
  summary,
  moleculeNames,
  streaming,
  photo,
  data,
  reviewPhoto,
}: {
  pageId: string;
  page: PartialPage["page"];
  reagents: PartialReagent[];
  steps: ProcedureStep[];
  summary: VerificationSummary;
  moleculeNames: string[];
  streaming: boolean;
  photo: string | null;
  data: PartialPage | undefined;
  reviewPhoto: string | null;
}) {
  // Only the three panels that carry state from one page to the next are
  // keyed. Keying the whole dashboard tore down the table, the stat strip and
  // the source panel on every switch between reports, which is what made the
  // rows look like they were arriving all over again.
  const mwChecks = useMwChecks(reagents, pageId);

  const notLabPage = !streaming && data != null && isNotLabPage(data);

  if (notLabPage) {
    return (
      <div className="mt-4 space-y-3">
        <p className="row-in rounded-lg border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn">
          This doesn&apos;t look like a prep sheet. Try a photo of a
          handwritten page with a reagent table and numbered steps.
        </p>
        {photo && (
          <SourceImage photo={photo} archived={reviewPhoto == null} />
        )}
      </div>
    );
  }

  return (
    <div className={`mt-4 space-y-3 ${streaming ? "animate-rows" : ""}`}>
      <div className="row-in flex items-start justify-between gap-4">
        <div className="min-w-0">
          {page?.title && (
            <h2 className="text-lg font-semibold tracking-tight">
              {page.title}
            </h2>
          )}
          {page?.aim && <p className="mt-0.5 text-sm text-muted">{page.aim}</p>}
        </div>
        <ExportButtons
          page={page}
          reagents={reagents}
          steps={steps}
          summary={summary}
          mwChecks={mwChecks}
          disabled={streaming || reagents.length === 0}
        />
      </div>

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
        <VerificationRail
          pageId={pageId}
          reagents={reagents}
          summary={summary}
          mwChecks={mwChecks}
          reviewPhoto={reviewPhoto}
          extraction={data}
          extracting={streaming}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <ProcedureSteps steps={steps} streaming={streaming} />
        <MoleculeViewer key={pageId} names={moleculeNames} />
        <SourceImage photo={photo} archived={reviewPhoto == null} />
      </div>
    </div>
  );
}
