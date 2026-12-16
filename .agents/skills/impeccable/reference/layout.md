# Spatial hierarchy

> Modified from Impeccable 4.13.16 for local, read-only review. Give recommendations in chat only.

- **Reading order** · Apply the squint test. With detail blurred, can you still identify the primary element, the secondary element, and the major groups in order?
- **Grouping** · Are related items close and distinct groups separated, or are containers compensating for weak proximity?
- **Rhythm** · Do tight and generous intervals create a deliberate cadence, or is one spacing value repeated until everything has equal weight?
- **Structure** · Does the topology match the content and task? Are repeated cards, columns, or sections genuinely equivalent, or merely a framework default?
- **Density** · Does the amount of information per region fit use frequency, decision complexity, and visitor mode?
- **Adaptation** · At narrow, intermediate, wide, zoomed, and localized states, what reorders, collapses, wraps, scrolls, or remains fixed? Does DOM and focus order still agree with the visual order?
- **Extremes** · Do long content, empty states, overlays, sticky elements, safe areas, and small touch targets expose structural failures?

## Composition options

- Group by meaning. Use proximity before adding containers or decoration.
- Create rhythm through deliberate contrast between tight and generous intervals.

- Keep distinct content visually distinct without turning every group into an isolated component.
- Make responsive behavior structural: reorder, collapse, reflow, or reveal based on what remains important.
- Prefer container-aware components when the same component appears in different contexts.
- Use `gap` for sibling rhythm when it expresses the relationship more directly than child margins.
- Keep touch targets usable even when their visible marks are small.
- Use depth only when it clarifies state or hierarchy.

Preserve the project's spacing scale. Compare meaningful groups and identify a specific boundary where spacing alone could replace decoration. Describe optical alignment as tentative when only code is available.
