import { streamObject } from "ai";
import { extractionModel } from "@/lib/model";
import { pageSchema } from "@/lib/schema";
import { rejectBadRequest } from "@/lib/request";

export const maxDuration = 60;

const SYSTEM = `You transcribe handwritten lab notebook pages into structured data.

Rules:
- Set looks_like_lab_page first. If the image is not a lab notebook page or prep sheet, set it to false and leave every other field empty.
- Transcribe values exactly as written. Never silently correct numbers, even if the arithmetic looks wrong. The app verifies arithmetic separately, so a wrong digit must survive transcription.
- If a digit or word is ambiguous, transcribe your best reading and list that field name in low_confidence for the reagent.
- For lookup_name, give the plain common compound name suitable for a PubChem search: strip hydrate suffixes and stoichiometry (La(NO3)3·6H2O -> lanthanum nitrate, Zr(acac)4 -> zirconium acetylacetonate).
- Number procedure steps in the order written.
- Leave fields out entirely when they are not on the page.`;

export async function POST(req: Request) {
  const { image } = (await req.json()) as { image?: string };

  const rejected = rejectBadRequest(req, image);
  if (rejected) return rejected;

  const result = streamObject({
    model: extractionModel(),
    schema: pageSchema,
    maxOutputTokens: 4096,
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", image: image as string },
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
