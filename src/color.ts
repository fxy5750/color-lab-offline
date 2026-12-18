import { colornames as colorNameList } from "color-name-list/bestof";
import { colorsNamed, converter, differenceCiede2000 } from "culori";
import commonColorNameDatabase from "./data/common-color-names.json" with { type: "json" };
import traditionalColorDatabase from "./data/chinese-traditional-colors.json" with { type: "json" };

export type NameLibrary = "chinese" | "international";
export type RGB = { r: number; g: number; b: number };
type HSV = { h: number; s: number; v: number };
type HSL = { h: number; s: number; l: number };
type Lab65 = { mode: "lab65"; l: number; a: number; b: number };
type IndexedName = { name: string; hex: string; lab: Lab65; hsv: HSV };
type HueRange = readonly [number, number];

export type ColorSearchResult = {
  name: string;
  hex: string;
  hue: number | null;
  range: HueRange | null;
  match: "精确名称" | "别名" | "部分匹配";
  source: "通用色名" | "中国传统色库" | "国际色名库" | "CSS 标准色名";
};

export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

export const rgbToHex = ({ r, g, b }: RGB) =>
  `#${[r, g, b]
    .map((channel) => Math.round(clamp(channel, 0, 255)).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();

export const hexToRgb = (hex: string): RGB | null => {
  let normalized = hex.trim().replace(/^#/, "");
  if (/^[\da-f]{3}$/i.test(normalized)) normalized = normalized.replace(/./g, "$&$&");
  if (!/^[\da-fA-F]{6}$/.test(normalized)) return null;
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
};

export const hsvToRgb = ({ h, s, v }: HSV): RGB => {
  const hue = ((h % 360) + 360) % 360;
  const chroma = v * s;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = v - chroma;
  const [r1, g1, b1] =
    hue < 60
      ? [chroma, x, 0]
      : hue < 120
        ? [x, chroma, 0]
        : hue < 180
          ? [0, chroma, x]
          : hue < 240
            ? [0, x, chroma]
            : hue < 300
              ? [x, 0, chroma]
              : [chroma, 0, x];
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 };
};

export const rgbToHsv = ({ r, g, b }: RGB): HSV => {
  const [rn, gn, bn] = [r, g, b].map((channel) => channel / 255);
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }
  return { h: (h + 360) % 360, s: max === 0 ? 0 : delta / max, v: max };
};

export const hslToRgb = ({ h, s, l }: HSL): RGB => {
  const hue = ((h % 360) + 360) % 360;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - chroma / 2;
  const [r1, g1, b1] =
    hue < 60
      ? [chroma, x, 0]
      : hue < 120
        ? [x, chroma, 0]
        : hue < 180
          ? [0, chroma, x]
          : hue < 240
            ? [0, x, chroma]
            : hue < 300
              ? [x, 0, chroma]
              : [chroma, 0, x];
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 };
};

export const rgbToHsl = ({ r, g, b }: RGB): HSL => {
  const [rn, gn, bn] = [r, g, b].map((channel) => channel / 255);
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;
  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h: (h + 360) % 360, s, l };
};

const toLab65 = converter<Lab65>("lab65");
const deltaE2000 = differenceCiede2000();
const neutralSaturation = 0.12;
const neutralDeltaELimit = 10;

const indexNames = (items: ReadonlyArray<{ name: string; hex: string }>): IndexedName[] =>
  items.flatMap(({ name, hex }) => {
    const rgb = hexToRgb(hex);
    if (!rgb) return [];
    const normalized = rgbToHex(rgb);
    const lab = toLab65(normalized);
    return lab ? [{ name, hex: normalized, lab, hsv: rgbToHsv(rgb) }] : [];
  });

const chineseNames = indexNames(traditionalColorDatabase.colors);
const internationalNames = indexNames(colorNameList);
const neutralChineseNames = chineseNames.filter(({ hsv }) => hsv.s <= 0.22);

export const hueFamilies = commonColorNameDatabase.hueFamilies.map((family) => ({
  ...family,
  range: [family.range[0], family.range[1]] as const,
}));

const normalizeHue = (hue: number) => ((hue % 360) + 360) % 360;

export const hueInRange = (hue: number, [start, end]: HueRange) =>
  start <= end ? hue >= start && hue < end : hue >= start || hue < end;

export const familyForHue = (hue: number) =>
  hueFamilies.find(({ range }) => hueInRange(normalizeHue(hue), range)) ?? hueFamilies[0];

const priorityFor = ({ h, s, v }: HSV) =>
  commonColorNameDatabase.priorityRanges.find(
    ({ hueRange, minSaturation, minValue }) =>
      hueInRange(h, [hueRange[0], hueRange[1]]) && s >= minSaturation && v >= minValue,
  );

const channelSpread = ({ r, g, b }: RGB) => Math.max(r, g, b) - Math.min(r, g, b);

export const commonColorName = (hex: string) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return "正在识别";
  const normalized = rgbToHex(rgb);
  const exact = commonColorNameDatabase.exactColors.find((color) => color.hex.toUpperCase() === normalized);
  if (exact) return exact.name;

  const { h, s, v } = rgbToHsv(rgb);
  const hasTint = channelSpread(rgb) > 2;
  if (!hasTint || s < neutralSaturation) {
    if (v <= 0.04) return "近黑色";
    if (v >= 0.96 && !hasTint) return "近白色";
    const beige = hasTint && h >= 25 && h <= 95;
    const warm = hasTint && (h < 25 || h >= 330);
    const cool = hasTint && h >= 165 && h < 290;
    if (v >= 0.9) return beige ? "象牙白" : cool ? "冷白色" : warm ? "暖白色" : "灰白色";
    if (v >= 0.75) return beige ? "浅米灰" : cool ? "浅冷灰" : warm ? "浅暖灰" : "浅灰";
    if (v >= 0.5) return beige ? "米灰" : cool ? "冷灰" : warm ? "暖灰" : "中灰";
    if (v >= 0.25) return beige || warm ? "深暖灰" : cool ? "深冷灰" : "深灰";
    return "黑灰色";
  }

  const priority = priorityFor({ h, s, v });
  if (priority) return priority.name;

  const base = familyForHue(h).name;
  if (v < 0.6 && base === "蓝色") return "深蓝色";
  if (v < 0.32) return `深${base}`;
  if (v > 0.88 && s < 0.5) return base.startsWith("浅") ? base : `浅${base}`;
  if (s < 0.28) return `灰${base}`;
  return base;
};

const normalizeColorName = (name: string) =>
  name.normalize("NFKC").trim().toLowerCase().replace(/[\s_-]+/g, "");

type SearchEntry = { name: string; hex: string; aliases?: string[]; source: ColorSearchResult["source"] };

const searchEntries: SearchEntry[] = [
  ...commonColorNameDatabase.exactColors.map((color) => ({ ...color, source: "通用色名" as const })),
  ...hueFamilies.map(({ name, aliases, hue }) => ({
    name, aliases, hex: rgbToHex(hsvToRgb({ h: hue, s: 1, v: 1 })), source: "通用色名" as const,
  })),
  ...Object.entries(colorsNamed).map(([name, value]) => ({
    name, hex: `#${value.toString(16).padStart(6, "0").toUpperCase()}`, source: "CSS 标准色名" as const,
  })),
  ...chineseNames.map(({ name, hex }) => ({ name, hex, source: "中国传统色库" as const })),
  ...internationalNames.map(({ name, hex }) => ({ name, hex, source: "国际色名库" as const })),
];

