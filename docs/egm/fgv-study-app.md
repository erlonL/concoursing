# Concoursing — Concurso Study App

> Scope correction (2026-12-05): Concoursing serves general concurso preparation. The first MVP focuses on the TJ-RJ Analista de Inteligência Artificial position; the saved FGV paper supplies the initial bank. References to this paper below constrain the MVP implementation, not the product identity. The first slice remains in acceptance; code and build checks alone do not establish end-user functionality.

* **Author:** erlonL
* **Status:** Proposed
* **Date:** 2026-12-03

## Notes access, timing, and session management (2026-12-05)

The restriction on earlier notes applies only while resolving questions. Outside practice, Notes provides direct previews and text search, and completed-session question review shows its own note. Notes remain scoped by session and question.

Timed sessions have a configurable per-question budget from 1 to 3600 seconds. Both practice modes persist time spent on each question until confirmation, or until the session is ended with the current item unanswered. Results show per-question time, total recorded question time, and wall-clock session duration including pauses. Historical responses with no recorded time are explicitly labeled as unavailable. Closing/navigating/reloading persists cumulative question time; time outside the runner is excluded from it.

History offers separate links and actions to finish an active session or delete any session. Finishing records remaining items as unanswered and retains the session and notes. Deletion removes only that session and its dependent responses/notes, retaining global bookmarks and other sessions. The UI explains the consequence and allows canceling before either action.

## Current practice bank and results interaction (2026-12-05)

Only the 69 questions with an official correct answer are available for study (20 Portuguese, 9 legislation/ethics, 40 specific knowledge). Retired items are excluded from new sessions, resumed active sessions, coverage, saved lists, and historical result views. Raw source artifacts and recorded responses are retained. Results no longer show an annulled-question metric or a visible/scorable count distinction.

A result row opens a modal over the current summary. It loads the completed session’s question and original displayed alternative mapping, preserving the selected choice and correct answer. Closing restores the results context and focus. The standalone review route remains available by direct link, including modified-click on the result row. Active sessions cannot reveal answers through the modal endpoint.

## Accepted practice corrections (2026-12-05)

- Notes belong to a session and question. A repeat in a new session starts blank. Previous notes are available only through an explicitly opened archive, without previews or shortcuts in the runner. Unscoped legacy notes remain read-only in that archive.
- A small icon bookmark in the question header replaces the sidebar save button.
- Every new session shuffles alternatives independently of question order. Persist the permutation and map displayed letters back to canonical bank content for scoring; results and session review use the displayed mapping. Previously recorded answers retain their old mapping.
- Session setup accepts a quantity from 1 to the area's available total. Smaller selections are sampled without replacement; sequential/shuffled refers only to their presentation order.
- Hide original question numbers and PDF pages in practice. Display only position within the current session.

## Overview

Concoursing helps a learner organize preparation for public competitive exams. This design’s MVP focuses on the TJ-RJ Analista de Inteligência Artificial position, using the 70 objective questions from the saved FGV type 1 paper as its initial bank. The app will help one learner practice the paper, return to earlier work, and inspect the basis for an answer when they choose to ask. The repository will contain a Next.js app in `app/` and a FastAPI agent service in `agent/`. They will run locally on separate ports, and the app will call the agent service for AI features.

The supplied screenshots guide the practice flow and visual style. The exam PDF and definitive answer-key image remain the sources for question content and grading. An agent can discuss an answer and cite external sources, but its interpretation does not change the official key or an attempt's recorded score.

## The Problem

The exam and answer key are saved as separate files. Studying directly from them makes it hard to run focused practice, resume a session, see which questions have been covered, or compare results across the three available categories. The extracted JSON makes the questions easier to use in an app, but it has not preserved every meaningful mark from the PDF. Some questions refer to underlined text. The official answer key supplies each question’s grading status. Keep audit exceptions in the bank metadata and source audit; practice accuracy uses only scorable responses.

When the learner wants to understand a disputed answer, a bare model response is not enough. The learner needs to see the official answer separately from the agent's reasoning, inspect the passages behind the agent's claims, and return to the discussion later. Repeated success on this fixed set of questions should be reported as practice performance, not as proof of exam mastery.

