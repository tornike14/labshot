"use client";

import { useObject } from "@ai-sdk/react";
import { reviewSchema } from "@/lib/schema";
import type { PartialPage } from "@/lib/types";

export function SecondRead({
  photo,
  extraction,
  extracting,
}: {
  photo: string | null;
  extraction: PartialPage | undefined;
  extracting: boolean;
}) {
  const { object, submit, isLoading, error } = useObject({
    api: "/api/review",
    schema: reviewSchema,
  });

  if (photo == null || extraction == null || extracting) return null;

  const findings = (object?.findings ?? []).filter((f) => f != null);
  const checked = object?.fields_checked ?? 0;

  if (isLoading) {
    return (
      <p className="mb-3 flex items-center gap-2 font-mono text-[11px] text-muted">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
        second read in progress…
      </p>
    );
  }

  if (object == null) {
    return (
      <div className="mb-3">
        <button
          onClick={() => submit({ image: photo, extraction })}
          title="Re-reads the page from scratch and reports only where the two readings disagree, like a witness countersigning the entry."
          className="rounded border border-border bg-card px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-muted transition-colors hover:border-accent/50 hover:text-foreground"
        >
          Run second read
        </button>
        {error && (
          <p className="mt-2 text-xs text-accent">
            {error.message || "Second read failed. Try again."}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mb-3">
      {findings.length === 0 ? (
        <p className="row-in font-mono text-[11px] tabular-nums text-pass">
          second read: {checked}/{checked} fields confirmed ✓
        </p>
      ) : (
        <>
          <p className="row-in font-mono text-[11px] tabular-nums text-accent">
            second read: {findings.length} of {checked} fields disagree
          </p>
          <ul className="mt-1 divide-y divide-border">
            {findings.map((f, i) => (
              <li key={i} className="row-in py-1.5 text-[13px]">
                <span className="font-medium text-accent">{f?.location}</span>
                <span className="block font-mono text-xs tabular-nums text-muted">
                  first {f?.first_read} · second {f?.second_read}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-muted">
            Nothing is auto-corrected. Check the flagged spots against the
            photo.
          </p>
        </>
      )}
    </div>
  );
}
