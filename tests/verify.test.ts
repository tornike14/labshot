import { describe, expect, it } from "vitest";
import { fieldStatus, verifyReagents, type RowCheck } from "@/lib/verify";
import type { PartialReagent } from "@/lib/types";

// MW is 1000 throughout so expected mass in grams equals mmol, and a
// deviation can be read straight off the numbers in the test rather than
// worked out. Ratios are picked so the boundary cases land on the exact
// double the thresholds are written as: 1/100 is 0.01 and 1/20 is 0.05, while
// 1.01 - 1 and 1.05 - 1 are both a hair over.
const MW = 1000;

function row(over: Partial<PartialReagent> = {}): PartialReagent {
  return { name: "reagent", mw: MW, ...over };
}

function only(reagent: PartialReagent): RowCheck {
  return verifyReagents([reagent]).rows[0];
}

describe("mass thresholds", () => {
  it("passes under one percent", () => {
    const check = only(row({ mmol: 100, mass_g: 100.9 }));
    expect(check.massStatus).toBe("pass");
    expect(check.expectedMass).toBe(100);
    expect(check.massDeviation).toBeCloseTo(0.009, 6);
  });

  it("warns at exactly one percent", () => {
    // pass is a strict <, so the boundary itself is already a warning
    expect(only(row({ mmol: 100, mass_g: 101 })).massDeviation).toBe(0.01);
    expect(only(row({ mmol: 100, mass_g: 101 })).massStatus).toBe("warn");
  });

  it("warns at exactly five percent", () => {
    expect(only(row({ mmol: 20, mass_g: 21 })).massDeviation).toBe(0.05);
    expect(only(row({ mmol: 20, mass_g: 21 })).massStatus).toBe("warn");
  });

  it("fails past five percent", () => {
    const check = only(row({ mmol: 20, mass_g: 22 }));
    expect(check.massStatus).toBe("fail");
    expect(check.massDeviation).toBeCloseTo(0.1, 6);
  });

  it("measures the deviation in either direction", () => {
    expect(only(row({ mmol: 20, mass_g: 19 })).massDeviation).toBe(0.05);
    expect(only(row({ mmol: 20, mass_g: 18 })).massStatus).toBe("fail");
  });

  it("leaves a row unchecked when any of the three numbers is missing", () => {
    expect(only(row({ mmol: 5 })).massStatus).toBe("unchecked");
    expect(only(row({ mass_g: 5 })).massStatus).toBe("unchecked");
    expect(only({ name: "toluene", mmol: 5, mass_g: 5 }).massStatus).toBe(
      "unchecked"
    );
    expect(only(row({ mmol: 5 })).expectedMass).toBeUndefined();
  });

  it("leaves a row unchecked rather than dividing by a zero expectation", () => {
    expect(only(row({ mmol: 0, mass_g: 1 })).massStatus).toBe("unchecked");
    expect(only({ name: "x", mw: 0, mmol: 5, mass_g: 1 }).massStatus).toBe(
      "unchecked"
    );
  });
});

describe("equivalents outlier", () => {
  // one scale down the table: every row should show the same mmol per equiv
  const consistent = [
    row({ name: "a", equiv: 1, mmol: 20 }),
    row({ name: "b", equiv: 2, mmol: 40 }),
    row({ name: "c", equiv: 0.05, mmol: 1 }),
  ];

  it("flags nothing when every row sits on the same scale", () => {
    const { rows } = verifyReagents(consistent);
    expect(rows.map((r) => r.equivOutlier)).toEqual([false, false, false]);
    expect(rows.map((r) => r.mmolPerEquiv)).toEqual([20, 20, 20]);
  });

  it("flags the row whose ratio is off the median", () => {
    const { rows } = verifyReagents([
      ...consistent,
      row({ name: "d", equiv: 1, mmol: 30 }),
    ]);
    expect(rows.map((r) => r.equivOutlier)).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(rows[3].mmolPerEquiv).toBe(30);
  });

  it("tolerates five percent off the median but not more", () => {
    const at = verifyReagents([...consistent, row({ equiv: 1, mmol: 21 })]);
    expect(at.rows[3].equivOutlier).toBe(false);

    const past = verifyReagents([...consistent, row({ equiv: 1, mmol: 22 })]);
    expect(past.rows[3].equivOutlier).toBe(true);
  });

  it("uses the median, so one wild row cannot move the reference", () => {
    // a mean would be dragged to 45 by the last row and flag all four
    const { rows } = verifyReagents([
      ...consistent,
      row({ name: "wild", equiv: 1, mmol: 120 }),
    ]);
    expect(rows.map((r) => r.equivOutlier)).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });

  it("ignores rows with no ratio to compare", () => {
    const { rows } = verifyReagents([
      ...consistent,
      { name: "solvent", mw: 92.14, mass_g: 25 },
      row({ name: "zero equiv", equiv: 0, mmol: 5 }),
    ]);
    expect(rows[3].equivOutlier).toBe(false);
    expect(rows[3].mmolPerEquiv).toBeUndefined();
    expect(rows[4].equivOutlier).toBe(false);
    expect(rows[4].mmolPerEquiv).toBeUndefined();
  });

  it("flags nothing when there is only one row to go on", () => {
    expect(only(row({ equiv: 1, mmol: 20 })).equivOutlier).toBe(false);
  });
});

