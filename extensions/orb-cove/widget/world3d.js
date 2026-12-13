/* Orb Cove — Focus-Walk Blue-Hour Architectural 3D Miniature Island Engine (Three.js WebGL)
 * - Matte architectural sand-table diorama inspired by @plidezus's Focus Walk (专注漫步)
 * - Default Blue Hour Twilight (深邃蓝调湖光 + 暖黄小路灯 + 低多边形秋叶树丛 + 漫步暖金光环) + Morning Light switch
 * - World-space seamless polygonal Voronoi lake caustics across top/bottom inlets & all water keys
 * - Exact 5-row x 15.0u 60-key Keyboard Farm layout with physical 3D key depression & native 3x Retina sharpness
 * - Authentic Official AtAt 3D ORB (atat-orb.glb + atat-orb-anim.json) for Hero Jetty, AI Skiff & True 3D Mini Mode
 */
window.createIslandWorld3D = function createIslandWorld3D(canvas, fxLayer) {
  const THREE = window.THREE;
  const DATA = window.ORB_COVE_DATA;
  if (!THREE || !canvas) return null;

  // ── 1) Native-Retina WebGL Renderer with Real Soft Shadows & Filmic Tone Mapping ──
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 860 / 378, 0.5, 160);
  camera.layers.enable(0);
  camera.layers.enable(1);

  // ── 2) Dual Sunlit Focus-Walk Environments (Crisp Morning Meadow & Golden Afternoon) ──
  function buildStudioEnv(golden) {
    const st = new THREE.Scene();
    st.background = new THREE.Color(golden ? 0xf2dbb8 : 0xdceef8);
    const panels = golden
      ? [
          { w: 6.0, h: 5.0, pos: [-4.2, 5.2, 2.8], col: 0xffdfaa, inten: 2.7 },
          { w: 3.4, h: 3.4, pos: [4.0, 2.4, -1.6], col: 0xfad8b8, inten: 1.35 },
          { w: 6.5, h: 2.8, pos: [0.0, 6.4, -2.6], col: 0xfff0d4, inten: 1.65 },
          { w: 5.5, h: 2.4, pos: [0.0, -3.5, 1.0], col: 0xdcc69e, inten: 0.65 },
        ]
      : [
          { w: 5.8, h: 5.0, pos: [-3.6, 5.8, 2.8], col: 0xfffaf0, inten: 2.65 },
          { w: 3.4, h: 3.4, pos: [3.8, 2.2, -1.6], col: 0xd8ecfa, inten: 1.4 },
          { w: 6.5, h: 2.8, pos: [0.0, 6.6, -2.8], col: 0xf6fbff, inten: 1.75 },
          { w: 5.5, h: 2.4, pos: [0.0, -3.5, 1.0], col: 0xd8e4c4, inten: 0.65 },
        ];
    panels.forEach(function (p) {
      const c = new THREE.Color(p.col).multiplyScalar(p.inten);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(p.w, p.h),
        new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false })
      );
      m.position.set(p.pos[0], p.pos[1], p.pos[2]);
      m.lookAt(0, 0, 0);
      st.add(m);
    });
    const gen = new THREE.PMREMGenerator(renderer);
    const rt = gen.fromScene(st, 0.032);
    gen.dispose();
    return rt;
  }

  const morningEnv = buildStudioEnv(false);
  const goldenEnv = buildStudioEnv(true);
  scene.environment = morningEnv.texture;
  scene.environmentIntensity = 0.56;

  // ── 3) Sunlit Botanical Meadow Lighting (Crisp Daylight + Warm Soft Shadows + Official ORB Rim) ──
  const hemiLight = new THREE.HemisphereLight(0xf6fbff, 0xd8cdb4, 0.86);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7e8, 1.92);
  sunLight.position.set(-7.5, 16.5, 8.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 38;
  sunLight.shadow.camera.left = -9.6;
  sunLight.shadow.camera.right = 9.6;
  sunLight.shadow.camera.top = 4.8;
  sunLight.shadow.camera.bottom = -4.8;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.018;
  sunLight.shadow.radius = 2.6;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0xc2e2f8, 0.52);
  fillLight.position.set(9.5, 8.5, -6.5);
  scene.add(fillLight);

  // Official AtAt Layer-1 Rim Light so matte obsidian ORB gleams crisply in bright sunlight!
  const orbRimLight = new THREE.DirectionalLight(0xffffff, 1.85);
  orbRimLight.position.set(5.5, 4.0, -6.5);
  orbRimLight.layers.set(1);
  scene.add(orbRimLight);

  // ── 4) High-Res Focus-Walk Polygonal Voronoi Lake Texture & Matte Architectural Stone Grain ──
  function makeFocusWalkVoronoiTexture() {
    const N = 1024;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    // Generate crisp toroidal Voronoi cells (exact signature polygonal water-web from Focus Walk!)
    const pts = [];
    let seed = 1337;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    // Stratified jittered grid so polygonal cells have harmonious architectural spacing!
    const grid = 12;
    const cell = N / grid;
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        pts.push({
          x: (gx + 0.16 + rnd() * 0.68) * cell,
          y: (gy + 0.16 + rnd() * 0.68) * cell,
        });
      }
    }
    const img = g.createImageData(N, N);
    const d = img.data;
    const half = N * 0.5;
    // Precompute primary Voronoi ridge field for dual-layer optical water depth!
    const field = new Float32Array(N * N);
    for (let y = 0; y < N; y++) {
      const gy0 = Math.floor(y / cell);
      for (let x = 0; x < N; x++) {
        const gx0 = Math.floor(x / cell);
        let d1 = 1e9, d2 = 1e9;
        for (let oy = -1; oy <= 1; oy++) {
          const rgy = (gy0 + oy + grid) % grid;
          for (let ox = -1; ox <= 1; ox++) {
            const rgx = (gx0 + ox + grid) % grid;
            const p = pts[rgy * grid + rgx];
            let dx = Math.abs(x - p.x); if (dx > half) dx = N - dx;
            let dy = Math.abs(y - p.y); if (dy > half) dy = N - dy;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < d1) { d2 = d1; d1 = dist; }
            else if (dist < d2) { d2 = dist; }
          }
        }
        const gap = d2 - d1;
        const crispLine = Math.max(0, 1.0 - gap / 2.7);
        const softHalo  = Math.max(0, 1.0 - gap / 12.0) * 0.16;
        field[y * N + x] = Math.min(1.0, Math.pow(crispLine, 1.72) + softHalo);
      }
    }
    // Combine crisp surface caustic web + soft offset deeper caustic reflection!
    for (let y = 0; y < N; y++) {
      const sy = (y + 38) % N;
      for (let x = 0; x < N; x++) {
        const sx = (x + 54) % N;
        const primary = field[y * N + x];
        const deepLayer = field[sy * N + sx] * 0.24;
        const val = Math.min(255, Math.round(Math.min(1.0, primary + deepLayer) * 255));
        const idx = (y * N + x) * 4;
        d[idx] = val; d[idx + 1] = val; d[idx + 2] = val; d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function makeMatteStoneGrainTexture() {
    const N = 512;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    // Soft architectural bead-blasted matte stone albedo + micro-speckle
    g.fillStyle = "#eceef0";
    g.fillRect(0, 0, N, N);
    let s = 9001;
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    for (let i = 0; i < 65; i++) {
      const rx = rnd() * N, ry = rnd() * N, rr = 26 + rnd() * 64;
      const tone = rnd() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(18,26,38,0.045)";
      const gr = g.createRadialGradient(rx, ry, 2, rx, ry, rr);
      gr.addColorStop(0, tone); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);
    }
    const img = g.getImageData(0, 0, N, N);
    const d = img.data;
    for (let i = 0; i < N * N; i++) {
      const n = (rnd() - 0.5) * 14;
      d[i * 4]     = Math.max(0, Math.min(255, d[i * 4]     + n));
      d[i * 4 + 1] = Math.max(0, Math.min(255, d[i * 4 + 1] + n));
      d[i * 4 + 2] = Math.max(0, Math.min(255, d[i * 4 + 2] + n));
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function makeOrganicMossTexture() {
    const N = 512;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    // Painterly mottled architectural mossy turf (zero flat solid plastic green!)
    g.fillStyle = "#e4ead8";
    g.fillRect(0, 0, N, N);
    let s = 7331;
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    for (let i = 0; i < 140; i++) {
      const rx = rnd() * N, ry = rnd() * N, rr = 14 + rnd() * 52;
      const pick = rnd();
      const col = pick < 0.36 ? "rgba(255,248,210,0.09)"
                : (pick < 0.72 ? "rgba(42,60,28,0.08)" : "rgba(182,162,118,0.08)");
      const gr = g.createRadialGradient(rx, ry, 2, rx, ry, rr);
      gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      // Seamless wrap drawing
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const cx = rx + ox * N, cy = ry + oy * N;
          if (cx + rr >= 0 && cx - rr <= N && cy + rr >= 0 && cy - rr <= N) {
            g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
          }
        }
      }
    }
    const img = g.getImageData(0, 0, N, N);
    const d = img.data;
    for (let i = 0; i < N * N; i++) {
      const n = (rnd() - 0.5) * 18;
      d[i * 4]     = Math.max(0, Math.min(255, d[i * 4]     + n));
      d[i * 4 + 1] = Math.max(0, Math.min(255, d[i * 4 + 1] + n));
      d[i * 4 + 2] = Math.max(0, Math.min(255, d[i * 4 + 2] + n));
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function makeWarmGlowTexture() {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, "rgba(255, 236, 175, 0.95)");
    grad.addColorStop(0.25, "rgba(255, 200, 108, 0.55)");
    grad.addColorStop(0.60, "rgba(255, 168, 72, 0.16)");
    grad.addColorStop(1.0, "rgba(255, 150, 60, 0.0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeCobbleTexture() {
    const N = 256;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    g.fillStyle = "#b8b8b8";
    g.fillRect(0, 0, N, N);
    let s = 4242;
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    const rows = 8, rh = N / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4, cw = N / cols;
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const v = Math.round(182 + rnd() * 44);
        g.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        g.fillRect(col * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function makeFeatheredRippleTexture() {
    // Ultra-delicate whisper-soft optical water shimmer (zero stamped white circles!)
    const N = 256;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    const cx = N * 0.5;
    const gr = g.createRadialGradient(cx, cx, N * 0.14, cx, cx, N * 0.49);
    gr.addColorStop(0.00, "rgba(255,255,255,0.0)");
    gr.addColorStop(0.55, "rgba(255,255,255,0.04)");
    gr.addColorStop(0.76, "rgba(255,255,255,0.52)");
    gr.addColorStop(0.84, "rgba(255,255,255,0.34)");
    gr.addColorStop(1.00, "rgba(255,255,255,0.0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, N, N);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeFocusWalkAuraTexture() {
    // Signature Focus-Walk ethereal translucent warm-gold concentric aura (zero sharp polygon edges!)
    const N = 512;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    const cx = N * 0.5;
    // Soft ambient warm mist in center
    const mist = g.createRadialGradient(cx, cx, 8, cx, cx, N * 0.48);
    mist.addColorStop(0.00, "rgba(255, 224, 152, 0.28)");
    mist.addColorStop(0.48, "rgba(255, 206, 120, 0.14)");
    mist.addColorStop(0.80, "rgba(255, 192, 98, 0.04)");
    mist.addColorStop(1.00, "rgba(255, 180, 80, 0.0)");
    g.fillStyle = mist;
    g.fillRect(0, 0, N, N);
    // Two hairline softly feathered concentric rings
    [
      { r: N * 0.30, w: 3.4, a: 0.72, blur: 6 },
      { r: N * 0.43, w: 2.2, a: 0.38, blur: 7 },
    ].forEach(function (rg) {
      g.save();
      g.beginPath();
      g.arc(cx, cx, rg.r, 0, Math.PI * 2);
      g.strokeStyle = "rgba(255, 226, 156, " + rg.a + ")";
      g.lineWidth = rg.w;
      g.shadowColor = "rgba(255, 208, 118, 0.85)";
      g.shadowBlur = rg.blur;
      g.stroke();
      g.restore();
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function makeKeyUnderglowTexture() {
    // Soft recessed crevice bleed under the keycap skirt (zero flat square on top of keycap!)
    const N = 128;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 16, 64, 64, 62);
    gr.addColorStop(0.00, "rgba(255,255,255,0.22)");
    gr.addColorStop(0.55, "rgba(255,255,255,0.85)");
    gr.addColorStop(0.80, "rgba(255,255,255,0.40)");
    gr.addColorStop(1.00, "rgba(255,255,255,0.0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, N, N);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const voronoiTex = makeFocusWalkVoronoiTexture();
  const stoneGrainTex = makeMatteStoneGrainTexture();
  const mossTurfTex = makeOrganicMossTexture();
  const cobbleTex = makeCobbleTexture();
  const warmGlowTex = makeWarmGlowTexture();
  const featheredRippleTex = makeFeatheredRippleTexture();
  const focusWalkAuraTex = makeFocusWalkAuraTexture();
  const keyUnderglowTex = makeKeyUnderglowTexture();

  // Ensure geometry has a vertex color attribute so vertexColors:true NEVER renders black on fallback geometry!
  function ensureVertexColors(geometry) {
    if (!geometry || geometry.hasAttribute("color")) return geometry;
    const count = geometry.attributes.position.count;
    const arr = new Float32Array(count * 3);
    arr.fill(1.0);
    geometry.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return geometry;
  }

  // Assign crisp planar world-space UVs so Voronoi lake web flows SEAMLESSLY across ALL water keys & inlets!
  function assignWorldPlanarUVs(geometry, offsetX, offsetZ, scaleU) {
    const g = geometry.clone();
    const pos = g.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    const sc = scaleU || 6.4;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + offsetX;
      const wz = pos.getZ(i) + offsetZ;
      uvs[i * 2] = (wx + 10.0) / sc;
      uvs[i * 2 + 1] = (wz + 6.0) / sc;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    return g;
  }

  // ── 5) GLB Loader Cache + Official AtAt ORB Animation Data ──
  const loader = new THREE.GLTFLoader();
  const glbCache = {};
  const glbReady = {};
  function loadGlb(path) {
    if (glbCache[path]) return glbCache[path];
    glbCache[path] = new Promise(function (resolve) {
      loader.load(path, function (gltf) {
        glbReady[path] = gltf.scene;
        resolve(gltf.scene);
      }, undefined, function () { resolve(null); });
    });
    return glbCache[path];
  }
  function getLoadedGlb(path) { return glbReady[path] || null; }

  let animData = null;
  const animPromise = fetch("assets/orb/atat-orb-anim.json")
    .then(function (r) { return r.json(); })
    .then(function (d) { animData = d; return d; })
    .catch(function () { return null; });

  function enableShadows(obj, cast, recv) {
    obj.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = cast !== false;
        o.receiveShadow = recv !== false;
      }
    });
  }

  // ── 6) Scene Root Groups: Full Sunlit Flower Meadow vs True 3D Mini Meadow Shelf ──
  const fullGroup = new THREE.Group();
  scene.add(fullGroup);
  const miniGroup = new THREE.Group();
  miniGroup.visible = false;
  scene.add(miniGroup);

  const keysGroup = new THREE.Group();
  fullGroup.add(keysGroup);
  const fxGroup = new THREE.Group();
  fullGroup.add(fxGroup);

  let windmillSails = null;

  function setupSunlitMeadowBase(root, isMiniBase) {
    root.traverse(function (o) {
      if (!o.isMesh) return;
      const mn = (o.material && o.material.name) || o.name || "";
      o.receiveShadow = true;
      const isGround = mn.indexOf("Oak") >= 0 || mn.indexOf("Earth") >= 0 || mn.indexOf("Grass") >= 0 || mn.indexOf("Inner") >= 0 || mn.indexOf("Hill") >= 0 || mn.indexOf("Path") >= 0;
      o.castShadow = !isGround;
      // Add subtle painterly botanical turf texture to full-island flat grass (keep mini rounded rim silky clean!)
      if (!isMiniBase && (mn.indexOf("Grass") >= 0 || mn.indexOf("Hill") >= 0 || mn.indexOf("Inner") >= 0)) {
        o.geometry = assignWorldPlanarUVs(o.geometry, 0, 0, 4.6);
        const m = o.material.clone();
        m.map = mossTurfTex;
        m.bumpMap = mossTurfTex;
        m.bumpScale = 0.015;
        m.roughness = 0.92;
        o.material = m;
      } else if (mn.indexOf("Path") >= 0) {
        const m = o.material.clone();
        m.roughness = 0.90;
        o.material = m;
      }
      o.userData.hitKind = isMiniBase ? "mini_drag" : "rim";
    });
  }

  let meadowBaseObj = null;
  const borderDecorGroup = new THREE.Group();
  fullGroup.add(borderDecorGroup);

  loadGlb("assets/models3d/garden/island_meadow_fw.glb").then(function (g) {
    if (!g) return;
    const c = g.clone(true);
    setupSunlitMeadowBase(c, false);
    meadowBaseObj = c;
    fullGroup.add(c);
  });

  loadGlb("assets/models3d/garden/mini_meadow_fw.glb").then(function (g) {
    if (!g) return;
    const c = g.clone(true);
    setupSunlitMeadowBase(c, true);
    miniGroup.add(c);
  });

  // ── 7) Soft Sunlit Color-Coded Botanical Soil Materials (Silk-Matte Pastel Harmony) ──
  const SOIL_STYLE = {
    rose:   { morning: 0xdfb4a4, golden: 0xe6af94, water: false, rough: 0.84, bump: 0.008 },
    honey:  { morning: 0xe8daae, golden: 0xf0d49a, water: false, rough: 0.84, bump: 0.008 },
    indigo: { morning: 0xb6cee0, golden: 0xbeccd8, water: false, rough: 0.84, bump: 0.008 },
    ivory:  { morning: 0xa4c486, golden: 0xb2c882, water: false, rough: 0.86, bump: 0.010 },
    star:   { morning: 0xa2cedc, golden: 0xaccfd6, water: false, rough: 0.82, bump: 0.008 },
    path:   { morning: 0x94b670, golden: 0xa2ba70, water: false, rough: 0.88, bump: 0.010 },
    pond:   { morning: 0x6cb2cd, golden: 0x76b4c4, water: true, opacity: 0.88, bedM: 0x487a92, bedG: 0x527d8e, emitM: 0xeef9ff, emitG: 0xfff3d8, emitStrM: 0.28, emitStrG: 0.25 },
  };

  const soilWaterMats = {};
  const soilBedMats = {};
  const soilLandMats = {};

  Object.keys(SOIL_STYLE).forEach(function (sid) {
    const s = SOIL_STYLE[sid];
    if (s.water) {
      soilWaterMats[sid] = new THREE.MeshStandardMaterial({
        color: s.morning,
        roughness: 0.70,
        metalness: 0.0,
        transparent: true,
        opacity: s.opacity,
        vertexColors: true,
        envMapIntensity: 0.22,
        emissive: new THREE.Color(s.emitM),
        emissiveMap: voronoiTex,
        emissiveIntensity: s.emitStrM,
      });
      soilBedMats[sid] = new THREE.MeshStandardMaterial({ color: s.bedM, roughness: 0.88 });
    } else {
      const landTex = (sid === "path" || sid === "ivory") ? mossTurfTex : stoneGrainTex;
      soilLandMats[sid] = new THREE.MeshStandardMaterial({
        color: s.morning,
        roughness: s.rough,
        metalness: 0.0,
        vertexColors: true,
        map: landTex,
        bumpMap: landTex,
        bumpScale: s.bump,
      });
    }
  });

  // ── 8) Whisper-Quiet Low-Contrast Corner Legends (Sunlit Flower Field Leads, Keyboard Recedes!) ──
  function makeLegendTexture(label, isWater, isHeat) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 256, 128);

    const isWord = label.length >= 3;
    const fsz = isWord ? 54 : 74;
    g.font = "700 " + fsz + "px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
    g.textAlign = "left";
    g.textBaseline = "bottom";
    g.lineJoin = "round";

    let outlineCol, inkCol;
    if (isHeat) {
      outlineCol = "rgba(18, 22, 28, 0.72)";
      inkCol = "rgba(255, 255, 255, 0.98)";
    } else if (isWater) {
      outlineCol = "rgba(20, 48, 68, 0.56)";
      inkCol = "rgba(250, 253, 255, 0.96)";
    } else {
      outlineCol = "rgba(255, 253, 248, 0.92)";
      inkCol = "rgba(44, 40, 34, 0.92)";
    }

    g.lineWidth = isWord ? 10 : 12;
    g.strokeStyle = outlineCol;
    g.strokeText(label, 14, 114);
    g.fillStyle = inkCol;
    g.fillText(label, 14, 114);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // Sunlit Focus-Walk Frosted Botanical Glass Palette (Calibrated for ACESFilmic + Bright Daylight!)
  // Untouched = translucent dewdrop mist-glass; Active rises through Celadon Jade -> Honey Amber -> Persimmon -> Deep Ruby Glass!
  const CRYSTAL_STOPS = [
    { t: 0.00, base: [0x3c, 0xa8, 0x8e], mid: [0x58, 0xc0, 0xa4], top: [0x74, 0xd0, 0xb6], rim: [0xee, 0xff, 0xf8] },
    { t: 0.24, base: [0x5a, 0xb8, 0x88], mid: [0x7c, 0xc8, 0x94], top: [0x98, 0xd6, 0xa4], rim: [0xf2, 0xff, 0xf4] },
    { t: 0.48, base: [0xd6, 0x82, 0x10], mid: [0xec, 0xa6, 0x24], top: [0xf6, 0xc2, 0x40], rim: [0xff, 0xf6, 0xcc] },
    { t: 0.74, base: [0xc4, 0x3a, 0x10], mid: [0xe2, 0x56, 0x1e], top: [0xef, 0x72, 0x32], rim: [0xff, 0xe0, 0xc0] },
    { t: 1.00, base: [0x88, 0x10, 0x16], mid: [0xba, 0x1c, 0x22], top: [0xd4, 0x32, 0x30], rim: [0xff, 0xce, 0xc4] },
  ];

  function lerpRgb(a, b, f) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * f),
      Math.round(a[1] + (b[1] - a[1]) * f),
      Math.round(a[2] + (b[2] - a[2]) * f),
    ];
  }

  function sampleCrystalSpec(u) {
    const t = Math.max(0, Math.min(1, u));
    for (let i = 0; i < CRYSTAL_STOPS.length - 1; i++) {
      const a = CRYSTAL_STOPS[i], b = CRYSTAL_STOPS[i + 1];
      if (t <= b.t) {
        const f = (t - a.t) / Math.max(0.0001, b.t - a.t);
        return {
          base: lerpRgb(a.base, b.base, f),
          mid:  lerpRgb(a.mid,  b.mid,  f),
          top:  lerpRgb(a.top,  b.top,  f),
          rim:  lerpRgb(a.rim,  b.rim,  f),
        };
      }
    }
    return CRYSTAL_STOPS[CRYSTAL_STOPS.length - 1];
  }

  // Precision spread across all 4 sunlit glass tiers (Celadon Jade -> Honey Amber -> Persimmon -> Deep Ruby!)
  function computeHeatNorm(presses, maxHeat) {
    if (presses <= 0 || maxHeat <= 0) return 0;
    const effMax = Math.max(5, maxHeat);
    const lin = Math.min(1, presses / effMax);
    const logN = Math.min(1, Math.log1p(presses) / Math.log1p(effMax));
    return Math.min(1, 0.18 * logN + 0.82 * Math.pow(lin, 0.90));
  }

  // 16-Tier Cached Sunlit Frosted Botanical Glass Material LUT
  // Blender glTF UV layout (flipY = false):
  //   v = 0.0 top cap -> 1.0 base
  //   u = 0.00 vertical side walls | u = 0.15..0.52 flat top glass (center -> edge) | u = 0.80..1.00 chamfered glass bevel ONLY!
  const crystalMatCache = {};
  function makeCrystalMaps(spec, intensity, isMist) {
    const W = 64, H = 96;
    const cCol = document.createElement("canvas"); cCol.width = W; cCol.height = H;
    const gCol = cCol.getContext("2d");
    const cEm = document.createElement("canvas"); cEm.width = W; cEm.height = H;
    const gEm = cEm.getContext("2d");

    const imgCol = gCol.createImageData(W, H);
    const imgEm = gEm.createImageData(W, H);
    for (let py = 0; py < H; py++) {
      const hFrac = 1.0 - py / (H - 1); // 0 = base, 1 = top
      // Vertical wall optical gradient: rich warm luminous base -> crisp translucent mid -> jewel upper edge
      const wallRgb = hFrac < 0.45
        ? lerpRgb(spec.base, spec.mid, hFrac / 0.45)
        : lerpRgb(spec.mid, spec.top, (hFrac - 0.45) / 0.55);
      // Warm internal subsurface glow inside lower-mid crystal body (never milky white!)
      const coreGlow = Math.pow(Math.max(0, 1.0 - Math.abs(hFrac - 0.24) * 1.45), 1.6);

      for (let px = 0; px < W; px++) {
        const u = px / (W - 1);
        let col, em, emBoost;

        if (u > 0.68) {
          // STRICTLY the 45-degree chamfered glass bevel: crisp sunlit rim highlight!
          const bevelF = Math.max(0, Math.min(1, (u - 0.74) / 0.24));
          col = lerpRgb(spec.top, spec.rim, 0.42 + bevelF * 0.46);
          em = lerpRgb(spec.top, spec.rim, 0.72);
          emBoost = isMist ? (0.28 + bevelF * 0.22) : (0.34 + bevelF * 0.26 + intensity * 0.14);
        } else if (u > 0.10) {
          // Flat top glass face: rich deep translucent center (counteracts overhead sunlight!) -> bright edge!
          const rad = Math.max(0, Math.min(1, (u - 0.15) / 0.37));
          if (isMist) {
            col = lerpRgb(spec.mid, spec.top, rad * 0.72);
            em = spec.top;
            emBoost = 0.08 + rad * 0.08;
          } else {
            const centerCol = lerpRgb(spec.base, spec.mid, 0.48);
            col = lerpRgb(centerCol, spec.top, Math.pow(rad, 1.35) * 0.78);
            em = lerpRgb(spec.mid, spec.top, rad * 0.65);
            emBoost = 0.12 + intensity * 0.14 + rad * 0.08;
          }
        } else {
          // Vertical side walls: saturated translucent stained glass glowing gently from within!
          col = wallRgb;
          em = lerpRgb(spec.mid, spec.top, 0.45);
          emBoost = isMist ? 0.06 : (0.14 + coreGlow * (0.22 + intensity * 0.18));
        }

        const idx = (py * W + px) * 4;
        imgCol.data[idx]     = col[0];
        imgCol.data[idx + 1] = col[1];
        imgCol.data[idx + 2] = col[2];
        imgCol.data[idx + 3] = 255;

        imgEm.data[idx]     = Math.round(em[0] * emBoost);
        imgEm.data[idx + 1] = Math.round(em[1] * emBoost);
        imgEm.data[idx + 2] = Math.round(em[2] * emBoost);
        imgEm.data[idx + 3] = 255;
      }
    }
    gCol.putImageData(imgCol, 0, 0);
    gEm.putImageData(imgEm, 0, 0);
    const mapTex = new THREE.CanvasTexture(cCol);
    mapTex.flipY = false;
    mapTex.generateMipmaps = false;
    mapTex.minFilter = THREE.LinearFilter;
    mapTex.magFilter = THREE.LinearFilter;
    mapTex.colorSpace = THREE.SRGBColorSpace;
    const emTex = new THREE.CanvasTexture(cEm);
    emTex.flipY = false;
    emTex.generateMipmaps = false;
    emTex.minFilter = THREE.LinearFilter;
    emTex.magFilter = THREE.LinearFilter;
    emTex.colorSpace = THREE.SRGBColorSpace;
    return { map: mapTex, emissiveMap: emTex };
  }

  function getCrystalMaterial(presses, perceptual) {
    if (presses <= 0) {
      if (!crystalMatCache[0]) {
        // Serene dewdrop frosted sea-glass pad letting sunlit grass & contours breathe cleanly through!
        const mistSpec = { base: [0xbe, 0xd6, 0xc4], mid: [0xd2, 0xe4, 0xd6], top: [0xe4, 0xf2, 0xe6], rim: [0xff, 0xff, 0xff] };
        const maps = makeCrystalMaps(mistSpec, 0, true);
        crystalMatCache[0] = new THREE.MeshPhysicalMaterial({
          map: maps.map,
          emissive: new THREE.Color(0xffffff),
          emissiveMap: maps.emissiveMap,
          emissiveIntensity: 0.14,
          transparent: true,
          opacity: 0.44,
          depthWrite: true,
          roughness: 0.24,
          metalness: 0.0,
          clearcoat: 0.62,
          clearcoatRoughness: 0.22,
          envMapIntensity: 0.56,
        });
      }
      return crystalMatCache[0];
    }
    const bucket = Math.max(1, Math.min(15, Math.round(perceptual * 14) + 1));
    if (!crystalMatCache[bucket]) {
      const u = (bucket - 1) / 14;
      const spec = sampleCrystalSpec(u);
      const maps = makeCrystalMaps(spec, u, false);
      crystalMatCache[bucket] = new THREE.MeshPhysicalMaterial({
        map: maps.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: maps.emissiveMap,
        emissiveIntensity: 0.16 + u * 0.22,
        transparent: true,
        opacity: 0.62 + u * 0.25,
        depthWrite: true,
        roughness: 0.22,
        metalness: 0.0,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
        envMapIntensity: 0.52,
      });
    }
    return crystalMatCache[bucket];
  }

  // High-Res Sunlit Warm Thermal Mist + Crisp Cream-White Topographic Isolines + Ground Contact Shadows on Live Meadow!
  const heatFloorCanvas = document.createElement("canvas");
  heatFloorCanvas.width = 1024;
  heatFloorCanvas.height = 408;
  const heatFloorTex = new THREE.CanvasTexture(heatFloorCanvas);
  heatFloorTex.colorSpace = THREE.SRGBColorSpace;
  heatFloorTex.anisotropy = maxAniso;
  const heatFloorMat = new THREE.MeshBasicMaterial({
    map: heatFloorTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const heatFloorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(16.6, 6.2).rotateX(-Math.PI * 0.5),
    heatFloorMat
  );
  heatFloorMesh.position.set(0, 0.268, 0);
  heatFloorMesh.renderOrder = 3;
  heatFloorMesh.visible = false;
  fullGroup.add(heatFloorMesh);

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function updateGaussianHeatFloor(keyPresses, maxHeat) {
    const W = heatFloorCanvas.width, H = heatFloorCanvas.height;
    const ctx = heatFloorCanvas.getContext("2d");
    // Compute smooth field on half-res grid (512x204) then sample bilinearly onto 1024x408 for instant crisp isolines!
    const FW = 512, FH = 204;

    const emitters = [];
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const presses = (keyPresses && keyPresses[k.id]) || 0;
      if (presses <= 0) return;
      const w = computeHeatNorm(presses, maxHeat);
      const wx = k.cx - 7.5;
      const wz = k.cy - 2.5;
      const copies = k.w >= 5 ? 5 : (k.w >= 2 ? 3 : 1);
      const span = Math.max(0, k.w - 0.8);
      for (let c = 0; c < copies; c++) {
        const off = copies === 1 ? 0 : (-span * 0.5 + (span * c) / (copies - 1));
        emitters.push({ x: wx + off, z: wz, w: w * (copies === 1 ? 1.0 : 0.72) });
      }
    });

    const field = new Float32Array(FW * FH);
    let peak = 0.001;
    const invTwoSig2 = 1.0 / (2.0 * 1.24 * 1.24);

    for (let py = 0; py < FH; py++) {
      const v = py / (FH - 1);
      const wz = (v - 0.5) * 6.2;
      const edgeY = Math.max(0, Math.min(1, (0.5 - Math.abs(v - 0.5)) / 0.13));
      for (let px = 0; px < FW; px++) {
        const u = px / (FW - 1);
        const wx = (u - 0.5) * 16.6;
        const edgeX = Math.max(0, Math.min(1, (0.5 - Math.abs(u - 0.5)) / 0.07));
        const mask = edgeX * edgeY;
        let sum = 0;
        for (let ei = 0; ei < emitters.length; ei++) {
          const e = emitters[ei];
          const dx = wx - e.x, dz = wz - e.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < 14.0) sum += e.w * Math.exp(-d2 * invTwoSig2);
        }
        const val = sum * mask;
        field[py * FW + px] = val;
        if (val > peak) peak = val;
      }
    }

    const normScale = emitters.length ? (1.0 / Math.max(0.85, peak)) : 0;
    const levels = [0.10, 0.23, 0.39, 0.57, 0.76];
    const img = ctx.createImageData(W, H);
    const data = img.data;

    function sampleField(fx, fy) {
      const x0 = Math.max(0, Math.min(FW - 2, Math.floor(fx)));
      const y0 = Math.max(0, Math.min(FH - 2, Math.floor(fy)));
      const tx = fx - x0, ty = fy - y0;
      const i00 = y0 * FW + x0;
      const a = field[i00] * (1 - tx) + field[i00 + 1] * tx;
      const b = field[i00 + FW] * (1 - tx) + field[i00 + FW + 1] * tx;
      return (a * (1 - ty) + b * ty) * normScale;
    }

    for (let py = 0; py < H; py++) {
      const fy = (py / (H - 1)) * (FH - 1);
      for (let px = 0; px < W; px++) {
        const fx = (px / (W - 1)) * (FW - 1);
        const h = Math.min(1, sampleField(fx, fy));
        const o = (py * W + px) * 4;
        if (h < 0.04) {
          data[o] = 0; data[o + 1] = 0; data[o + 2] = 0; data[o + 3] = 0;
          continue;
        }
        // Organic sunlit warm botanical thermal aura breathing onto the meadow grass!
        let r, g, b, a;
        if (h < 0.26) {
          const f = (h - 0.04) / 0.22;
          r = 236 + f * 16; g = 240 - f * 14; b = 198 - f * 52; a = f * 0.30;
        } else if (h < 0.54) {
          const f = (h - 0.26) / 0.28;
          r = 252 - f * 4; g = 226 - f * 72; b = 146 - f * 74; a = 0.30 + f * 0.22;
        } else if (h < 0.80) {
          const f = (h - 0.54) / 0.26;
          r = 248 - f * 20; g = 154 - f * 66; b = 72 - f * 24; a = 0.52 + f * 0.16;
        } else {
          const f = (h - 0.80) / 0.20;
          r = 228 - f * 26; g = 88 - f * 40; b = 48 - f * 10; a = 0.68 + f * 0.10;
        }

        // Crisp 2x Retina sunlit cream-white topographic contour rings (等高线) weaving across the grass!
        if (px > 1 && px < W - 2 && py > 1 && py < H - 2) {
          const gx = (sampleField(fx + 0.5, fy) - sampleField(fx - 0.5, fy));
          const gy = (sampleField(fx, fy + 0.5) - sampleField(fx, fy - 0.5));
          const grad = Math.hypot(gx, gy) * 0.5;
          if (grad > 0.00035) {
            for (let li = 0; li < levels.length; li++) {
              const distPx = Math.abs(h - levels[li]) / grad;
              if (distPx < 1.25) {
                const lineA = (1.0 - distPx / 1.25) * 0.88;
                r = r * (1 - lineA) + 255 * lineA;
                g = g * (1 - lineA) + 253 * lineA;
                b = b * (1 - lineA) + 242 * lineA;
                a = Math.min(0.94, a + lineA * 0.68);
                break;
              }
            }
          }
        }

        data[o]     = Math.round(Math.max(0, Math.min(255, r)));
        data[o + 1] = Math.round(Math.max(0, Math.min(255, g)));
        data[o + 2] = Math.round(Math.max(0, Math.min(255, b)));
        data[o + 3] = Math.round(Math.max(0, Math.min(255, a * 255)));
      }
    }
    ctx.putImageData(img, 0, 0);

    // Soft grounded directional sun shadows beneath every glass prism (matching top-left sunlight -> lower-right shadow!)
    ctx.save();
    ctx.filter = "blur(4px)";
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const presses = (keyPresses && keyPresses[k.id]) || 0;
      const pNorm = computeHeatNorm(presses, maxHeat);
      const wx = k.cx - 7.5;
      const wz = k.cy - 2.5;
      const bw = k.w - 0.16;
      const bd = 0.82;
      const shShift = presses > 0 ? (0.075 + Math.pow(pNorm, 1.4) * 0.14) : 0.055;
      const px = ((wx + shShift - bw * 0.5) / 16.6 + 0.5) * W;
      const py = ((wz + shShift * 0.92 - bd * 0.5) / 6.2 + 0.5) * H;
      const pw = (bw / 16.6) * W;
      const ph = (bd / 6.2) * H;
      const shAlpha = presses > 0 ? (0.16 + pNorm * 0.22) : 0.12;
      ctx.fillStyle = "rgba(34, 48, 22, " + shAlpha.toFixed(3) + ")";
      drawRoundedRectPath(ctx, px, py, pw, ph, Math.min(pw, ph) * 0.18);
      ctx.fill();
    });
    ctx.restore();

    heatFloorTex.needsUpdate = true;
  }

  // ── 9) Build All 60 Low-Profile Raised Botanical Flower Beds Nestled Flush in Meadow Grass ──
  const keyNodes = {};
  const keyWidthCodes = { 1: "100", 1.25: "125", 1.5: "150", 1.75: "175", 2: "200", 2.25: "225", 2.75: "275", 7: "700" };
  const keyGeoCache = {};
  const prismGeoCache = {};
  const KEY_PIVOT_Y = 0.168; // Smooth pillow soil beds nestled flush inside Y=0.260 meadow lawn!
  const BED_SCALE_Y = 0.33;
  const BED_TOP_Y = 0.138;   // World top Y = 0.306 (soft pillow cushion rising gently above grass!)
  const steppingStoneMats = [];

  function loadAllKeyGeos() {
    const bedTasks = Object.values(keyWidthCodes).map(function (code) {
      return loadGlb("assets/models3d/garden/bed_" + code + ".glb").then(function (g) {
        if (!g) return;
        g.traverse(function (o) {
          if (o.isMesh && !keyGeoCache[code]) keyGeoCache[code] = o.geometry;
        });
      });
    });
    Object.values(keyWidthCodes).forEach(function (code) {
      bedTasks.push(
        loadGlb("assets/models3d/garden/heat_prism_" + code + ".glb").then(function (g) {
          if (!g) return;
          g.traverse(function (o) {
            if (o.isMesh && !prismGeoCache[code]) prismGeoCache[code] = o.geometry;
          });
        })
      );
    });
    // Preload meadow tufts & stepping stones BEFORE buildAll60Keys so frame 1 is 100% complete!
    bedTasks.push(loadGlb("assets/models3d/garden/prop_meadow_tuft.glb"));
    bedTasks.push(loadGlb("assets/models3d/garden/prop_stepping_stones.glb"));
    return Promise.all(bedTasks);
  }

  const GARDEN_MODELS = [
    "assets/models3d/garden/island_meadow_fw.glb",
    "assets/models3d/garden/mini_meadow_fw.glb",
    "assets/models3d/garden/prop_windmill.glb",
    "assets/models3d/garden/stage_seed.glb",
    "assets/models3d/garden/stage_sprout.glb",
    "assets/models3d/garden/stage_bud.glb",
    "assets/models3d/garden/flower_tulip.glb",
    "assets/models3d/garden/flower_peony.glb",
    "assets/models3d/garden/flower_camellia.glb",
    "assets/models3d/garden/flower_sunflower.glb",
    "assets/models3d/garden/flower_chamomile.glb",
    "assets/models3d/garden/flower_marigold.glb",
    "assets/models3d/garden/flower_hydrangea.glb",
    "assets/models3d/garden/flower_lavender.glb",
    "assets/models3d/garden/flower_lily.glb",
    "assets/models3d/garden/flower_moonflower.glb",
    "assets/models3d/garden/prop_stepping_stones.glb",
    "assets/models3d/garden/prop_sprinkler.glb",
    "assets/models3d/garden/prop_greenhouse.glb",
    "assets/models3d/garden/prop_stone_lantern.glb",
    "assets/models3d/garden/prop_beehive.glb",
    "assets/models3d/garden/prop_flower_arch.glb",
    "assets/models3d/garden/prop_flower_stall.glb",
    "assets/models3d/garden/prop_watering_can.glb",
    "assets/models3d/garden/prop_flower_basket.glb",
    "assets/models3d/garden/prop_meadow_tuft.glb",
    "assets/models3d/prop_lotus.glb",
  ];
  GARDEN_MODELS.forEach(loadGlb);

  const ripplePlaneGeo = new THREE.PlaneGeometry(1.0, 1.0).rotateX(-Math.PI * 0.5);
  const underglowGeoCache = {};
  function getUnderglowGeo(w) {
    if (!underglowGeoCache[w]) underglowGeoCache[w] = new THREE.PlaneGeometry(w + 0.14, 1.14).rotateX(-Math.PI * 0.5);
    return underglowGeoCache[w];
  }
  const highlightGeoCache = {};
  function getHighlightGeo(w) {
    if (!highlightGeoCache[w]) highlightGeoCache[w] = new THREE.PlaneGeometry(Math.max(0.56, w - 0.14), 0.82).rotateX(-Math.PI * 0.5);
    return highlightGeoCache[w];
  }

  let keysBuilt = false;
  function buildAll60Keys() {
    if (keysBuilt) return;
    keysBuilt = true;

    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const wx = k.cx - 7.5;
      const wz = k.cy - 2.5;
      const code = keyWidthCodes[k.w] || "100";
      const baseGeo = keyGeoCache[code] || new THREE.BoxGeometry(k.w - 0.04, 0.42, 0.96);
      const worldUvGeo = ensureVertexColors(assignWorldPlanarUVs(baseGeo, wx, wz, 4.8));

      const pivot = new THREE.Group();
      pivot.position.set(wx, KEY_PIVOT_Y, wz);
      keysGroup.add(pivot);

      const mainMesh = new THREE.Mesh(worldUvGeo, soilLandMats.ivory);
      // Soft pillow soil cushions nestled cleanly in sunlit grass!
      mainMesh.scale.set(1.01, BED_SCALE_Y, 1.01);
      mainMesh.castShadow = false;
      mainMesh.receiveShadow = true;
      mainMesh.userData.hitKind = "key";
      mainMesh.userData.keyId = k.id;
      pivot.add(mainMesh);

      const bedPlate = new THREE.Mesh(
        new THREE.BoxGeometry(k.w - 0.16, 0.04, 0.82),
        soilBedMats.pond
      );
      bedPlate.position.set(0, 0.04, 0);
      bedPlate.receiveShadow = true;
      bedPlate.visible = false;
      pivot.add(bedPlate);

      const underglowMat = new THREE.MeshBasicMaterial({
        map: keyUnderglowTex,
        color: 0xffe4a8,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const underglowMesh = new THREE.Mesh(getUnderglowGeo(k.w), underglowMat);
      underglowMesh.position.set(wx, 0.268, wz);
      keysGroup.add(underglowMesh);

      const decorMount = new THREE.Group();
      decorMount.position.set(0, BED_TOP_Y, 0);
      pivot.add(decorMount);

      const plantMount = new THREE.Group();
      plantMount.position.set(0, BED_TOP_Y - 0.012, -0.01);
      pivot.add(plantMount);

      const bldgMount = new THREE.Group();
      bldgMount.position.set(0, BED_TOP_Y - 0.008, 0);
      pivot.add(bldgMount);

      // Soft morning dew shimmer tucked inside rare-dew blooms!
      const dewHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: warmGlowTex,
          color: 0xfff0b8,
          transparent: true,
          opacity: 0.46,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      dewHalo.position.set(0, BED_TOP_Y + 0.44, 0);
      dewHalo.scale.set(0.62, 0.62, 1);
      dewHalo.visible = false;
      pivot.add(dewHalo);

      // Crisp keycap legend: whisper-subtle at rest, crystal-clear floating over blooms when 键位字母 / 热力图 is ON!
      const legW = Math.min(0.68, k.w * 0.62);
      const legMat = new THREE.MeshBasicMaterial({
        map: makeLegendTexture(k.label, false, false),
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      });
      const legPlane = new THREE.Mesh(new THREE.PlaneGeometry(legW, legW * 0.5), legMat);
      legPlane.rotation.x = -Math.PI * 0.5;
      legPlane.position.set(-k.w * 0.5 + legW * 0.5 + 0.08, BED_TOP_Y + 0.012, 0.5 - legW * 0.25 - 0.08);
      legPlane.renderOrder = 6;
      pivot.add(legPlane);

      // Dedicated Precision-Chamfered Sunlit Frosted-Glass Prism (Nested Flush into Y=0.268 Meadow Lawn!)
      const prismGeo = prismGeoCache[code] || new THREE.BoxGeometry(k.w - 0.16, 1.0, 0.82);
      const heatPrismMesh = new THREE.Mesh(prismGeo, getCrystalMaterial(0, 0));
      heatPrismMesh.position.set(0, 0.268 - KEY_PIVOT_Y, 0);
      heatPrismMesh.scale.set(1, 0.08, 1);
      heatPrismMesh.castShadow = false;
      heatPrismMesh.receiveShadow = true;
      heatPrismMesh.visible = false;
      // Strict back-to-front painter's order (row 0 back -> row 4 front) for flawless translucent glass layering!
      heatPrismMesh.renderOrder = 10 + k.r * 2;
      heatPrismMesh.userData.hitKind = "key";
      heatPrismMesh.userData.keyId = k.id;
      pivot.add(heatPrismMesh);

      keyNodes[k.id] = {
        key: k, wx: wx, wz: wz, pivot: pivot, mainMesh: mainMesh, bedPlate: bedPlate,
        underglowMesh: underglowMesh, underglowMat: underglowMat,
        decorMount: decorMount, plantMount: plantMount, bldgMount: bldgMount,
        dewHalo: dewHalo, legPlane: legPlane, legMat: legMat,
        heatPrismMesh: heatPrismMesh,
        curSoil: "", curBuilding: "", curPlantKey: "", curLegendKey: "",
        heatTargetLift: 0.068, curHeatLift: 0.068, heatNorm: 0,
        disp: 0, vel: 0, tilt: 0, tiltVel: 0,
        plantScale: 1.0, plantScaleVel: 0,
        pulse: 0, aiPulse: 0, hover: 0,
        phase: k.x * 1.17 + k.r * 2.31,
      };
    });

    // Sunlit Focus-Walk Meadow Perimeter Landmarks (Generous Hitboxes + Tactile Hover Pop!)
    const landmarkHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    function mountLandmark(glbPath, kind, pos, scale, rotY, isWindmill, hitBoxSize) {
      loadGlb(glbPath).then(function (g) {
        if (!g) return;
        const c = g.clone(true);
        c.position.set(pos[0], pos[1], pos[2]);
        c.scale.setScalar(scale);
        if (rotY) c.rotation.y = rotY;
        enableShadows(c, true, true);
        c.traverse(function (o) {
          if (o.isMesh) { o.userData.hitKind = "landmark"; o.userData.landmark = kind; }
          if (isWindmill && o.name === "WindmillSails") windmillSails = o;
        });
        const hb = hitBoxSize || [1.25, 1.25, 1.25];
        const hitProxy = new THREE.Mesh(new THREE.BoxGeometry(hb[0], hb[1], hb[2]), landmarkHitMat);
        hitProxy.position.set(0, hb[1] * 0.48, 0);
        hitProxy.userData.hitKind = "landmark";
        hitProxy.userData.landmark = kind;
        c.add(hitProxy);
        fullGroup.add(c);
        landmarkNodes.push({ node: c, kind: kind, baseScale: scale, baseY: pos[1], curScale: scale });
      });
    }
    mountLandmark("assets/models3d/garden/prop_greenhouse.glb",    "codex",   [-5.48, 0.26, -3.08], 1.28,  0.12, false, [1.45, 1.35, 1.35]);
    mountLandmark("assets/models3d/garden/prop_windmill.glb",      "shop",    [ 1.55, 0.26, -3.10], 1.38, -0.06, true,  [1.40, 1.65, 1.40]);
    mountLandmark("assets/models3d/garden/prop_flower_stall.glb",  "shop",    [ 5.16, 0.26, -3.06], 1.24, -0.10, false, [1.50, 1.45, 1.35]);
    mountLandmark("assets/models3d/garden/prop_flower_basket.glb", "bouquet", [ 1.44, 0.312, 2.04], 1.38,  0.22, false, [1.15, 0.95, 1.15]);

    // Extra lush botanical flower clusters nestled along the sunlit meadow borders!
    [
      { glb: "assets/models3d/garden/flower_tulip.glb",     pos: [-6.65, 0.25,  2.76], sc: 0.92 },
      { glb: "assets/models3d/garden/flower_peony.glb",     pos: [-5.65, 0.25,  2.86], sc: 0.88 },
      { glb: "assets/models3d/garden/flower_hydrangea.glb", pos: [ 5.85, 0.25,  2.82], sc: 0.94 },
      { glb: "assets/models3d/garden/flower_sunflower.glb", pos: [ 6.68, 0.25,  2.72], sc: 0.90 },
      { glb: "assets/models3d/garden/flower_lavender.glb",  pos: [-0.45, 0.25, -2.96], sc: 0.92 },
      { glb: "assets/models3d/garden/flower_chamomile.glb", pos: [ 0.42, 0.25, -2.92], sc: 0.88 },
      { glb: "assets/models3d/garden/flower_marigold.glb",  pos: [-7.95, 0.25, -1.65], sc: 0.86 },
      { glb: "assets/models3d/garden/flower_hydrangea.glb", pos: [ 7.92, 0.25,  1.62], sc: 0.90 },
      { glb: "assets/models3d/garden/flower_lily.glb",      pos: [-7.88, 0.25,  1.65], sc: 0.88 },
      { glb: "assets/models3d/garden/flower_tulip.glb",     pos: [ 7.90, 0.25, -1.55], sc: 0.88 },
    ].forEach(function (acc, i) {
      loadGlb(acc.glb).then(function (fg) {
        if (!fg) return;
        const c = fg.clone(true);
        c.position.set(acc.pos[0], acc.pos[1], acc.pos[2]);
        c.scale.setScalar(acc.sc);
        c.rotation.y = i * 0.95;
        enableShadows(c, true, false);
        borderDecorGroup.add(c);
      });
    });

    syncVisualState();
  }

  // ── 10) Authentic Official 3D AtAt ORB Factory ──
  const BUILTIN_HATS = { summer: "HatSummer", winter: "HatWinter", party: "HatParty", santa: "HatSanta" };
  const CUSTOM_HATS = {
    captain: "assets/orb/hat_captain.glb",
    fisher:  "assets/orb/hat_fisher.glb",
    crown:   "assets/orb/hat_crown.glb",
  };

  function createOfficialOrbActor(opts) {
    const root = new THREE.Group();
    (opts.parent || fullGroup).add(root);
    const boatPivot = new THREE.Group(); root.add(boatPivot);

    // Grounded feet stay planted on the jetty while the body leans, squashes & turns above them!
    const feetPivot = new THREE.Group();
    root.add(feetPivot);

    // Bottom-anchored bodyPivot so volume-preserving Pixar squash & stretch presses naturally into the feet!
    const bodyPivot = new THREE.Group();
    bodyPivot.position.set(0, -0.88, 0);
    root.add(bodyPivot);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.88, 0);
    bodyPivot.add(headPivot);

    const modelGroup = new THREE.Group(); headPivot.add(modelGroup);
    const customHatMount = new THREE.Group(); headPivot.add(customHatMount);
    const rodPivot = new THREE.Group(); headPivot.add(rodPivot);
    const rodTip = new THREE.Object3D();
    rodTip.position.set(0.0, 1.48 * 1.12, 3.18);
    rodPivot.add(rodTip);

    let leftFoot = null, rightFoot = null;
    if (opts.withCan || opts.withBasket) {
      const handMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f2ec, roughness: 0.36, clearcoat: 0.18 });
      const handGeo = new THREE.SphereGeometry(1.0, 18, 14);
      if (opts.withCan) {
        const rearHand = new THREE.Mesh(handGeo, handMat);
        rearHand.scale.set(0.075, 0.070, 0.075); rearHand.position.set(-0.02, 0.01, 0.0); rodPivot.add(rearHand);
      }
      leftFoot = new THREE.Mesh(handGeo, handMat);
      leftFoot.scale.set(0.20, 0.14, 0.23); leftFoot.position.set(-0.30, -0.92, 0.40); feetPivot.add(leftFoot);
      rightFoot = new THREE.Mesh(handGeo, handMat);
      rightFoot.scale.set(0.20, 0.14, 0.23); rightFoot.position.set(0.30, -0.92, 0.40); feetPivot.add(rightFoot);
    }

    const actor = {
      root: root, boatPivot: boatPivot, feetPivot: feetPivot, bodyPivot: bodyPivot, headPivot: headPivot,
      leftFoot: leftFoot, rightFoot: rightFoot, paddlesMesh: null, paddlesRestPos: null,
      meshes: [], hatId: opts.hatId || "none", customHatNode: null,
      rodPivot: rodPivot, rodTip: rodTip, rodNode: null, rodId: "",
      clip: opts.defaultClip || "available", clipTime: 0,
      oneshot: "", oneshotTime: 0, oneshotQueue: [],
      // True official AtAt 0.24s smoothstep cross-fade state (OrbPoseTransition!)
      prevClip: "", prevTime: 0, blendT: 1.0, blendDur: 0.24,
      baseYaw: opts.baseYaw || 0.20, basePitch: opts.basePitch || -0.40,
      gazeYaw: opts.baseYaw || 0.20, gazePitch: opts.basePitch || -0.40, gazeRoll: 0,
      targetYaw: opts.baseYaw || 0.20, targetPitch: opts.basePitch || -0.40, targetRoll: 0,
      // Volume-preserving Pixar squash-and-stretch spring + hop physics
      squash: 1.0, squashVel: 0, hopY: 0, hopVel: 0,
      // Organic damped fishing rod spring + 3-beat catch choreography
      rodBasePitch: opts.rodPitch != null ? opts.rodPitch : 0.08,
      rodPitch: opts.rodPitch != null ? opts.rodPitch : 0.08,
      rodPitchVel: 0, rodYaw: opts.rodYaw != null ? opts.rodYaw : 1.04,
      rodMount: opts.rodMount || new THREE.Vector3(0.74, -0.14, 0.50),
      rodScale: opts.rodScale || 0.80,
      castTimer: 0, // >0 runs smooth 3-beat hook-set -> hold -> cast-out choreography!
      rowLean: 0,
      tintHex: opts.tintHex || null, visible: opts.visible !== false, ready: false,
    };
    root.visible = actor.visible;

    actor.setHat = async function (nextHat) {
      actor.hatId = nextHat || "none";
      if (actor.customHatNode) { customHatMount.remove(actor.customHatNode); actor.customHatNode = null; }
      if (CUSTOM_HATS[actor.hatId]) {
        const hn = await loadGlb(CUSTOM_HATS[actor.hatId]);
        if (hn && actor.hatId === nextHat) {
          const clone = hn.clone(true); enableShadows(clone, true, false);
          customHatMount.add(clone); actor.customHatNode = clone;
        }
      }
    };

    actor.setProp = async function (propFile) {
      if ((!opts.withCan && !opts.withBasket) || actor.rodId === propFile) return;
      actor.rodId = propFile;
      if (actor.rodNode) { rodPivot.remove(actor.rodNode); actor.rodNode = null; }
      const rn = await loadGlb(propFile);
      if (rn && actor.rodId === propFile) {
        const clone = rn.clone(true);
        enableShadows(clone, true, false);
        rodPivot.add(clone); actor.rodNode = clone;
      }
    };

    actor.playOneshot = function (name, queueAfter) {
      if (!animData || !animData.clips || !animData.clips[name]) return;
      actor.prevClip = actor.oneshot || actor.clip;
      actor.prevTime = actor.oneshot ? actor.oneshotTime : actor.clipTime;
      actor.oneshot = name;
      actor.oneshotTime = 0;
      actor.oneshotQueue = Array.isArray(queueAfter) ? queueAfter.slice() : [];
      actor.blendT = 0.0;
    };

    actor.impulseSquash = function (dv) { actor.squashVel += dv; };
    actor.hop = function (vy) {
      actor.hopVel = Math.max(actor.hopVel, vy);
      actor.squashVel += 2.6; // crisp vertical stretch on takeoff!
    };
    actor.flickRod = function (strength) {
      actor.rodPitchVel += 2.4 * (strength || 1.0);
      actor.squashVel -= 1.0 * (strength || 1.0);
    };
    actor.triggerCatchChoreo = function (isBig) {
      actor.castTimer = 1.45;
      actor.hop(isBig ? 3.2 : 2.3);
      actor.playOneshot("happy");
    };

    const tmpMat = new THREE.Matrix4(), tmpM1 = new THREE.Matrix4();
    const prevMat = new THREE.Matrix4(), curMat = new THREE.Matrix4();
    const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3();
    const p1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), s1 = new THREE.Vector3();
    const pb0 = new THREE.Vector3(), qb0 = new THREE.Quaternion(), sb0 = new THREE.Vector3();
    const pb1 = new THREE.Vector3(), qb1 = new THREE.Quaternion(), sb1 = new THREE.Vector3();
    const bodyMat = new THREE.Matrix4(), rodLocal = new THREE.Matrix4();
    const rodQuat = new THREE.Quaternion(), rodEuler = new THREE.Euler(0, 0, 0, "YXZ");
    const rodScaleVec = new THREE.Vector3();

    function isNonZeroMat(a) { return a && a.length >= 16 && (a[0]*a[0]+a[1]*a[1]+a[2]*a[2]) > 0.0001; }
    function sampleClipMatrix(clip, nm, timeSec, out) {
      if (!clip) {
        const rest = animData && animData.rest ? animData.rest[nm] : null;
        return rest ? out.fromArray(rest) : out.identity();
      }
      const dur = Math.max(0.1, clip.duration || 1.0);
      const t = clip.loop ? ((timeSec % dur) + dur) % dur : Math.max(0, Math.min(dur, timeSec));
      const fPos = t * (clip.sampleRate || 15);
      const i0 = Math.floor(fPos), frac = fPos - i0;
      let key = nm;
      if (clip.tracks && !clip.tracks[key] && clip.trackAliases && clip.trackAliases[key]) key = clip.trackAliases[key];
      const frames = clip.tracks ? clip.tracks[key] : null;
      const rest = animData && animData.rest ? animData.rest[nm] : null;
      if (!frames || frames.length === 0) return rest ? out.fromArray(rest) : out.identity();
      if (frames.length === 1) return out.fromArray(frames[0]);
      const idx0 = Math.max(0, Math.min(frames.length - 1, i0));
      const idx1 = Math.max(0, Math.min(frames.length - 1, i0 + 1));
      const f0 = frames[idx0], f1 = frames[idx1];
      if (idx0 === idx1 || frac < 0.001 || !isNonZeroMat(f0) || !isNonZeroMat(f1)) return out.fromArray(f0);
      tmpMat.fromArray(f0).decompose(p0, q0, s0); tmpM1.fromArray(f1).decompose(p1, q1, s1);
      p0.lerp(p1, frac); q0.slerp(q1, frac); s0.lerp(s1, frac);
      return out.compose(p0, q0, s0);
    }

    function sampleClipColor(clip, nm, timeSec) {
      if (!clip || !clip.colorTracks) return null;
      const frames = clip.colorTracks[nm];
      if (!frames || frames.length === 0) return null;
      if (frames.length === 1) return frames[0];
      const dur = Math.max(0.1, clip.duration || 1.0);
      const t = clip.loop ? ((timeSec % dur) + dur) % dur : Math.max(0, Math.min(dur, timeSec));
      const fPos = t * (clip.sampleRate || 15);
      const i0 = Math.max(0, Math.min(frames.length - 1, Math.floor(fPos)));
      const i1 = Math.max(0, Math.min(frames.length - 1, i0 + 1));
      const f = fPos - i0;
      const a = frames[i0], b = frames[i1];
      return [a[0] + (b[0]-a[0])*f, a[1] + (b[1]-a[1])*f, a[2] + (b[2]-a[2])*f];
    }

    function sampleBlendedMatrix(prevC, prevT, curC, curT, blendAlpha, nm, out) {
      sampleClipMatrix(curC, nm, curT, curMat);
      if (blendAlpha >= 0.999 || !prevC) return out.copy(curMat);
      sampleClipMatrix(prevC, nm, prevT, prevMat);
      const prevDet = Math.abs(prevMat.determinant()), curDet = Math.abs(curMat.determinant());
      if (prevDet < 1e-6 || curDet < 1e-6) return out.copy(blendAlpha > 0.5 ? curMat : prevMat);
      prevMat.decompose(pb0, qb0, sb0);
      curMat.decompose(pb1, qb1, sb1);
      pb0.lerp(pb1, blendAlpha); qb0.slerp(qb1, blendAlpha); sb0.lerp(sb1, blendAlpha);
      return out.compose(pb0, qb0, sb0);
    }

    actor.step = function (dt, tNow) {
      root.visible = actor.visible;
      if (!actor.visible || !actor.ready || !animData) return;

      // 1) Official OrbGazePolicy smooth exponential head response (tau = 0.095s) + gentle organic life sway
      const sm = 1 - Math.exp(-dt / 0.11);
      actor.gazeYaw   += (actor.targetYaw   - actor.gazeYaw)   * sm;
      actor.gazePitch += (actor.targetPitch - actor.gazePitch) * sm;
      actor.gazeRoll  += (actor.targetRoll  - actor.gazeRoll)  * sm;

      // 2) Hop gravity + Pixar elastic squash-and-stretch landing rebound!
      if (actor.hopY > 0 || actor.hopVel !== 0) {
        actor.hopY += actor.hopVel * dt;
        actor.hopVel -= 13.5 * dt;
        if (actor.hopY <= 0) {
          actor.hopY = 0;
          actor.hopVel = 0;
          actor.squashVel = -3.4; // juicy volume-preserving landing squash!
        }
      }
      const breathSq = 1.0 + Math.sin(tNow * 2.15) * 0.022;
      const sqAcc = (breathSq - actor.squash) * 185 - actor.squashVel * 14.5;
      actor.squashVel += sqAcc * dt;
      actor.squash = Math.max(0.76, Math.min(1.24, actor.squash + actor.squashVel * dt));
      const invSqrt = 1.0 / Math.sqrt(actor.squash);
      bodyPivot.scale.set(invSqrt, actor.squash, invSqrt);

      // Gentle grounded weight shift & playful kicking feet during catch hops!
      if (actor.leftFoot && actor.rightFoot) {
        if (actor.hopY > 0.02) {
          const kick = Math.sin(tNow * 24) * 0.14;
          actor.leftFoot.position.y  = -0.92 + Math.max(0, kick) * 0.5;
          actor.rightFoot.position.y = -0.92 + Math.max(0, -kick) * 0.5;
          actor.leftFoot.position.z  = 0.40 + kick;
          actor.rightFoot.position.z = 0.40 - kick;
        } else {
          actor.leftFoot.position.set(-0.30, -0.92, 0.40);
          actor.rightFoot.position.set(0.30, -0.92, 0.40);
        }
      }

      // 3-beat fishing catch choreography lean-back / cast-forward!
      let choreoBodyPitch = 0, choreoRodTarget = actor.rodBasePitch, choreoRodYawOff = 0;
      if (actor.castTimer > 0) {
        actor.castTimer = Math.max(0, actor.castTimer - dt);
        const el = 1.45 - actor.castTimer;
        if (el < 0.42) {
          // Beat 1: snappy lean-back hook-set!
          const u = el / 0.42;
          const s = u * u * (3 - 2 * u);
          choreoBodyPitch = -0.22 * s;
          choreoRodTarget = actor.rodBasePitch - 0.56 * s;
          choreoRodYawOff = -0.18 * s;
        } else if (el < 0.92) {
          // Beat 2: joyful hold high as fish flies into creel hut
          choreoBodyPitch = -0.20;
          choreoRodTarget = actor.rodBasePitch - 0.52;
          choreoRodYawOff = -0.16;
        } else {
          // Beat 3: graceful cast-forward arc returning bobber onto lake!
          const u = (el - 0.92) / 0.53;
          const arc = Math.sin(u * Math.PI);
          const s = u * u * (3 - 2 * u);
          choreoBodyPitch = -0.20 * (1 - s) + 0.12 * arc;
          choreoRodTarget = actor.rodBasePitch - 0.52 * (1 - s) + 0.28 * arc;
          choreoRodYawOff = -0.16 * (1 - s);
        }
      }

      // Organic head/body rotation (figure-8 gentle breathing sway + gaze + rowing lean + catch lean!)
      const swayRoll  = Math.sin(tNow * 1.35) * 0.042 + Math.sin(tNow * 0.62) * 0.020;
      const swayPitch = Math.cos(tNow * 1.05) * 0.025;
      headPivot.rotation.set(
        actor.gazePitch + swayPitch + choreoBodyPitch + actor.rowLean,
        actor.gazeYaw,
        actor.gazeRoll + swayRoll
      );

      // 3) Advance official Pixar clip clock & 0.24s smoothstep cross-fade!
      if (actor.blendT < 1.0) actor.blendT = Math.min(1.0, actor.blendT + dt / actor.blendDur);
      const blendSmooth = actor.blendT * actor.blendT * (3 - 2 * actor.blendT);

      let activeName = actor.clip, t = actor.clipTime;
      if (actor.oneshot && animData.clips[actor.oneshot]) {
        const oc = animData.clips[actor.oneshot];
        actor.oneshotTime += dt;
        if (actor.oneshotTime >= (oc.duration || 1.2)) {
          const nextInQ = actor.oneshotQueue.shift();
          actor.prevClip = actor.oneshot;
          actor.prevTime = oc.duration || 1.2;
          actor.blendT = 0.0;
          if (nextInQ && animData.clips[nextInQ]) {
            actor.oneshot = nextInQ;
            actor.oneshotTime = 0;
            activeName = nextInQ; t = 0;
          } else {
            actor.oneshot = "";
            actor.oneshotTime = 0;
            activeName = actor.clip; t = actor.clipTime;
          }
        } else {
          activeName = actor.oneshot;
          t = actor.oneshotTime;
        }
      } else {
        const c = animData.clips[actor.clip] || animData.clips.available;
        if (c) {
          actor.clipTime = (actor.clipTime + dt) % Math.max(0.4, c.duration || 2.0);
          t = actor.clipTime;
        }
      }

      const curClip = animData.clips[activeName] || animData.clips.available;
      const prevClipObj = (actor.prevClip && animData.clips[actor.prevClip]) ? animData.clips[actor.prevClip] : null;
      if (!curClip) return;

      sampleBlendedMatrix(prevClipObj, actor.prevTime, curClip, t, blendSmooth, "Body", bodyMat);
      const wantBuiltinHat = BUILTIN_HATS[actor.hatId] || "";

      for (let i = 0; i < actor.meshes.length; i++) {
        const mesh = actor.meshes[i], nm = mesh.name;
        if ((opts.withCan || opts.withBasket) && (nm === "LeftHand" || nm === "RightHand")) { mesh.visible = false; continue; }
        if (nm.indexOf("Hat") === 0) {
          mesh.visible = (nm === wantBuiltinHat);
          if (mesh.visible) {
            sampleBlendedMatrix(prevClipObj, actor.prevTime, curClip, t, blendSmooth, nm, mesh.matrix);
            mesh.matrixWorldNeedsUpdate = true;
          }
          continue;
        }
        sampleBlendedMatrix(prevClipObj, actor.prevTime, curClip, t, blendSmooth, nm, mesh.matrix);
        mesh.matrixWorldNeedsUpdate = true;
        mesh.visible = Math.abs(mesh.matrix.determinant()) > 0.000001;

        if (mesh.userData.orbBaseColor && actor.tintHex == null) {
          const cRgb = sampleClipColor(curClip, nm, t);
          if (cRgb) mesh.material.color.setRGB(cRgb[0], cRgb[1], cRgb[2]).multiply(mesh.userData.orbBaseColor);
          else mesh.material.color.copy(mesh.userData.orbBaseColor);
        }
      }
      customHatMount.matrix.copy(bodyMat); customHatMount.matrixAutoUpdate = false;

      // 4) Organic damped watering-can / flower-basket hand spring!
      if (opts.withCan || opts.withBasket) {
        const rAcc = (choreoRodTarget - actor.rodPitch) * 115 - actor.rodPitchVel * 11.5;
        actor.rodPitchVel += rAcc * dt;
        actor.rodPitch = Math.max(-0.68, Math.min(0.68, actor.rodPitch + actor.rodPitchVel * dt));
        const wristPitch = Math.sin(tNow * 1.18) * 0.045 + Math.cos(tNow * 0.73) * 0.025;
        const wristYaw   = Math.cos(tNow * 0.85) * 0.055 + choreoRodYawOff;
        const wristRoll  = Math.sin(tNow * 1.05) * 0.04 + (opts.withCan ? (actor.rodPitch - actor.rodBasePitch) * 0.65 : 0);
        rodEuler.set(actor.rodPitch + wristPitch, actor.rodYaw + wristYaw, wristRoll);
        rodQuat.setFromEuler(rodEuler);
        rodScaleVec.setScalar(actor.rodScale);
        rodLocal.compose(actor.rodMount, rodQuat, rodScaleVec);
        rodPivot.matrix.multiplyMatrices(bodyMat, rodLocal);
        rodPivot.matrixAutoUpdate = false;
      }
    };

    Promise.all([loadGlb("assets/orb/atat-orb.glb"), animPromise]).then(function (res) {
      const tpl = res[0];
      if (!tpl) return;
      const clone = tpl.clone(true);
      const list = [];
      clone.traverse(function (o) { if (o.isMesh) list.push(o); });
      list.forEach(function (mesh) {
        modelGroup.attach(mesh);
        const mat = mesh.material ? mesh.material.clone() : new THREE.MeshStandardMaterial();
        mat.vertexColors = !!(mesh.geometry && mesh.geometry.hasAttribute("color"));
        if (mat.transparent && mat.opacity < 1) { mat.depthWrite = false; mat.side = THREE.FrontSide; }
        mesh.userData.orbBaseColor = mat.color.clone();
        if (mesh.name === "Body") {
          mesh.layers.enable(1); mesh.castShadow = true;
          if (actor.tintHex != null) {
            mat.vertexColors = false; mat.color.setHex(actor.tintHex);
            mat.roughness = 0.28; mat.metalness = 0.06; mat.clearcoat = 0.35;
          }
        }
        mesh.material = mat; mesh.matrixAutoUpdate = false;
        if (opts.hitKind) mesh.userData.hitKind = opts.hitKind;
        if (opts.miniTarget) mesh.userData.miniTarget = opts.miniTarget;
        actor.meshes.push(mesh);
      });
      actor.ready = true;
      actor.setHat(actor.hatId);
      if (opts.withCan) actor.setProp("assets/models3d/garden/prop_watering_can.glb");
      if (opts.withBasket) actor.setProp("assets/models3d/garden/prop_flower_basket.glb");
      const prevVis = actor.visible;
      actor.visible = true; actor.step(0, 0);
      actor.visible = prevVis; root.visible = prevVis;
    });

    return actor;
  }

  // Hero Official AtAt ORB standing solidly on the sunlit Spacebar meadow promenade holding its sage-copper watering can!
  const heroOrb = createOfficialOrbActor({
    parent: fullGroup,
    hatId: "none",
    withCan: true,
    baseYaw: 0.14,
    basePitch: -0.40,
    rodYaw: -0.42,
    rodPitch: 0.08,
    rodMount: new THREE.Vector3(0.96, -0.18, 0.56),
    rodScale: 2.85,
    hitKind: "orb",
  });
  heroOrb.root.scale.setScalar(0.32);
  heroOrb.root.position.set(0.36, 0.648, 2.02);

  // Subtle Focus-Walk sunlit warm halo beneath Hero ORB
  const auraGroup = new THREE.Group();
  auraGroup.position.set(0.36, 0.324, 2.02);
  fullGroup.add(auraGroup);
  const auraMat = new THREE.MeshBasicMaterial({
    map: focusWalkAuraTex,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55).rotateX(-Math.PI * 0.5), auraMat);
  auraGroup.add(auraMesh);

  // AI Buddy Cobalt-Blue ORB carrying a blooming woven flower basket across the sunlit meadow!
  const aiOrb = createOfficialOrbActor({
    parent: fullGroup,
    hatId: "none",
    tintHex: 0x2a70ff,
    withBasket: true,
    defaultClip: "working",
    baseYaw: -0.18,
    basePitch: -0.36,
    rodYaw: 0.0,
    rodPitch: 0.04,
    rodMount: new THREE.Vector3(0.0, -0.52, 0.96),
    rodScale: 2.15,
    visible: false,
  });
  aiOrb.root.scale.setScalar(0.28);

  const aiAuraRing = new THREE.Mesh(
    ripplePlaneGeo,
    new THREE.MeshBasicMaterial({
      map: featheredRippleTex,
      color: 0x5696ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  aiAuraRing.visible = false;
  fullGroup.add(aiAuraRing);

  // ── 11) True 3D Focus-Walk Mini Mode Pocket Flower-Hill Vignette (288x96) ──
  const miniOrb = createOfficialOrbActor({
    parent: miniGroup,
    hatId: "none",
    withCan: true,
    baseYaw: 0.30,
    basePitch: -0.18,
    rodYaw: -0.26,
    rodPitch: 0.08,
    rodMount: new THREE.Vector3(0.86, -0.22, 0.36),
    rodScale: 2.10,
    hitKind: "mini",
    miniTarget: "orb",
  });
  miniOrb.root.scale.setScalar(0.42);
  miniOrb.root.position.set(-0.82, 0.745, 0.18);

  const miniFlowerNodes = [];
  function mountMiniProp(glbPath, target, pos, scale, rotY, isFlower) {
    loadGlb(glbPath).then(function (g) {
      if (!g) return;
      const c = g.clone(true);
      c.position.set(pos[0], pos[1], pos[2]);
      c.scale.setScalar(scale);
      if (rotY) c.rotation.y = rotY;
      enableShadows(c, true, true);
      c.traverse(function (o) {
        if (o.isMesh) { o.userData.hitKind = "mini"; o.userData.miniTarget = target; }
      });
      miniGroup.add(c);
      if (isFlower) miniFlowerNodes.push({ node: c, ph: pos[0] * 1.7 + pos[2] * 2.1 });
    });
  }
  // Layered, lush bouquet-like pocket flower hillock with genuine 3D depth (zero flat shelf lineup!)
  mountMiniProp("assets/models3d/garden/flower_sunflower.glb",  "bouquet", [ 0.88, 0.37, -0.26], 1.06, -0.18, true);
  mountMiniProp("assets/models3d/garden/flower_lavender.glb",   "bouquet", [ 1.46, 0.34, -0.20], 1.02,  0.30, true);
  mountMiniProp("assets/models3d/garden/flower_tulip.glb",      "bouquet", [ 0.22, 0.30,  0.04], 1.08,  0.22, true);
  mountMiniProp("assets/models3d/garden/flower_hydrangea.glb",  "bouquet", [ 0.96, 0.33,  0.26], 1.12, -0.35, true);
  mountMiniProp("assets/models3d/garden/flower_chamomile.glb",  "bouquet", [ 1.62, 0.28,  0.22], 0.94,  0.55, true);
  mountMiniProp("assets/models3d/garden/prop_flower_basket.glb","bouquet", [-0.26, 0.27,  0.46], 0.92,  0.20, false);

  // Cute fluttering golden butterfly orbiting above the pocket flower hillock!
  const miniButterflyGroup = new THREE.Group();
  const miniWingGeo = new THREE.PlaneGeometry(0.13, 0.10);
  const miniWingMat = new THREE.MeshBasicMaterial({ color: 0xf7cf68, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const miniLw = new THREE.Mesh(miniWingGeo, miniWingMat); miniLw.position.x = -0.065;
  const miniRw = new THREE.Mesh(miniWingGeo, miniWingMat); miniRw.position.x =  0.065;
  miniButterflyGroup.add(miniLw); miniButterflyGroup.add(miniRw);
  miniGroup.add(miniButterflyGroup);

  // ── 12) Toggleable Soft Drifting Clouds + Fluttering Garden Butterflies + Ambient Fireflies/Petals ──
  const cloudGroup = new THREE.Group();
  fullGroup.add(cloudGroup);
  const cloudPuffs = [];
  function makeCloudTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    [[92, 68, 56], [136, 56, 66], [176, 70, 48]].forEach(function (b) {
      const gr = g.createRadialGradient(b[0], b[1], 4, b[0], b[1], b[2]);
      gr.addColorStop(0.0, "rgba(255,255,255,0.42)");
      gr.addColorStop(0.55, "rgba(255,255,255,0.16)");
      gr.addColorStop(1.0, "rgba(255,255,255,0.0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 128);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const cloudTex = makeCloudTexture();
  [
    { x: -4.2, y: 2.35, z: -1.6, sx: 4.8, sy: 2.3, spd: 0.16 },
    { x:  4.5, y: 2.55, z:  1.1, sx: 4.2, sy: 2.0, spd: 0.12 },
  ].forEach(function (cd) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(cd.sx, cd.sy).rotateX(-Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.36, depthWrite: false })
    );
    m.position.set(cd.x, cd.y, cd.z);
    cloudGroup.add(m);
    cloudPuffs.push({ mesh: m, x: cd.x, spd: cd.spd });
  });

  // Three fluttering sunlit pastel butterflies orbiting the blooming meadow
  const butterflies = [];
  const wingGeo = new THREE.PlaneGeometry(0.14, 0.11);
  [0xf6cf6e, 0xf3a8bc, 0x9cd2f6].forEach(function (colHex, idx) {
    const bg = new THREE.Group();
    const wm = new THREE.MeshBasicMaterial({ color: colHex, side: THREE.DoubleSide, transparent: true, opacity: 0.90 });
    const lw = new THREE.Mesh(wingGeo, wm); lw.position.x = -0.07;
    const rw = new THREE.Mesh(wingGeo, wm); rw.position.x =  0.07;
    bg.add(lw); bg.add(rw);
    fullGroup.add(bg);
    butterflies.push({ group: bg, lw: lw, rw: rw, ph: idx * 2.1, rX: 3.4 + idx * 1.35, rZ: 1.2 + idx * 0.42 });
  });

  const ambientGeo = new THREE.SphereGeometry(0.042, 8, 6);
  const ambientMeshes = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(ambientGeo, new THREE.MeshBasicMaterial({ color: 0xffd888, transparent: true, opacity: 0.75 }));
    m.visible = false;
    fullGroup.add(m);
    ambientMeshes.push({
      mesh: m,
      x: (Math.random() - 0.5) * 16.0,
      y: 0.7 + Math.random() * 2.4,
      z: (Math.random() - 0.5) * 6.0,
      ph: Math.random() * Math.PI * 2,
    });
  }

  const ripples3d = [], motes3d = [], harvestPetals3d = [], sprinklerPivots = [];
  const petalGeo = new THREE.PlaneGeometry(0.11, 0.085);

  function spawnRipple3d(x, z, colHex, maxScale, durSec, alpha) {
    const m = new THREE.Mesh(
      ripplePlaneGeo,
      new THREE.MeshBasicMaterial({
        map: featheredRippleTex,
        color: colHex || 0xaad8f4,
        transparent: true,
        opacity: alpha || 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    m.position.set(x + (Math.random() - 0.5) * 0.12, KEY_PIVOT_Y + BED_TOP_Y + 0.018, z + (Math.random() - 0.5) * 0.12);
    m.scale.setScalar(0.24);
    fxGroup.add(m);
    ripples3d.push({ mesh: m, t: 0, dur: durSec || 0.58, maxScale: maxScale || 1.05, startAlpha: alpha || 0.24 });
  }
  function spawnMotes3d(x, y, z, count, colHex) {
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: warmGlowTex,
          color: colHex || 0xffe4a8,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.position.set(x + (Math.random() - 0.5) * 0.28, y, z + (Math.random() - 0.5) * 0.28);
      const baseSc = 0.15 + Math.random() * 0.10;
      sp.scale.set(baseSc, baseSc, 1);
      fxGroup.add(sp);
      const a = Math.random() * Math.PI * 2;
      const spd = 0.20 + Math.random() * 0.32;
      motes3d.push({
        mesh: sp, baseSc: baseSc,
        vx: Math.cos(a) * spd, vy: 0.58 + Math.random() * 0.50, vz: Math.sin(a) * spd,
        t: 0, dur: 0.68 + Math.random() * 0.28,
      });
    }
  }
  function spawnHarvestPetals(x0, z0, x1, z1, colHex, count) {
    for (let i = 0; i < (count || 6); i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colHex || 0xf2a69c, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
      const pm = new THREE.Mesh(petalGeo, mat);
      pm.position.set(x0 + (Math.random() - 0.5) * 0.30, 0.62 + Math.random() * 0.22, z0 + (Math.random() - 0.5) * 0.30);
      fxGroup.add(pm);
      harvestPetals3d.push({
        mesh: pm,
        x0: pm.position.x, y0: pm.position.y, z0: pm.position.z,
        x1: x1 + (Math.random() - 0.5) * 0.25, z1: z1 + (Math.random() - 0.5) * 0.25,
        arcH: 1.05 + Math.random() * 0.65,
        swirl: (Math.random() - 0.5) * 0.65,
        spin: 3.5 + Math.random() * 3.5,
        t: -i * 0.04, dur: 0.82 + Math.random() * 0.22,
      });
    }
  }
  function popHtmlText(text, worldPos, color) {
    if (!fxLayer) return;
    const p = worldPos.clone().project(camera);
    const px = Math.max(64, Math.min(viewW - 64, Math.round((p.x * 0.5 + 0.5) * viewW)));
    const py = Math.max(44, Math.min(viewH - 36, Math.round((-p.y * 0.5 + 0.5) * viewH)));
    const el = document.createElement("div");
    el.className = "fx-float-text";
    el.textContent = text;
    el.style.left = px + "px";
    el.style.top = py + "px";
    el.style.color = color || "#ffffff";
    fxLayer.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1140);
  }

  // ── 14) Runtime State & Sunlit Mood Sync (Morning Meadow Default <-> Golden Afternoon) ──
  let viewW = 860, viewH = 378;
  let isMini = false;
  let sunMood = "morning"; // "morning" | "golden"
  let showClouds = true;
  let detailMode = false;
  let weatherKind = "clear";
  let heatmapMode = false;
  let paintMode = null;
  let hoveredKeyId = "";
  let hoveredLandmark = "";
  const landmarkNodes = [];
  let stateRef = null;
  let aiActive = false, aiBlend = 0;
  let aiPos = { x: 1.85, z: -0.25 }, aiTarget = { x: 1.85, z: -0.25 }, aiPatrolTimer = 3.2;
  let aiHeading = -0.30, aiWalkPhase = 0;
  let gazeHoldTimer = 0, idleActTimer = 3.2, idleGazeTimer = 2.4;
  let idleGazeTarget = { yaw: 0.16, pitch: -0.38, roll: 0 };
  let simTime = 0, lastTs = performance.now();

  function updateCamera() {
    camera.aspect = Math.max(0.5, viewW / Math.max(1, viewH));
    camera.updateProjectionMatrix();
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const tanV = Math.tan(vFov * 0.5);
    const tanH = tanV * camera.aspect;

    if (isMini) {
      // Warm 28° Focus-Walk pocket diorama angle with full breathing room around the smooth oak base!
      const spanW = 6.24, spanH = 2.30;
      const dist = Math.max((spanW * 0.5) / tanH, (spanH * 0.5) / tanV) * 1.03;
      const dir = new THREE.Vector3(0, 0.92, 1.82).normalize();
      camera.position.copy(dir.multiplyScalar(dist)).add(new THREE.Vector3(0, 0.36, 0.04));
      camera.lookAt(0, 0.36, 0.04);
      return;
    }

    // Symmetrical Focus-Walk sunlit meadow angle (balanced 3D tilt showing full pillar heights without front-row occlusion!)
    const spanW = heatmapMode ? 20.5 : 20.2;
    const spanH = heatmapMode ? 8.65 : 8.40;
    const dist = Math.max((spanW * 0.5) / tanH, (spanH * 0.5) / tanV) * 1.02;
    const dir = heatmapMode
      ? new THREE.Vector3(0, 1.12, 1.14).normalize()
      : new THREE.Vector3(0, 1.24, 1.05).normalize();
    const target = new THREE.Vector3(0.46, heatmapMode ? 0.42 : 0.30, -0.08);
    camera.position.copy(dir.multiplyScalar(dist)).add(target);
    camera.lookAt(target);
  }

  function resize(w, h) {
    viewW = Math.max(180, Math.round(w));
    viewH = Math.max(56, Math.round(h));
    const pr = Math.min(3, Math.max(window.devicePixelRatio || 2, 2));
    renderer.setPixelRatio(pr);
    renderer.setSize(viewW, viewH, false);
    updateCamera();
    if (isMini) miniOrb.step(0.016, simTime);
    else heroOrb.step(0.016, simTime);
    renderer.render(scene, camera);
  }

  function applyThemeColors() {
    const gold = sunMood === "golden";
    renderer.toneMappingExposure = gold ? 1.06 : 1.00;
    scene.environment = gold ? goldenEnv.texture : morningEnv.texture;
    scene.environmentIntensity = gold ? 0.50 : 0.56;

    hemiLight.color.setHex(gold ? 0xffe4b8 : 0xf4faff);
    hemiLight.groundColor.setHex(gold ? 0xcda46e : 0xd6ccb4);
    hemiLight.intensity = gold ? 0.80 : 0.86;

    sunLight.color.setHex(gold ? 0xffc992 : 0xfff8ea);
    sunLight.intensity = gold ? 2.32 : 1.92;
    sunLight.position.set(gold ? -11.8 : -7.5, gold ? 9.6 : 16.5, gold ? 7.2 : 8.2);

    fillLight.color.setHex(gold ? 0xf2bc88 : 0xc2e2f8);
    fillLight.intensity = gold ? 0.54 : 0.54;
    orbRimLight.intensity = 1.85;

    steppingStoneMats.forEach(function (m) { m.color.setHex(gold ? 0xede0c8 : 0xeae4d6); });
    auraGroup.visible = !heatmapMode;
    auraMat.opacity = gold ? 0.44 : 0.30;

    Object.keys(SOIL_STYLE).forEach(function (sid) {
      const s = SOIL_STYLE[sid];
      if (s.water) {
        soilWaterMats[sid].color.setHex(gold ? s.golden : s.morning);
        soilWaterMats[sid].emissive.setHex(gold ? s.emitG : s.emitM);
        soilWaterMats[sid].emissiveIntensity = gold ? s.emitStrG : s.emitStrM;
        soilBedMats[sid].color.setHex(gold ? s.bedG : s.bedM);
      } else {
        soilLandMats[sid].color.setHex(gold ? s.golden : s.morning);
      }
    });
  }

  function getKeySoilId(kid) {
    if (!stateRef || !stateRef.soils) return DATA.STARTER_SOILS[kid] || "ivory";
    return stateRef.soils[kid] || DATA.STARTER_SOILS[kid] || "ivory";
  }
  function getKeyBuildingId(kid) {
    if (!stateRef || !stateRef.buildings) return "";
    return stateRef.buildings[kid] || "";
  }
  function getPlotState(kid) {
    if (!stateRef || !stateRef.plots) return null;
    return stateRef.plots[kid] || null;
  }

  function syncVisualState() {
    if (!keysBuilt) return;
    sprinklerPivots.length = 0;
    let maxHeat = (stateRef && stateRef.maxKeyHeat) ? Math.max(1, stateRef.maxKeyHeat) : 1;
    if (stateRef && stateRef.keyPresses) {
      Object.keys(stateRef.keyPresses).forEach(function (kid) {
        const v = stateRef.keyPresses[kid] || 0;
        if (v > maxHeat) maxHeat = v;
      });
    }

    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const kn = keyNodes[k.id];
      if (!kn) return;
      const sid = getKeySoilId(k.id);
      const sdef = DATA.SOILS[sid] || DATA.SOILS.ivory;
      const st = SOIL_STYLE[sid] || SOIL_STYLE.ivory;
      const bldgId = getKeyBuildingId(k.id);
      const plot = getPlotState(k.id);

      // 1) Soil terrain material + sunlit stepping stones / lotus pond decor
      if (kn.curSoil !== sid) {
        kn.curSoil = sid;
        kn.bedPlate.visible = !!st.water;
        if (st.water) {
          kn.mainMesh.material = soilWaterMats[sid];
          kn.bedPlate.material = soilBedMats[sid];
        } else {
          kn.mainMesh.material = soilLandMats[sid];
        }
        while (kn.decorMount.children.length) kn.decorMount.remove(kn.decorMount.children[0]);
        if (sid === "pond") {
          loadGlb("assets/models3d/prop_lotus.glb").then(function (lg) {
            if (!lg || kn.curSoil !== "pond") return;
            const spots = k.id === "SPACE"
              ? [[-2.45, 0.02, -0.08, 0.56], [-1.15, 0.02, 0.14, 0.44], [2.25, 0.02, -0.10, 0.52]]
              : [[0.04, 0.02, -0.04, 0.46]];
            spots.forEach(function (sp, idx) {
              const c = lg.clone(true);
              c.scale.setScalar(sp[3]);
              c.position.set(sp[0], sp[1], sp[2]);
              c.rotation.y = kn.phase + idx * 1.4;
              kn.decorMount.add(c);
            });
          });
        } else if (sid === "path") {
          function mountStones(sg) {
            if (!sg || kn.curSoil !== "path") return;
            const spots = k.id === "SPACE"
              ? [[-2.55, 0.0, 0.05, 1.15, 0.12], [-1.42, 0.0, -0.06, 1.10, -0.15], [-0.36, 0.0, 0.04, 1.05, 0.22], [2.42, 0.0, -0.04, 1.14, -0.10]]
              : [[0, 0, 0, k.w >= 1.75 ? 1.14 : 0.94, (k.r % 2 === 0 ? 0.12 : -0.18) + (k.x * 0.25)]];
            spots.forEach(function (sp) {
              const c = sg.clone(true);
              c.position.set(sp[0], sp[1], sp[2]);
              c.scale.setScalar(sp[3]);
              c.rotation.y = sp[4];
              c.traverse(function (o) {
                if (o.isMesh && o.material && o.material.name && o.material.name.indexOf("FlagStone") >= 0) {
                  const nm = o.material.clone();
                  nm.color.setHex(sunMood === "golden" ? 0xede0c8 : 0xeae4d6);
                  o.material = nm;
                  steppingStoneMats.push(nm);
                }
              });
              enableShadows(c, false, true);
              kn.decorMount.add(c);
            });
            // Tuck charming flower tufts at far left/right corners of the sunny Spacebar promenade!
            if (k.id === "SPACE") {
              const tg = getLoadedGlb("assets/models3d/garden/prop_meadow_tuft.glb");
              if (tg) {
                [[-3.12, 0, -0.18, 1.05], [3.08, 0, 0.14, 1.02]].forEach(function (tp, ti) {
                  const tc = tg.clone(true);
                  tc.position.set(tp[0], tp[1], tp[2]);
                  tc.scale.setScalar(tp[3]);
                  tc.rotation.y = ti * 1.4;
                  kn.decorMount.add(tc);
                });
              }
            }
          }
          const readyS = getLoadedGlb("assets/models3d/garden/prop_stepping_stones.glb");
          if (readyS) mountStones(readyS);
          else loadGlb("assets/models3d/garden/prop_stepping_stones.glb").then(mountStones);
        }
      }
      kn.decorMount.visible = !heatmapMode && (!bldgId || sid === "pond");

      // 2) Quiet corner legend texture
      const legKey = (st.water ? "W" : "L") + "|" + (heatmapMode ? "H" : "0");
      if (kn.curLegendKey !== legKey) {
        kn.curLegendKey = legKey;
        const old = kn.legMat.map;
        kn.legMat.map = makeLegendTexture(k.label, !!st.water, heatmapMode);
        kn.legMat.needsUpdate = true;
        if (old) old.dispose();
      }

      // 3) Functional Garden Building (on path keys)
      if (kn.curBuilding !== bldgId) {
        kn.curBuilding = bldgId;
        while (kn.bldgMount.children.length) kn.bldgMount.remove(kn.bldgMount.children[0]);
        const bdef = bldgId ? DATA.BLDG_BY_ID[bldgId] : null;
        if (bdef && bdef.model) {
          loadGlb("assets/models3d/garden/" + bdef.model).then(function (bg) {
            if (!bg || kn.curBuilding !== bldgId) return;
            const c = bg.clone(true);
            const sc = bldgId === "greenhouse" ? 0.96 : (bldgId === "arch" ? 1.04 : 0.92);
            c.scale.setScalar(sc);
            c.position.set(0, 0, -0.02);
            enableShadows(c, true, true);
            c.traverse(function (o) {
              if (o.isMesh) { o.userData.hitKind = "key"; o.userData.keyId = k.id; }
            });
            kn.bldgMount.add(c);
            if (bldgId === "sprinkler") sprinklerPivots.push(c);
          });
        }
      }
      kn.bldgMount.visible = !heatmapMode;

      // 4) Lush Multi-Cluster 3D Botanical Flowers (Fills Beds Edge-to-Edge, Melts Keyboard Grid!)
      let wantPlantGlb = "";
      let budTint = sdef.budColor || 0xe8d8c8;
      let wantDew = false;
      if (!heatmapMode && sdef.plantable && !bldgId && plot) {
        const stg = plot.stage || 0;
        const fl = DATA.FLOWER_BY_ID[plot.flowerId];
        if (stg <= 0) wantPlantGlb = "assets/models3d/garden/stage_seed.glb";
        else if (stg === 1) wantPlantGlb = "assets/models3d/garden/stage_sprout.glb";
        else if (stg === 2) wantPlantGlb = "assets/models3d/garden/stage_bud.glb";
        else if (fl && fl.model) {
          wantPlantGlb = "assets/models3d/garden/" + fl.model;
          wantDew = !!plot.dew;
        }
        if (fl && fl.hex) budTint = parseInt(fl.hex.replace("#", ""), 16);
      }
      const plantKey = wantPlantGlb + "|" + budTint;
      if (kn.curPlantKey !== plantKey) {
        const prevWas = kn.curPlantKey;
        kn.curPlantKey = plantKey;
        while (kn.plantMount.children.length) kn.plantMount.remove(kn.plantMount.children[0]);
        if (wantPlantGlb) {
          function prepPlantClone(src, sc, px, pz, ry) {
            const c = src.clone(true);
            c.scale.setScalar(sc);
            c.position.set(px, 0, pz);
            c.rotation.y = ry;
            enableShadows(c, true, false);
            c.traverse(function (o) {
              if (o.isMesh) {
                o.userData.hitKind = "key"; o.userData.keyId = k.id;
                if (o.material && o.material.name && o.material.name.indexOf("BudPetal") >= 0) {
                  const nm = o.material.clone();
                  nm.color.setHex(budTint);
                  o.material = nm;
                }
              }
            });
            return c;
          }
          function mountPlant(pg) {
            if (!pg || kn.curPlantKey !== plantKey) return;
            const isFull = wantPlantGlb.indexOf("flower_") >= 0;
            const isBud = wantPlantGlb.indexOf("stage_bud") >= 0;
            const isSprout = wantPlantGlb.indexOf("stage_sprout") >= 0;
            const rot0 = (kn.phase * 0.7) % (Math.PI * 2);

            if (isFull) {
              if (k.w >= 1.5) {
                // Wide keys (Shift/Tab/Caps/Enter/Ctrl) get 3 staggered lush clusters spanning edge-to-edge!
                const span = k.w * 0.28;
                kn.plantMount.add(prepPlantClone(pg, 1.30 + Math.sin(kn.phase) * 0.06, -span, -0.05, rot0));
                kn.plantMount.add(prepPlantClone(pg, 1.44 + Math.cos(kn.phase) * 0.06,  0.04,  0.07, rot0 + 1.85));
                kn.plantMount.add(prepPlantClone(pg, 1.24 + Math.sin(kn.phase + 1.2) * 0.06, span, -0.04, rot0 + 3.7));
              } else {
                // Standard keys get 2 overlapping lush clusters so adjacent blooms form a seamless sea of flowers!
                kn.plantMount.add(prepPlantClone(pg, 1.40 + Math.sin(kn.phase) * 0.08,  0.10, -0.07, rot0));
                kn.plantMount.add(prepPlantClone(pg, 1.06 + Math.cos(kn.phase) * 0.06, -0.20,  0.13, rot0 + 2.15));
              }
            } else {
              // Buds & sprouts get generous botanical scale + soft grass tufts so no plot looks bare!
              const baseSc = isBud ? 1.32 : 1.24;
              kn.plantMount.add(prepPlantClone(pg, baseSc, 0.04, -0.03, rot0));
              if (k.w >= 1.5 && isBud) {
                kn.plantMount.add(prepPlantClone(pg, 1.08, -k.w * 0.26, 0.06, rot0 + 1.6));
                kn.plantMount.add(prepPlantClone(pg, 1.05,  k.w * 0.26, -0.04, rot0 + 3.1));
              }
              if (isBud || isSprout) {
                const tuft = getLoadedGlb("assets/models3d/garden/prop_meadow_tuft.glb");
                if (tuft) {
                  kn.plantMount.add(prepPlantClone(tuft, isBud ? 0.92 : 0.78, -0.20, 0.14, rot0 + 1.1));
                }
              }
            }

            if (prevWas) {
              kn.plantScale = 0.62;
              kn.plantScaleVel = 5.2;
            }
          }
          const readyP = getLoadedGlb(wantPlantGlb);
          if (readyP) mountPlant(readyP);
          else loadGlb(wantPlantGlb).then(mountPlant);
        }
      }
      kn.plantMount.visible = !!wantPlantGlb && !heatmapMode;
      kn.dewHalo.visible = wantDew && !heatmapMode;

      // 5) Unified Sunlit Focus-Walk Frosted Botanical Glass 3D Thermal Columns + Warm Contour Mist!
      if (heatmapMode) {
        const presses = (stateRef && stateRef.keyPresses && stateRef.keyPresses[k.id]) || 0;
        const perceptual = computeHeatNorm(presses, maxHeat);
        kn.heatNorm = perceptual;
        // Crisp sunlit frosted-glass skyline right on the live meadow lawn: flush dewdrop-glass (0.075), rising dramatically up to 1.24!
        const maxH = k.id === "SPACE" ? 0.24 : (k.w >= 2.0 ? 0.48 : 1.16);
        kn.heatTargetLift = presses > 0 ? (0.12 + Math.pow(perceptual, 1.50) * maxH) : 0.075;

        kn.mainMesh.visible = false;
        kn.bedPlate.visible = false;
        kn.legPlane.visible = false;
        kn.heatPrismMesh.visible = true;
        kn.heatPrismMesh.material = getCrystalMaterial(presses, perceptual);
        kn.heatPrismMesh.castShadow = false;
      } else {
        kn.heatTargetLift = 0.085;
        kn.heatPrismMesh.visible = false;
        kn.mainMesh.visible = true;
        kn.legPlane.visible = true;
        kn.bedPlate.visible = !!st.water;
        kn.mainMesh.material = st.water ? soilWaterMats[sid] : soilLandMats[sid];
      }
    });

    // Keep our EXACT sunlit meadow, fences, border flowers, conservatory, windmill & stall 100% ALIVE!
    // Only tuck away the front Spacebar Flower Basket + ORB so Spacebar stays unobstructed!
    if (meadowBaseObj) meadowBaseObj.visible = true;
    borderDecorGroup.visible = true;
    heatFloorMesh.visible = heatmapMode;
    if (heatmapMode) {
      updateGaussianHeatFloor(stateRef ? stateRef.keyPresses : null, maxHeat);
    }

    for (let li = 0; li < landmarkNodes.length; li++) {
      const lm = landmarkNodes[li];
      lm.node.visible = !(heatmapMode && lm.kind === "bouquet");
    }

    heroOrb.visible = !heatmapMode;
    auraGroup.visible = !heatmapMode;
    cloudGroup.visible = showClouds && !heatmapMode;
  }

  function pickRandomPlantableKey() {
    const cands = [];
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const s = DATA.SOILS[getKeySoilId(k.id)];
      if (s && s.plantable && !getKeyBuildingId(k.id)) cands.push(k);
    });
    return cands.length ? cands[Math.floor(Math.random() * cands.length)] : DATA.KEY_BY_ID.H;
  }

  // ── 15) Raycast Hit-Testing ──
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function hitTest(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    if (isMini) {
      const hits = raycaster.intersectObjects(miniGroup.children, true);
      for (let i = 0; i < hits.length; i++) {
        const ud = hits[i].object.userData;
        if (ud && ud.hitKind === "mini" && ud.miniTarget) return { kind: "mini", target: ud.miniTarget };
        if (ud && ud.hitKind === "mini_drag") return { kind: "mini_drag" };
      }
      return { kind: "empty" };
    }

    const hits = raycaster.intersectObjects(fullGroup.children, true);
    for (let i = 0; i < hits.length; i++) {
      const ud = hits[i].object.userData;
      if (!ud || !ud.hitKind) continue;
      if (ud.hitKind === "orb" && !paintMode && !heatmapMode) return { kind: "orb" };
      if (ud.hitKind === "landmark" && !paintMode && !heatmapMode) return { kind: "landmark", landmark: ud.landmark };
      if (ud.hitKind === "key" && ud.keyId) return { kind: "key", keyId: ud.keyId, buildingId: getKeyBuildingId(ud.keyId) };
      if (ud.hitKind === "rim") return { kind: "rim" };
    }
    return { kind: "empty" };
  }

  // ── 16) 60fps Main 3D Animation Loop ──
  function renderStep(dt) {
    simTime += dt;

    voronoiTex.offset.x = (simTime * 0.013) % 1;
    voronoiTex.offset.y = (simTime * 0.008) % 1;

    // Autonomous Pixar Idle Life Choreographer
    idleActTimer -= dt;
    if (idleActTimer <= 0) {
      const idleClips = ["lookAround", "glassesPush", "wink", "grooving", "stretching", "thinking"];
      const pick = idleClips[Math.floor(Math.random() * idleClips.length)];
      if (isMini && !miniOrb.oneshot) miniOrb.playOneshot(pick);
      else if (!isMini && !heroOrb.oneshot && heroOrb.castTimer <= 0) heroOrb.playOneshot(pick);
      idleActTimer = 4.2 + Math.random() * 3.8;
    }

    gazeHoldTimer = Math.max(0, gazeHoldTimer - dt);
    if (gazeHoldTimer <= 0) {
      idleGazeTimer -= dt;
      if (idleGazeTimer <= 0) {
        const spots = [
          { yaw:  0.34, pitch: -0.34, roll: -0.04 },
          { yaw: -0.28, pitch: -0.44, roll:  0.05 },
          { yaw:  0.06, pitch: -0.40, roll:  0.00 },
          { yaw:  0.40, pitch: -0.42, roll: -0.04 },
          { yaw: -0.36, pitch: -0.36, roll:  0.04 },
        ];
        idleGazeTarget = spots[Math.floor(Math.random() * spots.length)];
        idleGazeTimer = 2.2 + Math.random() * 2.4;
      }
      heroOrb.targetYaw   = idleGazeTarget.yaw;
      heroOrb.targetPitch = idleGazeTarget.pitch;
      heroOrb.targetRoll  = idleGazeTarget.roll;
      miniOrb.targetYaw   = idleGazeTarget.yaw * 0.75;
      miniOrb.targetPitch = -0.14 + (idleGazeTarget.pitch + 0.40) * 0.6;
    }

    if (isMini) {
      miniOrb.root.position.y = 0.745 + miniOrb.hopY * 0.38;
      miniOrb.step(dt, simTime);
      for (let i = 0; i < miniFlowerNodes.length; i++) {
        const mf = miniFlowerNodes[i];
        mf.node.rotation.z = Math.sin(simTime * 1.65 + mf.ph) * 0.055;
      }
      const ba = simTime * 0.85 + 0.6;
      miniButterflyGroup.position.set(0.88 + Math.cos(ba) * 0.72, 1.18 + Math.sin(simTime * 2.6) * 0.14, Math.sin(ba * 1.5) * 0.36);
      miniButterflyGroup.rotation.y = Math.atan2(-Math.sin(ba) * 0.72, Math.cos(ba * 1.5) * 0.36 * 1.5);
      const bflap = Math.sin(simTime * 16.0) * 0.72;
      miniLw.rotation.y =  bflap;
      miniRw.rotation.y = -bflap;
      renderer.render(scene, camera);
      return;
    }

    const highlightSet = {};
    if (paintMode && paintMode.kind === "building" && hoveredKeyId) {
      (DATA.NEIGHBORS[hoveredKeyId] || []).forEach(function (nid) { highlightSet[nid] = true; });
    }

    const steps = dt > 0.025 ? 2 : 1;
    const stepDt = dt / steps;

    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const kn = keyNodes[k.id];
      if (!kn) return;
      kn.pulse = Math.max(0, kn.pulse - dt * 2.2);
      kn.aiPulse = Math.max(0, kn.aiPulse - dt * 1.4);
      const tgtH = (hoveredKeyId === k.id) ? 1.0 : 0.0;
      kn.hover += (tgtH - kn.hover) * Math.min(1, dt * 14);

      const tgtY = kn.hover * 0.022;
      for (let si = 0; si < steps; si++) {
        const acc = (tgtY - kn.disp) * 245 - kn.vel * 23;
        kn.vel += acc * stepDt;
        kn.disp = Math.max(-0.08, Math.min(0.04, kn.disp + kn.vel * stepDt));

        const tAcc = (0 - kn.tilt) * 215 - kn.tiltVel * 20;
        kn.tiltVel += tAcc * stepDt;
        kn.tilt = Math.max(-0.04, Math.min(0.065, kn.tilt + kn.tiltVel * stepDt));

        const pAcc = (1.0 - kn.plantScale) * 195 - kn.plantScaleVel * 15;
        kn.plantScaleVel += pAcc * stepDt;
        kn.plantScale = Math.max(0.45, Math.min(1.28, kn.plantScale + kn.plantScaleVel * stepDt));
      }

      // Silky architectural crystal height spring in Obsidian Heatmap Mode (zero deformation of meadow soil beds!)
      if (heatmapMode) {
        const tgtLift = kn.heatTargetLift + kn.hover * 0.08;
        kn.curHeatLift += (tgtLift - kn.curHeatLift) * Math.min(1, dt * 11);
        kn.heatPrismMesh.scale.set(1.0, Math.max(0.05, kn.curHeatLift), 1.0);
      } else {
        kn.curHeatLift = 0.068;
      }

      kn.pivot.position.y = KEY_PIVOT_Y + kn.disp;
      kn.pivot.rotation.x = kn.tilt;

      // Living harmonic breeze rippling across all 60 flower clusters!
      if (kn.plantMount.visible) {
        const wind = Math.sin(simTime * 1.55 + kn.wx * 0.42 + kn.wz * 0.65);
        const rustle = kn.pulse * 0.14;
        kn.plantMount.rotation.z = wind * 0.055 + Math.sin(simTime * 8.0 + kn.phase) * rustle;
        kn.plantMount.rotation.x = Math.cos(simTime * 1.25 + kn.phase) * 0.032;
        const sy = kn.plantScale;
        const sxz = 1.0 / Math.sqrt(Math.max(0.5, sy));
        kn.plantMount.scale.set(sxz, sy, sxz);
      }

      if (kn.dewHalo.visible) {
        const dp = 0.48 + 0.22 * Math.sin(simTime * 2.8 + kn.phase);
        kn.dewHalo.material.opacity = dp * 0.62;
        const dsc = 0.56 + 0.12 * Math.sin(simTime * 2.2 + kn.phase);
        kn.dewHalo.scale.set(dsc, dsc, 1);
      }

      // Whisper-quiet idle legend: flowers dominate at rest, crystal-clear when 键位字母 / 热力图 is ON!
      const showSharpLeg = heatmapMode || detailMode;
      const baseOp = heatmapMode ? 0.96 : (detailMode ? 0.92 : 0.16);
      kn.legMat.opacity = Math.min(0.98, baseOp + kn.pulse * 0.55 + kn.hover * 0.42);
      if (kn.legMat.depthTest === showSharpLeg) {
        kn.legMat.depthTest = !showSharpLeg;
        kn.legMat.needsUpdate = true;
      }
      kn.legPlane.position.y = BED_TOP_Y + (heatmapMode ? 0.024 : (detailMode ? 0.12 : 0.012));

      if (kn.aiPulse > 0.02) {
        kn.underglowMat.color.setHex(0x4d9eff);
        kn.underglowMat.opacity = kn.aiPulse * 0.36;
      } else if (highlightSet[k.id] || (paintMode && kn.hover > 0.08)) {
        kn.underglowMat.color.setHex(0x256bff);
        kn.underglowMat.opacity = 0.50;
      } else if (kn.pulse > 0.02) {
        kn.underglowMat.color.setHex(0xfff0c4);
        kn.underglowMat.opacity = kn.pulse * 0.28;
      } else if (kn.hover > 0.06) {
        kn.underglowMat.color.setHex(heatmapMode ? 0x256bff : 0xfff6dc);
        kn.underglowMat.opacity = kn.hover * (heatmapMode ? 0.38 : 0.24);
      } else {
        kn.underglowMat.opacity = 0;
      }
    });

    for (let i = 0; i < sprinklerPivots.length; i++) sprinklerPivots[i].rotation.y += dt * 1.8;
    if (windmillSails) windmillSails.rotation.z -= dt * 0.92;

    // Gentle hover pop on clickable 3D landmarks + joyful ready bob on Flower Basket when >= 3 flowers!
    const basketReady = !!(stateRef && stateRef.basket && stateRef.basket.length >= 3);
    for (let li = 0; li < landmarkNodes.length; li++) {
      const lm = landmarkNodes[li];
      const isHov = hoveredLandmark === lm.kind && !paintMode && !heatmapMode;
      const readyPulse = (lm.kind === "bouquet" && basketReady && !paintMode && !heatmapMode) ? (1 + Math.sin(simTime * 3.0) * 0.032) : 1.0;
      const tgtScale = lm.baseScale * (isHov ? 1.10 : readyPulse);
      lm.curScale += (tgtScale - lm.curScale) * Math.min(1, dt * 12);
      lm.node.scale.setScalar(lm.curScale);
      const bobY = (lm.kind === "bouquet" && basketReady && !paintMode && !heatmapMode) ? Math.max(0, Math.sin(simTime * 3.0)) * 0.025 : 0;
      lm.node.position.y = lm.baseY + (isHov ? 0.035 : bobY);
    }

    // Hero ORB tending flowers on the sunny Spacebar stepping-stone promenade
    const spaceDip = keyNodes.SPACE ? Math.max(0, -keyNodes.SPACE.disp) : 0;
    heroOrb.root.position.set(0.36, 0.648 - spaceDip + heroOrb.hopY, 2.02);
    heroOrb.step(dt, simTime);
    const auraPulse = 0.98 + 0.03 * Math.sin(simTime * 1.6);
    auraGroup.position.set(0.36, 0.324 - spaceDip, 2.02);
    auraGroup.scale.setScalar(auraPulse);

    // Living AI Buddy Cobalt ORB gliding across sunlit flowerbeds with brimming flower basket!
    aiBlend += ((aiActive && !heatmapMode ? 1.0 : 0.0) - aiBlend) * Math.min(1, dt * 3.0);
    aiOrb.visible = aiBlend > 0.03;
    aiAuraRing.visible = aiOrb.visible;
    if (aiOrb.visible) {
      aiPatrolTimer -= dt;
      if (aiPatrolTimer <= 0) {
        const tgt = pickRandomPlantableKey();
        if (tgt) aiTarget = { x: tgt.cx - 7.5, z: tgt.cy - 2.5 };
        aiPatrolTimer = 4.2 + Math.random() * 2.4;
      }
      const dx = aiTarget.x - aiPos.x, dz = aiTarget.z - aiPos.z;
      const dist = Math.hypot(dx, dz);
      aiWalkPhase += dt * (dist > 0.16 ? 6.5 : 2.0);
      const stepMove = Math.min(dist, dt * 1.35);
      if (dist > 0.04) {
        aiPos.x += (dx / dist) * stepMove;
        aiPos.z += (dz / dist) * stepMove;
        const des = Math.atan2(dx, dz);
        let diff = des - aiHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        aiHeading += diff * Math.min(1, dt * 4.2);
      }
      const walkBob = Math.sin(simTime * 3.0) * 0.055;
      aiOrb.root.rotation.y = aiHeading * 0.32;
      aiOrb.targetYaw = Math.sin(aiHeading) * 0.36;
      aiOrb.targetPitch = -0.34;
      // Gently hover right above the flower canopy so Cobalt AI Buddy is 100% clear & never buried in blooms!
      aiOrb.root.position.set(aiPos.x, 1.18 + walkBob, aiPos.z);
      aiOrb.root.scale.setScalar(0.31 * aiBlend);
      aiAuraRing.position.set(aiPos.x, KEY_PIVOT_Y + BED_TOP_Y + 0.03, aiPos.z);
      aiAuraRing.scale.setScalar((0.92 + 0.12 * Math.sin(simTime * 3.0)) * aiBlend);
    }
    aiOrb.step(dt, simTime);

    // Soft sunlit drifting clouds (toggleable like Keyboard Farm!)
    if (cloudGroup.visible) {
      for (let i = 0; i < cloudPuffs.length; i++) {
        const cp = cloudPuffs[i];
        cp.x += cp.spd * dt;
        if (cp.x > 11.5) cp.x = -11.5;
        cp.mesh.position.x = cp.x;
        cp.mesh.material.opacity = sunMood === "golden" ? 0.30 : 0.38;
      }
    }

    // Fluttering pastel meadow butterflies
    for (let i = 0; i < butterflies.length; i++) {
      const bf = butterflies[i];
      bf.group.visible = !heatmapMode && weatherKind !== "rain" && weatherKind !== "snow";
      if (!bf.group.visible) continue;
      const a = simTime * (0.42 + i * 0.10) + bf.ph;
      const bx = Math.cos(a) * bf.rX;
      const bz = Math.sin(a * 1.6) * bf.rZ;
      const by = 1.25 + Math.sin(simTime * 2.4 + bf.ph) * 0.22;
      bf.group.position.set(bx, by, bz);
      bf.group.rotation.y = Math.atan2(-Math.sin(a) * bf.rX, Math.cos(a * 1.6) * bf.rZ * 1.6);
      const flap = Math.sin(simTime * 16.0 + bf.ph) * 0.72;
      bf.lw.rotation.y =  flap;
      bf.rw.rotation.y = -flap;
    }

    // Optical ripples, dew motes & harvested flower petal arcs!
    for (let i = ripples3d.length - 1; i >= 0; i--) {
      const rp = ripples3d[i]; rp.t += dt;
      const u = rp.t / rp.dur;
      if (u >= 1) { fxGroup.remove(rp.mesh); rp.mesh.material.dispose(); ripples3d.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - u, 3);
      rp.mesh.scale.setScalar(0.24 + ease * rp.maxScale);
      rp.mesh.material.opacity = Math.pow(1 - u, 1.5) * rp.startAlpha;
    }
    for (let i = motes3d.length - 1; i >= 0; i--) {
      const sp = motes3d[i]; sp.t += dt;
      const u = sp.t / sp.dur;
      if (u >= 1) { fxGroup.remove(sp.mesh); sp.mesh.material.dispose(); motes3d.splice(i, 1); continue; }
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      sp.vy -= 1.0 * dt;
      const fade = u < 0.2 ? (u / 0.2) : Math.pow(1 - (u - 0.2) / 0.8, 1.4);
      sp.mesh.material.opacity = fade * 0.72;
      const sc = sp.baseSc * (0.7 + 0.5 * fade);
      sp.mesh.scale.set(sc, sc, 1);
    }
    for (let i = harvestPetals3d.length - 1; i >= 0; i--) {
      const p = harvestPetals3d[i]; p.t += dt;
      if (p.t < 0) continue;
      const u = Math.min(1, p.t / p.dur);
      const ease = u * u * (3 - 2 * u);
      const nx = p.x0 + (p.x1 - p.x0) * ease + Math.sin(u * Math.PI) * p.swirl;
      const ny = p.y0 + Math.sin(u * Math.PI) * p.arcH - u * 0.20;
      const nz = p.z0 + (p.z1 - p.z0) * ease;
      p.mesh.position.set(nx, ny, nz);
      p.mesh.rotation.set(p.t * p.spin, p.t * p.spin * 0.7, p.t * 2.2);
      p.mesh.material.opacity = u > 0.78 ? (1 - (u - 0.78) / 0.22) * 0.92 : 0.92;
      if (u >= 1) { fxGroup.remove(p.mesh); p.mesh.material.dispose(); harvestPetals3d.splice(i, 1); }
    }

    // Sunlit drifting spring flower petals (or warm honey pollen in golden afternoon)!
    const mode = weatherKind === "rain" ? "rain" : (weatherKind === "snow" ? "snow" : "petal");
    const petalPalette = sunMood === "golden" ? [0xfad89a, 0xf6b8a2, 0xfff0c8] : [0xf8c6d2, 0xfff6ea, 0xfbe08a];
    for (let i = 0; i < ambientMeshes.length; i++) {
      const a = ambientMeshes[i];
      if (heatmapMode) { a.mesh.visible = false; continue; }
      a.mesh.visible = true;
      if (mode === "rain") {
        a.y -= dt * 5.0; if (a.y < 0.2) a.y = 3.5;
        a.mesh.scale.set(0.24, 3.0, 0.24); a.mesh.material.color.setHex(0xa8d4f4); a.mesh.material.opacity = 0.42;
      } else if (mode === "snow") {
        a.y -= dt * 0.70; if (a.y < 0.2) a.y = 3.5;
        a.x += Math.sin(simTime * 1.4 + a.ph) * dt * 0.20;
        a.mesh.scale.setScalar(0.72); a.mesh.material.color.setHex(0xf2f7fc); a.mesh.material.opacity = 0.78;
      } else {
        a.y -= dt * 0.30; a.x += dt * 0.28 + Math.sin(simTime * 1.3 + a.ph) * dt * 0.14;
        if (a.y < 0.35 || a.x > 8.8) { a.y = 2.8 + Math.random() * 0.8; a.x = -8.2 + Math.random() * 14.0; }
        a.mesh.scale.set(1.05, 0.28, 0.72);
        a.mesh.rotation.set(simTime + a.ph, simTime * 1.15, a.ph);
        a.mesh.material.color.setHex(petalPalette[i % petalPalette.length]);
        a.mesh.material.opacity = 0.74;
      }
      a.mesh.position.set(a.x, a.y, a.z);
    }

    renderer.render(scene, camera);
  }

  function step(ts) {
    requestAnimationFrame(step);
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) * 0.001));
    lastTs = ts;
    renderStep(dt);
  }

  loadAllKeyGeos().then(function () {
    buildAll60Keys();
    applyThemeColors();
  });
  requestAnimationFrame(step);

  return {
    resize: resize,
    tick: function (dtSec) { renderStep(Math.min(0.05, Math.max(0.004, dtSec || 0.0416))); },
    syncState: function (st) { stateRef = st; syncVisualState(); },
    setMiniMode: function (mini) {
      isMini = !!mini;
      fullGroup.visible = !isMini;
      miniGroup.visible = isMini;
      hoveredKeyId = "";
      updateCamera();
      if (isMini) miniOrb.step(0.016, simTime);
      else heroOrb.step(0.016, simTime);
      renderer.render(scene, camera);
    },
    setSunMood: function (mood) {
      sunMood = mood === "golden" ? "golden" : "morning";
      applyThemeColors();
      syncVisualState();
      if (isMini) miniOrb.step(0.016, simTime);
      else heroOrb.step(0.016, simTime);
      renderer.render(scene, camera);
    },
    setNightMode: function (gold) {
      sunMood = gold ? "golden" : "morning";
      applyThemeColors();
      syncVisualState();
      if (isMini) miniOrb.step(0.016, simTime);
      else heroOrb.step(0.016, simTime);
      renderer.render(scene, camera);
    },
    setCloudsVisible: function (on) { showClouds = !!on; cloudGroup.visible = showClouds && !heatmapMode; },
    setDetailMode: function (on) { detailMode = !!on; },
    setWeather: function (kind) { weatherKind = kind || "clear"; },
    setHeatmap: function (on) { heatmapMode = !!on; applyThemeColors(); updateCamera(); syncVisualState(); },
    setPaintMode: function (pm) { paintMode = pm || null; },
    setAiActive: function (on) {
      aiActive = !!on;
      if (aiActive && aiBlend < 0.2) aiBlend = 1.0;
      aiOrb.visible = aiActive && !heatmapMode;
      aiAuraRing.visible = aiOrb.visible;
      if (aiOrb.visible) {
        aiOrb.root.position.set(aiPos.x, 1.18, aiPos.z);
        aiOrb.root.scale.setScalar(0.31);
        aiAuraRing.position.set(aiPos.x, KEY_PIVOT_Y + BED_TOP_Y + 0.03, aiPos.z);
        aiOrb.step(0.016, simTime);
      }
      renderer.render(scene, camera);
    },
    setHat: function (hatId) { heroOrb.setHat(hatId); miniOrb.setHat(hatId); },
    lookAtPixel: function (px, py) {
      const nx = (px / Math.max(1, viewW)) * 2 - 1;
      const ny = (py / Math.max(1, viewH)) * 2 - 1;
      heroOrb.targetYaw   = Math.max(-0.48, Math.min(0.48, nx * 0.44 + 0.10));
      heroOrb.targetPitch = Math.max(-0.56, Math.min(-0.20, -0.38 + ny * 0.16));
      heroOrb.targetRoll  = -nx * 0.08;
      miniOrb.targetYaw   = Math.max(-0.42, Math.min(0.42, nx * 0.42 + 0.14));
      miniOrb.targetPitch = Math.max(-0.30, Math.min(0.08, -0.14 + ny * 0.14));
      gazeHoldTimer = 1.6;
    },
    setHover: function (hit) {
      hoveredKeyId = (hit && hit.kind === "key") ? hit.keyId : "";
      hoveredLandmark = (hit && hit.kind === "landmark") ? hit.landmark : "";
    },
    hitTest: hitTest,
    pressKey: function (kid, isAi) {
      const kn = keyNodes[kid];
      if (!kn) return;
      kn.vel = Math.min(kn.vel, -4.4);
      kn.disp = Math.min(kn.disp, -0.048);
      kn.tiltVel = Math.max(kn.tiltVel, 0.95);
      kn.plantScaleVel += 3.6;
      if (isAi) kn.aiPulse = 1.0; else kn.pulse = 1.0;

      if (isAi) {
        aiTarget = { x: kn.wx, z: kn.wz };
        aiPatrolTimer = 3.2;
        aiOrb.impulseSquash(-1.4);
      } else {
        const dx = kn.wx - 0.36, dz = kn.wz - 2.02;
        heroOrb.targetYaw   = Math.max(-0.46, Math.min(0.46, dx * 0.068));
        heroOrb.targetPitch = Math.max(-0.54, Math.min(-0.22, -0.34 + dz * 0.042));
        heroOrb.targetRoll  = Math.max(-0.09, Math.min(0.09, -dx * 0.012));
        gazeHoldTimer = 1.5;
        heroOrb.flickRod(0.75);
        miniOrb.flickRod(0.75);
      }

      if (!isMini) {
        const sid = getKeySoilId(kid);
        const sdef = DATA.SOILS[sid];
        if (sdef && sdef.water) {
          spawnRipple3d(kn.wx, kn.wz, 0xeef8ff, 1.05, 0.56, 0.24);
        } else {
          spawnMotes3d(kn.wx, 0.50, kn.wz, isAi ? 2 : 1, isAi ? 0x7cb8ff : (sdef ? sdef.budColor : 0xffe4a8));
        }
        const nbrs = DATA.NEIGHBORS[kid] || [];
        for (let ni = 0; ni < nbrs.length; ni++) {
          const nk = keyNodes[nbrs[ni]];
          if (nk) nk.plantScaleVel += 1.05;
        }
      }
    },
    celebrateHarvest: function (kid, flower, isDew, label) {
      heroOrb.triggerCatchChoreo(isDew);
      miniOrb.triggerCatchChoreo(isDew);
      if (isMini) return;
      const kn = keyNodes[kid];
      if (!kn) return;
      const colHex = flower && flower.hex ? parseInt(flower.hex.replace("#", ""), 16) : 0xf2a69c;
      spawnRipple3d(kn.wx, kn.wz, isDew ? 0xffe096 : colHex, 1.25, 0.72, 0.30);
      spawnMotes3d(kn.wx, 0.62, kn.wz, isDew ? 6 : 3, isDew ? 0xffe29a : colHex);
      spawnHarvestPetals(kn.wx, kn.wz, 1.44, 2.04, colHex, isDew ? 8 : 5);
      if (label) popHtmlText(label, new THREE.Vector3(kn.wx, 1.12, kn.wz), isDew ? "#ffe38f" : "#ffffff");
    },
    splashWaterToKey: function (kid) {
      const kn = keyNodes[kid];
      heroOrb.flickRod(1.35);
      heroOrb.hop(1.45);
      miniOrb.flickRod(1.2);
      if (!kn || isMini) return;
      // Turn Hero ORB toward watered flower & arc sparkling water droplets from its watering can!
      const dx = kn.wx - 0.36, dz = kn.wz - 2.02;
      heroOrb.targetYaw = Math.max(-0.52, Math.min(0.52, dx * 0.08));
      heroOrb.targetPitch = -0.34;
      gazeHoldTimer = 1.4;
      kn.plantScaleVel += 3.8;
      kn.pulse = 0.9;
      spawnHarvestPetals(0.62, 1.88, kn.wx, kn.wz, 0x86d0ff, 6);
      spawnRipple3d(kn.wx, kn.wz, 0x8ad4ff, 1.15, 0.64, 0.36);
      spawnMotes3d(kn.wx, 0.56, kn.wz, 4, 0x9ce0ff);
    },
    celebrateBouquet: function (label) {
      heroOrb.triggerCatchChoreo(true);
      miniOrb.triggerCatchChoreo(true);
      if (isMini) return;
      spawnMotes3d(1.44, 0.76, 2.04, 8, 0xffe296);
      if (label) popHtmlText(label, new THREE.Vector3(1.44, 1.26, 2.04), "#fff0b0");
    },
    popCoins: function (kid, label) {
      const kn = keyNodes[kid];
      if (!kn || isMini) return;
      spawnMotes3d(kn.wx, 0.62, kn.wz, 3, 0xffe096);
      if (label) popHtmlText(label, new THREE.Vector3(kn.wx, 1.04, kn.wz), "#fff0b0");
    },
    pokeOrb: function () {
      heroOrb.impulseSquash(-3.8); miniOrb.impulseSquash(-3.8);
      heroOrb.hop(2.1); miniOrb.hop(1.8);
      heroOrb.playOneshot("squished", ["unsquishing", "petted"]);
      miniOrb.playOneshot("squished", ["unsquishing", "petted"]);
      spawnMotes3d(heroOrb.root.position.x, 1.22, heroOrb.root.position.z, 4, 0xffe096);
    },
    getKeyRect: function (kid) {
      const kn = keyNodes[kid];
      if (!kn) return null;
      const p = new THREE.Vector3(kn.wx, 0.45, kn.wz).project(camera);
      return { cx: (p.x * 0.5 + 0.5) * viewW, y: (-p.y * 0.5 + 0.5) * viewH };
    },
  };
};
