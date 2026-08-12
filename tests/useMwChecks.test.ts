// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMwChecks } from "@/hooks/useMwChecks";
import type { PartialReagent } from "@/lib/types";

// Results are held per page. Keeping only the current page's would empty the
// panel on the way back, because the names are already marked looked up and
// never fetch again. That regression rendered fine and just looked wrong,
// which is exactly the kind nobody notices, so it is pinned here.

const { fetchMolecularWeight } = vi.hoisted(() => ({
  fetchMolecularWeight: vi.fn<(name: string) => Promise<number | null>>(),
}));

vi.mock("@/lib/pubchem", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/pubchem")>()),
  fetchMolecularWeight,
}));

const DEBOUNCE_MS = 600;

const benzoic: PartialReagent = { name: "benzoic acid", mw: 122.12 };
const borohydride: PartialReagent = { name: "sodium borohydride", mw: 47.83 };

const DB: Record<string, number> = {
  "benzoic acid": 122.12,
  "sodium borohydride": 37.84,
  "nickel(II) chloride": 129.6,
};

async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  fetchMolecularWeight.mockImplementation(async (name) => DB[name] ?? null);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("looking a page up", () => {
  it("waits out the debounce before spending a request", async () => {
    renderHook(() => useMwChecks([benzoic], "a"));
    expect(fetchMolecularWeight).not.toHaveBeenCalled();

    await settle();
    expect(fetchMolecularWeight).toHaveBeenCalledWith("benzoic acid");
  });

  it("reports a written MW that matches the database", async () => {
    const { result } = renderHook(() => useMwChecks([benzoic], "a"));
    await settle();

    expect(result.current).toEqual([
      {
        name: "benzoic acid",
        writtenMw: 122.12,
        dbMw: 122.12,
        expectedMw: 122.12,
        waters: 0,
        deviation: 0,
        status: "match",
      },
    ]);
  });

  it("reports the sample page's deliberate mismatch", async () => {
    const { result } = renderHook(() => useMwChecks([borohydride], "a"));
    await settle();

    expect(result.current[0].status).toBe("mismatch");
    expect(result.current[0].deviation).toBeCloseTo(0.264, 3);
  });

  it("skips a reagent with no name or no written MW", async () => {
    renderHook(() =>
      useMwChecks([{ name: "toluene" }, { mw: 92.14 }, {}], "a")
    );
    await settle();
    expect(fetchMolecularWeight).not.toHaveBeenCalled();
  });

  it("says nothing about a name the database does not know", async () => {
    const { result } = renderHook(() =>
      useMwChecks([{ name: "made up salt", mw: 100 }], "a")
    );
    await settle();
    expect(result.current).toEqual([]);
  });
});

describe("the three verdicts", () => {
  // match under half a percent, close under two, mismatch past that: a
  // rounded MW off the bottle should not read the same as a wrong one
  it.each([
    [122.12, "match"],
    [122.5, "match"],
    [123.4, "close"],
    [126, "mismatch"],
  ])("calls a written %s a %s", async (written, status) => {
    const { result } = renderHook(() =>
      useMwChecks([{ name: "benzoic acid", mw: written }], "a")
    );
    await settle();
    expect(result.current[0].status).toBe(status);
  });
});

describe("hydrates", () => {
  it("falls back to the anhydrous name and adds the water back on", async () => {
    const { result } = renderHook(() =>
      useMwChecks(
        [{ name: "nickel(II) chloride hexahydrate", mw: 237.69 }],
        "a"
      )
    );
    await settle();

    expect(fetchMolecularWeight).toHaveBeenCalledWith(
      "nickel(II) chloride hexahydrate"
    );
    expect(fetchMolecularWeight).toHaveBeenCalledWith("nickel(II) chloride");
    expect(result.current[0]).toMatchObject({
      dbMw: 129.6,
      waters: 6,
      status: "match",
    });
    expect(result.current[0].expectedMw).toBeCloseTo(237.69, 2);
  });

  it("tries the model's lookup name before stripping the one on the page", async () => {
    const { result } = renderHook(() =>
      useMwChecks(
        [
          {
            name: "NiCl2·6H2O",
            lookup_name: "nickel(II) chloride",
            mw: 237.69,
          },
        ],
        "a"
      )
    );
    await settle();
    expect(result.current[0].waters).toBe(6);
  });
});

describe("switching pages", () => {
  const reagentsA = [benzoic];
  const reagentsB = [borohydride];

  it("shows each page only its own results", async () => {
    const { result, rerender } = renderHook(
      ({ reagents, id }: { reagents: PartialReagent[]; id: string }) =>
        useMwChecks(reagents, id),
      { initialProps: { reagents: reagentsA, id: "a" } }
    );
    await settle();
    expect(result.current.map((c) => c.name)).toEqual(["benzoic acid"]);

    rerender({ reagents: reagentsB, id: "b" });
    await settle();
    expect(result.current.map((c) => c.name)).toEqual(["sodium borohydride"]);
  });

  it("still has the first page's results on the way back", async () => {
    const { result, rerender } = renderHook(
      ({ reagents, id }: { reagents: PartialReagent[]; id: string }) =>
        useMwChecks(reagents, id),
      { initialProps: { reagents: reagentsA, id: "a" } }
    );
    await settle();
    rerender({ reagents: reagentsB, id: "b" });
    await settle();

    rerender({ reagents: reagentsA, id: "a" });
    await settle();

    expect(result.current.map((c) => c.name)).toEqual(["benzoic acid"]);
  });

  it("does not look the same name up twice on one page", async () => {
    const { rerender } = renderHook(
      ({ reagents, id }: { reagents: PartialReagent[]; id: string }) =>
        useMwChecks(reagents, id),
      { initialProps: { reagents: reagentsA, id: "a" } }
    );
    await settle();
    expect(fetchMolecularWeight).toHaveBeenCalledTimes(1);

    rerender({ reagents: [...reagentsA], id: "a" });
    await settle();
    expect(fetchMolecularWeight).toHaveBeenCalledTimes(1);
  });

  it("hands back one empty list, not a new one each render", () => {
    const { result, rerender } = renderHook(() => useMwChecks([], "a"));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});

describe("a page still streaming", () => {
  it("looks up each row as it arrives, not all over again", async () => {
    const { result, rerender } = renderHook(
      ({ reagents }: { reagents: PartialReagent[] }) =>
        useMwChecks(reagents, "a"),
      { initialProps: { reagents: [benzoic] } }
    );
    await settle();

    rerender({ reagents: [benzoic, borohydride] });
    await settle();

    expect(fetchMolecularWeight).toHaveBeenCalledTimes(2);
    expect(result.current.map((c) => c.name).sort()).toEqual([
      "benzoic acid",
      "sodium borohydride",
    ]);
  });
});
