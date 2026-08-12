import { describe, expect, it } from "vitest";
import { isNotLabPage, presentReagents, presentSteps } from "@/lib/types";
import type { PartialPage } from "@/lib/types";
import { verifyReagents } from "@/lib/verify";
import prep01 from "./fixtures/prep-01-clean.json";
import prep02 from "./fixtures/prep-02-mass-error.json";
import prep03 from "./fixtures/prep-03-wrong-mw.json";
import prep04 from "./fixtures/prep-04-equiv-outlier.json";

// samples/README.md says in prose what each prep sheet is supposed to do to
// the verification layer. This file makes those rows executable, so a change
// in the thresholds that quietly rewrites what a sample demonstrates fails
// here instead of being found by someone trying the app.
//
// The fixtures are the four sheets transcribed field for field, not the
// output of a live extraction run. The pages are typed rather than
// handwritten, so what the model returns should be exactly this, but the
// transcription has not been checked against a real call. They carry only the
// fields verification reads: lookup_name is left out, since the only thing
// that uses it is the PubChem check and that is a network path.

const summarise = (page: PartialPage) =>
  verifyReagents(presentReagents(page.reagents));

describe("prep-01-clean: the baseline", () => {
  const page = prep01 as PartialPage;

  it("is five reagent rows and six steps", () => {
    expect(presentReagents(page.reagents)).toHaveLength(5);
    expect(presentSteps(page.procedure)).toHaveLength(6);
  });

  it("flags nothing, and counts four rows because toluene has no mmol", () => {
    expect(summarise(page)).toMatchObject({
      checked: 4,
      passed: 4,
      issues: 0,
    });
  });

  it("is accepted as a lab page", () => {
    expect(isNotLabPage(page)).toBe(false);
  });
});

describe("prep-02-mass-error: arithmetic", () => {
  const page = prep02 as PartialPage;
  const summary = summarise(page);

  it("fails the EDC.HCl mass cell and nothing else", () => {
    expect(summary.rows.map((r) => r.massStatus)).toEqual([
      "pass",
      "fail",
      "pass",
      "pass",
      "unchecked",
    ]);
  });

  it("is off by roughly 2 g, the written 2.920 against about 0.920", () => {
    expect(summary.rows[1].expectedMass).toBeCloseTo(0.92, 2);
    expect(summary.rows[1].massDeviation).toBeGreaterThan(2);
  });

  it("trips only the mass check, so equivalents stay clean", () => {
    expect(summary.rows.some((r) => r.equivOutlier)).toBe(false);
    expect(summary).toMatchObject({ checked: 4, passed: 3, issues: 1 });
  });
});

describe("prep-03-wrong-mw: database", () => {
  const page = prep03 as PartialPage;
  const summary = summarise(page);

  // The one the README warns looks wrong and is not. Sodium borohydride is
  // written as 47.83 where PubChem gives 37.84, but the row is arithmetically
  // self-consistent, so the arithmetic layer has nothing to say. The mismatch
  // surfaces in the verification rail, which needs a PubChem call.
  it("shows zero arithmetic flags despite the wrong MW", () => {
    expect(summary).toMatchObject({ checked: 2, passed: 2, issues: 0 });
  });

  it("is self-consistent on every row it can check", () => {
    expect(summary.rows.map((r) => r.massStatus)).toEqual([
      "pass",
      "pass",
      "unchecked",
    ]);
    expect(summary.rows.some((r) => r.equivOutlier)).toBe(false);
  });
});

describe("prep-04-equiv-outlier: arithmetic", () => {
  const page = prep04 as PartialPage;
  const summary = summarise(page);

  it("flags K3PO4 at 6 mmol per equivalent against a median of 4", () => {
    expect(summary.rows.map((r) => r.mmolPerEquiv)).toEqual([
      4, 4, 4, 6, undefined,
    ]);
    expect(summary.rows.map((r) => r.equivOutlier)).toEqual([
      false,
      false,
      false,
      true,
      false,
    ]);
  });

  it("passes every mass, so the outlier is the only finding", () => {
    expect(
      summary.rows.every((r) => r.massStatus !== "fail" && r.massStatus !== "warn")
    ).toBe(true);
    expect(summary).toMatchObject({ checked: 4, passed: 3, issues: 1 });
  });
});

describe("across the four sheets", () => {
  const pages = [prep01, prep02, prep03, prep04] as PartialPage[];

  it("each trips one check and only that check", () => {
    expect(pages.map((p) => summarise(p).issues)).toEqual([0, 1, 0, 1]);
  });

  it("none of them is rejected as not a lab page", () => {
    expect(pages.map(isNotLabPage)).toEqual([false, false, false, false]);
  });

  it("no reagent is marked low confidence, since none of this is handwritten", () => {
    expect(
      pages.flatMap((p) => summarise(p).rows).flatMap((r) => r.flaggedFields)
    ).toEqual([]);
  });

  // the README's note about why prep-01 and prep-04 land in the sidebar as
  // two rows rather than one
  it("prep-01 and prep-04 share a title", () => {
    expect(prep04.page.title).toBe(prep01.page.title);
    expect(prep04.page.sample_id).not.toBe(prep01.page.sample_id);
  });
});
