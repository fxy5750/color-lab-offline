import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  clamp, commonColorName, formatHue, harmonyColors, hexToRgb, hslToRgb, hsvToRgb,
  hueFamilies, hueRailPosition, nearestNames, rgbToHex, rgbToHsl, rgbToHsv, searchColorName,
  type ColorSearchResult, type NameLibrary, type RGB,
} from "./color";

type PickerMode = "hsv" | "hsl" | "wheel";
type Harmony = "analogous" | "complementary" | "split" | "triadic";

const HARMONIES: Record<Harmony, { label: string; offsets: number[]; note: string }> = {
  analogous: { label: "类似色", offsets: [-30, 0, 30], note: "相邻色相，连续、柔和，适合营造统一气氛。" },
  complementary: { label: "互补色", offsets: [0, 180], note: "色轮两端相对，形成最强烈的冷暖和色相对比。" },
  split: { label: "分裂互补", offsets: [0, 150, 210], note: "保留互补张力，同时比直接互补更容易平衡。" },
  triadic: { label: "三角色", offsets: [0, 120, 240], note: "三个色相等距分布，活跃且结构稳定。" },
};

const hueRailLabels = [
  ...hueFamilies
    .map(({ name, hue, range }) => ({ name, range, position: hueRailPosition(hue) }))
    .sort((a, b) => a.position - b.position),
  { name: hueFamilies[0].name, range: hueFamilies[0].range, position: 100 },
];

const initialRgb = { r: 209, g: 207, b: 191 };
const initialHsv = rgbToHsv(initialRgb);
const formatDeltaE = (deltaE: number) => deltaE > 0 && deltaE < 0.05 ? "<0.1" : deltaE.toFixed(1);

const pointForHue = (hue: number, radius = 106) => {
  const radians = (hue * Math.PI) / 180;
  return { x: 160 + Math.sin(radians) * radius, y: 160 - Math.cos(radians) * radius };
};

