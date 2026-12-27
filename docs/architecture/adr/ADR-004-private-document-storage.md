# ADR-004 — Private document source storage

**Status:** Accepted for S01. **Date:** 2026-12-27.

## Context

Workspace documents need private, scoped source access. The Knowledge Hub PRD requires private buckets, server-generated object keys and short-lived narrowly scoped URLs; Q4 makes documents workspace-wide. `.env.example` names Cloudflare R2, while the deployment plan does not establish an object-storage service. S01 needs a testable authorization and access foundation before uploads, processing or deletion exist.

## Proposed decision

Store metadata and an opaque unique object key in PostgreSQL, with a required workspace association; store source bytes in a private, non-public R2 bucket accessed through an S3-compatible adapter. Authorize the current user and the document's workspace on every request before signing a GET for exactly that key, with a proposed 60-second lifetime. Do not return keys or credentials in ordinary document metadata, log signed URLs or cache access responses. The signed URL necessarily contains the object key. Separate development and production resources and credentials. A signed URL remains usable by its holder until expiry even if membership is revoked; signing does not prove the object exists. Treat both as explicit limitations.

Use injected fakes for deterministic tests and an isolated development bucket with synthetic objects to verify provider privacy, signing and expiry. Separate private Standard development and production buckets and scoped credentials have been provisioned; their API behavior remains unverified. Their usage shares the account's free allowance and no hard cost cap has been verified. Future shared or paid actions require authorization. This decision does not select an upload protocol, queue, cleanup mechanism or production deployment.

## Alternatives and consequences

- API-proxied download could recheck each new request and hide the signed URL from clients, but transfers bytes through the sleeping API, introduces bandwidth and streaming constraints, and needs reconciliation with the PRD's signed-URL rule. Neither option revokes bytes already downloaded.
- Direct long-lived or public object URLs reduce application work but violate the private, short-lived access requirement.
- A local filesystem is useful for fixtures but is not durable across hosted instances and does not exercise object-store privacy or signing.

Signed GETs limit API bandwidth and support a later authorized download, at the cost of bearer-URL exposure until expiry and provider-specific verification. The object store and PostgreSQL do not share a transaction; later upload and deletion slices must explicitly design consistency, recovery and cleanup without assuming this ADR solves them. Revisit before approval if immediate revocation is required, or when hosting, provider, scale, retention or the source-access contract changes. Upload and deletion designs require their own review.