## Goals

* Display all 70 objective questions with their five options after checking the text, emphasis, formulas, and answer-key mapping against the saved source artifacts. Preserve grading status from the audited bank and label scoring denominators clearly.
* Let the learner practice all questions or one of the three exam categories in review and timed modes. Review mode reveals the keyed answer after a response; timed mode reveals results after submission.
* Preserve attempts, in-progress sessions, saved questions, notes, and quiz history across normal app restarts. Show coverage and accuracy on the initial page with separate first-attempt and repeat measures and clear denominators.
* Provide a question-specific chat that starts only when the learner opens it. Carry the question, the learner's choice, and the official key into the discussion, and keep the thread available to revisit or continue.
* Let the learner explicitly start deeper research on a concept or disputed question. The result should distinguish source text from agent interpretation, link important claims to inspectable passages, and call out disagreement with the FGV key. A run may examine about 20 top-ranked source pages.
* Run the Next.js app and FastAPI agent service as separate local services from one repository. Support OpenRouter/OpenAI API calls and local Codex/Claude CLI execution through controlled adapters, while keeping quiz practice usable when the agent service is unavailable.

## Non-Goals

* The discursive question, other exams, or generated question-bank expansion in this design.
* Public accounts, community features, email reminders, or a full lesson library from the reference site.
* A score labeled as validated mastery or a prediction of the real exam result from this fixed 70-question bank.
* Automatic AI explanations after every answer or AI-generated changes to the official key.

## Open Questions

* Which model and per-model price configuration will the learner use when enabling paid deep research? The service requires a configured per-run dollar ceiling before it accepts a paid research job.
* Before a shared or hosted release, which source reuse rights permit showing retained full bodies to anyone beyond the learner?
* If Next.js later serves a LAN or VPS browser, which browser authentication should protect the personal study data? This is a deployment gate outside the local first release.

## Critical User Journeys

### Practice and return

* **Given:** The audited exam and key are loaded, and the learner has earlier progress.
* **When:** The learner opens the initial page, chooses all questions or a category, answers in review mode, and returns later.
* **Then:** The answer appears after each response, attempts and session position survive the restart, and coverage and accuracy have stated denominators. Annulled items remain available for study and do not affect accuracy.

### Timed practice

* **Given:** The learner starts a timed objective-question session.
* **When:** The learner answers, navigates, and submits or reaches the time limit.
* **Then:** The app records the attempt, reveals results only after submission, and reports performance over scorable questions without calling the session a full five-hour exam simulation.

### Ask and revisit

* **Given:** The learner is reviewing a question with an official keyed answer.
* **When:** The learner opens AI chat, asks why, leaves, and returns to that question later.
* **Then:** The same thread is visible and can continue. The agent's claims link to saved source passages, and any conflict with the FGV key is explicit. Quiz practice still works if the agent service is down.

### Research a disputed point

* **Given:** The learner wants more evidence about a concept or answer.
* **When:** The learner explicitly starts deep research and later checks its progress.
* **Then:** The app shows a durable job state, permits cancellation, and presents a result with source passages and agent interpretation separated. A failed run does not publish partial findings as complete.

## Technical Plan (Architecture)

The repository has two applications. `app/` contains the Next.js study interface, a versioned copy of the audited exam data, and an app-owned SQLite database for mutable study records. `agent/` contains the FastAPI agent API, LangChain and LangGraph workflows, provider adapters, and an agent-owned Postgres database for threads, source snapshots, cache entries, research jobs, and graph checkpoints. Neither service reads the other's database. The app sends the question and answer context needed for each agent request. Postgres and SearXNG run through Docker Compose; Next.js, FastAPI, the research worker, and Langfuse Lite run on the host so the agent can invoke local Codex and Claude CLIs.

