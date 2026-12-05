# Research Prompts

Prompt templates for the `/research` command. Each file defines a repeatable investigation and its output.

## Format

```markdown
# <Research Title>

## Output
Where the result is written (default: `docs/<name>.md`) — or "return as report only".

## Research
What to investigate and the specific questions to answer.

## Include
What the output must contain (sections, comparisons, tables).

## Sources
Which repository files and/or external references to use. Prefer the repo's own sources of truth:
- `docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md`
- `docs/prds/`, `docs/planning/`, `docs/architecture/`, `context/`
```

## Rules for every research task

- **Documentation only.** Never modify source code, branches, or commits.
- Keep product and technical concerns separate.
- Never invent product decisions — tag unresolved items with their Q-id (Q1–Q20).
- Cite exact file paths and, for version-sensitive libraries, current official docs.

## Using it

```
/research <prompt-name>
```

This reads `context/research/<prompt-name>.md` and follows it. See `WORKFLOW.md` §14.
