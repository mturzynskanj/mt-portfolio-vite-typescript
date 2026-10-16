import { CONTEXT_TOKEN_BUDGET, TOP_K, estimateTokens } from "./config";
import type { EmbeddedChunk } from "./schema";

/**
 * Cosine similarity. Returns 0 for a zero-magnitude vector rather than NaN, so
 * a degenerate embedding can never win a ranking by accident.
 */
export const cosine = (a: readonly number[], b: readonly number[]): number => {
  if (a.length !== b.length) {
    throw new Error(
      `cosine: dimension mismatch (${a.length} vs ${b.length})`,
    );
  }

  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
};

export interface ScoredChunk {
  chunk: EmbeddedChunk;
  score: number;
}

/** Every chunk scored against the query, best first. */
export const scoreChunks = (
  queryVector: readonly number[],
  chunks: readonly EmbeddedChunk[],
): ScoredChunk[] =>
  chunks
    .map((chunk) => ({ chunk, score: cosine(queryVector, chunk.vector) }))
    .sort((a, b) => b.score - a.score);

/**
 * Picks the context for one question: best-scoring chunks first, capped by a
 * count, a token budget, and a minimum score.
 *
 * `minScore` matters more than it looks. Without it, top-K happily includes
 * chunks with a similarity of zero — material about something else entirely —
 * which costs tokens and gives the model irrelevant text it may try to use.
 * Filtering before the budget also means an excluded chunk doesn't consume
 * budget a relevant one could have had.
 *
 * A chunk that would breach the budget is skipped rather than ending the scan,
 * so a single large chunk cannot starve several smaller, still-relevant ones.
 * At portfolio scale this is a few dozen dot products — well under a
 * millisecond, and the reason no vector database is involved.
 */
export const selectTopChunks = (
  queryVector: readonly number[],
  chunks: readonly EmbeddedChunk[],
  limit: number = TOP_K,
  tokenBudget: number = CONTEXT_TOKEN_BUDGET,
  minScore = Number.NEGATIVE_INFINITY,
): ScoredChunk[] => {
  const selected: ScoredChunk[] = [];
  let spent = 0;

  for (const scored of scoreChunks(queryVector, chunks)) {
    if (selected.length >= limit) break;
    if (scored.score < minScore) break; // sorted, so nothing after qualifies
    const cost = estimateTokens(scored.chunk.text);
    if (spent + cost > tokenBudget) continue;
    selected.push(scored);
    spent += cost;
  }

  return selected;
};
