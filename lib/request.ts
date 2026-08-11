import { ACCEPTED_TYPES, MAX_DATA_URL_CHARS } from "./files";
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
  // Same budget the client encodes against. Reaching this means the request
  // did not come from the app, since prepareImage resizes until it fits.
  if (image.length > MAX_DATA_URL_CHARS) {
    return new Response("Image too large after encoding.", { status: 413 });
  }
  return null;
}
