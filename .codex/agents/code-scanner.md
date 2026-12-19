---
description: Scans code for security, performance, and quality issues by severity. Read-only; never edits files.
mode: subagent
---

# Code scanner (Codex/ChatGPT entry point)

**Canonical playbook:** [`.opencode/agents/code-scanner.md`](../../.opencode/agents/code-scanner.md)

Run it read-only: report findings grouped Critical / Warning / Suggestion with file:line, the issue, why
it matters, and a suggested fix. Skip node_modules, build output, and generated files. No false positives.

**Command:** [`commands/code-scanner.md`](../commands/code-scanner.md)

