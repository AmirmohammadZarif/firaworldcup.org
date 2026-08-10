import type { APIRoute } from "astro";
import { getNews } from "../lib/content";
import site from "../../theme.config.json";

/** Escape the five characters that are not legal as raw text in XML. */
const xml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export const GET: APIRoute = async ({ site: astroSite }) => {
  const base = (astroSite ?? new URL(site.url)).href.replace(/\/$/, "");
  const news = (await getNews()).slice(0, 30);

  const items = news
    .map((entry) => {
      const url = `${base}/news/${entry.id}`;
      return [
        "    <item>",
        `      <title>${xml(entry.data.title)}</title>`,
        `      <link>${xml(url)}</link>`,
        `      <guid isPermaLink="true">${xml(url)}</guid>`,
        `      <pubDate>${entry.data.date.toUTCString()}</pubDate>`,
        entry.data.summary ? `      <description>${xml(entry.data.summary)}</description>` : "",
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${xml(site.siteName)}</title>
    <link>${xml(base)}</link>
    <description>${xml(site.description)}</description>
    <language>${xml(site.locale)}</language>
${items}
  </channel>
</rss>
`;

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
