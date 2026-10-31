# WCAG Contrast in Practice

The direct answer: WCAG 2.2 AA requires **4.5:1 contrast for normal text** and **3:1 for large text and UI components**. Contrast is always about a pair — a foreground colour on a background colour — never a single colour on its own. Here is what the ratios mean, which text sizes need which threshold, and how to test colour pairs properly.

## The short answer

Colour contrast measures how different a foreground colour is from its background, expressed as a ratio from 1:1 to 21:1. Higher ratios mean easier readability. WCAG 2.2 sets minimum ratios so people with low vision or colour vision deficiency can read your content.

## The two ratios that matter

| Level | Normal text | Large text | UI components & graphics |
|---|---|---|---|
| AA | 4.5:1 | 3:1 | 3:1 |
| AAA | 7:1 | 4.5:1 | — |

*"Large text" means at least 18 point (24px) regular, or 14 point (18.5px) bold.*

Everything smaller than large text is "normal text" and needs the higher 4.5:1 ratio for AA compliance.

## Contrast is about pairs, not colours

A colour is never readable or unreadable on its own. White text passes on a black background and fails on a light grey background. Navy text passes on white and fails on dark blue. You always test the combination of foreground plus background.

This is why our [contrast tool](tools/contrast.html) lets you pick both colours and shows the ratio for that exact pair.

## Text over images and gradients

If you place text over a photo or a gradient, the contrast varies across the image. The part of the text over the lightest (or darkest) part of the image is what matters. Either darken the image behind the text with an overlay, or move the text to a solid-colour panel.

## UI components and non-text elements

Buttons, input borders, focus rings, and icons that convey meaning need at least 3:1 contrast against their background (AA). This is separate from the text inside them — a button can have readable text but an invisible border.

Purely decorative elements (a divider line that means nothing, a background pattern) have no contrast requirement.

## Common mistakes

- **Grey text on white.** Light grey (#aaaaaa) on white is about 1.7:1 — unreadable for normal text.
- **Placeholder text.** Form placeholders are often low-contrast by default. They are exempt from contrast rules, but that does not make them readable.
- **Disabled buttons.** A disabled button still needs to be distinguishable from an enabled one.
- **Relying on colour alone.** Never use colour as the only way to convey information (red for error, green for success). Add an icon, text label, or pattern too.

## Dark mode is not automatically accessible

A dark theme can fail contrast just as easily as a light one. White on pure black is 21:1, but light grey on dark grey can easily fall below 4.5:1. Test both themes if your site offers a choice.

## From experience

We audited a dashboard where the primary buttons used our brand orange on a white card. It looked fine to the designers, but at 2.8:1 it failed AA for the button text. We deepened the orange until it cleared 4.5:1, and the buttons became visibly stronger — not just more accessible, but more authoritative.

## Reference links

- [W3C — Contrast (Minimum) 1.4.3](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html)
- [W3C — Non-text Contrast 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)

Test your colours: [Open the contrast checker](tools/contrast.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
