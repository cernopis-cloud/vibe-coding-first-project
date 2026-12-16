# Responsive adaptation

> Modified from Impeccable 4.13.16 for local, read-only review. Give recommendations in chat only.

## Identify the source context

- What was it designed for originally? (Desktop web? Mobile app?)
- What assumptions were made? (Large screen? Mouse input? Fast connection?)
- What works well in current context?

## Understand target context

- **Device** · Mobile, tablet, desktop, TV, watch, print?
- **Input method** · Touch, mouse, keyboard, voice, gamepad?
- **Screen constraints** · Size, resolution, orientation?
- **Connection** · Fast wifi, slow 3G, offline?
- **Usage context** · On-the-go vs desk, quick glance vs focused reading?
- **User expectations** · What do users expect on this platform?

## Identify adaptation challenges

- What won't fit? (Content, navigation, features)
- What won't work? (Hover states on touch, tiny touch targets)
- What's inappropriate? (Desktop patterns on mobile, mobile patterns on desktop)

## Layout alternatives

- Single column instead of multi-column
- Vertical stacking instead of side-by-side
- Full-width components instead of fixed widths

Compare available space with the longest label, the minimum content width and the room needed for focus. Identify the first constraint that would force wrapping or clipping. Avoid guessing an exact breakpoint if font metrics are unavailable.

## Input and zoom

Consider a comfortable 44 × 44 CSS pixel target separately from the WCAG minimum and its exceptions. Every hover or drag interaction needs an equivalent path for touch and keyboard. Consider zoom, text enlargement and sticky elements covering focus. A calculated width alone cannot verify touch behavior.
