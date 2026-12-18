import assert from "node:assert/strict";
import test from "node:test";
import {
  commonColorName, familyForHue, formatHue, harmonyColors, hexToRgb, hueFamilies,
  hueInRange, nearestNames, rgbToHex, rgbToHsl, rgbToHsv, hslToRgb, hsvToRgb, searchColorName,
} from "../src/color.ts";

test("common names distinguish gold, yellow-green, undertones and neutral grays", () => {
  const examples = {
    "#FFD700": "金色", "#FFB000": "黄橙色", "#FFFF00": "黄色", "#CCFF00": "黄绿色",
    "#00FF80": "青绿色", "#0000FF": "蓝色", "#1A2B64": "深蓝色", "#FF00FF": "品红",
    "#D1CFBF": "浅米灰", "#A0A0A0": "中灰", "#A1A1A1": "中灰", "#F2F2F2": "灰白色",
    "#000000": "黑色", "#FFFFFF": "白色",
  };
  for (const [hex, name] of Object.entries(examples)) assert.equal(commonColorName(hex), name, hex);
});

test("hue ranges cover the circle once and each search reference stays in its family", () => {
  for (let hue = 0; hue < 360; hue += 1) {
    assert.equal(hueFamilies.filter(({ range }) => hueInRange(hue, range)).length, 1, `H ${hue}`);
  }
  for (const { hue, name, range } of hueFamilies) {
    assert.equal(familyForHue(hue).name, name);
    const result = searchColorName(name);
    assert.equal(result.name, name);
    assert.ok(hueInRange(result.hue, range), name);
    assert.equal(commonColorName(result.hex), name);
  }
  assert.equal(formatHue(359.9), 0);
});

test("name search keeps exact color values and explains different kinds of matches", () => {
  for (const [name, hex] of [
    ["金色", "#FFD700"], ["Ｇｏｌｄ", "#FFD700"], ["金", "#FFD700"], ["蓝色", "#0000FF"],
    ["黛蓝", "#2A3C5C"], ["Navy", "#000080"], ["pink", "#FFC0CB"], ["lime", "#00FF00"],
    ["green", "#008000"], ["skyblue", "#87CEEB"],
  ]) assert.equal(searchColorName(name)?.hex, hex, name);
  assert.equal(searchColorName("金色").match, "精确名称");
  assert.equal(searchColorName("金").match, "别名");
  assert.equal(searchColorName("金黄").source, "中国传统色库");
  assert.equal(searchColorName("金黄").hex, "#F26B1F");
  assert.equal(searchColorName("atlantic nav").match, "部分匹配");
  assert.equal(searchColorName("白色").hue, null);
  assert.equal(searchColorName("白色").range, null);
  assert.equal(searchColorName("rgbxyz"), null);
  assert.equal(searchColorName("x"), null);
});

test("candidate HEX values own their CIEDE2000 distances", () => {
  const firstGold = nearestNames("#FFD700", "chinese")[0];
  assert.deepEqual(firstGold, { name: "明黄", hex: "#FFD700", deltaE: 0 });
  const beige = nearestNames("#D1CFBF", "chinese");
  assert.ok(beige.length > 0);
  assert.ok(beige.every(({ name, deltaE }) => name !== "藕荷" && deltaE <= 10));
  assert.ok(beige.every(({ deltaE }, index) => index === 0 || deltaE >= beige[index - 1].deltaE));
  assert.equal(nearestNames("#0000FF", "international")[0].deltaE, 0);
});

test("HEX parsing, model round trips and palettes preserve the current color", () => {
  assert.equal(rgbToHex(hexToRgb(" ff0 ")), "#FFFF00");
  assert.equal(hexToRgb("#ZZZZZZ"), null);
  assert.equal(hexToRgb("#1234"), null);
  for (const rgb of [{ r: 209, g: 207, b: 191 }, { r: 255, g: 215, b: 0 }, { r: 0, g: 0, b: 255 }]) {
    assert.equal(rgbToHex(hslToRgb(rgbToHsl(rgb))), rgbToHex(rgb));
    assert.equal(rgbToHex(hsvToRgb(rgbToHsv(rgb))), rgbToHex(rgb));
  }
  assert.deepEqual(harmonyColors(hexToRgb("#0000FF"), [0, 180]), [
    { hue: 240, hex: "#0000FF", base: true },
    { hue: 60, hex: "#FFFF00", base: false },
  ]);
  assert.ok(harmonyColors(hexToRgb("#A0A0A0"), [0, 120, 240]).every(({ hex }) => hex === "#A0A0A0"));
});
