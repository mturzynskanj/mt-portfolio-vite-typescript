import { describe, expect, it } from "vitest";
import { chunkDocument, splitIntoSections } from "./chunk";
import {
  CHUNK_HARD_MAX_TOKENS,
  CHUNK_MERGE_CEILING_TOKENS,
  CHUNK_MIN_TOKENS,
  estimateTokens,
} from "./config";
import type { FrontMatter } from "./schema";

const frontMatter: FrontMatter = {
  id: "wells-fargo",
  title: "Wells Fargo",
  kind: "cv",
  citationPath: "/resume#experience-wells-fargo",
};

/** Prose of roughly `tokens` estimated tokens (4 chars per token). */
const prose = (tokens: number, word = "detail"): string => {
  const target = tokens * 4;
  const chunk = `${word} `;
  return chunk.repeat(Math.ceil(target / chunk.length)).trim();
};

describe("splitIntoSections", () => {
  it("splits on heading structure and records heading ancestry", () => {
    const sections = splitIntoSections(
      [
        "# Role",
        "Led the thing.",
        "## Responsibilities",
        "Did the work.",
        "### Tooling",
        "Used the tools.",
      ].join("\n"),
    );

    expect(sections.map((s) => s.headingPath)).toEqual([
      ["Role"],
      ["Role", "Responsibilities"],
      ["Role", "Responsibilities", "Tooling"],
    ]);
    expect(sections[2].text).toBe("Used the tools.");
  });

  it("keeps content that appears before the first heading", () => {
    const sections = splitIntoSections("Preamble text.\n\n# Later\nBody.");

    expect(sections[0]).toMatchObject({
      headingPath: [],
      text: "Preamble text.",
    });
  });

  it("does not treat a comment inside a fenced block as a heading", () => {
    const sections = splitIntoSections(
      ["# Real", "```sh", "# not a heading", "```", "After."].join("\n"),
    );

    expect(sections).toHaveLength(1);
    expect(sections[0].headingPath).toEqual(["Real"]);
    expect(sections[0].text).toContain("# not a heading");
  });

  it("pops back out to a shallower heading level", () => {
    const sections = splitIntoSections(
      ["# A", "a", "## B", "b", "# C", "c"].join("\n"),
    );

    expect(sections.map((s) => s.headingPath)).toEqual([
      ["A"],
      ["A", "B"],
      ["C"],
    ]);
  });
});

describe("chunkDocument", () => {
  it("carries citation metadata onto every chunk", () => {
    const body = `# First\n${prose(150)}\n\n# Second\n${prose(150)}`;
    const chunks = chunkDocument(frontMatter, body);

    expect(chunks).toHaveLength(2);
    for (const chunk of chunks) {
      expect(chunk.sourceId).toBe("wells-fargo");
      expect(chunk.docTitle).toBe("Wells Fargo");
      expect(chunk.kind).toBe("cv");
      expect(chunk.citationPath).toBe("/resume#experience-wells-fargo");
      expect(chunk.textHash).toMatch(/^[0-9a-f]{16}$/);
    }
    expect(chunks.map((c) => c.id)).toEqual([
      "wells-fargo#0",
      "wells-fargo#1",
    ]);
    expect(chunks[0].headingPath).toEqual(["First"]);
    expect(chunks[1].headingPath).toEqual(["Second"]);
  });

  it("prefixes the heading trail into the embedded text", () => {
    const body = `# Role\n## Responsibilities\n${prose(150)}`;
    const [chunk] = chunkDocument(frontMatter, body);

    expect(chunk.text.startsWith("Wells Fargo > Role > Responsibilities")).toBe(
      true,
    );
  });

  it("splits an oversized section rather than dropping or truncating it", () => {
    const paragraphs = Array.from({ length: 10 }, (_, i) =>
      prose(200, `para${i}`),
    );
    const body = `# Huge\n${paragraphs.join("\n\n")}`;

    expect(estimateTokens(body)).toBeGreaterThan(CHUNK_HARD_MAX_TOKENS);

    const chunks = chunkDocument(frontMatter, body);

    expect(chunks.length).toBeGreaterThan(1);
    // Every paragraph survives somewhere.
    const combined = chunks.map((c) => c.text).join("\n");
    for (let i = 0; i < paragraphs.length; i += 1) {
      expect(combined).toContain(`para${i}`);
    }
    // Each piece keeps the section's heading, so each still cites correctly.
    for (const chunk of chunks) {
      expect(chunk.headingPath).toEqual(["Huge"]);
    }
  });

  it("merges a runt section backwards into its neighbour", () => {
    const body = `# Main\n${prose(200, "main")}\n\n## Note\nShort.`;
    const chunks = chunkDocument(frontMatter, body);

    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toContain("main");
    expect(chunks[0].text).toContain("Short.");
    // The surviving neighbour's heading path is kept, so the citation is real.
    expect(chunks[0].headingPath).toEqual(["Main"]);
  });

  it("folds a leading runt forwards when it has no previous sibling", () => {
    const body = `Tiny intro.\n\n# Body\n${prose(200, "body")}`;
    const chunks = chunkDocument(frontMatter, body);

    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toContain("Tiny intro.");
    expect(chunks[0].headingPath).toEqual(["Body"]);
  });

  it("leaves no chunk below the runt threshold when merging is possible", () => {
    const body = `# A\n${prose(200, "aaa")}\n\n## B\nx\n\n## C\ny`;

    for (const chunk of chunkDocument(frontMatter, body)) {
      expect(estimateTokens(chunk.text)).toBeGreaterThanOrEqual(
        CHUNK_MIN_TOKENS,
      );
    }
  });

  it("stops merging runts at the ceiling instead of collapsing a document", () => {
    // One big section followed by many runts: the runts must not all pile onto
    // it, or a document of short sections becomes a single unwieldy chunk.
    const runts = Array.from(
      { length: 30 },
      (_, i) => `## Note ${i}\nShort note ${i}.`,
    ).join("\n\n");
    const body = `# Main\n${prose(800, "main")}\n\n${runts}`;

    const chunks = chunkDocument(frontMatter, body);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(estimateTokens(chunk.text)).toBeLessThanOrEqual(
        CHUNK_HARD_MAX_TOKENS,
      );
    }
    expect(CHUNK_MERGE_CEILING_TOKENS).toBeLessThan(CHUNK_HARD_MAX_TOKENS);
  });

  it("hashes text stably and changes the hash when the text changes", () => {
    const body = `# Role\n${prose(150)}`;
    const first = chunkDocument(frontMatter, body);
    const again = chunkDocument(frontMatter, body);
    const edited = chunkDocument(frontMatter, `${body} plus one more clause.`);

    expect(first[0].textHash).toBe(again[0].textHash);
    expect(edited[0].textHash).not.toBe(first[0].textHash);
  });

  it("returns nothing for an empty document", () => {
    expect(chunkDocument(frontMatter, "   \n\n  ")).toEqual([]);
  });
});
