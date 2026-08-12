import { describe, expect, it } from "vitest";
import {
  ACCEPT_ATTR,
  ACCEPTED_TYPES,
  encodedLength,
  isAcceptedType,
  MAX_DATA_URL_CHARS,
  MAX_INPUT_BYTES,
} from "@/lib/files";
import { rejectBadRequest } from "@/lib/request";

// Constant drift between the client budget, the route budget and the
// platform's own body limit is the bug that shipped in 062e35e. Nothing here
// is interesting on its own: the point is that the three numbers are held
// against each other, so moving one alone fails.

// Vercel rejects a serverless request body over this with its own 413 before
// the route runs, which is why the failure only ever appeared in production.
// Not imported from anywhere, because it is not ours to set.
const PLATFORM_BODY_LIMIT = 4.5 * 1024 * 1024;

const MB = 1024 * 1024;

// every call is charged against the in-memory per-IP throttle, so each one
// gets an address of its own rather than five tests sharing a budget of five
let nth = 0;
function post(): Request {
  nth += 1;
  return new Request("https://labshot.test/api/extract", {
    method: "POST",
    headers: { "x-forwarded-for": `203.0.113.${nth}` },
  });
}

function dataUrl(type: string, length = 64): string {
  const head = `data:${type};base64,`;
  return head + "A".repeat(Math.max(0, length - head.length));
}

describe("the encoded size budget", () => {
  it("leaves room under the platform's body limit", () => {
    expect(MAX_DATA_URL_CHARS).toBeLessThan(PLATFORM_BODY_LIMIT);
  });

  it("keeps a 3MB photo inside the platform limit once encoded", () => {
    // base64 inflates by 4/3, so 3MB of bytes is about 4MB of characters and
    // a file-size budget of 4.5MB would have let it through
    expect(encodedLength(3 * MB)).toBeGreaterThan(3 * MB);
    expect(encodedLength(3 * MB)).toBeLessThan(PLATFORM_BODY_LIMIT);
  });

  it("would blow the platform limit if the budget were read as a file size", () => {
    // the shape of the shipped bug, kept here so the reasoning is not just a
    // comment: a file right on the character budget encodes well past it
    expect(encodedLength(MAX_DATA_URL_CHARS)).toBeGreaterThan(
      PLATFORM_BODY_LIMIT
    );
  });

  it("only ever grows with the input", () => {
    expect(encodedLength(0)).toBeGreaterThan(0);
    expect(encodedLength(MB)).toBeGreaterThan(encodedLength(MB - 1));
  });

  it("accepts files far larger than the budget, since they get resized", () => {
    expect(MAX_INPUT_BYTES).toBeGreaterThan(MAX_DATA_URL_CHARS);
  });
});

describe("the client and the route budget against the same number", () => {
  it("passes a data URL exactly on the budget", () => {
    const image = dataUrl("image/jpeg", MAX_DATA_URL_CHARS);
    expect(image).toHaveLength(MAX_DATA_URL_CHARS);
    expect(rejectBadRequest(post(), image)).toBeNull();
  });

  it("rejects one character more with a 413", () => {
    const image = dataUrl("image/jpeg", MAX_DATA_URL_CHARS + 1);
    expect(rejectBadRequest(post(), image)?.status).toBe(413);
  });
});

describe("ACCEPTED_TYPES drives both sides", () => {
  it.each(ACCEPTED_TYPES)("the client and the route both take %s", (type) => {
    expect(isAcceptedType(type)).toBe(true);
    expect(rejectBadRequest(post(), dataUrl(type))).toBeNull();
  });

  it.each(["image/gif", "image/heic", "image/avif", "application/pdf"])(
    "the client and the route both turn away %s",
    (type) => {
      expect(isAcceptedType(type)).toBe(false);
      expect(rejectBadRequest(post(), dataUrl(type))?.status).toBe(400);
    }
  );

  it("offers the file picker exactly the list it enforces", () => {
    expect(ACCEPT_ATTR.split(",")).toEqual([...ACCEPTED_TYPES]);
  });

  it("leaves GIF out on purpose, even though the API takes it", () => {
    // an unsupported format comes back as an empty stream, which reads as a
    // page that was not a lab page, so it has to be caught before the call
    expect(isAcceptedType("image/gif")).toBe(false);
  });
});

describe("rejectBadRequest on everything else", () => {
  it("turns away a missing image", () => {
    expect(rejectBadRequest(post(), undefined)?.status).toBe(400);
  });

  it("turns away something that is not a data URL", () => {
    expect(
      rejectBadRequest(post(), "https://example.test/page.jpg")?.status
    ).toBe(400);
  });

  it("turns away a data URL whose type is only a prefix of an accepted one", () => {
    expect(rejectBadRequest(post(), "data:image/jpeg-ish;base64,AAA")?.status)
      .toBe(400);
  });

  it("says what it wanted rather than just refusing", async () => {
    const response = rejectBadRequest(post(), "nonsense");
    await expect(response?.text()).resolves.toContain("JPEG");
  });
});
