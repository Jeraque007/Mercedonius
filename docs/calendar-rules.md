# Mercedonius Calendar — Formal Rule Specification

> **Identity statement.** Mercedonius, as implemented by this platform, is a
> **modern reconstructed calendar system**. It is not a historically attested
> calendar. Nothing in this document should be read as a claim about ancient
> Roman, or any other, historical practice. Any user-facing surface that
> presents Mercedonius dates must carry this caveat.

Machine-readable source of truth: `lib/mercedonius-rules.ts`.
This document and that module must be kept in sync; the module wins on conflict.

---

## 1. Structural rules (BASELINE — decided, build against these)

| # | Rule | Value | Status |
|---|------|-------|--------|
| 1 | Month count | 13 named months | baseline |
| 2 | Month length | 28 days each (fixed) | baseline |
| 3 | Regular year | 13 × 28 = 364 days **plus 1 year-boundary day outside the months** = 365 | baseline |
| 4 | First month | Martius (month 1); Intercalaris is month 13 | baseline |
| 5 | Weekday cycle | Continuous 7-day cycle, never reset at month or year boundaries | baseline |
| 6 | Year-boundary day(s) | 1 day always; a 2nd **adjustment day** in qualifying years → 366-day years | baseline (see §5 for the proposed qualification rule) |

Month order (names reused from the platform's existing `month-config.ts`,
compile-time guarded to remain 13 entries):

1. Martius · 2. Aprilis · 3. Maius · 4. Iunius · 5. Quintilis · 6. Sextilis ·
7. September · 8. October · 9. November · 10. December · 11. Ianuarius ·
12. Februarius · 13. Intercalaris

**Year shape:**

```
[Martius … Intercalaris  (13 × 28 = 364 days)]
[Year-boundary day]              ← always present, outside all months
[Adjustment day]                 ← only in qualifying (leap) years
```

Derived property (asserted by tests later): because 28 = 4 × 7, **every month
begins on the same weekday**, every year.

## 2. Weekday mapping (BASELINE)

- Seven-day continuous cycle; **no reset** at month or year boundaries.
- Alignment: a Mercedonius day's weekday = weekday of the Gregorian day of the
  same instant, computed as **Julian Day Number mod 7** (structural continuity;
  never re-derived from month arithmetic).
- Names: platform's existing Sunday-first convention (`DAYS_OF_WEEK` in
  `month-config.ts`). The Chaldean-order planet association is content data in
  `data/astrology.ts`, not a calendar rule.

## 3. Year boundary (BASELINE — Standard 1.0 Rev 3 §2)

- A Mercedonius year begins on the **UTC calendar date that contains the
  March equinox** (the Sun at 0° ecliptic longitude), computed by the
  platform's solar position code for each year.
- Example: the March 2026 equinox fell on 20 March 2026 (UTC), so
  **Martius 1, 2779 AUC = 20 March 2026**, and Martius 1, 2780 AUC =
  20 March 2027.
- This replaced an earlier proposal to anchor the year to Gregorian 1 March
  (superseded; kept in `RULES_PROVENANCE` for the audit trail).

## 4. Year numbering (BASELINE — Standard 1.0 Rev 3 §3)

- **AUC year = Gregorian year of the March equinox + 753.**
- Gregorian dates before that year's equinox belong to the previous AUC year
  (G + 752). Example: 22 December 2026 is in AUC 2779; 19 March 2027 is the
  Year Day that closes AUC 2779.
- Numbering is continuous; there is no reset to year 1.

## 5. Year length and year-boundary days (BASELINE — Standard 1.0 Rev 3 §4–§5)

- Year length = the number of days between consecutive equinox boundary
  dates: **365 or 366**. Any other interval is reported as an error, never
  adjusted silently.
- Days 1–364 of the year are the thirteen 28-day months. The remaining
  day(s) are outside all months (month 0 in the engine):
  - **Year Day**: always, the last day before the next Martius 1.
  - **Leap Day**: only in 366-day years, after the Year Day.
- Because the boundary follows the real equinox, which year is a 366-day
  year follows the sky, not the Gregorian leap rule.

## 6. Open decisions

1. **Year-boundary day names** — "Year Day" and "Leap Day" are working labels.
2. **Intercalaris semantics** — Intercalaris is a regular 28-day month
   (month 13), not an inserted month; the intercalary role is played by the
   Year Day / Leap Day. The name is kept for continuity.

## 7. Implementation status

- **Conversion**: `lib/mercedonius/engine.ts` is the single authoritative
  implementation (integer Julian Day arithmetic from the equinox boundary,
  reversible by construction), tested in `tests/mercedonius-engine.test.ts`.
  Supported range: Gregorian years 1800–2200.
- **Which day an instant belongs to**: the user's **local calendar day**
  (device time zone, or a given zone). `convertGregorianTo13Month` in
  `lib/date-utils.ts` resolves the local civil date first, so the Mercedonius
  date always matches the Gregorian date and weekday shown beside it. Tested
  in `tests/date-utils-timezone.test.ts`.
- **Astronomy for a date**: computed for that same real day in both
  Mercedonius and Gregorian views (as in the Mercedonius workbook), never for
  the Gregorian date that merely shares the month name.
- **Eclipses**: real NASA GSFC predictions for 2021–2040, stored in
  `lib/eclipse-catalogue.ts` with source links. NASA gives times in TD;
  the app shows UTC = TD − 70 s. Outside 2021–2040 the app says the year is
  not covered instead of guessing.

## 8. Astronomy classification reminder (context, not rules)

Real computed values (Meeus-style): solar/lunar positions, rising/ascendant.
Sourced static tables: IAU constellation boundaries, planetary orbital
elements, weekday/Chaldean content. Sourced catalogue data: NASA eclipse predictions
2021–2040.
