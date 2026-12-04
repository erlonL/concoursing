# Foundations

## Character

Use a light, low-glare workspace with a restrained academic tone. Content should be easy to scan during a long study session. Information hierarchy comes from text, grouping, borders, and spacing. Avoid gradients, glossy treatments, large shadows, ornamental illustrations, and saturated blue accents.

## Color

The CertSafari colors provided for this redesign are coral `#D97959`, soft paper `#F7F8F7`, charcoal `#1A2320`, mist gray `#DEE3E0`, and muted sage `#5E6E69`. The app adds white card surfaces and status colors so dense study content remains legible.

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Page background | `--bg` | `#F7F8F7` | App canvas, subtle input surface |
| Card surface | `--paper` | `#FFFFFF` | Study cards, modal, list rows |
| Primary text | `--ink` | `#1A2320` | Headings, question text, labels |
| Muted text / identity | `--muted` | `#5E6E69` | Metadata, secondary copy, brand icon |
| Border | `--line` | `#DEE3E0` | Cards, controls, dividers |
| Quiet fill | `--soft` | `#EEF1EF` | Icon boxes, hover surface |
| Primary action | `--coral` | `#D97959` | Main buttons, selected control border, focus |
| Action hover / link | `--coral-dark` | `#B65D40` | Readable small link text and button hover |
| Selection fill | `--coral-soft` | `#FBEFEB` | Chosen options and cards |
| Error ink | `--red` | `#A8473E` | Error and urgent timer text |

Correct-answer feedback uses `#EAF3EE` with `#39725B` text; error feedback uses `#FFF0EE`. Those are semantic status colors, not competing brand accents. Never rely on color alone to identify correct, incorrect, selected, timed, or annulled states. Keep the visible text labels.

This is a light-only system. No dark palette has been approved or implemented.

**Contrast note:** The supplied coral `#D97959` with white button text measures about 3.07:1, below the 4.5:1 target for small text. The current UI retains that requested brand treatment. Small text links use the darker coral variant for legibility. Resolve the button contrast before claiming WCAG AA conformance.

## Typography

Use the system sans-serif stack: `ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`. Avoid serif display type. Use tabular numerals for timers and metrics.

| Role | Current range | Weight | Notes |
| --- | --- | --- | --- |
| Home title | 30–38 px | 720 | Centered entry point, tight line height |
| Page title | 29–36 px | 720 | Left aligned on inner pages |
| Card heading | 15–17 px | 650–700 | One clear title per module |
| Question stem | 16 px | 620 | Long-form reading, 1.6 line height |
| Body | 13–14 px | 400 | Explanatory copy and controls |
| Label / eyebrow | 11–13 px | 650–700 | Short, scannable groups |
| Meta | 10–12 px | 400 | Counts, descriptions, provenance |

The interface is compact, but question text must retain breathing room and visible emphasis from the source PDF. Use sentence case for headings and actions. Reserve all caps for small section eyebrows.

## Spacing, shape, and depth

Use a 4 px rhythm as the planning grid: 4, 8, 12, 16, 20, 24, and 32 px. Small optical exceptions in CSS are acceptable when they keep dense controls aligned. The common card padding is 18–24 px; groups are usually 8–18 px apart; major home sections are 28 px apart.

| Element | Shape |
| --- | --- |
| Cards and bordered modules | 10 px radius |
| Buttons and choice cards | 9 px radius |
| Modal | 12 px radius |
| Pills and metadata chips | Full pill |
| Progress bars | 6 px high |

Cards are flat with a 1 px border and no shadow. The modal is the only elevated surface; its backdrop separates the active task from the page.

## Layout and responsive behavior

The outer app container caps at **1080 px**. Home content and inner reading pages cap at **720 px**. The question runner uses a flexible question column and a **250 px** study sidebar with an **18 px** gap.

| Width | Behavior |
| --- | --- |
| Above 800 px | Question content and study tools sit side by side. |
| 800 px and below | Question tools move below the question. |
| 620 px and below | Header stacks; practice cards and choice groups become one column; page gutters are 14 px. |
| 440 px and below | Progress metrics and result summary become one column. |
| 420 px and below | Modal choice groups become one column. |

The home page keeps its document-like order on every width: title, progress, practice, study links, exam guide. Do not hide progress or question context on mobile. The modal can scroll within the viewport instead of clipping its controls.

## Accessibility baseline

- Use semantic headings, sections, fieldsets, legends, labels, and links. A button starts an action; a link changes location.
- Show a visible 2 px coral keyboard focus outline with 3 px offset.
- Keep action controls comfortably tappable and do not reduce option hit areas to the radio circle.
- Maintain readable text contrast on paper and card surfaces. Muted text is for supporting content, not the main question.
- Preserve native keyboard behavior for the setup dialog: focus enters it, Escape closes it, and focus returns to the opener.
- Annulment, scoring, timer urgency, and answer status need visible wording as well as color.