```text
Browser
   | same-origin HTTP
   v
Next.js app (app/) --- app-owned SQLite (attempts, notes, progress)
   | local HTTP, bearer secret held on the server
   v
FastAPI agent (agent/, 127.0.0.1) --- agent-owned Postgres
   |                                  (threads, evidence, cache, jobs)
   +--- OpenRouter / OpenAI API adapters
   +--- local Codex / Claude Bash adapters -> sandbox files
   +--- research worker -> source retrieval and evidence ingestion
   +--- local SearXNG -> ranked source URLs
   +--- Langfuse Lite -> local trace SQLite
```

**Study data.** The audited question set and key form an immutable exam revision. The app uses stable IDs that include the exam and question number. A corrected question or key creates a new revision; an earlier attempt keeps the revision and score used at the time. The app database stores quiz sessions, responses, notes, saved questions, and progress. Annulled items remain available for study and are excluded from right/wrong totals. First-attempt accuracy and repeat performance use scorable-question denominators; coverage may still count all 70 questions if its label makes that clear. The app database file and local backups must be ignored by Git.

**App-to-agent boundary.** Browser code calls fixed Next.js agent routes. Those routes validate the requested operation and input, check the browser request's origin, and forward to fixed FastAPI endpoints; callers cannot provide an arbitrary upstream URL. A bearer secret from local server configuration authenticates Next.js to FastAPI and is never sent to browser code. FastAPI listens on loopback (`127.0.0.1`), meaning only processes on the same machine can connect to its port. Postgres also stays private. The proxy forwards streamed progress without first buffering a full research result. If the agent service is unavailable, the app shows an AI error while quiz state remains usable.

**Agent API.** FastAPI exposes operations to start or list a question thread, send a chat turn, start deep research, inspect or stream a run's state, and cancel a run. Every request includes an exam revision and stable question ID; a new thread also receives the question text, options, official key status, and optional current attempt context. The API returns a service-owned thread or run ID. It does not accept client-supplied claims as official source records. The agent database persists a provider-neutral transcript so a later turn can use another provider; Codex and Claude session IDs remain provider-scoped links rather than the only history.

**Agent workflow and storage.** Ordinary chat uses the existing thread, retrieves only the evidence needed for that turn, and produces an explanation with cited passages. Deep research is a separate user action. A LangGraph workflow can assign bounded research, counter-checking, and synthesis work, examine up to about 20 ranked source pages, and return a concise answer with unresolved conflicts. A worker process in `agent/` runs longer jobs against durable Postgres job records; queued, running, completed, failed, and canceled states are visible to the app. Job IDs make retries idempotent, and candidate writes remain unpublished until a run completes. LangGraph's [async Postgres checkpointer](https://docs.langchain.com/oss/python/langgraph/add-memory) can persist graph state by thread ID, while application-level job records remain the source of truth for the UI.

**Evidence and cache.** Agents may write research files only in assigned sandbox paths and may submit candidate source records through a narrow ingestion tool. The ingestion boundary fetches from allowed public sources, records canonical URL, retrieval time, content hash, body, and exact passage location, and checks that an official-labeled quote appears in an immutable snapshot from an identified official source. Source text is stored separately from generated interpretation. Retrieved page instructions are treated as data and cannot authorize tool calls or database changes. Cache keys include the exam/key revision, provider/model, prompt version, relevant thread input, and source snapshot IDs; a change in those inputs prevents stale reuse. Source bodies and threads have no automatic expiry.

**Provider execution and diagnostics.** API provider adapters use async model calls. Local Codex and Claude adapters launch fixed Bash scripts with structured arguments, a restricted environment, bounded runtime and output, and captured exit status. They expose only designated research tools and sandbox paths, with database changes going through the ingestion boundary. Langfuse Lite receives traces from the agent on a local port and stores them in its own ignored SQLite file; it has no authentication and must not be reachable from the LAN. The app and Lite use different ports. Local structured logs connect a browser-visible request ID to the agent run, provider, cache result, source snapshots, and failures without recording private message text by default. The service records enough usage to cap model calls, tokens, page fetches, retries, and concurrent work before deep research is enabled. A later VPS deployment must replace Lite with a supported Langfuse backend or disable trace export; the agent's trace instrumentation can keep the same interface.

## Alternatives Considered

### Study from the PDF and key alone

