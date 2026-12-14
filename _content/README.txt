Knowledge base for the "Ask about my work" assistant
====================================================

Deliberately a .txt file: the indexer picks up *.md only, so these notes are
never embedded and can never turn up in an answer.

What this directory is
----------------------
Everything the assistant knows. It reads nothing else — not the Firestore
`projects` collection, not the page components. Publishing something the
assistant can answer about is therefore an explicit, reviewable act: add a
Markdown file here and commit it.

Adding or changing content
--------------------------
1. Add or edit a .md file below (projects/, cv/ or case-studies/).
2. Rebuild the index:   npm run index:content
3. Commit both the Markdown and functions/src/index/corpus.json.

Only changed sections are re-embedded, so routine edits are cheap. A deploy
refuses to proceed if the index is stale (`npm run verify:index` runs as a
predeploy hook), so production can never answer from out-of-date content.

File format
-----------
Front matter is required, and all four fields are mandatory:

    ---
    id: cv-wells-fargo                              # unique, lowercase-kebab
    title: Wells Fargo (April 2024 - August 2026)    # shown in citations
    kind: cv                                         # project | cv | case-study
    citationPath: /resume#experience-wells-fargo     # where a citation links
    ---

    # Heading

    Body prose...

The indexer fails with the offending filename if any field is missing or
malformed, if two files share an id, or if a file has no body.

citationPath must point at something real
-----------------------------------------
It is an in-app route plus an optional hash, and the hash must match an `id`
attribute that actually exists in the page component — otherwise the citation
link lands the visitor at the top of the page instead of the right section.
Anchors currently available:

    /resume#summary
    /resume#skills
    /resume#skills-ai-engineering
    /resume#education
    /resume#experience
    /resume#experience-wells-fargo
    /resume#experience-royal-bank-of-canada
    /resume#experience-webmd
    /resume#experience-federal-reserve-bank
    /resume#experience-integrative-nutrition
    /resume#experience-equinox
    /resume#experience-redcats-usa
    /resume#experience-hertz
    /resume#experience-freelance
    /resume#experience-lehman-college
    /aboutMe#intro
    /aboutMe#about-approach
    /aboutMe#about-ai-engineering
    /aboutMe#about-design-decisions
    /aboutThisSite#ask-assistant
    /portfolio#project-<firestore document id>

For a project, the anchor keys on the Firestore *document* id, not the `id`
field inside the document (that one is an ordering sequence and is not a stable
link target).

Headings matter
---------------
Chunks are split on heading structure, and the heading trail is embedded along
with the text — "Wells Fargo > Test automation" retrieves far better than a
bare "Test automation". Prefer several focused ## sections over one long wall of
prose. Very short sections are merged into their neighbour automatically, and
oversized ones are split on paragraph boundaries, so you do not need to count
words.

A note on projects/
-------------------
This directory is intentionally empty. The portfolio's project copy lives in
Firestore and has no repo-side equivalent, and project write-ups are the
author's to write — inventing them here is exactly the failure mode the whole
feature is built to avoid. Add one file per project you want the assistant to
discuss, using the format above.
