/**
 * Locale-aware dates.
 *
 * Iran runs on the Jalali calendar: the 2026 Tehran competition is announced
 * as ۲۶ تیر ۱۴۰۵, and showing "17 July 2026" to that audience would be a
 * translation of the words but not of the date. Intl handles the conversion
 * given the right calendar, so this is a matter of asking for it.
 *
 * The displayed text and the machine-readable value are deliberately
 * different: `<time datetime>` stays Gregorian ISO, because that attribute is
 * for parsers, not readers.
 */

/** Locales whose readers expect a non-Gregorian calendar. */
const CALENDARS: Record<string, string> = { fa: "persian" };

function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const language = (locale ?? "en").split("-")[0];
  const calendar = CALENDARS[language];
  const tag = calendar ? `${locale}-u-ca-${calendar}` : locale;

  // Dates are authored as plain days (2026-07-17), which parse as midnight
  // UTC. Formatting them in the viewer's zone would show the 16th to anyone
  // west of Greenwich, so the zone is pinned.
  return new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...options });
}

/** A single date, e.g. "17 July 2026" or "۲۶ تیر ۱۴۰۵". */
export function formatDate(date: Date, locale = "en") {
  return formatter(locale, { dateStyle: "long" }).format(date);
}

/** The compact form used in listings, e.g. "17 Jul 2026". */
export function formatShortDate(date: Date, locale = "en") {
  return formatter(locale, { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

/** Just the year and month, for grouping. */
export function formatMonth(date: Date, locale = "en") {
  return formatter(locale, { year: "numeric", month: "long" }).format(date);
}

/**
 * A date range written as compactly as the calendar allows — "17–24 July
 * 2026" rather than repeating the month and year on both sides.
 *
 * Uses Intl's own range formatting, which knows where each locale puts the
 * dash and which parts may be elided. Doing it by hand would mean hardcoding
 * the answer for English and getting it wrong everywhere else.
 */
export function formatDateRange(start: Date, end: Date | undefined, locale = "en") {
  if (!end || start.getTime() === end.getTime()) return formatDate(start, locale);
  return formatter(locale, { dateStyle: "long" }).formatRange(start, end);
}

/**
 * The short range used where the dates are the headline of a card — "6–11
 * Jul 2025". Same Intl range logic as formatDateRange, with short months.
 */
export function formatCompactRange(start: Date, end: Date | undefined, locale = "en") {
  const f = formatter(locale, { day: "numeric", month: "short", year: "numeric" });
  if (!end || start.getTime() === end.getTime()) return f.format(start);
  return f.formatRange(start, end);
}

/** The value for `<time datetime>` — always Gregorian, always ISO. */
export function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Join place parts — "Markham, Ontario, Canada", "تهران،‏ ایران".
 *
 * Intl knows each locale's list separator; hardcoding a comma would print a
 * Latin one in the middle of Persian text, where the comma is ، and sits the
 * other way round.
 */
export function formatPlace(parts: (string | undefined)[], locale = "en") {
  const present = parts.filter(Boolean) as string[];
  if (present.length < 2) return present[0] ?? "";
  return new Intl.ListFormat(locale, { type: "unit", style: "short" }).format(present);
}
