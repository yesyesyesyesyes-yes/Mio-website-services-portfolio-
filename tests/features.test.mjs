/* Tests for the three developer tools added in this phase.

   They import the same modules the browser pages import, so a green run here
   describes the code a visitor actually executes. No DOM: these cover the
   parsing, matching and colour maths, which is where the defects live. */

import test from "node:test";
import assert from "node:assert/strict";

import * as json from "../demos/json-workbench/logic.mjs";
import * as regex from "../demos/regex-playground/logic.mjs";
import * as palette from "../demos/palette-architect/logic.mjs";

/* --------------------------------------------------------------------------
   JSON workbench
   -------------------------------------------------------------------------- */

test("json: formats with the requested indent", () => {
  const result = json.formatJson('{"a":1,"b":[2,3]}', { indent: 2 });
  assert.ok(result.ok);
  assert.equal(result.output, '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}');
  assert.equal(json.formatJson('{"a":1}', { indent: "tab" }).output, '{\n\t"a": 1\n}');
});

test("json: sort keys is recursive and leaves arrays in order", () => {
  const result = json.formatJson('{"b":1,"a":{"d":[3,1,2],"c":2}}', { indent: 0, sort: true });
  // indent 0 still neat-prints in JSON.stringify, so compare the structure.
  assert.deepEqual(Object.keys(JSON.parse(result.output)), ["a", "b"]);
  assert.deepEqual(Object.keys(JSON.parse(result.output).a), ["c", "d"]);
  assert.deepEqual(JSON.parse(result.output).a.d, [3, 1, 2]);
});

test("json: minify removes all insignificant whitespace", () => {
  const result = json.minifyJson('{\n  "a" : [1, 2]\n}');
  assert.ok(result.ok);
  assert.equal(result.output, '{"a":[1,2]}');
});

test("json: empty input is reported, not thrown", () => {
  const result = json.parseInput("   \n ");
  assert.equal(result.ok, false);
  assert.match(result.error.message, /Nothing to parse/i);
});

test("json: a syntax error carries a line and a column", () => {
  const result = json.parseInput('{\n  "a": 1,\n  "b": ,\n}');
  assert.equal(result.ok, false);
  assert.equal(result.error.line, 3);
  assert.ok(result.error.column > 0);
  assert.ok(!/ at position \d+/.test(result.error.message), "position boilerplate should be stripped");
});

test("json: truncated input gets a human message", () => {
  const result = json.parseInput('{"a": [1, 2');
  assert.equal(result.ok, false);
  assert.ok(result.error.message.length > 0);
  assert.equal(result.ok, false);
});

test("json: stats count keys, nodes and depth without recursion", () => {
  const value = { a: [1, { b: 2 }], c: null };
  const stats = json.statsOf(value);
  assert.equal(stats.object, 2);
  assert.equal(stats.array, 1);
  assert.equal(stats.keys, 3); // a, c, b
  assert.equal(stats.null, 1); // the counter is keyed by type name
  assert.equal(stats.depth, 4);
  assert.equal(stats.nodes, 6); // root, a, c, [0], [1], b — every value counts once

  // Deep nesting must not blow the call stack.
  let deep = 1;
  for (let i = 0; i < 4000; i += 1) deep = [deep];
  assert.equal(json.statsOf(deep).depth, 4001);
});

test("json: byteLength counts UTF-8 bytes", () => {
  assert.equal(json.byteLength("café"), 5);
  assert.equal(json.byteLength("日本"), 6);
});

test("json: paths address objects, arrays and quoted keys", () => {
  const value = { a: { b: [{ c: 7 }] }, "odd key": true };
  assert.equal(json.queryPath(value, "a.b[0].c").value, 7);
  assert.equal(json.queryPath(value, "$.a.b[0].c").value, 7);
  assert.equal(json.queryPath(value, '["odd key"]').value, true);
  assert.equal(json.queryPath(value, "").value, value);
});

test("json: a missing path explains itself instead of throwing", () => {
  const value = { a: { b: 1 }, list: [1] };
  const missingKey = json.queryPath(value, "a.zzz");
  assert.equal(missingKey.found, false);
  assert.equal(missingKey.missingAt, ".zzz");

  const missingIndex = json.queryPath(value, "list[3]");
  assert.equal(missingIndex.found, false);
  assert.match(missingIndex.reason, /Only 1 item/);

  const wrongShape = json.queryPath(value, "a[0]");
  assert.equal(wrongShape.found, false);
  assert.match(wrongShape.reason, /not an array/);
});

