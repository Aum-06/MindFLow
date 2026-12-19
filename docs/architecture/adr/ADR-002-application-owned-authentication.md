# ADR-002 — Application-Owned Authentication

**Status:** Accepted

MindFlow owns identity, credentials, sessions, verification and recovery. Workspace authorization remains a separate server responsibility. The December 9 amendment includes email/password, Google and GitHub. Use argon2id and [ADR-003](ADR-003-session-and-token-strategy.md). Production must reject development email transports. Verification gating is configurable. Password reset requires working delivery.

Q21 selected application ownership for learning and control. The team assumes credential security, recovery and abuse prevention. Enterprise SSO remains deferred.
