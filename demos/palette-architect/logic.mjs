/* Palette architect — colour maths and WCAG contrast without the DOM.

   Everything is computed in sRGB with the WCAG 2.x relative-luminance formula
   (the one the specification actually defines), not with a perceptual model
   that would produce numbers no audit agrees with. */

export const SCHEMES = [
  { id: "analogous", label: "Analogous", note: "Neighbouring hues — calm, low contrast between swatches." },
  { id: "monochrome", label: "Monochrome", note: "One hue, five lightness steps — safest for interfaces." },
  { id: "complementary", label: "Complementary", note: "Opposite hues — one accent against a strong counterpoint." },
  { id: "split", label: "Split complementary", note: "Opposite hue split in two — contrast without the clash." },
  { id: "triadic", label: "Triadic", note: "Three hues at 120° — lively, best with one dominant." },
  { id: "tetradic", label: "Tetradic", note: "Two complementary pairs — needs a clear hierarchy to work." },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/* --------------------------------------------------------------------------
   Parsing
   -------------------------------------------------------------------------- */

const NAMED = {
  black: { r: 0, g: 0, b: 0 },
  white: { r: 255, g: 255, b: 255 },
};

/* Accepts `#abc`, `abc`, `#aabbcc`, `rgb(1 2 3)`, `rgb(1,2,3)` and the two
   named colours above. Returns null rather than throwing so a text field can
   ask on every keystroke. */
export function parseColor(input) {
  const text = String(input ?? "").trim().toLowerCase();
  if (!text) return null;
  if (NAMED[text]) return { ...NAMED[text] };

  const hex = text.startsWith("#") ? text.slice(1) : text;
  if (/^[0-9a-f]{3}$/.test(hex)) {
    return {
      r: parseInt(hex[0] + hex[0], 16),
      g: parseInt(hex[1] + hex[1], 16),
      b: parseInt(hex[2] + hex[2], 16),
    };
  }
  if (/^[0-9a-f]{6}$/.test(hex)) {
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }

  const rgb = /^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)/.exec(text);
  if (rgb) {
    const channel = part => {
      const numeric = parseFloat(part);
      if (Number.isNaN(numeric)) return null;
      const value = part.endsWith("%") ? (numeric / 100) * 255 : numeric;
      return Math.round(clamp(value, 0, 255));
    };
    const r = channel(rgb[1]);
    const g = channel(rgb[2]);
    const b = channel(rgb[3]);
    if (r === null || g === null || b === null) return null;
    return { r, g, b };
  }

  return null;
}

export function toHex({ r, g, b }) {
  return `#${[r, g, b].map(value => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0")).join("")}`;
}

/* --------------------------------------------------------------------------
   HSL, for harmony that keeps a hue family together
   -------------------------------------------------------------------------- */

export function rgbToHsl({ r, g, b }) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const lightness = (max + min) / 2;

  let hue = 0;
  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
  }
  hue *= 60;
  if (hue < 0) hue += 360;

  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  // Unrounded on purpose. Rounding the hue to whole degrees before converting
  // back shifts the colour by a visible step (#a78bfa came back as #a689fa),
  // so display formatting rounds and the maths keeps the precision.
  return {
    h: hue,
    s: saturation * 100,
    l: lightness * 100,
  };
}

/* Whole numbers for the readout; the maths above keeps the fractions. */
export function formatHsl(hsl) {
  const round = value => Math.round(value * 10) / 10;
  return { h: Math.round(hsl.h) % 360, s: round(hsl.s), l: round(hsl.l) };
}

/* "262.3° 83.2% 76.3%" — rounded once, for the readout only. */
export function hslText(hsl) {
  const shown = formatHsl(hsl);
  return `${shown.h}° ${shown.s}% ${shown.l}%`;
}

export function hslToRgb({ h, s, l }) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const saturation = clamp(Number(s), 0, 100) / 100;
  const lightness = clamp(Number(l), 0, 100) / 100;

  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const second = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = lightness - chroma / 2;

  let rgba;
  if (hue < 60) rgba = [chroma, second, 0];
  else if (hue < 120) rgba = [second, chroma, 0];
  else if (hue < 180) rgba = [0, chroma, second];
  else if (hue < 240) rgba = [0, second, chroma];
  else if (hue < 300) rgba = [second, 0, chroma];
  else rgba = [chroma, 0, second];

  return {
    r: Math.round((rgba[0] + match) * 255),
    g: Math.round((rgba[1] + match) * 255),
    b: Math.round((rgba[2] + match) * 255),
  };
}

/* --------------------------------------------------------------------------
   Contrast
   -------------------------------------------------------------------------- */

