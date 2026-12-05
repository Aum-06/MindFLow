---
description: Scan code for security, performance, and quality issues by severity
agent: code-scanner
subagent: true
---

Scan **$ARGUMENTS** (or the whole repository if no target is given) for security, performance, and code
quality issues.

Follow the code-scanner agent's criteria. Focus especially on MindFlow-specific risks: workspace-scope
leakage, resource IDs used as authorization, secrets in logs/clients, non-idempotent job processors,
unvalidated boundaries, and untrusted AI content.

Report findings grouped 🔴 Critical / 🟡 Warning / 🟢 Suggestion, each with `file:line`, the issue, why it
matters, and a suggested fix. Be evidence-backed; no false positives. This is read-only — do not edit
files.
