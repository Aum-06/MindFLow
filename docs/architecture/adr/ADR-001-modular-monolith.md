# ADR-001 — Modular Monolith Architecture

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** (pending review)
**Related:** [`TECH_STACK_AND_ENGINEERING.md`](../TECH_STACK_AND_ENGINEERING.md), [`ENGINEERING_STANDARDS.md`](../ENGINEERING_STANDARDS.md)

---

## Context

MindFlow AI spans knowledge management, ingestion, retrieval, AI assistance, research, and workflows. The
team is small and the system is pre-implementation. The domain has clear internal seams (per-module logic)
but no proven need for independent service deployment beyond the frontend/API/worker split.

## Problem

Choose an application architecture that keeps module boundaries clear, allows the API and worker to scale
independently, and avoids premature distributed-system complexity.

## Options considered

1. **Modular monolith** — one API codebase with explicit module boundaries; separately deployable
   frontend, API, and worker. Pros: simple to build and operate; clear seams; cheap to refactor. Cons:
   shared deploy unit for the API; requires discipline to keep modules decoupled.
2. **Microservices** — many independently deployed services. Pros: independent scaling/ownership. Cons:
   operational overhead, network failure modes, distributed transactions — not justified at this stage.
3. **Single process (no worker split)** — API does all work inline. Pros: simplest. Cons: long-running
   ingestion/research/workflows block requests; violates async requirements.

## Decision

Adopt a **modular monolith**: a single Express API with strict internal module boundaries, plus a separate
BullMQ worker process and a separate frontend. Module boundaries are enforced by structure
(routes → controllers → services → repositories), not by network calls.

## Trade-offs

- One deploy unit for the API means a bad change can affect all API modules — mitigated by tests and CI.
- Boundaries are cultural/conventional rather than enforced by the network — mitigated by module layout
  and review.

## Consequences

- Positive: fast iteration, simple operations, easy local development, clear seams.
- Negative: discipline required; potential coupling if boundaries are ignored.
- Follow-up: an ADR is required before extracting any service.

## Revisit conditions

- A module needs independent scaling that the API/worker split cannot provide.
- Team/ownership boundaries require independent deploy cadence.
- Measured operational pain from the shared API deploy unit.