function channel(value) {
  const srgb = clamp(value, 0, 255) / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb) {
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/* WCAG 2.x contrast ratio, 1:1 to 21:1, rounded to two decimals. */
export function contrastRatio(first, second) {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  const ratio = (lighter + 0.05) / (darker + 0.05);
  return Math.round(ratio * 100) / 100;
}

/* 4.5:1 for normal text (AA), 7:1 for AAA; 3:1 is AA for large or bold text
   only, and the label says so instead of claiming a pass. */
export function contrastLevel(ratio) {
  if (ratio >= 7) return { label: "AAA", tone: "pass" };
  if (ratio >= 4.5) return { label: "AA", tone: "pass" };
  if (ratio >= 3) return { label: "AA large", tone: "warn" };
  return { label: "Fail", tone: "fail" };
}

export function readableTextOn(background) {
  return contrastRatio(background, { r: 255, g: 255, b: 255 }) >= contrastRatio(background, { r: 0, g: 0, b: 0 })
    ? "#ffffff"
    : "#000000";
}

/* --------------------------------------------------------------------------
   Palettes
   -------------------------------------------------------------------------- */

/* Each scheme is five (hue offset, saturation multiplier, lightness delta)
   steps. Working in HSL means every swatch keeps the base hue family instead
   of drifting grey, and the deltas are small enough that the lightest swatch
   still carries text. */
const SHAPES = {
  analogous: [
    { h: -30, s: 0.9, l: 6 },
    { h: -15, s: 0.95, l: 2 },
    { h: 0, s: 1, l: 0 },
    { h: 15, s: 0.95, l: -4 },
    { h: 30, s: 0.9, l: -10 },
  ],
  monochrome: [
    { h: 0, s: 0.75, l: 24 },
    { h: 0, s: 0.9, l: 12 },
    { h: 0, s: 1, l: 0 },
    { h: 0, s: 1, l: -10 },
    { h: 0, s: 0.95, l: -20 },
  ],
  complementary: [
    { h: 0, s: 0.75, l: 20 },
    { h: 0, s: 1, l: 0 },
    { h: 180, s: 1, l: 0 },
    { h: 180, s: 1, l: -12 },
    { h: 180, s: 0.8, l: -24 },
  ],
  split: [
    { h: 0, s: 0.9, l: 8 },
    { h: 150, s: 0.85, l: -6 },
    { h: 150, s: 1, l: -18 },
    { h: 210, s: 0.85, l: -6 },
    { h: 210, s: 1, l: -18 },
  ],
  triadic: [
    { h: 0, s: 1, l: 0 },
    { h: 120, s: 0.9, l: -8 },
    { h: 240, s: 0.9, l: -8 },
    { h: 120, s: 0.7, l: -20 },
    { h: 240, s: 0.7, l: -20 },
  ],
  tetradic: [
    { h: 0, s: 1, l: 0 },
    { h: 90, s: 0.85, l: -10 },
    { h: 180, s: 0.85, l: -10 },
    { h: 270, s: 0.85, l: -10 },
    { h: 0, s: 0.6, l: -24 },
  ],
};

export function buildPalette(base, schemeId) {
  const rgb = typeof base === "string" ? parseColor(base) : base;
  if (!rgb) return { ok: false, error: "That is not a colour I can read." };

  const scheme = SHAPES[schemeId] || SHAPES.analogous;
  const hsl = rgbToHsl(rgb);

  const colors = scheme.map(step => {
    const next = hslToRgb({
      h: hsl.h + step.h,
      s: clamp(hsl.s * step.s, 0, 100),
      l: clamp(hsl.l + step.l, 0, 100),
    });
    return {
      hex: toHex(next),
      rgb: next,
      hsl: rgbToHsl(next),
      onWhite: contrastRatio(next, { r: 255, g: 255, b: 255 }),
      onBlack: contrastRatio(next, { r: 0, g: 0, b: 0 }),
    };
  });

  return { ok: true, base: toHex(rgb), baseHsl: hsl, colors };
}

/* Nine steps from near-white to near-black along the base hue. Used for
   surfaces and borders, where a single accent is not enough. */
export function shadeRamp(base) {
  const rgb = typeof base === "string" ? parseColor(base) : base;
  if (!rgb) return { ok: false, error: "That is not a colour I can read." };

  const hsl = rgbToHsl(rgb);
  const steps = [96, 90, 82, 70, 56, 42, 30, 20, 12];
  return {
    ok: true,
    steps: steps.map(lightness => {
      const next = hslToRgb({ h: hsl.h, s: hsl.s, l: lightness });
      return { hex: toHex(next), lightness };
    }),
  };
}

export function toCssVariables(colors, prefix = "palette") {
  const lines = colors.map((color, index) => `  --${prefix}-${index + 1}: ${color.hex};`);

  // The two text-safe colours are the ones that pass AA on white and on black;
  // exporting them saves guessing which end of the ramp to use for a label.
  const onWhite = colors.findIndex(color => color.onWhite >= 4.5);
  const onBlack = colors.findIndex(color => color.onBlack >= 4.5);
  if (onWhite >= 0) lines.push(`  --${prefix}-ink-light: ${colors[onWhite].hex};`);
  if (onBlack >= 0) lines.push(`  --${prefix}-ink-dark: ${colors[onBlack].hex};`);

  return `:root {\n${lines.join("\n")}\n}`;
}

/* A readable summary line for the page's live region, so the palette can be
   understood without seeing the swatches. */
export function describePalette(result, schemeLabel) {
  return `${schemeLabel} palette from ${result.base}: ${result.colors.map(color => color.hex).join(", ")}. ` +
    `${result.colors.filter(color => color.onWhite >= 4.5).length} of 5 swatches carry AA text on white.`;
}