The files preserve the source exam and require no app. They do not track attempts, save a session, or show category coverage. They remain the audit source, not the study interface.

### Copy the reference product feature for feature

The screenshots provide useful practice patterns, but their lessons, community, detailed topic tree, and readiness claims depend on a larger bank and user base. This app has one exam and one learner, so those features would add screens without supporting content.

### Generate AI explanations automatically after every answer

Rejected by author: AI should start only when the learner opens chat. Automatic calls would also delay the answer flow and spend model quota on questions the learner does not want to discuss.

### Let AI determine or change scored answers

Model output can vary with source date, provider, and prompt. Grading therefore uses the versioned FGV key; agent analysis can flag a dispute but cannot change a score.

### Run agent logic inside Next.js

Rejected by author: the FastAPI service should own LangChain and LangGraph workflows, provider execution, source evidence, and conversation history. Keeping it separate also gives local CLI processes a defined server-side boundary.

### Run deep research for every chat turn

About 20 source pages and several agents can add time and cost. The learner explicitly enables that path for a concept or disputed answer; ordinary chat remains a shorter operation.

### Call FastAPI directly from browser code

The author chose a Next.js proxy. Direct browser calls would require cross-origin browser configuration and put any service credential in browser-reachable code. The proxy lets Next.js hold the bearer secret server-side and expose a fixed set of agent operations.

### Use signed requests or mutual TLS between the local services

The author chose a bearer secret with FastAPI bound to loopback. Signed requests add nonce storage, clock handling, and request-signature code; mutual TLS adds certificate issuance and rotation. Both remain possible if the services later move to separate hosts or the threat model changes.

## Detailed Implementation

This is the complete file plan for the first local release. All paths are relative to the repository root. The app and agent have separate migrations and never open each other's database. Use npm for the app and uv for the agent, with committed lockfiles. Bind Next.js to `127.0.0.1:3001`, FastAPI to `127.0.0.1:8000`, SearXNG to `127.0.0.1:8080`, Postgres to `127.0.0.1:5432`, and Langfuse Lite to `127.0.0.1:3000`; allow local port overrides. A LAN or VPS release requires browser authentication and replacing or disabling Lite before public binding.

### Exam audit and immutable bank

The extraction is an input, not the bank read by the app. Compare all 70 stems and 350 options visually with the saved PDF, including underlines, formulas, glyphs, and order. Compare the saved key text with its image and the FGV definitive key. Record the source page and review result for each item. Freeze a revision such as `tjrj-analista-ia-t1-2026-r1`; a later correction creates `r2` rather than changing attempts already scored under `r1`. Preserve any annulled status without inventing a keyed option.

| File | Action and reason |
| --- | --- |
| `data/fgv/audit.md` | **Create:** Record per-question PDF page and visual audit, corrections, key-image comparison, official annulment evidence, and revision freeze. |
| `data/fgv/scripts/validate_exam.py` | **Modify:** Retain extraction checks and validate the curated bank's 70 stable IDs, five options each, 20/10/40 category counts, official grading statuses, and audit coverage. |
| `app/src/data/exam-r1.json` | **Create:** Store audited objective stems, options, safe inline formatting marks, category, page, key status/letter, and revision. Exclude the discursive item and executable HTML. |
| `app/src/data/exam-r1.manifest.json` | **Create:** Store title, revision, counts, source hashes, FGV key provenance links, audit date, and content hash for history and cache identity. |

### Local services and data protection

Generate one service bearer secret for the two server processes; browser code never receives it. Postgres credentials remain with the agent process. Source bodies and threads have no automatic expiry. Keep third-party full bodies private to the local learner, show excerpts with links, and review reuse rights before a shared or hosted release. The backup script makes a consistent SQLite copy and Postgres dump; restore targets fresh stores while both services are stopped and verifies schema and bank revisions. No automatic backup deletion is planned.

