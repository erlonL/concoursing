# First Slice Implementation Report

Date: 2026-12-04. Work stopped before the FastAPI slice.

## Completed files

| Area | Files | Result |
| --- | --- | --- |
| Review | `zoom_out_report.md`, `comprehension_report.md`, `critic_report.md`, `intermediate_zoom_out_report.md`, `implementation_readiness_report.md`, `consolidated_review_report.md` | Completed Stages 5–9 with isolated Luna xhigh Goldfish reviewers. |
| Audit and bank | `data/fgv/audit.md`, `data/fgv/scripts/validate_exam.py`, `app/src/data/exam-r1.json`, `app/src/data/exam-r1.manifest.json` | 70 questions and 350 options audited, 59 safe formatting spans, 69 scored keys; question 30 annulled with no keyed option. |
| App setup and migration | `.gitignore`, `app/package.json`, `app/tsconfig.json`, `app/next.config.ts`, `app/eslint.config.mjs`, `app/vitest.config.ts`, `app/playwright.config.ts`, `app/config.example`, `app/drizzle.config.ts`, `app/drizzle/` | Local Next.js app configuration and four-table SQLite migration. |
| Study logic | `app/src/lib/exam.ts`, `exam-public.ts`, `scoring.ts`, `timer.ts`, `db/schema.ts`, `db/client.ts`, `db/migrate.ts`, `db/study-repository.ts` | Revision-pinned scoring, deterministic response writes, dashboard metrics, session persistence, saved items, and notes. |
| UI and routes | `app/src/app/`, `app/src/components/` | Setup, review/timed runner, home progress, history, results, saved questions, notes, direct question view, and same-origin study API. |
| Recovery and docs | `scripts/backup_app.py`, `scripts/restore_app.py`, `README.md` | Consistent app SQLite backup and fresh-target restore with hash, schema, and revision checks. |
| Tests | `app/src/**/*.test.ts`, `app/src/**/*.test.tsx`, `app/tests/practice.spec.ts` | Ten passing unit/integration tests and prepared browser flow checks. |

## Verification

| Gate | Result |
| --- | --- |
| Source validator | Pass: 70/70 questions, 350/350 options, 70 curated IDs, 69 scored keys, question 30 annulled, audit 70/70. |
| App TypeScript and lint | Pass. |
| App tests | Pass: 5 files, 10 tests. Covers scoring, first/repeat metrics, timer persistence, response idempotency, timed-key non-disclosure, source mark rendering, and same-origin writes. |
| Production build | Pass: `npm run build` with webpack. |
| Browser bundle | Pass: the built static chunks contain no full question-bank text or stable question IDs; timed keys stay server-side. |
| App SQLite backup/restore | Pass: fresh restore retained the initial migration, revision, session, response, and note. |
| Browser practice flow | Blocked: the sandbox refuses a loopback listener (`listen EPERM` on `127.0.0.1:3001`). The Playwright spec is present but did not run. |
| Loopback listener check | Configuration binds Next.js to `127.0.0.1`; runtime check blocked by the same listener restriction. |
| Full design gate | Pending FastAPI service, research failure/cancellation/recovery tests, and combined SQLite/Postgres restore. No release-readiness claim. |

## Blocked decisions before FastAPI

1. **npm lockfile:** `app/package-lock.json` could not be generated. This sandbox cannot resolve `registry.npmjs.org` (`EAI_AGAIN`), and escalation is disabled. The app was built against locally cached package links; a network-enabled `npm install` must generate and verify a committed lockfile.
2. **SQLite driver:** The design specifies `better-sqlite3`, which is unavailable in the local cache. The implemented app uses server-side Drizzle over Node 22's `node:sqlite` through SQLite proxy. This path builds and passes tests, but Node's SQLite module is experimental. Choose whether to retain it or switch to `better-sqlite3` when dependency installation is available.
3. **Browser test:** Run `npm run test:browser` in an environment that permits local loopback binding. The current sandbox rejected the server before Playwright could navigate.
4. **FastAPI contract:** The Goldfish readiness report found request/response and SSE details missing. Define that contract before adding agent routes or proxy calls. The app has no agent integration in this slice and remains usable without it.
