"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useObject } from "@ai-sdk/react";
import { pageSchema } from "@/lib/schema";
import { verifyReagents } from "@/lib/verify";
import {
  presentReagents,
  presentSteps,
  type PartialPage,
} from "@/lib/types";
import {
  buildSession,
  deleteSession,
  loadSessions,
  saveSession,
  type SavedSession,
} from "@/lib/sessions";
import { TopBar, type RunStatus } from "@/components/layout/TopBar";
import { Sidebar } from "@/components/layout/Sidebar";
import { DropZone } from "@/components/upload/DropZone";
import { Dashboard } from "@/components/dashboard/Dashboard";

export default function Home() {
  const [photo, setPhoto] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [viewing, setViewing] = useState<SavedSession | null>(null);
  const [runCount, setRunCount] = useState(0);
  const runId = useRef<string | null>(null);
  const wasLoading = useRef(false);

  const { object, submit, isLoading, error } = useObject({
    api: "/api/extract",
    schema: pageSchema,
  });

  useEffect(() => {
    setSessions(loadSessions());
  }, []);

  const live = viewing == null;
  const data = (live ? object : viewing.data) as PartialPage | undefined;

  const reagents = useMemo(() => presentReagents(data?.reagents), [data?.reagents]);
  const steps = useMemo(() => presentSteps(data?.procedure), [data?.procedure]);
  const summary = useMemo(() => verifyReagents(reagents), [reagents]);

  const moleculeNames = useMemo(
    () =>
      reagents
        .map((r) => r.lookup_name ?? r.name)
        .filter((n): n is string => typeof n === "string" && n.length > 2),
    [reagents]
  );

  // persist a finished live run into the session list
  useEffect(() => {
    if (wasLoading.current && !isLoading && object && runId.current && photo) {
      buildSession(runId.current, object as PartialPage, photo).then(
        (session) => setSessions(saveSession(session))
      );
    }
    wasLoading.current = isLoading;
  }, [isLoading, object, photo]);

  const started = photo != null || viewing != null;
  const streaming = live && isLoading;
  const status: RunStatus = !started
    ? "idle"
    : streaming
      ? "reading"
      : live
        ? "done"
        : "saved";

  const handleImage = (dataUrl: string) => {
    setViewing(null);
    setPhoto(dataUrl);
    setRunCount((n) => n + 1);
    runId.current = crypto.randomUUID();
    submit({ image: dataUrl });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        status={status}
        sampleId={data?.page?.sample_id}
        date={data?.page?.date}
      />

      <div className="flex flex-1">
        <Sidebar
          sessions={sessions}
          activeId={viewing?.id ?? null}
          onSelect={setViewing}
          onDelete={(id) => {
            setSessions(deleteSession(id));
            if (viewing?.id === id) setViewing(null);
          }}
          onNew={() => setViewing(null)}
        />

        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">
          {live ? (
            <DropZone
              onImage={handleImage}
              compact={started}
              disabled={isLoading}
            />
          ) : (
            <button
              onClick={() => setViewing(null)}
              className="rounded-lg border border-border bg-card px-3 py-2 text-[13px] text-muted transition-colors hover:border-accent/50"
            >
              ← Back to live extraction
            </button>
          )}

          {live && error && (
            <p className="mt-4 rounded-lg border border-accent/40 bg-accent-soft px-4 py-3 text-sm text-accent">
              {error.message || "Extraction failed. Try again."}
            </p>
          )}

          {started && (
            <Dashboard
              page={data?.page}
              reagents={reagents}
              steps={steps}
              summary={summary}
              moleculeNames={moleculeNames}
              moleculeKey={viewing?.id ?? `live-${runCount}`}
              streaming={streaming}
              photo={live ? photo : (viewing.thumbnail ?? null)}
            />
          )}
        </main>
      </div>

      <footer className="border-t border-border">
        <div className="px-4 py-3 text-xs text-muted sm:px-6">
          Values are transcribed as written, never corrected. Flags mean the
          arithmetic or the handwriting deserves a second look.
        </div>
      </footer>
    </div>
  );
}
