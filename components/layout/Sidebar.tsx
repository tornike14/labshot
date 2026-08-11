"use client";

import { useMemo, useState } from "react";
import type { SavedSession } from "@/lib/sessions";

type SortMode = "recent" | "flagged";

function relTime(ts: number): string {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function Sidebar({
  sessions,
  activeId,
  onSelect,
  onDelete,
  onNew,
}: {
  sessions: SavedSession[];
  activeId: string | null;
  onSelect: (s: SavedSession) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
}) {
  const [sort, setSort] = useState<SortMode>("recent");

  // after a batch the list is a review queue, and the only pages worth opening
  // are the ones that disagreed with themselves, so they can be pulled up top
  const ordered = useMemo(() => {
    const list = [...sessions];
    list.sort((a, b) =>
      sort === "flagged" && a.flagCount !== b.flagCount
        ? b.flagCount - a.flagCount
        : b.createdAt - a.createdAt
    );
    return list;
  }, [sessions, sort]);

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-card/60 lg:flex">
      <div className="p-3">
        <button
          onClick={onNew}
          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-left text-[13px] font-medium transition-colors hover:border-accent/50"
        >
          + New extraction
        </button>
      </div>

      <div className="flex items-center justify-between px-3 pb-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Sessions
        </span>
        {sessions.length > 1 && (
          <div className="flex gap-0.5">
            {(["recent", "flagged"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setSort(mode)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                  sort === mode
                    ? "bg-accent-soft text-accent"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {sessions.length === 0 ? (
          <p className="px-2 text-xs leading-relaxed text-muted">
            Past extractions show up here. Stored in this browser for now.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {ordered.map((s) => (
              <li key={s.id} className="group relative">
                <button
                  onClick={() => onSelect(s)}
                  className={`w-full rounded-lg px-2.5 py-2 text-left transition-colors ${
                    s.id === activeId
                      ? "bg-accent-soft"
                      : "hover:bg-background"
                  }`}
                >
                  <span
                    className={`block truncate pr-5 text-[13px] font-medium ${
                      s.id === activeId ? "text-accent" : ""
                    }`}
                  >
                    {s.title}
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 font-mono text-[10px] tabular-nums text-muted">
                    <span>{relTime(s.createdAt)}</span>
                    {s.sampleId && <span>{s.sampleId}</span>}
                    <span>{s.reagentCount} rg</span>
                    {s.flagCount > 0 && (
                      <span className="text-accent">{s.flagCount} flag</span>
                    )}
                  </span>
                </button>
                <button
                  onClick={() => onDelete(s.id)}
                  aria-label="Delete session"
                  className="absolute right-1.5 top-1.5 hidden rounded px-1 text-xs text-muted hover:text-accent group-hover:block"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
