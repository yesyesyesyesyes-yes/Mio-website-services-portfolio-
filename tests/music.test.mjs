/* Music library model tests.

   The catalogue is data about other people's recordings, so the checks are
   mostly about honesty and integrity: every movement points at an https file on
   Wikimedia Commons with a licence named, every duration is a positive number,
   ids are unique, and the helper functions behave at the boundaries. */

import test from "node:test";
import assert from "node:assert/strict";

import * as music from "../demos/music/logic.mjs";

test("music: every recorded movement has a Commons file, a page and a licence", () => {
  assert.ok(music.CONCERTOS.length >= 7);
  for (const work of music.CONCERTOS) {
    assert.ok(work.composer && work.work, `${work.id} needs a composer and a title`);
    assert.ok(work.licence?.label, `${work.id} needs a licence label`);
    assert.ok(work.source, `${work.id} needs a source`);
    assert.ok(work.movements.length > 0);
    for (const movement of work.movements) {
      assert.match(movement.url, /^https:\/\/upload\.wikimedia\.org\//, `${movement.url} must be a Commons file`);
      assert.match(movement.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      assert.ok(Number.isFinite(movement.seconds) && movement.seconds > 30, `${movement.title} duration`);
      assert.ok(movement.title.length > 3);
    }
  }
});

test("music: movement and work ids are unique", () => {
  const workIds = music.CONCERTOS.map(work => work.id);
  assert.equal(new Set(workIds).size, workIds.length);

  const keys = music.catalogue().map(entry => entry.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(keys.length, music.CONCERTOS.reduce((n, w) => n + w.movements.length, 0) + music.SKETCHES.length);
});

test("music: only CC0, public domain and CC BY-SA recordings are included", () => {
  const allowed = [/^CC0/, /^Public domain$/, /^CC BY-SA/];
  for (const work of music.CONCERTOS) {
    assert.ok(allowed.some(pattern => pattern.test(work.licence.label)), `${work.id}: ${work.licence.label}`);
  }
});

test("music: formatTime handles zero, minutes and bad input", () => {
  assert.equal(music.formatTime(0), "0:00");
  assert.equal(music.formatTime(9.9), "0:09");
  assert.equal(music.formatTime(59), "0:59");
  assert.equal(music.formatTime(60), "1:00");
  assert.equal(music.formatTime(1127.6), "18:47");
  assert.equal(music.formatTime(NaN), "0:00");
  assert.equal(music.formatTime(-4), "0:00");
});

test("music: totalSeconds sums movements", () => {
  const work = music.CONCERTOS.find(item => item.id === "liszt-1");
  assert.equal(music.totalSeconds(work.movements), 300 + 229 + 217 + 226);
  assert.equal(music.totalSeconds([]), 0);
});

test("music: performerLine states when nobody is named", () => {
  const named = music.CONCERTOS.find(work => work.id === "liszt-1");
  assert.equal(music.performerLine(named), "Artur Rubinstein · Dallas Symphony Orchestra · cond. Antal Doráti");

  const anonymous = music.CONCERTOS.find(work => work.id === "rachmaninoff-2");
  assert.match(music.performerLine(anonymous), /not stated/);
});

test("music: workLabel appends the catalogue number only when there is one", () => {
  assert.equal(music.workLabel({ work: "Piano Concerto in A minor", catalogue: "Op. 16" }), "Piano Concerto in A minor, Op. 16");
  assert.equal(music.workLabel({ work: "Piano Concerto", catalogue: "" }), "Piano Concerto");
});

test("music: search covers composer, work, catalogue, performers and movement titles", () => {
  const byComposer = music.filterWorks(music.CONCERTOS, { query: "rachmaninoff" });
  assert.deepEqual(byComposer.map(work => work.id), ["rachmaninoff-2"]);

  const byCatalogue = music.filterWorks(music.CONCERTOS, { query: "op. 54" });
  assert.deepEqual(byCatalogue.map(work => work.id), ["schumann"]);

  const byPerformer = music.filterWorks(music.CONCERTOS, { query: "schnabel" });
  assert.deepEqual(byPerformer.map(work => work.id), ["mozart-27"]);

  const byMovement = music.filterWorks(music.CONCERTOS, { query: "larghetto" });
  assert.ok(byMovement.length >= 2, "Chopin and Mozart both have a Larghetto");

  assert.equal(music.filterWorks(music.CONCERTOS, { query: "   " }).length, music.CONCERTOS.length);
  assert.equal(music.filterWorks(music.CONCERTOS, { query: "zzzz" }).length, 0);
});

test("music: composer filter and search combine", () => {
  const onlyChopin = music.filterWorks(music.CONCERTOS, { composer: "Frédéric Chopin" });
  assert.deepEqual(onlyChopin.map(work => work.id), ["chopin-2"]);
  assert.equal(music.filterWorks(music.CONCERTOS, { composer: "Frédéric Chopin", query: "grieg" }).length, 0);
});

test("music: sketch search reads title, artist and album", () => {
  assert.equal(music.filterSketches(music.SKETCHES, "tape loop").length, 1);
  assert.equal(music.filterSketches(music.SKETCHES, "sena vey").length, 3);
  assert.equal(music.filterSketches(music.SKETCHES, "Two Rooms").length, 3);
  assert.equal(music.filterSketches(music.SKETCHES, "").length, music.SKETCHES.length);
});

test("music: composerNames is sorted and unique", () => {
  const names = music.composerNames();
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual([...names].sort((a, b) => a.localeCompare(b)), names);
});

test("music: nextKey wraps in both directions", () => {
  const entries = [{ key: "a" }, { key: "b" }, { key: "c" }];
  assert.equal(music.nextKey(entries, "a", 1), "b");
  assert.equal(music.nextKey(entries, "c", 1), "a");
  assert.equal(music.nextKey(entries, "a", -1), "c");
  assert.equal(music.nextKey(entries, "missing", 1), "a");
  assert.equal(music.nextKey([], "a", 1), null);
});

test("music: upcoming lists the next tracks and wraps to fill", () => {
  const entries = [{ key: "a" }, { key: "b" }, { key: "c" }];
  assert.deepEqual(music.upcoming(entries, "a", 2).map(e => e.key), ["b", "c"]);
  assert.deepEqual(music.upcoming(entries, "b", 3).map(e => e.key), ["c", "a", "b"]);
  assert.deepEqual(music.upcoming(entries, null, 2).map(e => e.key), ["a", "b"]);
});

test("music: sketch durations come from tempo and bars, not a hard-coded label", () => {
  for (const sketch of music.SKETCHES) {
    const expected = (sketch.bars * 4 * 60) / sketch.bpm;
    assert.equal(music.sketchSeconds(sketch), expected);
    assert.ok(expected > 5 && expected < 60);
  }
});

test("music: the catalogue exposes every movement with its work context", () => {
  const entries = music.catalogue();
  const liszt = entries.filter(entry => entry.workId === "liszt-1");
  assert.equal(liszt.length, 4);
  assert.equal(liszt[0].groupMeta, "Franz Liszt");
  assert.match(liszt[0].groupTitle, /S\. 124/);
  assert.equal(liszt[3].trackNumber, 4);
  assert.equal(liszt[3].trackCount, 4);
  assert.ok(entries.filter(entry => entry.kind === "synth").every(entry => entry.url === null));
});

test("music: works deliberately left out link to a search, not to audio here", () => {
  assert.ok(music.ELSEWHERE.length >= 5);
  for (const item of music.ELSEWHERE) {
    const url = music.elsewhereUrl(item);
    assert.match(url, /^https:\/\/archive\.org\/search\?query=/);
    assert.equal(new URL(url).searchParams.get("query"), item.query);
  }
});
