# MindFlow AI — Assumptions and Open Questions

**Document Type:** Planning / Decision Register
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §23

This register preserves every unresolved decision from the source document. **No open question is
answered here.** Each entry records the question, why it matters, options, trade-offs, a recommendation
where useful, and whether user approval is required.

> **Governance rule:** an open decision becomes "confirmed" only through an explicit user decision. Changing
> a decision later must be reflected in the affected PRDs and here (append a dated decision, do not erase
> the question history).

---

## Decision status legend

| Status | Meaning |
|---|---|
| **Open** | Unresolved; blocks detailed scope for affected areas. |
| **Provisional** | A lean was expressed but not confirmed; remains open. |
| **Decided** | Confirmed by the user; reflected in PRDs. |

---

## Part A — Open product decisions (Q1–Q21)

### Q1 — Individual vs. team model for the first release
**Status:** Decided (reconfirmed 2026-12-19; individual workspace settings, restoration, creation and home amended 2026-12-26)
**Question:** Is the first release primarily for individual users, small teams, or both?
**Why it matters:** Determines whether invitations, four roles, ownership transfer, and member management
are MVP or later. It is the single largest scope lever in Phase 1.
**Options:** (a) Individual-first (owner only; design-for-teams, don't build); (b) Team-lite (owner +
viewer); (c) Full team model (invitations + 4 roles + transfer).
**Trade-offs:** (a) fastest, weakest collaboration story; (c) richest team story but adds ~weeks and the
highest-risk isolation surface; (b) middle ground.
**Recommendation:** (a) or (b) for a fast first release; isolate at the workspace layer regardless so teams
can be added cleanly later.
**Approval:** Individual-first confirmed. Revisit team features after the demo.
**Decision (2026-12-06):** Option **(a) individual-first**, with the **structural foundation of the full team
model built from the start**. The first release exposes an owner-only surface; the workspace tenant
boundary, membership schema, and four-role model (enum + server-side enforcement) are implemented up
front so later team features are additive. Invitations, member management, role-assignment UI, ownership
transfer, and workspace-deletion safeguards are **on hold**. Rationale: a demoable initial project whose
foundation supports scaling into the full feature set. See Part C. Affected: PRD-02 (WS-022).

### Q2 — Initial document size and file-count limits
**Status:** Partially decided (2026-12-27): demo per-file and batch limits decided; workspace-wide quota remains open.
**Question:** What document size and file count should be supported initially?
**Why it matters:** Constrains upload validation, storage sizing, ingestion throughput, and cost.
**Options:** Conservative fixed limits vs. generous limits with streaming/multipart.
**Trade-offs:** Lower limits protect cost/performance; higher limits improve usefulness but risk large-file
failures and processing cost.
**Recommendation:** Start conservative and raise after measuring processing time and storage cost.
**Decision (2026-12-27):** For the demo, accept files up to 10 MB each and at most 10 files per upload batch. Total workspace storage and document-count quotas remain open under Q14. See Part C.

### Q3 — Folders and collections both required in the first release
**Status:** Decided (2026-12-27)
**Question:** Are folders and collections both required initially?
**Why it matters:** Two organization models roughly double Phase 2's schema, lifecycle, and UI, and the
source itself flags potential redundancy.
**Options:** (a) Tags only; (b) Collections only; (c) Folders only; (d) All three.
**Trade-offs:** (d) is most complete but most work and closest to redundancy; (a) fastest; (b) also serves
as an AI retrieval scope.
**Recommendation:** Ship one grouping model (tags + one of folders/collections) first; add the other later.
**Earlier provisional lean:** folders + collections + tags; superseded by the decision below.
**Decision (2026-12-27):** The first release includes collections and tags; folders are deferred. Collection use as an Assistant scope was subsequently decided under Q5. See Part C.

### Q4 — Document sharing model
**Status:** Decided
**Question:** Are documents shared automatically with all members, or are there visibility controls?
**Why it matters:** Defines default access and whether resource-level permissions are needed in v1.
**Options:** (a) Workspace-wide by default; (b) per-resource visibility controls.
**Trade-offs:** (a) simplest and matches workspace-level RBAC; (b) more flexible, more complex.
**Recommendation:** (a) for v1; design for (b) later (WS-020).
**Approval required:** Yes.
**Decision (2026-12-06):** Option **(a) workspace-wide by default**. With the owner-only surface (Q1), this is
the only coherent model; per-resource visibility controls are designed-for (WS-020) but deferred. See Part C.
Affected: PRD-02 (WS-023).

