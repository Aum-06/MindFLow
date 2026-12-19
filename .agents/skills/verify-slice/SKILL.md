---
name: verify-slice
description: Check MindFlow acceptance cases, CI and independent review evidence before closeout.
---

Inspect the full change against the agreed base, including staged and untracked work. Map each acceptance case to a check. Exercise relevant denied access, repeated delivery, missing evidence or browser states. Run focused tests then pnpm verify for code. For documentation check links and identifiers.

Give change_reviewer the base, scope and cases for an independent read-only review. Use security_reviewer for sensitive changes. If unavailable report the review gap. Return failures to implementation and repeat affected checks and review after fixes. Record results and unresolved risks. Mark Ready for review only when checks pass. Never infer merge from verification.
