import type { PartialReagent } from "./types";

export type CellStatus = "pass" | "warn" | "fail" | "flagged" | "unchecked";

export interface RowCheck {
  massStatus: CellStatus;
  expectedMass?: number;
  massDeviation?: number;
  equivOutlier: boolean;
  mmolPerEquiv?: number;
  flaggedFields: string[];
}

export interface VerificationSummary {
  rows: RowCheck[];
  checked: number;
  passed: number;
  issues: number;
}

const MASS_PASS = 0.01;
const MASS_WARN = 0.05;
const EQUIV_TOLERANCE = 0.05;

function checkMass(
  r: PartialReagent
): Pick<RowCheck, "massStatus" | "expectedMass" | "massDeviation"> {
  if (r.mmol == null || r.mw == null || r.mass_g == null) {
    return { massStatus: "unchecked" };
  }
  const expected = (r.mmol * r.mw) / 1000;
  if (expected === 0) return { massStatus: "unchecked" };

  const deviation = Math.abs(r.mass_g - expected) / expected;
  const massStatus: CellStatus =
    deviation < MASS_PASS ? "pass" : deviation <= MASS_WARN ? "warn" : "fail";
  return { massStatus, expectedMass: expected, massDeviation: deviation };
}

export function verifyReagents(reagents: PartialReagent[]): VerificationSummary {
  const ratios = reagents.map((r) =>
    r.mmol != null && r.equiv != null && r.equiv !== 0 ? r.mmol / r.equiv : null
  );

  // median, so an outlier row cannot skew the reference it is checked against
  const sorted = ratios
    .filter((x): x is number => x != null)
    .sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;

  const rows: RowCheck[] = reagents.map((r, i) => {
    const ratio = ratios[i];
    return {
      ...checkMass(r),
      equivOutlier:
        ratio != null && median != null && median !== 0
          ? Math.abs(ratio - median) / median > EQUIV_TOLERANCE
          : false,
      mmolPerEquiv: ratio ?? undefined,
      flaggedFields: (r.low_confidence ?? []).filter(
        (f): f is string => typeof f === "string"
      ),
    };
  });

  let checked = 0;
  let passed = 0;
  for (const row of rows) {
    const hasIssue =
      row.massStatus === "warn" ||
      row.massStatus === "fail" ||
      row.equivOutlier ||
      row.flaggedFields.length > 0;
    if (row.massStatus !== "unchecked" || hasIssue) {
      checked += 1;
      if (!hasIssue) passed += 1;
    }
  }

  return { rows, checked, passed, issues: checked - passed };
}

export function fieldStatus(
  row: RowCheck | undefined,
  field: string
): CellStatus {
  if (!row) return "unchecked";
  if (row.flaggedFields.includes(field)) return "flagged";
  if (field === "mass_g") return row.massStatus;
  if (field === "equiv" || field === "mmol") {
    if (row.equivOutlier) return "warn";
    if (row.mmolPerEquiv != null) return "pass";
  }
  if (field === "mw" && row.massStatus === "pass") return "pass";
  return "unchecked";
}
