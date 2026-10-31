# RGB vs HEX vs OKLCH: Which Colour Format to Use

The direct answer: **HEX and RGB are legacy formats** that do not match human perception; **OKLCH** is a modern, perceptually uniform colour space built into CSS. Use OKLCH for palettes and adjustments, HEX or RGB for quick copies, and our [colour converter](tools/hex-rgb.html) to move between them.

## The short answer

HEX and RGB describe colours as amounts of red, green, and blue light. OKLCH describes colours as lightness, chroma, and hue — matching how humans actually see colour. The difference matters when you lighten, darken, or balance a palette.

## HEX and RGB — legacy formats

HEX (#f77f00) and RGB (rgb(247, 127, 0)) are convenient for copying and pasting, and every design tool supports them. But they are not perceptually uniform: increasing the red channel by 20 does not make a colour look 20% redder to a human eye. The effect depends on where you start.

This makes palette building hard. If you lighten a blue and a red by the same RGB amount, one may look dramatically brighter while the other barely changes.

## OKLCH — modern, perceptual

OKLCH has three channels:

- **O — Lightness** — 0 to 1 (0 = black, 1 = white). Matches perceived brightness.
- **K — Chroma** — Colour intensity. Higher = more vivid.
- **H — Hue** — 0 to 360 degrees around the colour wheel.

Because OKLCH is perceptually uniform, changing lightness by 0.1 looks like the same step regardless of the starting colour. This makes it ideal for building palettes, tints, shades, and accessible contrast pairs.

OKLCH is supported in all modern browsers and is valid CSS:

```css
.button {
  background: oklch(65% 0.2 45);
}
```

## How to choose

| Situation | Use | Why |
|---|---|---|
| Quick copy from a design tool | HEX or RGB | Universal support, easy to paste |
| Building a colour palette | OKLCH | Perceptually uniform steps |
| Creating tints and shades | OKLCH | Lightness adjusts predictably |
| Checking WCAG contrast | HEX/RGB/OKLCH | All convert to the same underlying colour |

## From experience

We rebuilt a product palette using HEX. The "primary" blue and "secondary" green looked balanced in the design file, but in code the green always looked washed out next to the blue. Rebuilding the same colours in OKLCH revealed the green had lower perceived lightness. We matched lightness in OKLCH, converted back to HEX for shipping, and the palette finally felt balanced.

## Reference links

- [MDN — OKLCH CSS colour](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch)
- [W3C — CSS Color Module Level 4](https://www.w3.org/TR/css-color-4/)
- [OKLCH — A perceptual colour space for CSS](https://bottosson.github.io/posts/oklch/)

Convert colours yourself: [Open the HEX/RGB converter](tools/hex-rgb.html) · [Contrast checker](tools/contrast.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
