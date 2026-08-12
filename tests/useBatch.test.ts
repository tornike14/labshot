// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBatch, type BatchItem } from "@/hooks/useBatch";
import type { PartialPage } from "@/lib/types";

// The queue is the only stateful thing in the app. What matters is that it
// spends the shared key carefully: two at a time, stop on a 429 rather than
// hammering, drop the photos it no longer needs.

interface Call {
  image: string;
  options: { signal?: AbortSignal };
  resolve: (page: PartialPage) => void;
  reject: (error: unknown) => void;
}

const { calls } = vi.hoisted(() => ({ calls: [] as Call[] }));

vi.mock("@/lib/extractStream", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/extractStream")>();
  return {
    ...actual,
    // held open so the test decides when each page comes back, and wired to
    // the signal so cancel behaves the way a real fetch does
    extractPage: vi.fn(
      (image: string, options: { signal?: AbortSignal }) =>
        new Promise<PartialPage>((resolve, reject) => {
          calls.push({ image, options, resolve, reject });
          options.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError"))
          );
        })
    ),
  };
});

vi.mock("@/lib/files", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/files")>();
  return {
    ...actual,
    // the real one needs a canvas; only its output being one string per file
    // matters to the queue
    prepareImage: vi.fn(async (file: File) => `data:image/jpeg;base64,${file.name}`),
  };
});

const { ExtractionError } = await import("@/lib/extractStream");

function files(n: number): File[] {
  return Array.from({ length: n }, (_, i) => ({ name: `p${i}.jpg` }) as File);
}

const clean: PartialPage = {
  looks_like_lab_page: true,
  page: { title: "Suzuki coupling" },
  reagents: [{ name: "K2CO3", mw: 1000, equiv: 1, mmol: 20, mass_g: 20 }],
  procedure: [{ n: 1, text: "charge the flask" }],
};

const flagged: PartialPage = {
  ...clean,
  reagents: [{ name: "K2CO3", mw: 1000, equiv: 1, mmol: 20, mass_g: 40 }],
};

const rejected: PartialPage = { looks_like_lab_page: false, reagents: [] };

const statuses = (items: BatchItem[]) => items.map((i) => i.status);
const withPhotos = (items: BatchItem[]) => items.filter((i) => i.photo).length;

beforeEach(() => {
  calls.length = 0;
});

afterEach(() => {
  vi.clearAllMocks();
});

async function startBatch(count: number, onDone = vi.fn()) {
  const hook = renderHook(() => useBatch(onDone));
  await act(async () => {
    void hook.result.current.start(files(count));
  });
  return { ...hook, onDone };
}

describe("concurrency", () => {
  it("keeps two pages in flight and no more", async () => {
    const { result } = await startBatch(4);

    await waitFor(() => expect(calls).toHaveLength(2));
    expect(statuses(result.current.items)).toEqual([
      "reading",
      "reading",
      "queued",
      "queued",
    ]);

    await act(async () => calls[0].resolve(clean));
    await waitFor(() => expect(calls).toHaveLength(3));
    expect(statuses(result.current.items)).toEqual([
      "done",
      "reading",
      "reading",
      "queued",
    ]);

    await act(async () => calls[1].resolve(clean));
    await waitFor(() => expect(calls).toHaveLength(4));
    expect(statuses(result.current.items)).toEqual([
      "done",
      "done",
      "reading",
      "reading",
    ]);
  });

  it("does not start more lanes than there are files", async () => {
    await startBatch(1);
    await waitFor(() => expect(calls).toHaveLength(1));
  });

  it("hands each page back once it is done", async () => {
    const { result, onDone } = await startBatch(2);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => calls[0].resolve(clean));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][1]).toEqual(clean);
    expect(onDone.mock.calls[0][2]).toBe("data:image/jpeg;base64,p0.jpg");
    expect(onDone.mock.calls[0][0]).toBe(result.current.items[0].id);
  });

  it("counts the flags on each page as it lands", async () => {
    const { result } = await startBatch(2);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => calls[0].resolve(flagged));
    await act(async () => calls[1].resolve(clean));

    expect(result.current.items.map((i) => i.flagCount)).toEqual([1, 0]);
    expect(result.current.counts).toEqual({
      total: 2,
      finished: 2,
      flagged: 1,
      skipped: 0,
    });
  });
});

