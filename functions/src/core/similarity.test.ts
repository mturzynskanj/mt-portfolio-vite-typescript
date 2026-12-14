import { describe, expect, it } from "vitest";
import { cosine, scoreChunks, selectTopChunks } from "./similarity";
import type { EmbeddedChunk } from "./schema";

const chunk = (
  id: string,
  vector: number[],
  text = "body text",
): EmbeddedChunk => ({
  id,
  sourceId: id,
  docTitle: `Doc ${id}`,
  kind: "project",
  headingPath: ["Section"],
  citationPath: `/portfolio#project-${id}`,
  text,
  textHash: "0".repeat(16),
  vector,
});

describe("cosine", () => {
  it("scores identical vectors as 1", () => {
    expect(cosine([1, 2, 3], [1, 2, 3])).toBeCloseTo(1, 10);
  });

  it("scores a scaled vector as 1 — magnitude is irrelevant", () => {
    expect(cosine([1, 2, 3], [10, 20, 30])).toBeCloseTo(1, 10);
  });

  it("scores orthogonal vectors as 0", () => {
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0, 10);
  });

  it("scores opposite vectors as -1", () => {
    expect(cosine([1, 2], [-1, -2])).toBeCloseTo(-1, 10);
  });

  it("returns 0 rather than NaN for a zero vector", () => {
    expect(cosine([0, 0], [1, 1])).toBe(0);
    expect(cosine([0, 0], [0, 0])).toBe(0);
  });

  it("throws on a dimension mismatch", () => {
    expect(() => cosine([1, 2], [1, 2, 3])).toThrow(/dimension mismatch/);
  });
});

describe("scoreChunks", () => {
  it("orders chunks best match first", () => {
    const scored = scoreChunks(
      [1, 0],
      [
        chunk("orthogonal", [0, 1]),
        chunk("exact", [1, 0]),
        chunk("opposite", [-1, 0]),
        chunk("close", [0.9, 0.1]),
      ],
    );

    expect(scored.map((s) => s.chunk.id)).toEqual([
      "exact",
      "close",
      "orthogonal",
      "opposite",
    ]);
    expect(scored[0].score).toBeCloseTo(1, 10);
  });
});

describe("selectTopChunks", () => {
  const vectors = [
    chunk("a", [1, 0]),
    chunk("b", [0.9, 0.1]),
    chunk("c", [0.8, 0.2]),
    chunk("d", [0.7, 0.3]),
  ];

  it("respects the count limit", () => {
    const selected = selectTopChunks([1, 0], vectors, 2, 10_000);

    expect(selected.map((s) => s.chunk.id)).toEqual(["a", "b"]);
  });

  it("respects the token budget", () => {
    // 400 chars ~= 100 estimated tokens each; a 250-token budget fits two.
    const fat = [
      chunk("a", [1, 0], "x".repeat(400)),
      chunk("b", [0.9, 0.1], "x".repeat(400)),
      chunk("c", [0.8, 0.2], "x".repeat(400)),
    ];

    const selected = selectTopChunks([1, 0], fat, 10, 250);

    expect(selected.map((s) => s.chunk.id)).toEqual(["a", "b"]);
  });

  it("skips an over-budget chunk rather than stopping the scan", () => {
    // The best match is too large to fit, but the next two still should.
    const mixed = [
      chunk("huge", [1, 0], "x".repeat(4000)),
      chunk("small-1", [0.9, 0.1], "x".repeat(200)),
      chunk("small-2", [0.8, 0.2], "x".repeat(200)),
    ];

    const selected = selectTopChunks([1, 0], mixed, 10, 300);

    expect(selected.map((s) => s.chunk.id)).toEqual(["small-1", "small-2"]);
  });

  it("returns an empty selection for an empty corpus", () => {
    expect(selectTopChunks([1, 0], [])).toEqual([]);
  });

  it("excludes chunks below the minimum score", () => {
    const corpus = [
      chunk("relevant", [1, 0]),
      chunk("unrelated", [0, 1]), // cosine 0 against the query
    ];

    const selected = selectTopChunks([1, 0], corpus, 10, 10_000, 0.3);

    expect(selected.map((s) => s.chunk.id)).toEqual(["relevant"]);
  });

  it("returns nothing when no chunk clears the minimum score", () => {
    const selected = selectTopChunks(
      [1, 0],
      [chunk("unrelated", [0, 1])],
      10,
      10_000,
      0.3,
    );

    expect(selected).toEqual([]);
  });

  it("includes every chunk when no minimum is given", () => {
    const corpus = [chunk("relevant", [1, 0]), chunk("unrelated", [0, 1])];

    expect(selectTopChunks([1, 0], corpus, 10, 10_000)).toHaveLength(2);
  });
});
