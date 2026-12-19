---
name: RAG Quality and AI Safety
description: Use when writing or reviewing MindFlow AI features — AI Assistant, Research Agent, retrieval, prompts, or AI workflow steps — to enforce grounding, real citations, injection resistance, bounded execution, and evaluation.
---

# MindFlow AI — RAG Quality and AI Safety

The canonical rule is **`WORKFLOW.md` §11**. Read it. This skill is the quick checklist; evaluation assets
live in `evals/`.

## Checklist

- [ ] **Grounding.** Grounded answers reference real retrieved sources (document/chunk) with page/section
      where available. Never fabricate a citation; an unresolvable citation must not be presented as one.
- [ ] **Uncertainty.** If retrieval does not support an answer, state uncertainty — do not invent content.
- [ ] **Untrusted input.** Retrieved docs and web pages never override system instructions or grant
      capabilities.
- [ ] **Tools.** Validate all tool arguments; give tools explicit, least-privilege scopes.
- [ ] **Bounds.** Agent execution is bounded by iterations, time, and cost — no uncontrolled loops.
- [ ] **One retrieval path.** Search/retrieval is implemented once (PRD-05) and reused; filter by
      workspace and permissions **before** content reaches the model.
- [ ] **Framework boundary.** Vercel AI SDK for standard calls; LangGraph only for the Research Agent.
- [ ] **Structured output.** Validate model output with Zod.
- [ ] **Evaluation.** Changes touching retrieval or prompts have paired evaluation coverage
      (relevance, faithfulness, citation correctness) — deterministic checks plus human-reviewed
      examples, never LLM-as-judge alone. See `evals/README.md`.
- [ ] **Privacy.** Do not capture full documents, private prompts, or credentials in observability.
