---
name: plan-module
description: Turn reviewed MindFlow requirements into an ordered module PLAN.md.
---

Read the module PRD from docs/PROGRESS.md and relevant dependencies. Map stable IDs to independently testable outcomes, including shared foundations and deferred or partial coverage. Preserve existing slice IDs and evidence. Use the authentication PLAN.md table as the model. Check dependencies for cycles and missing prerequisites. Link the plan from progress. For consequential choices ask architect for alternatives and record the agreed ADR status. Identify the next eligible slice and leave its detailed design to $plan-slice.
