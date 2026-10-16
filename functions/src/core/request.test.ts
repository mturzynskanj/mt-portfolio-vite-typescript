import { describe, expect, it } from "vitest";
import {
  isAllowedOrigin,
  loadIndex,
  planAnswer,
  validateRequest,
} from "./request";
import {
  ALLOWED_ORIGINS,
  EMBEDDING_DIM,
  EMBEDDING_MODEL,
  MAX_QUESTION_CHARS,
  RELEVANCE_FLOOR,
} from "./config";
import type { CorpusIndex, EmbeddedChunk } from "./schema";

/** A unit vector pointing at axis `axis`, padded to the real dimension. */
const unit = (axis: number): number[] =>
  Array.from({ length: EMBEDDING_DIM }, (_, i) => (i === axis ? 1 : 0));

const chunk = (id: string, axis: number): EmbeddedChunk => ({
  id,
  sourceId: id,
  docTitle: `Doc ${id}`,
  kind: "project",
  headingPath: ["Section"],
  citationPath: `/portfolio#project-${id}`,
  text: `text for ${id}`,
  textHash: "0".repeat(16),
  vector: unit(axis),
});

const index = (overrides: Partial<CorpusIndex> = {}): CorpusIndex => ({
  model: EMBEDDING_MODEL,
  dim: EMBEDDING_DIM,
  builtAt: "2026-10-16T00:00:00.000Z",
  contentHash: "abc",
  chunks: [chunk("a", 0), chunk("b", 1), chunk("c", 2)],
  ...overrides,
});

describe("validateRequest", () => {
  it("accepts a question and normalises surrounding whitespace", () => {
    const result = validateRequest({ question: "  Has Maria used Node?  " });

    expect(result).toEqual({
      ok: true,
      value: { question: "Has Maria used Node?", history: [] },
    });
  });

  it.each([undefined, null, "a string", 42])("rejects the body %j", (body) => {
    const result = validateRequest(body);

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error.status).toBe(400);
  });

  it.each(["", "   ", "\n\t "])("rejects the blank question %j", (question) => {
    const result = validateRequest({ question });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error.code).toBe("question_empty");
  });

  it("rejects an over-length question with its limit in the message", () => {
    const result = validateRequest({
      question: "x".repeat(MAX_QUESTION_CHARS + 1),
    });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error.code).toBe("question_too_long");
    expect(result.error.message).toContain(String(MAX_QUESTION_CHARS));
  });

  it("accepts a question exactly at the limit", () => {
    expect(
      validateRequest({ question: "x".repeat(MAX_QUESTION_CHARS) }).ok,
    ).toBe(true);
  });

  it("keeps well-formed history", () => {
    const history = [
      { role: "user", content: "first" },
      { role: "assistant", content: "answer" },
    ];

    const result = validateRequest({ question: "follow up", history });

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("unreachable");
    expect(result.value.history).toEqual(history);
  });

  it("drops malformed turns rather than losing the visitor's question", () => {
    const result = validateRequest({
      question: "follow up",
      history: [
        { role: "user", content: "kept" },
        { role: "system", content: "not a valid role" },
        { role: "assistant" },
        "not an object",
        null,
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("unreachable");
    expect(result.value.history).toEqual([{ role: "user", content: "kept" }]);
  });

  it("rejects a non-array history", () => {
    const result = validateRequest({ question: "q", history: "nope" });

    expect(result.ok).toBe(false);
  });
});

describe("isAllowedOrigin", () => {
  it.each(ALLOWED_ORIGINS)("allows %s", (origin) => {
    expect(isAllowedOrigin(origin)).toBe(true);
  });

  it.each([
    undefined,
    "",
    "https://evil.example.com",
    // A prefix/suffix of an allowed origin must not pass.
    "https://maria-turzynska-portfolio-2026.web.app.evil.com",
    "http://maria-turzynska-portfolio-2026.web.app",
    "https://sub.maria-turzynska-portfolio-2026.web.app",
  ])("rejects %j", (origin) => {
    expect(isAllowedOrigin(origin as string | undefined)).toBe(false);
  });
});

describe("loadIndex", () => {
  it("accepts a matching index", () => {
    const result = loadIndex(index());

    expect(result.ok).toBe(true);
  });

  it.each([null, undefined, {}, { model: "x" }])(
    "rejects the structurally invalid index %j",
    (raw) => {
      const result = loadIndex(raw);

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error("unreachable");
      expect(result.reason).toMatch(/missing or structurally invalid/);
    },
  );

  it("rejects an empty index", () => {
    const result = loadIndex(index({ chunks: [] }));

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.reason).toMatch(/empty/);
  });

  // The silent-failure mode: the arithmetic still works, the rankings do not.
  it("rejects an index built with a different embedding model", () => {
    const result = loadIndex(index({ model: "text-embedding-3-small" }));

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.reason).toContain("text-embedding-3-small");
    expect(result.reason).toContain(EMBEDDING_MODEL);
  });

  it("rejects an index whose vectors are the wrong dimension", () => {
    const short = {
      ...index(),
      dim: 3,
      chunks: [{ ...chunk("a", 0), vector: [1, 0, 0] }],
    };

    const result = loadIndex(short);

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.reason).toContain(String(EMBEDDING_DIM));
  });
});

