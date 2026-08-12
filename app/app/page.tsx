"use client";

import { useCallback, useMemo, useState } from "react";
import { verifyReagents } from "@/lib/verify";
import {
  presentReagents,
  presentSteps,
  type PartialPage,
} from "@/lib/types";
import { buildSession, type SavedSession } from "@/lib/sessions";
import { useSessions } from "@/hooks/useSessions";
import { useBatch } from "@/hooks/useBatch";
import { useApiKey } from "@/hooks/useApiKey";
import { BATCH_LIMIT } from "@/lib/files";
import { ApiKeyDialog } from "@/components/settings/ApiKeyDialog";
import { TopBar, type RunStatus } from "@/components/layout/TopBar";
import { Sidebar } from "@/components/layout/Sidebar";
import { DropZone } from "@/components/upload/DropZone";
import { BatchProgress } from "@/components/upload/BatchProgress";
import { Dashboard } from "@/components/dashboard/Dashboard";

export default function Home() {
  const [viewing, setViewing] = useState<SavedSession | null>(null);
  const [keyDialog, setKeyDialog] = useState(false);
  const { sessions, save, remove } = useSessions();
  const { key: ownKey } = useApiKey();

  // every page that finishes becomes a session as soon as it is done, so the
  // sidebar fills up during the run and doubles as the review queue
  const keep = useCallback(
    (id: string, data: PartialPage, photo: string) => {
      buildSession(id, data, photo).then(save);
    },
    [save]
  );

  const batch = useBatch(keep);

  const live = viewing == null;
  const current = batch.focus;
  const data = (live ? current?.data : viewing.data) as PartialPage | undefined;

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

  const started = batch.items.length > 0 || viewing != null;
  const streaming =
    live && (current?.status === "reading" || (batch.running && current == null));
  const status: RunStatus = !started
    ? "idle"
    : streaming
      ? "reading"
      : live
        ? "done"
        : "saved";

  // a clean single page keeps the strip out of the way, but anything that went
  // wrong has to be visible even when it was the only file
  const showProgress =
    batch.items.length > 1 ||
    batch.items.some(
      (i) =>
        i.status === "failed" ||
        i.status === "limited" ||
        i.status === "canceled"
    );

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        status={status}
        sampleId={data?.page?.sample_id}
        date={data?.page?.date}
        ownKey={ownKey}
        onEditKey={() => setKeyDialog(true)}
      />

      <div className="flex flex-1">
        <Sidebar
          sessions={sessions}
          activeId={viewing?.id ?? null}
          onSelect={setViewing}
          onDelete={(id) => {
            remove(id);
            if (viewing?.id === id) setViewing(null);
          }}
          onNew={() => {
            setViewing(null);
            batch.reset();
          }}
        />

        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">
          {live ? (
            <>
              <DropZone
                onStart={batch.start}
                busy={batch.running}
                compact={started}
                limit={ownKey ? 0 : BATCH_LIMIT}
              />
              {showProgress && (
                <BatchProgress
                  items={batch.items}
                  counts={batch.counts}
                  running={batch.running}
                  onCancel={batch.cancel}
                  hasOwnKey={ownKey != null}
                  onUseOwnKey={() => setKeyDialog(true)}
                />
              )}
            </>
          ) : (
            <>
              <button
                onClick={() => setViewing(null)}
                className="rounded-lg border border-border bg-card px-3 py-2 text-[13px] text-muted transition-colors hover:border-accent/50"
              >
                ← Back to live extraction
              </button>
              {/* reviewing a finished page mid-run must not hide the run;
                  the strip stays so progress and Stop remain in reach */}
              {batch.running && (
                <BatchProgress
                  items={batch.items}
                  counts={batch.counts}
                  running={batch.running}
                  onCancel={batch.cancel}
                  hasOwnKey={ownKey != null}
                  onUseOwnKey={() => setKeyDialog(true)}
                />
              )}
            </>
          )}

          {started && (
            <Dashboard
              pageId={viewing?.id ?? current?.id ?? "live"}
              page={data?.page}
              reagents={reagents}
              steps={steps}
              summary={summary}
              moleculeNames={moleculeNames}
              streaming={streaming}
              photo={live ? (current?.photo ?? null) : (viewing.thumbnail ?? null)}
              data={data}
              reviewPhoto={live ? (current?.photo ?? null) : null}
            />
          )}
        </main>
      </div>

      {keyDialog && <ApiKeyDialog onClose={() => setKeyDialog(false)} />}

      <footer className="border-t border-border">
        <div className="px-4 py-3 text-xs text-muted sm:px-6">
          Values are transcribed as written, never corrected. Flags mean the
          arithmetic or the handwriting deserves a second look.
        </div>
      </footer>
    </div>
  );
}
