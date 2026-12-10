# Stage 6: Comprehension Test

## What this proposes

A local study app for one learner to practice the 70 objective questions from a specific FGV TJ-RJ AI analyst exam, keep study history, and see progress. The official FGV key determines practice scoring; question 30 stays available but does not count as right or wrong. The learner can open a question-specific chat or explicitly start deeper research, while ordinary practice remains usable if the separate AI service is unavailable.

## How the existing system works, per this document

The current study materials are a saved exam PDF, a separate definitive answer key, and extracted JSON that does not preserve every meaningful mark from the PDF. The document proposes an app that reads an audited, versioned question bank and stores study records in SQLite, with a separate FastAPI service storing agent conversations, evidence, and research jobs in Postgres. Next.js proxies AI requests to that service, which can use API providers or local CLI tools and retain source passages for inspection.

## Findings

### Major: Category names and boundaries are absent

Goals, journeys, and detailed implementation offer category practice and breakdowns, but do not name the three categories. Counts of 20/10/40 do not identify their names or question ranges, leaving setup and dashboard labels unspecified.

### Major: Accuracy denominator is ambiguous

Goals and architecture refer to 69 scorable questions, while the implementation says answered scorable questions form accuracy's denominator. It is unclear whether unanswered scorable questions affect accuracy.

### Nit: Coverage numerator is undefined

The design allows coverage over 70 visible questions, but does not say whether the numerator counts answered, encountered, or otherwise marked questions.

### Major: Saved source paths are unspecified

The document mentions screenshots, exam PDF, and answer-key image without repository paths. The external FGV links identify reference material, but a new implementer cannot locate the saved inputs from the design alone.

## Review limits

The Luna xhigh Goldfish read only the target document, with no baseline context or document standard, as required for this self-containment test.
