/* Hero 3D stage — one faceted object, nothing more.
   The scene only loads when it can be shown well: WebGL present, a fine
   pointer, no reduced-motion preference, no Save-Data, a wide viewport, and a
   cosmos tier above "low". In every other case the CSS orb in the markup stays
   put, so the hero is never empty and nothing is downloaded for it.

   Scene budget: ~80 triangles, no textures loaded from the network (the glow
   is drawn into a canvas at runtime), no shadow maps, no post-processing,
   device pixel ratio capped at 1.75 (1.5 below 1200px). Rendering pauses when
   the card scrolls away, when the tab is hidden, and if the cosmos controller
   downgrades the device to the low tier. */
(() => {
  "use strict";

  const stage = document.querySelector("[data-hero-stage]");
  if (!stage) return;

  const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const connection = navigator.connection || {};

  function webglAvailable() {
    try {
      const probe = document.createElement("canvas");
      return Boolean(window.WebGLRenderingContext &&
        (probe.getContext("webgl2") || probe.getContext("webgl")));
    } catch (_) {
      return false;
    }
  }

  function allowed() {
    if (reduced.matches || connection.saveData) return false;
    if (!fine.matches) return false;
    if (window.innerWidth < 900) return false;
    const cosmos = document.getElementById("cosmos");
    if (cosmos && cosmos.dataset.tier === "low") return false;
    return webglAvailable();
  }

  if (!allowed()) return;

  let instance = null;
  let cancelled = false;
  let timer = 0;

  async function start() {
    let THREE;
    try {
      THREE = await import(THREE_URL);
    } catch (_) {
      return;                       // blocked network or old browser: CSS orb stays
    }
    if (cancelled || !stage.isConnected) return;
    try {
      instance = build(THREE);
    } catch (_) {
      instance = null;              // context or shader failure: CSS orb stays
    }
  }

  /* A deep link to another view never needs the library: wait for Home. */
  function homeVisible() {
    const page = document.querySelector('[data-page="home"]');
    return Boolean(page) && getComputedStyle(page).display !== "none";
  }

  function waitForHome() {
    if (!homeVisible()) return;
    window.removeEventListener("hashchange", waitForHome);
    timer = window.setTimeout(start, 160);
  }

  const schedule = () => {
    if (homeVisible()) {
      timer = window.setTimeout(start, 240);
      return;
    }
    window.addEventListener("hashchange", waitForHome);
  };

  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });

  window.addEventListener("pagehide", () => {
    cancelled = true;
    window.clearTimeout(timer);
    instance?.destroy();
    instance = null;
  }, { once: true });

  function build(THREE) {
    const canvas = document.createElement("canvas");
    canvas.className = "hero-stage__canvas";
    stage.append(canvas);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas, antialias: true, alpha: true, powerPreference: "high-performance"
      });
    } catch (_) {
      canvas.remove();
      return null;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);
    camera.position.set(0, 0, 5.6);

    const root = new THREE.Group();
    scene.add(root);

    /* Faceted shell: flat shading so each face catches the key light
       differently, which is what reads as depth at this size. */
    const shellGeo = new THREE.IcosahedronGeometry(1.28, 1);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x1d1538,
      metalness: 0.86,
      roughness: 0.3,
      flatShading: true,
      emissive: 0x2b1a5e,
      emissiveIntensity: 0.5
    });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    root.add(shell);

    /* Edges drawn over the shell, not culled by it. */
    const edgeGeo = new THREE.EdgesGeometry(shellGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0xd7c9ff, transparent: true, opacity: 0.32, depthWrite: false
    });
    const edges = new THREE.LineSegments(edgeGeo, edgeMat);
    edges.scale.setScalar(1.005);
    root.add(edges);

    /* Inner light. */
    const coreGeo = new THREE.SphereGeometry(0.32, 24, 20);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xd9cdff });
    const core = new THREE.Mesh(coreGeo, coreMat);
    root.add(core);

    function glowTexture() {
      const surface = document.createElement("canvas");
      surface.width = surface.height = 128;
      const ctx = surface.getContext("2d");
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, "rgba(214,201,255,0.95)");
      gradient.addColorStop(0.32, "rgba(139,92,246,0.42)");
      gradient.addColorStop(1, "rgba(139,92,246,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
      const texture = new THREE.CanvasTexture(surface);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }

    const glowMat = new THREE.SpriteMaterial({
      map: glowTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.74
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(3.6);
    root.add(glow);

    /* Tilted orbit ring plus a single travelling satellite. */
    const ringGeo = new THREE.TorusGeometry(1.86, 0.008, 6, 128);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa48cff, transparent: true, opacity: 0.34, depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.set(1.16, 0, 0.2);
    root.add(ring);

    const orbit = new THREE.Group();
    orbit.rotation.set(1.16, 0, 0.2);
    root.add(orbit);

    const satelliteGeo = new THREE.SphereGeometry(0.045, 12, 10);
    const satelliteMat = new THREE.MeshBasicMaterial({ color: 0xefe9ff });
    const satellite = new THREE.Mesh(satelliteGeo, satelliteMat);
    satellite.position.set(1.86, 0, 0);
    orbit.add(satellite);

    /* Three lights: violet key, blue rim, faint white top. */
    scene.add(new THREE.AmbientLight(0x6a58b4, 1.15));
    const key = new THREE.PointLight(0xb49bff, 26, 16, 2);
    key.position.set(2.6, 2.2, 2.4);
    scene.add(key);
    const rim = new THREE.PointLight(0x3d7bff, 22, 18, 2);
    rim.position.set(-2.8, -1.6, 1.6);
    scene.add(rim);
    const top = new THREE.PointLight(0xffffff, 7, 12, 2);
    top.position.set(0, 3.4, 1.2);
    scene.add(top);

    function measure() {
      const rect = stage.getBoundingClientRect();
      const width = Math.max(rect.width, 1);
      const height = Math.max(rect.height, 1);
      const cap = window.innerWidth < 1200 ? 1.5 : 1.75;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    measure();

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const clock = new THREE.Clock();
    let raf = 0;
    let running = false;
    let onScreen = true;
    let destroyed = false;
    let painted = false;
    let elapsed = 0;

    function draw() {
      raf = 0;
      if (!running || destroyed) return;

      const dt = Math.min(clock.getDelta(), 0.05);   // clamped: tab switches must not jump
      elapsed += dt;
      const ease = 1 - Math.pow(0.0015, dt);          // frame-rate independent damping

      pointer.x += (pointer.tx - pointer.x) * ease;
      pointer.y += (pointer.ty - pointer.y) * ease;

      const intro = 1 - Math.pow(1 - Math.min(elapsed / 1.2, 1), 3);
      root.scale.setScalar(0.88 + 0.12 * intro);
      root.position.y = -0.05 + (1 - intro) * 0.16;

      root.rotation.y = -0.35 + elapsed * 0.14 + pointer.x * 0.5;
      root.rotation.x = pointer.y * 0.38 + Math.sin(elapsed * 0.5) * 0.04;
      orbit.rotation.y = elapsed * 0.42;
      ring.rotation.z = 0.2 + Math.sin(elapsed * 0.35) * 0.05;
      core.scale.setScalar(1 + Math.sin(elapsed * 1.7) * 0.045);
      glowMat.opacity = 0.72 + Math.sin(elapsed * 1.2) * 0.05;

      renderer.render(scene, camera);

      if (!painted) {
        painted = true;
        stage.classList.add("is-3d");
      }
      raf = requestAnimationFrame(draw);
    }

    function play() {
      if (running || destroyed) return;
      running = true;
      clock.start();
      if (!raf) raf = requestAnimationFrame(draw);
    }

    function pause() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    stage.addEventListener("pointermove", event => {
      const rect = stage.getBoundingClientRect();
      pointer.tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    }, { passive: true });

    stage.addEventListener("pointerleave", () => {
      pointer.tx = 0;
      pointer.ty = 0;
    }, { passive: true });

    const observer = new IntersectionObserver(entries => {
      onScreen = entries.some(entry => entry.isIntersecting);
      if (onScreen && !document.hidden) play();
      else pause();
    }, { threshold: 0 });
    observer.observe(stage);

    function onVisibility() {
      if (document.hidden) pause();
      else if (onScreen) play();
    }
    document.addEventListener("visibilitychange", onVisibility);

    /* cosmos.js may still downgrade the device; if it does, hand back to CSS. */
    const tierWatch = window.setInterval(() => {
      const cosmos = document.getElementById("cosmos");
      if (cosmos && cosmos.dataset.tier === "low") destroy();
    }, 2500);

    let resizeFrame = 0;
    const resizer = new ResizeObserver(() => {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        if (destroyed) return;
        // Narrowing a desktop window to a phone layout hands back to the orb.
        if (window.innerWidth < 900) { destroy(); return; }
        measure();
      });
    });
    resizer.observe(stage);

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      pause();
      window.clearInterval(tierWatch);
      observer.disconnect();
      resizer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      stage.classList.remove("is-3d");
      canvas.remove();
      shellGeo.dispose(); shellMat.dispose();
      edgeGeo.dispose(); edgeMat.dispose();
      coreGeo.dispose(); coreMat.dispose();
      ringGeo.dispose(); ringMat.dispose();
      satelliteGeo.dispose(); satelliteMat.dispose();
      glowMat.map?.dispose(); glowMat.dispose();
      renderer.dispose();
    }

    play();
    return { destroy };
  }
})();
