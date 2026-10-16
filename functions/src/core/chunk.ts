import {
  CHUNK_HARD_MAX_TOKENS,
  CHUNK_MERGE_CEILING_TOKENS,
  CHUNK_MIN_TOKENS,
  estimateTokens,
} from "./config";
import { hashText } from "./hash";
import type { Chunk, FrontMatter } from "./schema";

/** A heading-delimited span of the document, before size normalisation. */
interface Section {
  headingPath: string[];
  text: string;
}

const HEADING_RE = /^(#{1,6})\s+(.*\S)\s*$/;
/** Fenced code blocks must not be scanned for headings. */
const FENCE_RE = /^\s*(```|~~~)/;

/**
 * Splits a Markdown body on its own heading structure, so each section is a
 * span a citation can meaningfully point at.
 *
 * Content appearing before the first heading becomes a leading section with an
 * empty `headingPath`.
 */
export const splitIntoSections = (body: string): Section[] => {
  const sections: Section[] = [];
  const stack: string[] = [];
  let current: Section = { headingPath: [], text: "" };
  let inFence = false;

  const flush = () => {
    if (current.text.trim().length > 0) {
      sections.push({ ...current, text: current.text.trim() });
    }
  };

  for (const line of body.split(/\r?\n/)) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence;
      current.text += line + "\n";
      continue;
    }

    const heading = inFence ? null : HEADING_RE.exec(line);
    if (heading) {
      flush();
      const depth = heading[1].length;
      const title = heading[2];
      stack.length = Math.min(stack.length, depth - 1);
      while (stack.length < depth - 1) stack.push("");
      stack[depth - 1] = title;
      current = { headingPath: stack.filter(Boolean).slice(), text: "" };
    } else {
      current.text += line + "\n";
    }
  }
  flush();

  return sections;
};

/** Splits on blank-line paragraph boundaries, keeping fenced blocks intact. */
const splitParagraphs = (text: string): string[] => {
  const paragraphs: string[] = [];
  let buffer: string[] = [];
  let inFence = false;

  const flush = () => {
    const joined = buffer.join("\n").trim();
    if (joined.length > 0) paragraphs.push(joined);
    buffer = [];
  };

  for (const line of text.split(/\r?\n/)) {
    if (FENCE_RE.test(line)) inFence = !inFence;
    if (!inFence && line.trim() === "") {
      flush();
    } else {
      buffer.push(line);
    }
  }
  flush();

  return paragraphs;
};

/**
 * Breaks an oversized section into pieces at paragraph boundaries. A single
 * paragraph larger than the cap is emitted whole rather than cut mid-sentence —
 * oversized beats truncated, and the context budget is enforced separately at
 * query time.
 */
const splitOversized = (section: Section): Section[] => {
  if (estimateTokens(section.text) <= CHUNK_HARD_MAX_TOKENS) return [section];

  const pieces: Section[] = [];
  let buffer: string[] = [];

  const flush = () => {
    if (buffer.length === 0) return;
    pieces.push({ headingPath: section.headingPath, text: buffer.join("\n\n") });
    buffer = [];
  };

  for (const paragraph of splitParagraphs(section.text)) {
    const candidate = [...buffer, paragraph].join("\n\n");
    if (buffer.length > 0 && estimateTokens(candidate) > CHUNK_HARD_MAX_TOKENS) {
      flush();
    }
    buffer.push(paragraph);
  }
  flush();

  return pieces.length > 0 ? pieces : [section];
};

/**
 * Folds runts into a neighbour so retrieval never has to rank a near-empty
 * chunk. Prefers merging backwards (a short subsection belongs with the prose
 * that introduced it); falls back to forwards for a leading runt.
 *
 * Merging stops at `CHUNK_MERGE_CEILING_TOKENS`: without a ceiling, a document
 * of many short sections would collapse into one unwieldy chunk, which is just
 * the opposite retrieval problem.
 *
 * The merged chunk keeps the *surviving* neighbour's heading path, so its
 * citation still points somewhere real. Its text covers more ground than that
 * heading suggests, which is fine — the heading only labels the citation, while
 * retrieval matches against the full merged text.
 */
const mergeRunts = (sections: Section[]): Section[] => {
  if (sections.length <= 1) return sections;
  const merged: Section[] = [];

  for (const section of sections) {
    const previous = merged[merged.length - 1];
    const isRunt = estimateTokens(section.text) < CHUNK_MIN_TOKENS;
    const fits =
      previous !== undefined &&
      estimateTokens(previous.text) + estimateTokens(section.text) <=
        CHUNK_MERGE_CEILING_TOKENS;

    if (isRunt && previous && fits) {
      previous.text = `${previous.text}\n\n${section.text}`;
      continue;
    }
    merged.push({ ...section });
  }

  // A leading runt has no previous sibling; fold it forwards instead.
  if (
    merged.length > 1 &&
    estimateTokens(merged[0].text) < CHUNK_MIN_TOKENS &&
    estimateTokens(merged[0].text) + estimateTokens(merged[1].text) <=
      CHUNK_MERGE_CEILING_TOKENS
  ) {
    merged[1].text = `${merged[0].text}\n\n${merged[1].text}`;
    merged.shift();
  }

  return merged;
};

/**
 * Turns one authored Markdown document into retrievable chunks carrying
 * everything the panel needs to cite them.
 */
export const chunkDocument = (
  frontMatter: FrontMatter,
  body: string,
): Chunk[] => {
  const sections = mergeRunts(splitIntoSections(body)).flatMap(splitOversized);

  return sections.map((section, ordinal) => {
    // Prefixing the heading trail onto the embedded text measurably improves
    // retrieval: a section titled only "Responsibilities" is meaningless on its
    // own, but "Wells Fargo > Responsibilities" is not.
    const trail = [frontMatter.title, ...section.headingPath].join(" > ");
    const text = `${trail}\n\n${section.text}`;

    return {
      id: `${frontMatter.id}#${ordinal}`,
      sourceId: frontMatter.id,
      docTitle: frontMatter.title,
      kind: frontMatter.kind,
      headingPath: section.headingPath,
      citationPath: frontMatter.citationPath,
      text,
      textHash: hashText(text),
    };
  });
};
