# Planning references

Start with the [product knowledge](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) for module intent and release phases (§20). Its documentation-output inventory (§24.7) describes the earlier planning system. See the [development workflow](../../WORKFLOW.md) for current practice.

| Question | Where to look |
| --- | --- |
| Has this product choice been settled? | [Decision register](ASSUMPTIONS_AND_OPEN_QUESTIONS.md), especially Part C. Search the Q-number across the file for later amendments. |
| Which module must exist first? | [Dependencies](PRODUCT_DEPENDENCIES.md) |
| What failure should the acceptance cases cover? | [Risks](PRODUCT_RISKS.md) |

## Delivery roadmap

Prioritize delivery of PRDs 01–06 and 09: authentication and a personal workspace, document upload and processing, retrieval, a grounded AI assistant, and usage visibility and management. Continue their planned slices and sequence them to reach a demonstrable project quickly. Define PRD-09's initial limits and visibility during planning; its open decisions are not yet settled.

After the merged authentication handoff, plan delivery of PRD-02's approved individual workspace demo scope. Authentication S03 email verification is deferred while the core demo advances; S04 and S05 remain planned behind their existing dependencies. Preserve unverified email status and the verified-email requirement for automatic account linking. Complete verification and reliable delivery before accepting real users. This sequencing does not remove the approved first-release auth requirements.

Defer the research agent, workflow automation, integrations, notifications, broader governance and production hardening that is not needed for the demo until after this core path. Keep server-side workspace isolation, safe handling of retrieved content, grounded citations, credential protection and appropriate tests in each slice. Complete production-readiness work before accepting real users. The earlier phases in product knowledge §20 remain background, not the current delivery order.

[Progress](../PROGRESS.md) links all module PRDs. Their requirement classifications describe intent. Check first-release scope and the latest decision amendments before scheduling work. Consult the [architecture index](../architecture/OVERVIEW.md) for technical choices.

PR 10 (`abb2e77`) preserves older detailed designs. Retrieve only a specific historical file when a decision needs context.
