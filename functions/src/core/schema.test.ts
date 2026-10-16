import { describe, expect, it } from "vitest";
import { isCorpusIndex, validateFrontMatter } from "./schema";
import type { CorpusIndex, EmbeddedChunk } from "./schema";

const validFrontMatter = {
  id: "wells-fargo",
  title: "Wells Fargo",
  kind: "cv",
  citationPath: "/resume#experience-wells-fargo",
};

const chunk = (overrides: Partial<EmbeddedChunk> = {}): EmbeddedChunk => ({
  id: "a#0",
  sourceId: "a",
  docTitle: "Doc A",
  kind: "cv",
  headingPath: ["Section"],
  citationPath: "/resume#summary",
  text: "body",
  textHash: "0".repeat(16),
  vector: [1, 0, 0],
  ...overrides,
});

const index = (overrides: Partial<CorpusIndex> = {}): CorpusIndex => ({
  model: "voyage-3-large",
  dim: 3,
  builtAt: "2026-10-16T00:00:00.000Z",
  contentHash: "abc123",
  chunks: [chunk()],
  ...overrides,
});

describe("validateFrontMatter", () => {
  it("accepts a complete record", () => {
    const result = validateFrontMatter(validFrontMatter);

    expect(result).toEqual({ ok: true, value: validFrontMatter });
  });

  it("rejects missing front matter", () => {
    const result = validateFrontMatter(undefined);

    expect(result.ok).toBe(false);
  });

  it("reports every problem at once rather than the first", () => {
    const result = validateFrontMatter({ kind: "nonsense" });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errors).toHaveLength(4);
  });

  it.each([
    ["Wells_Fargo", "uppercase and underscores"],
    ["-leading", "a leading hyphen"],
    ["has spaces", "spaces"],
  ])("rejects the id %j (%s)", (id) => {
    const result = validateFrontMatter({ ...validFrontMatter, id });

    expect(result.ok).toBe(false);
  });

  it("rejects an unknown kind", () => {
    const result = validateFrontMatter({ ...validFrontMatter, kind: "blog" });

    expect(result.ok).toBe(false);
  });

  it("rejects a citationPath that is not rooted", () => {
    const result = validateFrontMatter({
      ...validFrontMatter,
      citationPath: "resume#summary",
    });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errors[0]).toMatch(/must start with/);
  });
});

describe("isCorpusIndex", () => {
  it("accepts a well-formed index", () => {
    expect(isCorpusIndex(index())).toBe(true);
  });

  it("accepts an empty corpus — that is a content problem, not a shape one", () => {
    expect(isCorpusIndex(index({ chunks: [] }))).toBe(true);
  });

  it.each([null, undefined, "not an object", 42, []])(
    "rejects %j",
    (value) => {
      expect(isCorpusIndex(value)).toBe(false);
    },
  );

  it("rejects a vector whose length disagrees with the declared dim", () => {
    expect(
      isCorpusIndex(index({ chunks: [chunk({ vector: [1, 0] })] })),
    ).toBe(false);
  });

  it("rejects a non-numeric vector entry", () => {
    expect(
      isCorpusIndex(
        index({ chunks: [chunk({ vector: [1, 0, "x"] as never })] }),
      ),
    ).toBe(false);
  });

  it("rejects a chunk missing its citation target", () => {
    expect(
      isCorpusIndex(index({ chunks: [chunk({ citationPath: "" })] })),
    ).toBe(false);
  });

  it.each(["model", "builtAt"] as const)("rejects a blank %s", (field) => {
    expect(isCorpusIndex(index({ [field]: "" }))).toBe(false);
  });

  it.each([0, -1, 1.5])("rejects dim %j", (dim) => {
    expect(isCorpusIndex(index({ dim }))).toBe(false);
  });
});
