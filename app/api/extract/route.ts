import { anthropic } from "@ai-sdk/anthropic";
import { streamObject } from "ai";
import { pageSchema } from "@/lib/schema";
import { allowRequest } from "@/lib/ratelimit";

export const maxDuration = 60;

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const SYSTEM = `You transcribe handwritten lab notebook pages into structured data.

Rules:
- Transcribe values exactly as written. Never silently correct numbers, even if the arithmetic looks wrong. The app verifies arithmetic separately, so a wrong digit must survive transcription.
- If a digit or word is ambiguous, transcribe your best reading and list that field name in low_confidence for the reagent.
- For lookup_name, give the plain common compound name suitable for a PubChem search: strip hydrate suffixes and stoichiometry (La(NO3)3·6H2O -> lanthanum nitrate, Zr(acac)4 -> zirconium acetylacetonate).
- Number procedure steps in the order written.
- Leave fields out entirely when they are not on the page.`;

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!allowRequest(ip)) {
    return new Response("Rate limit exceeded. Try again in an hour.", {
      status: 429,
    });
  }

  const { image } = (await req.json()) as { image?: string };
  if (!image || !image.startsWith("data:image/")) {
    return new Response("Expected a data URL image.", { status: 400 });
  }
  // 1.4x because base64 inflates the raw bytes by ~4/3
  if (image.length > MAX_IMAGE_BYTES * 1.4) {
    return new Response("Image too large (4MB max).", { status: 413 });
  }

  const result = streamObject({
    model: anthropic("claude-sonnet-5"),
    schema: pageSchema,
    maxOutputTokens: 4096,
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", image },
          {
            type: "text",
            text: "Transcribe this lab notebook page into the structured format.",
          },
        ],
      },
    ],
  });

  return result.toTextStreamResponse();
}