test("json: malformed paths are rejected", () => {
  assert.equal(json.parsePath("a[0").ok, false);
  assert.equal(json.parsePath("a[]").ok, false);
  assert.equal(json.parsePath("a[b]").ok, false);
});

test("json: CSV quotes commas, quotes and newlines", () => {
  const result = json.toCsv([
    { name: 'A, B', note: 'say "hi"' },
    { name: "C", note: "line\nbreak" },
  ]);
  assert.ok(result.ok);
  assert.equal(result.columns, 2);
  assert.equal(result.rows, 2);
  assert.ok(result.output.startsWith('name,note\r\n"A, B","say ""hi"""'));
  assert.ok(result.output.includes('"line\nbreak"'));
});

test("json: CSV fills gaps and refuses nested values", () => {
  const sparse = json.toCsv([{ a: 1 }, { b: 2 }]);
  assert.equal(sparse.output, "a,b\r\n1,\r\n,2");

  const nested = json.toCsv([{ a: { b: 1 } }]);
  assert.equal(nested.ok, false);
  assert.match(nested.error, /nested/);

  assert.equal(json.toCsv([]).ok, false);
  assert.equal(json.toCsv([1, 2]).output, "1\r\n2");
});

test("json: sorting keeps a __proto__ key without polluting the prototype", () => {
  const result = json.formatJson('{"__proto__":{"polluted":true},"a":1}', { indent: 0, sort: true });
  assert.ok(result.ok);
  const parsed = JSON.parse(result.output);
  assert.ok(Object.prototype.hasOwnProperty.call(parsed, "__proto__"), "the key must survive sorting");
  assert.equal({}.polluted, undefined, "Object.prototype must stay clean");
  assert.equal(Object.keys(parsed).sort().join(","), "__proto__,a");
});

test("json: unsafe integers are reported after parsing", () => {
  assert.deepEqual(json.findUnsafeNumbers({ id: 12345678901234567890, ok: 42 }), [12345678901234567000]);
  assert.deepEqual(json.findUnsafeNumbers({ nested: [{ big: -90071992547409930 }] }).length, 1);
  assert.deepEqual(json.findUnsafeNumbers({ text: "12345678901234567890" }), [], "strings are not numbers");
  assert.deepEqual(json.findUnsafeNumbers({ safe: Number.MAX_SAFE_INTEGER }), []);
});

test("json: previewOf shortens long strings and describes containers", () => {
  assert.equal(json.previewOf("x".repeat(80), 10), JSON.stringify(`${"x".repeat(10)}…`));
  assert.equal(json.previewOf([1, 2]), "array (2)");
  assert.equal(json.previewOf({ a: 1 }), "object (1)");
  assert.equal(json.previewOf(12), "12");
});

/* --------------------------------------------------------------------------
   Regex playground
   -------------------------------------------------------------------------- */

test("regex: finds every match with its offsets and groups", () => {
  const result = regex.runRegex("(\\d{4})-(\\d{2})", "g", "2026-12 then 2027-01");
  assert.ok(result.ok);
  assert.equal(result.matches.length, 2);
  assert.equal(result.matches[0].index, 0);
  assert.equal(result.matches[0].end, 7);
  assert.deepEqual(result.matches[0].groups.map(group => group.value), ["2026", "12"]);
  assert.equal(result.matches[1].index, 13);
});

test("regex: without g only the first match survives the run", () => {
  const result = regex.runRegex("a", "i", "A a a");
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].value, "A");
});

test("regex: zero-length patterns advance instead of looping", () => {
  const result = regex.runRegex("a*", "g", "bbb");
  assert.ok(result.ok);
  assert.ok(result.matches.length >= 4, `expected progress, got ${result.matches.length}`);
  assert.ok(result.matches.every(match => match.value === ""));
  assert.ok(result.matches.at(-1).index <= 3);
});

test("regex: the match cap reports truncation", () => {
  const result = regex.runRegex("a", "g", "a".repeat(900), { maxMatches: 10 });
  assert.equal(result.matches.length, 10);
  assert.equal(result.truncated, true);

  const clean = regex.runRegex("a", "g", "aaa", { maxMatches: 10 });
  assert.equal(clean.truncated, false);
});

