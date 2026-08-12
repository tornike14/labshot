"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { extractPage, ExtractionError } from "@/lib/extractStream";
import { useApiKey } from "./useApiKey";
import { LIMITS_HINT, prepareImage } from "@/lib/files";
import { isNotLabPage, presentReagents, type PartialPage } from "@/lib/types";
import { verifyReagents } from "@/lib/verify";

// Two at a time. Enough to hide the latency of one page behind another without
// spending the hourly budget in a burst or making the streaming table stutter.
const CONCURRENCY = 2;

export type BatchStatus =
  | "queued"
  | "reading"
  | "done"
  | "rejected"
  | "limited"
  | "failed"
  | "canceled";

export interface BatchItem {
  id: string;
  name: string;
  status: BatchStatus;
  flagCount: number;
  data?: PartialPage;
  photo?: string;
  error?: string;
}

export function isFinished(status: BatchStatus): boolean {
  return status === "done" || status === "rejected";
}

function lastWith(list: BatchItem[], status: BatchStatus): BatchItem | null {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i].status === status) return list[i];
  }
  return null;
}

// The page on screen: the earliest one still streaming, so there is always
// something moving, and once the queue drains the last one that produced a
// table. A rejected page is only landed on when nothing else came back, since
// finishing a batch staring at the one image that failed reads as a broken run.
function focusTarget(list: BatchItem[]): BatchItem | null {
  const reading = list.find((item) => item.status === "reading");
  if (reading) return reading;
  return lastWith(list, "done") ?? lastWith(list, "rejected");
}

// Full-resolution photos are held only for the pages still streaming and the
// one on screen, so a large batch never keeps every image in memory at once.
// Everything else has already been saved as a session with a thumbnail.
function prunePhotos(list: BatchItem[]): BatchItem[] {
  const keep = new Set<string>();
  for (const item of list) {
    if (item.status === "reading") keep.add(item.id);
  }
  // the last good page is kept even while it is not on screen, because it is
  // where focus lands once the queue drains and its photo cannot be refetched
  const done = lastWith(list, "done");
  if (done) keep.add(done.id);
  const focus = focusTarget(list);
  if (focus) keep.add(focus.id);
  return list.map((item) =>
    item.photo && !keep.has(item.id) ? { ...item, photo: undefined } : item
  );
}

export function useBatch(
  onPageDone: (id: string, data: PartialPage, photo: string) => void
) {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  // held in refs so a new identity does not rebuild the queue runner
  const doneRef = useRef(onPageDone);
  useEffect(() => {
    doneRef.current = onPageDone;
  }, [onPageDone]);

  // read at the moment each page is sent, so swapping the key mid-run applies
  // to whatever has not gone out yet
  const { key } = useApiKey();
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const patch = useCallback((id: string, next: Partial<BatchItem>) => {
    setItems((list) =>
      prunePhotos(
        list.map((item) => (item.id === id ? { ...item, ...next } : item))
      )
    );
  }, []);

  const start = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || abortRef.current) return;

      const created: BatchItem[] = files.map((file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        status: "queued",
        flagCount: 0,
      }));
      setItems(created);
      setRunning(true);

      const controller = new AbortController();
      abortRef.current = controller;
      const { signal } = controller;
      // one 429 means the rest would fail the same way, so the queue stops
      // pulling work and leaves the remainder queued rather than failing them
      let limited = false;
      let cursor = 0;

      const runOne = async (id: string, file: File) => {
        let photo: string;
        try {
          photo = await prepareImage(file);
        } catch (error) {
          const why =
            error instanceof Error
              ? error.message
              : "Could not read this file.";
          patch(id, { status: "failed", error: `${why} ${LIMITS_HINT}` });
          return;
        }
        if (signal.aborted) return;
        patch(id, { status: "reading", photo });

        try {
          const data = await extractPage(photo, {
            signal,
            apiKey: keyRef.current,
            onPartial: (partial) => patch(id, { data: partial }),
          });
          if (isNotLabPage(data)) {
            patch(id, { status: "rejected", data });
            return;
          }
          const flagCount = verifyReagents(
            presentReagents(data.reagents)
          ).issues;
          patch(id, { status: "done", data, flagCount });
          doneRef.current(id, data, photo);
        } catch (error) {
          if (signal.aborted) return;
          const status =
            error instanceof ExtractionError ? error.status : undefined;
          if (status === 429) limited = true;
          patch(id, {
            status: status === 429 ? "limited" : "failed",
            error:
              error instanceof Error ? error.message : "Extraction failed.",
          });
        }
      };

      const lane = async () => {
        while (!signal.aborted && !limited && cursor < files.length) {
          const index = cursor;
          cursor += 1;
          await runOne(created[index].id, files[index]);
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, files.length) }, lane)
      );

      const stopped = signal.aborted;
      setItems((list) =>
        prunePhotos(
          list.map((item) =>
            item.status === "queued" || item.status === "reading"
              ? { ...item, status: stopped ? "canceled" : item.status }
              : item
          )
        )
      );
      setRunning(false);
      abortRef.current = null;
    },
    [patch]
  );

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setItems([]);
  }, []);

  const focus = useMemo(() => focusTarget(items), [items]);

  const counts = useMemo(() => {
    let finished = 0;
    let flagged = 0;
    let skipped = 0;
    for (const item of items) {
      if (isFinished(item.status)) finished += 1;
      if (item.status === "done" && item.flagCount > 0) flagged += 1;
      if (
        item.status === "rejected" ||
        item.status === "failed" ||
        item.status === "limited" ||
        item.status === "canceled"
      ) {
        skipped += 1;
      }
    }
    return { total: items.length, finished, flagged, skipped };
  }, [items]);

  return { items, running, focus, counts, start, cancel, reset };
}
