# evals/ — AI evaluation assets

Evaluation is to AI features what tests are to code. For a product whose differentiator is **grounded
answers with traceable citations**, "it looked fine in the demo" is not evidence. This folder is where
that evidence lives, versioned with the code.

This seam exists **before** the AI modules (PRD-05 Search & Retrieval, PRD-06 Assistant, PRD-07
Research) are built, because retrofitting evaluation is expensive. See `WORKFLOW.md` §11.4 and the
`rag-quality` playbook.

## Layout

```
evals/
  README.md            # this file
  datasets/            # versioned eval inputs + expected properties
    retrieval/         # relevance: query -> expected documents/chunks
    faithfulness/      # answer support: answer claims -> the sources that must back them
    citations/         # citation correctness: every citation resolves to a real chunk
  runners/             # scripts that execute a dataset against the current pipeline
  prompts/             # versioned prompt snapshots (for rollback and comparison)
  results/             # local run output (gitignored); keep only summaries in Git
```

## Conventions

- **Versioned datasets, not ad-hoc prompts.** A dataset is a committed file with an id and a date. Do not
  evaluate against a scratch prompt that is not in the repo.
- **Prompts are versioned.** A prompt change that affects behavior is a new version with a rollback path;
  keep the snapshot under `prompts/`.
- **Model ids and dimensions come from config**, never hardcoded, so an eval run pins the exact model.
- **Deterministic checks first.** Citation resolution, retrieval membership, and schema validity are
  pass/fail checks — use them before any model-graded judgment.
- **Model-graded checks never stand alone.** Complement LLM-as-judge with the deterministic checks above
  and human-reviewed examples (`WORKFLOW.md` §11.4).
- **No secrets or private content in results.** Store stable internal ids; redact documents, prompts, and
  credentials from any committed summary.

## Scope

This folder holds **datasets and runners only** — not the retrieval or generation code. That code lives in
the application and shared packages. Wire the runner here; call the real pipeline from it.

## First targets (when PRD-05/06/07 land)

1. **Retrieval relevance** — does search return the expected documents/chunks for a query set?
2. **Answer faithfulness** — are the answer's claims actually supported by the retrieved sources?
3. **Citation correctness** — does every citation resolve to a real document/chunk?
