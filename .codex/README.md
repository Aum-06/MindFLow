# .codex/ — ChatGPT / Codex harness playbooks

This folder mirrors the MindFlow AI agent playbooks for the ChatGPT/Codex harness. The **canonical
playbook content lives in `.opencode/`**; the files here are thin, harness-native entry points so the
same skills, agents, and commands are discoverable from Codex/ChatGPT without maintaining a second copy
of the rules.

## Why wrappers instead of copies

Duplicating playbook text in two folders is how the two harnesses drift. Here, each file carries its
**trigger** (so it is discoverable) and a pointer to the single canonical playbook. Edit the playbook in
`.opencode/`; the wrapper stays correct.

`pnpm docs:check` verifies every pointer in this folder resolves.

## Contents

| Type | Here | Canonical playbook |
|---|---|---|
| Skill — repo conventions | `skills/mindflow-conventions/SKILL.md` | `.opencode/skills/mindflow-conventions/SKILL.md` |
| Skill — module grilling | `skills/module-grilling/SKILL.md` | `.opencode/skills/module-grilling/SKILL.md` |
| Skill — PRD authoring | `skills/prd-authoring/SKILL.md` | `.opencode/skills/prd-authoring/SKILL.md` |
| Skill — background jobs | `skills/background-jobs/SKILL.md` | `.opencode/skills/background-jobs/SKILL.md` |
| Skill — RAG quality | `skills/rag-quality/SKILL.md` | `.opencode/skills/rag-quality/SKILL.md` |
| Agent — code scanner | `agents/code-scanner.md` | `.opencode/agents/code-scanner.md` |
| Agent — migration reviewer | `agents/migration-reviewer.md` | `.opencode/agents/migration-reviewer.md` |
| Agent — PRD writer | `agents/prd-writer.md` | `.opencode/agents/prd-writer.md` |
| Agent — RAG auditor | `agents/rag-auditor.md` | `.opencode/agents/rag-auditor.md` |
| Command — feature lifecycle | `commands/feature.md` | `.opencode/commands/feature.md` |
| Command — research | `commands/research.md` | `.opencode/commands/research.md` |
| Command — code scanner | `commands/code-scanner.md` | `.opencode/commands/code-scanner.md` |
| Command — cleanup | `commands/cleanup.md` | `.opencode/commands/cleanup.md` |
| Command — decision brief | `commands/decision.md` | `.opencode/commands/decision.md` |

## How to use

- **Always-on rules:** the root `AGENTS.md` is the entry point for both harnesses — read it first.
- **A skill:** when a task matches a skill's trigger, read the wrapper here, then follow the canonical
  playbook it points to.
- **An agent / command:** these run as bounded, read-only side tasks (scans, audits, decision briefs,
  research). They produce reports; they do not edit source, branch, or commit unless explicitly asked.

See `WORKFLOW.md` §14 for how agents, commands, and skills fit the engineering workflow.
