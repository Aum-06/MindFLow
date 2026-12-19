---
name: Module Grilling
description: Use when starting implementation of a MindFlow module (identified by PRD-NN, module name, or a delivery-roadmap phase) in the ChatGPT/Codex harness - runs the structured grilling session before any spec, branch, or code is written.
---

# Module Grilling (Codex/ChatGPT entry point)

Run this before writing a spec for any module.

**Canonical playbook:** [`.opencode/skills/module-grilling/SKILL.md`](../../../.opencode/skills/module-grilling/SKILL.md)

It defines the trigger, the round-by-round procedure, the question classification table
(Resolved / Defaulted / Deferred / Blocking), and the session outputs. The same classification drives the
"when to ask vs. proceed" rule in [`context/ai-interaction.md`](../../../context/ai-interaction.md) §2.

