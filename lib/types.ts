import type { NotebookPage, Reagent } from "./schema";

// Omit before widening, because intersecting a string[] with a
// (string | undefined)[] leaves the narrower one in force and the holes a
// partial stream leaves in the array become unrepresentable. verifyReagents
// filters for exactly those holes, so the type has to admit they happen.
export type PartialReagent = Omit<Partial<Reagent>, "low_confidence"> & {
  low_confidence?: (string | undefined)[];
};

export interface ProcedureStep {
  n?: number;
  text?: string;
}

export interface PartialPage {
  looks_like_lab_page?: boolean;
  page?: Partial<NotebookPage["page"]>;
  reagents?: (PartialReagent | null | undefined)[];
  procedure?: (ProcedureStep | null | undefined)[];
}

export function presentReagents(
  raw: PartialPage["reagents"]
): PartialReagent[] {
  return (raw ?? []).filter((r): r is PartialReagent => r != null);
}

export function presentSteps(raw: PartialPage["procedure"]): ProcedureStep[] {
  return (raw ?? []).filter((s): s is ProcedureStep => s != null);
}

// A run that came back empty is treated the same as one the model rejected,
// since both mean there is no page to review. Only call this on a finished
// extraction: mid-stream every page looks empty. The batch queue and the
// dashboard both decide from here so a rejected page cannot be saved by one
// and shown by the other.
export function isNotLabPage(data: PartialPage): boolean {
  if (data.looks_like_lab_page === false) return true;
  if (data.looks_like_lab_page === true) return false;
  return (
    presentReagents(data.reagents).length === 0 &&
    presentSteps(data.procedure).length === 0 &&
    !data.page?.title &&
    !data.page?.sample_id &&
    !data.page?.date &&
    !data.page?.aim
  );
}