describe("planAnswer", () => {
  it("selects the best-matching chunks for a covered question", () => {
    const plan = planAnswer(unit(0), index());

    expect(plan.kind).toBe("grounded");
    if (plan.kind !== "grounded") throw new Error("unreachable");
    expect(plan.selected[0].chunk.id).toBe("a");
    expect(plan.bestScore).toBeCloseTo(1, 10);
  });

  // Orthogonal to every chunk: nothing in the corpus is about this.
  it("refuses to call the model when the best score is below the floor", () => {
    const plan = planAnswer(unit(900), index());

    expect(plan.kind).toBe("no_information");
    expect(plan.bestScore).toBeLessThan(RELEVANCE_FLOOR);
  });

  it("treats a score exactly at the floor as grounded", () => {
    // Build a query whose cosine against chunk `a` is exactly the floor.
    const query = unit(0).map((v, i) =>
      i === 0 ? RELEVANCE_FLOOR : i === 999 ? Math.sqrt(1 - RELEVANCE_FLOOR ** 2) : v,
    );

    const plan = planAnswer(query, index());

    expect(plan.bestScore).toBeCloseTo(RELEVANCE_FLOOR, 10);
    expect(plan.kind).toBe("grounded");
  });

  it("reports no information for an empty corpus", () => {
    const plan = planAnswer(unit(0), index({ chunks: [] }));

    expect(plan).toEqual({ kind: "no_information", bestScore: 0 });
  });

  it("never selects more chunks than the corpus holds", () => {
    const plan = planAnswer(unit(0), index({ chunks: [chunk("only", 0)] }));

    if (plan.kind !== "grounded") throw new Error("unreachable");
    expect(plan.selected).toHaveLength(1);
  });

  // A match on one chunk must not drag unrelated chunks into the context
  // window just because top-K had room for them.
  it("keeps sub-floor chunks out of the context even when another matched", () => {
    const plan = planAnswer(unit(0), index());

    if (plan.kind !== "grounded") throw new Error("unreachable");
    expect(plan.selected).toHaveLength(1);
    expect(plan.selected[0].chunk.id).toBe("a");
    for (const { score } of plan.selected) {
      expect(score).toBeGreaterThanOrEqual(RELEVANCE_FLOOR);
    }
  });

  it("includes several chunks when several genuinely match", () => {
    // Halfway between axes 0 and 1: both chunks score ~0.707, above the floor.
    const query = unit(0).map((v, i) =>
      i === 0 || i === 1 ? Math.SQRT1_2 : v,
    );

    const plan = planAnswer(query, index());

    if (plan.kind !== "grounded") throw new Error("unreachable");
    expect(plan.selected.map((s) => s.chunk.id).sort()).toEqual(["a", "b"]);
  });
});
