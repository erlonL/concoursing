# First Slice Implementation Report

Original report: 2026-12-04. Work stopped before the FastAPI slice.

**Status correction, 2026-12-05:** The first slice was not established as complete. The browser flow had not run, and the reported feature inventory overstated what had been verified for an end user. This historical inventory is not an acceptance record. Current scope is a general concurso study app, with Analista de IA at TJ-RJ as the MVP and FGV as bank provenance.

Current verification and fixes are recorded below; final first-slice acceptance remains open.

## Implemented files (historical inventory)

| Area | Files | Result |
| --- | --- | --- |
| Review | `zoom_out_report.md`, `comprehension_report.md`, `critic_report.md`, `intermediate_zoom_out_report.md`, `implementation_readiness_report.md`, `consolidated_review_report.md` | Completed Stages 5–9 with isolated Luna xhigh Goldfish reviewers. |
| Audit and bank | `data/fgv/audit.md`, `data/fgv/scripts/validate_exam.py`, `app/src/data/exam-r1.json`, `app/src/data/exam-r1.manifest.json` | 70 questions and 350 options audited, 59 safe formatting spans, versioned official key and scoring status. |
| App setup and migration | `.gitignore`, `app/package.json`, `app/tsconfig.json`, `app/next.config.ts`, `app/eslint.config.mjs`, `app/vitest.config.ts`, `app/playwright.config.ts`, `app/config.example`, `app/drizzle.config.ts`, `app/drizzle/` | Local Next.js app configuration and four-table SQLite migration. |
| Study logic | `app/src/lib/exam.ts`, `exam-public.ts`, `scoring.ts`, `timer.ts`, `db/schema.ts`, `db/client.ts`, `db/migrate.ts`, `db/study-repository.ts` | Revision-pinned scoring, deterministic response writes, dashboard metrics, session persistence, saved items, and notes. |
| UI and routes | `app/src/app/`, `app/src/components/` | Setup, review/timed runner, home progress, history, results, saved questions, notes, direct question view, and same-origin study API. |
| Recovery and docs | `scripts/backup_app.py`, `scripts/restore_app.py`, `README.md` | Consistent app SQLite backup and fresh-target restore with hash, schema, and revision checks. |
| Tests | `app/src/**/*.test.ts`, `app/src/**/*.test.tsx`, `app/tests/practice.spec.ts` | Ten passing unit/integration tests and prepared browser flow checks. |

## Original verification (2026-12-04)

| Gate | Result |
| --- | --- |
| Source validator | Pass: 70/70 questions, 350/350 options, 70 curated IDs, 69 scored keys, audit 70/70. |
| App TypeScript and lint | Pass. |
| App tests | Pass: 5 files, 10 tests. Covers scoring, first/repeat metrics, timer persistence, response idempotency, timed-key non-disclosure, source mark rendering, and same-origin writes. |
| Production build | Pass: `npm run build` with webpack. |
| Browser bundle | Pass: the built static chunks contain no full question-bank text or stable question IDs; timed keys stay server-side. |
| App SQLite backup/restore | Pass: fresh restore retained the initial migration, revision, session, response, and note. |
| Browser practice flow | Blocked: the sandbox refuses a loopback listener (`listen EPERM` on `127.0.0.1:3001`). The Playwright spec is present but did not run. |
| Loopback listener check | Configuration binds Next.js to `127.0.0.1`; runtime check blocked by the same listener restriction. |
| Full design gate | Pending FastAPI service, research failure/cancellation/recovery tests, and combined SQLite/Postgres restore. No release-readiness claim. |

## Original follow-ups (superseded by current verification below)

1. **npm lockfile:** `app/package-lock.json` could not be generated. This sandbox cannot resolve `registry.npmjs.org` (`EAI_AGAIN`), and escalation is disabled. The app was built against locally cached package links; a network-enabled `npm install` must generate and verify a committed lockfile.
2. **SQLite driver:** The design specifies `better-sqlite3`, which is unavailable in the local cache. The implemented app uses server-side Drizzle over Node 22's `node:sqlite` through SQLite proxy. This path builds and passes tests, but Node's SQLite module is experimental. Choose whether to retain it or switch to `better-sqlite3` when dependency installation is available.
3. **Browser test:** Run `npm run test:browser` in an environment that permits local loopback binding. The current sandbox rejected the server before Playwright could navigate.
4. **FastAPI contract:** The Goldfish readiness report found request/response and SSE details missing. Define that contract before adding agent routes or proxy calls. The app has no agent integration in this slice and remains usable without it.


