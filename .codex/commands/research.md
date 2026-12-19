---
description: Generate documentation from a research prompt (docs-only, runs as a subagent)
---

# /research (Codex/ChatGPT entry point)

**Canonical playbook:** [`.opencode/commands/research.md`](../../.opencode/commands/research.md)

Documentation only. Reads a prompt from `context/research/<name>.md` (or treats the argument as an
inline description), investigates read-only, and writes an artifact only if the prompt asks for one.
Never modifies source, branches, or commits.

