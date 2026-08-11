import { ACCEPTED_TYPES, MAX_BYTES as MAX_IMAGE_BYTES } from "./files";
import { allowRequest } from "./ratelimit";

// the model rejects anything outside this list, so the route does too rather
// than spending a vision call to find out
const ACCEPTED_PREFIXES = ACCEPTED_TYPES.map((type) => `data:${type};`);

// shared guards for the vision routes; returns a Response to send back,
// or null when the request is fine
export function rejectBadRequest(
  req: Request,
  image: string | undefined
): Response | null {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!allowRequest(ip)) {
    return new Response("Rate limit exceeded. Try again in an hour.", {
      status: 429,
    });
  }
  if (!image || !ACCEPTED_PREFIXES.some((p) => image.startsWith(p))) {
    return new Response("Expected a JPEG, PNG or WebP data URL.", {
      status: 400,
    });
  }
  // 1.4x because base64 inflates the raw bytes by ~4/3
  if (image.length > MAX_IMAGE_BYTES * 1.4) {
    return new Response("Image too large (4MB max).", { status: 413 });
  }
  return null;
}
