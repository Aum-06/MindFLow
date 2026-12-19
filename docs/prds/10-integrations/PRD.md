# PRD-10 — Integrations

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q16, Q15, Q20

## First release

Infrastructure integrations required to operate the platform (AI, search, storage, email,
observability). Authentication is application-owned and not an external integration (Q21). User-facing
content integrations are future unless Q16 selects specific ones.

## Requirements

| ID | Requirement | Class |
|---|---|---|
| INT-001 | The platform integrates with an AI model provider, external web search provider, object storage, email delivery, and observability services. Authentication is application-owned (Q21) and is therefore not an external provider integration. | Decided (Q21) |
| INT-002 | Some of these are infrastructure integrations and are not necessarily user-configurable. | Confirmed |
| INT-003 | Future user-facing integrations may include Google Drive, Notion, Slack, OneDrive, Dropbox, Confluence, and similar. | Future |
| INT-004 | Integration capabilities (depending on type): connect account, authorize access, configure sync, import content, track sync status, handle failures, revoke access, remove imported data. | Confirmed |
| INT-005 | Credentials are stored securely; minimum permissions requested; revocation supported. | Confirmed |
| INT-006 | Tokens are not exposed to the browser; relevant integration events are recorded. | Confirmed |
| INT-007 | External source permissions are respected; behavior for deleted/changed external content is defined. | Confirmed |
| INT-008 | Which integrations are essential for the initial release is open. | Open (Q16) |

> **Note (2026-12-09):** consumer OAuth providers (Google, GitHub) are consumed by the authentication
> module (PRD-01 AUTH-023) as identity integrations. They are distinct from the content/workflow
> integrations governed by INT-003/004 and do not answer Q16.

## Rules

- Infrastructure integrations are configuration, not user-facing features (INT-002).
- User-facing integrations require explicit authorization and support revocation (INT-005).
- Credentials never reach the browser and are never logged (INT-006, PRD-11).
- Imported content obeys the same workspace isolation, ingestion, and lifecycle rules as uploaded
  documents (PRD-02/03/04).
- External deletion/change is reflected per a defined policy (INT-007).

## Acceptance cases

- Infrastructure providers are used behind adapters without leaking credentials to clients.
- A user-facing integration (when enabled) can connect, import content, show status, and revoke.
- Imported content is workspace-scoped and processed like uploaded documents.
- Revoked access stops further import.
- Credentials never appear in browser payloads or logs.

## Security and privacy

- Credentials are stored securely server-side with minimum scopes and revocation (INT-005/006).
- No tokens in the browser or logs.
- Respect external source permissions; define deleted/changed-content behavior (INT-007).
- Integration data handling follows retention/privacy policy (Q15).
