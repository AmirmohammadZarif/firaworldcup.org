/**
 * Committing to the content repository from a Worker.
 *
 * Everything a single message produces — the Markdown entry plus any images —
 * lands in one commit, built through the Git data API rather than by calling
 * the contents endpoint once per file. Separate commits would each trigger
 * their own Cloudflare Pages build, so a post with three photos would rebuild
 * the site four times and briefly publish an entry whose images 404.
 */

const API = "https://api.github.com";

export class GitHubRepo {
  /**
   * @param {object} options
   * @param {string} options.token  Fine-grained token with Contents: read+write
   * @param {string} options.repo   "owner/name"
   * @param {string} [options.branch]
   * @param {string} [options.authorName]
   * @param {string} [options.authorEmail]
   */
  constructor({ token, repo, branch = "main", authorName, authorEmail }) {
    if (!token) throw new Error("GitHubRepo: token is required");
    if (!repo?.includes("/")) throw new Error('GitHubRepo: repo must be "owner/name"');

    this.token = token;
    this.repo = repo;
    this.branch = branch;
    this.author =
      authorName && authorEmail ? { name: authorName, email: authorEmail } : undefined;
  }

  async #call(path, { method = "GET", body } = {}) {
    const response = await fetch(`${API}/repos/${this.repo}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        // GitHub rejects API requests without one.
        "User-Agent": "fira-content-intake",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      // The message may quote the request body, so keep it out of anywhere
      // it could be echoed back to a sender.
      const detail = await response.text();
      throw new Error(`GitHub ${method} ${path} → ${response.status}: ${detail.slice(0, 300)}`);
    }

    return response.status === 204 ? null : response.json();
  }

  /** Read a UTF-8 file from the branch, or null when it does not exist. */
  async readFile(path) {
    try {
      const data = await this.#call(
        `/contents/${encodeURI(path)}?ref=${encodeURIComponent(this.branch)}`,
      );
      if (!data?.content) return null;
      return new TextDecoder().decode(
        Uint8Array.from(atob(data.content.replace(/\n/g, "")), (c) => c.charCodeAt(0)),
      );
    } catch (error) {
      if (String(error.message).includes("→ 404")) return null;
      throw error;
    }
  }

  /**
   * The file names in a directory on the branch, or [] when it does not
   * exist. One request however many files there are — used to check a league
   * id is real before an entry references it, since a reference to a missing
   * league fails the schema and stops the whole site building.
   */
  async listDir(path) {
    try {
      const data = await this.#call(
        `/contents/${encodeURI(path)}?ref=${encodeURIComponent(this.branch)}`,
      );
      return Array.isArray(data) ? data.filter((item) => item.type === "file").map((item) => item.name) : [];
    } catch (error) {
      if (String(error.message).includes("→ 404")) return [];
      throw error;
    }
  }

  /** True when a path already exists on the branch. */
  async exists(path) {
    return (await this.readFile(path)) !== null;
  }

  /**
   * Commit a set of files in one go.
   *
   * @param {object} options
   * @param {{path: string, content: string|Uint8Array}[]} options.files
   * @param {string} options.message  Commit message
   * @param {string} [options.branch]  Defaults to the repo's branch
   * @returns {Promise<{sha: string, url: string}>}
   */
  async commitFiles({ files, message, branch = this.branch }) {
    if (!files?.length) throw new Error("commitFiles: nothing to commit");

    const ref = await this.#call(`/git/ref/heads/${encodeURIComponent(branch)}`);
    const headSha = ref.object.sha;
    const head = await this.#call(`/git/commits/${headSha}`);

    // Binary content has to go up as its own blob first; text can be inlined
    // into the tree, which saves a round trip per file.
    const treeEntries = [];
    for (const file of files) {
      const entry = { path: file.path, mode: "100644", type: "blob" };

      if (typeof file.content === "string") {
        entry.content = file.content;
      } else {
        const blob = await this.#call("/git/blobs", {
          method: "POST",
          body: { content: base64(file.content), encoding: "base64" },
        });
        entry.sha = blob.sha;
      }

      treeEntries.push(entry);
    }

    const tree = await this.#call("/git/trees", {
      method: "POST",
      body: { base_tree: head.tree.sha, tree: treeEntries },
    });

    const commit = await this.#call("/git/commits", {
      method: "POST",
      body: {
        message,
        tree: tree.sha,
        parents: [headSha],
        ...(this.author ? { author: this.author, committer: this.author } : {}),
      },
    });

    await this.#call(`/git/refs/heads/${encodeURIComponent(branch)}`, {
      method: "PATCH",
      body: { sha: commit.sha },
    });

    return { sha: commit.sha, url: commit.html_url };
  }

  /**
   * Commit the files to a new branch and open a pull request against this
   * one — for posts someone should look at before they go live. The hosting's
   * preview deployment builds the branch, so the reviewer sees the real page
   * before merging.
   *
   * Needs the token's "Pull requests: read and write" permission as well as
   * "Contents".
   *
   * @returns {Promise<{number: number, url: string}>}
   */
  async openPullRequest({ files, message, branch, title, body }) {
    const base = await this.#call(`/git/ref/heads/${encodeURIComponent(this.branch)}`);
    await this.#call("/git/refs", {
      method: "POST",
      body: { ref: `refs/heads/${branch}`, sha: base.object.sha },
    });
    await this.commitFiles({ files, message, branch });
    const pull = await this.#call("/pulls", {
      method: "POST",
      body: { title, body, head: branch, base: this.branch },
    });
    return { number: pull.number, url: pull.html_url };
  }
}

/** Base64 for binary data, chunked so large images don't blow the call stack. */
function base64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