const namedEntries = searchEntries.map((entry) => ({
  ...entry, normalized: normalizeColorName(entry.name), normalizedAliases: entry.aliases?.map(normalizeColorName) ?? [],
}));

export const searchColorName = (value: string): ColorSearchResult | null => {
  const query = normalizeColorName(value);
  if (!query) return null;

  let best: SearchEntry | undefined;
  let rank = 0;
  for (const entry of namedEntries) {
    const { normalized: name, normalizedAliases: aliases } = entry;
    if (name === query) {
      best = entry;
      rank = 4;
      break;
    }
    const matchRank = aliases.includes(query) ? 3
      : query.length < 2 ? 0
      : [name, ...aliases].some((candidate) => candidate.startsWith(query)) ? 2
      : [name, ...aliases].some((candidate) => candidate.includes(query)) ? 1
      : 0;
    if (matchRank > rank) {
      best = entry;
      rank = matchRank;
    }
  }

  if (!best) return null;
  const rgb = hexToRgb(best.hex);
  if (!rgb) return null;
  const hsv = rgbToHsv(rgb);
  const hue = hsv.s === 0 ? null : hsv.h;
  const priority = priorityFor(hsv);
  const range = priority ? [priority.hueRange[0], priority.hueRange[1]] as const : familyForHue(hsv.h).range;
  return {
    name: best.name,
    hex: rgbToHex(rgb),
    hue,
    range: hue === null ? null : range,
    match: rank === 4 ? "精确名称" : rank === 3 ? "别名" : "部分匹配",
    source: best.source,
  };
};

const hueDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

export const nearestNames = (hex: string, library: NameLibrary) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return [];
  const targetLab = toLab65(rgbToHex(rgb));
  if (!targetLab) return [];
  const hsv = rgbToHsv(rgb);
  const hasTint = channelSpread(rgb) > 2;
  const neutral = library === "chinese" && (!hasTint || hsv.s < neutralSaturation);
  const source = library === "international" ? internationalNames : neutral ? neutralChineseNames : chineseNames;
  const best: Array<{ name: string; hex: string; deltaE: number }> = [];

  for (const item of source) {
    // Near-neutral Chinese matches keep a compatible undertone, then rank by actual ΔE00.
    if (neutral && hasTint && item.hsv.s >= 0.02 && hueDistance(hsv.h, item.hsv.h) > 65) continue;
    const deltaE = deltaE2000(targetLab, item.lab);
    if (neutral && deltaE > neutralDeltaELimit) continue;
    const candidate = { name: item.name, hex: item.hex, deltaE };
    const position = best.findIndex((current) => deltaE < current.deltaE);
    if (position === -1) best.push(candidate);
    else best.splice(position, 0, candidate);
    if (best.length > 5) best.pop();
  }

  return best;
};

export const harmonyColors = (rgb: RGB, offsets: readonly number[]) => {
  const hsl = rgbToHsl(rgb);
  return offsets.map((offset) => {
    const h = normalizeHue(hsl.h + offset);
    const base = offset === 0;
    return { hue: h, hex: base ? rgbToHex(rgb) : rgbToHex(hslToRgb({ ...hsl, h })), base };
  });
};

export const hueRailPosition = (hue: number) => hue === 0 ? 0 : (1 - hue / 360) * 100;

export const formatHue = (hue: number) => Math.round(hue) % 360;