export default function App() {
  const [rgb, setRgb] = useState<RGB>(initialRgb);
  const [hue, setHue] = useState(initialHsv.h);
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
  const [pickerSaturation, setPickerSaturation] = useState(initialHsv.s);
  const [pickerThirdChannel, setPickerThirdChannel] = useState(initialHsv.v);
  const [dragStart, setDragStart] = useState<{
    hex: string;
    searchResult: ColorSearchResult | null;
    searchMessage: string;
  } | null>(null);

  useEffect(() => {
    if (!showCredits) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowCredits(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showCredits]);

  const hex = rgbToHex(rgb);
  const deferredHex = useDeferredValue(dragStart?.hex ?? hex);
  const matches = useMemo(
    () => nearestNames(deferredHex, library),
    [deferredHex, library],
  );
  const matchesPending = deferredHex !== hex;
  const displayedSearchResult = dragStart ? dragStart.searchResult : searchResult;
  const displayedSearchMessage = dragStart ? dragStart.searchMessage : searchMessage;
  const firstCandidateCount = library === "chinese" ? 2 : 1;
  const colorHsv = rgbToHsv(rgb);
  const detail = mode === "hsl" ? rgbToHsl(rgb) : colorHsv;
  const parsedDraft = hexToRgb(hexDraft);
  const hexInvalid = !parsedDraft;
  const hexPending = parsedDraft !== null && rgbToHex(parsedDraft) !== hex;

  const commitRgb = (next: RGB, nextHue = hue) => {
    const rounded = { r: Math.round(next.r), g: Math.round(next.g), b: Math.round(next.b) };
    const nextHex = rgbToHex(rounded);
    setRgb(rounded);
    setHue(((nextHue % 360) + 360) % 360);
    setHexDraft(nextHex);
    if (nextHex !== hex) {
      setSearchResult(null);
      setSearchMessage("");
      setCopied(false);
    }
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
    if (!event.isPrimary || event.button !== 0) return;
    setDragStart({ hex, searchResult, searchMessage });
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
    if (rgbToHex(parsed) !== hex) setPreviousHex(hex);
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

  const editHex = (value: string) => {
    setHexDraft(value.toUpperCase());
    if (value.trim().replace(/^#/, "").length === 6) applyHex(value);
  };

  const keyColorRail = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const key = event.key;
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
    event.preventDefault();
    const step = key === "ArrowUp" || key === "ArrowRight" ? 1 : -1;
    if (mode === "wheel") {
      setThirdChannel(key === "Home" ? 0 : key === "End" ? 1 : clamp(pickerThirdChannel + step * 0.01));
    } else {
      setHueValue(key === "Home" ? 0 : key === "End" ? 359 : formatHue(hue) + step);
    }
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
    commitRgb(nextRgb, result.hue ?? hue);
    setSearchResult(result);
    setSearchMessage("");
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
    mode === "wheel" ? (1 - pickerThirdChannel) * 100 : hueRailPosition(hue);

  const palette = harmonyColors(rgb, HARMONIES[harmony].offsets);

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
                onChange={(event) => {
                  setColorQuery(event.target.value);
                  setSearchResult(null);
                  setSearchMessage("");
                }}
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

          {(displayedSearchResult || displayedSearchMessage) && (
            <div className={`color-search-feedback ${displayedSearchResult ? "success" : "empty"}`} aria-live="polite">
              {displayedSearchResult ? (
                <>
                  <span className="search-swatch" style={{ background: displayedSearchResult.hex }} />
                  <div className="search-result-name">
                    <strong>{displayedSearchResult.name}</strong>
                    <small>{displayedSearchResult.source}</small>
                  </div>
                  <div><span>色相区间</span><b>{displayedSearchResult.range ? `${displayedSearchResult.range[0]}°—${displayedSearchResult.range[1]}°` : "无色相"}</b></div>
                  <div><span>定位色值</span><b>{displayedSearchResult.hex}{displayedSearchResult.hue === null ? "" : ` · H ${formatHue(displayedSearchResult.hue)}°`}</b></div>
                  <div><span>名称匹配</span><b>{displayedSearchResult.match}</b></div>
                </>
              ) : (
                <p>{displayedSearchMessage}</p>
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
                    onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && updateWheel(event)}
                    onLostPointerCapture={() => setDragStart(null)}
                    style={{ "--wheel-shade": 1 - pickerThirdChannel } as React.CSSProperties}
                  >
                    {showGrid && <div className="wheel-guides" aria-hidden="true" />}
                    <span className="picker-cursor" style={wheelPointer} />
                  </div>
                ) : (
                  <div
                    aria-label={mode === "hsl" ? "HSL 饱和度与明度面板" : "HSV 饱和度与亮度面板"}
                    className={`color-square ${mode}`}
                    onPointerDown={(event) => beginPointer(event, updateSquare)}
                    onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && updateSquare(event)}
                    onLostPointerCapture={() => setDragStart(null)}
                    style={{
                      background:
                        mode === "hsl"
                          ? `linear-gradient(to bottom, #fff 0%, transparent 50%, #000 100%), linear-gradient(to right, hsl(${hue} 0% 50%), hsl(${hue} 100% 50%))`
                          : `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hue} 100% 50%))`,
                    }}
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
                  aria-valuemin={0}
                  aria-valuemax={mode === "wheel" ? 100 : 359}
                  aria-valuenow={mode === "wheel" ? Math.round(pickerThirdChannel * 100) : formatHue(hue)}
                  aria-valuetext={mode === "wheel" ? `${Math.round(pickerThirdChannel * 100)}%` : `${formatHue(hue)}°`}
                  className={`color-rail ${mode === "wheel" ? "value-rail" : "hue-rail"}`}
                  onPointerDown={(event) => beginPointer(event, updateRail)}
                  onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && updateRail(event)}
                  onLostPointerCapture={() => setDragStart(null)}
                  onKeyDown={keyColorRail}
                  role="slider"
                  style={mode === "wheel" ? { background: `linear-gradient(to bottom, ${rgbToHex(hsvToRgb({ h: hue, s: pickerSaturation, v: 1 }))}, #000)` } : undefined}
                  tabIndex={0}
                >
                  <span className="rail-cursor" style={{ top: `${railPointer}%` }} />
                  {showHueLabels && mode !== "wheel" && (
                    <div className="hue-range-labels" aria-hidden="true">
                      {hueRailLabels.map(({ name, range, position }) => (
                        <span key={`${name}-${position}`} title={`${range[0]}°—${range[1]}°`} style={{ top: `${position}%` }}>{name}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="axis-legend">
                <span>{mode === "wheel" ? "中心：低饱和度" : "← 低饱和度"}</span>
                <strong>{mode === "wheel" ? "圆周：高饱和度" : "高饱和度 →"}</strong>
              </div>
              {showHueLabels && mode !== "wheel" && (
                <ul className="mobile-hue-labels" aria-label="色相区间">
                  {[...hueFamilies].sort((a, b) => a.hue - b.hue).map(({ name, range, hue: referenceHue }) => (
                    <li key={name}><i style={{ background: `hsl(${referenceHue} 100% 50%)` }} />{name}<small>{range[0]}°—{range[1]}°</small></li>
                  ))}
                </ul>
              )}
            </div>

            <aside className="inspector" aria-label="颜色详情">
              <div className="swatch-comparison">
                <div><span style={{ background: previousHex }} /><small>上一个</small></div>
                <div><span style={{ background: hex }} /><small>当前</small></div>
              </div>

              <div className="name-card">
                <div className="name-card-topline">
                  <span>{library === "chinese" ? "日常通用名" : `国际色名 · ${deferredHex}`}</span>
                  <div className="library-switch">
                    <button aria-pressed={library === "chinese"} className={library === "chinese" ? "active" : ""} onClick={() => setLibrary("chinese")} type="button">中文</button>
                    <button aria-pressed={library === "international"} className={library === "international" ? "active" : ""} onClick={() => setLibrary("international")} type="button">国际</button>
                  </div>
                </div>
                <h3>{library === "chinese" ? commonColorName(hex) : matches[0]?.name ?? "暂无接近色名"}</h3>
                <div className="match-meta">
                  <span className="match-color" style={{ background: hex }} />
                  <code>{hex}</code>
                  <span>当前颜色</span>
                </div>
                <div className="match-candidates">
                  <span>{library === "chinese" ? "接近的中国传统色" : "匹配色样"} · {deferredHex}</span>
                  {matches.slice(0, firstCandidateCount).map((match, index) => (
                    <button className="match-candidate" disabled={matchesPending} key={`${match.name}-${match.hex}-${index}`} onClick={() => applyHex(match.hex)} type="button">
                      <i className="match-color" style={{ background: match.hex }} />
                      <strong>{match.name}</strong>
                      <code>{match.hex}</code>
                      <small>ΔE00 {formatDeltaE(match.deltaE)}</small>
                    </button>
                  ))}
                  {!matches.length && <div>暂无足够接近的色名</div>}
                </div>
                <p>{matchesPending ? (dragStart ? "松开后更新候选色，ΔE00 对应上方色值。" : "正在更新候选色，ΔE00 对应上方色值。") : "ΔE00 越小，候选色越接近当前颜色。"}</p>
              </div>

              <div className="channel-list">
                <label>
                  <span>H</span>
                  <input max="359" min="0" onChange={(event) => setHueValue(Number(event.target.value))} type="range" value={formatHue(hue)} />
                  <output>{formatHue(hue)}°</output>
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
                <input aria-invalid={hexInvalid} aria-describedby={hexInvalid || hexPending ? "hex-message" : undefined} id="hex-input"
                  onChange={(event) => editHex(event.target.value)}
                  onBlur={() => { if (!hexInvalid) applyHex(hexDraft); }}
                  onKeyDown={(event) => { if (event.key === "Enter" && !hexInvalid) applyHex(hexDraft); }}
                  spellCheck="false" value={hexDraft} />
                <button disabled={hexInvalid || hexPending} onClick={copyHex} type="button">{copied ? "已复制" : "复制"}</button>
              </div>
              {hexInvalid && <p className="hex-error" id="hex-message" role="status">请输入 3 位或 6 位 HEX 色值。当前颜色仍为 {hex}。</p>}
              {hexPending && <p className="hex-help" id="hex-message">按 Enter 应用简写色值，或继续输入六位色值。</p>}
              <div className="numeric-row">
                <span>RGB</span>
                <code>{Math.round(rgb.r)}, {Math.round(rgb.g)}, {Math.round(rgb.b)}</code>
                <span>{mode === "hsl" ? "HSL" : "HSV"}</span>
                <code>
                  {colorHsv.s === 0 ? "无色相" : `${formatHue(detail.h)}°`}, {Math.round(detail.s * 100)}%, {Math.round(("l" in detail ? detail.l : detail.v) * 100)}%
                </code>
              </div>

              {matches.length > firstCandidateCount && <div className="nearby-names">
                <span>其他接近名称</span>
                {matches.slice(firstCandidateCount).map((match, index) => (
                  <button disabled={matchesPending} key={`${match.name}-${match.hex}-${index}`} onClick={() => applyHex(match.hex)} type="button">
                    <i style={{ background: match.hex }} />
                    <b>{match.name}</b>
                    <code>{match.hex}</code>
                    <small>ΔE00 {formatDeltaE(match.deltaE)}</small>
                  </button>
                ))}
              </div>}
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
              onInput={(event) => applyHex(event.currentTarget.value)}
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
              {colorHsv.s !== 0 && palette.map(({ hue: colorHue }) => {
                const point = pointForHue(colorHue, 78);
                return <line className="harmony-line" key={`line-${colorHue}`} x1="160" x2={point.x} y1="160" y2={point.y} />;
              })}
              {colorHsv.s !== 0 && palette.map(({ hue: colorHue, hex: color }) => {
                const point = pointForHue(colorHue, 78);
                return <circle className="harmony-point" cx={point.x} cy={point.y} fill={color} key={`point-${colorHue}`} r="18" />;
              })}
              <circle cx="160" cy="160" fill={hex} r="34" />
              <circle className="center-outline" cx="160" cy="160" r="34" />
            </svg>
          </div>
          <div className="theory-copy">
            <div className="harmony-tabs">
              {(Object.keys(HARMONIES) as Harmony[]).map((key) => (
                <button aria-pressed={harmony === key} className={harmony === key ? "active" : ""} key={key} onClick={() => setHarmony(key)} type="button">
                  {HARMONIES[key].label}
                </button>
              ))}
            </div>
            <p className="harmony-note">{colorHsv.s === 0
              ? "当前颜色无色相，旋转色相后仍是同一个灰阶色。"
              : HARMONIES[harmony].note}</p>
            <div className="palette-strip">
              {palette.map(({ hue: colorHue, hex: color, base }) => (
                <button key={colorHue} onClick={() => applyHex(color)} style={{ background: color }} type="button">
                  <span>{base ? "基准色 " : ""}{color}</span>
                </button>
              ))}
            </div>
            <div className="theory-facts">
              <div><span>基准色相</span><strong>{colorHsv.s === 0 ? "无色相" : `${formatHue(colorHsv.h)}°`}</strong></div>
              <div><span>配色数量</span><strong>{new Set(palette.map(({ hex: color }) => color)).size}</strong></div>
              <div><span>计算模型</span><strong>sRGB / HSL</strong></div>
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
