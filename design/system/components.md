# Components and states

This page defines reusable UI behavior. Component names refer to the current app; visual rules live in [foundations](foundations.md).

## Navigation and page frame

The header holds the compact Caderno FGV identity and links to Início, Praticar, Histórico, Salvas, and Notas. On small screens the links remain in one horizontally scrollable row. Home also has short pill links to its Prática, Seu estudo, and Guia da prova sections. Inner pages use one title, optional eyebrow, and a short description.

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

The learner can open it from the home practice cards and from new-session entry points on empty states and results. The form groups **content**, **mode**, and **order** with fieldsets:

- Content: all questions or one of the three exam areas.
- Mode: review or timed, with the consequence explained beside each option.
- Order: sequential or shuffled.

One choice per group is always selected. The primary button starts the session; it shows a busy label while the request is pending and an inline error if the request fails. Escape, the close button, or a backdrop click closes the dialog. Closing it discards unsubmitted choices. A direct `/practice` page still renders the same form for existing deep links.

The current setup is area-based. A custom per-question picker belongs to a later feature design, not to this component contract.

## Progress summary

`ProgressSummary` is one bordered card with three compact metrics and a category breakdown. Each metric includes a label, value, bar, and a short denominator explanation.

- **Coverage:** unique visible questions answered out of 70, including the annulled question.
- **First responses:** correct first attempts divided by answered scorable questions.
- **Repetitions:** correct repeat attempts divided by answered scorable repeats.
- **Category breakdown:** covered/visible plus correct/answered scorable for each exam area.

Show an em dash when a percentage has no denominator. Do not call these measures mastery, readiness, or predicted exam score.

## Question card and tools

`QuestionCard` shows question number, exam area, source PDF page, stem, and five labeled options. Preserve source formatting marks such as underlines and formulas. The whole option row is the selection target. Selected options use pale coral; the official keyed option uses a calm green treatment only when the key may be shown.

The annulled-question notice appears before the stem, states that FGV annulled it, and says it is outside precision. In review mode, the official key appears after the committed response. In timed mode, answer registration does not reveal the key before results.

`QuestionTools` sits in a sidebar on desktop and below the question on smaller screens. It contains a save control and a labeled note field with an explicit save action and status message. The runner keeps question actions directly below the question card.

## Feedback, timer, and results

Use short, explicit state messages:

| State | Treatment |
| --- | --- |
| Recorded answer in timed mode | Neutral block with text; no key revealed |
| Correct answer in review mode | Pale green block with text |
| Incorrect answer in review mode | Pale red block with text; keyed option shown |
| Annulled question | Pale coral notice with scoring explanation |
| Error | Pale red block with readable message |
| Urgent timer | Red ink and pale red surface, with remaining time still visible |

The results page starts with precision, unanswered scorable questions, and annulled responses. It follows with a per-question review list and paths to a new session or history. A result row states the outcome in words, the learner's choice, and the official key. History, saved-question, and note lists use compact bordered rows with a clear destination.

## Copy rules

Use direct Portuguese labels: “Montar sessão”, “Iniciar sessão”, “Confirmar resposta”, “Próxima questão”, and “Salvar nota”. State what a number counts. Distinguish *cobertura* from *precisão*. State that question 30 is visible but excluded from right/wrong results. Avoid claims that this one fixed paper measures full exam readiness.
