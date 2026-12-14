import Anthropic from "@anthropic-ai/sdk";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import { Timestamp, getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import type { Request } from "firebase-functions/v2/https";
// `onRequest` hands the handler an Express response; firebase-functions does
// not re-export the type, so take it from the express types it depends on.
import type { Response } from "express";

import rawCorpus from "./index/corpus.json";
import {
  GENERATION_MODEL,
  MAX_OUTPUT_TOKENS,
  NO_INFORMATION_ANSWER,
} from "./core/config";
import { EmbeddingError, embedQuery } from "./core/embeddings";
import { checkAndRecord, clientKey, type CounterStore } from "./core/limits";
import { buildCitations, buildMessages } from "./core/prompt";
import {
  isAllowedOrigin,
  loadIndex,
  planAnswer,
  validateRequest,
  type RequestRejection,
} from "./core/request";
import type { AskEvent } from "./core/schema";

/**
 * The "Ask about my work" endpoint.
 *
 * Thin by design: every rule worth testing lives in `core/`, which has no
 * Firebase or provider imports. This module is the glue — CORS, App Check,
 * counters, SSE framing, and the streaming generation call.
 *
 * Why `onRequest` + SSE rather than a callable: `httpsCallable().stream()` does
 * not exist in the pinned `firebase@10.4.0` web SDK, and Firebase Hosting
 * buffers responses, which breaks SSE through a rewrite. So the browser calls
 * this function's own URL directly with an explicit origin allowlist.
 *
 * Error contract, which the panel depends on:
 *   - failures detected BEFORE streaming starts -> JSON body + a real status
 *   - failures AFTER the stream is open          -> an SSE `error` frame
 * Nothing on either path carries a key, a stack trace, or prompt text.
 */

const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY");
const VOYAGE_API_KEY = defineSecret("VOYAGE_API_KEY");
/** Salts the per-client counter keys so they are not raw IP hashes. */
const RATE_LIMIT_SALT = defineSecret("RATE_LIMIT_SALT");

if (getApps().length === 0) initializeApp();

/**
 * Parsed and validated once at cold start, then shared by every warm
 * invocation. A model or dimension mismatch is caught here rather than
 * producing meaningless rankings at request time.
 */
const INDEX = loadIndex(rawCorpus);
if (!INDEX.ok) {
  logger.error(`ask: retrieval index unusable — ${INDEX.reason}`);
}

const COUNTERS = "askUsage";

const firestoreStore = (): CounterStore => {
  const db = getFirestore();
  return {
    read: async (key) => {
      const snap = await db.collection(COUNTERS).doc(key).get();
      const count = snap.get("count");
      return typeof count === "number" ? count : null;
    },
    write: async (key, count, expiresAt) => {
      await db
        .collection(COUNTERS)
        .doc(key)
        .set({ count, expiresAt: Timestamp.fromDate(expiresAt) });
    },
  };
};

const applyCors = (req: Request, res: Response): boolean => {
  const origin = req.get("Origin");
  if (!isAllowedOrigin(origin)) return false;

  res.setHeader("Access-Control-Allow-Origin", origin as string);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, X-Firebase-AppCheck",
  );
  res.setHeader("Access-Control-Max-Age", "3600");
  res.setHeader("Vary", "Origin");
  return true;
};

const rejectJson = (res: Response, error: RequestRejection) => {
  res.status(error.status).json({ code: error.code, message: error.message });
};

/** Opens the SSE response. After this the status code is fixed at 200. */
const openStream = (res: Response) => {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  // Discourages any intermediary from buffering the stream.
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
};

const send = (res: Response, event: AskEvent) => {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
  // Express's compression middleware exposes `flush`; Cloud Run's bare
  // response does not. Either way the write above has already happened.
  const flushable = res as Response & { flush?: () => void };
  if (typeof flushable.flush === "function") flushable.flush();
};

/**
 * Streams a fixed string as token frames, so the panel's rendering path is
 * identical whether the answer came from the model or from the refusal branch.
 */
const streamCannedAnswer = (res: Response, answer: string) => {
  for (const piece of answer.match(/[^.!?]+[.!?]*\s*/g) ?? [answer]) {
    send(res, { type: "token", text: piece });
  }
};

