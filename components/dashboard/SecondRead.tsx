"use client";

import { useState } from "react";
import { reviewPage, type PartialReview } from "@/lib/reviewStream";
import { useApiKey } from "@/hooks/useApiKey";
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
  // driven directly rather than through useObject, so a key the reader brought
  // covers this pass too instead of it quietly falling back to the shared one
  const { key } = useApiKey();
  const [object, setObject] = useState<PartialReview | null>(null);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const run = async (image: string, first: PartialPage) => {
    setLoading(true);
    setError(null);
    try {
      const result = await reviewPage(image, first, {
        apiKey: key,
        onPartial: setObject,
      });
      setObject(result);
    } catch (e) {
      setError(e instanceof Error ? e : new Error("Second read failed."));
    } finally {
      setLoading(false);
    }
  };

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

  // The second read is the third verification class and the one a first-time
  // visitor is least likely to find, so it gets stated rather than tucked away
  // behind a tooltip.
  if (object == null) {
    return (
      <div className="mb-3 rounded-lg border border-accent/40 bg-accent-soft p-3">
        <button
          onClick={() => run(photo, extraction)}
          className="w-full rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          Run second read
        </button>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Reads the page again from scratch and reports only the fields where
          the two readings disagree, like a witness countersigning the entry.
        </p>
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
