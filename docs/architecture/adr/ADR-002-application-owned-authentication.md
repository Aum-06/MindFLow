# ADR-002 — Application-Owned Authentication

**Status:** Accepted

MindFlow owns identity, credentials, sessions, verification and recovery. Workspace authorization remains a separate server responsibility. The December 9 amendment includes email/password, Google and GitHub. Use argon2id and [ADR-003](ADR-003-session-and-token-strategy.md). Production must reject development email transports. Verification gating is configurable. Password reset requires working delivery.

MindFlow implements the authentication workflows and decides when to issue, renew and revoke sessions. Use established libraries for password hashing, secure randomness, token signing and verification, and OAuth protocol handling. MindFlow retains responsibility for account linking and workspace access decisions.

The domain-free demo uses optional email verification with separate account status and email ownership.
Use a shared email service with a private local test inbox and a Resend adapter. Without a verified
sending domain, real delivery is limited to the registered account address. Keep verification and reset
credentials out of logs.

Q21 selected application ownership for learning and control. The team assumes credential security, recovery and abuse prevention. Enterprise SSO remains deferred.
