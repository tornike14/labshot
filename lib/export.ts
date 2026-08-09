import type { MwCheck } from "@/hooks/useMwChecks";
import type { PartialPage, PartialReagent, ProcedureStep } from "./types";
import type { VerificationSummary } from "./verify";

interface ExportInput {
  page: PartialPage["page"];
  reagents: PartialReagent[];
  steps: ProcedureStep[];
  summary: VerificationSummary;
  mwChecks: MwCheck[];
}

export function toJson({
  page,
  reagents,
  steps,
  summary,
  mwChecks,
}: ExportInput): string {
  const byName = new Map(mwChecks.map((c) => [c.name, c]));

  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      page: page ?? {},
      reagents: reagents.map((r, i) => {
        const row = summary.rows[i];
        const mw = r.name ? byName.get(r.name) : undefined;
        return {
          ...r,
          checks: {
            mass_status: row?.massStatus ?? "unchecked",
            expected_mass_g: row?.expectedMass ?? null,
            equiv_outlier: row?.equivOutlier ?? false,
            low_confidence_fields: row?.flaggedFields ?? [],
            db_mw: mw
              ? {
                  status: mw.status,
                  database_value: mw.dbMw,
                  expected_with_hydrate: mw.expectedMw,
                  deviation: mw.deviation,
                }
              : null,
          },
        };
      }),
      procedure: steps,
      summary: {
        rows_checked: summary.checked,
        rows_passed: summary.passed,
        rows_flagged: summary.issues,
      },
    },
    null,
    2
  );
}

export function toCsv({ reagents, summary, mwChecks }: ExportInput): string {
  const byName = new Map(mwChecks.map((c) => [c.name, c]));
  const header = [
    "name",
    "mw_g_mol",
    "equiv",
    "mmol",
    "mass_g",
    "mass_status",
    "expected_mass_g",
    "equiv_outlier",
    "db_mw_status",
    "db_mw_expected",
    "low_confidence_fields",
  ];

  const escape = (v: unknown): string => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };

  const lines = reagents.map((r, i) => {
    const row = summary.rows[i];
    const mw = r.name ? byName.get(r.name) : undefined;
    return [
      r.name,
      r.mw,
      r.equiv,
      r.mmol,
      r.mass_g,
      row?.massStatus ?? "unchecked",
      row?.expectedMass?.toFixed(4),
      row?.equivOutlier ?? false,
      mw?.status,
      mw?.expectedMw.toFixed(2),
      (row?.flaggedFields ?? []).join("; "),
    ]
      .map(escape)
      .join(",");
  });

  return [header.join(","), ...lines].join("\n");
}

export function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportFilename(
  page: PartialPage["page"],
  extension: string
): string {
  const stem = (page?.sample_id || page?.title || "page")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `labshot-${stem || "page"}.${extension}`;
}
