# Siddhant Tiwary's personal website

A personal studio for an engineer and tinkerer: writing, experiments, and a little background. Built with Astro, TypeScript, and Bun, and hosted on GitHub Pages at https://siddhanttiwary.xyz/.

## Local development

Use Node 24.14.1 (pinned in `.node-version`) and Bun 1.3.14. The minimum supported Node version is 22.23.4. Astro 7.4.13 and TypeScript 6.0.3 are pinned in `package.json`; Python 3 runs the release checker. Ruby is no longer required.

Clone with `git clone --recurse-submodules` so the pinned game source is included. In an existing clone, initialize it before starting the site:

```sh
git submodule update --init external/bing-bong
bun install --frozen-lockfile
bun run dev
```

Open http://127.0.0.1:4000. Stop a foreground server with Ctrl-C. For a background server (including the current local preview), use `bun run dev:status` or `bun run dev:stop`. The development site has `noindex` and loads no analytics.

The same Astro process serves the game at http://127.0.0.1:4000/bing-bong/. It imports the checked-out game component directly; no second server or proxy is needed. After pulling a website update, run `git submodule update --init external/bing-bong` again to use its recorded game version.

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

`check` validates Astro and TypeScript. `test:game` runs the physics and equation tests from the pinned game repository. `build` generates static production files in `dist/`, including the game and its hashed assets. `check:site` checks canonical URLs, metadata, JSON-LD, preserved anchors, local resources, analytics defaults, sitemap, social-card size, and public-file hygiene. These commands do not publish anything.

## Editing

- `src/pages/index.astro`: homepage composition.
- `src/components/home/`: hero, writing, projects, background, contact, and the split scrolling layout.
- `src/data/blogs.ts`: typed data for the two real Medium articles.
- `src/data/site.ts`: identity, social links, canonical origin, analytics, and verification settings.
- `src/layouts/BaseLayout.astro`: shared navigation, metadata, indexing, and footer.
- `src/lib/environment.ts`: the production/local-preview boundary for indexing and analytics.
- `src/components/StructuredData.astro` / `Analytics.astro`: identity and published-work metadata, plus production-only analytics.
- `src/scripts/scroll-story.ts`: native-scroll chapter tracking and the progressively enhanced visual stage.
- `src/pages/bing-bong.astro`: public game route and site metadata; imports the standalone game component.
- `external/bing-bong/`: pinned Git submodule of the independent game repository; owns game markup, styles, controller, physics, and tests.
- `src/styles/main.css`: responsive design. Astro produces hashed CSS filenames; there is no manual asset revision to update.
- `src/pages/robots.txt.ts` / `sitemap.xml.ts`: typed static discovery routes.
- `src/pages/404.astro`: the not-found page.
- `public/assets/og-image.png`: 1200 × 630 share card; its renderer is `scripts/generate_share_card.py` (Pillow and macOS Georgia/Arial fonts).
- `public/`: favicon, share card, optional `llms.txt` identity/work index, custom-domain CNAME, `.nojekyll`, and existing verification file.

The homepage, 404 page, and game follow the browser’s light/dark preference by default. The sun/moon switch in each header lets visitors choose a theme; the choice is saved in local storage, applied before first paint, and synchronized across pages and tabs. With blocked storage, switching still works for the current page. Semantic colour tokens cover text, diagrams, controls, and game states; the header Orbit SVG adapts too, while the favicon follows the browser tab's appearance. Without JavaScript or `light-dark()` support, the switch stays hidden and the existing automatic/light fallback remains. For development-only visual QA, append `?theme-preview=light` or `?theme-preview=dark` to either local page. That temporary query override is excluded from builds and is never saved.

The page pairs Satoshi body text and controls with Georgia headings and code-drawn illustrations. The shared typography component also applies Satoshi to the hosted game. The selected Split layout pairs reading chapters with a sticky visual stage on suitable screens. Mobile, short windows, and browsers without JavaScript retain inline figures; reduced motion removes transitions. Contact links and expandable sections use native HTML. Harness Decoded remains in planning.

Satoshi is by Deni Anggara, distributed by [Fontshare](https://www.fontshare.com/fonts/satoshi) under the [Fontshare Free Font License](https://www.fontshare.com/licenses). That license permits self-hosted web embedding but not redistribution through a public repository. `bun run dev`, `build`, and `build:local` fetch the original variable WOFF2 files and license into the ignored `public/fonts/satoshi/` directory. The first run needs internet access; later runs reuse checksum-verified files. `bun run fonts` prepares them independently. Keep the font binaries out of Git and do not modify or subset them. If upstream files change, the build stops for review rather than silently accepting a different font or license. Production serves the fonts from this website; visitors make no font requests to a third-party CDN.

**bing bong** is published at `/bing-bong/` and linked from the homepage. Its Tabletop layout supports angle and equation modes, three difficulties, retries, and shareable challenge links. Gameplay runs entirely in the browser. Existing site analytics load in production; detailed game events stay in a bounded in-memory debug buffer and are not sent to an analytics service. The original development sandbox and its discarded previews remain outside the published source.

## Working on bing bong

The game has one source repository: [sid370/bing-bong](https://github.com/sid370/bing-bong). `external/bing-bong` pins an exact commit from it. Edit game behavior and UI there; the website keeps the `/bing-bong/` route, canonical metadata, analytics, and homepage links. There is no second game implementation to synchronize.

For standalone game development, clone that repository separately or enter the submodule, install its locked dependencies, and run its own development server:

```sh
cd external/bing-bong
bun install --frozen-lockfile
bun run dev
```

The game README describes its standalone preview and tests. Its standalone page and this website both use the same `src/components/Game.astro`; website development on port 4000 does not require the child's dependency installation.

To release a game change, commit and push it in the game repository first, then update this website's submodule pointer to that tested commit and run the production checks above. Commit the updated pointer in this repository and deploy through the existing Pages workflow. Updating the game repository alone does not change the public website. A website rollback also restores the recorded game version. Submodule checkouts can be detached; create or select a game development branch before making game commits.

## Migration and publication

The homepage's copy, classes, section IDs, native disclosures, and visual design were carried over from Jekyll. Liquid data became typed TypeScript data and Astro components. Original Jekyll source is backed up outside the checkout.

The existing domain and GitHub Pages hosting are preserved. `.github/workflows/deploy-pages.yml` checks pull requests targeting `main`, pushes to `main`, and manual dispatches. It checks out the website and pinned public game submodule, installs the pinned Node/Bun versions and locked website dependencies, runs the type checks, game tests, production build, and output checks, and uploads only `dist/` through the GitHub Pages artifact workflow. Deployment runs only from `main`. No separate game deployment or additional repository credential is required. Pages uses GitHub Actions as its build source; the former branch/Jekyll build is no longer used. The existing `github-pages` environment restricts deployment to `main`.

The release checker rejects localhost links and source/private build material, and verifies the public game route, controls, homepage link, metadata, and sitemap entry. `dist-local/` and the original sandbox are not deployed. DNS and Cloudflare settings are managed separately and were not changed for this migration.

See [the release notes](docs/release-readiness.md) for analytics and delivery preparation. Existing Ahrefs settings are retained. Cloudflare Web Analytics is prepared but disabled in source; manual insertion needs its public site token, and automatic insertion is a separate dashboard choice.
