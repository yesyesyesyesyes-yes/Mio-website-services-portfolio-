/* The background. Nothing outside #cosmos is touched.

   It picks a star count from a few device signals, downgrades itself if the
   first couple of seconds are choppy, pauses when the tab is hidden, and adds
   a slight pointer parallax on the high tier. The only continuous work is the
   parallax easing, which stops as soon as it settles. */
(() => {
  "use strict";
  const cosmos = document.getElementById("cosmos");
  if (!cosmos) return;

  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TIERS = ["low", "medium", "high"];

  /* ---------- tier selection (several signals; none trusted alone) ---------- */
  function detectTier() {
    const forced = new URLSearchParams(location.search).get("cosmos");
    if (TIERS.includes(forced)) return forced;
    try {
      const saved = sessionStorage.getItem("mio-cosmos-tier");
      if (TIERS.includes(saved)) return saved;
    } catch (_) {}

    const nav = navigator;
    const conn = nav.connection || {};
    const mem = nav.deviceMemory;            // undefined on Safari/Firefox
    const cores = nav.hardwareConcurrency;   // may be clamped/undefined
    const coarse = matchMedia("(pointer: coarse)").matches;
    const smallScreen = Math.min(screen.width, screen.height) < 600;

    if (conn.saveData || /2g/.test(conn.effectiveType || "")) return "low";
    let tier = 2;
    if (coarse || smallScreen) tier = Math.min(tier, 1);
    if (mem && mem <= 4) tier = Math.min(tier, 0);
    else if (mem && mem <= 6) tier = Math.min(tier, 1);
    if (cores && cores <= 4) tier = Math.min(tier, 0);
    return TIERS[tier];
  }

  let tier = detectTier();
  const forcedByUrl = TIERS.includes(new URLSearchParams(location.search).get("cosmos"));

  /* ---------- deterministic star field ---------- */
  function rng(seed) {                       // mulberry32
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = r => (r() + r() + r() + r() - 2) / 2;   // roughly -1..1, bell-shaped
  const PALETTE = [[244, 241, 255], [214, 204, 255], [186, 200, 255], [255, 236, 244], [150, 215, 245]];
  const WEIGHTS = [.46, .26, .16, .08, .04];
  function pickColor(r) {
    let x = r(), i = 0;
    while (i < WEIGHTS.length - 1 && x > WEIGHTS[i]) { x -= WEIGHTS[i]; i++; }
    return PALETTE[i];
  }

  const COUNTS = {
    //            far  mid  dust bright
    high:   [110, 50, 26, 16],
    medium: [64, 28, 0, 9],
    low:    [34, 14, 0, 5]
  };

  function shadowField(count, seed, opts) {
    const r = rng(seed);
    const clusters = Array.from({ length: opts.clusters || 0 }, () => ({ x: 8 + r() * 84, y: 8 + r() * 84, s: 3 + r() * 5 }));
    const out = [];
    for (let i = 0; i < count; i++) {
      let x, y;
      if (clusters.length && r() < .28) {
        const c = clusters[(r() * clusters.length) | 0];
        x = c.x + gauss(r) * c.s * 1.6; y = c.y + gauss(r) * c.s;
      } else { x = r() * 100; y = r() * (opts.yMax || 100); }
      const [R, G, B] = pickColor(r);
      const a = (opts.a0 + r() * (opts.a1 - opts.a0)).toFixed(2);
      const spread = r() < opts.big ? opts.spread : 0;
      out.push(`${x.toFixed(2)}vw ${y.toFixed(2)}vh 0 ${spread}px rgba(${R},${G},${B},${a})`);
    }
    return out.join(",");
  }

  function build() {
    const mobile = innerWidth <= 760;
    const k = mobile ? .6 : 1;               // fewer stars on narrow screens
    const [nFar, nMid, nDust, nBright] = COUNTS[tier].map(n => Math.round(n * k));
    const set = (key, css) => { const el = cosmos.querySelector(`[data-stars="${key}"]`); if (el) el.style.boxShadow = css; };

    set("far",  shadowField(nFar, 101, { a0: .22, a1: .6,  big: 0,   spread: 0,  clusters: 4 }));
    set("mid",  shadowField(nMid, 202, { a0: .4,  a1: .85, big: .3,  spread: .5, clusters: 2 }));
    if (nDust) set("dust", shadowField(nDust, 303, { a0: .25, a1: .6, big: .5, spread: 1, yMax: 112 }));

    const host = cosmos.querySelector('[data-stars="bright"]');
    if (host && nBright) {
      const r = rng(404), frag = document.createDocumentFragment();
      for (let i = 0; i < nBright; i++) {
        const s = document.createElement("i");
        const size = 1.6 + r() * 1.8;
        s.className = "cosmos__star" + (i % 5 === 2 && tier !== "low" ? " cosmos__star--cross" : "");
        s.style.cssText = `left:${(r() * 100).toFixed(2)}%;top:${(r() * 100).toFixed(2)}%;` +
          `--s:${size.toFixed(1)}px;--o:${(.55 + r() * .4).toFixed(2)};--d:${(5 + r() * 9).toFixed(1)}s;--t:-${(r() * 14).toFixed(1)}s`;
        frag.append(s);
      }
      host.replaceChildren(frag);
    }
  }

  function apply() {
    cosmos.dataset.tier = tier;
    cosmos.dataset.motion = reduced ? "off" : "on";
    build();
  }
  apply();

  /* ---------- short frame probe: downgrade only, never upgrade ---------- */
  function probe() {
    if (reduced || forcedByUrl || tier === "low") return;
    const samples = [];
    let last = 0, frames = 0;
    const tick = now => {
      if (document.hidden) return;           // abandon; do not penalise background tabs
      if (last) samples.push(now - last);
      last = now;
      if (++frames < 70) return requestAnimationFrame(tick);
      const body = samples.slice(10).sort((a, b) => a - b);
      const median = body[body.length >> 1] || 16;
      let next = tier;
      if (median > 33) next = "low";
      else if (median > 21) next = TIERS[Math.max(0, TIERS.indexOf(tier) - 1)];
      if (next !== tier) { tier = next; apply(); }
      try { sessionStorage.setItem("mio-cosmos-tier", tier); } catch (_) {}
    };
    // Wait for the page to settle so load-time work is not mistaken for a slow device.
    addEventListener("load", () => setTimeout(() => requestAnimationFrame(tick), 900), { once: true });
  }
  probe();

  /* ---------- pause when hidden ---------- */
  document.addEventListener("visibilitychange", () => {
    cosmos.dataset.paused = String(document.hidden);
  });

  /* ---------- restrained pointer parallax (high tier, fine pointers) ---------- */
  const canParallax = !reduced && matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (canParallax) {
    const planes = [...cosmos.querySelectorAll(".cosmos__plane")];
    const depth = { deep: 3, mid: 8, near: 14 };   // max px shift per plane
    const amps = planes.map(p => depth[[...p.classList].find(c => c.startsWith("cosmos__plane--")).slice(15)] || 0);
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;

    const step = () => {
      cx += (tx - cx) * .06; cy += (ty - cy) * .06;
      planes.forEach((p, i) => { p.style.transform = `translate3d(${(-cx * amps[i]).toFixed(2)}px,${(-cy * amps[i]).toFixed(2)}px,0)`; });
      raf = (Math.abs(tx - cx) + Math.abs(ty - cy) > .002 && !document.hidden) ? requestAnimationFrame(step) : 0;
    };
    addEventListener("pointermove", e => {
      if (tier !== "high" || e.pointerType === "touch") return;
      tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5;
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
  }
})();