### Q5 — First-release Assistant knowledge scopes
**Status:** Decided (2026-12-27)
**Question:** Which knowledge scopes should the first Assistant release support?
**Why it matters:** Scope-selection UI and retrieval scoping complexity.
**Options:** Workspace-wide; selected collections; selected documents; a single document.
**Trade-offs:** Fewer scopes = simpler UX and retrieval; more scopes = more control.
**Recommendation:** Start with workspace-wide + single document; add collection scoping when collections ship.
**Decision (2026-12-27):** The first Assistant release supports the whole workspace, a single document, and a collection. See Part C.

### Q6 — General-knowledge questions
**Status:** Open
**Question:** Should the Assistant answer general-knowledge questions beyond workspace grounding?
**Why it matters:** Changes grounding behavior and answer framing; risks blurring "grounded" positioning.
**Options:** (a) Workspace-grounded only; (b) grounded + clearly-labeled general answers.
**Trade-offs:** (a) preserves the differentiator and safety; (b) more helpful but must clearly distinguish
source-backed vs. general.
**Recommendation:** (a) initially, or (b) with explicit labeling.
**Approval required:** Yes.

### Q7 — Citation format and source-preview behavior
**Status:** Open
**Question:** What citation format and source-preview behavior should be used?
**Why it matters:** Directly affects the core differentiator (traceability) and answer UI.
**Options:** Inline numbered citations with a source panel; footnote-style; hover previews.
**Trade-offs:** Richer previews improve trust but add UI and loading complexity.
**Recommendation:** Inline citations + a resolvable source panel from the start; defer rich previews.
**Approval required:** Yes.

### Q8 — Attaching files directly to a conversation
**Status:** Open
**Question:** Can users attach files directly to a conversation without first adding them to the Hub?
**Why it matters:** Adds an upload path that may bypass the Knowledge Hub lifecycle.
**Options:** (a) No — files must be in the Hub; (b) Yes — ephemeral attachments.
**Trade-offs:** (b) is convenient but creates a parallel ingestion/lifecycle path and privacy questions.
**Recommendation:** (a) initially; reuse the Hub pipeline if (b) is later chosen.
**Approval required:** Yes.

### Q9 — External search capabilities for the first Research release
**Status:** Open
**Question:** Which external search capabilities are necessary for the first Research Agent release?
**Why it matters:** Integration scope, cost, and quality of external evidence.
**Options:** A single web-search provider; multiple providers; provider + page extraction depth.
**Trade-offs:** More providers = better coverage, more cost and normalization complexity.
**Recommendation:** One maintained web-search provider with page extraction for v1.
**Approval required:** Yes.

### Q10 — Research plan approval before execution
**Status:** Open
**Question:** Should research plans require user approval before execution?
**Why it matters:** Affects flow, latency, and cost control; also aligns with "users remain in control."
**Options:** (a) Auto-run; (b) approve plan then run.
**Trade-offs:** (b) controls cost and matches reviewability but adds a step; (a) is faster.
**Recommendation:** Make approval configurable; default to auto-run with a plan preview for v1.
**Approval required:** Yes.

### Q11 — First supported workflow trigger types
**Status:** Open
**Question:** What should be the first supported workflow trigger types?
**Why it matters:** Determines event plumbing and execution model.
**Options:** Manual only; manual + scheduled; manual + event; all three.
**Trade-offs:** Event triggers require reliable event emission and dedup; scheduled adds a scheduler.
**Recommendation:** Manual first; add event triggers once ING/RES events are reliable.
**Approval required:** Yes.

### Q12 — Workflows from templates before a visual builder
**Status:** Open
**Question:** Should users create workflows from templates before a visual builder exists?
**Why it matters:** Creation UX and time-to-first-value.
**Options:** (a) Blank builder only; (b) templates + builder.
**Trade-offs:** Templates speed adoption but require curated, maintained examples.
**Recommendation:** (a) initially; add a small template set once step types stabilize.
**Approval required:** Yes.

