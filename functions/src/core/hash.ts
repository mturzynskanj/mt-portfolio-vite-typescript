import { createHash } from "node:crypto";

/**
 * Short content hash used for two things: per-chunk change detection (so the
 * indexer can skip re-embedding unchanged text) and a corpus-wide staleness
 * fingerprint. 16 hex chars is ample for both — collisions here cost a stale
 * vector, not a correctness bug.
 */
export const hashText = (text: string): string =>
  createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);

/** Order-independent fingerprint over a set of per-file hashes. */
export const combineHashes = (hashes: string[]): string =>
  hashText([...hashes].sort().join(":"));
