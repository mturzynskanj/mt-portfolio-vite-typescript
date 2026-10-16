import { describe, expect, it, vi } from "vitest";
import {
  ContentError,
  buildCorpus,
  collectChunks,
  contentHashOf,
} from "./corpus";
import { EMBEDDING_DIM, EMBEDDING_MODEL } from "./config";
import type { CorpusIndex } from "./schema";
import type { SourceFile } from "./corpus";

/** Prose long enough to clear the runt threshold. */
const prose = (word: string) => `${word} `.repeat(120).trim();

const doc = (
  id: string,
  body = `# Role\n${prose(id)}`,
  extra: Record<string, string> = {},
): SourceFile => ({
  path: `_content/cv/${id}.md`,
  raw: [
    "---",
    `id: ${id}`,
    `title: ${id} title`,
    "kind: cv",
    `citationPath: /resume#${id}`,
    ...Object.entries(extra).map(([k, v]) => `${k}: ${v}`),
    "---",
    "",
    body,
  ].join("\n"),
});

/** Deterministic fake embedder: distinct, correctly sized vectors. */
const fakeEmbedder = (seed = 1) =>
  vi.fn(async (texts: string[]) =>
    texts.map((_, i) =>
      Array.from({ length: EMBEDDING_DIM }, (_, d) =>
        d === (i + seed) % EMBEDDING_DIM ? 1 : 0,
      ),
    ),
  );

const fixedNow = () => new Date("2026-10-16T12:00:00.000Z");

describe("contentHashOf", () => {
  it("is stable for the same inputs regardless of order", () => {
    const a = doc("alpha");
    const b = doc("beta");

    expect(contentHashOf([a, b])).toBe(contentHashOf([b, a]));
  });

  it("changes when any file's content changes", () => {
    const before = contentHashOf([doc("alpha")]);
    const after = contentHashOf([doc("alpha", "# Role\ndifferent body")]);

    expect(after).not.toBe(before);
  });

  it("changes when a file is renamed", () => {
    const original = doc("alpha");
    const renamed = { ...original, path: "_content/cv/moved.md" };

    expect(contentHashOf([renamed])).not.toBe(contentHashOf([original]));
  });
});

