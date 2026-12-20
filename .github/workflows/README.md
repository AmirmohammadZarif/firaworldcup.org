# CI

[`ci.yml`](ci.yml) runs on every push to `main` and every pull request:

1. `npm ci` and `npm test` — the Workers' unit tests
2. builds the global and Iran sites (each build first validates its CMS config
   against Sveltia's schema, and the global one checks `vercel.json` is in step
   with `src/redirects.mjs`)
3. `scripts/check-nav.mjs` — every menu link resolves to a built page
4. every redirect in `_redirects` points at a page that exists

It does not deploy; hosting builds the site itself. Run the same steps locally
before opening a pull request — see [CONTRIBUTING.md](../../CONTRIBUTING.md).