describe("a page that was not a lab page", () => {
  it("is marked rejected and never saved", async () => {
    const { result, onDone } = await startBatch(2);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => calls[0].resolve(rejected));

    expect(result.current.items[0].status).toBe("rejected");
    expect(onDone).not.toHaveBeenCalled();
    expect(result.current.counts.skipped).toBe(1);
  });

  it("is not what the queue lands on if anything else came back", async () => {
    const { result } = await startBatch(2);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => calls[0].resolve(rejected));
    await act(async () => calls[1].resolve(clean));

    expect(result.current.focus?.name).toBe("p1.jpg");
  });
});

describe("cancel", () => {
  it("leaves everything unfinished marked canceled", async () => {
    const { result } = await startBatch(4);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => calls[0].resolve(clean));
    await waitFor(() => expect(calls).toHaveLength(3));

    await act(async () => {
      result.current.cancel();
    });

    await waitFor(() => expect(result.current.running).toBe(false));
    expect(statuses(result.current.items)).toEqual([
      "done",
      "canceled",
      "canceled",
      "canceled",
    ]);
  });

  it("stops pulling new work off the queue", async () => {
    const { result } = await startBatch(4);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => {
      result.current.cancel();
    });
    await waitFor(() => expect(result.current.running).toBe(false));

    expect(calls).toHaveLength(2);
  });
});

describe("a 429", () => {
  it("stops the run and leaves the rest queued rather than failing them", async () => {
    const { result } = await startBatch(4);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () =>
      calls[0].reject(new ExtractionError("Rate limit exceeded.", 429))
    );
    await act(async () => calls[1].resolve(clean));
    await waitFor(() => expect(result.current.running).toBe(false));

    expect(statuses(result.current.items)).toEqual([
      "limited",
      "done",
      "queued",
      "queued",
    ]);
    expect(calls).toHaveLength(2);
  });

  it("keeps the message the route sent", async () => {
    const { result } = await startBatch(1);
    await waitFor(() => expect(calls).toHaveLength(1));

    await act(async () =>
      calls[0].reject(new ExtractionError("Rate limit exceeded.", 429))
    );

    expect(result.current.items[0].error).toBe("Rate limit exceeded.");
  });

  it("does not stop the run for an ordinary failure", async () => {
    const { result } = await startBatch(4);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => calls[0].reject(new Error("The model gave up.")));
    await waitFor(() => expect(calls).toHaveLength(3));

    expect(result.current.items[0].status).toBe("failed");
    expect(result.current.items[0].error).toBe("The model gave up.");
  });
});

describe("photo pruning", () => {
  it("never holds more than the three it needs", async () => {
    const { result } = await startBatch(4);
    const seen: number[] = [];

    for (let i = 0; i < 4; i += 1) {
      await waitFor(() => expect(calls.length).toBeGreaterThan(i));
      seen.push(withPhotos(result.current.items));
      await act(async () => calls[i].resolve(clean));
      seen.push(withPhotos(result.current.items));
    }

    await waitFor(() => expect(result.current.running).toBe(false));
    expect(Math.max(...seen)).toBeLessThanOrEqual(3);
  });

  it("keeps the last good page, which is where focus lands", async () => {
    const { result } = await startBatch(4);

    for (let i = 0; i < 4; i += 1) {
      await waitFor(() => expect(calls.length).toBeGreaterThan(i));
      await act(async () => calls[i].resolve(clean));
    }
    await waitFor(() => expect(result.current.running).toBe(false));

    expect(withPhotos(result.current.items)).toBe(1);
    expect(result.current.items[3].photo).toBeDefined();
    expect(result.current.focus?.name).toBe("p3.jpg");
  });
});

describe("start and reset", () => {
  it("ignores an empty drop", async () => {
    const { result } = await startBatch(0);
    expect(result.current.items).toEqual([]);
    expect(result.current.running).toBe(false);
  });

  it("will not start a second run over a live one", async () => {
    const { result } = await startBatch(2);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => {
      void result.current.start(files(3));
    });

    expect(result.current.items).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  it("clears the queue", async () => {
    const { result } = await startBatch(2);
    await waitFor(() => expect(calls).toHaveLength(2));

    await act(async () => {
      result.current.reset();
    });

    expect(result.current.items).toEqual([]);
  });
});
