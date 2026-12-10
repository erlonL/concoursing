# FGV exam bank audit

- Revision: `tjrj-analista-ia-t1-2026-r1`
- Audit date: 2026-12-04
- Source: local 24-page exam PDF, objective questions on PDF pages 3–20. Every objective page was rendered and visually inspected.
- Extraction check: source parser reproduces the saved JSON; all 70 stems and 350 options were compared to their PDF text blocks and visually checked for option order, line structure, underlines, formulas, and glyphs.
- Key check: all 70 entries in the saved text were checked against the saved key image and the FGV definitive PDF, page 16, matching the AI type 1 afternoon paper.
- Official annulment evidence: the FGV definitive PDF prints `30 *` for this paper and defines `* Questão anulada`. Question 30 has no keyed option in this revision.
- Source URL: https://conhecimento.fgv.br/sites/default/files/concursos/tjrj-analista-gabarito-definitivo.pdf
- Curated formatting: zero-based Unicode character ranges with `underline` or `italic`; rendered as text elements, never HTML.
- Corrections to plain extraction: underlined and italic spans on PDF pages 3–5 and italic terms on page 8; question 34 routing table line breaks; question 51 option C formula exponent rendered as `e⁻ᶻ`. Question 48 formula is retained as Unicode text.

| Question | PDF page | Options | Key/status | Visual review | Marked spans |
| ---: | ---: | ---: | :---: | :---: | ---: |
| 1 | 3 | 5 | B | reviewed | 0 |
| 2 | 3 | 5 | A | reviewed | 1 |
| 3 | 3 | 5 | A | reviewed | 0 |
| 4 | 3 | 5 | E | reviewed | 5 |
| 5 | 3 | 5 | C | reviewed | 6 |
| 6 | 3 | 5 | B | reviewed | 5 |
| 7 | 4 | 5 | C | reviewed | 6 |
| 8 | 4 | 5 | A | reviewed | 0 |
| 9 | 4 | 5 | B | reviewed | 0 |
| 10 | 4 | 5 | B | reviewed | 2 |
| 11 | 5 | 5 | E | reviewed | 5 |
| 12 | 5 | 5 | B | reviewed | 6 |
| 13 | 5 | 5 | D | reviewed | 5 |
| 14 | 5 | 5 | E | reviewed | 10 |
| 15 | 5 | 5 | D | reviewed | 0 |
| 16 | 5 | 5 | A | reviewed | 0 |
| 17 | 5 | 5 | C | reviewed | 6 |
| 18 | 6 | 5 | E | reviewed | 0 |
| 19 | 6 | 5 | A | reviewed | 0 |
| 20 | 6 | 5 | D | reviewed | 0 |
| 21 | 6 | 5 | A | reviewed | 0 |
| 22 | 7 | 5 | A | reviewed | 0 |
| 23 | 7 | 5 | B | reviewed | 0 |
| 24 | 7 | 5 | E | reviewed | 0 |
| 25 | 8 | 5 | D | reviewed | 2 |
| 26 | 8 | 5 | A | reviewed | 0 |
| 27 | 8 | 5 | B | reviewed | 0 |
| 28 | 8 | 5 | D | reviewed | 0 |
| 29 | 8 | 5 | A | reviewed | 0 |
| 30 | 8 | 5 | annulled | reviewed | 0 |
| 31 | 9 | 5 | B | reviewed | 0 |
| 32 | 9 | 5 | D | reviewed | 0 |
| 33 | 9 | 5 | B | reviewed | 0 |
| 34 | 10 | 5 | C | reviewed | 0 |
| 35 | 10 | 5 | B | reviewed | 0 |
| 36 | 10 | 5 | C | reviewed | 0 |
| 37 | 10 | 5 | E | reviewed | 0 |
| 38 | 11 | 5 | E | reviewed | 0 |
| 39 | 11 | 5 | A | reviewed | 0 |
| 40 | 12 | 5 | B | reviewed | 0 |
| 41 | 12 | 5 | C | reviewed | 0 |
| 42 | 12 | 5 | B | reviewed | 0 |
| 43 | 13 | 5 | B | reviewed | 0 |
| 44 | 13 | 5 | B | reviewed | 0 |
| 45 | 13 | 5 | E | reviewed | 0 |
| 46 | 14 | 5 | B | reviewed | 0 |
| 47 | 14 | 5 | C | reviewed | 0 |
| 48 | 15 | 5 | A | reviewed | 0 |
| 49 | 15 | 5 | D | reviewed | 0 |
| 50 | 15 | 5 | B | reviewed | 0 |
| 51 | 15 | 5 | C | reviewed | 0 |
| 52 | 16 | 5 | D | reviewed | 0 |
| 53 | 16 | 5 | C | reviewed | 0 |
| 54 | 17 | 5 | C | reviewed | 0 |
| 55 | 17 | 5 | C | reviewed | 0 |
| 56 | 17 | 5 | D | reviewed | 0 |
| 57 | 17 | 5 | C | reviewed | 0 |
| 58 | 17 | 5 | D | reviewed | 0 |
| 59 | 17 | 5 | E | reviewed | 0 |
| 60 | 18 | 5 | A | reviewed | 0 |
| 61 | 18 | 5 | E | reviewed | 0 |
| 62 | 18 | 5 | D | reviewed | 0 |
| 63 | 18 | 5 | E | reviewed | 0 |
| 64 | 19 | 5 | C | reviewed | 0 |
| 65 | 19 | 5 | D | reviewed | 0 |
| 66 | 19 | 5 | A | reviewed | 0 |
| 67 | 19 | 5 | A | reviewed | 0 |
| 68 | 19 | 5 | D | reviewed | 0 |
| 69 | 20 | 5 | E | reviewed | 0 |
| 70 | 20 | 5 | E | reviewed | 0 |

## Freeze rule

Attempts store this revision and the key/status used for scoring. Corrections produce a new revision; `exam-r1.json` and its manifest are not overwritten after scoring data exists. Question 30 remains available for study but is excluded from right/wrong totals and accuracy.
