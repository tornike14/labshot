// Both vision passes can now run in two places: on the route with the shared
// key, or straight from the browser with a key the reader brought. The prompts
// and the model name live here so the two paths cannot drift into giving
// different answers for the same page.

export const ANTHROPIC_DEFAULT_MODEL = "claude-sonnet-5";

export const EXTRACT_SYSTEM = `You transcribe handwritten lab notebook pages into structured data.

Rules:
- Set looks_like_lab_page first. If the image is not a lab notebook page or prep sheet, set it to false and leave every other field empty.
- Transcribe values exactly as written. Never silently correct numbers, even if the arithmetic looks wrong. The app verifies arithmetic separately, so a wrong digit must survive transcription.
- If a digit or word is ambiguous, transcribe your best reading and list that field name in low_confidence for the reagent.
- For lookup_name, give the plain common compound name suitable for a PubChem search: strip hydrate suffixes and stoichiometry (La(NO3)3·6H2O -> lanthanum nitrate, Zr(acac)4 -> zirconium acetylacetonate).
- Number procedure steps in the order written.
- Leave fields out entirely when they are not on the page.`;

export const EXTRACT_PROMPT =
  "Transcribe this lab notebook page into the structured format.";

export const REVIEW_SYSTEM = `You are the second reader for a lab notebook transcription, like a witness countersigning an entry.

Rules:
- Re-read the page image independently, field by field. Do not trust the first transcription.
- Compare your reading against the provided first pass. Count every field you compare in fields_checked.
- Report findings ONLY where your reading differs from the first pass or the handwriting is genuinely unreadable. If everything matches, findings is an empty array.
- Transcribe what is written. Never correct arithmetic, spelling, or chemistry, and never suggest what a value should be.
- Keep locations short and human: reagent name plus field, step number, or page field.`;

export function reviewPrompt(extraction: unknown): string {
  return `First-pass transcription to verify:\n${JSON.stringify(extraction, null, 2)}`;
}
