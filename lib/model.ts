import { anthropic } from "@ai-sdk/anthropic";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

// Default is Anthropic hosted. Setting EXTRACTION_BASE_URL routes extraction
// to any OpenAI-compatible server instead (Ollama, vLLM, LM Studio), so pages
// never leave the building. Same code path either way.
export function extractionModel() {
  const baseURL = process.env.EXTRACTION_BASE_URL;

  if (baseURL) {
    const local = createOpenAICompatible({
      name: "local",
      baseURL,
      apiKey: process.env.EXTRACTION_API_KEY || "none",
    });
    return local(process.env.EXTRACTION_MODEL || "qwen3-vl");
  }

  return anthropic(process.env.EXTRACTION_MODEL || "claude-sonnet-5");
}
