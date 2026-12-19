---
name: close-slice
description: Prepare a reviewed MindFlow slice for a PR or reconcile progress after a confirmed merge.
---

Check acceptance evidence, CI and review findings for the latest diff. If incomplete, report the blocker. Before merge prepare a PR summary with IDs, outcome, tests, migration and config impact, limitations and follow-ups. Keep the plan row in review. Require explicit approval for push and merge.

After confirming the actual merge into the intended target via Git or the PR, update the module PLAN.md row with Merged, PR or commit and verification evidence. Reconcile the brief and docs/PROGRESS.md count, clear only this active handoff and identify the next dependency-ready slice. Keep partial requirements visible. Repeated runs update the same row. Use PR history for details.
