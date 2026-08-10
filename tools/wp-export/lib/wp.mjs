import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Minimal WordPress REST client.
 *
 * Every response is cached on disk so the exporter can be re-run (and its
 * Markdown output tweaked) without hammering the live site — 400+ media
 * records make a cold run slow enough that this matters in practice.
 */
export class WpClient {
  constructor({ baseUrl, cacheDir, useCache = true }) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.cacheDir = cacheDir;
    this.useCache = useCache;
  }

  #cachePath(key) {
    return join(this.cacheDir, `${key.replace(/[^a-z0-9._-]/gi, "_")}.json`);
  }

  async #cached(key, produce) {
    const path = this.#cachePath(key);
    if (this.useCache) {
      try {
        return JSON.parse(await readFile(path, "utf8"));
      } catch {
        // cache miss — fall through and fetch
      }
    }
    const data = await produce();
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(data), "utf8");
    return data;
  }

  /** Fetch every page of a collection endpoint, following X-WP-TotalPages. */
  async collection(restBase, { perPage = 100, params = {} } = {}) {
    const key = `${restBase}${Object.keys(params).length ? "-" + new URLSearchParams(params) : ""}`;
    return this.#cached(key, async () => {
      const all = [];
      let page = 1;
      let totalPages = 1;

      do {
        const qs = new URLSearchParams({ ...params, per_page: String(perPage), page: String(page) });
        const url = `${this.baseUrl}/wp-json/wp/v2/${restBase}?${qs}`;
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`GET ${url} failed: HTTP ${res.status} ${res.statusText}`);
        }
        totalPages = Number(res.headers.get("x-wp-totalpages") || 1);
        all.push(...(await res.json()));
        page += 1;
      } while (page <= totalPages);

      return all;
    });
  }
}