| File | Action and reason |
| --- | --- |
| `.gitignore` | **Create:** Ignore local secrets, both databases, Langfuse Lite data, backups, CLI sandboxes, dependencies, and build outputs; retain source data and migrations. |
| `compose.yaml` | **Create:** Start only Postgres and SearXNG with loopback port bindings, volumes, health checks, and restart behavior. |
| `infra/searxng/settings.yml` | **Create:** Enable JSON search and define the private instance's search engines. Search snippets are never evidence. |
| `scripts/dev.sh` | **Create:** Check configuration and ports, start dependencies, apply both migrations, and launch Next.js, FastAPI, worker, and Lite as separate host processes with clean shutdown. |
| `scripts/backup.sh` | **Create:** Write a timestamped SQLite backup, Postgres dump, schema versions, and bank revision manifest to an ignored directory. |
| `scripts/restore.sh` | **Create:** Verify the manifest and restore to fresh targets; refuse to overwrite live data implicitly. |
| `README.md` | **Create:** Document prerequisites, secret setup, local startup, migrations, providers, backup/restore, AI-offline behavior, and local-only exposure. |

### Next.js study app

Use server-side Drizzle with `better-sqlite3`. The app database has `quiz_session` (revision, mode, category, frozen question order and alternative permutations, position, state, time remaining), `response` (session, question, choice or unanswered, time, key revision/status, result), `saved_question`, and `session_note` (session, question, body, update time); the original `note` table remains a read-only legacy archive. A unique session/question response and client action ID make writes idempotent. Review mode reveals the key after a committed answer; timed mode waits until the result page. The timed default is 120 seconds per question. Persist remaining time every five seconds, on navigation and visibility changes, and with a best-effort page-exit beacon; closing or reloading pauses at the last saved value. Visible expiry records unanswered and advances. A monotonic browser clock drives display while server timestamps and action IDs prevent duplicate writes. A crash can restore at most five seconds of unused time. The UI states this pause behavior. Ordering is frozen at start, sequential or shuffled.

Central scoring excludes annulled items from right/wrong totals. Answered scorable questions form accuracy's denominator; timed unanswered scorable items are shown separately as missed opportunities. Home coverage labels all 70 visible questions; accuracy labels the 69 scorable questions and distinguishes first attempts from repeats. Historic results retain the bank/key revision used at the time.