## Current verification — 2026-12-05

The first slice remains open for learner acceptance and identification of remaining basic functions. FastAPI/tutor work has not started.

### Fixes

- Same-origin writes now compare Origin with the incoming Host and request protocol, rather than Next's internal bind-address URL. This permits a browser using localhost when the server binds to 127.0.0.1. Different hosts, ports, protocols, opaque origins, and spoofed forwarded hosts remain rejected by regression tests.
- Direct question review previously crashed when opened from saved questions: the read-only server render created radio event handlers. It now renders without handlers unless an interactive selection callback exists. The browser journey covers reopening both saved questions and notes.
- Concoursing is presented as an app for general concurso study, with TJ-RJ Analista de IA as the current MVP focus. FGV remains bank/key provenance. Item-specific audit details were removed from product-level documentation, the home guide, session setup, and footer.
- Browser automation uses port 3101, separate build output, and a fresh temporary SQLite path per run. It checks both localhost and 127.0.0.1, retains failure screenshots/traces, and fails on uncaught page errors. Tests use the real application and database, without mocking study endpoints or requiring the tutor.
- A package lockfile is now present. Clean installation with npm 11.21.3 succeeded. npm 10 failed during dependency resolution/installation in this environment, so npm 11 is now explicit in package metadata and setup instructions.

### Executed checks

| Check | Result |
| --- | --- |
| Typecheck, including browser tests and Playwright configuration | Pass |
| ESLint | Pass |
| Unit/integration tests | 5 files, 16 tests passed |
| Chromium browser suite against development server | 14 passed (2.2 minutes) |
| Clean dependency installation | `npx npm@11 ci` passed |
| Production build | `STUDY_BUILD_DIR=.next-e2e npm run build` passed |
| Chromium browser suite against production server | 14 passed |

Seven journeys run on each hostname: review/answer/reload/bookmark/note/resume/results/progress; timed grading visibility; each of the three category flows; shuffled category completion and result persistence; and countdown persistence plus timeout advancement. The review journey also opens saved questions and notes, verifies persisted text, and removes a bookmark.

Run `npm run test:browser` from app for development verification. For production verification, build as above and run `STUDY_E2E_PRODUCTION=1 npm run test:browser`. Current browser evidence covers desktop Chromium; it does not establish acceptance of every intended study feature or every device/browser. The SQLite driver decision remains open. The original source validation and backup/restore results above are historical and were not rerun for these changes.


## Practice corrections from learner feedback — 2026-12-05

The learner identified concrete gaps after the earlier verification: global question notes were appearing in repeated sessions, the bookmark competed with answering, alternatives stayed in source order, question quantity could not be chosen, and the runner exposed original PDF numbering/page. These requirements are now implemented:

- A new `session_note` table keys notes by session and question. The original `note` table is retained as a read-only legacy archive. Practice reads only the current session’s note. The Notes page starts with a collapsed archive, without note text previews; an individual note must be explicitly opened. Saved-question review never loads a note automatically.
- The bookmark is a small icon in the question header, with an accessible name and pressed state. It no longer occupies the sidebar.
- Every new session persists a permutation for each question’s alternatives. Display letters are translated to canonical bank choices before scoring. Review feedback, results, and completed-session review use the session’s displayed letters and preserve formatting marks. Reload/resume preserves the permutation. Existing recorded answers retain their old mapping; unanswered questions in older active sessions adopt persisted shuffles.
- The setup form accepts a quantity from 1 to the selected area’s available total. Smaller subsets are sampled without replacement, independently of sequential/shuffled presentation order. Invalid quantities are rejected in the UI and API.
- Practice shows only the session position. Original question number and PDF page are absent from the question card, accessible option legend, and public question payload. Saved questions use enunciado excerpts rather than source numbers; results use session positions.

### Verification for this correction

| Check | Result |
| --- | --- |
| Typecheck and lint | Passed |
| Unit/integration tests | 6 files, 25 tests passed |
| Upgrade from the original schema | Passed; legacy note, existing response/grade, and old answer mapping retained |
| Production build | Passed |
| Browser suite against production | 20 passed (10 journeys per local hostname) |
| Visual inspection | Desktop and 390 px mobile screenshots inspected; icon bookmark and note panel fit without horizontal clipping |
| SQLite backup/restore | Passed; legacy notes, session notes, option permutations, responses, and migration records matched |

