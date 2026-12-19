# ADR-001 — Modular Monolith Architecture

**Status:** Proposed

Adopt a **modular monolith**: a single Express API with strict internal module boundaries, plus a separate
BullMQ worker process and a separate frontend. Module boundaries are enforced by structure
(routes → controllers → services → repositories), not by network calls.

A single API keeps transactions and local development simple. Revisit if a module needs independent scaling or deployment.
