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
