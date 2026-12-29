# Nebulosa de Medianoche

## Color

| Role | Reference | Use |
| --- | --- | --- |
| Primary · 60% | `#0C1229` midnight blue | Dark background, primary hierarchy and inverse surfaces |
| Secondary · 30% | `#B2C7EC` ice blue | Supporting surfaces, gradients and text hierarchy; light theme inverts blue roles |
| Tertiary · 10% | `#DDA244` stellar amber | Selective accents, technology icons, highlights, stellar details |

The ratio is a perceptual composition guideline, not a literal pixel quota. Light-mode amber text uses `#50360E` (ochre); illuminated dark satin controls use `#E7BA70` (amber ink) to retain readable contrast. The availability green and focus indicators remain semantic exceptions. Define colors in `src/styles/tokens.css`, use semantic aliases, and preserve contrast across inverse footer surfaces and interactive states.

## Typography

- Manrope Variable (v4.505, SIL OFL 1.1) is the main and display family; IBM Plex Mono remains reserved for technical metadata. The single Latin/Latin Extended WOFF2 covers English and Spanish, loaded locally with `font-display: swap`.
- Preserve the existing responsive type scale; use weight 750 for the hero name, 700 for strong headings and 400 for body copy. Avoid uppercase decorative text and unnecessary typography families.
- Source: [Google Fonts Manrope](https://github.com/google/fonts/tree/main/ofl/manrope), upstream font blob `75274da58537d6123b14f2cd0c355ad4681fc2b3`. The distributed license is `public/fonts/Manrope-OFL.txt`.

## Interface

- Keep the portrait, constellations, orbital availability and Satin Plastic UI as intentional signature elements; no additional decoration. The availability legend uses the metadata scale (0.875rem), weight 500 and muted semantic text at full opacity; the green orbital marker retains the visual emphasis. The legend shares the portrait grid and its lower row anchors both orbital arcs so wrapping never separates the image from the carousel. Real text uses the same contrast halo as the desktop curve; forced colors use the system canvas.
- Navigation uses one tinted glass surface in both themes: 20% transparency in light mode, 15% in dark, 16px blur (12px on small screens), with 110% saturation. Glass is progressive enhancement for supported browsers with no contrast preference. Use opaque tint for increased contrast or reduced transparency, system colors in forced-colors mode and readable opaque surfaces if filters are unavailable. Keep the existing amber active marker and Satin Plastic controls.
- About displays a single professional profile paragraph beside the verified credentials; detailed academic history belongs in the CV, not a separate timeline. Preserve spacing rhythm, typography, responsive layout and reading order. Limit the introductory viewport minimum to 900px on tall desktops. Single-column project headings use the visible translation’s natural height, and contact location renders once in the current language. Use readable content and meaningful actions instead of redundant labels.
- The technology band has a localized accessible region name, not a redundant visible heading. Keep the mobile swipe hint below the band. Shared animation control pauses the role, orbital status, marquee and canvas; provide static motion treatment on mobile and with reduced-motion preferences.
- The mobile menu is a named modal including its existing close control. Background controls are inert while open; short viewport menus scroll internally. Preserve keyboard focus, native links, bilingual parity, contrast and 44px interactive targets. Validate with static checks, browser smoke tests, axe and visual comparisons in both themes.
