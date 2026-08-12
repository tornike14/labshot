import { describe, expect, it } from "vitest";
import { hydrateWaterCount, stripHydrate, WATER_MW } from "@/lib/pubchem";

// fetchMolecularWeight and fetchSdf are network and are deliberately not here.
// The parsing either side of them is what breaks silently: an uncounted water
// shifts the expected MW by 18 and reads as a database mismatch on a row that
// was written correctly.

const HYDRATES: Array<[name: string, waters: number, anhydrous: string]> = [
  ["La(NO3)3·6H2O", 6, "La(NO3)3"],
  ["sodium acetate.3H2O", 3, "sodium acetate"],
  ["CuSO4 x 5H2O", 5, "CuSO4"],
  ["CuSO4x5H2O", 5, "CuSO4"],
  ["MgSO4*7H2O", 7, "MgSO4"],
  ["Na2CO3·10H2O", 10, "Na2CO3"],
  ["ZnCl2 · 1H2O", 1, "ZnCl2"],
  ["nickel chloride hexahydrate", 6, "nickel chloride"],
  ["copper(II) sulfate pentahydrate", 5, "copper(II) sulfate"],
  ["sodium acetate trihydrate", 3, "sodium acetate"],
  ["cobalt nitrate Hexahydrate", 6, "cobalt nitrate"],
  ["oxalic acid dihydrate", 2, "oxalic acid"],
  ["La(NO3)3·6H2O  ", 6, "La(NO3)3"],
  // the x that ends the name is not the x that separates the hydrate
  ["Borax·10H2O", 10, "Borax"],
];

const ANHYDROUS = [
  "sodium chloride",
  "4-nitrobenzaldehyde",
  "Pd(OAc)2",
  "phenylboronic acid",
  "K2CO3",
  "water",
  "H2O",
];

describe("hydrateWaterCount", () => {
  it.each(HYDRATES)("counts %s as %i waters", (name, waters) => {
    expect(hydrateWaterCount(name)).toBe(waters);
  });

  it.each(ANHYDROUS)("counts no water in %s", (name) => {
    expect(hydrateWaterCount(name)).toBe(0);
  });

  it("only reads a suffix, not a water written mid-name", () => {
    expect(hydrateWaterCount("6H2O in the flask")).toBe(0);
  });
});

describe("stripHydrate", () => {
  it.each(HYDRATES)("turns %s into %s", (name, _waters, anhydrous) => {
    expect(stripHydrate(name)).toBe(anhydrous);
  });

  it.each(ANHYDROUS)("leaves %s alone", (name) => {
    expect(stripHydrate(name)).toBe(name);
  });

  it("is idempotent, so a stripped name survives a second pass", () => {
    expect(stripHydrate(stripHydrate("La(NO3)3·6H2O"))).toBe("La(NO3)3");
  });
});

describe("the two together", () => {
  // useMwChecks looks the stripped name up and adds the waters back on, so
  // the pair has to agree about where the hydrate suffix ends
  it.each(HYDRATES)(
    "%s strips to a name that no longer counts as a hydrate",
    (name) => {
      expect(hydrateWaterCount(stripHydrate(name))).toBe(0);
    }
  );

  it("reconstructs a written MW from the anhydrous value", () => {
    // nickel(II) chloride is 129.6 in PubChem, the hexahydrate 237.7
    const waters = hydrateWaterCount("nickel(II) chloride hexahydrate");
    expect(129.6 + waters * WATER_MW).toBeCloseTo(237.7, 1);
  });
});
