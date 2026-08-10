/**
 * Rewrites permalinks that point back at the WordPress site so the exported
 * content links within the new site instead of the host we are retiring.
 *
 * Anything that cannot be mapped confidently is left untouched and reported,
 * rather than guessed at — a silently wrong link is worse than a visible one.
 */

const INTERNAL = /https?:\/\/(?:www\.)?firaworldcup\.org(\/[^\s)"'<>\]]*)?/g;

export function createLinkRewriter({ pageSlugs, postSlugs, leagueByCategory }) {
  const unresolved = new Map();

  const note = (url, where) => {
    if (!unresolved.has(url)) unresolved.set(url, new Set());
    unresolved.get(url).add(where);
  };

  /** Map one old path to a new site path, or null when it can't be mapped. */
  function mapPath(path) {
    const segments = path.replace(/^\/|\/$/g, "").split("/").filter(Boolean);
    if (segments.length === 0) return "/";

    // /category/leagues/fira-air/ -> /leagues/air
    if (segments[0] === "category") {
      const last = segments[segments.length - 1];
      const league = leagueByCategory[last];
      if (league) return `/leagues/${league}`;
      return `/topics/${last}`;
    }

    // /news/<slug>/ -> /news/<slug>
    if (segments[0] === "news" && segments[1] && postSlugs.has(segments[1])) {
      return `/news/${segments[1]}`;
    }

    // A bare or nested path whose final segment is a page we exported.
    const last = segments[segments.length - 1];
    if (pageSlugs.has(last)) return `/${last}`;
    if (postSlugs.has(last)) return `/news/${last}`;

    return null;
  }

  function rewrite(text, where) {
    if (!text) return text;
    return text.replace(INTERNAL, (match, path) => {
      // Assets are handled by the media library, not here.
      if (path && /\.(jpe?g|png|gif|webp|svg|pdf|mp4|webm|zip)$/i.test(path)) {
        note(match, where);
        return match;
      }
      const mapped = mapPath(path || "/");
      if (mapped === null) {
        note(match, where);
        return match;
      }
      return mapped;
    });
  }

  return { rewrite, unresolved };
}
