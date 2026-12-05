# Screen patterns and reference mapping

The supplied CertSafari screenshots inform structure and tone. This app adapts their patterns to general concurso study, initially focused on TJ-RJ Analista de IA.

## Home

The home page is a narrow document-like column. It begins with the exam title, three small factual chips, and one short explanation. Section pills lead to practice, study links, and the exam guide. The progress card appears before practice actions so a returning learner sees their status immediately. Practice uses two flat cards; study destinations use compact list rows. The guide lists the actual 20/9/40 question split without promoting item-specific audit details.

Reference: [initial page](../references/initial-page-1.png) and [practice section](../references/initial-page-2-practice.png). The app keeps their hierarchy and density, while omitting reference-only lessons, community, notifications, and commercial navigation.

## Starting a session

The **Montar sessão** action opens a dialog over the current page. The dialog holds content, quantity, mode, and question-order choices with the primary action at the end. The direct `/practice` route is a fallback for deep links, not the main navigation path.

Reference: [review setup dialog](../references/quiz-2-setup-your-quiz-review.png) and [timed setup dialog](../references/quiz-2-setup-your-quiz-timed.png). The app uses the reference's focused modal pattern but its own three exam areas and existing session settings.

## Answering a question

The question view gives the stem and alternatives the widest column. Only the exam area is shown as metadata; PDF page and original question number stay out of practice. The bookmark is a small icon at the question’s top right. The session note sits beside the question on desktop and follows it on mobile. Review feedback appears after a response; timed mode withholds the key. The timer remains visible without becoming the page's strongest color until urgent.

Reference: [review question](../references/quiz-3-questions-review-1.png), [timed question](../references/quiz-3-questions-timed.png), and [study note](../references/quiz-3-study-note.png). The reference's detailed explanations are not copied because this app currently has only the official key, question content, and personal notes.

## Results and return paths

The results page leads with a compact numeric summary, then a scannable question list. It distinguishes correct, incorrect, and unanswered outcomes. Clicking a question opens its review in a modal over results. Closing it preserves the page and focus; a direct review page remains available. A learner can also start another session. History and saved questions use quiet card-and-row layouts. Outside question resolution, Notes displays previews and search immediately. Session review shows its own note and elapsed time. History rows provide visible actions to end an active session or delete a session.

Reference: [results summary](../references/quiz-4-results-page-1.png) and [performance breakdown](../references/quiz-4-results-page-performance-by-domain-analyze-quiz-study-plan.png). The app shows actual exam-area results and avoids an invented study plan.

## Screen review checklist

Before a new screen joins the system, check these points at desktop and mobile width:

1. The main task and its next action are clear without decorative cues.
2. All numbers state their denominator or meaning.
3. Coral is reserved for actions, links, selection, and focus.
4. Borders and spacing create the hierarchy; cards do not gain routine shadows.
5. Keyboard focus, labels, dialog behavior, and status text are visible.
6. Long question text and options wrap without clipping.
7. The mobile order keeps study context and actions reachable.
