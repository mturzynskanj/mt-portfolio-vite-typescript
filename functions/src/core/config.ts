/**
 * Every tunable in one place, so the retrieval behaviour can be re-calibrated
 * without hunting through modules.
 */

// --- chunking ---------------------------------------------------------------
// Bounds are in *estimated* tokens (see `estimateTokens`). A heuristic is
// deliberate here: calling a tokenizer API once per candidate section at build
// time would cost real money to enforce what is only a size guardrail.

// The three thresholds form one policy: anything under MIN is too small to
// rank on its own and gets folded into a neighbour; merging stops at
// MERGE_CEILING so folding runts can't assemble an unwieldy chunk; anything
// over HARD_MAX is split on paragraph boundaries.

/** Below this, a section is merged into a neighbour instead of standing alone. */
export const CHUNK_MIN_TOKENS = 80;
/** Merging runts never grows a chunk beyond this. */
export const CHUNK_MERGE_CEILING_TOKENS = 900;
/** Above this, a section is split on paragraph boundaries. */
export const CHUNK_HARD_MAX_TOKENS = 1200;

// --- retrieval --------------------------------------------------------------

/** Most chunks ever sent to the model as context. */
export const TOP_K = 6;
/** Hard ceiling on context size, enforced after top-K selection. */
export const CONTEXT_TOKEN_BUDGET = 4000;
/**
 * Minimum cosine similarity for the best-matching chunk before we are willing
 * to ask the model for a grounded answer at all.
 *
 * NOT yet calibrated. 0.35 is a starting point; it must be tuned against a set
 * of known-covered and known-uncovered questions (see the plan's verification
 * step 6) before this ships. Too low and ungrounded answers leak through; too
 * high and covered questions get refused.
 */
export const RELEVANCE_FLOOR = 0.35;

// --- input caps -------------------------------------------------------------

export const MAX_QUESTION_CHARS = 500;
/** Prior turns forwarded as context (user + assistant messages combined). */
export const MAX_HISTORY_TURNS = 6;

// --- abuse / spend bounds ---------------------------------------------------

export const PER_IP_HOURLY_LIMIT = 10;
export const GLOBAL_DAILY_LIMIT = 300;

// --- providers --------------------------------------------------------------

/**
 * Anthropic ships no embeddings endpoint, so embeddings come from Voyage while
 * generation stays on Claude. Both values are written into the index header and
 * asserted at function load time, which is what makes a model/dimension
 * mismatch detectable instead of silently producing nonsense rankings.
 */
export const EMBEDDING_MODEL = "voyage-3-large";
export const EMBEDDING_DIM = 1024;

export const GENERATION_MODEL = "claude-opus-5";
/**
 * Deliberately low. These are short grounded answers, and this is the hard
 * per-question ceiling on output spend.
 */
export const MAX_OUTPUT_TOKENS = 1024;

// --- CORS -------------------------------------------------------------------

export const ALLOWED_ORIGINS: readonly string[] = [
  "https://maria-turzynska-portfolio-2026.web.app",
  "https://maria-turzynska-portfolio-2023.firebaseapp.com",
  "http://localhost:5173",
];

// --- canned responses -------------------------------------------------------

/**
 * Returned verbatim, without calling the model, when nothing in the corpus is
 * relevant enough. Streaming a fixed string keeps the panel's rendering path
 * identical for covered and uncovered questions.
 */
export const NO_INFORMATION_ANSWER =
  "I don't have anything in Maria's own notes that covers that. " +
  "I can only answer from what she's written up about her projects, CV and " +
  "case studies — try asking about a technology she's worked with, a specific " +
  "employer, or one of the projects listed in the portfolio.";

/**
 * Rough token estimate: ~4 characters per token for English prose. Used for
 * chunk sizing and the context budget only — never for billing or for anything
 * the model's own accounting depends on.
 */
export const estimateTokens = (text: string): number =>
  Math.ceil(text.length / 4);
