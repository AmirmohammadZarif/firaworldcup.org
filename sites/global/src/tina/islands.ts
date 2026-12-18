/**
 * The regions Tina can re-render while someone types. Each name is a URL
 * under /tina-island/, which the editor calls with the unsaved edits and
 * swaps the returned HTML into the page.
 */
import type { IslandRegistry } from "@tinacms/astro/experimental";
import type { QueryResult } from "@tinacms/astro/data";

import type { NewsQuery, PageQuery } from "../../tina/__generated__/types";
import NewsIsland from "./NewsIsland.astro";
import PageIsland from "./PageIsland.astro";
import { getNews, getPage } from "./data";

/** `display: contents`, so the wrapper adds no box and the page lays out as built. */
const wrapper = { tag: "div", className: "tina-island" };

export const islands: IslandRegistry = {
  news: {
    fetch: (_request, params) => getNews(params.get("slug") ?? ""),
    component: NewsIsland,
    wrapper,
    propsFromData: (data) => ({ data: (data as QueryResult<NewsQuery>).data?.news }),
  },
  page: {
    fetch: (_request, params) => getPage(params.get("slug") ?? ""),
    component: PageIsland,
    wrapper,
    propsFromData: (data) => ({ data: (data as QueryResult<PageQuery>).data?.page }),
  },
};
