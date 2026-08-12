/**
 * Interface strings for the shared pages.
 *
 * Only the chrome lives here — headings, labels, empty states. Content itself
 * is Markdown in each site's own language, so there is no translation
 * pipeline to run and no risk of a half-translated article.
 *
 * A site adds a language by adding a table. Anything missing falls back to
 * English rather than rendering an empty string, so a new locale is usable
 * from its first line.
 */

export type UIStrings = {
  news: string;
  newsDescription: string;
  events: string;
  upcoming: string;
  past: string;
  regional: string;
  entries: (n: number) => string;
  readMore: string;
  noNews: string;
  noEvents: string;
  notFound: string;
  notFoundBody: string;
  backHome: string;
  skipToContent: string;
  publishedOn: string;
  mainNav: string;
  home: string;
  social: string;
  editOnGitHub: string;
  eventsDescription: string;
  calendar: string;
  liveNow: string;
  concluded: string;
  upcomingStatus: string;
  allNews: string;
  filedUnder: string;
  originallyPublished: string;
  previousSite: string;
};

const en: UIStrings = {
  news: "News",
  newsDescription: "Announcements and articles.",
  events: "Events",
  upcoming: "Upcoming",
  past: "Past",
  regional: "Regional",
  entries: (n) => `${n} ${n === 1 ? "entry" : "entries"}`,
  readMore: "Read more",
  noNews: "Nothing published yet.",
  noEvents: "No events announced yet.",
  notFound: "Page not found",
  notFoundBody: "That address does not exist, or the page has moved.",
  backHome: "Back to the front page",
  skipToContent: "Skip to content",
  publishedOn: "Published",
  mainNav: "Main",
  home: "home",
  social: "Social",
  editOnGitHub: "Edit this site on GitHub",
  eventsDescription: "World cups, regional events and camps.",
  calendar: "Calendar",
  liveNow: "Live now",
  concluded: "Concluded",
  upcomingStatus: "Upcoming",
  allNews: "All news",
  filedUnder: "Filed under",
  originallyPublished: "Originally published at",
  previousSite: "the previous site",
};

const fa: UIStrings = {
  news: "اخبار",
  newsDescription: "اطلاعیه‌ها و مقاله‌ها.",
  events: "رویدادها",
  upcoming: "پیش‌رو",
  past: "گذشته",
  regional: "منطقه‌ای",
  // Persian has no plural inflection here, and the numeral itself is localised
  // at the call site, so one form serves both.
  entries: (n) => `${new Intl.NumberFormat("fa-IR").format(n)} مورد`,
  readMore: "ادامه",
  noNews: "هنوز مطلبی منتشر نشده است.",
  noEvents: "هنوز رویدادی اعلام نشده است.",
  notFound: "صفحه پیدا نشد",
  notFoundBody: "این نشانی وجود ندارد یا صفحه جابه‌جا شده است.",
  backHome: "بازگشت به صفحه اصلی",
  skipToContent: "رفتن به محتوا",
  publishedOn: "انتشار",
  mainNav: "اصلی",
  home: "صفحه اصلی",
  social: "شبکه‌های اجتماعی",
  editOnGitHub: "ویرایش این سایت در گیت‌هاب",
  eventsDescription: "مسابقات جهانی، رویدادهای منطقه‌ای و کارگاه‌ها.",
  calendar: "تقویم",
  liveNow: "در حال برگزاری",
  concluded: "برگزار شد",
  upcomingStatus: "پیش‌رو",
  allNews: "همه اخبار",
  filedUnder: "موضوع‌ها",
  originallyPublished: "نخستین‌بار منتشر شده در",
  previousSite: "سایت پیشین",
};

const TABLES: Record<string, UIStrings> = { en, fa };

/** The string table for a locale, falling back to English field by field. */
export function strings(locale: string | undefined): UIStrings {
  const table = TABLES[(locale ?? "en").split("-")[0]];
  return table ? { ...en, ...table } : en;
}

/** Right-to-left scripts, for the `dir` attribute. */
const RTL = new Set(["fa", "ar", "he", "ur", "ps", "sd", "ckb"]);

export function direction(locale: string | undefined): "rtl" | "ltr" {
  return RTL.has((locale ?? "en").split("-")[0]) ? "rtl" : "ltr";
}
