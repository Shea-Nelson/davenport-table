# The Davenport Table

Static files for GitHub Pages. This is not the source repository.

The shared board API is `https://davenport-table-api.shea-nelson.workers.dev`. `GET /api/health` returned 200 with `database` `durable-object-sqlite`, `attendees` `0`, and `notion` `mirror-not-configured`. `retreat-config.js` keeps that origin and sets `window.RETREAT_BOARD` to `ready`. The client reads that flag only when `/api/board` fails. `planned` says the Worker is not a live roster. `ready` says the shared board cannot be reached.

`.github/workflows/pages.yml` publishes the site on a push to `main` after GitHub Pages is set to GitHub Actions. The project path is `/davenport-table`. The Worker allow-list origin is `https://shea-nelson.github.io`.

No roster, edit code, or payment secret is in these files.

## Testing and publishing

- `npm ci`, then `npm run test:all` runs the Worker tests (`test:worker`) and the site build tests (`test:site`). The workflow runs both first and does not publish if either fails. Pull requests run the same checks without publishing.
- `node scripts/build-site.mjs` builds the published site into `_site/` (ignored by git). Only site files are published: `tests/`, `worker/`, `lib/`, `schema/`, `types/`, `deploy/`, `scripts/`, `package.json`, `package-lock.json`, `wrangler.toml` and this README stay out.
- `preview/` at `/davenport-table/preview/` is generated at build time: every site file is mirrored under `preview/`, then the files tracked in `preview/` (the pages rebased to the preview base path, or anything staged only for the preview) replace the mirrored copies. Do not add a copy of a root file to `preview/` unless it differs from the root file. `preview/media` is a link to `../media`.
- Keep site images under about 600 KB (resize, recompress); `tests/site-build.test.ts` checks it.
- The Worker is deployed separately with Wrangler, not by this workflow.