### Q13 — Mandatory first-release workflow steps
**Status:** Open
**Question:** Which workflow steps are mandatory for the first release?
**Why it matters:** Directly bounds Phase 8 implementation.
**Options:** Any subset of AI generation, summarization, classification, extraction, knowledge search,
research, conditional branch, output generation, notification.
**Trade-offs:** More steps = more automation power but more surface to make reliable.
**Recommendation:** Start with a small set (e.g., AI generation, summarization, knowledge search, output)
and expand.
**Approval required:** Yes.

### Q14 — Initial usage limits
**Status:** Open
**Question:** What are the initial usage limits?
**Why it matters:** Cost protection and UX (how limits are communicated).
**Options:** Per-user/per-workspace limits on uploads, storage, AI requests, research, workflows,
concurrency.
**Trade-offs:** Tight limits protect cost but frustrate; loose limits risk runaway spend.
**Recommendation:** Start conservative with clear warnings (ties to Q18 and AN-005).
**Approval required:** Yes.

### Q15 — Data-retention and deletion policies
**Status:** Partially decided (account deletion 2026-12-19; demo document deletion 2026-12-27). Platform-wide retention remains open.
**Question:** What retention and deletion policies should apply?
**Why it matters:** Governs deletion across documents, chunks, embeddings, caches, conversations,
research, workflows, notifications, analytics.
**Options:** Immediate hard delete; soft delete + retention window; configurable per data class.
**Trade-offs:** Longer retention aids recovery/audit but complicates privacy; shorter is cleaner but less
forgiving.
**Recommendation:** Soft-delete + bounded retention for recovery, with hard delete on request; a single
documented policy applied uniformly.
**Approval required:** Platform-wide retention only.
**Decision (2026-12-19, account deletion):** Supersedes the December 9 default. The demo accepts
requests and disables access while retaining data. Later, add a configurable 30-day recovery window
and permanent cleanup. Give existing requests fresh notice and the full window before any cleanup.
Resolve retention and complete the lifecycle before accepting real users. See PRD-01 and Part C.
**Decision (2026-12-27, demo document deletion):** After user confirmation, permanently delete the source and derived data. Broader platform retention remains open. See PRD-03 and Part C.

### Q16 — Essential initial integrations
**Status:** Open
**Question:** Which integrations are essential for the initial release?
**Why it matters:** Determines external dependencies (and cost) at launch.
**Options:** Infrastructure only; infrastructure + external web search; + one content source.
**Trade-offs:** More integrations = more value but more security/lifecycle surface.
**Recommendation:** Infrastructure integrations + the web-search provider needed by Research; defer
content sources.
**Approval required:** Yes.

### Q17 — Subscription and pricing model
**Status:** Open
**Question:** What should the initial subscription/pricing model be, if any?
**Why it matters:** Drives metering granularity and analytics needs.
**Options:** Free; usage-based; tiered subscription; none initially.
**Trade-offs:** Pricing shapes usage records and quotas; committing early adds constraints.
**Recommendation:** Defer pricing; keep durable usage records so pricing can be added without rework.
**Approval required:** Yes.

### Q18 — Analytics visible to workspace administrators
**Status:** Open
**Question:** Which product analytics should workspace administrators see?
**Why it matters:** Admin dashboard scope and privacy.
**Options:** High-level usage; + per-member detail; + AI cost detail.
**Trade-offs:** More detail aids governance but raises privacy considerations.
**Recommendation:** Start with workspace-level aggregates; add detail as policy allows.
**Approval required:** Yes.

### Q19 — Collaboration level in the first release
**Status:** Decided
**Question:** What level of collaboration is required in the first release?
**Why it matters:** Determines which shared-resource features ship early.
**Options:** None (individual); shared collections/reports; shared conversations/templates.
**Trade-offs:** More sharing = more value but more permission and lifecycle complexity.
**Recommendation:** Individual/shared-knowledge first; defer shared conversations/templates.
**Approval required:** Yes.
**Decision (2026-12-06):** **Individual / shared-knowledge only.** Shared conversations and shared workflow
templates are deferred. Follows from Q1 (owner-only surface). See Part C. Affected: PRD-02 (WS-024).