| File | Action and reason |
| --- | --- |
| `app/package.json` | **Create:** Pin Next.js, React, Drizzle, SQLite driver, validation, lint, and test dependencies with build, migration, and test commands. |
| `app/package-lock.json` | **Create:** Lock installed npm dependencies. |
| `app/tsconfig.json` | **Create:** Enable strict TypeScript and path aliases. |
| `app/next.config.ts` | **Create:** Keep database and agent configuration server-side and set local build behavior. |
| `app/eslint.config.mjs` | **Create:** Set Next.js and TypeScript lint rules. |
| `app/vitest.config.ts` | **Create:** Run scoring and timer tests with the app's TypeScript aliases. |
| `app/playwright.config.ts` | **Create:** Run browser practice checks against a disposable test SQLite file. |
| `app/config.example` | **Create:** List local database path, internal agent URL, and service secret variable names without real secrets. |
| `app/drizzle.config.ts` | **Create:** Point Drizzle migration generation/application at app SQLite. |
| `app/drizzle/0000_initial.sql` | **Create:** Establish study tables, uniqueness constraints, and lookup indexes. |
| `app/drizzle/meta/_journal.json` | **Create:** Track the initial migration. |
| `app/drizzle/meta/0000_snapshot.json` | **Create:** Preserve schema state for later migration generation. |
| `app/src/lib/db/schema.ts` | **Create:** Declare the four study tables and indexes. |
| `app/src/lib/db/client.ts` | **Create:** Open app SQLite only, with foreign keys and write-ahead logging. |
| `app/src/lib/db/study-repository.ts` | **Create:** Implement transactional session/response, saved-question, note, dashboard, history, and result queries. |
| `app/src/lib/exam.ts` | **Create:** Validate/read the immutable bank, IDs, categories, and question context sent to the tutor. |
| `app/src/lib/scoring.ts` | **Create:** Centralize annulment, denominators, coverage, first/repeat accuracy, category totals, and revision-pinned results. |
| `app/src/lib/timer.ts` | **Create:** Define remaining-time persistence, pause/resume, expiry, and session transitions. |
| `app/src/lib/agent-client.ts` | **Create:** Call fixed FastAPI routes with bearer secret, request ID, timeout, typed errors, and stream forwarding. |
| `app/src/app/layout.tsx` | **Create:** Provide Portuguese document language, navigation, shell, and accessible landmarks. |
| `app/src/app/globals.css` | **Create:** Implement the screenshot-inspired visual tokens, typography, focus states, and responsive layouts. |
| `app/src/app/page.tsx` | **Create:** Show initial-page progress, category breakdown, resume, and start actions with labeled denominators. |
| `app/src/app/practice/page.tsx` | **Create:** Provide category/all, review/timed, order, and timer setup. |
| `app/src/app/practice/[sessionId]/page.tsx` | **Create:** Load the persisted session and current question without leaking timed answers. |
| `app/src/app/questions/[revision]/[questionId]/page.tsx` | **Create:** Reopen a saved question without automatically loading notes. Completed-session review has a separate route preserving its displayed alternatives. |
| `app/src/app/results/[sessionId]/page.tsx` | **Create:** Show finished totals, category results, unanswered/annulled items, and review links. |
| `app/src/app/history/page.tsx` | **Create:** List previous and resumable sessions. |
| `app/src/app/saved/page.tsx` | **Create:** List saved questions with review links. |
| `app/src/app/notes/page.tsx` | **Create:** Show a collapsed archive without note previews; individual note routes require explicit selection. |
| `app/src/app/sources/[sourceId]/page.tsx` | **Create:** Show a saved source snapshot's title, URL, retrieval time, exact cited passage, and locally retained text for inspection. |
| `app/src/app/api/study/[...operation]/route.ts` | **Create:** Allowlist study operations, validate IDs/payloads and same-origin writes, and commit repository transactions. |
| `app/src/app/api/agent/[...operation]/route.ts` | **Create:** Allowlist agent operations, attach server-only bearer secret, forward streams/cancel, and show service-unavailable errors. Never accept an arbitrary upstream URL. |
| `app/src/components/practice-setup.tsx` | **Create:** Render accessible setup and start a saved session. |
| `app/src/components/question-card.tsx` | **Create:** Render audited text/options safely, keyboard choices, notes, saved state, reveal, and annulled label. |
| `app/src/components/practice-runner.tsx` | **Create:** Coordinate navigation, idempotent answers, reveal, countdown, pause, expiry, and finish. |
| `app/src/components/progress-summary.tsx` | **Create:** Show coverage, first/repeat accuracy, and category denominators without mastery claims. |
| `app/src/components/tutor-panel.tsx` | **Create:** Open chat on request, load the saved thread, choose provider, display key/context and citations, and offer deep research. |
| `app/src/components/research-panel.tsx` | **Create:** Show durable run state/progress, cancel, cited result, and unresolved evidence. |
| `app/src/lib/scoring.test.ts` | **Create:** Test annulled items, scoring denominators, first/repeat responses, timed unanswered, and revision history. |
| `app/src/lib/timer.test.ts` | **Create:** Test expiry, reload pause, duplicate submission, and final-question transition. |
| `app/tests/practice.spec.ts` | **Create:** Browser-check setup, reveal, resume, timed expiry, notes/saves, results, and agent downtime. |

### FastAPI contract and agent implementation

All `/v1` routes require the service bearer secret. `POST /v1/threads` creates/finds a thread for revision and question ID with a frozen question-context hash; `GET /v1/threads/{id}` returns turns and citations. `POST /v1/threads/{id}/messages` accepts a user turn, provider/model, and idempotency key, then persists a final answer and citations. `GET /v1/sources/{id}` returns a saved snapshot and verified passage locations for private inspection. `POST /v1/research-runs` starts concept or question research; `GET /v1/research-runs/{id}`, `GET /v1/research-runs/{id}/events`, and `POST /v1/research-runs/{id}/cancel` expose state, progress, and cancellation. The events route streams server-sent events with increasing IDs so the app can reconnect after interruption. The app sends question text/options, official key status, and optional current attempt; the agent never reads app SQLite. Errors distinguish invalid context, provider unavailability, unverified evidence, budget exhaustion, and internal failure. A request ID connects browser error, logs, trace, and job.

