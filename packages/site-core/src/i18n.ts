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
  menu: string;
  closeMenu: string;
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
  categories: string;
  categoriesDescription: string;
  categoriesLede: string;
  competition: string;
  league: string;
  leagueCount: (n: number) => string;
  rules: string;
  inheritedRules: string;
  noRules: string;
  relatedNews: string;
  categoryRules: string;
  downloadRulebook: string;
  openInGoogleDocs: string;
  rulesNotPublished: string;
  inheritedFrom: (category: string) => string;
  leagues: string;
  viewAll: string;
  eventWebsite: string;
  kinds: Record<string, string>;
  organization: string;
  organizationDescription: string;
  federation: string;
  /** Display names for the committee bodies, keyed by the group id. */
  groups: Record<string, string>;
  committee: string;
  /** League page: who runs it, and its editions on AVIS Events. */
  people: string;
  generalChairs: (category: string) => string;
  leagueChair: string;
  coChairs: string;
  technicalCommittee: string;
  atTheWorldCup: string;
  editionsLede: string;
  latestEdition: (year: number) => string;
  rulebookFor: (year: number) => string;
  singleDivision: string;
  allEvents: string;
  register: string;
  status: string;
  kind: string;
  venue: string;
  dates: string;
  /** Posters and covers that link to their full-size file. */
  openFullSize: string;
  /** League page: the rules panel. */
  rulesLede: string;
  officialRulebook: string;
  googleDoc: string;
  pdf: string;
  webLink: string;
  avisRules: (year: number) => string;
  divisionRules: string;
  ruleDocuments: (n: number) => string;
  /** League page: the technical committee. */
  technicalCommitteeLede: string;
  chair: string;
  coChair: string;
  member: string;
  categoryOversight: string;
  committeeNotListed: string;
  seeOrganization: string;
  onThisPage: string;
  about: string;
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
  menu: "Menu",
  closeMenu: "Close menu",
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
  categories: "Categories",
  categoriesDescription:
    "The four FIRA competition categories — Challenge, Air, Sports and Youth — and the leagues played under each.",
  categoriesLede:
    "FIRA competes in four categories. Each holds several leagues, and each league has its own rules and results.",
  competition: "Competition",
  league: "League",
  leagueCount: (n) => `${n} ${n === 1 ? "league" : "leagues"}`,
  rules: "Rules",
  inheritedRules: "General rules for this category. This league has not published its own yet.",
  noRules: "Not published yet.",
  relatedNews: "Related news",
  categoryRules: "Category rules",
  downloadRulebook: "Download the rulebook (PDF)",
  openInGoogleDocs: "Open the rulebook in Google Docs",
  rulesNotPublished:
    "The rulebook for this league has not been published yet. The category admin can add it from the site editor.",
  inheritedFrom: (category) =>
    `From the ${category} category — this league has no rulebook of its own yet.`,
  leagues: "Leagues",
  viewAll: "View all",
  eventWebsite: "Event website",
  kinds: {
    world: "World cup",
    regional: "Regional",
    camp: "Camp",
    summit: "Summit",
  },
  organization: "Organization",
  organizationDescription: "The people who run the federation — headquarters, the general chairs and the advisory committee.",
  federation: "Federation",
  groups: {
    headquarters: "Headquarters",
    "general-chairs": "General chairs",
    advisory: "Advisory committee",
    "league-committees": "League committees",
    "regional-chapters": "Regional chapters",
  },
  committee: "Committee",
  people: "People",
  generalChairs: (category) => `General chairs, ${category}`,
  leagueChair: "League chair",
  coChairs: "Co-chairs",
  atTheWorldCup: "At the RoboWorld Cup",
  editionsLede: "Each edition's rules, registration and teams, on AVIS Events.",
  latestEdition: (year) => `${year} rules and registration`,
  rulebookFor: (year) => `${year} rulebook`,
  singleDivision: "League page",
  allEvents: "All events",
  register: "Register",
  status: "Status",
  kind: "Kind",
  venue: "Venue",
  dates: "Dates",
  openFullSize: "Open full size",
  rulesLede: "The documents teams compete under. Rules can change between editions, so always check the one for the event you are entering.",
  officialRulebook: "Official rulebook",
  googleDoc: "Google Doc",
  pdf: "PDF",
  webLink: "Web page",
  avisRules: (year) => `${year} RoboWorld Cup rulebooks`,
  divisionRules: "Per-division rulebooks published with this year's registration on AVIS Events.",
  ruleDocuments: (n) => `${n} ${n === 1 ? "document" : "documents"}`,
  technicalCommittee: "Technical committee",
  technicalCommitteeLede: "The people who write this league's rules and referee it at FIRA events.",
  chair: "Chair",
  coChair: "Co-chair",
  member: "Member",
  categoryOversight: "Category general chairs",
  committeeNotListed: "This league's technical committee has not been listed yet.",
  seeOrganization: "See the whole organization",
  onThisPage: "On this page",
  about: "About",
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
  menu: "منو",
  closeMenu: "بستن منو",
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
  categories: "لیگ‌ها",
  categoriesDescription: "چهار دسته مسابقات فیرا — چالشی، پرنده، ورزشی و دانش‌آموزی — و لیگ‌های هر دسته.",
  categoriesLede: "مسابقات در چهار دسته برگزار می‌شود. هر دسته چند لیگ دارد و هر لیگ قوانین و نتایج خود را.",
  competition: "مسابقات",
  league: "لیگ",
  leagueCount: (n) => `${new Intl.NumberFormat("fa-IR").format(n)} لیگ`,
  rules: "قوانین",
  inheritedRules: "قوانین عمومی این دسته. این لیگ هنوز قوانین اختصاصی خود را منتشر نکرده است.",
  noRules: "هنوز منتشر نشده است.",
  relatedNews: "اخبار مرتبط",
  categoryRules: "قوانین این دسته",
  downloadRulebook: "دریافت دفترچه قوانین (PDF)",
  openInGoogleDocs: "مشاهده دفترچه قوانین در گوگل داکس",
  rulesNotPublished: "دفترچه قوانین این لیگ هنوز منتشر نشده است. سرپرست دسته می‌تواند آن را از بخش ویرایش سایت اضافه کند.",
  inheritedFrom: (category) => `برگرفته از دسته ${category} — این لیگ هنوز قوانین اختصاصی ندارد.`,
  leagues: "لیگ‌ها",
  viewAll: "مشاهده همه",
  eventWebsite: "وب‌سایت رویداد",
  kinds: {
    world: "جهانی",
    regional: "منطقه‌ای",
    camp: "کارگاه",
    summit: "همایش",
  },
  organization: "ساختار سازمانی",
  organizationDescription: "افرادی که کمیته را اداره می‌کنند.",
  federation: "فدراسیون",
  groups: {
    headquarters: "هیئت‌رئیسه",
    "general-chairs": "رؤسای لیگ‌ها",
    advisory: "شورای مشورتی",
    "league-committees": "کمیته‌های لیگ‌ها",
    "regional-chapters": "شاخه‌های منطقه‌ای",
  },
  committee: "کمیته",
  people: "افراد",
  generalChairs: (category) => `رؤسای کل، ${category}`,
  leagueChair: "رئیس لیگ",
  coChairs: "نایب‌رئیسان",
  technicalCommittee: "کمیته فنی",
  atTheWorldCup: "در جام جهانی رباتیک",
  editionsLede: "قوانین، ثبت‌نام و تیم‌های هر دوره، در AVIS Events.",
  latestEdition: (year) => `قوانین و ثبت‌نام ${year}`,
  rulebookFor: (year) => `دفترچه قوانین ${year}`,
  singleDivision: "صفحه لیگ",
  allEvents: "همه رویدادها",
  register: "ثبت‌نام",
  status: "وضعیت",
  kind: "نوع",
  venue: "محل برگزاری",
  dates: "تاریخ",
  openFullSize: "نمایش در اندازه کامل",
  rulesLede: "اسنادی که تیم‌ها بر اساس آن رقابت می‌کنند. قوانین ممکن است در هر دوره تغییر کند؛ همیشه نسخه مربوط به رویداد خود را بررسی کنید.",
  officialRulebook: "دفترچه قوانین رسمی",
  googleDoc: "گوگل داکس",
  pdf: "PDF",
  webLink: "صفحه وب",
  avisRules: (year) => `دفترچه‌های قوانین ${new Intl.NumberFormat("fa-IR", { useGrouping: false }).format(year)}`,
  divisionRules: "دفترچه قوانین هر بخش، همراه با ثبت‌نام همین سال در AVIS Events.",
  ruleDocuments: (n) => `${new Intl.NumberFormat("fa-IR").format(n)} سند`,
  technicalCommitteeLede: "افرادی که قوانین این لیگ را می‌نویسند و در رویدادها داوری می‌کنند.",
  chair: "رئیس",
  coChair: "نایب‌رئیس",
  member: "عضو",
  categoryOversight: "رؤسای کل دسته",
  committeeNotListed: "کمیته فنی این لیگ هنوز معرفی نشده است.",
  seeOrganization: "مشاهده ساختار سازمانی",
  onThisPage: "در این صفحه",
  about: "درباره",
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
