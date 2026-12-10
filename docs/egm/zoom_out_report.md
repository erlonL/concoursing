# Stage 5: Initial Zoom Out Review

Target: `fgv-study-app.md` (full document). Reviewers used the local concepts brief, earlier draft, extracted exam, saved key, and exam PDF. External URLs were excluded from reviewer context.

## Zoom Out Goldfish

### Major: First release scope is unsupported

The plan bundles a study app with two databases, SearXNG, a durable worker, LangGraph research, Langfuse, provider adapters, CLI sandboxes, and evidence ingestion. For one learner and 70 fixed questions, the document gives no workload evidence that this entire stack must ship together. The concepts brief stages review, tutor, and research separately. Reflect that staging in the release plan.

### Major: Second database lacks a demonstrated need

App SQLite and agent Postgres require separate schemas, migrations, backups, and restores. The document establishes a service boundary but no scaling or concurrency requirement for Postgres in the first local release. Defer the second database decision until the durable research workload requires it.

### Major: Accuracy denominators conflict

Goals and architecture refer to 69 scorable questions as accuracy's denominator. The implementation section says answered scorable questions form that denominator and treats timed unanswered questions separately. Define the metric and label it consistently. A useful distinction is `answered correct / answered scorable` for accuracy, alongside `answered scorable / 69` for coverage.

### Nit: Defaults precede evidence

The 120-second timer, five-second persistence, three parallel specialists, 12 model calls, two fetch retries, and 15-minute limit are fixed before use or cost data justify them. Retain bounded behavior, then tune defaults with use.

No false compromise detected.

## Inventive Catalyst Goldfish

### Nit: Storage retention is uniform

The design keeps source bodies and threads indefinitely and plans no backup deletion. Cited evidence, learner threads, caches, and unreferenced research artifacts have different durability needs. Keep snapshots while retained results cite them; define expiry for regenerable records and a backup rotation policy. If older evidence is removed, mark affected citations visibly. This adds lifecycle work and can reduce historical inspectability.

## Review limits

The Zoom Out Goldfish returned findings in its final message because its persona requires read-only work. The Inventive Catalyst returned a separate file. Both reviewers were Luna xhigh with fresh conversation context. The local PDF and key were supplied; linked web pages were not.
