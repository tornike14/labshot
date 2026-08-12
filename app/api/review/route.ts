import { streamObject } from "ai";
import { extractionModel } from "@/lib/model";
import { reviewSchema } from "@/lib/schema";
import { rejectBadRequest } from "@/lib/request";
import { REVIEW_SYSTEM, reviewPrompt } from "@/lib/prompts";

export const maxDuration = 60;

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
    system: REVIEW_SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", image: image as string },
          {
            type: "text",
            text: reviewPrompt(extraction),
          },
        ],
      },
    ],
  });

  return result.toTextStreamResponse();
}
