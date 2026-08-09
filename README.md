# labshot

Point it at a photo of a handwritten lab notebook page and it turns the page into a live dashboard: reagent table, procedure steps, and a 3D structure of whatever it recognized. Rows stream in as the model reads them, so you watch the table build itself.

## Why verification is the point

Extraction is table stakes. The real problem is trust: nobody wants to eyeball 40 transcribed cells against a photo to find the one wrong digit. A prep sheet's columns are arithmetically related, though. Mass in grams should equal mmol times molecular weight, and mmol divided by equivalents should be roughly constant down the table. So the app recomputes every row and flags only the cells where the written value and the computed value disagree, typically leaving you with one or two cells to check instead of the whole page. The extraction prompt transcribes exactly what is written and never corrects it, which is what makes the check meaningful.

There is a second, independent check class: each written molecular weight is compared against PubChem. Hydrates are handled the way a chemist would handle them. La(NO3)3·6H2O is looked up as anhydrous lanthanum nitrate and corrected by six waters, so the database value lands on the written 433.01 instead of flagging a false mismatch. Arithmetic catches transcription errors; the database check catches cases where the scientist used a wrong MW on the page. When both agree with the handwriting, the row has earned its checkmark twice.

Verified data exports as JSON or CSV with every check result attached, because the useful output of a tool like this is a dataset, not a screenshot.

## Quickstart

```
git clone https://github.com/tornike14/labshot
cd labshot
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY
npm run dev
```

Drop a photo of a prep sheet on the page. JPG or PNG, up to 4MB.

## How it works

One streaming call feeds everything. The route handler at `app/api/extract/route.ts` sends the image to Claude with a Zod schema, and partial JSON streams back to the client. The reagent table mounts rows as they parse, the verification pass runs client-side per completed row, and the molecule viewer starts resolving reagent names against PubChem the moment the first name lands. Nothing waits for anything else.

The provider sits behind one env var. By default extraction runs on Anthropic's hosted API; set `EXTRACTION_BASE_URL` to any OpenAI-compatible server (Ollama, vLLM, LM Studio) and the same code runs a local vision model instead, for labs that don't want notebook pages leaving the building.

## Limitations

- No bounding boxes. Click-a-cell-to-see-the-source-crop would be the right UX, but vision models don't return reliable pixel coordinates yet. The original photo stays visible under the dashboard instead.
- Hydrates and organometallics sometimes miss on PubChem. The app searches by common name, and names like Zr(acac)4 don't always resolve. Chips grey out when that happens.
- Bad handwriting produces bad transcriptions. The model flags digits it isn't sure about, but a confidently wrong reading will only get caught if the arithmetic breaks.
- The per-IP rate limit is in-memory, so it resets on redeploy. Good enough for a demo, not for production.