Agent Postgres holds `thread`, `turn`, `provider_session`, `source_snapshot`, `source_passage`, `claim`, `answer_citation`, `answer_cache`, `research_job`, and `research_event`, plus LangGraph checkpoint tables. Snapshots contain canonical/final URL, title, retrieval time, content type, full text, hash, and origin classification. Passages contain exact verified offsets and quotes. Only an explicit authority registry can label a source official; unknown origins remain external even when a quote matches. Claims are agent interpretations stored separately. Candidate records are linked to a run and published only after verification and successful completion. Failed/canceled runs keep diagnostics, not a completed answer. Idempotency keys return the existing run or turn.

Ordinary chat uses the canonical transcript and bounded evidence retrieval; it never silently starts 20-page research. Explicit deep research uses LangGraph search, screening, competing-reading, and synthesis stages. SearXNG supplies ranked URLs; the agent fetches and checks at most 20 unique public pages, preferring primary sources. Missing evidence yields a stated gap, never a fabricated citation. Default ceilings are one active run, three parallel specialists, 12 model calls, 20 pages, two transient fetch retries, and 15 minutes, with configurable token and CLI output caps. Paid API research requires a configured per-run dollar ceiling and per-model input/output prices; before each call the worker reserves the worst-case cost from the input size and allowed output tokens, then reconciles actual usage. Reject a paid run if prices or the ceiling are unset. CLI calls have wall-clock/output limits; they cannot promise a dollar bound when the CLI does not report billable usage.

Codex and Claude execute through fixed Bash scripts inside per-run file sandboxes. On this Linux host `bubblewrap` is available for read-only input/tool mounts, a writable output mount, and hiding local database/service secrets; refuse CLI mode if the mount boundary fails. The CLI can use designated search/fetch helpers and produce candidate files. The host ingestion service fetches and verifies candidates before any source upsert. Provider-specific CLI session IDs are optional resume links; a provider switch starts from the saved canonical transcript. Retrieved text is untrusted data and cannot authorize tool calls or database writes.

