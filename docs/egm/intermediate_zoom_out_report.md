# Stage 8: Intermediate Zoom Out

Target: full document, with Stage 5–7 reports and local source artifacts. Luna xhigh Goldfish. External URLs excluded.

## Major: First local release remains oversized

The plan still bundles the study app with FastAPI, two databases, SearXNG, a worker, LangGraph, Langfuse, and API and CLI adapters. The concepts brief stages review and practice before tutoring and deeper research. Make the study loop the first milestone and stage research infrastructure with the feature that needs it.

## Major: Separate Postgres is not justified for this milestone

The service boundary does not itself justify separate SQLite and Postgres schemas, migrations, backups, and restores for one learner. Revisit the agent store when durable research jobs require it.

## Major: File-level details precede the architecture decision

The full-release plan fixes many modules, tables, routes, timer intervals, cache keys, and tests before the first milestone has validated the architecture. Keep release boundaries and data ownership clear; defer optional mechanics to the relevant implementation stage.

## Major: Accuracy denominator still conflicts

The architecture refers to 69 scorable questions while implementation says answered scorable questions form accuracy's denominator. Choose and label separate accuracy and coverage measures before building progress UI.

## Nit: Retention policy is undifferentiated

Threads, cited source bodies, caches, unreferenced run artifacts, and backups are all retained without a lifecycle. Define what must remain inspectable and what can expire or be deleted.

## Source check

The parser and validator are the only implementation files available for reuse. The local extraction supports category counts of 20/10/40; the key image and text show question 30 as `*`. The saved key artifacts omit the legend, so the 69-question scoring rule depends on preserving the official-source evidence in the audit.