### Q20 — Behavior when an external provider is unavailable
**Status:** Open
**Question:** What should happen when an external AI or search provider is unavailable?
**Why it matters:** Reliability UX across Assistant, Research, and ingestion.
**Options:** (a) Fail with clear status; (b) degrade (e.g., lexical-only search, internal-only research);
(c) queue and retry.
**Trade-offs:** Degradation improves resilience but must be honest about reduced quality; retrying adds
latency.
**Recommendation:** Degrade where sensible (lexical-only search; internal-only research) with clear status,
bounded retries otherwise.
**Approval required:** Yes.

### Q21 — Authentication method for the initial release
**Status:** Decided (2026-12-19 amendments include optional demo email verification and conditional OAuth linking, see Part C)
**Question:** Which authentication method(s) should the first release implement?
**Why it matters:** Defines registration/login/logout, session and token handling, email verification,
password handling, and how much of the auth surface the application owns versus a managed provider.
Blocks Phase 1.
**Options:** (a) Managed provider (Clerk — the architecture baseline); (b) application-owned auth
(self-managed credentials, sessions, verification, reset); (c) hybrid (managed identity + app sessions).
**Trade-offs:** (a) fastest and lowest security-surface risk, but less control and an external dependency;
(b) maximum control and learning, but the application owns a real security surface (hashing, session
issuance/rotation, verification, reset, rate limiting); (c) middle ground with mixed ownership.
**Recommendation:** Given the product's separation of identity from authorization (PRD-01, PRD-11), any
option is viable provided authorization stays application-owned.
**Provisional lean recorded:** the architecture baseline selected Clerk (planned ADR, never recorded).
**Approval required:** Yes.
**Decision (2026-12-06):** Option **(b) application-owned (roll your own) authentication**, chosen for its
learning value in the initial project. This **supersedes the Clerk baseline**.
See [ADR-002](../architecture/adr/ADR-002-application-owned-authentication.md) (accepted 2026-12-09).
Authorization remains application-owned and unchanged. See Part C. Affected: PRD-01 (AUTH-020),
PRD-10 (INT-008).
**Amendment (2026-12-09):** credentials are **email + password with Google and GitHub consumer sign-in**
(OAuth), superseding the earlier "OAuth out of scope" line. Session/token mechanics are recorded in
[ADR-003](../architecture/adr/ADR-003-session-and-token-strategy.md). Affected: PRD-01 (AUTH-021…027).
**Note:** AUTH-020 in PRD-01 and INT-008 in PRD-10 previously referenced this question by the Q16 label; Q16
is the "initial integrations" question. This entry (Q21) is the auth-method question; affected PRDs have
been re-pointed.

---

## Part B — Assumptions (to validate; not confirmed requirements)

| ID | Assumption | Where it matters | Validate by |
|---|---|---|---|
| AS-01 | Personas in `PRODUCT.md` §4 reflect real users | Whole product | User research |
| AS-02 | PDF/DOCX/TXT/Markdown cover initial demand | Knowledge Hub/Ingestion | Usage data |
| AS-03 | Hybrid retrieval improves relevance over lexical-only | Search | Evaluation runs |
| AS-04 | Users prefer grounded answers with citations over fluent ungrounded answers | Assistant | Feedback data |
| AS-05 | A single web-search provider is sufficient initially | Research | Quality/cost review |
| AS-06 | Workspace-level RBAC is sufficient before resource-level permissions | Workspaces | Usage/policy review |
| AS-07 | Async processing with visible status is acceptable UX | Ingestion/Workflows | UX testing |
| AS-08 | The chosen auth provider covers session + verification needs | Auth | Provider evaluation |
| AS-09 | pgvector + Postgres full-text can serve v1 without a dedicated search engine | Search | Load testing |
| AS-10 | In-app + email notifications suffice before real-time | Notifications | UX testing |

---

## Part C — Decision log (append-only)

Historical IDs follow the [PR 10 numbering](../architecture/OVERVIEW.md). ADR-010 maps to ADR-002 and ADR-019 maps to ADR-003.

_Append-only. When a decision is made, append a dated entry here (ID, decision, rationale, affected PRDs)
and update the corresponding question's status above. Never erase prior entries._

