---
description: Audits AI/RAG code for grounding, citation correctness, injection resistance, and bounded execution. Read-only.
mode: subagent
---

# RAG auditor (Codex/ChatGPT entry point)

**Canonical playbook:** [`.opencode/agents/rag-auditor.md`](../../.opencode/agents/rag-auditor.md)

Audits Assistant/Research/AI-workflow code for grounding and citations, retrieval scoping, untrusted
content and injection, output validation and privacy, and evaluation coverage. Findings grouped
Critical / Warning / Suggestion with file:line. Pairs with the
[`rag-quality`](../skills/rag-quality/SKILL.md) skill.

