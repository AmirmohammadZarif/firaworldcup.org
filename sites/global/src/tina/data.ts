/**
 * Reads news and pages through Tina's generated client.
 *
 * Only the visual-editing build uses these. `requestWithMetadata` tags the
 * result with the ids Tina needs to link a spot on the page to a form field,
 * and inside the editor it swaps in the unsaved edits.
 */
import { requestWithMetadata } from "@tinacms/astro/data";

import client from "../../tina/__generated__/client";

export const getNews = (slug: string) =>
  requestWithMetadata(client.queries.news({ relativePath: `${slug}.md` }), {
    priority: "primary",
  });

export const getPage = (slug: string) =>
  requestWithMetadata(client.queries.page({ relativePath: `${slug}.md` }), {
    priority: "primary",
  });

export type TinaNews = Awaited<ReturnType<typeof getNews>>["data"]["news"];
export type TinaPage = Awaited<ReturnType<typeof getPage>>["data"]["page"];
