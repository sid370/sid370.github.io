# bing bong

A browser-only paddle puzzle, served by `src/pages/bing-bong.astro` at `/bing-bong/`. Astro bundles the controller and both CSS layers into versioned assets. The original sandbox is separate and unchanged.

- **Angle:** drag to rotate, or use A/D or Left/Right. W/S or Up/Down moves the paddle vertically. Shift makes smaller adjustments. Arrow keys retain their native behavior in inputs and selects. Space or Enter takes a shot.
- **Equation:** choose `y = mx + c` or `x = k`, edit the finite paddle's centre, then apply. Signed decimals and fractions are accepted; expressions are never evaluated as code.
- **Difficulty:** all levels use the same 800×480 board and the same paddle and target sizes. Easy has a stationary target. Medium has a moving target. Hard has a moving target and 20 seconds to aim each shot. The aiming clock stops during flight; a miss starts a fresh 20-second allowance. An expired allowance uses one shot, with three used shots ending the round. Retry preserves the current paddle and last trail, resets target motion to its starting point, and provides three fresh shots.
- **Target motion and speed:** the target follows a deterministic path on Medium and Hard, before and during a shot. Speed changes the ball’s travel time, so arrival time matters against a moving target. New puzzles, resets, mode changes, and difficulty changes restart target motion. Shared links reproduce the starting puzzle; the time a player waits before shooting affects where the target will be.
- **Pause:** the visible Pause/Resume control stops target motion, flight, and the aiming clock. Leaving the tab or window pauses the game until Resume is selected. Editing and shooting are locked while paused; equation edits are retained. Hard shows a non-live countdown, with one spoken/text warning at five seconds and a single outcome announcement when time expires.
- **Sharing:** challenge links preserve the current origin and `/bing-bong/` path, with `c` (seed), `d` (difficulty), and optional `mode=equation`. They share the puzzle, not the player's paddle settings. `via=share` marks a copied challenge.

Run the physics and equation regression tests from the repository root:

```sh
node --test tests/bing-bong/*.test.mjs
```

Game events use a bounded in-memory buffer. They are not sent to a server or written to browser storage, and the random session identifier is regenerated on each page load. `?debug=1` reveals the local session panel and a user-triggered JSON download. Full URLs, typed input, pointer coordinates, and key values are not recorded. The site's existing production page analytics are separate from these game events; local builds exclude those analytics.

The game needs JavaScript. It has no backend, accounts, inference provider, external assets, or gameplay network requests. Native controls, keyboard play, pause-on-blur, and reduced-motion support are retained from the sandbox. The moving target is part of the Medium/Hard game rules; decorative transitions and live flight trails respect reduced motion.