describe("collectChunks", () => {
  it("chunks every valid document", () => {
    const chunks = collectChunks([doc("alpha"), doc("beta")]);

    expect(chunks.map((c) => c.sourceId).sort()).toEqual(["alpha", "beta"]);
  });

  it("fails on an empty content directory", () => {
    expect(() => collectChunks([])).toThrow(ContentError);
    expect(() => collectChunks([])).toThrow(/content directory is empty/);
  });

  it("names the file when front matter is absent", () => {
    const bare: SourceFile = {
      path: "_content/cv/no-front-matter.md",
      raw: "# Just a heading\nand prose.",
    };

    expect(() => collectChunks([bare])).toThrow(
      /_content\/cv\/no-front-matter\.md/,
    );
  });

  it("names both files on a duplicate id", () => {
    const first = doc("alpha");
    const second = { ...doc("alpha"), path: "_content/projects/alpha.md" };

    try {
      collectChunks([first, second]);
      throw new Error("expected collectChunks to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(ContentError);
      const message = (error as ContentError).message;
      expect(message).toContain("_content/projects/alpha.md");
      expect(message).toContain("_content/cv/alpha.md");
      expect(message).toContain('duplicate id "alpha"');
    }
  });

  it("reports problems from several files in one pass", () => {
    const missingId: SourceFile = {
      path: "_content/cv/a.md",
      raw: "---\ntitle: A\nkind: cv\ncitationPath: /resume\n---\nbody",
    };
    const badKind = doc("beta", `# Role\n${prose("beta")}`, { kind: "blog" });

    try {
      collectChunks([missingId, badKind]);
      throw new Error("expected collectChunks to throw");
    } catch (error) {
      const problems = (error as ContentError).problems;
      expect(problems.some((p) => p.includes("_content/cv/a.md"))).toBe(true);
      expect(problems.some((p) => p.includes("beta.md"))).toBe(true);
    }
  });

  it("rejects a document with front matter but no body", () => {
    expect(() => collectChunks([doc("alpha", "   ")])).toThrow(
      /no body content/,
    );
  });
});

describe("buildCorpus", () => {
  it("produces one correctly sized vector per chunk and records the model", async () => {
    const embed = fakeEmbedder();

    const { index, embedded, reused } = await buildCorpus(
      [doc("alpha"), doc("beta")],
      null,
      embed,
      fixedNow,
    );

    expect(index.model).toBe(EMBEDDING_MODEL);
    expect(index.dim).toBe(EMBEDDING_DIM);
    expect(index.builtAt).toBe("2026-10-16T12:00:00.000Z");
    expect(index.chunks).toHaveLength(2);
    for (const chunk of index.chunks) {
      expect(chunk.vector).toHaveLength(EMBEDDING_DIM);
    }
    expect(embedded).toBe(2);
    expect(reused).toBe(0);
  });

  it("reuses every vector when nothing changed", async () => {
    const files = [doc("alpha"), doc("beta")];
    const first = await buildCorpus(files, null, fakeEmbedder(), fixedNow);

    const embed = fakeEmbedder();
    const second = await buildCorpus(files, first.index, embed, fixedNow);

    expect(embed).not.toHaveBeenCalled();
    expect(second.embedded).toBe(0);
    expect(second.reused).toBe(2);
    expect(second.index.chunks.map((c) => c.vector)).toEqual(
      first.index.chunks.map((c) => c.vector),
    );
  });

  it("re-embeds only the chunks whose text changed", async () => {
    const files = [doc("alpha"), doc("beta")];
    const first = await buildCorpus(files, null, fakeEmbedder(), fixedNow);

    const edited = [doc("alpha", `# Role\n${prose("rewritten")}`), doc("beta")];
    const embed = fakeEmbedder(2);
    const second = await buildCorpus(edited, first.index, embed, fixedNow);

    expect(embed).toHaveBeenCalledTimes(1);
    expect(embed.mock.calls[0][0]).toHaveLength(1);
    expect(embed.mock.calls[0][0][0]).toContain("rewritten");
    expect(second.embedded).toBe(1);
    expect(second.reused).toBe(1);
  });

  it("re-embeds everything when the previous index used another model", async () => {
    const files = [doc("alpha")];
    const first = await buildCorpus(files, null, fakeEmbedder(), fixedNow);
    const foreign: CorpusIndex = { ...first.index, model: "some-other-model" };

    const embed = fakeEmbedder();
    const result = await buildCorpus(files, foreign, embed, fixedNow);

    expect(embed).toHaveBeenCalledTimes(1);
    expect(result.embedded).toBe(1);
  });

  it("re-embeds everything when the previous index used another dimension", async () => {
    const files = [doc("alpha")];
    const first = await buildCorpus(files, null, fakeEmbedder(), fixedNow);
    const foreign: CorpusIndex = { ...first.index, dim: 256 };

    const embed = fakeEmbedder();
    await buildCorpus(files, foreign, embed, fixedNow);

    expect(embed).toHaveBeenCalledTimes(1);
  });

  it("rounds stored vectors so the committed index stays reviewable", async () => {
    const embed = vi.fn(async (texts: string[]) =>
      texts.map(() =>
        Array.from({ length: EMBEDDING_DIM }, (_, d) =>
          d === 0 ? 0.123456789 : 0,
        ),
      ),
    );

    const { index } = await buildCorpus([doc("alpha")], null, embed, fixedNow);

    expect(index.chunks[0].vector[0]).toBe(0.123457);
  });

  it("records the content fingerprint for staleness detection", async () => {
    const files = [doc("alpha")];

    const { index } = await buildCorpus(files, null, fakeEmbedder(), fixedNow);

    expect(index.contentHash).toBe(contentHashOf(files));
  });

  it("fails when the embedder returns the wrong number of vectors", async () => {
    const embed = vi.fn(async () => []);

    await expect(
      buildCorpus([doc("alpha")], null, embed, fixedNow),
    ).rejects.toThrow(/returned 0 vectors for 1 chunks/);
  });

  it("fails when the embedder returns a wrongly sized vector", async () => {
    const embed = vi.fn(async (texts: string[]) => texts.map(() => [1, 2, 3]));

    await expect(
      buildCorpus([doc("alpha")], null, embed, fixedNow),
    ).rejects.toThrow(/3-dimension vector/);
  });
});
