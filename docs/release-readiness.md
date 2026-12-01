# Release notes

## Implemented

- Broad personal positioning, existing social identities, real Medium links, and preserved navigation anchors.
- The selected Split homepage layout and approved “Software engineer and tinkerer.” copy. Reading chapters drive a sticky visual stage, with inline figures on mobile/short windows and without JavaScript.
- The planned series is called Harness Decoded; the experience section includes the founding-engineer role from January to April 2026.
- Background includes a direct résumé download at `/files/siddhant-tiwary-resume.pdf`, copied unchanged from the supplied PDF. The education section and its search metadata were removed; Contact now uses the same navigation styling as the other links.
- Public canonical origin, unique page titles/descriptions, Open Graph and X cards, 1200 × 630 share image, and language metadata.
- Person + WebSite + ProfilePage structured data, plus WebPage + VideoGame metadata for bing bong and a source-linked TechArticle for The Feed project explanation. Published-work references point to the actual Medium URLs and dates; the planned series is not marked as published.
- `src/pages/404.astro` generates the not-found page, excluded from the sitemap and marked `noindex`. Its navigation goes home; its skip link stays on the current page.
- Typed `sitemap.xml` and `robots.txt` routes preserve discovery URLs; the existing IndexNow verification file remains in `public/`. Development and optimized local HTML are `noindex`; the production homepage is indexable.
- Self-hosted Satoshi body text with Georgia headings, Astro-generated hashed assets, native HTML disclosures, and a small TypeScript scroll controller; no server runtime service. Fontshare assets are fetched and checksum-verified during builds, and excluded from Git.
- Public bing bong route at `/bing-bong/`, including angle/equation modes, arrow-key controls, a fixed board, moving targets on Medium/Hard, 20 seconds per shot to aim on Hard, retries, and challenge links. Original prototype-only design options are excluded.
- Descriptive game search title, a dedicated 1200 × 630 share card, and a parent-owned HTML explanation of reflection, line-equation placement, and target timing. The card is rendered from a solved Easy puzzle in the pinned physics engine, rather than a fabricated gameplay result. Its SVG source and generator are kept with the site.
- `/projects/the-feed/` explains the implemented tick/turn flow, per-turn savepoints, invalid reply targets, and admission/transaction limits. It links to a fixed public source revision and the live app. The app itself remains unlisted; this page does not duplicate generated posts or the existing Medium articles. The homepage, sitemap, and Markdown-linked `llms.txt` include the project page.
- Independent `sid370/bing-bong` source repository, pinned by the `external/bing-bong` Git submodule. The website imports its shared game component while retaining the route, canonical metadata, analytics, and Pages deployment.
- Production-only Ahrefs; existing account key retained. Development and optimized local builds contain neither Ahrefs nor a Cloudflare beacon.

## Local migration

The implementation uses Astro 7.4.13, TypeScript 6.0.3, and Bun 1.3.14. `.node-version` pins Node 24.14.1; the minimum is 22.23.4. Ruby and Jekyll are no longer part of the development or build workflow. Homepage content, class names, anchor IDs, native disclosures, and design were preserved while Liquid templates became Astro components and typed data.

The original Jekyll source is backed up outside the website repository.

Clone with `git clone --recurse-submodules`, or run `git submodule update --init external/bing-bong` in an existing clone. Use `bun install --frozen-lockfile`, then `bun run dev` for localhost port 4000. The website and `/bing-bong/` use that same Astro process; no game server or proxy is needed. `bun run check`, `bun run test:game`, `bun run build`, and `bun run check:site` validate the pinned source and production output in `dist/`. For an optimized browser preview without analytics, run `bun run build:local`, stop any server already using port 4000, then run `bun run preview:local`. This serves `dist-local/`, built with the `local-preview` mode; it is not a production publication artifact.

The deployment workflow checks pull requests targeting `main` as well as pushes and manual runs. It checks out the pinned public game submodule, then builds and validates `dist/` before uploading it as a GitHub Pages artifact. Only `main` can run deployment. GitHub Pages now uses the Actions workflow instead of its former branch/Jekyll build. The domain/CNAME, DNS, and existing deployment environment protections are preserved. The release checker rejects localhost links and validates the public game route, controls, metadata, and sitemap entry. The original sandbox stays outside these published repositories.

