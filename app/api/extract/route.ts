import { streamObject } from "ai";
import { extractionModel } from "@/lib/model";
import { pageSchema } from "@/lib/schema";
import { rejectBadRequest } from "@/lib/request";
import { EXTRACT_PROMPT, EXTRACT_SYSTEM } from "@/lib/prompts";

export const maxDuration = 60;

export async function POST(req: Request) {
  const { image } = (await req.json()) as { image?: string };

  const rejected = rejectBadRequest(req, image);
  if (rejected) return rejected;

  const result = streamObject({
    model: extractionModel(),
    schema: pageSchema,
    maxOutputTokens: 4096,
    system: EXTRACT_SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", image: image as string },
          {
            type: "text",
            text: EXTRACT_PROMPT,
          },
        ],
      },
    ],
  });

  return result.toTextStreamResponse();
}
