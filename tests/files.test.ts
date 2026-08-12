import { describe, expect, it } from "vitest";
import {
  encodedLength,
  fileProblem,
  LIMITS_HINT,
  MAX_DATA_URL_CHARS,
  MAX_INPUT_BYTES,
  looksLikeImage,
  problemText,
  willResize,
} from "@/lib/files";

// prepareImage itself needs a canvas and is covered by the batch tests through
// a stub. What is worth pinning here is the arithmetic around it: which files
// are turned away, and which ones the drop zone promises to shrink.

// only .type and .size are read, and building a real 30MB File to check the
// size branch would cost more than the test is worth
function file(type: string, size: number): File {
  return { name: "page.jpg", type, size } as File;
}

// the largest file whose encoding still fits the budget exactly
const LARGEST_FITTING = 3145680;
const MAX_EDGE = 2576;

describe("fileProblem", () => {
  it("passes an ordinary photo", () => {
    expect(fileProblem(file("image/jpeg", 2 * 1024 * 1024))).toBeNull();
    expect(fileProblem(file("image/png", 500))).toBeNull();
    expect(fileProblem(file("image/webp", 500))).toBeNull();
  });

  it("names the format as the problem", () => {
    expect(fileProblem(file("image/heic", 500))).toBe("type");
    expect(fileProblem(file("image/gif", 500))).toBe("type");
    expect(fileProblem(file("application/pdf", 500))).toBe("type");
    expect(fileProblem(file("", 500))).toBe("type");
  });

  it("names the size as the problem past the decoder limit", () => {
    expect(fileProblem(file("image/jpeg", MAX_INPUT_BYTES))).toBeNull();
    expect(fileProblem(file("image/jpeg", MAX_INPUT_BYTES + 1))).toBe("size");
  });

  it("reports the format first when a file is both", () => {
    // "over 30MB" would send someone off to compress a file we were never
    // going to read
    expect(fileProblem(file("image/heic", MAX_INPUT_BYTES * 2))).toBe("type");
  });
});

describe("problemText and LIMITS_HINT", () => {
  it("says what is accepted rather than only that this was not", () => {
    expect(problemText("type")).toContain("JPEG");
    expect(problemText("size")).toContain("30MB");
    expect(LIMITS_HINT).toContain("30MB");
    expect(LIMITS_HINT).toContain("resized");
  });
});

describe("willResize", () => {
  it("promises nothing for a file that will not be sent at all", () => {
    expect(willResize(file("image/heic", 500), 9000)).toBe(false);
    expect(willResize(file("image/jpeg", MAX_INPUT_BYTES + 1), 9000)).toBe(
      false
    );
  });

  it("is quiet about a photo already inside both limits", () => {
    expect(willResize(file("image/jpeg", 800_000), 1800)).toBe(false);
    expect(willResize(file("image/jpeg", 800_000))).toBe(false);
  });

  it("warns on the encoded size, at the exact character the budget is", () => {
    expect(encodedLength(LARGEST_FITTING)).toBe(MAX_DATA_URL_CHARS);
    expect(willResize(file("image/jpeg", LARGEST_FITTING))).toBe(false);
    expect(willResize(file("image/jpeg", LARGEST_FITTING + 1))).toBe(true);
  });

  it("warns on resolution once the long edge passes what the API reads", () => {
    expect(willResize(file("image/jpeg", 500_000), MAX_EDGE)).toBe(false);
    expect(willResize(file("image/jpeg", 500_000), MAX_EDGE + 1)).toBe(true);
  });

  it("cannot predict the resolution reason without a decoded edge", () => {
    // the drop zone only knows the long edge once it has a preview, so a small
    // file of unknown size on screen is reported as sent untouched
    expect(willResize(file("image/jpeg", 500_000))).toBe(false);
  });
});

describe("looksLikeImage", () => {
  it("keeps anything calling itself an image, so a folder walk can explain itself", () => {
    expect(looksLikeImage(file("image/heic", 10))).toBe(true);
    expect(looksLikeImage(file("image/jpeg", 10))).toBe(true);
  });

  it("drops the rest quietly", () => {
    expect(looksLikeImage(file("text/plain", 10))).toBe(false);
    expect(looksLikeImage(file("", 10))).toBe(false);
  });
});
