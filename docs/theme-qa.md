# Automatic colour scheme — release checks

The homepage, 404 page, Orbit SVG, and bing bong use the browser’s preferred colour scheme. Production has no JavaScript theme switch, saved preference, or query override. Browsers without `light-dark()` support keep a complete light palette.

## Charcoal revision

The dark base now uses neutral near-black `#0a0a0a`, cards `#151515`, and secondary surfaces `#202020`. Text and structural borders are neutral grey; blue remains an accent. The light palette is unchanged. The homepage and game palette reviews were repeated after this change, including desktop/mobile equation controls and invalid/disabled states. Rendered homepage text had no contrast failures; the lowest dark text pair was 6.81:1.

## Visual and interaction coverage

- Desktop and 390px mobile layouts: no horizontal overflow in either palette.
- Homepage: navigation, all six chapters, sticky and inline diagrams, disclosures, experience, contact, footer, and 404.
- Game: Angle and Equation modes, stationary/moving targets, Hard countdown at five seconds, pause/resume, winning shot, exhausted shots/“Try again”, previous trail, and disabled controls.
- Equation inputs: invalid text/error message, numeric inputs, native equation selector, vertical-line application, and keyboard focus.
- Debug event panel: text, buttons, and JSON surface use the same palette; no telemetry behavior changed.
- Browser console: no game errors during the interaction pass.

## Contrast

Calculated sRGB ratios from the source palette, including translucent trails: normal text meets 4.5:1; essential control and game graphics meet 3:1. Decorative grid dots, shadows, and section separators are intentionally quieter.

A second check used rendered foreground/background colours in the browser. Homepage dark: 161 desktop and 168 mobile text nodes, no threshold failures. The 404 page passed. Game checks covered initial, equation-error, win, pause/countdown, and retry states in dark, plus light-mode retry and mobile equation controls. Input/select colours and the inset board focus ring were inspected separately. This is a targeted colour/interaction audit, not a full accessibility certification.

## Repeating the checks

Use `?theme-preview=light` or `?theme-preview=dark` on the local development server to inspect palettes without changing system settings. The game normalizes its URL after loading, but keeps the chosen preview scheme until navigation/reload. The preview script is absent from built output.

Run the standard Astro check, game tests, production build/output checker, and local-preview build/output checker. Inspect generated HTML for `color-scheme`, both conditional `theme-color` tags, and absence of `theme-preview` or a forced HTML scheme. The game’s physics and equation calculations are unchanged.