The expanded browser suite checks session-note isolation and independent persistence, absence of source numbering, random subset count and completion, stable alternative order after reload, mapped correct feedback/results, explicit note-archive access, and the compact bookmark on desktop/mobile. The earlier development run was interrupted after its first successful journey; the complete acceptance evidence for this correction is the production run above.

Screenshots are generated under `app/test-results/practice-practice-keeps-th-fc383-ubtle-on-desktop-and-mobile-<project>/`: `practice-desktop.png`, `practice-mobile.png`, and `session-setup-desktop.png`. This completes the reported corrections; overall first-slice acceptance remains with the learner.


## Retired item removal and results modal — 2026-12-05

The practice bank now contains 69 questions with an official correct answer: 20 Portuguese, 9 legislation/ethics, and 40 specific knowledge. Retired items are excluded from selection, coverage, saved lists, and results, including completed historical sessions. Resuming an older active session skips a retired current item, adjusts its session position, and starts the next item with its normal time budget. Recorded responses and audited source artifacts remain intact. The results summary no longer shows an annulled-item metric or distinguishes visible versus scorable counts.

Clicking a results row opens a native modal without changing the results URL. The completed-session review endpoint returns the persisted alternative mapping, selected choice, and correct answer, and rejects active sessions or questions outside the session. Escape and the close button return focus to the triggering row. Backdrop dismissal uses the same dialog pattern as setup. Direct review pages remain available via the row URL (including modified-click) and a link in the modal. Loading and retry states stay in the dialog.

Verification: typecheck and ESLint passed; 6 test files / 28 unit/integration tests passed; the production build passed; 22 browser checks passed against production across localhost and 127.0.0.1 (51.4 seconds). Tests cover the removal from new sessions and progress, retention of historical records, skipping a retired item on resume, blocking premature review-key disclosure, modal opening without navigation, correct displayed choice/key, Escape/button dismissal, focus restoration, and direct review-page navigation. Desktop and 390 px mobile modal screenshots were inspected. The initial new browser assertion compared rendered line breaks against textContent; it was corrected to compare equivalent text representations before the successful full run.


## Notes access, measured time, and history management — 2026-12-05

The learner clarified that friction for earlier notes belongs only inside question resolution. The Notes page now shows previews and a search field immediately, searchable by note text, question, area, and session label. Completed-session review (modal and direct page) shows that question’s session note. The runner continues to load only its own session’s note; new sessions still start blank.

Session setup accepts 1–3600 seconds per question, with a 120-second default. Both modes save cumulative question elapsed milliseconds through checkpoints, navigation/page-exit persistence, and the final response/finish request. A recorded answer’s elapsed duration is immutable under retries or late timer writes. New questions reset to the configured budget. Timed expiry caps the recorded duration at that budget. Unvisited questions in new sessions record zero time; ending the current unanswered question records its elapsed time.

Results show each question’s time, total recorded time on questions, and wall-clock session duration including pauses. The modal and direct review page show question time as well. Historical responses have nullable durations and display “Não registrado”; partial old sessions are labeled rather than fabricated from answer timestamps.

History has separate navigation links and actions for ending an active session or deleting a session. Confirmation allows cancellation and explains the consequence. Ending keeps responses/notes and records unanswered items. Deletion cascades only to the selected session’s responses and session notes; bookmarks and other sessions remain.

The new migration uses additive columns, retaining the old bounded countdown column for compatibility instead of rebuilding the parent session table and risking cascading child deletion. It copies the old current countdown into the new budget field, retains the existing partial timed countdown, and leaves unrecorded past response durations null. A backup was created before the change. Upgrade of a copy of the existing database preserved every pre-existing field in sessions, responses, session notes, legacy notes, and bookmarks; foreign-key validation passed. The migration was then applied to the local app database.

Verification: typecheck, lint, and production build passed; 6 test files / 38 unit/integration tests passed; 30 production browser checks passed across localhost and 127.0.0.1 (49.2 seconds). New checks cover custom budgets above 120 seconds, exact configured expiry, elapsed times in results/review, review-mode timing, searchable note previews, session-note isolation, finish/delete/cancel in history, and dependent-note removal. Visual screenshots of results, note search on mobile, and review with elapsed time were inspected. Backup/restore retained configured limits, measured times, notes, responses, and migration records exactly. The running local app was also checked to serve the searchable Notes page.
