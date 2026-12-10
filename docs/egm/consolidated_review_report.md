# Consolidated EGM Review: Personal FGV Exam Study App

Target: `docs/egm/fgv-study-app.md`. Review mode: uninterrupted, Stages 5–9. Goldfish reviewers ran in fresh conversation contexts on Luna xhigh. Local repo files were provided to all stages except the self-contained comprehension test. External URLs were excluded from Goldfish context; the parent separately checked the FGV definitive key.

## Priority actions

### 🔴 Blockers

**A1 — Freeze a verifiable bank before scoring.** Define safe text marks and formula representation; visually audit all 70 stems and 350 options against the PDF; record each PDF page and marked span; compare all 70 key entries against the saved image and FGV definitive key; preserve the official `* Questão anulada` legend; validate the curated bank separately from the extraction. Question 30 must have no keyed option and never enter right/wrong totals.

**A2 — Define deterministic study storage and scoring.** Specify SQLite columns, foreign keys, uniqueness, and session transitions. An action ID retry returns the original result; a changed choice for the same session/question is rejected; a repeat attempt requires a new session. Define `correct / answered scorable` as accuracy, report unanswered separately, and show bank coverage as unique questions answered out of 70, with 69 scorable in the key.

**A3 — Define the FastAPI contract before its slice.** Specify request/response schemas, provider and job states, idempotency scope, errors, citations, and event replay. No app proxy or agent integration should claim readiness before both sides share this contract.

### 🟡 Major

**A4 — Stage the release.** Ship the audited bank and offline practice flow as the first milestone. Justify or stage Postgres, SearXNG, LangGraph, Langfuse, workers, and CLI adapters with the workflows that need them. Give every milestone a buildable checkpoint and runnable verification.

**A5 — Define evidence, fetch, and CLI boundaries.** For the later agent slice, specify authority registry, public URL and redirect checks, fetch caps, citation verification, actual `bubblewrap` mounts, network policy, secret stripping, and fail-closed behavior. Record what data leaves the machine with hosted providers.

**A6 — Define research lifecycle and costs.** Specify job state transitions, lease expiry, recovery, cancellation, staged publication, token/output budgets, price configuration, and assertions for each failure path.

**A7 — Set a retention and deletion policy.** Distinguish retained cited evidence and user threads from regenerable cache, unreferenced artifacts, and backups. Make broken or unavailable citations visible.

**A8 — Make the design self-contained.** Name the three categories and ranges, local source paths, numerator and denominator for every progress metric, and the exact status of question 30. Align citation scope and use enforceable wording for limits.

### 🟢 Nits

**A9 — Tighten wording and defaults.** Remove unsupported author attributions, add a visible risks/limits section, calibrate claims about latency, citation guarantees, and isolation, and treat timer and research defaults as tunable values until validated.

## Traceability matrix

| Raw finding | Consolidated action |
| --- | --- |
| Stage 5: oversized first release; second database need | A4 |
| Stage 5: accuracy denominator conflict | A2, A8 |
| Stage 5: premature defaults | A9 |
| Stage 5: uniform indefinite retention | A7 |
| Stage 6: categories unnamed | A8 |
| Stage 6: accuracy denominator conflict | A2, A8 |
| Stage 6: coverage numerator undefined | A2, A8 |
| Stage 6: source paths missing | A1, A8 |
| Stage 7 design: stack cost comparison | A4 |
| Stage 7 design: CLI isolation vague | A5 |
| Stage 7 design: public fetch boundary vague | A5 |
| Stage 7 design: outbound data and retention vague | A5, A7 |
| Stage 7 design: local annulment legend missing | A1 |
| Stage 7 structure: author attribution without record | A9 |
| Stage 7 structure: risks not signposted | A9 |
| Stage 7 style: citation scope shifts | A8 |
| Stage 7 style: tracking versus enforcement | A6, A8 |
| Stage 7 style: imprecise workload and phrasing | A9 |
| Stage 8: oversized release and second database | A4 |
| Stage 8: file detail too early | A4, A9 |
| Stage 8: accuracy conflict | A2, A8 |
| Stage 8: retention | A7 |
| Stage 9 readiness B1: bank marks and annulment | A1 |
| Stage 9 readiness B2: study schema and response semantics | A2 |
| Stage 9 readiness B3: FastAPI contract | A3 |
| Stage 9 readiness M1–M3: validation, marks, schema, phases | A1, A2, A4 |
| Stage 9 readiness M4–M6: jobs, authority, fetch, CLI, budgets | A5, A6 |
| Stage 9 codebase: validator inputs and per-key joins | A1 |
| Stage 9 codebase: formatting representation | A1 |
| Stage 9 codebase: persistent schema and phases | A2, A4 |
| Stage 9 style: denominator and timer claims | A2, A9 |
| Stage 9 style: citation and sandbox claims | A5, A9 |
| Stage 9 style: audit gate wording and CLI cost | A1, A6, A9 |

## First-slice decision

Proceed with A1 and A2, implementing the audited bank, Next.js offline study flow, app-owned SQLite, and scoring. A3, A5, A6, and agent-side parts of A7 remain for the FastAPI slice. The first slice cannot claim the full release verification gate, which also requires agent research, restore, and recovery tests.