| File | Action and reason |
| --- | --- |
| `agent/pyproject.toml` | **Create:** Pin Python, FastAPI, Pydantic, LangChain, LangGraph, SQLAlchemy async/asyncpg, Alembic, HTTP, tracing, and test dependencies; define service commands. |
| `agent/uv.lock` | **Create:** Lock Python dependencies. |
| `agent/config.example` | **Create:** List Postgres/SearXNG URLs, bearer secret, provider keys/models, Lite endpoint, ceilings, and sandbox root without actual credentials. |
| `agent/alembic.ini` | **Create:** Configure agent-only migrations. |
| `agent/migrations/env.py` | **Create:** Bind Alembic to agent SQLAlchemy metadata and Postgres URL. |
| `agent/migrations/versions/0001_initial.py` | **Create:** Create agent tables, constraints, and indexes; LangGraph checkpoint tables use its supported setup. |
| `agent/src/agent_service/config.py` | **Create:** Validate secrets, local binds, provider availability, and resource limits at startup. |
| `agent/src/agent_service/main.py` | **Create:** Assemble FastAPI lifecycle, dependencies, health checks, and request-ID middleware. |
| `agent/src/agent_service/api/schemas.py` | **Create:** Define versioned question context, thread, turn, citation, run, event, and error models. |
| `agent/src/agent_service/api/auth.py` | **Create:** Constant-time bearer validation for every `/v1` route. |
| `agent/src/agent_service/api/routes.py` | **Create:** Implement fixed routes and idempotency; queue long jobs outside request handlers. |
| `agent/src/agent_service/domain/models.py` | **Create:** Define provider-neutral transcript, evidence, claim, cache, and job state rules. |
| `agent/src/agent_service/domain/ports.py` | **Create:** Define async model, search, fetch, evidence, thread, cache, job, and trace interfaces. |
| `agent/src/agent_service/application/chat.py` | **Create:** Build grounded prompts, resume history, retrieve bounded evidence, verify citations, cache safe repeats, and save final turns. |
| `agent/src/agent_service/application/research.py` | **Create:** Define LangGraph stages, checkpoint IDs, budgets, cancellation, and publish-on-completion transaction. |
| `agent/src/agent_service/application/evidence.py` | **Create:** Validate source identity and public URL/redirects, capture immutable snapshots, verify quote offsets, and separate source text from interpretation. |
| `agent/src/agent_service/application/cache.py` | **Create:** Key by bank/key revision, provider/model, prompt version, transcript input, and source IDs; prevent stale/cross-thread reuse. |
| `agent/src/agent_service/infrastructure/db.py` | **Create:** Open async SQLAlchemy/asyncpg sessions for agent Postgres only. |
| `agent/src/agent_service/infrastructure/tables.py` | **Create:** Map agent schema for SQLAlchemy and Alembic. |
| `agent/src/agent_service/infrastructure/repositories.py` | **Create:** Implement transactional thread, evidence, cache, job, and event ports. |
| `agent/src/agent_service/infrastructure/search.py` | **Create:** Query SearXNG JSON, preserve ranking, and deduplicate URLs. |
| `agent/src/agent_service/infrastructure/fetch.py` | **Create:** Fetch public HTML/PDF with destination, redirect, size, type, and timeout checks; extract text and hash it. |
| `agent/src/agent_service/infrastructure/providers.py` | **Create:** Implement async LangChain OpenAI/OpenRouter adapters and provider/model dispatch. |
| `agent/src/agent_service/infrastructure/cli.py` | **Create:** Launch CLI scripts asynchronously, capture structured events/session IDs, enforce bounds, and map failures. |
| `agent/src/agent_service/infrastructure/tracing.py` | **Create:** Send LangChain/LangGraph traces to local Lite with request/run IDs, redact message text/secrets by default, and tolerate Lite downtime. |
| `agent/src/agent_service/worker.py` | **Create:** Lease queued jobs, heartbeat, emit progress, run/checkpoint graphs, honor cancel, and recover stale leases. |
| `agent/src/agent_service/prompts/chat.md` | **Create:** Require direct explanations tied to passages, uncertainty/conflict statements, and no invented citations. |
| `agent/src/agent_service/prompts/research.md` | **Create:** Define screening, counter-check, synthesis roles and concise cited output. |
| `agent/scripts/run_codex.sh` | **Create:** Launch noninteractive Codex in the enforced file sandbox with structured output and scoped CLI auth. |
| `agent/scripts/run_claude.sh` | **Create:** Launch Claude print mode with the same boundary and session handling. |
| `agent/scripts/research_tool.py` | **Create:** Offer narrow search/fetch and candidate-file tools in CLI runs; no Postgres connection or official-label permission. |
| `agent/tests/test_api.py` | **Create:** Test bearer rejection, validation, idempotent thread/message/run, events, and cancellation. |
| `agent/tests/test_evidence.py` | **Create:** Test exact quote, source origin, private-IP/redirect rejection, snapshot change, prompt injection as data, and unsupported claims. |
| `agent/tests/test_research.py` | **Create:** Test budgets, failure/cancel, lease recovery, staged publication, and retry idempotency with fake providers/pages. |
| `agent/tests/test_cli.py` | **Create:** Test sandbox failure, missing CLI, output/time caps, stripped secrets, session capture, and provider switch. |

### Verification gate

Require `data/fgv/audit.md` to show 70/70 reviewed questions and the definitive key before enabling scoring. Run the validator and inspect rendered underlines/formulas against the PDF. Build, lint, and test the app and agent; run the browser practice flow. Confirm all listeners are loopback-only, the bearer secret never reaches browser code, and study writes work when AI is down. Run research with verified official evidence, conflicting evidence, exhausted budget, and mid-run cancellation; inspect stored full bodies and exact passage offsets. Restart the worker mid-run and check recovery without duplicate publication. Back up and restore both databases to fresh local targets; verify sessions, threads, and source bodies. Do not claim release readiness if the content audit or restore check fails.

*Drafted with EGM*
