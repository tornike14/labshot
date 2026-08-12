import { describe, expect, it } from "vitest";
import { disambiguateTitle } from "@/lib/sessions";

// Pages from one experiment carry the same heading, so a batch of them would
// fill the sidebar with identical rows. The rest of lib/sessions is
// localStorage and canvas and belongs with the browser.

describe("disambiguateTitle", () => {
  it("leaves a title that nothing else has taken", () => {
    expect(disambiguateTitle("Suzuki coupling", [])).toBe("Suzuki coupling");
    expect(disambiguateTitle("Suzuki coupling", ["Amide coupling"])).toBe(
      "Suzuki coupling"
    );
  });

  it("suffixes the second page of the same experiment", () => {
    expect(disambiguateTitle("Suzuki coupling", ["Suzuki coupling"])).toBe(
      "Suzuki coupling p2"
    );
  });

  it("keeps counting past the second", () => {
    const taken = ["Suzuki coupling", "Suzuki coupling p2"];
    expect(disambiguateTitle("Suzuki coupling", taken)).toBe(
      "Suzuki coupling p3"
    );
    expect(
      disambiguateTitle("Suzuki coupling", [...taken, "Suzuki coupling p3"])
    ).toBe("Suzuki coupling p4");
  });

  it("fills a gap left by a deleted page", () => {
    expect(
      disambiguateTitle("Suzuki coupling", [
        "Suzuki coupling",
        "Suzuki coupling p3",
      ])
    ).toBe("Suzuki coupling p2");
  });

  it("does not treat a longer title as the same one", () => {
    expect(disambiguateTitle("Suzuki", ["Suzuki coupling"])).toBe("Suzuki");
  });

  it("suffixes a title that is already suffixed rather than reading it", () => {
    // saving "X p2" twice gives "X p2 p2", which is ugly but honest; it never
    // silently overwrites the row already there
    expect(disambiguateTitle("Suzuki p2", ["Suzuki p2"])).toBe("Suzuki p2 p2");
  });
});
