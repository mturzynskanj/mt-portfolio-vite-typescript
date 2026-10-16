---
id: case-study-ask-assistant
title: Building This Site's RAG Assistant
kind: case-study
citationPath: /aboutThisSite#ask-assistant
---

# Building the "Ask about my work" assistant

## What it is

The chat panel on this site answers questions about Maria's work using
retrieval-augmented generation. Hand-authored Markdown is split into sections,
embedded at build time, and stored as a JSON index that ships inside a Firebase
Cloud Function. At question time the function embeds the question, scores it
against every chunk with cosine similarity, and asks Claude to answer using only
the best-matching sections — then streams the answer back with links to the
sources it used.

## Why there is no vector database

For a corpus this size, scoring a few dozen vectors in memory takes well under a
millisecond, costs nothing per query, adds no infrastructure, and leaves the
whole index reviewable in a git diff. A vector database would add a billed read
and a network round trip per question in exchange for scaling the site does not
need.

Firestore's built-in vector search was the alternative Maria considered, and it
is the documented migration path. The threshold is honest rather than
rhetorical: once the corpus outgrows what is comfortable to load on every cold
start — on the order of a few thousand chunks — or once content needs to change
without redeploying the function, the trade flips. Only one module knows how
chunks are stored, so that migration stays small.

## Why two AI providers

Generation runs on Claude. Anthropic ships no embeddings endpoint, so embeddings
come from Voyage AI. The index records which embedding model produced it and the
function refuses to start if that does not match the model it uses for queries.
That check exists because a model mismatch is the one failure mode that would
otherwise pass silently: the arithmetic still succeeds and only the rankings
quietly become meaningless.

## How it avoids making things up

Three independent mechanisms, rather than one hopeful prompt.

The system instruction permits answers only from the supplied sources and
forbids inventing an employer, date, metric or technology.

A relevance floor sits in front of the model. If the best-matching chunk scores
too low, the function returns "I don't have anything on that" without a
generation call at all — so the cheapest path is also the one that cannot
fabricate. The same floor is applied per chunk, so a question that matches one
section never drags unrelated sections into the context window alongside it.

The visitor's question is only ever placed in a user turn, never concatenated
into the system instruction. That makes prompt injection a structural
impossibility rather than something the model is asked to resist, and the test
suite asserts it directly by comparing the assembled system instruction against
the original.

## How cost and abuse are bounded

It is a public endpoint that spends money per question. Firebase App Check
proves the caller is really the site; a per-visitor hourly limit and a site-wide
daily cap live in Firestore; questions are length-capped; conversation history is
trimmed before it is sent; and answers are capped at 1,024 output tokens. The
generation call runs at low reasoning effort, which suits a short extractive
answer and keeps both latency and cost down.

## Engineering constraints that shaped it

Answers stream over Server-Sent Events from an HTTP function rather than a
callable function. Two reasons, both verified rather than assumed: callable
streaming does not exist in the Firebase JS SDK version this site pins, and
Firebase Hosting buffers responses in a way that breaks SSE through a rewrite.
So the browser calls the function's own URL directly, with an explicit origin
allowlist.
