# Cloud Functions — "Ask about my work" assistant

The backend for the portfolio's RAG chat panel: a build-time indexer plus one
HTTP function that answers questions from the Markdown in `../_content/`.

Everything Node-side lives in this workspace with its own `tsconfig.json`,
`.eslintrc.cjs` and Vitest config. That separation is deliberate — the root
project is browser-targeted (`tsconfig` is `include: ["src"]`, ESLint is
`env: { browser: true }`, Vitest is globally jsdom), so Node code cannot live
there without breaking all three.

## Layout

```
src/core/            pure, dependency-free, fully unit-tested
  chunk.ts           heading-aware Markdown splitting
  corpus.ts          index construction + content validation
  similarity.ts      cosine similarity, top-K + budget + floor selection
  prompt.ts          system instruction and context assembly
  request.ts         request validation and the retrieval decision
  limits.ts          rate-limit policy (storage injected)
  embeddings.ts      the only module that knows the embeddings provider
  config.ts          every tunable in one place
src/index/corpus.json  GENERATED, committed
src/ask.ts           the onRequest SSE endpoint (thin glue)
src/scripts/buildIndex.ts  the indexer CLI
```

## Commands

```bash
npm --prefix functions run check:content   # validate + chunk, NO API key needed
npm --prefix functions run index           # build/refresh the index (needs a key)
npm --prefix functions run verify:index    # fail if the index is stale
npm --prefix functions test                # 169 tests, no network calls
npm --prefix functions run lint
npm --prefix functions run build           # tsc + copy corpus.json into lib/
```

From the repo root, `npm run check:content`, `npm run index:content`,
`npm run verify:index`, `npm run functions:test` and `npm run functions:lint`
delegate to these.

## Content workflow

1. Edit Markdown under `../_content/` (see `../_content/README.txt` for the
   front-matter format and the list of valid `citationPath` anchors).
2. `npm run check:content` — validates front matter and prints the chunk layout
   without spending anything.
3. `npm run index:content` — embeds only what changed.
4. Commit the Markdown **and** `src/index/corpus.json` together.

`npm run build` at the root deliberately does **not** index, so a contributor
with no Voyage key is never blocked. Freshness is enforced at deploy time
instead: the `predeploy` hook in `firebase.json` runs `verify:index`, which
exits non-zero if the committed index does not match the content.

## Setup prerequisites

None of these can be done from the repo, and all of them block deploy.

1. **Blaze plan** on the Firebase project (`maria-turzynska-portfolio-2023`).
   Cloud Functions are not available on Spark.
2. **Secrets** in Secret Manager:
   ```bash
   firebase functions:secrets:set ANTHROPIC_API_KEY
   firebase functions:secrets:set VOYAGE_API_KEY
   !
   ```
3. **App Check** with reCAPTCHA Enterprise, registered for the web app. Put the
   site key in `VITE_RECAPTCHA_SITE_KEY` (see `../.env.example`) and register a
   debug token for localhost.
4. **Firestore TTL policy** on the `askUsage` collection, field `expiresAt`, so
   spent rate-limit counters are reaped rather than accumulating. One-off:
   ```bash
   gcloud firestore fields ttls update expiresAt \
     --collection-group=askUsage --enable-ttl
   ```
5. **`VITE_ASK_ENDPOINT`** set to the deployed function URL, which
   `firebase deploy --only functions` prints.

## Calibrating the relevance floor

`RELEVANCE_FLOOR` in `core/config.ts` is **0.35, which is a starting guess, not
a measured value.** It is the single knob deciding whether the assistant
fabricates or over-refuses, so it must be tuned before this is considered done:

1. Build the index.
2. Ask ~10 questions the content genuinely covers and ~10 it does not.
3. The function logs the best similarity score on every refusal
   (`ask: below relevance floor (best 0.xxx)`); add a temporary log on the
   grounded path to capture the covered ones.
4. Set the floor to separate the two populations, and record the value and the
   evidence in the write-up on the "About this site" page.

## Design notes

**Why SSE from `onRequest`, not a streaming callable.** Verified, not assumed:
`httpsCallable().stream()` does not exist in the `firebase@10.4.0` web SDK this
site pins (zero occurrences of `stream` in the installed
`@firebase/functions` type definitions), and Firebase Hosting buffers responses
in a way that breaks SSE through a rewrite. So the browser calls the function
URL directly with an explicit origin allowlist.

**Error contract.** Failures detected _before_ the stream opens return JSON with
a real HTTP status; failures _after_ it opens arrive as an SSE `error` frame.
Neither path carries a key, stack trace, or prompt text — `ask.test.ts` asserts
that directly.

**Why the index is JSON and not a vector database.** See the write-up on the
"About this site" page, and `../_content/case-studies/ask-assistant.md`. Short
version: a few dozen in-memory dot products beat a billed query per question,
and Firestore vector search is the documented migration path once the corpus
outgrows a cold-start load.
