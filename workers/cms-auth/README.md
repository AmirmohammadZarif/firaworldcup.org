# CMS authentication

The editor at `/admin` signs HQ in with their GitHub account. GitHub's OAuth
flow needs a server to exchange the login code for a token — a static site
cannot do it, because the exchange requires a client secret that must never
reach the browser.

## Why there is no code here

This directory is deliberately documentation only. The exchange is handled by
[`sveltia-cms-auth`](https://github.com/sveltia/sveltia-cms-auth), the
Cloudflare Worker the CMS authors maintain. It is ~300 lines and gets the
security-sensitive parts right: a CSRF token stored in an `HttpOnly` cookie and
compared against the OAuth `state` parameter, and an optional domain allowlist.

Re-implementing it here would mean owning authentication code that cannot be
tested without live GitHub credentials, for no benefit. If we ever need to fork
it, this is where the fork goes.

## Setting it up

Someone with admin rights on both the GitHub repository and the Cloudflare
account has to do this once. **Claude cannot do it** — it involves creating
credentials, which is yours to hold.

### 1. Register a GitHub OAuth app

<https://github.com/settings/developers> → **New OAuth App**

| Field | Value |
|---|---|
| Application name | FIRA site editor |
| Homepage URL | `https://firaworldcup.org` |
| Authorization callback URL | `https://<worker-subdomain>.workers.dev/callback` |

You will not know the worker subdomain until step 2, so put a placeholder in
and come back and correct it. **The callback URL must match exactly** — a
trailing slash or a wrong subdomain gives a redirect_uri mismatch at login.

Keep the **Client ID** and generate a **Client secret**.

### 2. Deploy the worker

```bash
git clone https://github.com/sveltia/sveltia-cms-auth.git
cd sveltia-cms-auth
npx wrangler deploy
```

Then set the credentials as secrets — not as plain variables, so they are
encrypted at rest and never printed back:

```bash
npx wrangler secret put GITHUB_CLIENT_ID
npx wrangler secret put GITHUB_CLIENT_SECRET
```

Set `ALLOWED_DOMAINS` too, so the worker only ever hands a token to our own
sites. Without it, anyone who finds the worker URL can use it to run their own
OAuth flow against our GitHub app:

```bash
npx wrangler secret put ALLOWED_DOMAINS
# firaworldcup.org,*.firaworldcup.org,*.pages.dev
```

Deploying prints the worker URL. Go back and fix the callback URL from step 1.

### 3. Point the CMS at it

In [`sites/global/public/admin/config.yml`](../../sites/global/public/admin/config.yml),
replace the placeholder:

```yaml
backend:
  name: github
  repo: AmirmohammadZarif/firaworldcup.org
  branch: main
  base_url: https://sveltia-cms-auth.<your-subdomain>.workers.dev
```

### 4. Give HQ access

GitHub authorises the *token*, but the repository decides what that token can
do. An editor needs **write** access to the repository to save anything:
Settings → Collaborators and teams.

> Anyone with write access can edit every site in this monorepo, not just one
> country's. GitHub grants permissions per repository, not per directory. If a
> national federation ever needs to be limited to its own site, that means
> moving it to its own repository.

## Editing without GitHub

The editor can work straight against a checkout, which is the quickest way to
try it before anyone has repository access. Run the site:

```bash
npm run dev -w @fira/site-global
```

then open <http://localhost:4321/admin/index.html> and choose **Work with
Local Repository**. The browser asks for permission to the folder; point it at
the root of this repository. Saves go to the files on disk, not to GitHub.

> Decap's `local_backend` option and its proxy server do **not** apply here —
> Sveltia ignores that setting and uses the browser's own file-system access
> instead, so no proxy needs to be running.
>
> In dev, `/admin` alone returns the site's 404 page; the dev server does not
> resolve a directory to its `index.html`. Use the full path above. On
> Cloudflare Pages `/admin` works as expected.
