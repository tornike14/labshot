import { describe, expect, it } from "vitest";
import {
  isNotLabPage,
  presentReagents,
  presentSteps,
  type PartialPage,
} from "@/lib/types";

// A false positive here silently discards someone's page: the batch queue
// marks it rejected, no session is saved, and there is nothing to reopen.

describe("presentReagents and presentSteps", () => {
  it("drop the holes a partial stream leaves in an array", () => {
    expect(presentReagents([{ name: "a" }, null, undefined, { name: "b" }]))
      .toHaveLength(2);
    expect(presentSteps([null, { n: 1, text: "x" }, undefined])).toHaveLength(1);
  });

  it("treat a missing array as an empty one", () => {
    expect(presentReagents(undefined)).toEqual([]);
    expect(presentSteps(undefined)).toEqual([]);
  });
});

describe("isNotLabPage: the model said no", () => {
  it("rejects the page whatever else came back with it", () => {
    expect(isNotLabPage({ looks_like_lab_page: false })).toBe(true);
    expect(
      isNotLabPage({
        looks_like_lab_page: false,
        page: { title: "Groceries" },
        reagents: [{ name: "milk" }],
        procedure: [{ n: 1, text: "buy milk" }],
      })
    ).toBe(true);
  });
});

describe("isNotLabPage: the model said yes", () => {
  it("accepts the page even when nothing else arrived", () => {
    expect(isNotLabPage({ looks_like_lab_page: true })).toBe(false);
    expect(
      isNotLabPage({ looks_like_lab_page: true, reagents: [], procedure: [] })
    ).toBe(false);
  });
});

describe("isNotLabPage: the model said nothing", () => {
  it("rejects a page with nothing on it", () => {
    expect(isNotLabPage({})).toBe(true);
    expect(isNotLabPage({ page: {}, reagents: [], procedure: [] })).toBe(true);
  });

  it("rejects a page whose arrays hold only holes", () => {
    expect(isNotLabPage({ reagents: [null], procedure: [undefined] })).toBe(
      true
    );
  });

  // any one of these is enough to mean something was read off the page
  const kept: Array<[string, PartialPage]> = [
    ["one reagent", { reagents: [{ name: "K2CO3" }] }],
    ["one step", { procedure: [{ n: 1, text: "charge the flask" }] }],
    ["a title", { page: { title: "Suzuki coupling" } }],
    ["a sample id", { page: { sample_id: "TN-201" } }],
    ["a date", { page: { date: "2026-07-14" } }],
    ["an aim", { page: { aim: "5 mmol scale test" } }],
  ];

  it.each(kept)("keeps a page that has %s", (_what, page) => {
    expect(isNotLabPage(page)).toBe(false);
  });

  it("does not count an empty string as a header field", () => {
    expect(
      isNotLabPage({ page: { title: "", sample_id: "", date: "", aim: "" } })
    ).toBe(true);
  });

  it("keeps a reagent row that arrived with no fields on it yet", () => {
    // mid-stream this is a row that exists but has not filled in; on a
    // finished extraction it still means the model found a table
    expect(isNotLabPage({ reagents: [{}] })).toBe(false);
  });
});
