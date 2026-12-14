---
id: cv-ai-engineering
title: AI Engineering Skills
kind: cv
citationPath: /resume#skills-ai-engineering
---

# AI engineering

## Retrieval-augmented generation

Maria builds retrieval-augmented generation (RAG) pipelines that ground LLM
answers in real data rather than relying on what a model happens to remember.
The assistant on this portfolio is one of them: authored Markdown is chunked and
embedded at build time, and answers are generated only from the chunks a
question actually retrieves.

## Tool use and function calling

She gives models tools so they can take actions and call APIs, rather than only
producing text.

## MCP servers

She implements MCP (Model Context Protocol) servers that connect AI assistants
to external systems.

## Claude Code and a spec-driven workflow

She works with Claude Code using a spec-driven workflow: custom slash commands
that automate repeatable development tasks, a `CLAUDE.md` conventions file that
documents architecture and data model so the assistant follows the same patterns
as the rest of the codebase, PostToolUse hooks for automatic formatting, and the
Claude GitHub App running code review and fixes from GitHub Actions.
