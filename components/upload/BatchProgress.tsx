"use client";

import type { BatchItem, BatchStatus } from "@/hooks/useBatch";

const TONE: Record<BatchStatus, string> = {
  queued: "border-border text-muted",
  reading: "border-accent/40 bg-accent-soft text-accent",
  done: "border-pass/30 bg-pass-soft text-pass",
  rejected: "border-warn/40 bg-warn-soft text-warn",
  limited: "border-warn/40 bg-warn-soft text-warn",
  failed: "border-accent/40 bg-accent-soft text-accent",
  canceled: "border-border text-muted",
};

const LABEL: Record<BatchStatus, string> = {
  queued: "queued",
  reading: "reading",
  done: "done",
  rejected: "not a page",
  limited: "rate limited",
  failed: "failed",
  canceled: "stopped",
};

export function BatchProgress({
  items,
  counts,
  running,
  onCancel,
  hasOwnKey,
  onUseOwnKey,
}: {
  items: BatchItem[];
  counts: { total: number; finished: number; flagged: number; skipped: number };
  running: boolean;
  onCancel: () => void;
  hasOwnKey: boolean;
  onUseOwnKey: () => void;
}) {
  const reading = items.filter((i) => i.status === "reading").length;
  const limited = items.some((i) => i.status === "limited");
  const notRun = items.filter((i) => i.status === "queued").length;
  const failed = items.find((i) => i.status === "failed");

  return (
    <div className="mt-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-muted">
          {running && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          )}
          {running
            ? `reading ${Math.min(counts.finished + reading, counts.total)} of ${counts.total}`
            : `${counts.finished} of ${counts.total} done`}
          {counts.flagged > 0 && (
            <span className="text-accent">
              · {counts.flagged} flagged{running ? " so far" : ""}
            </span>
          )}
        </span>

        {running && (
          <button
            onClick={onCancel}
            className="rounded border border-border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-muted transition-colors hover:border-accent/50 hover:text-accent"
          >
            Stop
          </button>
        )}
      </div>

      {items.length > 1 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              title={item.error ?? item.name}
              className={`flex max-w-[13rem] items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[10px] ${TONE[item.status]}`}
            >
              <span className="truncate">{item.name}</span>
              <span className="shrink-0 uppercase tracking-wider opacity-70">
                {item.status === "done" && item.flagCount > 0
                  ? `${item.flagCount} flag`
                  : item.status === "queued" && !running
                    ? // a rate-limit stop leaves items behind; once the run is
                      // over "queued" would wrongly promise they still might go
                      "not run"
                    : LABEL[item.status]}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* the moment the limit actually bites is the moment to offer the way
          out, rather than sending the reader hunting through settings */}
      {limited && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-xs text-muted">
            The hourly limit on the shared key was reached
            {notRun > 0
              ? `, so ${notRun} ${notRun === 1 ? "page" : "pages"} did not run`
              : ""}
            .{" "}
            {hasOwnKey
              ? "Your key is set, so this should not recur."
              : "Your own Anthropic key removes the limit and the batch cap."}
          </p>
          {!hasOwnKey && (
            <button
              onClick={onUseOwnKey}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
            >
              Use your own key
            </button>
          )}
        </div>
      )}

      {failed && !limited && (
        <p className="mt-2 text-xs text-accent">
          {failed.error || "A page failed to extract."}
        </p>
      )}
    </div>
  );
}
