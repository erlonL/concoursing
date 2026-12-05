# Concoursing — estudos para concursos

Concoursing is a personal study application for public competitive exams (concursos). Its MVP focuses on the TJ-RJ Analista de Inteligência Artificial position. FGV is the source of the initial question bank, not the product's identity or long-term scope. The practice bank contains 69 questions with an official correct answer; selecting other exams is not implemented.

## First slice — acceptance in progress

The previous implementation report listed implemented screens as working features even though its browser checks never ran. That was insufficient evidence of completion. The first slice remains open while the core learner journeys are verified and remaining requirements are agreed. AI service work comes after that acceptance gate.

The existing implementation includes random subsets with a chosen question count, persisted alternative shuffling, notes scoped to each session/question, session setup, review and timed practice, category selection, shuffled order, resume, history, saved questions, a searchable notes library, results, and progress. Verification evidence and known gaps belong in [the first-slice report](docs/egm/first_slice_report.md), rather than being inferred from the presence of code.

- [x] Fix request-origin rejection and saved-question rendering.
- [x] Execute the core browser journeys on both local hostnames.
- [x] Generate a lockfile and verify a clean dependency installation.
- [ ] Confirm the first-slice requirements and remaining basic functions with the learner.
- [ ] Accept the end-user experience after browser verification and review.
- [ ] Resolve the SQLite driver decision before a shared release.
- [ ] Define and build the later tutor service after first-slice acceptance.

The audited bank revision is `tjrj-analista-ia-t1-2026-r1`. Source artifacts and per-question audit details live in `data/fgv/` and `app/src/data/`. Practice accuracy is correct / answered scorable; unanswered questions are shown separately. Recorded responses retain the bank and key revision used at the time. The current study flows require no AI service.

## Local setup

Requires Node.js 22.13 or newer and npm 11, plus Python 3 and Poppler's `pdftotext` for source validation. The app listens only on `127.0.0.1:3001`.

```sh
cd app
npx npm@11 ci
npm run db:migrate
npm run dev
```

The SQLite file defaults to `app/data/study.db`. Set `STUDY_DB_PATH` to an absolute path for another location. The database, WAL files, local configuration, and build outputs should stay outside version control. The app applies its committed initial migration on first database access as well as through `npm run db:migrate`.

The current app uses server-side Drizzle with Node's built-in SQLite driver through Drizzle's SQLite proxy. This keeps the SQLite file app-owned but differs from the design's `better-sqlite3` driver because that package was unavailable in the restricted build environment. Node's SQLite API is experimental on Node 22. The driver choice should be resolved before a shared release.

To back up the app store, run `python3 scripts/backup_app.py app/data/study.db` from the repository root. Stop the app, then restore a selected backup into a fresh path with `python3 scripts/restore_app.py backups/<backup-name> app/data/restored.db`. The restore refuses to overwrite a file and verifies the SQLite hash, schema migration, and bank revision. Agent Postgres backup and combined restore remain part of the later service slice.

## Checks

From the repository root:

```sh
python3 data/fgv/scripts/validate_exam.py \
  data/fgv/analista-judiciario-tecnologia-da-informacao-analista-de-inteligencia-artificial-ns-a15-analistaia-tipo-1.pdf \
  data/fgv/output/analistaia-tipo-1.json
```

From `app/`:

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser
```

Install Chromium once with `npx playwright install chromium`. The browser suite exercises both `localhost` and `127.0.0.1`, using its own server on port 3101, separate `.next-e2e` output, and a fresh temporary SQLite path for each run. Screenshots and traces are retained on failures in `app/test-results/`. It fails on uncaught browser errors. To check the production app as well, run `STUDY_BUILD_DIR=.next-e2e npm run build`, then `STUDY_E2E_PRODUCTION=1 npm run test:browser`. The full design verification gate additionally requires the later FastAPI service, research failure and recovery checks, and backup/restore of both stores; those are not part of this slice.

## Source and review

The [design system](design/system/README.md) records the adopted visual foundations, components, interaction states, screen patterns, and mapping from the supplied CertSafari references.

The [design](docs/egm/fgv-study-app.md) and [consolidated EGM review](docs/egm/consolidated_review_report.md) explain the larger plan and unresolved agent decisions. [The audit](data/fgv/audit.md) records PDF page, key, review status, and formatting spans for every question.


## Practice behavior

Choose 1 to the available number of questions in an area. A smaller selection is sampled randomly without repeats; question order and alternative order are independent. Alternatives are shuffled for every new session, persisted on reload/resume, and graded against their original bank content. Results use the letters displayed in that session. Practice shows only the session position, never the source question number or PDF page.

Notes are stored per session and question. A new session starts with an empty note even when repeating a question. Outside practice, Notes shows previews and search immediately. Completed-session review also shows the note for that question. The practice sidebar never loads notes from other sessions. Notes from the old per-question format are preserved in the legacy archive. The schema migration is applied automatically on the next database initialization; previously recorded answers keep their original grading and display mapping.


Results open a question in a modal over the summary, preserving the session’s alternative mapping and selected answer. Escape, the close button, or the backdrop returns to results. Direct review pages remain available via each row’s URL and a link inside the modal. Retired questions are excluded from practice, coverage, saved lists, and results; old records and audited source artifacts are preserved. Older active sessions skip retired items when resumed.


Timed sessions accept a limit of 1–3600 seconds per question (120 by default). Both review and timed sessions record elapsed time until an answer is confirmed; the current unanswered item is recorded when ending a session. Results show each question’s time, the sum of time on questions, and the duration from session creation to completion (including pauses). Leaving/reloading saves progress, and time away from the runner is not added to question time. Previously completed responses without recorded durations show “Não registrado”; their times are not reconstructed from answer timestamps.

History provides actions to end an active session or delete a session. Ending preserves results and marks remaining items unanswered. Deletion explicitly removes that session’s responses and notes, while retaining saved questions and other sessions; the interface asks for confirmation before deleting.
