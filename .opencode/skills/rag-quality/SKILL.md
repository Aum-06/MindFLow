---
name: RAG Quality and AI Safety
description: Use when writing or reviewing MindFlow AI features — AI Assistant, Research Agent, retrieval, prompts, or AI workflow steps — to enforce grounding, real citations, injection resistance, bounded execution, and evaluation.
---

# MindFlow AI — RAG Quality and AI Safety

Use this for any code touching retrieval, generation, prompts, tools, or agent execution.

## 1. Grounding and citations

- Grounded answers **must** reference real retrieved sources (document/chunk) with page/section where
  available.
- **Never fabricate citations.** A citation that cannot be resolved must not be presented as one.
- If retrieval does not support an answer, state uncertainty rather than inventing content.

## 2. Untrusted content and injection

- Retrieved documents and web pages are **untrusted input**.
- They must never override system instructions or grant new capabilities.
- Validate all tool arguments; give tools explicit, least-privilege scopes.
- Bound agent execution (iterations, time, cost) — no uncontrolled loops.

## 3. One shared retrieval path

Search/retrieval is implemented **once** (PRD-05) and reused by Knowledge Hub, Assistant, and Research.
Do not build a per-module retrieval fork. Always filter by workspace and permissions **before** content
reaches the model.

## 4. Framework boundaries

Use the Vercel AI SDK for standard generation/streaming/structured output; LangGraph only for the
Research Agent's stateful orchestration. Do not build duplicate agent loops across frameworks.

## 5. Evaluation

- Maintain versioned datasets for retrieval relevance, answer faithfulness, and citation correctness.
- Gate important prompt/model changes with evaluation runs; version prompts with a rollback path.
- Complement model-based evaluation with deterministic checks and human-reviewed examples — never rely on
  LLM-as-judge alone.

## 6. Observability and privacy

- Trace AI operations in the AI observability platform — do not duplicate traces across systems.
- Do not capture full documents, private prompts, or credentials. Prefer stable internal IDs over personal
  data.

See `WORKFLOW.md` §11 for the full standard.
