# bing bong

A browser-only paddle puzzle, served by `src/pages/bing-bong.astro` at `/bing-bong/`. Astro bundles the controller and both CSS layers into versioned assets. The original sandbox is separate and unchanged.

- **Angle:** drag to rotate, or use A/D. W/S moves the paddle vertically. Shift makes smaller adjustments. Space or Enter takes a shot.
- **Equation:** choose `y = mx + c` or `x = k`, edit the finite paddle's centre, then apply. Signed decimals and fractions are accepted; expressions are never evaluated as code.
- **Difficulty:** three board sizes. Speed changes travel time, not the bounce path. Three misses can be retried with the current setup.
- **Sharing:** challenge links preserve the current origin and `/bing-bong/` path, with `c` (seed), `d` (difficulty), and optional `mode=equation`. They share the puzzle, not the player's paddle settings. `via=share` marks a copied challenge.

Run the physics and equation regression tests from the repository root:

```sh
node --test tests/bing-bong/*.test.mjs
```

Game events use a bounded in-memory buffer. They are not sent to a server or written to browser storage, and the random session identifier is regenerated on each page load. `?debug=1` reveals the local session panel and a user-triggered JSON download. Full URLs, typed input, pointer coordinates, and key values are not recorded. The site's existing production page analytics are separate from these game events; local builds exclude those analytics.

The game needs JavaScript. It has no backend, accounts, inference provider, external assets, or gameplay network requests. Native controls, keyboard play, pause-on-blur, and reduced-motion support are retained from the sandbox.
