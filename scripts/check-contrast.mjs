import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const currentDir = dirname(fileURLToPath(import.meta.url));
const tokensPath = resolve(currentDir, "../src/styles/tokens.css");
const css = readFileSync(tokensPath, "utf8");

function extractBlock(startMarker, endMarker) {
  const start = css.indexOf(startMarker);
  const end = endMarker ? css.indexOf(endMarker, start) : css.length;
  if (start < 0 || end < 0) throw new Error(`Theme block not found: ${startMarker}`);
  return css.slice(start, end);
}

function readHexToken(block, token, seen = new Set()) {
  if (seen.has(token)) throw new Error(`Circular color token: --${token}`);
  seen.add(token);
  const pattern = new RegExp(`--${token}:\\s*(#[0-9a-fA-F]{6}|var\\(--([a-z-]+)\\))`);
  const match = block.match(pattern) ?? themes.light.match(pattern);
  if (!match) throw new Error(`Color token not found: --${token}`);
  return match[2] ? readHexToken(block, match[2], seen) : match[1];
}

function luminance(hex) {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)
    .map((value) => Number.parseInt(value, 16) / 255)
    .map((value) =>
      value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4,
    );

  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(foreground, background) {
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  const lightest = Math.max(foregroundLuminance, backgroundLuminance);
  const darkest = Math.min(foregroundLuminance, backgroundLuminance);
  return (lightest + 0.05) / (darkest + 0.05);
}

const themes = {
  light: extractBlock(":root {", "\n.dark {"),
  dark: extractBlock(".dark {"),
};

const checks = [
  ["text / background", "text", "bg", 4.5],
  ["muted text / background", "muted", "bg", 4.5],
  ["primary text / background", "primary", "bg", 4.5],
  ["secondary text / background", "secondary", "bg", 4.5],
  ["light accent / background", "accent-cyan", "bg", 4.5],
  ["neutral accent / background", "accent-teal", "bg", 4.5],
  ["alternate light accent / background", "accent-indigo", "bg", 4.5],
  ["silver accent / background", "accent-silver", "bg", 4.5],
  ["steel accent / background", "accent-steel", "bg", 4.5],
  ["tertiary stellar amber / background", "accent-tertiary", "bg", 4.5],
  ["tertiary stellar amber / raised surface", "accent-tertiary", "surface-raised", 4.5],
  ["availability fill / outline", "status-available", "status-available-outline", 3],
  ["text / raised surface", "text", "surface-raised", 4.5],
  ["muted text / raised surface", "muted", "surface-raised", 4.5],
  ["button text / primary", "on-primary", "primary", 4.5],
  ["button text / strong primary", "on-primary", "primary-strong", 4.5],
  ["structural line / background", "line", "bg", 3],
  ["structural line / raised surface", "line", "surface-raised", 3],
  ["focus ring / background", "focus-ring", "bg", 3],
  ["focus ring / raised surface", "focus-ring", "surface-raised", 3],
];

let failed = false;

for (const [themeName, block] of Object.entries(themes)) {
  console.log(`\n${themeName.toUpperCase()} THEME`);
  // Light mode uses a contrasting dark outline; dark mode uses the green core.
  const indicatorEdge = themeName === "light" ? "status-available-outline" : "status-available";
  for (const [label, foregroundToken, backgroundToken, minimum] of [
    ...checks,
    ["availability visible edge / background", indicatorEdge, "bg", 3],
    ["availability visible edge / raised surface", indicatorEdge, "surface-raised", 3],
  ]) {
    const foreground = readHexToken(block, foregroundToken);
    const background = readHexToken(block, backgroundToken);
    const ratio = contrast(foreground, background);
    const passes = ratio >= minimum;
    failed ||= !passes;
    console.log(
      `${passes ? "PASS" : "FAIL"}  ${ratio.toFixed(2)}:1  ${label} (minimum ${minimum}:1)`,
    );
  }
}

// Match the opaque sRGB mixtures used by secondary CTA interaction states.
function mixHex(foreground, background, weight) {
  const channels = (hex) => hex.slice(1).match(/.{2}/g).map((value) => Number.parseInt(value, 16));
  const front = channels(foreground);
  const back = channels(background);
  return "#" + front.map((value, index) => Math.round(value * weight + back[index] * (1 - weight)).toString(16).padStart(2, "0")).join("");
}

for (const [themeName, block] of Object.entries(themes)) {
  console.log("\n" + themeName.toUpperCase() + " SECONDARY CTA STATES");
  const primary = readHexToken(block, "primary");
  const surface = readHexToken(block, "surface-raised");
  for (const [state, weight] of [["normal", 0], ["navigation", 0.06], ["hover/focus", 0.10], ["active", 0.15]]) {
    const background = mixHex(primary, surface, weight);
    for (const [label, token, minimum] of [["text", "text", 4.5], ["amber control ink", "accent-tertiary-control", 4.5], ["border", weight >= 0.10 ? "primary" : "line", 3]]) {
      const ratio = contrast(readHexToken(block, token), background);
      const passes = ratio >= minimum;
      failed ||= !passes;
      console.log(`${passes ? "PASS" : "FAIL"}  ${ratio.toFixed(2)}:1  ${state} / ${label} (minimum ${minimum}:1)`);
    }
  }
}

