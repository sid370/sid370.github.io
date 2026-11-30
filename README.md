# Siddhant Tiwary's personal website

A personal studio for an engineer and tinkerer: writing, experiments, and a little background. Built with Astro, TypeScript, and Bun, and hosted on GitHub Pages at https://siddhanttiwary.xyz/.

## Local development

Use Node 24.14.1 (pinned in `.node-version`) and Bun 1.3.14. The minimum supported Node version is 22.23.4. Astro 7.4.13 and TypeScript 6.0.3 are pinned in `package.json`; Python 3 runs the release checker. Ruby is no longer required.

```sh
bun install --frozen-lockfile
bun run dev
```

Open http://127.0.0.1:4000. Stop a foreground server with Ctrl-C. For a background server (including the current local preview), use `bun run dev:status` or `bun run dev:stop`. The development site has `noindex` and loads no analytics.

To test an optimized local build, stop the development server first:

```sh
bun run build:local
bun run preview:local
```

This serves `dist-local/` at the same local address. The local build also has `noindex` and excludes analytics. Use it for browser testing; the production build contains the configured production analytics.

## Production build and checks

```sh
bun run check
bun run build
bun run check:site
```

`check` validates Astro and TypeScript. `build` generates static production files in `dist/`. `check:site` checks canonical URLs, metadata, JSON-LD, preserved anchors, local resources, analytics defaults, sitemap, social-card size, and public-file hygiene. These commands do not publish anything.

## Editing

- `src/pages/index.astro`: homepage composition.
- `src/components/home/`: hero and notebook, writing, projects, background, and contact sections.
- `src/data/blogs.ts`: typed data for the two real Medium articles.
- `src/data/site.ts`: identity, social links, canonical origin, analytics, and verification settings.
- `src/layouts/BaseLayout.astro`: shared navigation, metadata, indexing, and footer.
- `src/lib/environment.ts`: the production/local-preview boundary for indexing and analytics.
- `src/components/StructuredData.astro` / `Analytics.astro`: identity and published-work metadata, plus production-only analytics.
- `src/styles/main.css`: responsive design. Astro produces hashed CSS filenames; there is no manual asset revision to update.
- `src/pages/robots.txt.ts` / `sitemap.xml.ts`: typed static discovery routes.
- `src/pages/404.astro`: the not-found page.
- `public/assets/og-image.png`: 1200 × 630 share card; its renderer is `scripts/generate_share_card.py` (Pillow and macOS Georgia/Arial fonts).
- `public/`: favicon, share card, optional `llms.txt` identity/work index, custom-domain CNAME, `.nojekyll`, and existing verification file.

The page uses system fonts and code-drawn illustrations. Contact links and expandable sections use native HTML; no custom homepage JavaScript or UI framework is needed. Harness Decoded remains in planning, with Medium-first articles and a separate playground later. The throwaway bing bong prototype remains outside this repository. Its Experiments card links to the separate game server at `http://127.0.0.1:4173/` in development and local previews only; production builds omit the card and links.

## Migration and publication

The homepage's copy, classes, section IDs, native disclosures, and visual design were carried over from Jekyll. Liquid data became typed TypeScript data and Astro components. Original Jekyll source is backed up outside the checkout.

The existing domain and GitHub Pages hosting are preserved. `.github/workflows/deploy-pages.yml` runs on pushes to `main` and manual dispatches. It installs the pinned Node/Bun versions and locked dependencies, runs all three production checks, and uploads only `dist/` through the GitHub Pages artifact workflow. Pages uses GitHub Actions as its build source; the former branch/Jekyll build is no longer used. The existing `github-pages` environment restricts deployment to `main`.

The release checker rejects localhost links, the local game card, and source/private build material in the publication output. Neither the game sandbox nor `dist-local/` is deployed. DNS and Cloudflare settings are managed separately and were not changed for this migration.

See [the release notes](docs/release-readiness.md) for analytics and delivery preparation. Existing Ahrefs settings are retained. Cloudflare Web Analytics is prepared but disabled in source; manual insertion needs its public site token, and automatic insertion is a separate dashboard choice.
