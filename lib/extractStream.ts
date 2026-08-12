import { createAnthropic } from "@ai-sdk/anthropic";
import { isDeepEqualData, parsePartialJson, streamObject } from "ai";
import { pageSchema } from "./schema";
import {
  ANTHROPIC_DEFAULT_MODEL,
  EXTRACT_PROMPT,
  EXTRACT_SYSTEM,
} from "./prompts";
import type { PartialPage } from "./types";

// useObject only tracks one stream, and batch needs many, so the queue drives
// extraction directly. Two destinations share this entry point: the route,
// which holds the shared key, or Anthropic itself when the reader brought a
// key of their own. A brought key never touches this app's server.

export class ExtractionError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ExtractionError";
    this.status = status;
  }
}

// nothing that can carry a key should ever reach a tooltip, a log or an export
const KEY_PATTERN = /sk-ant-[\w-]+/g;
export function redactKeys(text: string): string {
  return text.replace(KEY_PATTERN, "sk-ant-…");
}

export interface StreamOptions {
  signal?: AbortSignal;
  onPartial?: (page: PartialPage) => void;
  apiKey?: string | null;
}

export function browserAnthropic(apiKey: string) {
  return createAnthropic({
    apiKey,
    // Anthropic calls this dangerous because the usual case is an app shipping
    // its own key to its users. Here it is the reader's key in the reader's
    // browser, which is the only way to keep it away from our server.
    headers: { "anthropic-dangerous-direct-browser-access": "true" },
  });
}

export async function extractPage(
  image: string,
  options: StreamOptions = {}
): Promise<PartialPage> {
  return options.apiKey
    ? extractDirect(image, options.apiKey, options)
    : extractViaRoute(image, options);
}

async function extractDirect(
  image: string,
  apiKey: string,
  { signal, onPartial }: StreamOptions
): Promise<PartialPage> {
  try {
    const result = streamObject({
      model: browserAnthropic(apiKey)(ANTHROPIC_DEFAULT_MODEL),
      schema: pageSchema,
      maxOutputTokens: 4096,
      system: EXTRACT_SYSTEM,
      abortSignal: signal,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", image },
            { type: "text", text: EXTRACT_PROMPT },
          ],
        },
      ],
    });

    let latest: PartialPage = {};
    for await (const partial of result.partialObjectStream) {
      latest = partial as PartialPage;
      onPartial?.(latest);
    }
    return latest;
  } catch (error) {
    throw asExtractionError(error);
  }
}

async function extractViaRoute(
  image: string,
  { signal, onPartial }: StreamOptions
): Promise<PartialPage> {
  const response = await fetch("/api/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ image }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new ExtractionError(
      redactKeys(body) || "Extraction failed.",
      response.status
    );
  }
  if (!response.body) {
    throw new ExtractionError("The response body was empty.");
  }

  return readJsonStream<PartialPage>(response.body, onPartial);
}

// The route answers with the raw JSON text of the object as it is generated,
// so the buffer is reparsed on every chunk. The parser is the SDK's own, so
// partial objects behave the same as they do on the direct path.
export async function readJsonStream<T>(
  body: NonNullable<Response["body"]>,
  onPartial?: (value: T) => void
): Promise<T> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  let latest: T | undefined;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += value;
      const { value: parsed } = await parsePartialJson(text);
      // most chunks reparse to an identical object and would otherwise
      // rerender the table for nothing
      if (!isDeepEqualData(latest, parsed)) {
        latest = parsed as T;
        onPartial?.(latest);
      }
    }
  } finally {
    reader.releaseLock();
  }

  return (latest ?? ({} as T)) as T;
}

export function asExtractionError(error: unknown): ExtractionError {
  if (error instanceof ExtractionError) return error;
  const raw = error instanceof Error ? error.message : "Extraction failed.";
  const status =
    typeof error === "object" && error !== null && "statusCode" in error
      ? (error as { statusCode?: number }).statusCode
      : undefined;
  return new ExtractionError(redactKeys(raw), status);
}
