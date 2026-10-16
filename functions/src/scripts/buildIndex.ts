/**
 * Build-time indexer for the "Ask about my work" assistant.
 *
 *   npm --prefix functions run index          build/refresh the index
 *   npm --prefix functions run verify:index   fail if the index is stale
 *   npm --prefix functions run check:content  validate + chunk, no API key
 *
 * Deliberately NOT wired into `npm run build`: a contributor without a Voyage
 * key must still be able to build the site. Freshness is instead enforced by
 * the `predeploy` hook in firebase.json, which runs `verify:index`.
 *
 * Exits non-zero with a message naming the cause on any content or API problem,
 * so a broken index can never silently ship.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { EMBEDDING_MODEL, estimateTokens } from "../core/config";
import {
  ContentError,
  buildCorpus,
  collectChunks,
  contentHashOf,
  type SourceFile,
} from "../core/corpus";
import { embedDocuments } from "../core/embeddings";
import { isCorpusIndex, type CorpusIndex } from "../core/schema";

// `functions/src/scripts` -> repo root. The compiled copy in `functions/lib`
// sits at the same depth, so this holds either way.
const REPO_ROOT = resolve(__dirname, "../../..");
const CONTENT_DIR = join(REPO_ROOT, "_content");
const INDEX_PATH = join(REPO_ROOT, "functions", "src", "index", "corpus.json");

const fail = (message: string): never => {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
};

/** Every `.md` under the content directory, recursively, in stable order. */
const readSourceFiles = (dir: string): SourceFile[] => {
  const files: SourceFile[] = [];

  const walk = (current: string) => {
    let entries: string[];
    try {
      entries = readdirSync(current).sort();
    } catch {
      fail(
        `content directory not found: ${relative(REPO_ROOT, current) || current}`,
      );
      return;
    }

    for (const entry of entries) {
      const absolute = join(current, entry);
      if (statSync(absolute).isDirectory()) {
        walk(absolute);
      } else if (entry.endsWith(".md")) {
        files.push({
          path: relative(REPO_ROOT, absolute).split("\\").join("/"),
          raw: readFileSync(absolute, "utf8"),
        });
      }
    }
  };

  walk(dir);
  return files;
};

const readExistingIndex = (): CorpusIndex | null => {
  let raw: string;
  try {
    raw = readFileSync(INDEX_PATH, "utf8");
  } catch {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.warn("! existing index is not valid JSON — rebuilding from scratch");
    return null;
  }

  if (!isCorpusIndex(parsed)) {
    console.warn("! existing index failed validation — rebuilding from scratch");
    return null;
  }
  return parsed;
};

const verify = () => {
  const files = readSourceFiles(CONTENT_DIR);
  if (files.length === 0) {
    fail(`no Markdown files found under ${relative(REPO_ROOT, CONTENT_DIR)}`);
  }

  const existing = readExistingIndex();
  if (!existing) {
    fail(
      "no valid index found. Run `npm --prefix functions run index` before deploying.",
    );
    return;
  }

  const expected = contentHashOf(files);
  if (existing.contentHash !== expected) {
    fail(
      `index is stale — content has changed since it was built.\n` +
        `  index built at: ${existing.builtAt}\n` +
        `  Run \`npm --prefix functions run index\` and commit the result.`,
    );
  }

  if (existing.model !== EMBEDDING_MODEL) {
    fail(
      `index was built with "${existing.model}" but the function expects ` +
        `"${EMBEDDING_MODEL}". Rebuild the index.`,
    );
  }

  console.log(
    `✓ index is current — ${existing.chunks.length} chunks, built ${existing.builtAt}`,
  );
};

const build = async () => {
  const apiKey = process.env.VOYAGE_API_KEY;
  if (!apiKey) {
    fail(
      "VOYAGE_API_KEY is not set.\n" +
        "  Embeddings come from Voyage AI (Anthropic has no embeddings endpoint).\n" +
        "  Export the key and re-run:  export VOYAGE_API_KEY=...\n" +
        "  Note: `npm run build` does not need this — only indexing does.",
    );
    return;
  }

  const files = readSourceFiles(CONTENT_DIR);
  console.log(
    `Reading ${files.length} file(s) from ${relative(REPO_ROOT, CONTENT_DIR)}`,
  );

  const result = await buildCorpus(files, readExistingIndex(), (texts) =>
    embedDocuments(apiKey, texts),
  );

  writeFileSync(
    INDEX_PATH,
    `${JSON.stringify(result.index, null, 2)}\n`,
    "utf8",
  );

  const sizeKb = Math.round(
    Buffer.byteLength(JSON.stringify(result.index)) / 1024,
  );
  console.log(
    `✓ wrote ${relative(REPO_ROOT, INDEX_PATH)}\n` +
      `  ${result.index.chunks.length} chunks · ${result.embedded} embedded · ` +
      `${result.reused} reused · ${sizeKb} KB`,
  );
};

/**
 * Validates and chunks the content without embedding anything, so front matter
 * problems and odd chunk sizes can be caught with no API key and no spend.
 */
const check = () => {
  const files = readSourceFiles(CONTENT_DIR);
  const chunks = collectChunks(files);

  console.log(
    `✓ ${files.length} file(s) → ${chunks.length} chunk(s), all front matter valid\n`,
  );
  for (const chunk of chunks) {
    const trail = [chunk.docTitle, ...chunk.headingPath].join(" > ");
    console.log(
      `  ${String(estimateTokens(chunk.text)).padStart(5)} tok  ${chunk.citationPath}\n` +
        `             ${trail}`,
    );
  }
};

const main = async () => {
  if (process.argv.includes("--verify")) {
    verify();
    return;
  }
  if (process.argv.includes("--check")) {
    check();
    return;
  }
  await build();
};

main().catch((error: unknown) => {
  if (error instanceof ContentError) {
    fail(error.message);
  }
  fail(error instanceof Error ? error.message : String(error));
});
