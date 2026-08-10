import { z } from "zod";

export const reagentSchema = z.object({
  name: z.string().describe("Reagent name exactly as written on the page"),
  lookup_name: z
    .string()
    .optional()
    .describe(
      "Best common compound name for a PubChem lookup, stripped of hydrate suffixes and stoichiometry, e.g. 'La(NO3)3·6H2O' becomes 'lanthanum nitrate'"
    ),
  mw: z.number().optional().describe("Molecular weight in g/mol as written"),
  equiv: z.number().optional().describe("Equivalents as written"),
  mmol: z.number().optional().describe("Amount in mmol as written"),
  mass_g: z.number().optional().describe("Mass in grams as written"),
  low_confidence: z
    .array(z.string())
    .optional()
    .describe(
      "Field names (mw, equiv, mmol, mass_g) where the handwriting was ambiguous and the transcription may be wrong"
    ),
});

export const pageSchema = z.object({
  looks_like_lab_page: z
    .boolean()
    .describe(
      "true when the image shows a lab notebook page, prep sheet, or similar handwritten scientific record; false for anything else"
    ),
  page: z.object({
    date: z.string().optional().describe("Date as written"),
    sample_id: z.string().optional().describe("Sample or experiment ID"),
    title: z.string().optional().describe("Page title or heading"),
    aim: z.string().optional().describe("Aim or objective line"),
  }),
  reagents: z.array(reagentSchema),
  procedure: z.array(
    z.object({
      n: z.number().describe("Step number"),
      text: z.string().describe("Step text as written"),
    })
  ),
});

export type NotebookPage = z.infer<typeof pageSchema>;
export type Reagent = z.infer<typeof reagentSchema>;

export const reviewSchema = z.object({
  fields_checked: z
    .number()
    .describe(
      "Total number of fields compared: every reagent cell, page header field, and procedure step"
    ),
  findings: z.array(
    z.object({
      location: z
        .string()
        .describe(
          "Where the disagreement is, e.g. 'Zr(acac)4 mass_g', 'step 4', 'page date'"
        ),
      first_read: z.string().describe("The value from the first transcription"),
      second_read: z
        .string()
        .describe(
          "The value as read on this pass, or 'unreadable' if it cannot be made out"
        ),
    })
  ),
});

export type Review = z.infer<typeof reviewSchema>;
