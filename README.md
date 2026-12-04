# Caderno FGV — TJ-RJ Analista de IA

Local, single-learner practice app for the 70 objective questions in the saved FGV type 1 paper. The official answer key scores 69 questions; question 30 is annulled and remains available for study.

## First slice

The audited revision is `tjrj-analista-ia-t1-2026-r1`. The source PDF, extracted JSON, saved key text and image, per-question audit, curated bank, and manifest are in `data/fgv/` and `app/src/data/`. The app supports review and timed sessions, category or full-paper selection, sequential or shuffled order, resume, history, saved questions, notes, and results. It runs without an AI service.

Accuracy is **correct / answered scorable**. Unanswered scorable questions are shown separately. Home coverage is unique questions answered / 70 visible questions, including question 30. First attempts and repeats are separate. A later correction requires a new bank revision; recorded responses pin the revision, key status, key letter, and result used at the time.

## Local setup

Requires Node.js 22.13 or newer and npm, plus Python 3 and Poppler's `pdftotext` for source validation. The app listens only on `127.0.0.1:3001`.

```sh
cd app
npm install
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

The browser test requires a local browser and permission to bind the loopback port. It uses a disposable SQLite path. The full design verification gate additionally requires the later FastAPI service, research failure and recovery checks, and backup/restore of both stores; those are not part of this slice.

## Source and review

The [design system](design/system/README.md) records the adopted visual foundations, components, interaction states, screen patterns, and mapping from the supplied CertSafari references.

The [design](docs/egm/fgv-study-app.md) and [consolidated EGM review](docs/egm/consolidated_review_report.md) explain the larger plan and unresolved agent decisions. [The audit](data/fgv/audit.md) records PDF page, key, review status, and formatting spans for every question. The [FGV definitive key](https://conhecimento.fgv.br/sites/default/files/concursos/tjrj-analista-gabarito-definitivo.pdf), page 16, identifies the AI type 1 paper and marks question 30 with `*`; the key defines `*` as an annulled question.