| Date | ID | Decision | Rationale | PRDs updated |
|---|---|---|---|---|
| 2026-12-06 | Q1 | First release is **individual-first** (owner-only surface), built on the **structural foundation of the full team model** (workspace tenant boundary, membership schema, 4-role enum + server-side enforcement). Invitations, member management, role UI, ownership transfer, and deletion safeguards are on hold. | Ship a demoable initial project quickly while making later team features additive rather than a rewrite. Workspace isolation is the most expensive-to-retrofit element (R-01). | PRD-02 (WS-022) |
| 2026-12-06 | Q4 | Documents are **workspace-wide by default**; per-resource visibility controls deferred. | Only coherent model under the owner-only surface; keeps the retrieval path single-filtered. Resource-level permissions remain designed-for (WS-020). | PRD-02 (WS-023) |
| 2026-12-06 | Q19 | Collaboration level is **individual / shared-knowledge only**; shared conversations and shared workflow templates deferred. | Follows from Q1; sharing presumes membership, which is on hold. | PRD-02 (WS-024) |
| 2026-12-06 | Q21 | Authentication is **application-owned (roll your own)**, superseding the Clerk baseline. | Chosen for learning value in the initial project. Recorded as `ADR-010-application-owned-authentication` (Proposed). Authorization remains application-owned. | PRD-01 (AUTH-020), PRD-10 (INT-008) |
| 2026-12-09 | Q21 (amended) | Credentials are **email + password with Google and GitHub consumer sign-in**; sessions use a **short-lived access credential + rotating refresh credential with reuse detection**; refresh state is persisted durably; email verification/reset delivery is **toggleable per environment**. ADR-010 accepted. | Settled during the PRD-01 module grilling session. OAuth was previously listed out of scope; consumer providers are now in scope while enterprise SSO/SCIM/N-IdPs stay out. Concrete mechanics split between ADR-010 (amended) and the new ADR-019. | PRD-01 (AUTH-003, AUTH-011…027), ADR-010, ADR-019 |
| 2026-12-09 | Q15 (default) | Account deletion uses a **documented default**: soft-delete identity (deletion-requested, sessions revoked, login blocked) + hard delete on request; shared workspace data is never cascaded. | Unblocks PRD-01 AUTH-013/014 without asserting the platform-wide retention policy, which stays open for Phase 9. | PRD-01 (AUTH-013/014) |
| 2026-12-13 | Q21 (spec debt review) | Four spec corrections to PRD-01: (1) refresh rotation gains a **~15 s concurrency grace window** so two tabs don't trigger a false reuse-detection logout; (2) **OAuth auto-link** no longer consults the global verification gate — links only when the account proves inbox control (verified email or OAuth-only), closing a takeover hole in the default config; (3) the refresh cookie's **same-site production-domain constraint** is recorded as a build-time requirement; (4) **password reset is documented as unusable pre-domain**. | Reviewing the interaction between slices (A2/D1/E1/A2) surfaced an exploitable linking path and a real concurrent-refresh logout. All four are cheap now, expensive in production. | PRD-01 (AUTH-015, AUTH-022, AUTH-024, §8/§15/§17/§18), ADR-019, slices S1/S2/S3/S5 |
| 2026-12-19 | Q21 (decision review) | Reconfirmed on a full re-grill: **application-owned auth**; **email+password + Google/GitHub OAuth in the first release**; sessions = **short-lived access JWT + rotating opaque refresh (15 s grace, reuse detection)**, access token in memory, refresh in an HttpOnly cookie, **Postgres** session store; **argon2id** (64 MiB, min length 12); OAuth linking by **prove-inbox-control**; email verification machinery built now (gate off); password reset built now via the dev `log` transport; deletion request now, Suspended modeled only; auth-side onboarding handoff. | A from-scratch pass confirmed the 2026-12-09/13 design; no product intent changed, several defaults are now recorded explicitly. | PRD-01 (whole), slices S1–S7 |
| 2026-12-19 | Q21 (build order + DB + UI) | Build order within PRD-01 is **core-first** (S1 data → S2 credentials/sessions → S6 account/profile → S7 onboarding/UI), then email (S3/S4) and OAuth (S5); slice IDs unchanged. Development and production use **Neon branches** (dev branch locally; a separate production branch). The auth **UI is prototyped and reviewed before implementation**. | Makes each milestone demoable and keeps docs aligned with the just-in-time rule; the DB target is now decided. | PRD-01 §18, slices README, S1 |
| 2026-12-19 | Q1 (reconfirmed) | Keep the first demo owner-only. Build workspace isolation, memberships and server-side enforcement of all four roles from the start. Revisit team features after the demo. | Prioritize a working portfolio demo while preserving the ownership and authorization model for later collaboration. | PRD-02 (WS-022), PRD-01 (AUTH-015) |
| 2026-12-19 | Q15 (account deletion) | Demo requests deactivate accounts and preserve data. Add recovery and permanent cleanup later, with a fresh 30-day window for pending requests. Never cascade into shared data. | Demonstrate deactivation now while allowing recovery before irreversible cleanup across modules. | PRD-01 (AUTH-013/014), PRD-11 (SEC-005) |
| 2026-12-19 | Q21 (password change) | Renew credentials for the initiating session and revoke all others. Forgotten-password resets revoke every session and require a fresh login. | The user already re-authenticated to change the password, so a second login is unnecessary. Recovery has no trusted initiating session to preserve. | PRD-01 (AUTH-021/027), ADR-003 |
| 2026-12-19 | Q21 (ownership reconfirmed) | MindFlow implements authentication and session workflows. Established libraries handle cryptography and OAuth protocols. | Demonstrate backend design and lifecycle testing while reusing established security primitives. | PRD-01 (AUTH-020), ADR-002 |
| 2026-12-19 | Q21 (sign-in methods reconfirmed) | Keep email/password, Google and GitHub in the first release. Build email/password in S02 and add both providers in S05. | The core demo can run before OAuth is ready. Two providers demonstrate reusable integration and account linking. | PRD-01 (AUTH-001, AUTH-023/024) |
| 2026-12-19 | Q21 (hybrid sessions reconfirmed) | Use short-lived access JWTs and rotating opaque refresh tokens backed by PostgreSQL sessions. | Each login can renew independently, and the server can revoke renewal for a single session or detect refresh token reuse. | PRD-01 (AUTH-022), ADR-003 |
| 2026-12-19 | Q21 (browser storage amended) | Both credentials use Secure, HttpOnly cookies with explicit CSRF protection. This supersedes the in-memory access JWT decision. | Keep credentials out of frontend JavaScript and reuse valid access across page reloads. Automatic cookie transmission requires CSRF defenses. | PRD-01 (AUTH-022), ADR-003, S02 |
| 2026-12-19 | Q21 (access lifetime) | Access JWTs expire 15 minutes after issuance. Match the access cookie lifetime to the JWT. | Limit how long one credential remains usable while allowing active sessions to renew without another login. | PRD-01 (AUTH-022), ADR-003 |
| 2026-12-19 | Q21 (inactivity) | Require sign-in after seven days without user activity in that session. Automatic renewal and background polling do not extend the deadline. | Allow users to return between workdays while preventing idle tabs from keeping sessions alive indefinitely. | PRD-01 (AUTH-006/022), ADR-003, S01 |
| 2026-12-19 | Q21 (absolute lifetime) | Require fresh sign-in 30 days after the original login, even with continuous activity and refresh rotation. The earlier of the idle and absolute deadlines governs. | Bound the lifetime of an actively used session while allowing daily users to work between sign-ins. | PRD-01 (AUTH-006/022), ADR-003, S01 |
| 2026-12-19 | Q21 (refresh concurrency) | Coordinate renewal across browser tabs and retain a 15-second server grace period for overlapping requests and retries. Recognized reuse after the window revokes the affected session family. | Avoid redundant requests and false logouts when tabs race or responses arrive out of order, while limiting how long a duplicate can be accepted. | PRD-01 (AUTH-022), ADR-003 |
| 2026-12-19 | Q21 (immediate revocation) | Check PostgreSQL session and account state on every protected request and renewal. Reject revoked credentials immediately after commit, even with time left on the JWT. | Accept a database check per request to prevent continued access during the remaining 15-minute token lifetime. | PRD-01 (AUTH-006/007/013/021/022/026/027), ADR-003, S01/S02 |
| 2026-12-19 | Q21 (concurrent sessions) | Allow five active sessions per user across sign-in methods. A sixth successful login revokes the oldest active session by original sign-in time. | Support multiple devices while limiting accumulated sessions without requiring a device management screen. | PRD-01 (AUTH-005), ADR-003, S02/S05 |
| 2026-12-19 | Q21 (session controls) | Include “Sign out all other sessions” in account settings for the first demo. Defer device lists and individual remote sign-out. | Let users revoke access elsewhere in one action while keeping the current session active and the demo scope small. | PRD-01 (AUTH-012), ADR-003, S06 |
| 2026-12-19 | Q21 (refresh history) | Retain every consumed refresh token hash and rotation time with its session family until session expiry. Clean up expired history on a schedule. | The extra storage allows reuse detection even after many rotations. Keeping only the previous hash loses that association. | PRD-01 (AUTH-022), ADR-003, S01/S02 |
| 2026-12-19 | Q21 (password policy) | Keep the current 12-character minimum, allow passphrases without character-type requirements and reject known compromised passwords at registration, reset and change. Use privacy-preserving screening. | Support memorable passphrases while preventing the use of known exposed credentials. | PRD-01 (AUTH-002/021/027), S02/S04 |
| 2026-12-19 | Q21 (minimum length reconfirmed) | Retain 12 characters for registration, reset and password change. | Prioritize lower entry friction for the demo. This falls below the [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) minimum of 15 characters for single-factor passwords. | PRD-01 (AUTH-002/021/027), S02/S04 |
| 2026-12-19 | Q21 (screening rollout) | Use a local password blocklist in the demo. Add Have I Been Pwned partial-hash screening later and fall back to local screening during external outages. | Keep demo registration independent of an external service while expanding coverage later. | PRD-01 (AUTH-002/021/027), S02/S04 |
| 2026-12-19 | Q21 (domain-free email) | Keep verification optional for the demo. Separate account status from proven email ownership. Use a private local test inbox and Resend testing to the account's own recipient address. Enable required verification after a sending domain is available. Supersedes development log delivery. | Demonstrate registration and recovery without acquiring a domain or exposing tokens in logs. | PRD-01 (AUTH-003/025), ADR-002, S03/S04 |
| 2026-12-19 | Q21 (conditional OAuth linking reconfirmed) | Automatically link only a trusted verified provider email and a matching existing verified account. Require explicit re-authentication and provider authentication to link an unverified password account. | Preserve a single identity across sign-in methods while preventing unverified email pre-registration from granting access to another user's account. | PRD-01 (AUTH-024), S05 |
| 2026-12-19 | Q21 (first local password) | OAuth-only users with verified email can establish a password after fresh authentication with an already linked provider. Apply the standard password policy and password-change session revocation. | Provide a second sign-in method without depending on email delivery during the demo. | PRD-01 (AUTH-027), S04/S05 |
| 2026-12-19 | Q21 (abuse prevention) | Apply IP and normalized account rate limits plus temporary cooldowns after repeated failed logins. Avoid permanent lockout and account enumeration. | Limit brute-force attempts across IPs while preserving eventual access for legitimate users. | PRD-01, PRD-11 (SEC-007), S02–S05 |
| 2026-12-19 | Q21 (profile scope) | Show display name, email and verification status. Allow editing display name, theme and timezone. Defer language, profile image and notification preferences. | Provide useful personalization while avoiding localization, media storage and notification dependencies in the demo. | PRD-01 (AUTH-008–010), S06 |
| 2026-12-19 | Q21 (suspension controls) | Include an authorized internal command for suspension and restoration. Audit both actions and require fresh sign-in after restoration. Defer the administrative dashboard to PRD-11. | Demonstrate the account lifecycle without expanding the authentication UI into administration. | PRD-01 (AUTH-026), S06, PRD-11 |
| 2026-12-19 | Q1/Q21 (onboarding handoff) | Prompt new users to name and create their first workspace. PRD-01 hands off after authentication and PRD-02 creates the workspace and Owner membership. | Make workspace creation explicit and give users control of their first workspace name. | PRD-01 (AUTH-015), PRD-02 (WS-003) |
| 2026-12-19 | PRD-01 scope approval | Approve the reviewed authentication requirements and proceed with module planning. Preserve the seven slice IDs and the core-first delivery order. | The confirmed product and architecture decisions define the demo and later release scope. Each implementation slice still requires its own approval. | PRD-01, PLAN.md |

