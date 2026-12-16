# Technical audit

> Modified from Impeccable 4.13.16 for local, read-only review. Give recommendations in chat only.

Inspect only the requested HTML, CSS and JavaScript. For each of the five dimensions, distinguish a confirmed barrier from a code pattern that needs a visual or interaction check.

## Accessibility

- **Contrast issues** · For WCAG AA, look for text contrast below 4.5:1 or below 3:1 for large text, subject to applicable exceptions.
- **Motion sensitivity** · `prefers-reduced-motion` needs an intentional alternative that preserves state change and hierarchy. Flag a global `0.01ms` kill that destroys useful feedback, flashing above threshold, and motion that blocks focus, reading, or task completion
- **Semantics** · Interactive elements without proper roles, labels, or states
- **Keyboard navigation** · Missing focus indicators, illogical tab order, keyboard traps
- **Semantic HTML** · Improper heading hierarchy, missing landmarks, divs instead of buttons
- **Alt text** · Missing or poor image descriptions
- **Form issues** · Inputs without labels, poor error messaging, missing required indicators

## Performance

- **Layout thrashing** · Reading/writing layout properties in loops
- **Expensive animations** · Casual layout-property animation, unbounded blur/filter/shadow effects, or effects that visibly drop frames
- **will-change overuse** · `will-change` applied broadly or left on at rest (it is a targeted hint for known expensive animations, not a baseline requirement)
- **Bundle size** · Unnecessary imports, unused dependencies

## Theme coverage

- **Hard-coded colors** · Colors not using design tokens
- **Broken dark mode** · Missing dark mode variants, poor contrast in dark theme
- **Inconsistent tokens** · Using wrong tokens, mixing token types
- **Theme switching issues** · Values that don't update on theme change

## Responsive design

- **Fixed widths** · Hard-coded widths that break on mobile
- **Touch targets** · Use 44 × 44 CSS pixels as a comfort target. WCAG AA (SC 2.5.8) requires at least 24x24 CSS px with exceptions for spacing, equivalent controls, inline text, user-agent styling and essential sizes. Spacing passes when a 24 CSS px circle centered on the target's bounding box overlaps no other target and no other undersized target's circle
- **Horizontal scroll** · Content overflow on narrow viewports
- **Text scaling** · Layouts that break when text size increases

## Implementation integrity

Trace each relevant control from its accessible name through its event handler to the visible outcome. Check whether repeated states use the same semantics, theme variables and product identifiers. Flag a broken path with the exact source location. Treat inferred contrast, timing and gesture failures as open questions unless the evidence establishes them.
