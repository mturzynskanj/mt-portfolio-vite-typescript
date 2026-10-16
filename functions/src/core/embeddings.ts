import { EMBEDDING_DIM, EMBEDDING_MODEL } from "./config";

/**
 * The only module that knows which embeddings provider we use.
 *
 * Anthropic ships no embeddings endpoint, so generation (Claude) and embedding
 * (Voyage) come from different providers. Confining the provider to one file
 * means swapping it — or moving to Firestore vector search, which still needs
 * vectors from somewhere — touches exactly this module.
 *
 * NOTE: verify the model id, the `input_type` parameter name and the per-request
 * batch ceiling against Voyage's current API reference before first run. The
 * shape below matches their documented `/v1/embeddings` contract.
 */

const VOYAGE_ENDPOINT = "https://api.voyageai.com/v1/embeddings";

/**
 * Voyage accepts asymmetric embedding: documents and queries are embedded with
 * different prefixes, which measurably improves retrieval over treating both
 * the same way.
 */
type InputType = "document" | "query";

/** Conservative — Voyage's documented ceiling is higher. */
const BATCH_SIZE = 64;

export class EmbeddingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmbeddingError";
  }
}

interface VoyageResponse {
  data?: { embedding?: unknown; index?: number }[];
}

const requestBatch = async (
  apiKey: string,
  input: string[],
  inputType: InputType,
): Promise<number[][]> => {
  let response: Response;
  try {
    response = await fetch(VOYAGE_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input,
        model: EMBEDDING_MODEL,
        input_type: inputType,
      }),
    });
  } catch {
    // Network-level failure: never surface the cause to a caller that might
    // echo it, since a proxy error can carry the URL and therefore the key.
    throw new EmbeddingError("embeddings provider unreachable");
  }

  if (!response.ok) {
    throw new EmbeddingError(
      `embeddings provider returned ${response.status}`,
    );
  }

  const body = (await response.json()) as VoyageResponse;
  const rows = body.data;
  if (!Array.isArray(rows) || rows.length !== input.length) {
    throw new EmbeddingError("embeddings provider returned a malformed batch");
  }

  // Responses are documented as ordered, but `index` is authoritative — relying
  // on array position would silently scramble vectors if that ever changed.
  const ordered: number[][] = new Array(input.length);
  rows.forEach((row, position) => {
    const at = typeof row.index === "number" ? row.index : position;
    const vector = row.embedding;
    if (
      !Array.isArray(vector) ||
      vector.length !== EMBEDDING_DIM ||
      !vector.every((n) => typeof n === "number")
    ) {
      throw new EmbeddingError(
        `embeddings provider returned an unexpected vector shape (expected ${EMBEDDING_DIM} numbers)`,
      );
    }
    ordered[at] = vector as number[];
  });

  if (ordered.some((v) => v === undefined)) {
    throw new EmbeddingError("embeddings provider returned a gapped batch");
  }
  return ordered;
};

/** Embeds corpus chunks at build time, in batches, preserving input order. */
export const embedDocuments = async (
  apiKey: string,
  texts: string[],
): Promise<number[][]> => {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    vectors.push(...(await requestBatch(apiKey, batch, "document")));
  }
  return vectors;
};

/** Embeds one visitor question at query time. */
export const embedQuery = async (
  apiKey: string,
  question: string,
): Promise<number[]> => {
  const [vector] = await requestBatch(apiKey, [question], "query");
  return vector;
};
