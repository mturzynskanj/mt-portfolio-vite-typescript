/**
 * `tsc` type-checks imported JSON but does not copy it to `outDir`, so the
 * compiled `lib/ask.js` would `require` an index that isn't there. This copies
 * it after the TypeScript build.
 *
 * Plain Node so it works identically on Windows and in Cloud Build.
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "..", "src", "index", "corpus.json");
const destination = join(here, "..", "lib", "index", "corpus.json");

if (!existsSync(source)) {
  console.error(
    "\n✖ src/index/corpus.json is missing.\n" +
      "  Run `npm --prefix functions run index` to build it.\n",
  );
  process.exit(1);
}

mkdirSync(dirname(destination), { recursive: true });
copyFileSync(source, destination);
console.log("✓ copied corpus.json into lib/");
