# Stage 9: Implementation Readiness

Target: detailed plan, line 134 onward. Three independent Luna xhigh Goldfish reviewed readiness, codebase fit, and style with local repo context. External URLs were excluded.

**Readiness result: fails the implementation-readiness standard.** The first slice can proceed once its bank and app decisions are made explicitly. FastAPI and research contracts remain separate blockers for that later slice.

## Blockers

### B1: Bank format and annulment evidence are incomplete

“Safe inline formatting marks” has no schema or validator rule, though the PDF underlines terms that extraction loses. The local key image marks question 30 `*` without its legend. Define safe marked spans, audit each meaningful mark, and record the exact official source and provenance proving annulment before scoring is enabled.

### B2: App database and response semantics are incomplete

The plan names tables without complete column types, nullability, foreign keys, indexes, and constraints. A unique session/question response plus action ID does not define whether a second choice is rejected, replaces the first, or becomes another attempt. Define retries, changed answers, unanswered items, session transitions, and scoring history.

### B3: FastAPI request and response contracts are absent

The plan names routes without exact fields, types, states, idempotency scope, error payloads/statuses, citation shape, or SSE replay rules. This blocks implementing the app proxy and agent against a shared contract. **Deferred to the FastAPI slice.**

## Major findings

### M1: Validator inputs and key joins need explicit checks

The current validator accepts a PDF and extraction JSON, which includes a discursive question. The curated app bank excludes that item and lives in another file. Extend the command to accept separate extraction, curated bank, audit, and key artifacts. Compare every question's stored key/status with the saved key, not just aggregate counts.

### M2: Formatting representation needs a renderer contract

The extraction stores plain strings. Define mark offsets and allowed kinds for stems/options, validate them, and render them as text elements rather than executable HTML.

### M3: Persistent schema details and ordered checkpoints are missing

Define exact app and agent tables and constraints. Turn component groups into ordered milestones with pass criteria: audited bank, offline practice, agent API, research worker, then integration. The absent app and agent files are planned **Create** files and are not a codebase defect.

### M4: Research job and authority rules are underspecified

Define lease and heartbeat timing, retry limits, cancellation and publication transactions, plus the location and initial contents of the registry that permits an `official` source label. **Deferred to the FastAPI slice.**

### M5: Fetch and CLI isolation need enforceable limits

Specify URL scheme, DNS and redirect checks, maximum redirects, response size/type/timeouts, actual `bubblewrap` mounts, environment allowlist, network policy, credentials, and process termination. Presence of `bubblewrap` alone proves none of these boundaries. **Deferred to the FastAPI slice.**

### M6: Budgets and verification need runnable assertions

Give defaults for required token/output limits and commands with pass criteria for build, lint, tests, budget exhaustion, cancellation, recovery, and restore. **Agent-side checks deferred to the FastAPI slice.**

### M7: Accuracy and timer wording conflict

Accuracy is described as both `correct / answered scorable` and a measure labeled with all 69 scorable questions. Separate accuracy from bank coverage. Action IDs and uniqueness, rather than timestamps, prevent duplicate writes. State that a crash may restore up to five seconds of elapsed time since the last save.

### M8: Evidence claims overstate guarantees

Require each citation to match a saved verified passage and return an evidence gap when none exists. Treat local CLI isolation as an unverified configuration until its mounts and secrets are tested. Make the audit explicitly record all 70 visual reviews and each key comparison.

## Nit

Say the service cannot enforce a dollar ceiling for CLI runs when billable usage is unavailable, while it can enforce time and output limits.
