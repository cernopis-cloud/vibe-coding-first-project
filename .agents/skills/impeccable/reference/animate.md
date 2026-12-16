# Purposeful motion

> Modified from Impeccable 4.13.16 for local, read-only review. Give recommendations in chat only.

Inspect the existing motion language, interaction states, target devices, and performance budget. Consider motion only when it serves one of these purposes.

- acknowledge an action
- make a state change or spatial relationship legible
- preserve continuity through navigation or layout change
- direct attention at a meaningful moment
- embody the selected visual world.

## Timing guidance

| Duration | Typical use |
|---|---|
| 100–150 ms | immediate feedback |
| 150–300 ms | routine state change |
| 300–500 ms | layout, overlay, or view transition |
| 500–800 ms | a deliberately authored focal entrance |

Use these as starting ranges. For repeated actions, favor fast feedback. Consider whether another input can interrupt a transition, whether a hover effect moves its own target, and whether focus stays visible throughout.

## Accessibility

Respect autoplay and sound preferences. Any nonessential loop must stop when offscreen or hidden.

Look for a `prefers-reduced-motion` alternative that preserves state feedback with less movement. Include a stationary alternative for unnecessary loops. Source text cannot establish frame rate.
