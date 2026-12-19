# Authentication delivery plan

Draft · [Requirements](PRD.md) · [Architecture](../../architecture/OVERVIEW.md)

The [Q21 decision log](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) schedules S01 → S02 → S06 → S07 first, followed by S03 → S04 → S05. Prototype and review the auth UI before implementing it.

IDs below share the AUTH prefix. Dependencies describe prerequisites, not approval. One slice per reviewable change.

| Slice | Outcome | IDs | Needs | State | PR / evidence |
| --- | --- | --- | --- | --- | --- |
| [S01](slices/S01-database.md) | Database and readiness | 002, 016, 017 foundation | — | Draft | — |
| S02 | Register, sign in, renew and sign out | 001, 004–007, 018–020, 022 | S01 | Planned | — |
| S03 | Verify email and deliver messages | 003, 025 | S02 | Planned | — |
| S04 | Reset and change passwords | 021, 027 | S03 | Planned | — |
| S05 | Google and GitHub sign-in and linking | 001, 023, 024 | S02, S03 for linking | Planned | — |
| S06 | Manage profile, settings and deletion | 008–010, 012–014, 026 | S02 | Planned | — |
| S07 | Hand off to onboarding | 015 partial | S02, S06 | Planned | — |

AUTH-011 is deferred. AUTH-015 continues through workspace creation, upload and assistant use. Review Q15 before the first real user or production deploy.