const handler = async (req: Request, res: Response): Promise<void> => {
  if (!applyCors(req, res)) {
    // No CORS headers are set, so a browser would block the response anyway;
    // the explicit 403 keeps the behaviour legible in logs and tests.
    rejectJson(res, {
      code: "forbidden_origin",
      status: 403,
      message: "Origin not allowed.",
    });
    return;
  }

  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }
  if (req.method !== "POST") {
    rejectJson(res, {
      code: "bad_request",
      status: 405,
      message: "Use POST.",
    });
    return;
  }

  // --- everything below, up to openStream, can still fail with a status ---

  const validated = validateRequest(req.body);
  if (!validated.ok) {
    rejectJson(res, validated.error);
    return;
  }
  const { question, history } = validated.value;

  const appCheckToken = req.get("X-Firebase-AppCheck");
  if (!appCheckToken) {
    rejectJson(res, {
      code: "app_check_failed",
      status: 401,
      message: "Missing App Check token.",
    });
    return;
  }
  try {
    await getAppCheck().verifyToken(appCheckToken);
  } catch {
    logger.warn("ask: App Check verification failed");
    rejectJson(res, {
      code: "app_check_failed",
      status: 401,
      message: "Could not verify this request came from the site.",
    });
    return;
  }

  if (!INDEX.ok) {
    rejectJson(res, {
      code: "index_unavailable",
      status: 503,
      message: "The assistant is temporarily unavailable.",
    });
    return;
  }

  const ip = req.ip ?? req.get("X-Forwarded-For")?.split(",")[0]?.trim() ?? "";
  const decision = await checkAndRecord(
    firestoreStore(),
    clientKey(ip, RATE_LIMIT_SALT.value()),
    new Date(),
  );
  if (!decision.allowed) {
    rejectJson(
      res,
      decision.reason === "rate_limited"
        ? {
            code: "rate_limited",
            status: 429,
            message:
              "That's a lot of questions in a short time — try again shortly.",
          }
        : {
            code: "daily_cap_reached",
            status: 429,
            message:
              "The assistant has hit its limit for today. Please try again tomorrow.",
          },
    );
    return;
  }

  let queryVector: number[];
  try {
    queryVector = await embedQuery(VOYAGE_API_KEY.value(), question);
  } catch (error) {
    logger.error(
      `ask: embeddings failed — ${error instanceof EmbeddingError ? error.message : "unknown"}`,
    );
    rejectJson(res, {
      code: "upstream_embeddings",
      status: 502,
      message: "Couldn't process that question right now.",
    });
    return;
  }

  const plan = planAnswer(queryVector, INDEX.index);

  // --- committed to streaming from here ---
  openStream(res);

  if (plan.kind === "no_information") {
    logger.info(
      `ask: below relevance floor (best ${plan.bestScore.toFixed(3)}) — no generation call`,
    );
    streamCannedAnswer(res, NO_INFORMATION_ANSWER);
    send(res, { type: "citations", citations: [] });
    send(res, { type: "done" });
    res.end();
    return;
  }

  const controller = new AbortController();
  // A visitor who closes the panel mid-answer should stop costing money.
  req.on("close", () => controller.abort());

  const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
  const built = buildMessages(question, plan.selected, history);

  try {
    const stream = anthropic.beta.messages.stream(
      {
        model: GENERATION_MODEL,
        max_tokens: MAX_OUTPUT_TOKENS,
        system: built.system,
        messages: built.messages,
        thinking: { type: "adaptive" },
        // Low effort suits a short extractive answer and keeps both latency to
        // first token and cost down. Thinking stays on (its `display` defaults
        // to omitted, so no reasoning text reaches the client) — disabling it
        // on Opus 5 risks leaking `<thinking>` tags into the visible answer.
        output_config: { effort: "low" },
        // Opt into server-side refusal fallbacks: on a policy decline the same
        // request is re-run on a fallback model inside the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      },
      { signal: controller.signal },
    );

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        send(res, { type: "token", text: event.delta.text });
      }
    }

    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") {
      logger.warn("ask: generation refused by the model");
      send(res, {
        type: "error",
        code: "upstream_model",
        message: "I can't answer that one. Try asking about Maria's work.",
      });
      res.end();
      return;
    }

    send(res, {
      type: "citations",
      citations: buildCitations(plan.selected),
    });
    send(res, { type: "done" });
    res.end();
  } catch (error) {
    if (controller.signal.aborted) {
      // The visitor left; nothing to report and nobody to report it to.
      res.end();
      return;
    }
    // Log class + message for diagnostics; never log request body/keys.
    logger.error(
      `ask: generation failed — ${error instanceof Error ? `${error.name}: ${error.message}` : "unknown"}`,
    );
    send(res, {
      type: "error",
      code: "upstream_model",
      message: "Something went wrong generating that answer.",
    });
    res.end();
  }
};

export const ask = onRequest(
  {
    region: "us-central1",
    secrets: [ANTHROPIC_API_KEY, VOYAGE_API_KEY, RATE_LIMIT_SALT],
    // Caps concurrent spend as well as runaway scaling.
    maxInstances: 10,
    memory: "512MiB",
    timeoutSeconds: 120,
    cors: false,
  },
  (req, res) => handler(req, res),
);

/** Exported for tests; not part of the deployed surface. */
export const __testing = { handler };
