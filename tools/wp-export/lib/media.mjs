import { mkdir, writeFile, stat } from "node:fs/promises";
import { dirname, extname, join } from "node:path";

/**
 * Downloads WordPress uploads into the site's public/ tree and rewrites the
 * URLs that point at them, so the exported content has no runtime dependency
 * on the old WordPress host staying online.
 */
export class MediaLibrary {
  /**
   * @param {object[]} mediaItems raw records from /wp/v2/media
   * @param {string} outputDir    where files land, e.g. sites/global/public/uploads
   * @param {string} publicPrefix URL prefix the site serves them from, e.g. /uploads
   */
  constructor(mediaItems, outputDir, publicPrefix = "/uploads") {
    this.outputDir = outputDir;
    this.publicPrefix = publicPrefix;
    this.byId = new Map();
    this.bySourceUrl = new Map();
    this.downloaded = 0;
    this.failed = [];

    for (const item of mediaItems) {
      const src = item.source_url;
      if (!src) continue;
      const local = this.#localNameFor(src);
      const record = {
        id: item.id,
        sourceUrl: src,
        localPath: `${publicPrefix}/${local}`,
        diskPath: join(outputDir, local),
        alt: (item.alt_text || "").trim(),
      };
      this.byId.set(item.id, record);
      this.bySourceUrl.set(this.#normalize(src), record);
    }
  }

  #normalize(url) {
    return url.replace(/^https?:/, "").split("?")[0];
  }

  /**
   * Flatten an upload path into a single filename:
   *   wp-content/uploads/2024/05/name.jpg  -> 2024-05-name.jpg
   *   wp-content/gallery/cup-2019/pic.jpeg -> gallery-cup-2019-pic.jpeg
   */
  #localNameFor(src) {
    const path = new URL(src).pathname;
    const match = path.match(/\/uploads\/(.+)$/) || path.match(/\/wp-content\/(.+)$/);
    const rel = match ? match[1] : path.replace(/^\//, "");
    const ext = extname(rel);
    const base = rel.slice(0, rel.length - ext.length).replace(/[/\\]+/g, "-");
    return `${base}${ext}`.replace(/[^a-zA-Z0-9._-]/g, "-");
  }

  byAttachmentId(id) {
    return this.byId.get(id) || null;
  }

  /**
   * Register an asset that is referenced by content but absent from the media
   * library. The old site serves its photo galleries through NextGEN, which
   * stores files under wp-content/gallery/ and never registers them as
   * attachments — without this they would stay hot-linked to WordPress.
   */
  adopt(url) {
    const key = this.#normalize(url);
    const existing = this.bySourceUrl.get(key);
    if (existing) return existing;

    const local = this.#localNameFor(url);
    const record = {
      id: null,
      sourceUrl: url.split("?")[0],
      localPath: `${this.publicPrefix}/${local}`,
      diskPath: join(this.outputDir, local),
      alt: "",
    };
    this.bySourceUrl.set(key, record);
    return record;
  }

  /** Rewrite any absolute upload URL inside a body to its local counterpart. */
  rewriteUrls(text) {
    if (!text) return text;
    let out = text;
    for (const [normalized, record] of this.bySourceUrl) {
      // Match both http and https forms, with or without a query string.
      const pattern = new RegExp(
        `https?:${normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\?[^\\s)"']*)?`,
        "g",
      );
      out = out.replace(pattern, record.localPath);
    }
    return out;
  }

  /**
   * Download every referenced asset, skipping files already on disk.
   * Iterates the URL index rather than the attachment index so adopted
   * (gallery) assets are fetched too, and deduplicates by destination —
   * WordPress registers a few attachments twice against the same file.
   */
  async downloadAll({ concurrency = 8 } = {}) {
    const unique = new Map();
    for (const record of this.bySourceUrl.values()) {
      if (!unique.has(record.diskPath)) unique.set(record.diskPath, record);
    }
    this.total = unique.size;

    const queue = [...unique.values()];
    const workers = Array.from({ length: concurrency }, async () => {
      while (queue.length) {
        const record = queue.shift();
        try {
          await stat(record.diskPath); // already downloaded on a previous run
          continue;
        } catch {
          // not present — fetch it
        }
        try {
          const res = await fetch(record.sourceUrl);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buf = Buffer.from(await res.arrayBuffer());
          await mkdir(dirname(record.diskPath), { recursive: true });
          await writeFile(record.diskPath, buf);
          this.downloaded += 1;
        } catch (err) {
          this.failed.push({ url: record.sourceUrl, reason: err.message });
        }
      }
    });

    await Promise.all(workers);
    return { downloaded: this.downloaded, failed: this.failed };
  }
}
