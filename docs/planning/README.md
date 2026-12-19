# Planning references

Start with the [product knowledge](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) for module intent and release phases (§20). Its documentation-output inventory (§24.7) describes the earlier planning system. The current developer workflow lives in the [root README](../../README.md).

| Question | Where to look |
| --- | --- |
| Has this product choice been settled? | [Decision register](ASSUMPTIONS_AND_OPEN_QUESTIONS.md), especially Part C. Search the Q-number across the file for later amendments. |
| Which module must exist first? | [Dependencies](PRODUCT_DEPENDENCIES.md) |
| What failure should the acceptance cases cover? | [Risks](PRODUCT_RISKS.md) |

## Delivery roadmap

Follow the release phases in product knowledge §20. Start with foundation, then Knowledge Hub, ingestion, retrieval, assistant, AI quality, research, workflows and production readiness. Cross-cutting work follows module dependencies.

[Progress](../PROGRESS.md) links all module PRDs. Their requirement classifications describe intent. Check first-release scope and the latest decision amendments before scheduling work. Consult the [architecture index](../architecture/OVERVIEW.md) for technical choices.

PR 10 (`abb2e77`) preserves older detailed designs. Retrieve only a specific historical file when a decision needs context.
