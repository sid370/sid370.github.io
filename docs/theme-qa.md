# Colour scheme and manual toggle — release checks

The homepage, 404 page, Orbit SVG, and bing bong use the browser’s preferred colour scheme until a visitor chooses light or dark from the header switch. The saved preference is applied in the head before paint. Browser theme-color metadata follows the selected page theme; the adaptive favicon continues to follow the browser tab appearance. Browsers without `light-dark()` support keep a complete light palette and hide the switch.

## Manual toggle checks

- Initial system preference, explicit light/dark, reload persistence, homepage/game navigation, and cross-tab synchronization passed in the browser.
- Native switch name/state, Enter and Space activation, keyboard focus, theme-color metadata, and the Orbit logo were checked. Activating the game header switch does not fire a shot.
- Desktop and 320px mobile homepage/game headers fit without horizontal overflow; the 404 page shares the control and preference.
- A Node VM check of the actual inline script covered system changes before/after override, invalid values, blocked storage, cross-tab changes/clear, and unsupported CSS fallback.
- Independent review caught and corrected DEV-preview precedence on storage events. The query override is temporary and never written to storage.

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

Run the standard Astro check, game tests, and production build/output checker. Inspect generated HTML for `color-scheme`, both initial conditional `theme-color` tags, the prepaint preference script, and absence of the `theme-preview` query reader. Toggle both themes, reload, navigate to the game, and change the preference in a second tab. The game's physics and equation calculations are unchanged.
