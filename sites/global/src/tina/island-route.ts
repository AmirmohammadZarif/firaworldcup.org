/**
 * /tina-island/[name]: renders one editable region with the editor's unsaved
 * edits. The only route that runs on demand; injected by astro.config.mjs in
 * the visual-editing build alone.
 */
import type { APIRoute } from "astro";
import { experimental_createIslandRoute } from "@tinacms/astro/experimental";

import { islands } from "./islands";

export const prerender = false;
export const ALL: APIRoute = experimental_createIslandRoute(islands);