The game source, styles, controller, and tests live only in [sid370/bing-bong](https://github.com/sid370/bing-bong). Its own Astro preview runs with `bun install --frozen-lockfile` and `bun run dev` in the game checkout, using the same component imported by the website. The website does not copy a separately built game artifact. Its existing Astro build bundles that component's assets, preserving versioned filenames and the current public URL.

Game releases require two commits: push the tested game change first, then update and commit the website's submodule pointer. Run the full website checks against that exact pointer before deployment. A game push alone does not publish a new version, and the parent must never reference an unpushed commit. After pulling website changes, initialize/update the submodule to the recorded revision. No new deployment credential, hosting service, or DNS change is part of this split.

## Analytics choices

Ahrefs already supplies pageviews, UTM attribution, and outbound-link measurement. The site does not send a second custom event for Medium, social, or project links. The former interest-selector and writing-filter events were removed with those controls; there are no custom homepage events to configure. An unavailable or blocked tracker does not interrupt navigation. Outbound article clicks indicate interest, not confirmed reads on Medium.

Cloudflare Web Analytics provides browser performance and traffic measurements separately from Ahrefs' publishing attribution. The live homepage currently receives a beacon through Cloudflare's automatic injection. `src/data/site.ts` provides `site.analytics.cloudflare`:

- `mode: 'disabled'`: this source adds no Cloudflare beacon (the current default).
- `mode: 'automatic'`: this source adds no beacon; use this only after enabling injection in the Cloudflare dashboard.
- `mode: 'manual'`: adds one module beacon in production only when `token` is nonempty. Enter the **public Web Analytics site token**, not a Cloudflare API token. First select manual snippet installation in Cloudflare; automatic injection must be off.

These modes do not change Cloudflare account settings. In particular, `disabled` prevents insertion by this source, but cannot disable injection at Cloudflare's edge. Do not combine manual and automatic insertion.

View stats in [Ahrefs Dashboard](https://app.ahrefs.com/dashboard), opening Web Analytics for `siddhanttiwary.xyz`, and in [Cloudflare Web Analytics](https://dash.cloudflare.com/?to=/:account/web-analytics), selecting the same hostname. Authenticated dashboard totals have not been inspected. The 30 November 2026 browser check confirmed that the Ahrefs script loaded and an automatic pageview request returned HTTP 200; the Cloudflare beacon loaded and its `/cdn-cgi/rum` request returned HTTP 204. The Ahrefs check used its automation test opt-in for one pageview, which may add one test visit. No custom events or clicks were sent in that check.

The résumé downloads as a same-origin PDF. A dedicated résumé-download metric is not configured: generic link collection should not be described as verified download reporting. Any future click event would measure the click, not proof that the file finished downloading.

Use stable campaign links when sharing, for example `?utm_source=linkedin&utm_medium=social&utm_campaign=harness_refund_01`. X uses `utm_source=x`. Use `utm_content` only to distinguish real post variants. Keep internal links clean. This convention is ready for future distribution, not a claim about current traffic.

Detailed game events remain in browser memory, capped at 500 records and cleared on reload. They have no network transport, cookies, persistent IDs, or storage writes. The `?debug=1` panel describes this as game-session data; production pageview analytics are separate. Game visits can appear in existing site analytics, but audience-wide win, retry, or retention reporting is not implemented.

## Confirmed hosting and next account steps

Public checks on 30 November 2026 showed Cloudflare-proxied DNS and a GitHub Pages origin. The homepage was dynamically served through Cloudflare with `Cache-Control: max-age=600`; static assets were cacheable. A later browser check confirmed both Ahrefs and an automatically injected Cloudflare beacon. The source configuration alone does not describe everything injected into the live response.

The live domain stays on GitHub Pages, with the Astro artifact workflow replacing the former Jekyll build. A Cloudflare Pages `_headers` file would not configure the current GitHub Pages origin, so none was added. No R2 bucket or Worker is needed to serve this static portfolio. R2 may later hold larger GIFs/videos, once those assets exist and need a delivery path.

Before a release:

1. Review the changes and run the production checks. The Pages workflow repeats these checks before publishing only `dist/`.
2. Verify the public canonical URL, HTTPS redirects, robots/sitemap, and metadata. Request indexing in Search Console/Bing only after publication; optional verification meta fields are ready in `src/data/site.ts`.
3. Preserve the existing automatically injected Cloudflare beacon and Ahrefs. If changing analytics configuration, verify there is only one beacon per provider and inspect the corresponding dashboard.
4. Check real crawler access using Search Console URL Inspection and Cloudflare security events. One command-line client returned 403 while another got 200; this alone does not establish a crawler-wide block. Adjust a specific rule only if a verified crawler is being blocked.
5. Review browser/edge cache settings on the actual host. Astro-generated CSS uses hashed filenames under `/_astro/`; those files can use long-lived immutable caching when the deployment keeps old references valid. Files copied from `public/`, including the share image and favicon, retain their filenames and need ordinary revalidation or explicit versioning. Do not apply one immutable policy to every asset. Allow HTML to revalidate rather than adding a blanket cache-everything rule.
6. If adding response headers, configure them at the actual Cloudflare/origin layer and test there. `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` are reasonable candidates. Test any CSP with both configured analytics providers before enforcing it. No header rules have been applied here.

## Search and agent discoverability

The useful foundation is readable HTML, clear authorship, accurate published-work links, a coherent canonical identity, accessible navigation, and original useful work. `public/llms.txt` uses Markdown links as a convenience index; it does not guarantee agent recommendations. Search engines may rewrite snippets, and inclusion is not guaranteed by structured data. The release checker validates four HTML pages (homepage, game, Feed project, and noindex 404), the three sitemap URLs, and the game-specific social image/schema.

Sources checked for this pass:

- [Google: AI features and your website](https://developers.google.com/search/docs/appearance/ai-features)
- [Google: ProfilePage structured data](https://developers.google.com/search/docs/appearance/structured-data/profile-page)
- [Cloudflare: Web Analytics setup](https://developers.cloudflare.com/web-analytics/get-started/)
- [Cloudflare: Web Analytics FAQ](https://developers.cloudflare.com/web-analytics/faq/)
- [Cloudflare: default cache behavior](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/)
- [Ahrefs: tracked events](https://help.ahrefs.com/en/articles/11381932-tracked-events-in-ahrefs-web-analytics)