// Bound every possible translucent navigation background by compositing the tint
// over pure black and pure white. Blur/saturation cannot exceed these endpoints.
for (const [themeName, block] of Object.entries(themes)) {
  const tint = block.match(/--nav-glass-tint:\s*color-mix\(in srgb, var\(--([a-z-]+)\) (\d+)%, var\(--([a-z-]+)\)\)/);
  const opacity = block.match(/--nav-glass-opacity:\s*(\d+)%/);
  const soft = block.match(/--primary-soft:\s*color-mix\(in srgb, var\(--([a-z-]+)\) (\d+)%, transparent\)/);
  if (!tint || !opacity || !soft) throw new Error("Navigation glass tokens not found: " + themeName);
  const fill = mixHex(readHexToken(block, tint[1]), readHexToken(block, tint[3]), Number(tint[2]) / 100);
  const activeRowTint = readHexToken(block, soft[1]);
  const activeRowWeight = Number(soft[2]) / 100 * 0.65;
  console.log("\n" + themeName.toUpperCase() + " NAVIGATION GLASS");
  for (const backdrop of ["#000000", "#ffffff"]) {
    const background = mixHex(fill, backdrop, Number(opacity[1]) / 100);
    const activeRow = mixHex(activeRowTint, background, activeRowWeight);
    for (const [label, token, surface, minimum] of [
      ["link", "muted", background, 4.5],
      ["active link", "accent-tertiary", background, 4.5],
      ["hover/focus text", "text", background, 4.5],
      ["mobile active/hover text", "text", activeRow, 4.5],
      ["mobile icon", "primary", background, 3],
      ["mobile active marker", "accent-tertiary", activeRow, 3],
      ["focus ring", "focus-ring", background, 3],
    ]) {
      const ratio = contrast(readHexToken(block, token), surface);
      const passes = ratio >= minimum;
      failed ||= !passes;
      console.log(`${passes ? "PASS" : "FAIL"}  ${ratio.toFixed(2)}:1  ${label} over ${backdrop} (minimum ${minimum}:1)`);
    }
  }
}

const satinSilver = readHexToken(themes.light, "satin-silver");
const satinBlack = readHexToken(themes.light, "satin-black");
const satinRatio = contrast(satinSilver, satinBlack);
const satinPasses = satinRatio >= 4.5;
failed ||= !satinPasses;
console.log(`\nCELESTIAL NEUTRALS`);
console.log(
  `${satinPasses ? "PASS" : "FAIL"}  ${satinRatio.toFixed(2)}:1  cool silver / midnight navy (minimum 4.5:1)`,
);

/* The footer inverts its surface against the active page theme, so these
   pairs must be audited separately from the page-level semantic tokens. */
const footerPairs = [
  ["light-page footer text", "palette-white", "satin-black", 4.5],
  ["light-page footer muted", "palette-dark-muted", "satin-black", 4.5],
  ["light-page footer accent", "palette-amber", "satin-black", 4.5],
  ["light-page footer link text", "palette-white", "palette-dark-card", 4.5],
  ["dark-page footer text", "palette-ink", "palette-ice", 4.5],
  ["dark-page footer muted", "palette-muted", "palette-ice", 4.5],
  ["dark-page footer accent", "palette-ochre", "palette-ice", 4.5],
  ["dark-page footer link text", "palette-ink", "satin-silver", 4.5],
];
console.log("\nINVERSE FOOTER");
for (const [label, foregroundToken, backgroundToken, minimum] of footerPairs) {
  const foreground = readHexToken(themes.light, foregroundToken);
  const background = readHexToken(themes.light, backgroundToken);
  const ratio = contrast(foreground, background);
  const passes = ratio >= minimum;
  failed ||= !passes;
  console.log(`${passes ? "PASS" : "FAIL"}  ${ratio.toFixed(2)}:1  ${label} (minimum ${minimum}:1)`);
}

// Check every opaque gradient stop for the satin controls in every state.
const light = themes.light;
const read = (theme, name) => readHexToken(theme, name);
const percent = (name) => {
  const match = light.match(new RegExp("--" + name + ":\\s*(\\d+)%"));
  if (!match) throw new Error("Percentage token not found: " + name);
  return Number(match[1]) / 100;
};
for (const [label, fill, tint, foregrounds, finish] of [
  ...Object.entries(themes).flatMap(([name, block]) => [
    [name + " secondary", read(block, "surface-raised"), read(block, "primary"), ["text", "primary", "accent-tertiary-control"].map(token => read(block, token)), name],
    [name + " primary", read(block, "primary"), read(block, "primary-strong"), [read(block, "on-primary")], "light"],
  ]),
  ["inverse dark footer", read(light, "palette-dark-card"), read(light, "palette-amber"), [read(light, "palette-white"), read(light, "palette-amber-ink")], "dark"],
  ["inverse light footer", read(light, "satin-silver"), read(light, "palette-ochre"), [read(light, "palette-ink"), read(light, "palette-ochre")], "light"],
]) {
  const satinStates = [0, percent("button-hover-weight-" + finish), percent("button-active-weight-" + finish)];
  for (const weight of satinStates) {
    const shade = mixHex(tint, fill, weight);
    const stops = [
      mixHex(read(light, "palette-white"), shade, percent("button-highlight-" + finish)),
      shade,
      mixHex(read(light, "satin-black"), shade, percent("button-lowlight-" + finish)),
    ];
    const ratio = Math.min(...foregrounds.flatMap(foreground => stops.map(stop => contrast(foreground, stop))));
    failed ||= ratio < 4.5;
    console.log(`${ratio >= 4.5 ? "PASS" : "FAIL"}  ${ratio.toFixed(2)}:1  satin ${label}, state ${weight}`);
  }
}

if (failed) {
  console.error("\nOne or more color pairs do not meet the configured WCAG threshold.");
  process.exit(1);
}

console.log("\nAll audited color pairs meet the configured WCAG thresholds.");
