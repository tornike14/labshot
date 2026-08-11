"use client";

import { useEffect, useState } from "react";
import { Panel, PanelHeader } from "@/components/ui/Panel";

// The panel version of the photo is too small to read a reagent table in, and
// checking a flagged cell against the page is the whole point, so the image
// opens full size. Saved sessions only kept a thumbnail, which is said plainly
// rather than left for the reader to discover by squinting.
export function SourceImage({
  photo,
  thumbnailOnly,
}: {
  photo: string | null;
  thumbnailOnly: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <Panel className="h-full">
      <PanelHeader
        title="Source"
        meta={photo ? (thumbnailOnly ? "thumbnail" : "click to enlarge") : undefined}
      />
      {photo ? (
        <button
          onClick={() => setOpen(true)}
          aria-label="View the full page"
          className="block w-full cursor-zoom-in overflow-hidden rounded border border-border transition-colors hover:border-accent/50"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt="Uploaded notebook page"
            className="max-h-96 w-full object-contain"
          />
        </button>
      ) : (
        <p className="text-xs text-muted">
          Saved sessions keep only a thumbnail-sized copy of the photo, and only
          in your browser.
        </p>
      )}

      {open && photo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Source page"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex flex-col items-center gap-3 overflow-auto bg-foreground/70 p-4 backdrop-blur-sm sm:p-8"
        >
          <div className="flex w-full max-w-5xl shrink-0 items-center justify-between gap-4">
            <span className="text-xs text-white/80">
              {thumbnailOnly
                ? "This page was saved from an earlier run, so only a thumbnail is stored. Re-run the page for a full-size copy."
                : "Click anywhere or press Escape to close"}
            </span>
            <button
              onClick={() => setOpen(false)}
              className="shrink-0 rounded-lg border border-white/30 px-3 py-1.5 text-sm text-white transition-colors hover:border-white/70"
            >
              Close
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt="Uploaded notebook page, full size"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl cursor-default rounded-lg bg-card"
          />
        </div>
      )}
    </Panel>
  );
}
