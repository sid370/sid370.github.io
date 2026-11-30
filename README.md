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
bun run test:game
bun run build
bun run check:site
```

`check` validates Astro and TypeScript. `test:game` runs the physics and equation tests. `build` generates static production files in `dist/`. `check:site` checks canonical URLs, metadata, JSON-LD, preserved anchors, local resources, analytics defaults, sitemap, social-card size, and public-file hygiene. These commands do not publish anything.

## Editing

- `src/pages/index.astro`: homepage composition.
- `src/components/home/`: hero, writing, projects, background, contact, and the split scrolling layout.
- `src/data/blogs.ts`: typed data for the two real Medium articles.
- `src/data/site.ts`: identity, social links, canonical origin, analytics, and verification settings.
- `src/layouts/BaseLayout.astro`: shared navigation, metadata, indexing, and footer.
- `src/lib/environment.ts`: the production/local-preview boundary for indexing and analytics.
- `src/components/StructuredData.astro` / `Analytics.astro`: identity and published-work metadata, plus production-only analytics.
- `src/scripts/scroll-story.ts`: native-scroll chapter tracking and the progressively enhanced visual stage.
- `src/pages/bing-bong.astro`: public game route with its own full-screen layout.
- `src/styles/main.css`: responsive design. Astro produces hashed CSS filenames; there is no manual asset revision to update.
- `src/pages/robots.txt.ts` / `sitemap.xml.ts`: typed static discovery routes.
- `src/pages/404.astro`: the not-found page.
- `public/assets/og-image.png`: 1200 × 630 share card; its renderer is `scripts/generate_share_card.py` (Pillow and macOS Georgia/Arial fonts).
- `public/`: favicon, share card, optional `llms.txt` identity/work index, custom-domain CNAME, `.nojekyll`, and existing verification file.

The page uses system fonts and code-drawn illustrations. The selected Split layout pairs reading chapters with a sticky visual stage on suitable screens. Mobile, short windows, and browsers without JavaScript retain inline figures; reduced motion removes transitions. Contact links and expandable sections use native HTML. Harness Decoded remains in planning.

**bing bong** is published at `/bing-bong/` and linked from the homepage. Its Tabletop layout supports angle and equation modes, three difficulties, retries, and shareable challenge links. Gameplay runs entirely in the browser. Existing site analytics load in production; detailed game events stay in a bounded in-memory debug buffer and are not sent to an analytics service. The original development sandbox remains outside this checkout; only the selected game is included, without its discarded design previews.

## Migration and publication

The homepage's copy, classes, section IDs, native disclosures, and visual design were carried over from Jekyll. Liquid data became typed TypeScript data and Astro components. Original Jekyll source is backed up outside the checkout.

The existing domain and GitHub Pages hosting are preserved. `.github/workflows/deploy-pages.yml` runs on pushes to `main` and manual dispatches. It installs the pinned Node/Bun versions and locked dependencies, runs the type checks, game tests, production build, and output checks, and uploads only `dist/` through the GitHub Pages artifact workflow. Pages uses GitHub Actions as its build source; the former branch/Jekyll build is no longer used. The existing `github-pages` environment restricts deployment to `main`.

The release checker rejects localhost links and source/private build material, and verifies the public game route, controls, homepage link, metadata, and sitemap entry. `dist-local/` and the original sandbox are not deployed. DNS and Cloudflare settings are managed separately and were not changed for this migration.

See [the release notes](docs/release-readiness.md) for analytics and delivery preparation. Existing Ahrefs settings are retained. Cloudflare Web Analytics is prepared but disabled in source; manual insertion needs its public site token, and automatic insertion is a separate dashboard choice.