describe("low confidence fields", () => {
  it("carries the model's flags through", () => {
    expect(only(row({ low_confidence: ["mass_g", "mw"] })).flaggedFields).toEqual(
      ["mass_g", "mw"]
    );
  });

  it("drops the holes a partial stream leaves in the array", () => {
    const check = only(row({ low_confidence: ["mmol", undefined] }));
    expect(check.flaggedFields).toEqual(["mmol"]);
  });

  it("is an empty list when the model said nothing", () => {
    expect(only(row()).flaggedFields).toEqual([]);
  });
});

describe("the counting rule", () => {
  // The behaviour a reader sees as "4 of 5 rows check out": the solvent has no
  // mmol, so there is nothing to verify and nothing to report either.
  const table = [
    row({ name: "a", equiv: 1, mmol: 20, mass_g: 20 }),
    row({ name: "b", equiv: 2, mmol: 40, mass_g: 40 }),
    row({ name: "c", equiv: 1, mmol: 20, mass_g: 20 }),
    row({ name: "d", equiv: 1, mmol: 20, mass_g: 20 }),
    { name: "toluene", mw: 92.14, mass_g: 25 },
  ];

  it("does not count an unchecked row that has no issue", () => {
    const summary = verifyReagents(table);
    expect(summary.rows).toHaveLength(5);
    expect(summary.checked).toBe(4);
    expect(summary.passed).toBe(4);
    expect(summary.issues).toBe(0);
  });

  it("counts an unchecked row that carries an issue anyway", () => {
    // no mass to verify, but the model was unsure of what it read, and that
    // still needs a person to look at it
    const summary = verifyReagents([
      ...table.slice(0, 4),
      { name: "toluene", mw: 92.14, mass_g: 25, low_confidence: ["mass_g"] },
    ]);
    expect(summary.checked).toBe(5);
    expect(summary.passed).toBe(4);
    expect(summary.issues).toBe(1);
  });

  it("counts an unchecked row whose equivalents are the outlier", () => {
    const summary = verifyReagents([
      ...table.slice(0, 4),
      { name: "unweighed", equiv: 1, mmol: 60 },
    ]);
    expect(summary.rows[4].massStatus).toBe("unchecked");
    expect(summary.rows[4].equivOutlier).toBe(true);
    expect(summary.checked).toBe(5);
    expect(summary.issues).toBe(1);
  });

  it("treats a warning as an issue, not a pass", () => {
    const summary = verifyReagents([
      ...table.slice(0, 3),
      row({ name: "d", equiv: 1, mmol: 20, mass_g: 21 }),
    ]);
    expect(summary.rows[3].massStatus).toBe("warn");
    expect(summary.checked).toBe(4);
    expect(summary.passed).toBe(3);
    expect(summary.issues).toBe(1);
  });

  it("counts a passing row once, however many checks it survived", () => {
    const summary = verifyReagents([table[0]]);
    expect(summary).toMatchObject({ checked: 1, passed: 1, issues: 0 });
  });

  it("reports nothing for an empty table", () => {
    expect(verifyReagents([])).toEqual({
      rows: [],
      checked: 0,
      passed: 0,
      issues: 0,
    });
  });
});

describe("fieldStatus", () => {
  const passing = only(row({ equiv: 1, mmol: 20, mass_g: 20 }));

  it("is unchecked when there is no row yet", () => {
    expect(fieldStatus(undefined, "mass_g")).toBe("unchecked");
  });

  it("puts a low confidence flag ahead of every other verdict", () => {
    const flagged = only(
      row({ equiv: 1, mmol: 20, mass_g: 20, low_confidence: ["mass_g", "mw"] })
    );
    expect(flagged.massStatus).toBe("pass");
    expect(fieldStatus(flagged, "mass_g")).toBe("flagged");
    expect(fieldStatus(flagged, "mw")).toBe("flagged");
  });

  it("gives the mass cell the mass verdict", () => {
    expect(fieldStatus(passing, "mass_g")).toBe("pass");
    expect(fieldStatus(only(row({ mmol: 20, mass_g: 22 })), "mass_g")).toBe(
      "fail"
    );
    expect(fieldStatus(only(row({ mmol: 20 })), "mass_g")).toBe("unchecked");
  });

  it("warns on both equivalents cells when the ratio is the outlier", () => {
    const rows = verifyReagents([
      row({ equiv: 1, mmol: 20, mass_g: 20 }),
      row({ equiv: 1, mmol: 20, mass_g: 20 }),
      row({ equiv: 1, mmol: 60, mass_g: 60 }),
    ]).rows;
    expect(fieldStatus(rows[2], "equiv")).toBe("warn");
    expect(fieldStatus(rows[2], "mmol")).toBe("warn");
    expect(fieldStatus(rows[0], "equiv")).toBe("pass");
    expect(fieldStatus(rows[0], "mmol")).toBe("pass");
  });

  it("leaves the equivalents cells unchecked when there is no ratio", () => {
    const noRatio = only(row({ mmol: 20, mass_g: 20 }));
    expect(fieldStatus(noRatio, "equiv")).toBe("unchecked");
    expect(fieldStatus(noRatio, "mmol")).toBe("unchecked");
  });

  it("only vouches for the MW when the mass it produced checked out", () => {
    expect(fieldStatus(passing, "mw")).toBe("pass");
    expect(fieldStatus(only(row({ mmol: 20, mass_g: 21 })), "mw")).toBe(
      "unchecked"
    );
    expect(fieldStatus(only(row({ mmol: 20 })), "mw")).toBe("unchecked");
  });

  it("is unchecked for a column it knows nothing about", () => {
    expect(fieldStatus(passing, "name")).toBe("unchecked");
  });
});
