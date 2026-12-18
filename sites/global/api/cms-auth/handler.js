/**
 * GitHub sign-in for the site editor (Sveltia CMS at /admin).
 *
 * GitHub's OAuth flow needs a server to swap the login code for a token,
 * because the swap uses a client secret that must never reach the browser.
 * The CMS authors maintain that server as a Cloudflare Worker; it is vendored
 * unchanged in ../_lib/sveltia-cms-auth.js and run here as a Vercel function,
 * so the editor signs in through firaworldcup.org itself and there is no
 * second hosting account to keep.
 *
 * Routes (each is a file next to this one, because Vercel maps files to URLs):
 *   GET  /api/cms-auth/auth      starts sign-in; the CMS opens it in a popup
 *   GET  /api/cms-auth/callback  GitHub returns here; the OAuth app's
 *                                callback URL must be exactly this
 *
 * Environment variables, set in the Vercel project (Production):
 *   GITHUB_CLIENT_ID       from the GitHub OAuth app
 *   GITHUB_CLIENT_SECRET   from the GitHub OAuth app; mark it Sensitive
 *   ALLOWED_DOMAINS        optional; defaults to the FIRA sites below
 */
import worker from "../_lib/sveltia-cms-auth.js";

const PREFIX = "/api/cms-auth";

/**
 * Only these sites may receive a token. Without a list the worker hands one to
 * any page that opens it, so anyone who found the URL could run their own
 * sign-in against our GitHub app.
 */
const DEFAULT_ALLOWED_DOMAINS =
  "firaworldcup.org,www.firaworldcup.org,iran.firaworldcup.org";

export function handle(request) {
  // The worker routes on its own paths (/auth, /callback), so drop ours.
  const url = new URL(request.url);
  url.pathname = url.pathname.slice(PREFIX.length) || "/";

  return worker.fetch(new Request(url, request), {
    ...process.env,
    ALLOWED_DOMAINS: process.env.ALLOWED_DOMAINS || DEFAULT_ALLOWED_DOMAINS,
  });
}