test("regex: an invalid pattern returns a readable error", () => {
  const result = regex.runRegex("(", "", "text");
  assert.equal(result.ok, false);
  assert.ok(result.error.length > 0);
  assert.ok(!result.error.startsWith("Invalid regular expression"));
});

test("regex: flags are normalised and unknown flags dropped", () => {
  assert.equal(regex.normalizeFlags("igig"), "gi");
  assert.equal(regex.normalizeFlags("xgi"), "gi");
  assert.equal(regex.normalizeFlags(""), "");
});

test("regex: an over-long subject is refused, not attempted", () => {
  const result = regex.runRegex("a", "g", "a".repeat(regex.MAX_TEXT + 1));
  assert.equal(result.ok, false);
  assert.match(result.error, /characters/);
});

test("regex: highlight segments rebuild the original text", () => {
  const text = "one two three";
  const matches = regex.runRegex("t\\w+", "g", text).matches;
  const segments = regex.highlightSegments(text, matches);
  assert.equal(segments.map(segment => segment.text).join(""), text);
  assert.equal(segments.filter(segment => segment.match).map(segment => segment.text).join("|"), "two|three");
});

test("regex: highlight ignores zero-length matches without adding gaps", () => {
  const text = "ab";
  const matches = regex.runRegex("\\b", "g", text).matches;
  const segments = regex.highlightSegments(text, matches);
  assert.equal(segments.map(segment => segment.text).join(""), text);
  assert.equal(segments.some(segment => segment.match), false);
});

test("regex: replacement respects groups and the g flag", () => {
  const all = regex.replacePreview("(\\d{4})-(\\d{2})", "g", "2026-12 2027-01", "$2/$1");
  assert.equal(all.output, "12/2026 01/2027");
  assert.equal(all.count, 2);

  const first = regex.replacePreview("(\\d{4})-(\\d{2})", "", "2026-12 2027-01", "$2/$1");
  assert.equal(first.output, "12/2026 2027-01");
  assert.equal(first.count, 1);
});

test("regex: a literal dollar can be escaped for a replacement", () => {
  assert.equal(regex.escapeDollars("$1,299"), "$$1,299");
  assert.equal("x".replace(/x/, regex.escapeDollars("$9")), "$9");
});

test("regex: every preset compiles and matches its own sample", () => {
  for (const preset of regex.PRESETS) {
    const built = regex.buildRegex(preset.pattern, preset.flags);
    assert.ok(built.ok, `${preset.id} does not compile: ${built.error || ""}`);
    const result = regex.runRegex(preset.pattern, preset.flags, preset.sample);
    assert.ok(result.ok, `${preset.id} failed to run`);
    assert.ok(result.matches.length > 0, `${preset.id} matched nothing in its own sample`);
  }
});

test("regex: escapeRegex neutralises metacharacters", () => {
  const escaped = regex.escapeRegex("a+b(c)");
  assert.equal(new RegExp(escaped).test("a+b(c)"), true);
  assert.equal(new RegExp(escaped).test("aab(c)"), false);
});

/* --------------------------------------------------------------------------
   Palette architect
   -------------------------------------------------------------------------- */

test("palette: parses hex in three notations and rgb()", () => {
  assert.deepEqual(palette.parseColor("#a78bfa"), { r: 167, g: 139, b: 250 });
  assert.deepEqual(palette.parseColor("abc"), { r: 170, g: 187, b: 204 });
  assert.deepEqual(palette.parseColor("rgb(255, 0, 12)"), { r: 255, g: 0, b: 12 });
  assert.deepEqual(palette.parseColor("rgb(255 0 12)"), { r: 255, g: 0, b: 12 });
  assert.deepEqual(palette.parseColor("White"), { r: 255, g: 255, b: 255 });
});

test("palette: rejects text that is not a colour", () => {
  for (const input of ["", "nope", "#12", "#12345", "rgb(1,2)", "rgb(a,2,3)"]) {
    assert.equal(palette.parseColor(input), null, `${input} should not parse`);
  }
});

test("palette: hex and hsl round-trip", () => {
  for (const hex of ["#000000", "#ffffff", "#a78bfa", "#1f2937", "#e11d48"]) {
    const rgb = palette.parseColor(hex);
    assert.equal(palette.toHex(rgb), hex);
    assert.equal(palette.toHex(palette.hslToRgb(palette.rgbToHsl(rgb))), hex, `${hex} hsl round-trip`);
  }
});

