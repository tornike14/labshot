"use client";

import { useEffect, useRef, useState } from "react";
import type { GLViewer } from "3dmol";
import { Panel, PanelHeader } from "@/components/ui/Panel";

type ChipState = "pending" | "ok" | "miss";

interface Candidate {
  name: string;
  state: ChipState;
  sdf?: string;
}

const DEBOUNCE_MS = 600;

async function fetchSdf(name: string): Promise<string | null> {
  try {
    const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
      name
    )}/SDF?record_type=3d`;
    const res = await fetch(url);
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

export function MoleculeViewer({ names }: { names: string[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<GLViewer | null>(null);
  const known = useRef(new Set<string>());
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [active, setActive] = useState<string | null>(null);

  // names arrive incrementally while the response streams, so debounce and
  // drop any candidate that turns out to be a prefix of a longer name
  useEffect(() => {
    const timer = setTimeout(() => {
      const unique = Array.from(new Set(names.filter(Boolean)));

      setCandidates((prev) =>
        prev.filter((c) => {
          const isFragment =
            !unique.includes(c.name) &&
            unique.some((n) => n !== c.name && n.startsWith(c.name));
          if (isFragment) known.current.delete(c.name);
          return !isFragment;
        })
      );

      const fresh = unique.filter((n) => !known.current.has(n));
      if (fresh.length === 0) return;
      fresh.forEach((n) => known.current.add(n));

      setCandidates((prev) => [
        ...prev,
        ...fresh.map((name) => ({ name, state: "pending" as ChipState })),
      ]);

      fresh.forEach(async (name) => {
        const sdf = await fetchSdf(name);
        setCandidates((prev) =>
          prev.map((c) =>
            c.name === name
              ? { ...c, state: sdf ? "ok" : "miss", sdf: sdf ?? undefined }
              : c
          )
        );
        if (sdf) setActive((current) => current ?? name);
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [names]);

  useEffect(() => {
    const candidate = candidates.find((c) => c.name === active && c.sdf);
    if (!candidate || !containerRef.current) return;
    let cancelled = false;

    (async () => {
      const $3Dmol = await import("3dmol");
      if (cancelled || !containerRef.current) return;
      if (!viewerRef.current) {
        viewerRef.current = $3Dmol.createViewer(containerRef.current, {
          backgroundColor: "#ffffff",
        });
      }
      const viewer = viewerRef.current;
      viewer.removeAllModels();
      viewer.addModel(candidate.sdf, "sdf");
      viewer.setStyle({}, { stick: { radius: 0.15 }, sphere: { scale: 0.25 } });
      viewer.zoomTo();
      viewer.render();
      viewer.spin("y", 0.5);
    })();

    return () => {
      cancelled = true;
    };
  }, [active, candidates]);

  const resolved = candidates.filter((c) => c.state === "ok").length;

  return (
    <Panel className="h-full">
      <PanelHeader
        title="Structure"
        meta={
          candidates.length > 0
            ? `${resolved}/${candidates.length} resolved`
            : undefined
        }
      />
      {candidates.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {candidates.map((c) => (
            <button
              key={c.name}
              disabled={c.state !== "ok"}
              onClick={() => setActive(c.name)}
              className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                c.name === active
                  ? "border-accent bg-accent-soft text-accent"
                  : c.state === "ok"
                    ? "border-border bg-card hover:border-accent/50"
                    : "border-border text-muted/50"
              }`}
              title={
                c.state === "miss"
                  ? "No 3D structure on PubChem for this name"
                  : c.state === "pending"
                    ? "Looking up…"
                    : undefined
              }
            >
              {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="relative h-64 overflow-hidden rounded border border-border bg-white">
        <div ref={containerRef} className="absolute inset-0" />
        {resolved === 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="px-6 text-center text-sm text-muted">
              {candidates.length === 0
                ? "Structures load from PubChem as reagent names arrive."
                : candidates.every((c) => c.state === "miss")
                  ? "None of these names resolved to a 3D structure on PubChem."
                  : "Resolving structures…"}
            </p>
          </div>
        )}
      </div>
    </Panel>
  );
}
