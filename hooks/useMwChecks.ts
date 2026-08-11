"use client";

import { useEffect, useRef, useState } from "react";
import type { PartialReagent } from "@/lib/types";
import {
  fetchMolecularWeight,
  hydrateWaterCount,
  stripHydrate,
  WATER_MW,
} from "@/lib/pubchem";

export type MwStatus = "match" | "close" | "mismatch";

export interface MwCheck {
  name: string;
  writtenMw: number;
  dbMw: number;
  expectedMw: number;
  waters: number;
  deviation: number;
  status: MwStatus;
}

const DEBOUNCE_MS = 600;
const MATCH_TOLERANCE = 0.005;
const CLOSE_TOLERANCE = 0.02;

function statusFor(deviation: number): MwStatus {
  if (deviation < MATCH_TOLERANCE) return "match";
  if (deviation < CLOSE_TOLERANCE) return "close";
  return "mismatch";
}

async function checkReagent(r: PartialReagent): Promise<MwCheck | null> {
  const name = r.name;
  const writtenMw = r.mw;
  if (!name || writtenMw == null) return null;

  // the as-written name is tried first because it may include the hydrate;
  // the stripped lookup name is the fallback, corrected by the water count
  const direct = await fetchMolecularWeight(name);
  if (direct != null) {
    const deviation = Math.abs(writtenMw - direct) / direct;
    return {
      name,
      writtenMw,
      dbMw: direct,
      expectedMw: direct,
      waters: 0,
      deviation,
      status: statusFor(deviation),
    };
  }

  const anhydrous = Array.from(
    new Set([r.lookup_name, stripHydrate(name)])
  ).filter(
    (candidate): candidate is string => !!candidate && candidate !== name
  );
  let dbMw: number | null = null;
  for (const candidate of anhydrous) {
    dbMw = await fetchMolecularWeight(candidate);
    if (dbMw != null) break;
  }
  if (dbMw == null) return null;

  const waters = hydrateWaterCount(name);
  const expectedMw = dbMw + waters * WATER_MW;
  const deviation = Math.abs(writtenMw - expectedMw) / expectedMw;
  return {
    name,
    writtenMw,
    dbMw,
    expectedMw,
    waters,
    deviation,
    status: statusFor(deviation),
  };
}

const NO_CHECKS: MwCheck[] = [];

// Results and looked-up names are both held per page, so switching reports
// shows each page its own checks and coming back to one still has them.
// Keeping only the current page's results would empty the panel on return,
// because the names are already marked as looked up and never fetch again.
// This used to be handled by remounting the whole dashboard, which rebuilt
// every panel on each switch.
export function useMwChecks(
  reagents: PartialReagent[],
  pageId: string
): MwCheck[] {
  const [byPage, setByPage] = useState<Record<string, MwCheck[]>>({});
  const seen = useRef(new Map<string, Set<string>>());

  useEffect(() => {
    const timer = setTimeout(() => {
      let known = seen.current.get(pageId);
      if (!known) {
        known = new Set<string>();
        seen.current.set(pageId, known);
      }

      const pending = reagents.filter(
        (r) => r.name && r.mw != null && !known.has(r.name)
      );
      if (pending.length === 0) return;
      pending.forEach((r) => known.add(r.name as string));

      pending.forEach(async (r) => {
        const check = await checkReagent(r);
        if (!check) return;
        setByPage((prev) => ({
          ...prev,
          [pageId]: [
            ...(prev[pageId] ?? []).filter((c) => c.name !== check.name),
            check,
          ],
        }));
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [reagents, pageId]);

  return byPage[pageId] ?? NO_CHECKS;
}
