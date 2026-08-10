"use client";

import { useMwChecks } from "@/hooks/useMwChecks";
import type { PartialPage, PartialReagent, ProcedureStep } from "@/lib/types";
import type { VerificationSummary } from "@/lib/verify";
import { Panel, PanelHeader } from "@/components/ui/Panel";
import { StatStrip } from "./StatStrip";
import { ReagentTable } from "./ReagentTable";
import { VerificationRail } from "./VerificationRail";
import { ProcedureSteps } from "./ProcedureSteps";
import { MoleculeViewer } from "./MoleculeViewer";
import { ExportButtons } from "./ExportButtons";

export function Dashboard({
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
  const mwChecks = useMwChecks(reagents);

  const noContent =
    reagents.length === 0 &&
    steps.length === 0 &&
    !page?.title &&
    !page?.sample_id &&
    !page?.date &&
    !page?.aim;
  const notLabPage =
    !streaming &&
    data != null &&
    (data.looks_like_lab_page === false ||
      (noContent && data.looks_like_lab_page !== true));

  if (notLabPage) {
    return (
      <div className="mt-4 space-y-3">
        <p className="row-in rounded-lg border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn">
          This doesn&apos;t look like a prep sheet. Try a photo of a
          handwritten page with a reagent table and numbered steps.
        </p>
        {photo && (
          <Panel>
            <PanelHeader title="Source" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt="Uploaded image"
              className="max-h-96 w-full rounded border border-border object-contain"
            />
          </Panel>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-3">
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
        <MoleculeViewer names={moleculeNames} />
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
