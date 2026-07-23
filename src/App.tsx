import { colornames as colorNameList } from "color-name-list/bestof";
import { converter, differenceCiede2000 } from "culori";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import commonColorNameDatabase from "./data/common-color-names.json";
import traditionalColorDatabase from "./data/chinese-traditional-colors.json";

type PickerMode = "hsv" | "hsl" | "wheel";
type NameLibrary = "chinese" | "international";
type Harmony = "analogous" | "complementary" | "split" | "triadic";

type RGB = { r: number; g: number; b: number };
type HSV = { h: number; s: number; v: number };
type HSL = { h: number; s: number; l: number };
type Lab65 = { mode: "lab65"; l: number; a: number; b: number };
type IndexedName = { name: string; hex: string; lab: Lab65; hsv: HSV };
type HueFamily = {
  name: string;
  aliases: readonly string[];
  hue: number;
  range: readonly [number, number];
};
type ColorSearchResult = {
  name: string;
  hex: string;
  hue: number;
  range: readonly [number, number];
  accuracy: number;
  source: "色相区间" | "颜色名称";
};

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

const rgbToHex = ({ r, g, b }: RGB) =>
  `#${[r, g, b]
    .map((channel) => Math.round(clamp(channel, 0, 255)).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();

const hexToRgb = (hex: string): RGB | null => {
  const normalized = hex.trim().replace(/^#/, "");
  if (!/^[\da-fA-F]{6}$/.test(normalized)) return null;
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
};

const hsvToRgb = ({ h, s, v }: HSV): RGB => {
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

const rgbToHsv = ({ r, g, b }: RGB): HSV => {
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

const hslToRgb = ({ h, s, l }: HSL): RGB => {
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

const rgbToHsl = ({ r, g, b }: RGB): HSL => {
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

const indexNames = (items: ReadonlyArray<{ name: string; hex: string }>): IndexedName[] =>
  items.flatMap(({ name, hex }) => {
    const lab = toLab65(hex);
    const rgb = hexToRgb(hex);
    return lab && rgb ? [{ name, hex: hex.toUpperCase(), lab, hsv: rgbToHsv(rgb) }] : [];
  });

const CHINESE_INDEX = indexNames(traditionalColorDatabase.colors);
const INTERNATIONAL_INDEX = indexNames(colorNameList);

const HUE_FAMILIES: readonly HueFamily[] = commonColorNameDatabase.hueFamilies.map((family) => ({
  ...family,
  range: [family.range[0], family.range[1]],
}));

const normalizeColorName = (value: string) =>
  value.trim().toLocaleLowerCase().replace(/[\s_-]+/g, "");

const colorNameAccuracy = (query: string, candidate: string) => {
  if (query === candidate) return 100;
  if (candidate.startsWith(query) || query.startsWith(candidate)) return 94;
  if (candidate.includes(query) || query.includes(candidate)) return 88;
  return 0;
};

const hueInRange = (hue: number, [start, end]: readonly [number, number]) =>
  start <= end ? hue >= start && hue < end : hue >= start || hue < end;

const familyForHue = (hue: number) =>
  HUE_FAMILIES.filter(({ name }) => name !== "金色").find(({ range }) => hueInRange(hue, range)) ??
  HUE_FAMILIES[0];

const commonColorName = (hex: string) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return "正在识别";
  const { h, s, v } = rgbToHsv(rgb);
  const exactColor = commonColorNameDatabase.exactColors.find(
    (color) => color.hex.toUpperCase() === hex.toUpperCase(),
  );
  if (exactColor) return exactColor.name;

  const priorityRange = commonColorNameDatabase.priorityRanges.find(
    ({ hueRange, minSaturation, minValue }) =>
      hueInRange(h, [hueRange[0], hueRange[1]]) && s >= minSaturation && v >= minValue,
  );
  if (priorityRange) return priorityRange.name;

  const warmUndertone = h <= 100 || h >= 330;
  const coolUndertone = h >= 170 && h <= 280;

  if (s < 0.12) {
    if (v >= 0.96) return "白色";
    if (v >= 0.9) return warmUndertone ? "象牙白" : coolUndertone ? "冷白色" : "灰白色";
    if (v >= 0.75) return warmUndertone ? "浅米灰" : coolUndertone ? "浅冷灰" : "浅灰";
    if (v >= 0.5) return warmUndertone ? "米灰" : coolUndertone ? "冷灰" : "中灰";
    if (v >= 0.25) return warmUndertone ? "深暖灰" : coolUndertone ? "深冷灰" : "深灰";
    return "黑灰色";
  }

  const baseName = familyForHue(h).name;
  if (v < 0.32) return baseName.startsWith("深") ? baseName : `深${baseName}`;
  if (v > 0.88 && s < 0.5) return `浅${baseName}`;
  if (s < 0.28) return `灰${baseName}`;
  return baseName;
};

const searchColorName = (value: string): ColorSearchResult | null => {
  const query = normalizeColorName(value);
  if (!query) return null;

  const familyMatch = HUE_FAMILIES.map((family) => ({
    family,
    accuracy: Math.max(
      colorNameAccuracy(query, normalizeColorName(family.name)),
      ...family.aliases.map((alias) => colorNameAccuracy(query, normalizeColorName(alias))),
    ),
  })).sort((a, b) => b.accuracy - a.accuracy)[0];

  const nameMatch = [...CHINESE_INDEX, ...INTERNATIONAL_INDEX]
    .map((item) => ({
      item,
      accuracy: colorNameAccuracy(query, normalizeColorName(item.name)),
    }))
    .sort((a, b) => b.accuracy - a.accuracy)[0];

  if (familyMatch.accuracy >= (nameMatch?.accuracy ?? 0) && familyMatch.accuracy > 0) {
    const { family, accuracy } = familyMatch;
    return {
      name: family.name,
      hex: rgbToHex(hsvToRgb({ h: family.hue, s: 0.78, v: 0.88 })),
      hue: family.hue,
      range: family.range,
      accuracy,
      source: "色相区间",
    };
  }

  if (!nameMatch || nameMatch.accuracy === 0) return null;
  const rgb = hexToRgb(nameMatch.item.hex);
  if (!rgb) return null;
  const hsv = rgbToHsv(rgb);
  return {
    name: nameMatch.item.name,
    hex: nameMatch.item.hex,
    hue: hsv.h,
    range: familyForHue(hsv.h).range,
    accuracy: nameMatch.accuracy,
    source: "颜色名称",
  };
};

const nearestNames = (hex: string, library: NameLibrary) => {
  const targetLab = toLab65(hex);
  const targetRgb = hexToRgb(hex);
  if (!targetLab || !targetRgb) return [];
  const targetHsv = rgbToHsv(targetRgb);
  const fullSource = library === "chinese" ? CHINESE_INDEX : INTERNATIONAL_INDEX;
  const neutralSource = fullSource.filter(({ hsv }) => hsv.s <= 0.22);
  const source = library === "chinese" && targetHsv.s < 0.12 && neutralSource.length
    ? neutralSource
    : fullSource;
  const best: Array<IndexedName & { distance: number; deltaE: number }> = [];
  for (const item of source) {
    const deltaE = deltaE2000(targetLab, item.lab);
    const hueDifference = Math.min(
      Math.abs(targetHsv.h - item.hsv.h),
      360 - Math.abs(targetHsv.h - item.hsv.h),
    );
    const undertonePenalty = library === "chinese" && targetHsv.s < 0.12 && item.hsv.s >= 0.02
      ? (hueDifference / 180) * 3
      : 0;
    const distance = deltaE + undertonePenalty;
    const candidate = { ...item, distance, deltaE };
    const position = best.findIndex((current) => distance < current.distance);
    if (position === -1) best.push(candidate);
    else best.splice(position, 0, candidate);
    if (best.length > 5) best.pop();
  }
  return best.map((item) => ({
    ...item,
    similarity: Math.round(clamp(
      item.deltaE <= 10 ? 1 - item.deltaE / 100 : 0.9 - (item.deltaE - 10) / 50,
    ) * 100),
  }));
};

const HARMONIES: Record<Harmony, { label: string; offsets: number[]; note: string }> = {
  analogous: { label: "类似色", offsets: [-30, 0, 30], note: "相邻色相，连续、柔和，适合营造统一气氛。" },
  complementary: { label: "互补色", offsets: [0, 180], note: "色轮两端相对，形成最强烈的冷暖和色相对比。" },
  split: { label: "分裂互补", offsets: [0, 150, 210], note: "保留互补张力，同时比直接互补更容易平衡。" },
  triadic: { label: "三角色", offsets: [0, 120, 240], note: "三个色相等距分布，活跃且结构稳定。" },
};

const HUE_RANGE_LABELS = [
  { label: "红色", position: 0 },
  { label: "玫瑰红 / 紫红", position: 8.33 },
  { label: "品红 / 洋红", position: 16.67 },
  { label: "紫色 / 蓝紫色 / 靛蓝", position: 25 },
  { label: "蓝色", position: 33.33 },
  { label: "天蓝色 / 青蓝色", position: 41.67 },
  { label: "青色", position: 50 },
  { label: "青绿色 / 春绿", position: 58.33 },
  { label: "绿色", position: 66.67 },
  { label: "黄绿色", position: 78 },
  { label: "黄色", position: 83.33 },
  { label: "黄橙色 / 金黄", position: 87.5 },
  { label: "橙色", position: 91.67 },
  { label: "红色", position: 100 },
] as const;

const pointForHue = (hue: number, radius = 106) => {
  const radians = (hue * Math.PI) / 180;
  return { x: 160 + Math.sin(radians) * radius, y: 160 - Math.cos(radians) * radius };
};

export default function App() {
  const [rgb, setRgb] = useState<RGB>({ r: 209, g: 207, b: 191 });
  const [hue, setHue] = useState(54);
  const [mode, setMode] = useState<PickerMode>("hsv");
  const [showGrid, setShowGrid] = useState(false);
  const [showHueLabels, setShowHueLabels] = useState(false);
  const [library, setLibrary] = useState<NameLibrary>("chinese");
  const [previousHex, setPreviousHex] = useState("#FFFFFF");
  const [hexDraft, setHexDraft] = useState("#D1CFBF");
  const [copied, setCopied] = useState(false);
  const [harmony, setHarmony] = useState<Harmony>("analogous");
  const [showCredits, setShowCredits] = useState(false);
  const [colorQuery, setColorQuery] = useState("");
  const [searchResult, setSearchResult] = useState<ColorSearchResult | null>(null);
  const [searchMessage, setSearchMessage] = useState("");
  const [pickerSaturation, setPickerSaturation] = useState(
    () => rgbToHsv({ r: 209, g: 207, b: 191 }).s,
  );
  const [pickerThirdChannel, setPickerThirdChannel] = useState(
    () => rgbToHsv({ r: 209, g: 207, b: 191 }).v,
  );

  useEffect(() => {
    if (!showCredits) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowCredits(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showCredits]);

  const hex = rgbToHex(rgb);
  const deferredHex = useDeferredValue(hex);
  const matches = useMemo(
    () => nearestNames(deferredHex, library),
    [deferredHex, library],
  );
  const currentMatch = matches[0];
  const commonName = useMemo(() => commonColorName(deferredHex), [deferredHex]);

  const commitRgb = (next: RGB, nextHue = hue) => {
    const rounded = { r: Math.round(next.r), g: Math.round(next.g), b: Math.round(next.b) };
    setRgb(rounded);
    setHue(((nextHue % 360) + 360) % 360);
    setHexDraft(rgbToHex(rounded));
  };

  const updateSquare = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width);
    const y = clamp((event.clientY - rect.top) / rect.height);
    const thirdChannel = 1 - y;
    setPickerSaturation(x);
    setPickerThirdChannel(thirdChannel);
    if (mode === "hsl") commitRgb(hslToRgb({ h: hue, s: x, l: thirdChannel }));
    else commitRgb(hsvToRgb({ h: hue, s: x, v: thirdChannel }));
  };

  const updateWheel = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - rect.left) / rect.width - 0.5;
    const dy = (event.clientY - rect.top) / rect.height - 0.5;
    const saturation = clamp(Math.sqrt(dx * dx + dy * dy) * 2);
    const nextHue = (Math.atan2(dx, -dy) * 180) / Math.PI;
    setPickerSaturation(saturation);
    commitRgb(hsvToRgb({ h: nextHue, s: saturation, v: pickerThirdChannel }), nextHue);
  };

  const updateRail = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const position = clamp((event.clientY - rect.top) / rect.height);
    if (mode === "wheel") {
      const value = 1 - position;
      setPickerThirdChannel(value);
      commitRgb(hsvToRgb({ h: hue, s: pickerSaturation, v: value }));
      return;
    }
    const nextHue = position === 0 ? 0 : (360 - position * 360) % 360;
    const next =
      mode === "hsl"
        ? hslToRgb({ h: nextHue, s: pickerSaturation, l: pickerThirdChannel })
        : hsvToRgb({ h: nextHue, s: pickerSaturation, v: pickerThirdChannel });
    commitRgb(next, nextHue);
  };

  const beginPointer = (
    event: React.PointerEvent<HTMLDivElement>,
    updater: (event: React.PointerEvent<HTMLDivElement>) => void,
  ) => {
    setPreviousHex(hex);
    event.currentTarget.setPointerCapture(event.pointerId);
    updater(event);
  };

  const setHueValue = (nextHue: number) => {
    const next =
      mode === "hsl"
        ? hslToRgb({ h: nextHue, s: pickerSaturation, l: pickerThirdChannel })
        : hsvToRgb({ h: nextHue, s: pickerSaturation, v: pickerThirdChannel });
    commitRgb(next, nextHue);
  };

  const setSaturation = (value: number) => {
    setPickerSaturation(value);
    const next =
      mode === "hsl"
        ? hslToRgb({ h: hue, s: value, l: pickerThirdChannel })
        : hsvToRgb({ h: hue, s: value, v: pickerThirdChannel });
    commitRgb(next);
  };

  const setThirdChannel = (value: number) => {
    setPickerThirdChannel(value);
    const next =
      mode === "hsl"
        ? hslToRgb({ h: hue, s: pickerSaturation, l: value })
        : hsvToRgb({ h: hue, s: pickerSaturation, v: value });
    commitRgb(next);
  };

  const switchMode = (nextMode: PickerMode) => {
    setMode(nextMode);
    const nextHsv = rgbToHsv(rgb);
    const derivedHue = nextHsv.s > 0.001 ? nextHsv.h : hue;
    setHue(derivedHue);
    if (nextMode === "hsl") {
      const nextHsl = rgbToHsl(rgb);
      setPickerSaturation(nextHsl.s);
      setPickerThirdChannel(nextHsl.l);
    } else {
      setPickerSaturation(nextHsv.s);
      setPickerThirdChannel(nextHsv.v);
    }
  };

  const applyHex = (value: string) => {
    setHexDraft(value.toUpperCase());
    const parsed = hexToRgb(value);
    if (!parsed) return;
    const nextHsv = rgbToHsv(parsed);
    if (mode === "hsl") {
      const nextHsl = rgbToHsl(parsed);
      setPickerSaturation(nextHsl.s);
      setPickerThirdChannel(nextHsl.l);
    } else {
      setPickerSaturation(nextHsv.s);
      setPickerThirdChannel(nextHsv.v);
    }
    commitRgb(parsed, nextHsv.s > 0.001 ? nextHsv.h : hue);
  };

  const copyHex = async () => {
    await navigator.clipboard.writeText(hex);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  const submitColorSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = searchColorName(colorQuery);
    if (!result) {
      setSearchResult(null);
      setSearchMessage(colorQuery.trim() ? "暂未找到这个颜色名，请尝试“蓝色”“黛蓝”或 Blue。" : "请输入颜色名称。");
      return;
    }

    const nextRgb = hexToRgb(result.hex);
    if (!nextRgb) return;
    const nextHsv = rgbToHsv(nextRgb);
    setPreviousHex(hex);
    setMode("hsv");
    setShowHueLabels(true);
    setPickerSaturation(nextHsv.s);
    setPickerThirdChannel(nextHsv.v);
    setSearchResult(result);
    setSearchMessage("");
    commitRgb(nextRgb, result.hue);
  };

  const squarePointer = {
    left: `${pickerSaturation * 100}%`,
    top: `${(1 - pickerThirdChannel) * 100}%`,
  };
  const wheelRadians = (hue * Math.PI) / 180;
  const wheelPointer = {
    left: `${50 + Math.sin(wheelRadians) * pickerSaturation * 50}%`,
    top: `${50 - Math.cos(wheelRadians) * pickerSaturation * 50}%`,
  };
  const railPointer =
    mode === "wheel" ? (1 - pickerThirdChannel) * 100 : hue === 0 ? 0 : (1 - hue / 360) * 100;

  const harmonyHues = HARMONIES[harmony].offsets.map(
    (offset) => (hue + offset + 360) % 360,
  );

  return (
    <main id="page-top" style={{ "--selected-color": hex } as React.CSSProperties}>
      <header className="site-header">
        <div className="brand-menu">
          <a className="brand" href="#page-top" aria-label="色研所首页">
            <span className="brand-mark" aria-hidden="true" />
            <span>色研所</span>
            <small>COLOR LAB</small>
          </a>
          <section className="hero">
            <p className="eyebrow">COLOR NAME FINDER · DIGITAL COLOR THEORY</p>
            <h1>从一个颜色开始，<br />看见它的名字与关系。</h1>
            <p className="hero-copy">
              选择颜色，理解色相、饱和度与明度，并用准确的数字色轮探索配色规律。
            </p>
          </section>
        </div>
        <nav aria-label="主要导航">
          <a href="#picker">颜色名称</a>
          <a href="#difference">颜色区别</a>
          <a href="#theory">色彩理论</a>
        </nav>
      </header>

      <section className="picker-section" id="picker" aria-labelledby="picker-title">
        <div className="section-heading light-heading">
          <div>
            <span>01</span>
            <h2 id="picker-title">颜色名称查询</h2>
          </div>
          <p>搜索颜色名称、拖动面板或输入 HEX，定位颜色区间与最接近的名称。</p>
        </div>

        <div className="studio">
          <div className="mode-toolbar" aria-label="颜色查询工具栏">
            <div className="segmented-control">
              {([
                ["hsv", "HSV / HSB"],
                ["hsl", "HSL"],
                ["wheel", "色轮"],
              ] as const).map(([value, label]) => (
                <button
                  className={mode === value ? "active" : ""}
                  key={value}
                  onClick={() => switchMode(value)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
            <form className="color-search" onSubmit={submitColorSearch} role="search">
              <label className="sr-only" htmlFor="color-name-search">搜索颜色名称</label>
              <input
                autoComplete="off"
                id="color-name-search"
                onChange={(event) => setColorQuery(event.target.value)}
                placeholder="搜索颜色名，如：蓝色"
                type="search"
                value={colorQuery}
              />
              <button type="submit">定位</button>
            </form>
            <div className="toolbar-toggles">
              <label className={`grid-toggle ${mode === "wheel" ? "disabled" : ""}`}>
                <input
                  checked={showHueLabels}
                  disabled={mode === "wheel"}
                  onChange={(event) => setShowHueLabels(event.target.checked)}
                  type="checkbox"
                />
                <span>色相区间名称</span>
              </label>
              <label className="grid-toggle">
                <input
                  checked={showGrid}
                  onChange={(event) => setShowGrid(event.target.checked)}
                  type="checkbox"
                />
                <span>九宫格辅助线</span>
              </label>
            </div>
          </div>

          {(searchResult || searchMessage) && (
            <div className={`color-search-feedback ${searchResult ? "success" : "empty"}`} aria-live="polite">
              {searchResult ? (
                <>
                  <span className="search-swatch" style={{ background: searchResult.hex }} />
                  <div className="search-result-name">
                    <strong>{searchResult.name}</strong>
                    <small>{searchResult.source}</small>
                  </div>
                  <div><span>色相区间</span><b>{searchResult.range[0]}°—{searchResult.range[1]}°</b></div>
                  <div><span>精确定位</span><b>H {Math.round(searchResult.hue)}°</b></div>
                  <div><span>名称匹配</span><b>{searchResult.accuracy}%</b></div>
                </>
              ) : (
                <p>{searchMessage}</p>
              )}
            </div>
          )}

          <div className="studio-grid">
            <div className={`picker-area ${showHueLabels && mode !== "wheel" ? "hue-labels-visible" : ""}`}>
              <div className="picker-stage">
                {mode === "wheel" ? (
                  <div
                    aria-label="色相和饱和度色轮"
                    className="color-wheel"
                    onPointerDown={(event) => beginPointer(event, updateWheel)}
                    onPointerMove={(event) => (event.buttons === 1 || event.currentTarget.hasPointerCapture(event.pointerId)) && updateWheel(event)}
                    role="slider"
                    tabIndex={0}
                  >
                    {showGrid && <div className="wheel-guides" aria-hidden="true" />}
                    <span className="picker-cursor" style={wheelPointer} />
                  </div>
                ) : (
                  <div
                    aria-label={mode === "hsl" ? "HSL 饱和度与明度面板" : "HSV 饱和度与亮度面板"}
                    className={`color-square ${mode}`}
                    onPointerDown={(event) => beginPointer(event, updateSquare)}
                    onPointerMove={(event) => (event.buttons === 1 || event.currentTarget.hasPointerCapture(event.pointerId)) && updateSquare(event)}
                    role="slider"
                    style={{
                      background:
                        mode === "hsl"
                          ? `linear-gradient(to bottom, #fff 0%, transparent 50%, #000 100%), linear-gradient(to right, hsl(${hue} 0% 50%), hsl(${hue} 100% 50%))`
                          : `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hue} 100% 50%))`,
                    }}
                    tabIndex={0}
                  >
                    {showGrid && (
                      <div className="grid-guides" aria-hidden="true">
                        <i /><i /><i /><i />
                      </div>
                    )}
                    <span className="picker-cursor" style={squarePointer} />
                  </div>
                )}

                <div
                  aria-label={mode === "wheel" ? "亮度滑条" : "色相滑条"}
                  className={`color-rail ${mode === "wheel" ? "value-rail" : "hue-rail"}`}
                  onPointerDown={(event) => beginPointer(event, updateRail)}
                  onPointerMove={(event) => (event.buttons === 1 || event.currentTarget.hasPointerCapture(event.pointerId)) && updateRail(event)}
                  role="slider"
                  style={mode === "wheel" ? { background: `linear-gradient(to bottom, hsl(${hue} 100% 50%), #000)` } : undefined}
                  tabIndex={0}
                >
                  <span className="rail-cursor" style={{ top: `${railPointer}%` }} />
                  {showHueLabels && mode !== "wheel" && (
                    <div className="hue-range-labels" aria-hidden="true">
                      {HUE_RANGE_LABELS.map(({ label, position }) => (
                        <span key={`${label}-${position}`} style={{ top: `${position}%` }}>{label}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="axis-legend">
                <span>{mode === "wheel" ? "中心：低饱和度" : "← 低饱和度"}</span>
                <strong>{mode === "wheel" ? "圆周：高饱和度" : "高饱和度 →"}</strong>
              </div>
            </div>

            <aside className="inspector" aria-label="颜色详情">
              <div className="swatch-comparison">
                <div><span style={{ background: previousHex }} /><small>上一个</small></div>
                <div><span style={{ background: hex }} /><small>当前</small></div>
              </div>

              <div className="name-card">
                <div className="name-card-topline">
                  <span>最接近的颜色名称</span>
                  <div className="library-switch">
                    <button className={library === "chinese" ? "active" : ""} onClick={() => setLibrary("chinese")} type="button">中文</button>
                    <button className={library === "international" ? "active" : ""} onClick={() => setLibrary("international")} type="button">国际</button>
                  </div>
                </div>
                <h3>{library === "chinese" ? commonName : currentMatch?.name ?? "正在识别"}</h3>
                {library === "chinese" && (
                  <div className="traditional-match">
                    <span>中国传统色</span>
                    <strong>{matches.slice(0, 2).map((match) => match.name).join(" / ") || "暂无接近色名"}</strong>
                  </div>
                )}
                <div className="match-meta">
                  <span className="match-color" style={{ background: library === "chinese" ? hex : currentMatch?.hex ?? hex }} />
                  <code>{library === "chinese" ? hex : currentMatch?.hex ?? hex}</code>
                  <span>{currentMatch?.similarity ?? 0}% 相似</span>
                </div>
                <p>{library === "chinese" ? "742 色中国传统色库 · CIEDE2000 感知匹配" : "Color Name List · CIEDE2000 感知匹配"}</p>
              </div>

              <div className="channel-list">
                <label>
                  <span>H</span>
                  <input max="360" min="0" onChange={(event) => setHueValue(Number(event.target.value))} type="range" value={Math.round(hue)} />
                  <output>{Math.round(hue)}°</output>
                </label>
                <label>
                  <span>S</span>
                  <input max="100" min="0" onChange={(event) => setSaturation(Number(event.target.value) / 100)} type="range" value={Math.round(pickerSaturation * 100)} />
                  <output>{Math.round(pickerSaturation * 100)}%</output>
                </label>
                <label>
                  <span>{mode === "hsl" ? "L" : "V"}</span>
                  <input max="100" min="0" onChange={(event) => setThirdChannel(Number(event.target.value) / 100)} type="range" value={Math.round(pickerThirdChannel * 100)} />
                  <output>{Math.round(pickerThirdChannel * 100)}%</output>
                </label>
              </div>

              <div className="value-row">
                <label htmlFor="hex-input">HEX</label>
                <input id="hex-input" onChange={(event) => applyHex(event.target.value)} spellCheck="false" value={hexDraft} />
                <button onClick={copyHex} type="button">{copied ? "已复制" : "复制"}</button>
              </div>
              <div className="numeric-row">
                <span>RGB</span>
                <code>{Math.round(rgb.r)}, {Math.round(rgb.g)}, {Math.round(rgb.b)}</code>
                <span>{mode === "hsl" ? "HSL" : "HSV"}</span>
                <code>
                  {Math.round(hue)}°, {Math.round(pickerSaturation * 100)}%, {Math.round(pickerThirdChannel * 100)}%
                </code>
              </div>

              <div className="nearby-names">
                <span>其他接近名称</span>
                {matches.slice(library === "chinese" ? 2 : 1).map((match) => (
                  <button key={`${match.name}-${match.hex}`} onClick={() => applyHex(match.hex)} type="button">
                    <i style={{ background: match.hex }} />
                    <b>{match.name}</b>
                    <small>{match.similarity}%</small>
                  </button>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="difference-section" id="difference" aria-labelledby="difference-title">
        <div className="section-heading">
          <div><span>02</span><h2 id="difference-title">色相、饱和度与亮度</h2></div>
          <p>固定一个变量，观察另外两个方向，颜色差异会立刻变得清楚。</p>
        </div>
        <div className="difference-layout">
          <div className="teaching-grid-wrap">
            <div className="teaching-grid">
              {[1, 0.62, 0.28].flatMap((value, row) =>
                [0.12, 0.56, 1].map((saturation, column) => {
                  const cell = rgbToHex(hsvToRgb({ h: hue, s: saturation, v: value }));
                  return <div key={`${row}-${column}`} style={{ background: cell }}><span>{row * 3 + column + 1}</span></div>;
                }),
              )}
            </div>
            <span className="vertical-axis">亮度降低</span>
            <span className="horizontal-axis">饱和度提高</span>
          </div>
          <div className="concept-list">
            <article><span>H</span><div><h3>色相 Hue</h3><p>决定颜色属于红、黄、绿还是蓝。它由外侧色条或色轮的角度控制。</p></div></article>
            <article><span>S</span><div><h3>饱和度 Saturation</h3><p>从左向右增加。越低越接近灰白，越高越接近当前色相的纯色。</p></div></article>
            <article><span>V</span><div><h3>亮度 Value</h3><p>从上向下降低。越低越接近黑色；这也是默认 HSV / HSB 面板的纵轴。</p></div></article>
          </div>
        </div>
      </section>

      <section className="theory-section" id="theory" aria-labelledby="theory-title">
        <div className="section-heading light-heading">
          <div><span>03</span><h2 id="theory-title">数字色彩理论</h2></div>
          <p>以 sRGB 色相角为基础，所有配色都跟随当前选择的颜色实时变化。</p>
        </div>
        <div className="theory-layout">
          <div className="wheel-card">
            <input
              aria-label="更改当前颜色"
              className="theory-color-input"
              onInput={(event) => {
                setPreviousHex(hex);
                applyHex(event.currentTarget.value);
              }}
              title="点击打开拾色器"
              type="color"
              value={hex}
            />
            <svg aria-label={`${HARMONIES[harmony].label}色轮`} className="theory-wheel" role="img" viewBox="0 0 320 320">
              <circle className="wheel-track" cx="160" cy="160" r="106" />
              {Array.from({ length: 12 }, (_, index) => {
                const circleHue = index * 30;
                const point = pointForHue(circleHue);
                return <circle cx={point.x} cy={point.y} fill={`hsl(${circleHue} 84% 52%)`} key={circleHue} r="16" />;
              })}
              {harmonyHues.map((colorHue) => {
                const point = pointForHue(colorHue, 78);
                return <line className="harmony-line" key={`line-${colorHue}`} x1="160" x2={point.x} y1="160" y2={point.y} />;
              })}
              {harmonyHues.map((colorHue) => {
                const point = pointForHue(colorHue, 78);
                return <circle className="harmony-point" cx={point.x} cy={point.y} fill={`hsl(${colorHue} 78% 52%)`} key={`point-${colorHue}`} r="18" />;
              })}
              <circle cx="160" cy="160" fill={hex} r="34" />
              <circle className="center-outline" cx="160" cy="160" r="34" />
            </svg>
          </div>
          <div className="theory-copy">
            <div className="harmony-tabs">
              {(Object.keys(HARMONIES) as Harmony[]).map((key) => (
                <button className={harmony === key ? "active" : ""} key={key} onClick={() => setHarmony(key)} type="button">
                  {HARMONIES[key].label}
                </button>
              ))}
            </div>
            <p className="harmony-note">{HARMONIES[harmony].note}</p>
            <div className="palette-strip">
              {harmonyHues.map((colorHue) => {
                const color = rgbToHex(hslToRgb({ h: colorHue, s: 0.78, l: 0.52 }));
                return <button key={colorHue} onClick={() => applyHex(color)} style={{ background: color }} title={`H ${Math.round(colorHue)}°`} type="button"><span>{color}</span></button>;
              })}
            </div>
            <div className="theory-facts">
              <div><span>基准色相</span><strong>{Math.round(hue)}°</strong></div>
              <div><span>配色数量</span><strong>{harmonyHues.length}</strong></div>
              <div><span>计算模型</span><strong>sRGB</strong></div>
            </div>
          </div>
        </div>
      </section>

      <footer>
        <div className="brand footer-brand"><span className="brand-mark" /><span>色研所</span></div>
        <p>颜色名称为感知近似结果，不代表唯一标准命名。</p>
        <div className="footer-actions">
          <button onClick={() => setShowCredits(true)} type="button">引用声明</button>
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} type="button">回到顶部 ↑</button>
        </div>
      </footer>

      {showCredits && (
        <div className="credits-backdrop" onClick={() => setShowCredits(false)}>
          <section
            aria-labelledby="credits-title"
            aria-modal="true"
            className="credits-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <button
              aria-label="关闭引用声明"
              className="credits-close"
              onClick={() => setShowCredits(false)}
              type="button"
            >
              ×
            </button>
            <p className="eyebrow">OPEN SOURCE &amp; PURPOSE</p>
            <h2 id="credits-title">引用声明</h2>
            <div className="credits-intent">
              <h3>建站初衷</h3>
              <p>
                色研所希望把抽象的色彩参数变成可操作、可观察的学习体验，帮助使用者理解色相、饱和度、明度与亮度的区别，并从颜色名称和配色关系中建立更直观的色彩认知。
              </p>
              <p>
                本站是色彩学习与探索工具，不是权威色彩标准；颜色名称采用感知近似匹配，不同资料或显示设备可能产生不同结果。
              </p>
            </div>
            <div className="credits-feedback">
              <div>
                <h3>意见反馈</h3>
                <p>发现问题或有改进建议，欢迎通过邮件告诉我们。</p>
              </div>
              <a
                aria-label="发送意见反馈邮件至 fxy5750@163.com"
                href="mailto:fxy5750@163.com?subject=%E8%89%B2%E7%A0%94%E6%89%80%E6%84%8F%E8%A7%81%E5%8F%8D%E9%A6%88"
              >
                <span>发送邮件</span>
                <small>fxy5750@163.com</small>
              </a>
            </div>
            <h3>使用的开源项目</h3>
            <ul className="credits-list">
              <li><a href="https://react.dev/" rel="noreferrer" target="_blank">React</a><span>界面与交互 · MIT</span></li>
              <li><a href="https://vite.dev/" rel="noreferrer" target="_blank">Vite</a><span>本地开发与构建 · MIT</span></li>
              <li><a href="https://www.typescriptlang.org/" rel="noreferrer" target="_blank">TypeScript</a><span>类型系统 · Apache-2.0</span></li>
              <li><a href="https://culorijs.org/" rel="noreferrer" target="_blank">Culori</a><span>色彩空间转换与 CIEDE2000 · MIT</span></li>
              <li><a href="https://github.com/meodai/color-names" rel="noreferrer" target="_blank">Color Name List</a><span>国际颜色名称数据 · MIT</span></li>
              <li><a href="https://github.com/nevertoday/zhongguo-traditional-colors" rel="noreferrer" target="_blank">Chinese Traditional Colors DB</a><span>742 个中国传统色名 · MIT</span></li>
              <li><a href="https://fonts.google.com/" rel="noreferrer" target="_blank">Google Fonts</a><span>Noto Sans SC、DM Mono · SIL Open Font License</span></li>
            </ul>
          </section>
        </div>
      )}
    </main>
  );
}
