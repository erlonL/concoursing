# Components and states

This page defines reusable UI behavior. Component names refer to the current app; visual rules live in [foundations](foundations.md).

## Navigation and page frame

The header holds the compact Concoursing identity and links to Início, Praticar, Histórico, Salvas, and Notas. On small screens the links remain in one horizontally scrollable row. Home also has short pill links to its Prática, Seu estudo, and Guia da prova sections. Inner pages use one title, optional eyebrow, and a short description.

Do not create a second decorative hero on inner pages. A narrow reading column is the default; expand only for the question runner.

## Buttons, links, and selection

| Pattern | Appearance | Behavior |
| --- | --- | --- |
| Primary button | Coral fill, white text, 9 px radius | Starts or advances the main task; understated darker hover |
| Secondary button | White fill, mist border, charcoal text | Saves, exits, or offers a secondary action |
| Text action | Coral text, no fill | Small inline navigation or launcher |
| Section pill | Border, full pill; charcoal fill for current section | Jumps to a home section |
| Choice card | White border; coral border and pale coral fill when selected | Entire card is clickable; native radio remains available |

Disabled actions keep their label and show reduced opacity. Focus remains visible even when hover is subtle.

## Session setup dialog

`PracticeLauncher` opens a native `<dialog>` containing `PracticeSetup`. The dialog is centered, at most 540 px wide, and limited to the viewport height with internal scrolling. It uses a neutral dark backdrop and one close button.

The learner can open it from the home practice cards and from new-session entry points on empty states and results. The form groups **content**, **quantity**, **mode**, and **question order** with fieldsets:

- Content: all questions or one of the three exam areas.
- Quantity: an integer from 1 to the selected area’s available count; smaller subsets are sampled without repeats.
- Mode: review or timed, with the consequence explained beside each option.
- Question order: sequential or shuffled. Alternatives are shuffled independently in every new session and retain their order on reload/resume.

One choice per group is always selected. The primary button starts the session; it shows a busy label while the request is pending and an inline error if the request fails. Escape, the close button, or a backdrop click closes the dialog. Closing it discards unsubmitted choices. A direct `/practice` page still renders the same form for existing deep links.

The current setup is area-based. A custom per-question picker belongs to a later feature design, not to this component contract.

## Progress summary

`ProgressSummary` is one bordered card with three compact metrics and a category breakdown. Each metric includes a label, value, bar, and a short denominator explanation.

- **Coverage:** unique visible questions answered out of the 69 active questions.
- **First responses:** correct first attempts divided by answered scorable questions.
- **Repetitions:** correct repeat attempts divided by answered scorable repeats.
- **Category breakdown:** covered/visible plus correct/answered scorable for each exam area.

Show an em dash when a percentage has no denominator. Do not call these measures mastery, readiness, or predicted exam score.

## Question card and tools

`QuestionCard` shows exam area, stem, and five labeled options. Source PDF page and original numbering are hidden, including accessible labels. Session progress uses only the position within that session. A 36 px icon bookmark at the top right replaces the full-width save button. Preserve source formatting marks such as underlines and formulas. The whole option row is the selection target. Selected options use pale coral; the official keyed option uses a calm green treatment only when the key may be shown.

In review mode, the official key appears after the committed response. In timed mode, answer registration does not reveal the key before results.

`QuestionTools` sits in a sidebar on desktop and below the question on smaller screens. It contains only a labeled note field scoped to the current session and question, with an explicit save action and status message. A repeated question in a new session starts with an empty note. Old notes are neither fetched nor linked in this panel. The runner keeps question actions directly below the question card.

## Feedback, timer, and results

Use short, explicit state messages:

| State | Treatment |
| --- | --- |
| Recorded answer in timed mode | Neutral block with text; no key revealed |
| Correct answer in review mode | Pale green block with text |
| Incorrect answer in review mode | Pale red block with text; keyed option shown |
| Error | Pale red block with readable message |
| Urgent timer | Red ink and pale red surface, with remaining time still visible |

The results page starts with precision and unanswered questions. It follows with a per-question review list and paths to a new session or history. A result row states the outcome in words, the learner's choice, and the correct answer using that session’s displayed letters. Stored grading uses the original bank mapping. History, saved-question, and note lists use compact bordered rows with a clear destination.

## Copy rules

Use direct Portuguese labels: “Montar sessão”, “Iniciar sessão”, “Confirmar resposta”, “Próxima questão”, and “Salvar nota”. State what a number counts. Distinguish *cobertura* from *precisão*. Keep item-specific audit details in the bank/audit rather than general product copy. Avoid claims that this one fixed paper measures full exam readiness.


## Notes archive

Notes belong to a session and a question. Outside practice, `/notes` shows searchable previews immediately, with the question excerpt, area, and session date. Completed-session review displays the note for that question. Existing unscoped notes remain searchable as previous notes; they are never imported into a new practice session. Archived notes are read-only. The restriction on previous notes applies during question resolution, where only the current session’s note is loaded.


## Results review modal

Each result row opens a native dialog without changing the results URL or scroll position. The dialog loads a completed session’s question, its persisted alternative order, the selected choice, and the correct answer. Active sessions cannot reveal their key through this endpoint. Escape, the close button, and a backdrop click dismiss the dialog; focus returns to the triggering row. A quiet link opens the standalone review page. Modified-click/open-in-new-tab on a result row retains normal link behavior. Loading and retry states stay inside the dialog. Retired questions are absent from practice, coverage, saved lists, and results.


## Timing and history actions

Timed setup exposes a seconds-per-question input (1–3600, default 120). Question timing is recorded in both modes, up to confirmation or ending an unanswered current question, and survives reloads as cumulative elapsed milliseconds. Results distinguish time on questions from total session duration including pauses; each result row and review modal includes question time. Historical unavailable timings are labeled, never fabricated.

History rows have separate resume/results links and actions to end or delete. Confirmation explains the consequence before either action; cancel leaves the session unchanged. Ending preserves responses and notes. Deleting removes only that session, its responses, and its notes; bookmarks remain. Buttons and links are not nested inside one another.