test("palette: contrast matches the WCAG reference values", () => {
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 0, g: 0, b: 0 };
  assert.equal(palette.contrastRatio(white, black), 21);
  assert.equal(palette.contrastRatio(white, white), 1);
  // #767676 on white is the canonical 4.54:1 example from the WCAG docs.
  assert.equal(palette.contrastRatio(palette.parseColor("#767676"), white), 4.54);
  assert.equal(palette.contrastRatio(black, white), palette.contrastRatio(white, black));
});

test("palette: contrast levels reflect AA, AAA and the large-text exception", () => {
  assert.equal(palette.contrastLevel(21).label, "AAA");
  assert.equal(palette.contrastLevel(4.5).label, "AA");
  assert.equal(palette.contrastLevel(4.49).label, "AA large");
  assert.equal(palette.contrastLevel(3).label, "AA large");
  assert.equal(palette.contrastLevel(2.9).label, "Fail");
});

test("palette: readableTextOn picks the higher-contrast ink", () => {
  assert.equal(palette.readableTextOn({ r: 10, g: 10, b: 10 }), "#ffffff");
  assert.equal(palette.readableTextOn({ r: 250, g: 250, b: 250 }), "#000000");
});

test("palette: every scheme returns five valid swatches", () => {
  for (const scheme of palette.SCHEMES) {
    const result = palette.buildPalette("#a78bfa", scheme.id);
    assert.ok(result.ok, `${scheme.id} failed`);
    assert.equal(result.colors.length, 5);
    for (const color of result.colors) {
      assert.match(color.hex, /^#[0-9a-f]{6}$/);
      assert.ok(color.onWhite >= 1 && color.onWhite <= 21);
      assert.ok(color.onBlack >= 1 && color.onBlack <= 21);
    }
  }
});

test("palette: an unknown scheme falls back rather than throwing", () => {
  const result = palette.buildPalette("#a78bfa", "does-not-exist");
  assert.ok(result.ok);
  assert.equal(result.colors.length, 5);
});

test("palette: black and white bases stay inside the gamut", () => {
  for (const base of ["#000000", "#ffffff"]) {
    const result = palette.buildPalette(base, "triadic");
    assert.ok(result.ok);
    for (const color of result.colors) {
      assert.ok(color.rgb.r >= 0 && color.rgb.r <= 255);
      assert.ok(color.rgb.g >= 0 && color.rgb.g <= 255);
      assert.ok(color.rgb.b >= 0 && color.rgb.b <= 255);
    }
  }
  // A zero-saturation base has no hue to rotate; it must still produce five
  // distinct-ish greys rather than NaN.
  const grey = palette.buildPalette("#808080", "analogous");
  assert.ok(grey.colors.every(color => /^#[0-9a-f]{6}$/.test(color.hex)));
});

test("palette: a bad base is reported, not thrown", () => {
  const result = palette.buildPalette("not-a-colour", "analogous");
  assert.equal(result.ok, false);
  assert.equal(palette.shadeRamp("nope").ok, false);
});

test("palette: the shade ramp is nine ordered steps", () => {
  const ramp = palette.shadeRamp("#a78bfa");
  assert.ok(ramp.ok);
  assert.equal(ramp.steps.length, 9);
  const luminances = ramp.steps.map(step => palette.relativeLuminance(palette.parseColor(step.hex)));
  for (let i = 1; i < luminances.length; i += 1) {
    assert.ok(luminances[i] < luminances[i - 1], "the ramp must get darker");
  }
});

test("palette: the HSL readout rounds once, for display", () => {
  assert.equal(palette.hslText({ h: 262.34, s: 83.25, l: 76.31 }), "262° 83.3% 76.3%");
  assert.equal(palette.hslText({ h: 360.1, s: 0, l: 0 }), "0° 0% 0%");
});

test("palette: CSS export is valid custom properties", () => {
  const result = palette.buildPalette("#a78bfa", "monochrome");
  const css = palette.toCssVariables(result.colors);
  assert.match(css, /^:root \{\n/);
  assert.match(css, /--palette-1: #[0-9a-f]{6};/);
  assert.match(css, /--palette-5: #[0-9a-f]{6};/);
  assert.match(css, /\}$/);

  const summary = palette.describePalette(result, "Monochrome");
  assert.match(summary, /#a78bfa/i);
  assert.match(summary, /of 5 swatches/);
});
