/**
 * The global site's visual editor, plugged into site-core's editing hook
 * (packages/site-core/src/editing/none.ts has the contract).
 *
 * The built page keeps Astro's own rendering. What this adds: an island
 * marker around the article, and click-to-edit markers on its title, date,
 * summary, cover and body, taken from Tina's data so they name the right
 * form fields.
 */
import { tinaField } from "@tinacms/astro/tina-field";

import { getNews, getPage } from "./data";

export { default as Editable } from "./Editable.astro";

export async function editableFields(
  collection: "news" | "page",
  id: string,
): Promise<Record<string, string>> {
  if (collection === "news") {
    const news = (await getNews(id)).data.news;
    if (!news) return {};
    return Object.fromEntries(
      ["title", "date", "summary", "cover", "body"].map((f) => [f, tinaField(news, f)]),
    );
  }
  const page = (await getPage(id)).data.page;
  if (!page) return {};
  return Object.fromEntries(["title", "cover", "body"].map((f) => [f, tinaField(page, f)]));
}
