# Resilience

> Modified from Impeccable 4.13.16 for local, read-only review. Give recommendations in chat only.

Trace extreme cases in the supplied text. Each proposed test is a hypothetical case, without changes to actual data.

## Input extremes

- Very long text (names, descriptions, titles)
- Very short text (empty, single character)
- Special characters (emoji, RTL text, accents)
- Large numbers (millions, billions)
- Many items (1000+ list items, 50+ options)
- No data (empty states)

## Localization

- RTL languages (Arabic, Hebrew)
- Character sets (Chinese, Japanese, Korean, emoji)
- Date/time formats
- Number formats (1,000 vs 1.000)
- Currency symbols

## Validation

- Inline errors near fields
- Clear, specific messages
- Suggest corrections
- Don't block submission unnecessarily
- Preserve user input on error

## State transitions

Consider an empty collection, the last item removed, repeated activation, invalid ranges, missing images, unavailable storage and a stale selection. For each relevant case identify the expected feedback, the recovery path and the state that should survive. Treat persisted values as untrusted input. Never request private records.
