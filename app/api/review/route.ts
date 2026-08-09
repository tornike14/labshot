import { streamObject } from "ai";
import { extractionModel } from "@/lib/model";
import { reviewSchema } from "@/lib/schema";
import { rejectBadRequest } from "@/lib/request";

export const maxDuration = 60;

const SYSTEM = `You are the second reader for a lab notebook transcription, like a witness countersigning an entry.

Rules:
- Re-read the page image independently, field by field. Do not trust the first transcription.
- Compare your reading against the provided first pass. Count every field you compare in fields_checked.
- Report findings ONLY where your reading differs from the first pass or the handwriting is genuinely unreadable. If everything matches, findings is an empty array.
- Transcribe what is written. Never correct arithmetic, spelling, or chemistry, and never suggest what a value should be.
- Keep locations short and human: reagent name plus field, step number, or page field.`;

export async function POST(req: Request) {
  const { image, extraction } = (await req.json()) as {
    image?: string;
    extraction?: unknown;
  };

  const rejected = rejectBadRequest(req, image);
  if (rejected) return rejected;
  if (!extraction) {
    return new Response("Expected the first-pass extraction.", { status: 400 });
  }

  const result = streamObject({
    model: extractionModel(),
    schema: reviewSchema,
    maxOutputTokens: 2048,
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", image: image as string },
          {
            type: "text",
            text: `First-pass transcription to verify:\n${JSON.stringify(extraction, null, 2)}`,
          },
        ],
      },
    ],
  });

  return result.toTextStreamResponse();
}
