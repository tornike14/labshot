# labshot

Digitizes handwritten lab notebook pages into a live dashboard. The differentiator is verification: the reagent table's columns are arithmetically related (mass = mmol × MW), so the app recomputes every row and flags cells that don't check out instead of asking a human to confirm 40 fields.

## Stack

- Next.js (App Router) + TypeScript + Tailwind, single Vercel deploy
- Vercel AI SDK: `streamObject` + Zod schema on `/api/extract`. Partial objects stream in, rows mount as they arrive.
- Extraction is driven from `lib/extractStream.ts`, plain `fetch` plus the SDK's own `parsePartialJson`, because `useObject` only tracks one stream and batch needs several. `useObject` still drives the single second-read stream in `SecondRead.tsx`. Do not reintroduce it for extraction.
- Batch upload is a client-side queue, `hooks/useBatch.ts`, 2 pages at a time. Cap per run is `NEXT_PUBLIC_BATCH_LIMIT` (default 3, 0 means no cap). Each finished page saves itself as a session, so the sidebar doubles as the review queue.
- Zod schema lives in `lib/schema.ts`; verification (pure TS, client-side) in `lib/verify.ts`
- 3Dmol.js for the molecule viewer, resolved by name via PubChem PUG REST
- No database, no auth. Stateless: image in, dashboard out. API key server-side only.
- Extraction provider is chosen in `lib/model.ts`: Anthropic by default, any OpenAI-compatible server when `EXTRACTION_BASE_URL` is set. Never hardcode a provider in the route.

## Design rules

- Light theme only. Warm off-white background (#FAFAF8), near-black text, one accent (clay #B45F2F, doubles as the flag color), subtle 1px borders, rounded-xl cards, generous padding.
- Numbers in tabular-nums. No gradients, no glassmorphism, no emoji in UI.
- Every dashboard section owns its skeleton loader; nothing blocks anything.

## Writing voice

- No em dashes. Plain sentences. No marketing tone. Hedge numbers.

## Commits

- Small, lowercase, plain imperative: `wire up streaming extraction`, `flag mass mismatches`. No scopes, no conventional-commit prefixes, no emoji, no trailers or attribution footers of any kind.

## Secrets

- Never read `.env.local` or any `.env*` file. If you need to know whether a key or variable is set, ask instead of reading. The only exception is `.env.example`, which must only ever contain empty placeholders.

## Guardrails

- Extraction prompt transcribes as written and never silently corrects; ambiguous digits go to `low_confidence`.
- Key-abuse guards on the route: encoded-size cap, maxOutputTokens cap, in-memory per-IP throttle (5/hour).
- Upload size is budgeted on the encoded data URL (`MAX_DATA_URL_CHARS` in `lib/files.ts`), never on `file.size`. A serverless request body over 4.5MB is rejected by the host with its own 413 before the route runs, and base64 inflates bytes by 4/3, so a file-size budget lets the client send what the platform then refuses. Localhost has no body limit, so this failure only ever shows up in production. `prepareImage` and `lib/request.ts` share the one constant.
- Accepted formats are JPEG, PNG and WebP, listed once in `lib/files.ts` and enforced on both sides. The API also takes GIF, deliberately left out. An unsupported format comes back from the API as an empty stream, which is indistinguishable from a page that was not a lab page, so it has to be caught before the call. Oversized photos are resized client-side rather than rejected.

## Agent files

- AGENTS.md and CLAUDE.md are identical copies. Any edit to one must be mirrored to the other. The one exception is the Next.js-managed block at the bottom of AGENTS.md, which `next dev` maintains on its own.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
