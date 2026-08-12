import { streamObject } from "ai";
import { reviewSchema, type Review } from "./schema";
import {
  ANTHROPIC_DEFAULT_MODEL,
  REVIEW_SYSTEM,
  reviewPrompt,
} from "./prompts";
import {
  asExtractionError,
  browserAnthropic,
  ExtractionError,
  readJsonStream,
  redactKeys,
  type StreamOptions,
} from "./extractStream";

export type PartialReview = Partial<Review>;

// The second read is a vision call like the first, so it has to honour a
// brought key too. Leaving it on the shared route would keep charging the
// reader against a limit they had already opted out of.
export async function reviewPage(
  image: string,
  extraction: unknown,
  options: Omit<StreamOptions, "onPartial"> & {
    onPartial?: (review: PartialReview) => void;
  } = {}
): Promise<PartialReview> {
  const { apiKey, signal, onPartial } = options;

  if (apiKey) {
    try {
      const result = streamObject({
        model: browserAnthropic(apiKey)(ANTHROPIC_DEFAULT_MODEL),
        schema: reviewSchema,
        maxOutputTokens: 2048,
        system: REVIEW_SYSTEM,
        abortSignal: signal,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", image },
              { type: "text", text: reviewPrompt(extraction) },
            ],
          },
        ],
      });

      let latest: PartialReview = {};
      for await (const partial of result.partialObjectStream) {
        latest = partial as PartialReview;
        onPartial?.(latest);
      }
      return latest;
    } catch (error) {
      throw asExtractionError(error);
    }
  }

  const response = await fetch("/api/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ image, extraction }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new ExtractionError(
      redactKeys(body) || "Second read failed.",
      response.status
    );
  }
  if (!response.body) throw new ExtractionError("The response body was empty.");

  return readJsonStream<PartialReview>(response.body, onPartial);
}
