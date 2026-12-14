/**
 * Shared shapes for the retrieval index, the authored content front matter, and
 * the SSE wire protocol between `ask.ts` and the browser panel.
 *
 * Pure: no Node, Firebase or provider imports, so every consumer (indexer,
 * function, tests) can depend on it freely.
 */

export type ContentKind = "project" | "cv" | "case-study";

export const CONTENT_KINDS: readonly ContentKind[] = [
  "project",
  "cv",
  "case-study",
];

/** Front matter every authored Markdown file in `_content/` must carry. */
export interface FrontMatter {
  /** Stable slug, unique across the whole corpus. */
  id: string;
  title: string;
  kind: ContentKind;
  /**
   * Where a citation for this document should send the visitor: an in-app route
   * plus an optional hash, e.g. `/resume#experience-wells-fargo`.
   */
  citationPath: string;
}

/** One retrievable section, before embedding. */
export interface Chunk {
  /** `${sourceId}#${ordinal}` — stable as long as the heading layout is. */
  id: string;
  sourceId: string;
  docTitle: string;
  kind: ContentKind;
  /** Heading ancestry within the document, outermost first. */
  headingPath: string[];
  citationPath: string;
  text: string;
  /** Hash of `text`, so unchanged chunks can skip re-embedding. */
  textHash: string;
}

export interface EmbeddedChunk extends Chunk {
  vector: number[];
}

export interface CorpusIndex {
  /** Embedding model that produced every vector here. */
  model: string;
  /** Vector length, asserted at function load time. */
  dim: number;
  builtAt: string;
  /** Hash over all source files, for staleness detection. */
  contentHash: string;
  chunks: EmbeddedChunk[];
}

/** What the panel renders beneath a completed answer. */
export interface Citation {
  docTitle: string;
  heading: string;
  citationPath: string;
}

export interface AskTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AskRequestBody {
  question: string;
  history?: AskTurn[];
}

export type AskErrorCode =
  | "bad_request"
  | "question_empty"
  | "question_too_long"
  | "forbidden_origin"
  | "app_check_failed"
  | "rate_limited"
  | "daily_cap_reached"
  | "index_unavailable"
  | "upstream_embeddings"
  | "upstream_model"
  | "internal";

/** SSE frames, in the order the panel expects them. */
export type AskEvent =
  | { type: "token"; text: string }
  | { type: "citations"; citations: Citation[] }
  | { type: "done" }
  | { type: "error"; code: AskErrorCode; message: string };

// --- validators -------------------------------------------------------------

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;

export const isContentKind = (v: unknown): v is ContentKind =>
  CONTENT_KINDS.includes(v as ContentKind);

/**
 * Validates raw parsed front matter. Returns the reasons it failed rather than
 * throwing, so the indexer can report every problem with the offending
 * filename in one pass.
 */
export const validateFrontMatter = (
  raw: unknown,
): { ok: true; value: FrontMatter } | { ok: false; errors: string[] } => {
  const errors: string[] = [];
  if (raw === null || typeof raw !== "object") {
    return { ok: false, errors: ["front matter is missing or not a mapping"] };
  }
  const fm = raw as Record<string, unknown>;

  if (!isNonEmptyString(fm.id)) errors.push("`id` is required");
  else if (!/^[a-z0-9][a-z0-9-]*$/.test(fm.id)) {
    errors.push("`id` must be lowercase kebab-case");
  }
  if (!isNonEmptyString(fm.title)) errors.push("`title` is required");
  if (!isContentKind(fm.kind)) {
    errors.push(`\`kind\` must be one of ${CONTENT_KINDS.join(", ")}`);
  }
  if (!isNonEmptyString(fm.citationPath)) {
    errors.push("`citationPath` is required");
  } else if (!(fm.citationPath as string).startsWith("/")) {
    errors.push("`citationPath` must start with `/`");
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      id: fm.id as string,
      title: fm.title as string,
      kind: fm.kind as ContentKind,
      citationPath: fm.citationPath as string,
    },
  };
};

/**
 * Structural check for a loaded `corpus.json`. Deliberately strict: a corrupt
 * or truncated index must fail loudly at cold start rather than produce
 * meaningless rankings.
 */
export const isCorpusIndex = (v: unknown): v is CorpusIndex => {
  if (v === null || typeof v !== "object") return false;
  const idx = v as Record<string, unknown>;
  if (!isNonEmptyString(idx.model)) return false;
  if (typeof idx.dim !== "number" || !Number.isInteger(idx.dim) || idx.dim <= 0) {
    return false;
  }
  if (!isNonEmptyString(idx.builtAt)) return false;
  if (typeof idx.contentHash !== "string") return false;
  if (!Array.isArray(idx.chunks)) return false;

  return idx.chunks.every((c) => {
    if (c === null || typeof c !== "object") return false;
    const chunk = c as Record<string, unknown>;
    return (
      isNonEmptyString(chunk.id) &&
      isNonEmptyString(chunk.sourceId) &&
      isNonEmptyString(chunk.docTitle) &&
      isNonEmptyString(chunk.citationPath) &&
      isNonEmptyString(chunk.text) &&
      isNonEmptyString(chunk.textHash) &&
      Array.isArray(chunk.headingPath) &&
      Array.isArray(chunk.vector) &&
      (chunk.vector as unknown[]).length === idx.dim &&
      (chunk.vector as unknown[]).every((n) => typeof n === "number")
    );
  });
};
