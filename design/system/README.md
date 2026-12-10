# Concoursing design system

**Status:** Adopted for the current local study app

**Updated:** 2026-12-04

**Visual reference:** CertSafari, adapted for personal concurso study; the MVP focuses on Analista de IA at TJ-RJ

This system defines the app's visual language and study interactions. It is the baseline for new screens and for reviewing changes to existing screens.

- [Foundations](foundations.md) defines color, type, spacing, layout, responsive behavior, and accessibility.
- [Components and states](components.md) defines the reusable controls and their behavior.
- [Screen patterns](screens.md) defines page structure and maps the supplied references to this app.

The current CSS implementation is [`app/src/app/globals.css`](../../app/src/app/globals.css). The source components live in [`app/src/components/`](../../app/src/components/). The screenshots in [`design/references/`](../references/) are reference evidence, not specifications for unrelated CertSafari features.

## Product fit

The interface is a calm exam-prep workspace: a paper-like background, charcoal text, coral actions, compact sans-serif hierarchy, and bordered cards. Pages prioritize questions, progress, and return paths over marketing or decoration.

The reference site's lessons, community, email reminders, topic taxonomy, and readiness claims do not map to this initial 69-question practice bank. Do not add empty modules to mimic those screenshots. The app's terminology is **prova**, **questão**, **sessão**, **gabarito**, **cobertura**, and **precisão**.

## Authority and maintenance

When sources differ, use this order for interface decisions:

1. The user's CertSafari design direction and explicit interaction corrections.
2. These design system docs.
3. The implemented UI and CSS.
4. Supplied reference screenshots, interpreted for this product.

Update the relevant doc when a visual or interaction rule changes. Keep token values in [foundations](foundations.md) synchronized with CSS. Document a new component state in [components](components.md) before introducing a one-off visual treatment.

This package describes the current redesign. It does not design or implement the next question-selection milestone.
