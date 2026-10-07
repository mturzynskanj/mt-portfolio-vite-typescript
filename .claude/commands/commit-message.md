---
description: Create a commit message by analyzing git diffs
allowed-tools: Bash(git status:*), Bash(git diff --staged), Bash(git commit:*)
---

# Commit-message steps

<!-- markdownlint-disable-next-line MD041 -->

## Context

-- Current git status !`git status`
-- Current git diff: !`git diff --staged`

## Your task

Analyze the staged git changes above and write a commit message.

- Use imperative mood (e.g. "Fix", "Add", "Refactor" — not "Fixed"/"Fixing"/"Adds").
- Explain _why_ the change was made, not just what changed.
- If `git diff --staged` is empty, stop and tell the user nothing is staged instead of inventing a message.

Print the commit message only — do not run `git commit`.

## Commit types with emojis

Only use the following types:

- `feat:` ✨ - new feature
- `fix:` 🐛 - bug fix

## Format

Use the following format for making the commit message

```
<type>: <concise_description>
<optional_body_explaining_why>
```

## Output

1. Show summary of changes currently staged
2. Propose commit message with appropriate emoji
3. Ask for confirmation before committing

DO NOT auto-commit - wait for user approval, and only commit if the user says so.
