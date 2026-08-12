"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ACCEPT_ATTR,
  fileProblem,
  filesFromDrop,
  looksLikeImage,
  problemText,
  willResize,
  type FileProblem,
} from "@/lib/files";

interface Staged {
  id: string;
  file: File;
  url: string;
  problem: FileProblem | null;
  // filled in when the preview decodes, which the browser does anyway
  longEdge?: number;
}

// react does not know these, and they are the only way to pick a folder
const FOLDER_ATTRS = {
  webkitdirectory: "",
  directory: "",
} as unknown as React.InputHTMLAttributes<HTMLInputElement>;

function keyOf(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export function DropZone({
  onStart,
  busy,
  compact,
  limit,
}: {
  onStart: (files: File[]) => void;
  busy: boolean;
  compact: boolean;
  // 0 means no cap, which is what a reader's own key earns them
  limit: number;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [staged, setStaged] = useState<Staged[]>([]);
  const [dragging, setDragging] = useState(false);

  // preview URLs are handed back on unmount, so the ref tracks whatever the
  // last render staged
  const stagedRef = useRef(staged);
  useEffect(() => {
    stagedRef.current = staged;
  }, [staged]);
  useEffect(
    () => () => stagedRef.current.forEach((s) => URL.revokeObjectURL(s.url)),
    []
  );

  // Files picked from a folder drop anything that is not an image at all,
  // because listing every .DS_Store as a rejection would bury the pages the
  // user meant. An unsupported image format is kept either way, so a folder of
  // phone photos says what is wrong instead of coming up empty.
  const add = useCallback((incoming: File[], fromFolder: boolean) => {
    const usable = fromFolder ? incoming.filter(looksLikeImage) : incoming;
    if (usable.length === 0) return;
    setStaged((prev) => {
      const seen = new Set(prev.map((s) => keyOf(s.file)));
      const next = [...prev];
      for (const file of usable) {
        if (seen.has(keyOf(file))) continue;
        seen.add(keyOf(file));
        next.push({
          id: crypto.randomUUID(),
          file,
          url: URL.createObjectURL(file),
          problem: fileProblem(file),
        });
      }
      return next;
    });
  }, []);

  const remove = useCallback((id: string) => {
    setStaged((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((s) => s.id !== id);
    });
  }, []);

  const clear = useCallback(() => {
    setStaged((prev) => {
      prev.forEach((s) => URL.revokeObjectURL(s.url));
      return [];
    });
  }, []);

  const valid = staged.filter((s) => s.problem == null);
  const cap = limit > 0 ? limit : valid.length;
  const runnable = valid.slice(0, cap);
  const runnableIds = new Set(runnable.map((s) => s.id));

  const open = () => !busy && fileRef.current?.click();
  const showList = staged.length > 0;
  const tight = compact || showList;

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (busy) return;
          filesFromDrop(e.dataTransfer).then(({ files, fromFolder }) =>
            add(files, fromFolder)
          );
        }}
        className={`cursor-pointer rounded-xl border transition-colors ${
          dragging
            ? "border-accent bg-accent-soft"
            : "border-border bg-card hover:border-accent/50"
        } ${busy ? "pointer-events-none opacity-60" : ""} ${
          tight
            ? "flex items-center gap-3 px-4 py-2.5"
            : "flex flex-col items-center gap-2 px-6 py-14"
        }`}
      >
        {tight ? (
          <span className="text-sm text-muted">
            Drop more pages or click to add
          </span>
        ) : (
          <>
            <span className="text-base font-medium">
              Drop notebook page photos
            </span>
            <span className="text-sm text-muted">
              or click to choose. JPEG, PNG or WebP
              {limit > 0 ? `, ${limit} at a time` : ""}. Large
              photos are resized before they are sent
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                folderRef.current?.click();
              }}
              className="mt-1 text-[13px] text-accent underline underline-offset-2"
            >
              or pick a folder of photos
            </button>
          </>
        )}
      </div>

      {showList && (
        <div className="mt-3 rounded-xl border border-border bg-card p-3">
          <ul className="flex max-h-64 flex-wrap gap-2 overflow-y-auto">
            {staged.map((s) => {
              const over = s.problem == null && !runnableIds.has(s.id);
              const blocked = s.problem != null || over;
              const note = s.problem
                ? problemText(s.problem)
                : over
                  ? "Over the demo limit"
                  : willResize(s.file, s.longEdge)
                    ? "Will be resized"
                    : null;
              return (
                <li key={s.id} className="group relative w-24">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.url}
                    alt=""
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      const edge = Math.max(el.naturalWidth, el.naturalHeight);
                      setStaged((prev) =>
                        prev.map((p) =>
                          p.id === s.id && p.longEdge !== edge
                            ? { ...p, longEdge: edge }
                            : p
                        )
                      );
                    }}
                    className={`h-20 w-24 rounded-lg border object-cover ${
                      blocked ? "border-accent/40 opacity-50" : "border-border"
                    }`}
                  />
                  <button
                    onClick={() => remove(s.id)}
                    aria-label={`Remove ${s.file.name}`}
                    className="absolute right-1 top-1 hidden rounded bg-card/90 px-1 text-xs text-muted hover:text-accent group-hover:block"
                  >
                    ×
                  </button>
                  <span className="mt-1 block truncate text-[11px] text-muted">
                    {s.file.name}
                  </span>
                  {note && (
                    <span
                      className={`block text-[11px] ${
                        blocked ? "text-accent" : "text-muted"
                      }`}
                    >
                      {note}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-3 flex items-center gap-3 border-t border-border pt-3">
            <button
              onClick={() => {
                onStart(runnable.map((s) => s.file));
                clear();
              }}
              disabled={busy || runnable.length === 0}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              Analyze {runnable.length}{" "}
              {runnable.length === 1 ? "page" : "pages"}
            </button>
            <button
              onClick={clear}
              disabled={busy}
              className="text-[13px] text-muted transition-colors hover:text-accent disabled:opacity-40"
            >
              Clear
            </button>
            {staged.length > runnable.length && (
              <span className="text-[13px] text-muted">
                {staged.length - runnable.length} skipped
              </span>
            )}
          </div>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT_ATTR}
        multiple
        className="hidden"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []), false);
          e.target.value = "";
        }}
      />
      <input
        ref={folderRef}
        type="file"
        {...FOLDER_ATTRS}
        className="hidden"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []), true);
          e.target.value = "";
        }}
      />
    </div>
  );
}
