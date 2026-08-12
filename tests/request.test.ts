import { describe, expect, it } from "vitest";
import { MAX_DATA_URL_CHARS } from "@/lib/files";
import { rejectBadRequest } from "@/lib/request";

// The route handlers are four lines around streamObject, so the guards are
// tested here directly against a constructed Request instead. The throttle is
// an in-memory map keyed by IP that lives for the module's lifetime, so every
// test picks an address nobody else uses.

const good = "data:image/jpeg;base64,AAAA";

function from(ip: string): Request {
  return new Request("https://labshot.test/api/extract", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
  });
}

describe("the per-IP throttle", () => {
  it("allows five in an hour and refuses the sixth", () => {
    const ip = "198.51.100.1";
    for (let i = 0; i < 5; i += 1) {
      expect(rejectBadRequest(from(ip), good)).toBeNull();
    }
    expect(rejectBadRequest(from(ip), good)?.status).toBe(429);
  });

  it("keeps refusing once an address is over", () => {
    const ip = "198.51.100.2";
    for (let i = 0; i < 6; i += 1) rejectBadRequest(from(ip), good);
    expect(rejectBadRequest(from(ip), good)?.status).toBe(429);
  });

  it("counts each address on its own", () => {
    const ip = "198.51.100.3";
    for (let i = 0; i < 6; i += 1) rejectBadRequest(from(ip), good);
    expect(rejectBadRequest(from("198.51.100.4"), good)).toBeNull();
  });

  it("reads the client from the first entry of a proxy chain", () => {
    const chain = "198.51.100.5, 70.41.3.18, 150.172.238.178";
    for (let i = 0; i < 5; i += 1) {
      rejectBadRequest(from(chain), good);
    }
    // same client behind a different proxy hop is still the same client
    expect(
      rejectBadRequest(from("198.51.100.5, 10.0.0.9"), good)?.status
    ).toBe(429);
  });

  it("buckets a request with no forwarding header under one local address", () => {
    const bare = () =>
      new Request("https://labshot.test/api/extract", { method: "POST" });
    for (let i = 0; i < 5; i += 1) rejectBadRequest(bare(), good);
    expect(rejectBadRequest(bare(), good)?.status).toBe(429);
  });

  it("is checked before the image is, so a bad body still spends a slot", () => {
    // Known and listed as an open item rather than intended: a request that
    // never reaches the model is charged the same as one that does. Pinned
    // here so changing it is a decision rather than an accident.
    const ip = "198.51.100.6";
    for (let i = 0; i < 5; i += 1) {
      expect(rejectBadRequest(from(ip), "nonsense")?.status).toBe(400);
    }
    expect(rejectBadRequest(from(ip), good)?.status).toBe(429);
  });

  it("says how long the wait is", async () => {
    const ip = "198.51.100.7";
    for (let i = 0; i < 5; i += 1) rejectBadRequest(from(ip), good);
    const response = rejectBadRequest(from(ip), good);
    await expect(response?.text()).resolves.toContain("hour");
  });
});

describe("the order the guards run in", () => {
  it("checks the rate limit ahead of the size", () => {
    const ip = "198.51.100.8";
    const huge = `data:image/jpeg;base64,${"A".repeat(MAX_DATA_URL_CHARS)}`;
    for (let i = 0; i < 5; i += 1) {
      expect(rejectBadRequest(from(ip), huge)?.status).toBe(413);
    }
    expect(rejectBadRequest(from(ip), huge)?.status).toBe(429);
  });

  it("checks the type ahead of the size", () => {
    const huge = `data:image/heic;base64,${"A".repeat(MAX_DATA_URL_CHARS)}`;
    expect(rejectBadRequest(from("198.51.100.9"), huge)?.status).toBe(400);
  });
});
