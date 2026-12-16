# Performance review

> Modified from Impeccable 4.13.16 for local, read-only review. Give recommendations in chat only.

Separate initial display, interaction latency and layout shifts. Identify likely bottlenecks from evidence and state the measurement that would confirm each. LCP, INP and CLS require actual measurements.

## Images

Compare declared dimensions, aspect ratio, display size and loading priority. Keep important above-the-fold images available immediately. Consider deferred loading for images farther down the page.

## Rendering

Look for repeated layout reads between DOM updates and unnecessary rebuilding of large lists. Consider whether a narrower update would preserve keyboard focus.

- Avoid casual animation of layout-driving properties (`width`, `height`, `top`, `left`, margins)
- Use `will-change` sparingly for known expensive operations
- Bound expensive paint areas for blur/filter/shadow effects (smaller and isolated is faster)

Rank proposals by likely user impact and confidence. Do not claim measured improvements without comparable observations.
