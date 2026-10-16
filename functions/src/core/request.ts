import {
  ALLOWED_ORIGINS,
  EMBEDDING_DIM,
  EMBEDDING_MODEL,
  MAX_QUESTION_CHARS,
  RELEVANCE_FLOOR,
} from "./config";
import { isCorpusIndex } from "./schema";
import type { AskErrorCode, AskTurn, CorpusIndex } from "./schema";
import { scoreChunks, selectTopChunks, type ScoredChunk } from "./similarity";

/**
 * Request validation and the retrieval decision, separated from the Firebase
 * runtime so the rules that matter — what gets rejected, when we refuse to call
 * the model — are testable without an emulator or a paid API call.
 */

export interface ValidRequest {
  question: string;
  history: AskTurn[];
}

export interface RequestRejection {
  code: AskErrorCode;
  status: number;
  message: string;
}

export type ValidationResult =
  | { ok: true; value: ValidRequest }
  | { ok: false; error: RequestRejection };

const isTurn = (value: unknown): value is AskTurn => {
  if (value === null || typeof value !== "object") return false;
  const turn = value as Record<string, unknown>;
  return (
    (turn.role === "user" || turn.role === "assistant") &&
    typeof turn.content === "string"
  );
};

/**
 * Validates the posted body. Every rejection here happens before any paid call
 * and before the response is committed to streaming, so it can carry a real
 * HTTP status.
 */
export const validateRequest = (body: unknown): ValidationResult => {
  if (body === null || typeof body !== "object") {
    return {
      ok: false,
      error: {
        code: "bad_request",
        status: 400,
        message: "Expected a JSON object body.",
      },
    };
  }

  const { question, history } = body as Record<string, unknown>;

  if (typeof question !== "string" || question.trim().length === 0) {
    return {
      ok: false,
      error: {
        code: "question_empty",
        status: 400,
        message: "Ask a question first.",
      },
    };
  }

  if (question.length > MAX_QUESTION_CHARS) {
    return {
      ok: false,
      error: {
        code: "question_too_long",
        status: 400,
        message: `That question is too long — keep it under ${MAX_QUESTION_CHARS} characters.`,
      },
    };
  }

  if (history !== undefined && !Array.isArray(history)) {
    return {
      ok: false,
      error: {
        code: "bad_request",
        status: 400,
        message: "`history` must be an array when provided.",
      },
    };
  }

  return {
    ok: true,
    value: {
      question: question.trim(),
      // Malformed turns are dropped rather than rejecting the whole request:
      // a visitor should not lose their question to a client-side bug.
      history: Array.isArray(history) ? history.filter(isTurn) : [],
    },
  };
};

/** Exact-match origin check — no wildcards, no subdomain inference. */
export const isAllowedOrigin = (origin: string | undefined): boolean =>
  typeof origin === "string" && ALLOWED_ORIGINS.includes(origin);

export type IndexLoad =
  | { ok: true; index: CorpusIndex }
  | { ok: false; reason: string };

/**
 * Validates a loaded index against the configuration the function is running
 * with. A model or dimension mismatch is the one failure mode that would
 * otherwise go unnoticed: the maths still works, the rankings are meaningless.
 */
export const loadIndex = (raw: unknown): IndexLoad => {
  if (!isCorpusIndex(raw)) {
    return { ok: false, reason: "index is missing or structurally invalid" };
  }
  if (raw.chunks.length === 0) {
    return { ok: false, reason: "index is empty — no content has been indexed" };
  }
  if (raw.model !== EMBEDDING_MODEL) {
    return {
      ok: false,
      reason: `index was built with "${raw.model}" but this function embeds queries with "${EMBEDDING_MODEL}"`,
    };
  }
  if (raw.dim !== EMBEDDING_DIM) {
    return {
      ok: false,
      reason: `index has ${raw.dim}-dimension vectors but this function expects ${EMBEDDING_DIM}`,
    };
  }
  return { ok: true, index: raw };
};

export type AnswerPlan =
  | { kind: "no_information"; bestScore: number }
  | { kind: "grounded"; selected: ScoredChunk[]; bestScore: number };

/**
 * Decides whether we have good enough context to ask the model at all, and
 * which chunks to send.
 *
 * The floor does two jobs. Applied to the best score, it is the refusal gate:
 * below it we return the canned answer with no generation call — the cheapest
 * path, and the one that cannot fabricate. Applied per chunk, it keeps
 * irrelevant material out of the context window even when *something* in the
 * corpus did match, so the model is never handed a section about one job while
 * being asked about another.
 */
export const planAnswer = (
  queryVector: readonly number[],
  index: CorpusIndex,
): AnswerPlan => {
  const ranked = scoreChunks(queryVector, index.chunks);
  const bestScore = ranked.length > 0 ? ranked[0].score : 0;

  if (ranked.length === 0 || bestScore < RELEVANCE_FLOOR) {
    return { kind: "no_information", bestScore };
  }

  const selected = selectTopChunks(
    queryVector,
    index.chunks,
    undefined,
    undefined,
    RELEVANCE_FLOOR,
  );
  return { kind: "grounded", selected, bestScore };
};
