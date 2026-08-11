"use client";

import type { MwCheck } from "@/hooks/useMwChecks";
import type { PartialPage, PartialReagent } from "@/lib/types";
import type { VerificationSummary } from "@/lib/verify";
import { Panel, PanelHeader } from "@/components/ui/Panel";
import { SecondRead } from "./SecondRead";

interface CheckEntry {
  name: string;
  detail: string;
  kind: "fail" | "warn";
}

function collectEntries(
  reagents: PartialReagent[],
  summary: VerificationSummary
): CheckEntry[] {
  const entries: CheckEntry[] = [];

  summary.rows.forEach((row, i) => {
    const name = reagents[i]?.name ?? `Row ${i + 1}`;
    const written = reagents[i]?.mass_g;

    if (
      (row.massStatus === "fail" || row.massStatus === "warn") &&
      row.expectedMass != null
    ) {
      entries.push({
        name,
        detail: `written ${written != null ? written.toFixed(3) : "—"} g · computed ${row.expectedMass.toFixed(3)} g`,
        kind: row.massStatus === "fail" ? "fail" : "warn",
      });
    }
    if (row.equivOutlier && row.mmolPerEquiv != null) {
      entries.push({
        name,
        detail: `mmol/equiv ${row.mmolPerEquiv.toFixed(3)} · inconsistent with other rows`,
        kind: "warn",
      });
    }
    for (const field of row.flaggedFields) {
      entries.push({
        name,
        detail: `hard to read: ${field} · check the photo`,
        kind: "warn",
      });
    }
  });

  return entries;
}

function MwLine({ check }: { check: MwCheck }) {
  const tone =
    check.status === "match"
      ? "text-pass"
      : check.status === "close"
        ? "text-warn"
        : "text-accent";
  const mark =
    check.status === "match" ? "✓" : check.status === "close" ? "≈" : "✗";

  const db =
    check.waters > 0
      ? `${check.dbMw.toFixed(2)} + ${check.waters}·H₂O = ${check.expectedMw.toFixed(2)}`
      : check.expectedMw.toFixed(2);

  return (
    <li className="row-in flex flex-wrap items-baseline justify-between gap-x-3 py-1.5 text-[13px] first:pt-0">
      <span>{check.name}</span>
      <span className="font-mono text-xs tabular-nums text-muted">
        page {check.writtenMw} · db {db} <span className={tone}>{mark}</span>
      </span>
    </li>
  );
}

export function VerificationRail({
  pageId,
  reagents,
  summary,
  mwChecks,
  reviewPhoto,
  extraction,
  extracting,
}: {
  pageId: string;
  reagents: PartialReagent[];
  summary: VerificationSummary;
  mwChecks: MwCheck[];
  reviewPhoto: string | null;
  extraction: PartialPage | undefined;
  extracting: boolean;
}) {
  const entries = collectEntries(reagents, summary);

  return (
    <Panel className="h-full">
      {/* "4 run" over a five row table reads as a miscount, so the header says
          what the arithmetic pass actually covered */}
      <PanelHeader
        title="Checks"
        meta={
          summary.checked > 0
            ? `${summary.checked} of ${reagents.length} rows`
            : undefined
        }
      />

      {/* keyed so one page's findings never carry over to the next */}
      <SecondRead
        key={pageId}
        photo={reviewPhoto}
        extraction={extraction}
        extracting={extracting}
      />

      {summary.checked > 0 && (
        <div className="mb-3 flex gap-2">
          <span className="rounded bg-pass-soft px-2 py-1 font-mono text-[11px] tabular-nums text-pass">
            {summary.passed} pass
          </span>
          <span
            className={`rounded px-2 py-1 font-mono text-[11px] tabular-nums ${
              summary.issues > 0
                ? "bg-accent-soft text-accent"
                : "bg-background text-muted"
            }`}
          >
            {summary.issues} flagged
          </span>
        </div>
      )}

      {summary.checked === 0 ? (
        <p className="text-[13px] leading-relaxed text-muted">
          Checks run as rows complete: mass = mmol × MW, plus equivalents
          consistency across the table.
        </p>
      ) : entries.length === 0 ? (
        <p className="text-[13px] text-pass">
          Every checked row is arithmetically consistent.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {entries.map((e, i) => (
            <li key={i} className="row-in py-2 text-[13px] first:pt-0">
              <span
                className={`font-medium ${e.kind === "fail" ? "text-accent" : "text-warn"}`}
              >
                {e.name}
              </span>
              <span className="block font-mono text-xs tabular-nums text-muted">
                {e.detail}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* the mass check needs mmol, MW and mass together, and a row can lack
          any of them. Saying so beats leaving the reader to wonder why the
          two counts disagree. */}
      {summary.checked > 0 && summary.checked < reagents.length && (
        <p className="mt-2 text-xs leading-relaxed text-muted">
          {reagents.length - summary.checked} row
          {reagents.length - summary.checked === 1 ? " is" : "s are"} missing a
          value the mass check needs, usually a solvent with no mmol. Nothing to
          compute there, so nothing is claimed.
        </p>
      )}

      {mwChecks.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <h3 className="mb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
            MW vs PubChem
          </h3>
          <ul className="divide-y divide-border">
            {mwChecks.map((c) => (
              <MwLine key={c.name} check={c} />
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
