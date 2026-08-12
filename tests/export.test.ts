import { describe, expect, it } from "vitest";
import { exportFilename, toCsv, toJson } from "@/lib/export";
import type { MwCheck } from "@/hooks/useMwChecks";
import type { PartialPage, PartialReagent } from "@/lib/types";
import { verifyReagents } from "@/lib/verify";

// An export is the only thing that leaves the app, so its shape is a promise
// to whatever a reader pipes it into. download() is a DOM click and is not here.

const reagents: PartialReagent[] = [
  { name: "benzoic acid", mw: 122.12, equiv: 1, mmol: 4, mass_g: 0.488 },
  { name: "EDC.HCl", mw: 191.7, equiv: 1.2, mmol: 4.8, mass_g: 2.92 },
  { name: "dichloromethane", mw: 84.93, mass_g: 20 },
];

const page: PartialPage["page"] = {
  date: "2026-07-18",
  sample_id: "TN-202",
  title: "Amide coupling",
};

const mwChecks: MwCheck[] = [
  {
    name: "benzoic acid",
    writtenMw: 122.12,
    dbMw: 122.12,
    expectedMw: 122.12,
    waters: 0,
    deviation: 0,
    status: "match",
  },
];

const input = {
  page,
  reagents,
  steps: [{ n: 1, text: "Dissolve benzoic acid in DCM." }],
  summary: verifyReagents(reagents),
  mwChecks,
};

describe("toCsv", () => {
  const lines = toCsv(input).split("\n");

  it("has one header row and one row per reagent", () => {
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe(
      "name,mw_g_mol,equiv,mmol,mass_g,mass_status,expected_mass_g,equiv_outlier,db_mw_status,db_mw_expected,low_confidence_fields"
    );
  });

  it("carries the verdict next to the number it is about", () => {
    expect(lines[1]).toBe(
      "benzoic acid,122.12,1,4,0.488,pass,0.4885,false,match,122.12,"
    );
    expect(lines[2]).toContain(",fail,");
  });

  it("leaves an unverifiable row visibly unchecked rather than blank", () => {
    expect(lines[3]).toBe(
      "dichloromethane,84.93,,,20,unchecked,,false,,,"
    );
  });

  it("quotes a field that would otherwise break the row", () => {
    const awkward: PartialReagent[] = [
      { name: 'Pd(OAc)2, "the good one"', mw: 224.51 },
    ];
    const csv = toCsv({
      ...input,
      reagents: awkward,
      summary: verifyReagents(awkward),
    });
    expect(csv.split("\n")[1].startsWith('"Pd(OAc)2, ""the good one"""')).toBe(
      true
    );
  });

  it("joins the low confidence fields into one cell", () => {
    const unsure: PartialReagent[] = [
      { name: "x", mw: 100, low_confidence: ["mw", "mass_g"] },
    ];
    const csv = toCsv({
      ...input,
      reagents: unsure,
      summary: verifyReagents(unsure),
    });
    expect(csv.split("\n")[1].endsWith("mw; mass_g")).toBe(true);
  });
});

describe("toJson", () => {
  const parsed = JSON.parse(toJson(input));

  it("stamps when it was taken", () => {
    expect(Date.parse(parsed.exported_at)).not.toBeNaN();
  });

  it("keeps the page header as it was read", () => {
    expect(parsed.page).toEqual(page);
    expect(parsed.procedure).toEqual(input.steps);
  });

  it("hangs the checks off the reagent they belong to", () => {
    expect(parsed.reagents[1]).toMatchObject({
      name: "EDC.HCl",
      mass_g: 2.92,
      checks: {
        mass_status: "fail",
        equiv_outlier: false,
        low_confidence_fields: [],
      },
    });
    expect(parsed.reagents[1].checks.expected_mass_g).toBeCloseTo(0.92, 2);
  });

  it("says null for a database check that was never made", () => {
    expect(parsed.reagents[0].checks.db_mw).toMatchObject({
      status: "match",
      database_value: 122.12,
    });
    expect(parsed.reagents[1].checks.db_mw).toBeNull();
    expect(parsed.reagents[2].checks.db_mw).toBeNull();
  });

  it("reports the same counts the dashboard shows", () => {
    expect(parsed.summary).toEqual({
      rows_checked: 2,
      rows_passed: 1,
      rows_flagged: 1,
    });
  });

  it("survives a page that produced nothing", () => {
    const empty = JSON.parse(
      toJson({
        page: undefined,
        reagents: [],
        steps: [],
        summary: verifyReagents([]),
        mwChecks: [],
      })
    );
    expect(empty.page).toEqual({});
    expect(empty.reagents).toEqual([]);
  });
});

describe("exportFilename", () => {
  it("prefers the sample id", () => {
    expect(exportFilename(page, "csv")).toBe("labshot-tn-202.csv");
  });

  it("falls back to the title, then to a placeholder", () => {
    expect(exportFilename({ title: "Amide coupling" }, "json")).toBe(
      "labshot-amide-coupling.json"
    );
    expect(exportFilename({}, "json")).toBe("labshot-page.json");
    expect(exportFilename(undefined, "json")).toBe("labshot-page.json");
  });

  it("reduces anything else to one dash and trims the ends", () => {
    expect(exportFilename({ sample_id: "  TN 201 / b  " }, "csv")).toBe(
      "labshot-tn-201-b.csv"
    );
  });

  it("does not produce a bare dash from a title of pure punctuation", () => {
    expect(exportFilename({ title: "///" }, "csv")).toBe("labshot-page.csv");
  });
});
