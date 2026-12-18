# CMS authentication

The editor at `/admin` signs HQ in with their GitHub account. GitHub's OAuth
flow needs a server to exchange the login code for a token — a static site
cannot do it, because the exchange requires a client secret that must never
reach the browser.

## Where the code is

The exchange is [`sveltia-cms-auth`](https://github.com/sveltia/sveltia-cms-auth),
the server the CMS authors maintain. It gets the security-sensitive parts
right: a CSRF token in an `HttpOnly` cookie checked against the OAuth `state`,
and a domain allowlist so only our sites can receive a token.

It is written as a Cloudflare Worker, but uses only standard web
`Request`/`Response`, so it runs unchanged as a Vercel function next to the
site. That saves a second hosting account:

- [`sites/global/api/_lib/sveltia-cms-auth.js`](../../sites/global/api/_lib/sveltia-cms-auth.js): the
  upstream file, vendored untouched, with its MIT notice and commit.
- [`sites/global/api/cms-auth/handler.js`](../../sites/global/api/cms-auth/handler.js): the glue, and
  the default allowlist (firaworldcup.org, www, iran).
- `sites/global/api/cms-auth/auth.js` and `callback.js`: one file per URL, because
  Vercel maps files to routes.

Both editors (global and Iran) use `base_url:
https://www.firaworldcup.org/api/cms-auth`.

## Setting it up

Someone with admin rights on the GitHub repository and the Vercel project does
this once. **Claude cannot do it**: it involves creating and holding a client
secret.

### 1. Register a GitHub OAuth app

<https://github.com/settings/developers> → **OAuth Apps** → **New OAuth App**

| Field | Value |
|---|---|
| Application name | FIRA site editor |
| Homepage URL | `https://www.firaworldcup.org` |
| Authorization callback URL | `https://www.firaworldcup.org/api/cms-auth/callback` |

**The callback URL must match exactly**: `www`, no trailing slash. Anything
else fails at login with a redirect_uri mismatch.

Keep the **Client ID** and generate a **Client secret**.

### 2. Give the secret to Vercel

Vercel → the project → **Settings → Environment Variables**, for
**Production**:

| Name | Value |
|---|---|
| `GITHUB_CLIENT_ID` | the Client ID |
| `GITHUB_CLIENT_SECRET` | the Client secret; tick **Sensitive** |

Then redeploy (Deployments → the latest → Redeploy), because environment
variables only reach a function from its next deployment.

`ALLOWED_DOMAINS` is optional. Set it only to add hosts beyond the default
list in `handler.js`, for example a preview domain.

### 3. Try it

Open <https://www.firaworldcup.org/admin/> and choose **Sign in with GitHub**.
If the popup says the client ID or secret is not configured, step 2 has not
reached a deployment yet.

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
