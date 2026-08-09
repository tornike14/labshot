import { allowRequest } from "./ratelimit";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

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
  if (!image || !image.startsWith("data:image/")) {
    return new Response("Expected a data URL image.", { status: 400 });
  }
  // 1.4x because base64 inflates the raw bytes by ~4/3
  if (image.length > MAX_IMAGE_BYTES * 1.4) {
    return new Response("Image too large (4MB max).", { status: 413 });
  }
  return null;
}
