import { describe, expect, it } from "vitest";
import {
  asExtractionError,
  ExtractionError,
  redactKeys,
} from "@/lib/extractStream";

// A brought key is only worth the trust argument if it cannot leak out through
// the side channels: an error tooltip, a saved session, an export. redactKeys
// is the one thing standing between an Anthropic error message and the screen.

const KEY = "sk-ant-api03-AAAABBBBCCCCDDDDEEEEFFFF1234567890";

describe("redactKeys", () => {
  it("scrubs a key out of a message", () => {
    expect(redactKeys(`invalid x-api-key: ${KEY}`)).toBe(
      "invalid x-api-key: sk-ant-…"
    );
  });

  it("scrubs every key in the message, not just the first", () => {
    const scrubbed = redactKeys(`${KEY} and ${KEY}`);
    expect(scrubbed).not.toContain("AAAABBBB");
    expect(scrubbed).toBe("sk-ant-… and sk-ant-…");
  });

  it("finds a key inside JSON and inside a URL", () => {
    expect(redactKeys(`{"api_key":"${KEY}"}`)).not.toContain("AAAABBBB");
    expect(redactKeys(`https://x.test/?k=${KEY}&n=1`)).not.toContain(
      "AAAABBBB"
    );
  });

  it("leaves a message with no key in it alone", () => {
    expect(redactKeys("Rate limit exceeded. Try again in an hour.")).toBe(
      "Rate limit exceeded. Try again in an hour."
    );
    expect(redactKeys("")).toBe("");
  });
});

describe("asExtractionError", () => {
  it("passes an ExtractionError through untouched", () => {
    const original = new ExtractionError("nope", 429);
    expect(asExtractionError(original)).toBe(original);
  });

  it("scrubs the message of an error from the SDK", () => {
    const error = asExtractionError(new Error(`401 for key ${KEY}`));
    expect(error.message).not.toContain("AAAABBBB");
    expect(error).toBeInstanceOf(ExtractionError);
  });

  it("keeps the status code so the queue can tell a 429 apart", () => {
    expect(asExtractionError({ statusCode: 429, message: "slow down" }).status)
      .toBe(429);
    expect(asExtractionError(new Error("boom")).status).toBeUndefined();
  });

  it("has something to say about a thrown non-error", () => {
    expect(asExtractionError("weird").message).toBe("Extraction failed.");
  });
});
