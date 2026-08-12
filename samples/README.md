# Sample pages

Test pages for trying the app without a notebook on hand. Every one of these is
invented. The chemistry is plausible but made up, and no page here comes from a
real lab.

Each prep sheet is built to trip one check and only that check, so when a flag
appears you know which of the three found it.

The four prep sheets are transcribed into `tests/fixtures/`, and
`tests/samples.test.ts` asserts each row of the table below. If a threshold
changes and quietly rewrites what a sample demonstrates, that fails rather
than waiting to be noticed by someone trying the app.

| File | Expected result |
| --- | --- |
| `prep-01-clean.jpg` | Five reagent rows, six steps, nothing flagged. The baseline. |
| `prep-02-mass-error.jpg` | Arithmetic. EDC.HCl is written as 2.920 g where mmol times MW gives about 0.920 g, so the mass cell fails. |
| `prep-03-wrong-mw.jpg` | Database. Every row is arithmetically self-consistent, but sodium borohydride is written as 47.83 g/mol where PubChem gives 37.84, about 26 percent out. |
| `prep-04-equiv-outlier.jpg` | Arithmetic. Masses all check out and every MW matches PubChem, but K3PO4 sits at 6 mmol per equivalent against a median of 4 down the rest of the table. |
| `notlab-01-grocery.jpg` | Rejected as not a lab page. No session saved. |
| `notlab-02-receipt.jpg` | Rejected as not a lab page. No session saved. |
| `notlab-03-meeting.jpg` | Rejected as not a lab page. No session saved. |

Two things that look wrong but are not.

`prep-03` shows zero flags in the session sidebar. The sidebar count is
arithmetic only, because it has to be computable without a network call. The MW
mismatch shows up in the verification rail once you open that page.

`prep-01` and `prep-04` share a title, since they are written as two pages of
one experiment. The second one saved lands in the sidebar with a `p2` suffix.

Every written MW on these pages was checked against PubChem when they were
made, so the only database flag that should appear is the deliberate one on
`prep-03`. Watch for that drifting if PubChem changes which record a name
resolves to.

These are typed rather than handwritten, so they exercise the extraction
schema, the three verification classes, page rejection, and the batch queue,
but not handwriting recognition. Photographed handwritten pages are still worth
adding here.
