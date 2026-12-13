/* Orb Bloom (花风湾) — Sunlit Environments, Botanical Surface Textures & UV Helpers */
window.createBloomTextures = function createBloomTextures(THREE, renderer, maxAniso) {
  function makeRng(seed0) {
    let s = seed0;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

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
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(p.w, p.h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(p.col).multiplyScalar(p.inten),
          side: THREE.DoubleSide,
          toneMapped: false,
        })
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

  function makeVoronoiWaterTexture() {
    const N = 1024;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    const rnd = makeRng(1337);
    const grid = 12;
    const cell = N / grid;
    const pts = [];
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        pts.push({ x: (gx + 0.16 + rnd() * 0.68) * cell, y: (gy + 0.16 + rnd() * 0.68) * cell });
      }
    }
    const img = g.createImageData(N, N);
    const d = img.data;
    const half = N * 0.5;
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
        const softHalo = Math.max(0, 1.0 - gap / 12.0) * 0.16;
        field[y * N + x] = Math.min(1.0, Math.pow(crispLine, 1.72) + softHalo);
      }
    }
    for (let y = 0; y < N; y++) {
      const sy = (y + 38) % N;
      for (let x = 0; x < N; x++) {
        const sx = (x + 54) % N;
        const val = Math.min(255, Math.round(Math.min(1.0, field[y * N + x] + field[sy * N + sx] * 0.24) * 255));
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

  function makeSoilGrainTexture() {
    const N = 512;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    g.fillStyle = "#eceef0";
    g.fillRect(0, 0, N, N);
    const rnd = makeRng(9001);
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
    g.fillStyle = "#e4ead8";
    g.fillRect(0, 0, N, N);
    const rnd = makeRng(7331);
    for (let i = 0; i < 140; i++) {
      const rx = rnd() * N, ry = rnd() * N, rr = 14 + rnd() * 52;
      const pick = rnd();
      const col = pick < 0.36 ? "rgba(255,248,210,0.09)"
                : (pick < 0.72 ? "rgba(42,60,28,0.08)" : "rgba(182,162,118,0.08)");
      const gr = g.createRadialGradient(rx, ry, 2, rx, ry, rr);
      gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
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

  function makeRadialTexture(size, stops) {
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const g = c.getContext("2d");
    const cx = size * 0.5;
    const gr = g.createRadialGradient(cx, cx, stops.r0, cx, cx, stops.r1);
    stops.list.forEach(function (st) { gr.addColorStop(st[0], st[1]); });
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeFocusWalkAuraTexture() {
    const N = 512;
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const g = c.getContext("2d");
    const cx = N * 0.5;
    const mist = g.createRadialGradient(cx, cx, 8, cx, cx, N * 0.48);
    mist.addColorStop(0.00, "rgba(255, 224, 152, 0.28)");
    mist.addColorStop(0.48, "rgba(255, 206, 120, 0.14)");
    mist.addColorStop(0.80, "rgba(255, 192, 98, 0.04)");
    mist.addColorStop(1.00, "rgba(255, 180, 80, 0.0)");
    g.fillStyle = mist;
    g.fillRect(0, 0, N, N);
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
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeLegendTexture(label, isWater) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 256, 128);
    const isWord = label.length >= 3;
    g.font = "700 " + (isWord ? 54 : 74) + "px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
    g.textAlign = "left";
    g.textBaseline = "bottom";
    g.lineJoin = "round";
    g.lineWidth = isWord ? 10 : 12;
    g.strokeStyle = isWater ? "rgba(20, 48, 68, 0.56)" : "rgba(255, 253, 248, 0.92)";
    g.strokeText(label, 14, 114);
    g.fillStyle = isWater ? "rgba(250, 253, 255, 0.96)" : "rgba(44, 40, 34, 0.92)";
    g.fillText(label, 14, 114);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  function ensureVertexColors(geometry) {
    if (!geometry || geometry.hasAttribute("color")) return geometry;
    const arr = new Float32Array(geometry.attributes.position.count * 3);
    arr.fill(1.0);
    geometry.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return geometry;
  }

  function assignWorldPlanarUVs(geometry, offsetX, offsetZ, scaleU) {
    const g = geometry.clone();
    const pos = g.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    const sc = scaleU || 6.4;
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2]     = (pos.getX(i) + offsetX + 10.0) / sc;
      uvs[i * 2 + 1] = (pos.getZ(i) + offsetZ + 6.0) / sc;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    return g;
  }

  return {
    buildStudioEnv: buildStudioEnv,
    voronoiTex: makeVoronoiWaterTexture(),
    soilGrainTex: makeSoilGrainTexture(),
    mossTurfTex: makeOrganicMossTexture(),
    warmGlowTex: makeRadialTexture(128, {
      r0: 2, r1: 62,
      list: [
        [0.00, "rgba(255, 236, 175, 0.95)"],
        [0.25, "rgba(255, 200, 108, 0.55)"],
        [0.60, "rgba(255, 168, 72, 0.16)"],
        [1.00, "rgba(255, 150, 60, 0.0)"],
      ],
    }),
    featheredRippleTex: makeRadialTexture(256, {
      r0: 36, r1: 125,
      list: [
        [0.00, "rgba(255,255,255,0.0)"],
        [0.55, "rgba(255,255,255,0.04)"],
        [0.76, "rgba(255,255,255,0.52)"],
        [0.86, "rgba(255,255,255,0.22)"],
        [1.00, "rgba(255,255,255,0.0)"],
      ],
    }),
    focusWalkAuraTex: makeFocusWalkAuraTexture(),
    keyUnderglowTex: makeRadialTexture(128, {
      r0: 16, r1: 62,
      list: [
        [0.00, "rgba(255,255,255,0.22)"],
        [0.55, "rgba(255,255,255,0.85)"],
        [0.80, "rgba(255,255,255,0.40)"],
        [1.00, "rgba(255,255,255,0.0)"],
      ],
    }),
    cloudTex: makeCloudTexture(),
    makeLegendTexture: makeLegendTexture,
    ensureVertexColors: ensureVertexColors,
    assignWorldPlanarUVs: assignWorldPlanarUVs,
  };
};
