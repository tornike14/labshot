"use client";

import Link from "next/link";
import { maskKey } from "@/hooks/useApiKey";

export type RunStatus = "idle" | "reading" | "done" | "saved";

export function TopBar({
  status,
  sampleId,
  date,
  ownKey,
  onEditKey,
}: {
  status: RunStatus;
  sampleId?: string;
  date?: string;
  ownKey: string | null;
  onEditKey: () => void;
}) {
  const reading = status === "reading";

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur-sm">
      <div className="flex items-center gap-4 px-4 py-3 sm:px-6">
        <h1 className="text-[15px] font-semibold tracking-tight">
          <Link
            href="/"
            title="Back to the labshot home page"
            className="transition-opacity hover:opacity-60"
          >
            labshot
          </Link>
        </h1>
        <span className="hidden text-xs text-muted sm:inline">
          handwritten prep sheet → verified dashboard
        </span>
        <div className="ml-auto flex items-center gap-3">
          {/* which key is paying for the next call, stated rather than hidden
              in a settings pane nobody opens */}
          <button
            onClick={onEditKey}
            title={
              ownKey
                ? "Your key is used, and goes straight to Anthropic"
                : "Using the shared demo key, limited to a few runs an hour"
            }
            className="flex items-center gap-1.5 rounded border border-border px-2 py-0.5 font-mono text-[11px] text-muted transition-colors hover:border-accent/50 hover:text-foreground"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                ownKey ? "bg-pass" : "bg-muted/50"
              }`}
            />
            {ownKey ? `your key ${maskKey(ownKey)}` : "shared key"}
          </button>
          {sampleId && (
            <span className="font-mono text-xs tabular-nums text-muted">
              {sampleId}
            </span>
          )}
          {date && (
            <span className="hidden font-mono text-xs tabular-nums text-muted sm:inline">
              {date}
            </span>
          )}
          {status !== "idle" && (
            <span
              className={`flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider ${
                reading
                  ? "border-accent/40 bg-accent-soft text-accent"
                  : "border-pass/30 bg-pass-soft text-pass"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  reading ? "animate-pulse bg-accent" : "bg-pass"
                }`}
              />
              {status}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
