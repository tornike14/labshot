import type { NotebookPage, Reagent } from "./schema";

export type PartialReagent = Partial<Reagent> & {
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
