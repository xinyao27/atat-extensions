/* Orb Bloom (花风湾) — Sunlit Botanical Frosted-Glass 3D Heatmap & Topographic Isoline Floor */
window.createBloomHeatmap = function createBloomHeatmap(THREE, DATA, maxAniso) {
  // Calibrated for ACESFilmic + sunlit daylight:
  // Untouched = dewdrop frosted sea-glass; Active rises Celadon Jade -> Honey Amber -> Persimmon -> Deep Ruby Glass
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

  function computeHeatNorm(presses, maxHeat) {
    if (presses <= 0 || maxHeat <= 0) return 0;
    const effMax = Math.max(5, maxHeat);
    const lin = Math.min(1, presses / effMax);
    const logN = Math.min(1, Math.log1p(presses) / Math.log1p(effMax));
    return Math.min(1, 0.18 * logN + 0.82 * Math.pow(lin, 0.90));
  }

  // Blender glTF UV layout (flipY = false):
  //   v = 0.0 top cap -> 1.0 base
  //   u = 0.00 vertical walls | u = 0.15..0.52 flat top glass | u = 0.80..1.00 chamfered glass bevel ONLY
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
      const hFrac = 1.0 - py / (H - 1);
      const wallRgb = hFrac < 0.45
        ? lerpRgb(spec.base, spec.mid, hFrac / 0.45)
        : lerpRgb(spec.mid, spec.top, (hFrac - 0.45) / 0.55);
      const coreGlow = Math.pow(Math.max(0, 1.0 - Math.abs(hFrac - 0.24) * 1.45), 1.6);

      for (let px = 0; px < W; px++) {
        const u = px / (W - 1);
        let col, em, emBoost;

        if (u > 0.68) {
          const bevelF = Math.max(0, Math.min(1, (u - 0.74) / 0.24));
          col = lerpRgb(spec.top, spec.rim, 0.42 + bevelF * 0.46);
          em = lerpRgb(spec.top, spec.rim, 0.72);
          emBoost = isMist ? (0.28 + bevelF * 0.22) : (0.34 + bevelF * 0.26 + intensity * 0.14);
        } else if (u > 0.10) {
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

    function makeCrispTex(canvasEl) {
      const t = new THREE.CanvasTexture(canvasEl);
      t.flipY = false;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    return { map: makeCrispTex(cCol), emissiveMap: makeCrispTex(cEm) };
  }

  function getCrystalMaterial(presses, perceptual) {
    if (presses <= 0) {
      if (!crystalMatCache[0]) {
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
      const maps = makeCrystalMaps(sampleCrystalSpec(u), u, false);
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

  // 1024x408 Sunlit Warm Thermal Mist + Cream-White Topographic Isolines + Grounded Sun Shadows
  const floorCanvas = document.createElement("canvas");
  floorCanvas.width = 1024;
  floorCanvas.height = 408;
  const floorTex = new THREE.CanvasTexture(floorCanvas);
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.anisotropy = maxAniso;
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(16.6, 6.2).rotateX(-Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, opacity: 0.96, depthWrite: false })
  );
  floorMesh.position.set(0, 0.268, 0);
  floorMesh.renderOrder = 3;
  floorMesh.visible = false;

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

  function updateFloor(keyPresses, maxHeat) {
    const W = floorCanvas.width, H = floorCanvas.height;
    const ctx = floorCanvas.getContext("2d");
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

        if (px > 1 && px < W - 2 && py > 1 && py < H - 2) {
          const gx = sampleField(fx + 0.5, fy) - sampleField(fx - 0.5, fy);
          const gy = sampleField(fx, fy + 0.5) - sampleField(fx, fy - 0.5);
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

    // Directional sun contact shadows beneath every prism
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

    floorTex.needsUpdate = true;
  }

  return {
    floorMesh: floorMesh,
    computeHeatNorm: computeHeatNorm,
    getCrystalMaterial: getCrystalMaterial,
    updateFloor: updateFloor,
  };
};