| 2026-12-20 | Q21 (demo screening revision) | Defer compromised-password screening for the demo; retain the minimum-length policy. Add screening before accepting real users. Supersedes the demo screening rollout above. | The owner removed the local list requirement from S02. | PRD-01 (AUTH-002/021/027), S02/S04 |
| 2026-12-22 | Q21 (delivery sequence) | Defer S03 email verification while advancing the core workspace demo. S04 and S05 remain planned with their existing dependencies; review PRD-02 next. | Prioritize the workspace experience for the demo. This changes sequencing, not first-release auth scope; email ownership remains unverified until proven and verification and reliable delivery are needed before accepting real users. | PRD-01 S03–S05, PRD-02, delivery roadmap |
| 2026-12-26 | Q1 (individual workspace settings) | In the individual demo, allow the Owner to edit the workspace name and optional description. Defer other workspace preferences and default access settings; usage information is planned with PRD-09 and member management remains on hold. | Provide useful workspace editing while keeping the demo focused and leaving future settings to their owning features. | PRD-02 (WS-006) |
| 2026-12-26 | Q1 (workspace restoration) | On return in the same browser, restore the signed-in user's last-used workspace in that browser only if the user still has access. If no selection is remembered for that user or it is no longer accessible, show available workspaces for selection, or prompt creation if none exist. A service failure is not an empty list. | Let different browsers resume their own recent work without treating a remembered selection as authorization or misrepresenting an outage. | PRD-02 (WS-003–005) |
| 2026-12-26 | Q1 (workspace creation) | After successful creation, open the new workspace as the active workspace; the user can switch back to another accessible workspace. | Let the user begin working in the workspace they just created without an extra selection step. | PRD-02 (WS-001–005) |
| 2026-12-26 | Q1 (workspace home) | Open a simple workspace home showing its name and indicating that knowledge features are forthcoming; PRD-03 supplies the Knowledge Hub later. | Complete the workspace creation journey without depending on an unfinished module or implying unavailable features work. | PRD-02 (WS-001–005), PRD-03 |
| 2026-12-26 | PRD-02 scope approval | Approve the reviewed individual demo scope and proceed to delivery planning; implementation slices require separate review. | Establish an agreed workspace foundation and user journey while keeping later collaboration capabilities on hold. | PRD-02, delivery roadmap |
| 2026-12-27 | Q3 | Include collections and tags in the first release; add folders later. Assistant collection scope remains open under Q5. | Provide named groupings and flexible labels while deferring the separate folder hierarchy and its lifecycle rules. | PRD-03 (KH-013–016, KH-022/023), delivery plan |
| 2026-12-27 | Q2 (demo limits) | Set a 10 MB maximum per file and 10 files per upload batch for the demo. Workspace-wide storage and document-count quotas remain open under Q14. | Bound individual uploads and batch processing while allowing several documents in one action. | PRD-03 (KH-024), PRD-04 (ING-002), delivery plan |
| 2026-12-27 | Q15 (demo document deletion) | After confirmation, permanently delete the document source and derived data for the demo. Broader platform retention remains open; the separate account-deletion decision is unchanged. | Give users a deliberate way to remove documents and their derived content without introducing a demo recovery lifecycle. | PRD-03 (KH-019/020), delivery plan |
| 2026-12-27 | Q3 (collection membership) | A document may belong to multiple collections. Removing it from one collection preserves the document and its other memberships. | Allow the same document to serve multiple topics without copying it or losing other groupings. | PRD-03 (KH-014), delivery plan |
| 2026-12-27 | Q5 | The first Assistant release supports whole-workspace, single-document and collection scopes. | Let users search broadly or focus questions on a source or a group of related sources. | PRD-03 (KH-015), PRD-06 (ASSIST-003/016), delivery plan |
| 2026-12-27 | PRD-03 scope approval | Approve the reviewed Knowledge Hub first-release scope and proceed with module planning; each implementation slice requires separate review. | The confirmed organization, upload and demo deletion decisions establish the initial scope while remaining cross-module and policy details are resolved as needed. | PRD-03, delivery plan |
