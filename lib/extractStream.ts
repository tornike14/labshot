import { isDeepEqualData, parsePartialJson } from "ai";
import type { PartialPage } from "./types";

// useObject only tracks one stream, and batch needs many, so the queue drives
// extraction directly. This is the same work the hook does internally: post the
// image, accumulate the JSON text, and reparse it on every chunk. The parser is
// the SDK's own, so partial objects behave exactly as they did before.

export class ExtractionError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ExtractionError";
    this.status = status;
  }
}

export async function extractPage(
  image: string,
  options: {
    signal?: AbortSignal;
    onPartial?: (page: PartialPage) => void;
  } = {}
): Promise<PartialPage> {
  const response = await fetch("/api/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: options.signal,
    body: JSON.stringify({ image }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new ExtractionError(
      body || "Extraction failed.",
      response.status
    );
  }
  if (!response.body) {
    throw new ExtractionError("The response body was empty.");
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  let latest: PartialPage | undefined;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += value;
      const { value: parsed } = await parsePartialJson(text);
      // the parser re-reads the whole buffer each chunk, so most chunks produce
      // an identical object and would otherwise rerender the table for nothing
      if (!isDeepEqualData(latest, parsed)) {
        latest = parsed as PartialPage;
        options.onPartial?.(latest);
      }
    }
  } finally {
    reader.releaseLock();
  }

  return latest ?? {};
}
