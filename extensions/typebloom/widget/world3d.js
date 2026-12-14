/* Typebloom — Sunlit 3D Botanical Flower Meadow Engine (Three.js WebGL)
 * - 60-key Focus-Walk sunlit flower meadow + compact 3D Mini Mode pocket hillock
 * - Color-coded soil beds, multi-cluster 3D flowers, meadow landmarks, butterflies & drifting petals
 * - Delegates textures, frosted-glass heatmap, and official AtAt ORB rig to focused sibling modules
 */
window.createIslandWorld3D = function createIslandWorld3D(canvas, fxLayer) {
  const THREE = window.THREE;
  const DATA = window.ORB_COVE_DATA;
  if (!THREE || !canvas) return null;

  // ── 1) Retina WebGL Renderer, Single Active Environment & Sunlit Meadow Lighting ──
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 860 / 378, 0.5, 160);
  camera.layers.enable(0);
  camera.layers.enable(1);

  const TEX = window.createBloomTextures(THREE, renderer, maxAniso);
  const HEAT = window.createBloomHeatmap(THREE, DATA, maxAniso);

  let activeEnvRT = null;
  let activeEnvGolden = null;
  function ensureStudioEnv(golden) {
    const want = !!golden;
    if (activeEnvRT && activeEnvGolden === want) return;
    if (activeEnvRT) {
      activeEnvRT.dispose();
      activeEnvRT = null;
    }
    activeEnvRT = TEX.buildStudioEnv(want);
    activeEnvGolden = want;
    scene.environment = activeEnvRT.texture;
  }
  ensureStudioEnv(false);
  scene.environmentIntensity = 0.56;

  const hemiLight = new THREE.HemisphereLight(0xf6fbff, 0xd8cdb4, 0.86);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7e8, 1.92);
  sunLight.position.set(-7.5, 16.5, 8.2);
  sunLight.castShadow = false;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0xc2e2f8, 0.52);
  fillLight.position.set(9.5, 8.5, -6.5);
  scene.add(fillLight);

  // Layer-1 rim light so the matte black AtAt ORB gleams cleanly in bright sunlight
  const orbRimLight = new THREE.DirectionalLight(0xffffff, 1.85);
  orbRimLight.position.set(5.5, 4.0, -6.5);
  orbRimLight.layers.set(1);
  scene.add(orbRimLight);

  // ── 2) GLB Cache (with Automatic Static-Mesh Batching by Material) & ORB Animation Loader ──
  const loader = new THREE.GLTFLoader();
  const glbCache = {};
  const glbReady = {};

  function mergeStaticGlb(root) {
    root.updateMatrixWorld(true);
    const buckets = new Map();
    root.traverse(function (o) {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mat) return;
      let list = buckets.get(mat);
      if (!list) { list = []; buckets.set(mat, list); }
      list.push(o);
    });
    if (buckets.size === 0) return root;

    const out = new THREE.Group();
    const tmpV = new THREE.Vector3();
    const tmpN = new THREE.Vector3();
    const normMat = new THREE.Matrix3();

    buckets.forEach(function (meshes, mat) {
      if (meshes.length === 1) {
        const m0 = meshes[0];
        const g0 = m0.geometry;
        const pos = g0.attributes.position;
        const nrm = g0.attributes.normal;
        const mw = m0.matrixWorld;
        // Bake world transform cleanly so root hierarchy collapses to 1 flat mesh
        const pArr = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          tmpV.fromBufferAttribute(pos, i).applyMatrix4(mw);
          pArr[i * 3] = tmpV.x; pArr[i * 3 + 1] = tmpV.y; pArr[i * 3 + 2] = tmpV.z;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pArr, 3));
        if (nrm) {
          normMat.getNormalMatrix(mw);
          const nArr = new Float32Array(nrm.count * 3);
          for (let i = 0; i < nrm.count; i++) {
            tmpN.fromBufferAttribute(nrm, i).applyMatrix3(normMat).normalize();
            nArr[i * 3] = tmpN.x; nArr[i * 3 + 1] = tmpN.y; nArr[i * 3 + 2] = tmpN.z;
          }
          geo.setAttribute("normal", new THREE.BufferAttribute(nArr, 3));
        }
        if (g0.attributes.uv) geo.setAttribute("uv", g0.attributes.uv.clone());
        if (g0.attributes.color) geo.setAttribute("color", g0.attributes.color.clone());
        if (g0.index) geo.setIndex(g0.index.clone());
        g0.dispose();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = m0.name || "";
        out.add(mesh);
        return;
      }

      let totalVerts = 0;
      let totalIdx = 0;
      let hasNorm = true, hasUv = true, hasCol = true, anyIdx = false;
      for (let mi = 0; mi < meshes.length; mi++) {
        const g = meshes[mi].geometry;
        const vc = g.attributes.position.count;
        totalVerts += vc;
        if (!g.attributes.normal) hasNorm = false;
        if (!g.attributes.uv) hasUv = false;
        if (!g.attributes.color) hasCol = false;
        if (g.index) { anyIdx = true; totalIdx += g.index.count; }
        else totalIdx += vc;
      }

      const posArr = new Float32Array(totalVerts * 3);
      const nrmArr = hasNorm ? new Float32Array(totalVerts * 3) : null;
      const uvArr  = hasUv   ? new Float32Array(totalVerts * 2) : null;
      const colArr = hasCol  ? new Float32Array(totalVerts * 3) : null;
      const idxArr = anyIdx  ? (totalVerts < 65535 ? new Uint16Array(totalIdx) : new Uint32Array(totalIdx)) : null;

      let vOff = 0, iOff = 0;
      for (let mi = 0; mi < meshes.length; mi++) {
        const m = meshes[mi];
        const g = m.geometry;
        const pos = g.attributes.position;
        const nrm = g.attributes.normal;
        const uv  = g.attributes.uv;
        const col = g.attributes.color;
        const mw  = m.matrixWorld;
        const vc  = pos.count;

        for (let i = 0; i < vc; i++) {
          tmpV.fromBufferAttribute(pos, i).applyMatrix4(mw);
          const o3 = (vOff + i) * 3;
          posArr[o3] = tmpV.x; posArr[o3 + 1] = tmpV.y; posArr[o3 + 2] = tmpV.z;
        }
        if (nrmArr && nrm) {
          normMat.getNormalMatrix(mw);
          for (let i = 0; i < vc; i++) {
            tmpN.fromBufferAttribute(nrm, i).applyMatrix3(normMat).normalize();
            const o3 = (vOff + i) * 3;
            nrmArr[o3] = tmpN.x; nrmArr[o3 + 1] = tmpN.y; nrmArr[o3 + 2] = tmpN.z;
          }
        }
        if (uvArr && uv) {
          for (let i = 0; i < vc; i++) {
            const o2 = (vOff + i) * 2;
            uvArr[o2] = uv.getX(i); uvArr[o2 + 1] = uv.getY(i);
          }
        }
        if (colArr && col) {
          for (let i = 0; i < vc; i++) {
            const o3 = (vOff + i) * 3;
            colArr[o3] = col.getX(i); colArr[o3 + 1] = col.getY(i); colArr[o3 + 2] = col.getZ(i);
          }
        }
        if (idxArr) {
          if (g.index) {
            const gi = g.index;
            for (let i = 0; i < gi.count; i++) idxArr[iOff++] = gi.getX(i) + vOff;
          } else {
            for (let i = 0; i < vc; i++) idxArr[iOff++] = vOff + i;
          }
        }
        vOff += vc;
        g.dispose();
      }

      const merged = new THREE.BufferGeometry();
      merged.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
      if (nrmArr) merged.setAttribute("normal", new THREE.BufferAttribute(nrmArr, 3));
      if (uvArr)  merged.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
      if (colArr) merged.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
      if (idxArr) merged.setIndex(new THREE.BufferAttribute(idxArr, 1));
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = meshes[0].name || "";
      out.add(mesh);
    });
    return out;
  }

  function loadGlb(path) {
    if (glbCache[path]) return glbCache[path];
    glbCache[path] = new Promise(function (resolve) {
      loader.load(path, function (gltf) {
        const shouldKeepParts = path.indexOf("atat-orb.glb") >= 0 || path.indexOf("prop_windmill.glb") >= 0;
        const processed = shouldKeepParts ? gltf.scene : mergeStaticGlb(gltf.scene);
        glbReady[path] = processed;
        if (typeof markActive === "function") markActive();
        resolve(processed);
      }, undefined, function () { resolve(null); });
    });
    return glbCache[path];
  }
  function getLoadedGlb(path) { return glbReady[path] || null; }

  // Pack ORB animation clips into flat Float32Arrays & drop unused clips (~14MB JS heap -> ~0.75MB)
  const USED_ORB_CLIPS = {
    available: true, working: true, happy: true, wink: true, lookAround: true,
    glassesPush: true, stretching: true, grooving: true, petted: true,
    thinking: true, squished: true, unsquishing: true,
  };
  function packAnimData(raw) {
    if (!raw || typeof raw !== "object") return null;
    const out = { rest: {}, clips: {} };
    if (raw.rest) {
      Object.keys(raw.rest).forEach(function (nm) {
        const arr = raw.rest[nm];
        if (arr && arr.length === 16) out.rest[nm] = new Float32Array(arr);
      });
    }
    if (raw.clips) {
      Object.keys(raw.clips).forEach(function (cname) {
        if (!USED_ORB_CLIPS[cname]) return;
        const c = raw.clips[cname];
        if (!c) return;
        const packedTracks = {};
        if (c.tracks) {
          Object.keys(c.tracks).forEach(function (tn) {
            const frames = c.tracks[tn];
            if (!frames || !frames.length) return;
            const buf = new Float32Array(frames.length * 16);
            for (let i = 0; i < frames.length; i++) {
              const fm = frames[i];
              if (fm && fm.length === 16) buf.set(fm, i * 16);
            }
            packedTracks[tn] = { count: frames.length, data: buf };
          });
        }
        const packedColors = {};
        if (c.colorTracks) {
          Object.keys(c.colorTracks).forEach(function (tn) {
            const frames = c.colorTracks[tn];
            if (!frames || !frames.length) return;
            const buf = new Float32Array(frames.length * 3);
            for (let i = 0; i < frames.length; i++) {
              const fc = frames[i];
              if (fc && fc.length >= 3) {
                buf[i * 3] = fc[0];
                buf[i * 3 + 1] = fc[1];
                buf[i * 3 + 2] = fc[2];
              }
            }
            packedColors[tn] = { count: frames.length, data: buf };
          });
        }
        out.clips[cname] = {
          duration: c.duration,
          loop: !!c.loop,
          sampleRate: c.sampleRate || 15,
          trackAliases: c.trackAliases || null,
          tracks: packedTracks,
          colorTracks: packedColors,
        };
      });
    }
    return out;
  }

  let animData = null;
  const animPromise = fetch("assets/orb/atat-orb-anim.json")
    .then(function (r) { return r.json(); })
    .then(function (d) { animData = packAnimData(d); return animData; })
    .catch(function () { return null; });

  function enableShadows(obj) {
    obj.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
  }

  // ── 3) Root Scene Groups & Sunlit Meadow Bases ──
  const fullGroup = new THREE.Group();
  scene.add(fullGroup);
  const miniGroup = new THREE.Group();
  miniGroup.visible = false;
  scene.add(miniGroup);

  const keysGroup = new THREE.Group();
  fullGroup.add(keysGroup);
  const fxGroup = new THREE.Group();
  fullGroup.add(fxGroup);
  const borderDecorGroup = new THREE.Group();
  fullGroup.add(borderDecorGroup);
  fullGroup.add(HEAT.floorMesh);

  let windmillSails = null;
  let wallpaperMode = false;
  let wallpaperPastureGroup = null;
  let wallpaperGroundGeo = null;
  let wallpaperGroundMat = null;
  const islandRimMeshes = [];
  let meadowGrassMatRef = null;
  let meadowHillMatRef = null;

  function setupMeadowBase(root, isMiniBase) {
    root.traverse(function (o) {
      if (!o.isMesh) return;
      const mn = (o.material && o.material.name) || o.name || "";
      o.receiveShadow = false;
      o.castShadow = false;
      if (!isMiniBase && (/OakRim|Earth/i.test(mn) || /oak_plinth|earth_rim/i.test(o.name || ""))) {
        islandRimMeshes.push(o);
        o.visible = !wallpaperMode;
      }
      if (!isMiniBase && /Grass|Hill|Inner/.test(mn)) {
        o.geometry = TEX.assignWorldPlanarUVs(o.geometry, 0, 0, 4.6);
        const m = o.material.clone();
        m.map = TEX.mossTurfTex;
        m.bumpMap = TEX.mossTurfTex;
        m.bumpScale = 0.015;
        m.roughness = 0.92;
        o.material = m;
        if (mn === "MeadowGrass") meadowGrassMatRef = m;
        else if (mn === "MeadowHill") meadowHillMatRef = m;
      } else if (mn.indexOf("Path") >= 0) {
        const m = o.material.clone();
        m.roughness = 0.90;
        o.material = m;
      }
      o.userData.hitKind = isMiniBase ? "mini_drag" : "rim";
    });
  }

  loadGlb("assets/models3d/garden/island_meadow_fw.glb").then(function (g) {
    if (!g) return;
    const c = g.clone(true);
    setupMeadowBase(c, false);
    fullGroup.add(c);
    if (wallpaperMode) ensureWallpaperPasture();
  });

  // Mini Mode base & props are 100% lazy-loaded on first Mini Mode activation!

  // ── 4) Botanical Soil Materials (Wild Grass Shades + Half-Tilled + Fresh Loam + Buyable Flower Soils) ──
  const SOIL_STYLE = {
    grass:   { morning: 0x9ac074, golden: 0xa7c270, water: false, rough: 0.90, bump: 0.012 },
    grassL:  { morning: 0xa5ca7e, golden: 0xb1ca7a, water: false, rough: 0.90, bump: 0.012 },
    grassD:  { morning: 0x8db468, golden: 0x9bb666, water: false, rough: 0.91, bump: 0.012 },
    grassT:  { morning: 0xb7ba80, golden: 0xc2b87a, water: false, rough: 0.87, bump: 0.014 },
    loam:    { morning: 0xd8b288, golden: 0xe0b282, water: false, rough: 0.85, bump: 0.012 },
    rose:    { morning: 0xdfb4a4, golden: 0xe6af94, water: false, rough: 0.84, bump: 0.008 },
    honey:   { morning: 0xe8daae, golden: 0xf0d49a, water: false, rough: 0.84, bump: 0.008 },
    indigo:  { morning: 0xb6cee0, golden: 0xbeccd8, water: false, rough: 0.84, bump: 0.008 },
    ivory:   { morning: 0xc8d8b6, golden: 0xd4d8ae, water: false, rough: 0.85, bump: 0.009 },
    star:    { morning: 0xa6c4e6, golden: 0xb2c8e0, water: false, rough: 0.82, bump: 0.008 },
    path:    { morning: 0x94b670, golden: 0xa2ba70, water: false, rough: 0.88, bump: 0.010 },
    pond:    { morning: 0x6cb2cd, golden: 0x76b4c4, water: true, opacity: 0.88, bedM: 0x487a92, bedG: 0x527d8e, emitM: 0xeef9ff, emitG: 0xfff3d8, emitStrM: 0.28, emitStrG: 0.25 },
  };

  function getGrassMatKey(k) {
    const h = (k.r * 7 + Math.round(k.x * 3)) % 5;
    if (h === 0 || h === 3) return "grassL";
    if (h === 2) return "grassD";
    return "grass";
  }

  const soilWaterMats = {};
  const soilBedMats = {};
  const soilLandMats = {};
  function ensurePondMaterial(sid) {
    if (soilWaterMats[sid]) return;
    const s = SOIL_STYLE[sid];
    if (!s || !s.water) return;
    const gold = sunMood === "golden";
    soilWaterMats[sid] = new THREE.MeshStandardMaterial({
      color: gold ? s.golden : s.morning,
      roughness: 0.70,
      metalness: 0.0,
      transparent: true,
      opacity: s.opacity,
      vertexColors: true,
      envMapIntensity: 0.22,
      emissive: new THREE.Color(gold ? s.emitG : s.emitM),
      emissiveMap: TEX.getVoronoiTex(),
      emissiveIntensity: gold ? s.emitStrG : s.emitStrM,
    });
    soilBedMats[sid] = new THREE.MeshStandardMaterial({ color: gold ? s.bedG : s.bedM, roughness: 0.88 });
  }
  Object.keys(SOIL_STYLE).forEach(function (sid) {
    const s = SOIL_STYLE[sid];
    if (!s.water) {
      const landTex = (sid === "path" || sid === "ivory" || sid === "grass" || sid === "grassL" || sid === "grassD") ? TEX.mossTurfTex : TEX.soilGrainTex;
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

  // ── 5) 60-Key Flower Beds, Lazy Heatmap Prisms & Meadow Landmarks ──
  const keyNodes = {};
  const KEY_WIDTH_CODES = { 1: "100", 1.25: "125", 1.5: "150", 1.75: "175", 2: "200", 2.25: "225", 2.75: "275", 7: "700" };
  const keyGeoCache = {};
  const prismGeoCache = {};
  const bedPlateGeoCache = {};
  let heatPrismsLoaded = false;
  let heatPrismsLoading = false;
  const KEY_PIVOT_Y = 0.168;
  const BED_SCALE_Y = 0.33;
  const BED_TOP_Y = 0.138;
  const steppingStoneMats = [];
  const landmarkNodes = [];
  const borderFlowerNodes = [];

  // Shared 1024x512 legend texture atlas (replaces 60 individual textures & canvases!)
  const landLegendAtlas = TEX.makeLegendAtlas(DATA.KEYBOARD_LAYOUT, false);
  const landLegendMatIdle  = new THREE.MeshBasicMaterial({ map: landLegendAtlas.texture, transparent: true, opacity: 0.16, depthWrite: false, depthTest: true });
  const landLegendMatHi    = new THREE.MeshBasicMaterial({ map: landLegendAtlas.texture, transparent: true, opacity: 0.78, depthWrite: false, depthTest: true });
  const landLegendMatFront = new THREE.MeshBasicMaterial({ map: landLegendAtlas.texture, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false });
  let waterLegendAtlas = null;
  let waterLegendMatIdle = null, waterLegendMatHi = null, waterLegendMatFront = null;
  function ensureWaterLegendMats() {
    if (waterLegendAtlas) return;
    waterLegendAtlas = TEX.makeLegendAtlas(DATA.KEYBOARD_LAYOUT, true);
    waterLegendMatIdle  = new THREE.MeshBasicMaterial({ map: waterLegendAtlas.texture, transparent: true, opacity: 0.24, depthWrite: false, depthTest: true });
    waterLegendMatHi    = new THREE.MeshBasicMaterial({ map: waterLegendAtlas.texture, transparent: true, opacity: 0.86, depthWrite: false, depthTest: true });
    waterLegendMatFront = new THREE.MeshBasicMaterial({ map: waterLegendAtlas.texture, transparent: true, opacity: 0.96, depthWrite: false, depthTest: false });
  }

  const sharedDewHaloMat = new THREE.SpriteMaterial({
    map: TEX.warmGlowTex,
    color: 0xfff0b8,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  function loadAllKeyGeos() {
    const tasks = [];
    Object.values(KEY_WIDTH_CODES).forEach(function (code) {
      tasks.push(loadGlb("assets/models3d/garden/bed_" + code + ".glb").then(function (g) {
        if (!g) return;
        g.traverse(function (o) { if (o.isMesh && !keyGeoCache[code]) keyGeoCache[code] = o.geometry; });
      }));
    });
    tasks.push(loadGlb("assets/models3d/garden/prop_meadow_tuft.glb"));
    tasks.push(loadGlb("assets/models3d/garden/prop_stepping_stones.glb"));
    return Promise.all(tasks);
  }

  function ensureHeatmapPrisms() {
    if (heatPrismsLoaded || heatPrismsLoading) return;
    heatPrismsLoading = true;
    const tasks = Object.values(KEY_WIDTH_CODES).map(function (code) {
      return loadGlb("assets/models3d/garden/heat_prism_" + code + ".glb").then(function (g) {
        if (!g) return;
        g.traverse(function (o) { if (o.isMesh && !prismGeoCache[code]) prismGeoCache[code] = o.geometry; });
      });
    });
    Promise.all(tasks).then(function () {
      heatPrismsLoaded = true;
      heatPrismsLoading = false;
      DATA.KEYBOARD_LAYOUT.forEach(function (k) {
        const kn = keyNodes[k.id];
        if (!kn || kn.heatPrismMesh) return;
        const code = KEY_WIDTH_CODES[k.w] || "100";
        const prismGeo = prismGeoCache[code] || new THREE.BoxGeometry(k.w - 0.16, 1.0, 0.82);
        const hm = new THREE.Mesh(prismGeo, HEAT.getCrystalMaterial(0, 0));
        hm.position.set(0, 0.268 - KEY_PIVOT_Y, 0);
        hm.scale.set(1, 0.08, 1);
        hm.castShadow = false;
        hm.receiveShadow = false;
        hm.visible = false;
        hm.renderOrder = 10 + k.r * 2;
        hm.userData.hitKind = "key";
        hm.userData.keyId = k.id;
        kn.pivot.add(hm);
        kn.heatPrismMesh = hm;
      });
      if (heatmapMode) {
        syncVisualState();
        markActive();
        renderer.render(scene, camera);
      }
    });
  }

  const ripplePlaneGeo = new THREE.PlaneGeometry(1.0, 1.0).rotateX(-Math.PI * 0.5);
  const underglowGeoCache = {};
  function getUnderglowGeo(w) {
    if (!underglowGeoCache[w]) underglowGeoCache[w] = new THREE.PlaneGeometry(w + 0.14, 1.14).rotateX(-Math.PI * 0.5);
    return underglowGeoCache[w];
  }

  let keysBuilt = false;
  function buildAll60Keys() {
    if (keysBuilt) return;
    keysBuilt = true;

    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const wx = k.cx - 7.5;
      const wz = k.cy - 2.5;
      const code = KEY_WIDTH_CODES[k.w] || "100";
      const baseGeo = keyGeoCache[code] || new THREE.BoxGeometry(k.w - 0.04, 0.42, 0.96);
      const worldUvGeo = TEX.ensureVertexColors(TEX.assignWorldPlanarUVs(baseGeo, wx, wz, 4.8));

      const pivot = new THREE.Group();
      pivot.position.set(wx, KEY_PIVOT_Y, wz);
      keysGroup.add(pivot);

      const mainMesh = new THREE.Mesh(worldUvGeo, soilLandMats.grass);
      mainMesh.scale.set(1.01, BED_SCALE_Y, 1.01);
      mainMesh.castShadow = false;
      mainMesh.receiveShadow = false;
      mainMesh.userData.hitKind = "key";
      mainMesh.userData.keyId = k.id;
      pivot.add(mainMesh);

      if (!bedPlateGeoCache[code]) bedPlateGeoCache[code] = new THREE.BoxGeometry(k.w - 0.16, 0.04, 0.82);
      const bedPlate = new THREE.Mesh(bedPlateGeoCache[code], soilLandMats.grass);
      bedPlate.position.set(0, 0.04, 0);
      bedPlate.receiveShadow = false;
      bedPlate.visible = false;
      pivot.add(bedPlate);

      const underglowMat = new THREE.MeshBasicMaterial({
        map: TEX.keyUnderglowTex,
        color: 0xffe4a8,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const underglowMesh = new THREE.Mesh(getUnderglowGeo(k.w), underglowMat);
      underglowMesh.position.set(wx, 0.268, wz);
      underglowMesh.visible = false;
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

      const dewHalo = new THREE.Sprite(sharedDewHaloMat);
      dewHalo.position.set(0, BED_TOP_Y + 0.44, 0);
      dewHalo.scale.set(0.62, 0.62, 1);
      dewHalo.visible = false;
      pivot.add(dewHalo);

      const legW = Math.min(0.68, k.w * 0.62);
      const legGeo = TEX.makeAtlasPlaneGeo(legW, legW * 0.5, landLegendAtlas.uvMap[k.id]);
      const legPlane = new THREE.Mesh(legGeo, landLegendMatIdle);
      legPlane.rotation.x = -Math.PI * 0.5;
      legPlane.position.set(-k.w * 0.5 + legW * 0.5 + 0.08, BED_TOP_Y + 0.012, 0.5 - legW * 0.25 - 0.08);
      legPlane.renderOrder = 6;
      pivot.add(legPlane);

      keyNodes[k.id] = {
        key: k, wx: wx, wz: wz, pivot: pivot, mainMesh: mainMesh, bedPlate: bedPlate,
        underglowMesh: underglowMesh, underglowMat: underglowMat, decorMount: decorMount,
        plantMount: plantMount, bldgMount: bldgMount, dewHalo: dewHalo, legPlane: legPlane,
        heatPrismMesh: null, isWaterKey: false,
        curSoil: "", curMatKey: "", curBuilding: "", curPlantKey: "", curLegendKey: "L",
        heatTargetLift: 0.075, curHeatLift: 0.075,
        disp: 0, vel: 0, tilt: 0, tiltVel: 0,
        plantScale: 1.0, plantScaleVel: 0,
        pulse: 0, aiPulse: 0, hover: 0,
        phase: k.x * 1.17 + k.r * 2.31,
      };
    });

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
    mountLandmark("assets/models3d/garden/prop_windmill.glb",      "edit",    [ 1.55, 0.26, -3.10], 1.38, -0.06, true,  [1.40, 1.65, 1.40]);

    // Crisp top-surface 3D Guide Key Beacon (sits ABOVE the grass tile so hello target key is unmissable!)
    const gCan = document.createElement("canvas");
    gCan.width = 128; gCan.height = 128;
    const gCtx = gCan.getContext("2d");
    gCtx.fillStyle = "rgba(56, 130, 255, 0.24)";
    gCtx.beginPath(); gCtx.roundRect(10, 10, 108, 108, 22); gCtx.fill();
    gCtx.strokeStyle = "rgba(255, 255, 255, 0.96)";
    gCtx.lineWidth = 8;
    gCtx.beginPath(); gCtx.roundRect(12, 12, 104, 104, 20); gCtx.stroke();
    gCtx.strokeStyle = "rgba(37, 107, 255, 0.95)";
    gCtx.lineWidth = 4;
    gCtx.beginPath(); gCtx.roundRect(7, 7, 114, 114, 24); gCtx.stroke();
    const guideBeaconTex = new THREE.CanvasTexture(gCan);
    guideBeaconTex.colorSpace = THREE.SRGBColorSpace;
    guideBeaconMat = new THREE.MeshBasicMaterial({
      map: guideBeaconTex, transparent: true, opacity: 0.92, depthWrite: false,
    });
    guideBeaconMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0).rotateX(-Math.PI * 0.5), guideBeaconMat);
    guideBeaconMesh.visible = false;
    guideBeaconMesh.renderOrder = 8;
    fullGroup.add(guideBeaconMesh);

    // Warm sunlit golden ring around the currently ready 3D landmark (Basket -> Stall -> Windmill)
    const lCan = document.createElement("canvas");
    lCan.width = 128; lCan.height = 128;
    const lCtx = lCan.getContext("2d");
    const lGrad = lCtx.createRadialGradient(64, 64, 26, 64, 64, 60);
    lGrad.addColorStop(0.0, "rgba(255, 226, 118, 0.0)");
    lGrad.addColorStop(0.62, "rgba(255, 214, 92, 0.52)");
    lGrad.addColorStop(0.84, "rgba(255, 248, 210, 0.90)");
    lGrad.addColorStop(1.0, "rgba(255, 214, 92, 0.0)");
    lCtx.fillStyle = lGrad;
    lCtx.fillRect(0, 0, 128, 128);
    const lmBeaconTex = new THREE.CanvasTexture(lCan);
    lmBeaconTex.colorSpace = THREE.SRGBColorSpace;
    landmarkBeaconMat = new THREE.MeshBasicMaterial({
      map: lmBeaconTex, transparent: true, opacity: 0.85, depthWrite: false,
    });
    landmarkBeaconMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.65).rotateX(-Math.PI * 0.5), landmarkBeaconMat);
    landmarkBeaconMesh.visible = false;
    landmarkBeaconMesh.renderOrder = 7;
    fullGroup.add(landmarkBeaconMesh);
    mountLandmark("assets/models3d/garden/prop_flower_stall.glb",  "shop",    [ 5.16, 0.26, -3.06], 1.24, -0.10, false, [1.50, 1.45, 1.35]);
    mountLandmark("assets/models3d/garden/prop_flower_basket.glb", "bouquet", [ 1.44, 0.312, 2.04], 1.38,  0.22, false, [1.15, 0.95, 1.15]);

    // Border accent flowers are lazy-mounted ONLY once player reaches each harvest milestone!
    [
      { glb: "flower_tulip.glb",     pos: [-6.65, 0.25,  2.76], sc: 0.92 },
      { glb: "flower_peony.glb",     pos: [-5.65, 0.25,  2.86], sc: 0.88 },
      { glb: "flower_hydrangea.glb", pos: [ 5.85, 0.25,  2.82], sc: 0.94 },
      { glb: "flower_sunflower.glb", pos: [ 6.68, 0.25,  2.72], sc: 0.90 },
      { glb: "flower_lavender.glb",  pos: [-0.45, 0.25, -2.96], sc: 0.92 },
      { glb: "flower_chamomile.glb", pos: [ 0.42, 0.25, -2.92], sc: 0.88 },
      { glb: "flower_marigold.glb",  pos: [-7.95, 0.25, -1.65], sc: 0.86 },
      { glb: "flower_hydrangea.glb", pos: [ 7.92, 0.25,  1.62], sc: 0.90 },
      { glb: "flower_lily.glb",      pos: [-7.88, 0.25,  1.65], sc: 0.88 },
      { glb: "flower_tulip.glb",     pos: [ 7.90, 0.25, -1.55], sc: 0.88 },
    ].forEach(function (acc, i) {
      borderFlowerNodes.push({
        glb: acc.glb, pos: acc.pos, sc: acc.sc, rotY: i * 0.95,
        reqHarvests: (i + 1) * 3, node: null, loading: false,
      });
    });

    syncVisualState();
  }

  // ── 6) Hero ORB & Lazy Mini Mode Pocket Hillock ──
  function makeOrb(opts) {
    return window.createBloomOrbActor(THREE, loadGlb, enableShadows, function () { return animData; }, animPromise, opts);
  }

  const heroOrb = makeOrb({
    parent: fullGroup,
    hatId: "none",
    withCan: true,
    baseYaw: 0.14,
    basePitch: -0.40,
    propYaw: -0.42,
    propPitch: 0.08,
    propMount: new THREE.Vector3(0.96, -0.18, 0.56),
    propScale: 2.85,
    hitKind: "orb",
  });
  heroOrb.root.scale.setScalar(0.32);
  heroOrb.root.position.set(0.36, 0.648, 2.02);

  const auraGroup = new THREE.Group();
  auraGroup.position.set(0.36, 0.324, 2.02);
  fullGroup.add(auraGroup);
  const auraMat = new THREE.MeshBasicMaterial({
    map: TEX.focusWalkAuraTex,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  auraGroup.add(new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55).rotateX(-Math.PI * 0.5), auraMat));

  let miniBuilt = false;
  let miniOrb = null;
  const miniFlowerNodes = [];
  let miniButterflyGroup = null, miniLw = null, miniRw = null;
  let currentHatId = "none";

  function ensureMiniBuilt() {
    if (miniBuilt) return;
    miniBuilt = true;
    loadGlb("assets/models3d/garden/mini_meadow_fw.glb").then(function (g) {
      if (!g) return;
      const c = g.clone(true);
      setupMeadowBase(c, true);
      miniGroup.add(c);
    });
    miniOrb = makeOrb({
      parent: miniGroup,
      hatId: currentHatId,
      withCan: true,
      baseYaw: 0.30,
      basePitch: -0.18,
      propYaw: -0.26,
      propPitch: 0.08,
      propMount: new THREE.Vector3(0.86, -0.22, 0.36),
      propScale: 2.10,
      hitKind: "mini",
      miniTarget: "orb",
    });
    miniOrb.root.scale.setScalar(0.42);
    miniOrb.root.position.set(-0.82, 0.745, 0.18);
    if (currentHatId && currentHatId !== "none") miniOrb.setHat(currentHatId);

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
    mountMiniProp("assets/models3d/garden/flower_sunflower.glb",  "bouquet", [ 0.88, 0.37, -0.26], 1.06, -0.18, true);
    mountMiniProp("assets/models3d/garden/flower_lavender.glb",   "bouquet", [ 1.46, 0.34, -0.20], 1.02,  0.30, true);
    mountMiniProp("assets/models3d/garden/flower_tulip.glb",      "bouquet", [ 0.22, 0.30,  0.04], 1.08,  0.22, true);
    mountMiniProp("assets/models3d/garden/flower_hydrangea.glb",  "bouquet", [ 0.96, 0.33,  0.26], 1.12, -0.35, true);
    mountMiniProp("assets/models3d/garden/flower_chamomile.glb",  "bouquet", [ 1.62, 0.28,  0.22], 0.94,  0.55, true);
    mountMiniProp("assets/models3d/garden/prop_flower_basket.glb","bouquet", [-0.26, 0.27,  0.46], 0.92,  0.20, false);

    miniButterflyGroup = new THREE.Group();
    const miniWingGeo = new THREE.PlaneGeometry(0.13, 0.10);
    const miniWingMat = new THREE.MeshBasicMaterial({ color: 0xf7cf68, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    miniLw = new THREE.Mesh(miniWingGeo, miniWingMat); miniLw.position.x = -0.065;
    miniRw = new THREE.Mesh(miniWingGeo, miniWingMat); miniRw.position.x =  0.065;
    miniButterflyGroup.add(miniLw); miniButterflyGroup.add(miniRw);
    miniGroup.add(miniButterflyGroup);
  }

  // ── 7) Clouds, Butterflies, Drifting Petals & Transient FX ──
  const cloudGroup = new THREE.Group();
  fullGroup.add(cloudGroup);
  const cloudPuffs = [];
  [
    { x: -4.2, y: 2.35, z: -1.6, sx: 4.8, sy: 2.3, spd: 0.16 },
    { x:  4.5, y: 2.55, z:  1.1, sx: 4.2, sy: 2.0, spd: 0.12 },
  ].forEach(function (cd) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(cd.sx, cd.sy).rotateX(-Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ map: TEX.cloudTex, transparent: true, opacity: 0.36, depthWrite: false })
    );
    m.position.set(cd.x, cd.y, cd.z);
    cloudGroup.add(m);
    cloudPuffs.push({ mesh: m, x: cd.x, spd: cd.spd });
  });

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
  const ambientPetalMats = [
    new THREE.MeshBasicMaterial({ color: 0xf8c6d2, transparent: true, opacity: 0.74 }),
    new THREE.MeshBasicMaterial({ color: 0xfff6ea, transparent: true, opacity: 0.74 }),
    new THREE.MeshBasicMaterial({ color: 0xfbe08a, transparent: true, opacity: 0.74 }),
  ];
  const ambientPetals = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(ambientGeo, ambientPetalMats[i % ambientPetalMats.length]);
    m.visible = false;
    fullGroup.add(m);
    ambientPetals.push({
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
        map: TEX.featheredRippleTex,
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
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: TEX.warmGlowTex,
        color: colHex || 0xffe4a8,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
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
      const pm = new THREE.Mesh(
        petalGeo,
        new THREE.MeshBasicMaterial({ color: colHex || 0xf2a69c, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
      );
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

  const activePops = [];
  function popHtmlText(text, worldPos, color) {
    if (!fxLayer) return;
    const p = worldPos.clone().project(camera);
    const px = Math.max(64, Math.min(viewW - 64, Math.round((p.x * 0.5 + 0.5) * viewW)));
    let py = Math.max(44, Math.min(viewH - 36, Math.round((-p.y * 0.5 + 0.5) * viewH)));
    const now = performance.now();
    for (let i = activePops.length - 1; i >= 0; i--) {
      if (now - activePops[i].t > 950) activePops.splice(i, 1);
    }
    for (let tries = 0; tries < 4; tries++) {
      const clash = activePops.some(function (ap) {
        return Math.abs(ap.x - px) < 118 && Math.abs(ap.y - py) < 24;
      });
      if (!clash) break;
      py = Math.max(26, py - 24);
    }
    const rec = { x: px, y: py, t: now };
    activePops.push(rec);
    const el = document.createElement("div");
    el.className = "fx-float-text";
    el.textContent = text;
    el.style.left = px + "px";
    el.style.top = py + "px";
    el.style.color = color || "#ffffff";
    fxLayer.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1140);
  }

  // ── 8) Camera, Optional Endless Desktop Wallpaper Pasture, Theme & State Sync ──
  let viewW = 860, viewH = 378;
  let isMini = false;
  let hostVisible = true;
  let rafId = 0;
  let lastRenderTs = 0;
  let lastActiveTs = performance.now();
  let sunMood = "morning";
  let showClouds = true;
  let detailMode = false;
  let heatmapMode = false;
  let paintMode = null;
  let guideKeyId = "";
  let landmarkBeaconKind = "";
  let guideBeaconMesh = null, guideBeaconMat = null;
  let landmarkBeaconMesh = null, landmarkBeaconMat = null;
  const budMatCache = {};
  const ghMatCache = {};
  let sharedFlagStoneMat = null;
  let selectedEditKeyId = "";
  let hoveredKeyId = "";
  let hoveredLandmark = "";
  let stateRef = null;
  const HERO_HOME = { x: 0.36, z: 2.02 };
  let aiActive = false;
  let fertTourTimer = 0;
  let heroPos = { x: HERO_HOME.x, z: HERO_HOME.z };
  let heroTarget = { x: HERO_HOME.x, z: HERO_HOME.z };
  let heroTendFlower = { x: HERO_HOME.x, z: HERO_HOME.z };
  let heroHeading = 0;
  let heroPatrolTimer = 0;
  let heroWaterPause = 0;
  let heroWalkPhase = 0;
  let heroWalkBlend = 0;
  let heroDustCooldown = 0;
  let gazeHoldTimer = 0, idleActTimer = 3.2, idleGazeTimer = 2.4;
  let idleGazeTarget = { yaw: 0.16, pitch: -0.38, roll: 0 };
  let simTime = 0, lastTs = performance.now();

  function markActive() {
    lastActiveTs = performance.now();
  }

  function updateWallpaperPastureTheme() {
    if (!wallpaperMode) {
      scene.background = null;
      scene.fog = null;
      return;
    }
    const gold = sunMood === "golden";
    const bgHex = gold ? 0xd8cd92 : 0xb2d18c;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 34, 78);
    if (wallpaperGroundMat && meadowGrassMatRef) {
      wallpaperGroundMat.color.copy(meadowGrassMatRef.color);
    }
  }

  function disposeWallpaperPasture() {
    if (wallpaperPastureGroup) {
      fullGroup.remove(wallpaperPastureGroup);
      wallpaperPastureGroup = null;
    }
    if (wallpaperGroundGeo) { wallpaperGroundGeo.dispose(); wallpaperGroundGeo = null; }
    if (wallpaperGroundMat) { wallpaperGroundMat.dispose(); wallpaperGroundMat = null; }
    for (let i = 0; i < islandRimMeshes.length; i++) islandRimMeshes[i].visible = true;
    scene.background = null;
    scene.fog = null;
  }

  function ensureWallpaperPasture() {
    for (let i = 0; i < islandRimMeshes.length; i++) islandRimMeshes[i].visible = false;
    if (!wallpaperPastureGroup) {
      wallpaperPastureGroup = new THREE.Group();
      const baseCol = meadowGrassMatRef ? meadowGrassMatRef.color.clone() : new THREE.Color(0.2874, 0.4793, 0.1441);

      // Single seamless, gently undulating Focus-Walk hillside meadow (zero sphere UV pinches, zero grid tiling!)
      const rawPlane = new THREE.PlaneGeometry(132, 92, 56, 40);
      rawPlane.rotateX(-Math.PI * 0.5);
      const pos = rawPlane.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        // Smooth distance outside the 60-key garden footprint (8.675 x 3.46)
        const ex = Math.max(0, Math.abs(vx) - 8.45);
        const ez = Math.max(0, Math.abs(vz) - 3.30);
        const edgeDist = Math.hypot(ex, ez);
        const blend = Math.min(1, edgeDist / 5.5);
        const smooth = blend * blend * (3 - 2 * blend);

        // Gentle organic rolling pasture hills rising softly in the distance
        const hillWave =
          Math.sin(vx * 0.13 + 0.6) * Math.cos(vz * 0.18 - 0.4) * 0.52 +
          Math.sin(vx * 0.07 - vz * 0.11 + 1.2) * 0.42 +
          Math.max(0, (-vz - 5.5) * 0.065);
        const vy = 0.236 + smooth * Math.max(-0.18, hillWave);
        pos.setY(i, vy);

        // Soft macro world UV + subtle low-frequency painterly sunlit grass shade variation
        uvs[i * 2]     = (vx + 40.0) / 11.2;
        uvs[i * 2 + 1] = (vz + 30.0) / 11.2;

        const sunPatch = Math.sin(vx * 0.16 + vz * 0.12) * 0.5 + Math.cos(vx * 0.09 - vz * 0.19) * 0.5;
        const lift = 1.0 + smooth * (0.04 + sunPatch * 0.07 + Math.max(0, hillWave) * 0.06);
        cols[i * 3]     = Math.min(1.18, lift * (1.0 + smooth * sunPatch * 0.03));
        cols[i * 3 + 1] = Math.min(1.16, lift);
        cols[i * 3 + 2] = Math.min(1.12, lift * (1.0 - smooth * sunPatch * 0.025));
      }
      rawPlane.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
      rawPlane.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      rawPlane.computeVertexNormals();

      wallpaperGroundMat = new THREE.MeshStandardMaterial({
        color: baseCol,
        vertexColors: true,
        map: TEX.mossTurfTex,
        bumpMap: TEX.mossTurfTex,
        bumpScale: 0.010,
        roughness: 0.93,
        metalness: 0.0,
      });
      wallpaperGroundGeo = rawPlane;
      const groundMesh = new THREE.Mesh(rawPlane, wallpaperGroundMat);
      groundMesh.userData.hitKind = "wallpaper_bg";
      wallpaperPastureGroup.add(groundMesh);

      // Scatter subtle wild meadow clover tufts across the surrounding rolling pasture (reuses loaded tuft GLB!)
      const tuftGlb = getLoadedGlb("assets/models3d/garden/prop_meadow_tuft.glb");
      if (tuftGlb) {
        [
          [-11.4, -4.6, 1.08], [-6.8, -5.8, 0.96], [ 2.6, -6.2, 1.05], [ 10.8, -5.0, 1.12],
          [-12.2,  0.4, 1.02], [12.4,  0.8, 1.04], [-10.8,  5.2, 1.10], [ -2.4,  5.6, 0.98],
          [  5.2,  5.4, 1.06], [11.6,  4.9, 1.00], [-14.2, -2.4, 1.15], [ 14.5, -2.1, 1.12],
        ].forEach(function (tp, idx) {
          const tc = tuftGlb.clone(true);
          const vx = tp[0], vz = tp[1];
          const ex = Math.max(0, Math.abs(vx) - 8.45);
          const ez = Math.max(0, Math.abs(vz) - 3.30);
          const b = Math.min(1, Math.hypot(ex, ez) / 5.5);
          const sm = b * b * (3 - 2 * b);
          const hw = Math.sin(vx * 0.13 + 0.6) * Math.cos(vz * 0.18 - 0.4) * 0.52 + Math.sin(vx * 0.07 - vz * 0.11 + 1.2) * 0.42 + Math.max(0, (-vz - 5.5) * 0.065);
          tc.position.set(vx, 0.236 + sm * Math.max(-0.18, hw), vz);
          tc.scale.setScalar(tp[2]);
          tc.rotation.y = idx * 1.37;
          tc.userData.hitKind = "wallpaper_bg";
          wallpaperPastureGroup.add(tc);
        });
      }

      fullGroup.add(wallpaperPastureGroup);
    }
    updateWallpaperPastureTheme();
  }

  function updateCamera() {
    camera.aspect = Math.max(0.5, viewW / Math.max(1, viewH));
    camera.updateProjectionMatrix();
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5);
    const tanH = tanV * camera.aspect;

    if (isMini) {
      const dist = Math.max((6.24 * 0.5) / tanH, (2.68 * 0.5) / tanV) * 1.03;
      const dir = new THREE.Vector3(0, 0.92, 1.82).normalize();
      camera.position.copy(dir.multiplyScalar(dist)).add(new THREE.Vector3(0, 0.42, 0.04));
      camera.lookAt(0, 0.42, 0.04);
      return;
    }

    if (wallpaperMode) {
      const spanW = heatmapMode ? 24.4 : 23.8;
      const spanH = heatmapMode ? 12.8 : 12.2;
      const dist = Math.max((spanW * 0.5) / tanH, (spanH * 0.5) / tanV) * 1.02;
      const dir = heatmapMode
        ? new THREE.Vector3(0, 1.15, 1.14).normalize()
        : new THREE.Vector3(0, 1.24, 1.04).normalize();
      const target = new THREE.Vector3(0.0, heatmapMode ? 0.36 : 0.26, -0.18);
      camera.position.copy(dir.multiplyScalar(dist)).add(target);
      camera.lookAt(target);
      return;
    }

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
    const maxDpr = (wallpaperMode || viewW > 1400) ? 1.5 : 2.0;
    renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
    renderer.setSize(viewW, viewH, false);
    updateCamera();
    markActive();
    if (isMini) { if (miniOrb) miniOrb.step(0.016, simTime); }
    else heroOrb.step(0.016, simTime);
    renderer.render(scene, camera);
  }

  function applyThemeColors() {
    const gold = sunMood === "golden";
    renderer.toneMappingExposure = gold ? 1.06 : 1.00;
    ensureStudioEnv(gold);
    scene.environmentIntensity = gold ? 0.50 : 0.56;

    hemiLight.color.setHex(gold ? 0xffe4b8 : 0xf4faff);
    hemiLight.groundColor.setHex(gold ? 0xcda46e : 0xd6ccb4);
    hemiLight.intensity = gold ? 0.80 : 0.86;

    sunLight.color.setHex(gold ? 0xffc992 : 0xfff8ea);
    sunLight.intensity = gold ? 2.32 : 1.92;
    sunLight.position.set(gold ? -11.8 : -7.5, gold ? 9.6 : 16.5, gold ? 7.2 : 8.2);

    fillLight.color.setHex(gold ? 0xf2bc88 : 0xc2e2f8);
    fillLight.intensity = 0.54;
    orbRimLight.intensity = 1.85;

    steppingStoneMats.forEach(function (m) { m.color.setHex(gold ? 0xede0c8 : 0xeae4d6); });
    auraGroup.visible = !heatmapMode;
    auraMat.opacity = gold ? 0.44 : 0.30;

    const petalPalette = gold ? [0xfad89a, 0xf6b8a2, 0xfff0c8] : [0xf8c6d2, 0xfff6ea, 0xfbe08a];
    for (let pi = 0; pi < ambientPetalMats.length; pi++) {
      ambientPetalMats[pi].color.setHex(petalPalette[pi]);
    }

    Object.keys(SOIL_STYLE).forEach(function (sid) {
      const s = SOIL_STYLE[sid];
      if (s.water) {
        if (soilWaterMats[sid]) {
          soilWaterMats[sid].color.setHex(gold ? s.golden : s.morning);
          soilWaterMats[sid].emissive.setHex(gold ? s.emitG : s.emitM);
          soilWaterMats[sid].emissiveIntensity = gold ? s.emitStrG : s.emitStrM;
          soilBedMats[sid].color.setHex(gold ? s.bedG : s.bedM);
        }
      } else {
        soilLandMats[sid].color.setHex(gold ? s.golden : s.morning);
      }
    });
    updateWallpaperPastureTheme();
  }

  function getKeySoilId(kid) {
    return (stateRef && stateRef.soils && stateRef.soils[kid]) || DATA.STARTER_SOILS[kid] || "grass";
  }
  function getKeyBuildingId(kid) {
    return (stateRef && stateRef.buildings && stateRef.buildings[kid]) || "";
  }
  function getPlotState(kid) {
    return (stateRef && stateRef.plots && stateRef.plots[kid]) || null;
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
      const sdef = DATA.SOILS[sid] || DATA.SOILS.grass;
      const bldgId = getKeyBuildingId(k.id);
      const plot = getPlotState(k.id);
      const tillStep = (sid === "grass" && stateRef && stateRef.tillHits && stateRef.tillHits[k.id]) || 0;
      const matKey = sid === "grass" ? (tillStep > 0 ? "grassT" : getGrassMatKey(k)) : sid;
      const st = SOIL_STYLE[matKey] || SOIL_STYLE.grass;

      // 1) Soil bed + stepping stones / lotus / wild meadow tuft decor
      // 1) Soil bed material (track matKey so half-tilled grassT refreshes immediately!) & ground decor
      if (kn.curMatKey !== matKey) {
        kn.curMatKey = matKey;
        kn.bedPlate.visible = !!st.water;
        if (st.water) {
          ensurePondMaterial(matKey);
          kn.mainMesh.material = soilWaterMats[matKey];
          kn.bedPlate.material = soilBedMats[matKey];
        } else {
          kn.mainMesh.material = soilLandMats[matKey];
        }
      }
      if (kn.curSoil !== sid) {
        kn.curSoil = sid;
        while (kn.decorMount.children.length) kn.decorMount.remove(kn.decorMount.children[0]);
        if (sid === "grass") {
          // Subtle scattered wild meadow clover tufts on ~20% of untouched grass keys
          if ((k.r * 7 + Math.round(k.x * 3)) % 5 === 0) {
            function mountWildTuft(tg) {
              if (!tg || kn.curSoil !== "grass") return;
              const tc = tg.clone(true);
              tc.position.set(((k.r % 2) ? 0.16 : -0.16), 0, ((k.x % 2) ? -0.10 : 0.10));
              tc.scale.setScalar(0.76);
              tc.rotation.y = kn.phase * 0.9;
              tc.traverse(function (o) { if (o.isMesh) { o.userData.hitKind = "key"; o.userData.keyId = k.id; } });
              kn.decorMount.add(tc);
            }
            const readyT = getLoadedGlb("assets/models3d/garden/prop_meadow_tuft.glb");
            if (readyT) mountWildTuft(readyT);
            else loadGlb("assets/models3d/garden/prop_meadow_tuft.glb").then(mountWildTuft);
          }
        } else if (sid === "pond") {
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
                  if (!sharedFlagStoneMat) {
                    sharedFlagStoneMat = o.material.clone();
                    sharedFlagStoneMat.color.setHex(sunMood === "golden" ? 0xede0c8 : 0xeae4d6);
                    steppingStoneMats.push(sharedFlagStoneMat);
                  }
                  o.material = sharedFlagStoneMat;
                }
              });
              enableShadows(c, false, true);
              kn.decorMount.add(c);
            });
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

      // 2) Corner legend atlas palette (water vs land ink, zero per-key textures!)
      const legKey = st.water ? "W" : "L";
      kn.isWaterKey = !!st.water;
      if (kn.curLegendKey !== legKey) {
        kn.curLegendKey = legKey;
        if (st.water) ensureWaterLegendMats();
        kn.legPlane.material = st.water ? waterLegendMatIdle : landLegendMatIdle;
      }

      // 3) Functional garden building
      if (kn.curBuilding !== bldgId) {
        kn.curBuilding = bldgId;
        while (kn.bldgMount.children.length) {
          const oldCh = kn.bldgMount.children[0];
          const spIdx = sprinklerPivots.indexOf(oldCh);
          if (spIdx >= 0) sprinklerPivots.splice(spIdx, 1);
          kn.bldgMount.remove(oldCh);
        }
        const bdef = bldgId ? DATA.BLDG_BY_ID[bldgId] : null;
        if (bdef && bdef.model) {
          loadGlb("assets/models3d/garden/" + bdef.model).then(function (bg) {
            if (!bg || kn.curBuilding !== bldgId) return;
            const c = bg.clone(true);
            // Visually distinguish compact warm-cedar mini greenhouse building from the permanent blue-slate Codex landmark
            c.scale.setScalar(bldgId === "greenhouse" ? 0.78 : (bldgId === "arch" ? 1.04 : 0.92));
            c.position.set(0, 0, -0.02);
            enableShadows(c, true, true);
            c.traverse(function (o) {
              if (o.isMesh) {
                o.userData.hitKind = "key"; o.userData.keyId = k.id;
                if (bldgId === "greenhouse" && o.material) {
                  const mn = (o.material.name || o.name || "").toLowerCase();
                  const isGlass = mn.indexOf("glass") >= 0 || o.material.transparent || o.material.opacity < 0.95;
                  const gKey = isGlass ? "glass" : "wood";
                  if (!ghMatCache[gKey]) {
                    const nm = o.material.clone();
                    nm.color.setHex(isGlass ? 0xfff1c8 : 0xcf9b6c);
                    ghMatCache[gKey] = nm;
                  }
                  o.material = ghMatCache[gKey];
                }
              }
            });
            kn.bldgMount.add(c);
            if (bldgId === "sprinkler") sprinklerPivots.push(c);
          });
        }
      }
      kn.bldgMount.visible = !heatmapMode;

      // 4) Multi-cluster 3D flowers (half-tilled grass shifts bed to warm turned earth-moss `grassT` cleanly!)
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
                  if (!budMatCache[budTint]) {
                    const nm = o.material.clone();
                    nm.color.setHex(budTint);
                    budMatCache[budTint] = nm;
                  }
                  o.material = budMatCache[budTint];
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
                const span = k.w * 0.28;
                kn.plantMount.add(prepPlantClone(pg, 1.30 + Math.sin(kn.phase) * 0.06, -span, -0.05, rot0));
                kn.plantMount.add(prepPlantClone(pg, 1.44 + Math.cos(kn.phase) * 0.06,  0.04,  0.07, rot0 + 1.85));
                kn.plantMount.add(prepPlantClone(pg, 1.24 + Math.sin(kn.phase + 1.2) * 0.06, span, -0.04, rot0 + 3.7));
              } else {
                kn.plantMount.add(prepPlantClone(pg, 1.40 + Math.sin(kn.phase) * 0.08,  0.10, -0.07, rot0));
                kn.plantMount.add(prepPlantClone(pg, 1.06 + Math.cos(kn.phase) * 0.06, -0.20,  0.13, rot0 + 2.15));
              }
            } else {
              kn.plantMount.add(prepPlantClone(pg, isBud ? 1.32 : 1.24, 0.04, -0.03, rot0));
              if (k.w >= 1.5 && isBud) {
                kn.plantMount.add(prepPlantClone(pg, 1.08, -k.w * 0.26, 0.06, rot0 + 1.6));
                kn.plantMount.add(prepPlantClone(pg, 1.05,  k.w * 0.26, -0.04, rot0 + 3.1));
              }
              if (isBud || isSprout) {
                const tuft = getLoadedGlb("assets/models3d/garden/prop_meadow_tuft.glb");
                if (tuft) kn.plantMount.add(prepPlantClone(tuft, isBud ? 0.92 : 0.78, -0.20, 0.14, rot0 + 1.1));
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

      // 5) Sunlit frosted-glass 3D heatmap prism toggle (lazy loaded on demand!)
      if (heatmapMode) {
        const presses = (stateRef && stateRef.keyPresses && stateRef.keyPresses[k.id]) || 0;
        const perceptual = HEAT.computeHeatNorm(presses, maxHeat);
        const maxH = k.id === "SPACE" ? 0.24 : (k.w >= 2.0 ? 0.48 : 1.16);
        kn.heatTargetLift = presses > 0 ? (0.12 + Math.pow(perceptual, 1.50) * maxH) : 0.075;
        kn.mainMesh.visible = false;
        kn.bedPlate.visible = false;
        kn.legPlane.visible = false;
        if (kn.heatPrismMesh) {
          kn.heatPrismMesh.visible = true;
          kn.heatPrismMesh.material = HEAT.getCrystalMaterial(presses, perceptual);
        }
      } else {
        kn.heatTargetLift = 0.075;
        if (kn.heatPrismMesh) kn.heatPrismMesh.visible = false;
        kn.mainMesh.visible = true;
        kn.legPlane.visible = true;
        kn.bedPlate.visible = !!st.water;
        if (st.water) ensurePondMaterial(matKey);
        kn.mainMesh.material = st.water ? soilWaterMats[matKey] : soilLandMats[matKey];
      }
    });

    HEAT.floorMesh.visible = heatmapMode;
    if (heatmapMode) HEAT.updateFloor(stateRef ? stateRef.keyPresses : null, maxHeat);

    const harvCnt = (stateRef && stateRef.totalHarvests) || 0;
    for (let bi = 0; bi < borderFlowerNodes.length; bi++) {
      const bf = borderFlowerNodes[bi];
      const unlocked = harvCnt >= bf.reqHarvests;
      if (unlocked && !bf.node && !bf.loading) {
        bf.loading = true;
        loadGlb("assets/models3d/garden/" + bf.glb).then(function (fg) {
          if (!fg) return;
          const c = fg.clone(true);
          c.position.set(bf.pos[0], bf.pos[1], bf.pos[2]);
          c.scale.setScalar(bf.sc);
          c.rotation.y = bf.rotY;
          enableShadows(c, true, false);
          c.visible = !heatmapMode;
          borderDecorGroup.add(c);
          bf.node = c;
        });
      } else if (bf.node) {
        bf.node.visible = !heatmapMode && unlocked;
      }
    }

    for (let li = 0; li < landmarkNodes.length; li++) {
      const lm = landmarkNodes[li];
      lm.node.visible = !(heatmapMode && lm.kind === "bouquet");
    }
    heroOrb.visible = !heatmapMode;
    auraGroup.visible = !heatmapMode;
    cloudGroup.visible = showClouds && !heatmapMode;
    fxGroup.visible = !heatmapMode;
  }

  function pickMeadowRoamKey(curX, curZ) {
    const cands = [];
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const s = DATA.SOILS[getKeySoilId(k.id)];
      if (s && s.plantable && !getKeyBuildingId(k.id)) cands.push(k);
    });
    const fallbackIds = ["E", "R", "T", "Y", "U", "D", "F", "G", "H", "J", "K"];
    const pool = cands.length ? cands : fallbackIds.map(function (id) { return DATA.KEY_BY_ID[id]; }).filter(Boolean);
    if (!pool.length) return DATA.KEY_BY_ID.H;
    // Prefer a key away from ORB's current position so ORB actively trots across the meadow
    const far = pool.filter(function (k) { return Math.hypot((k.cx - 7.5) - curX, (k.cy - 2.5) - curZ) > 1.2; });
    const list = far.length ? far : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  // ── 9) Raycast Hit-Testing ──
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

  // ── 10) Main Adaptive Animation Loop (60fps Active -> 20fps Calm Idle -> 0fps Hidden) ──
  let anyKeyAnimating = false;
  function renderStep(dt) {
    simTime += dt;
    if (TEX.hasVoronoiTex()) {
      const vt = TEX.getVoronoiTex();
      vt.offset.x = (simTime * 0.013) % 1;
      vt.offset.y = (simTime * 0.008) % 1;
    }

    idleActTimer -= dt;
    if (idleActTimer <= 0) {
      const idleClips = ["lookAround", "glassesPush", "wink", "grooving", "stretching", "thinking"];
      const pick = idleClips[Math.floor(Math.random() * idleClips.length)];
      if (isMini && miniOrb && !miniOrb.oneshot) miniOrb.playOneshot(pick);
      else if (!isMini && !heroOrb.oneshot && heroOrb.celebrateTimer <= 0) heroOrb.playOneshot(pick);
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
      heroOrb.targetYaw = idleGazeTarget.yaw;
      heroOrb.targetPitch = idleGazeTarget.pitch;
      heroOrb.targetRoll = idleGazeTarget.roll;
      if (miniOrb) {
        miniOrb.targetYaw = idleGazeTarget.yaw * 0.75;
        miniOrb.targetPitch = -0.14 + (idleGazeTarget.pitch + 0.40) * 0.6;
      }
    }

    if (isMini) {
      if (miniOrb) {
        miniOrb.root.position.y = 0.745 + Math.min(0.24, miniOrb.hopY * 0.26);
        miniOrb.step(dt, simTime);
      }
      for (let i = 0; i < miniFlowerNodes.length; i++) {
        const mf = miniFlowerNodes[i];
        mf.node.rotation.z = Math.sin(simTime * 1.65 + mf.ph) * 0.055;
      }
      if (miniButterflyGroup) {
        const ba = simTime * 0.85 + 0.6;
        miniButterflyGroup.position.set(0.88 + Math.cos(ba) * 0.72, 1.18 + Math.sin(simTime * 2.6) * 0.14, Math.sin(ba * 1.5) * 0.36);
        miniButterflyGroup.rotation.y = Math.atan2(-Math.sin(ba) * 0.72, Math.cos(ba * 1.5) * 0.36 * 1.5);
        const bflap = Math.sin(simTime * 16.0) * 0.72;
        miniLw.rotation.y =  bflap;
        miniRw.rotation.y = -bflap;
      }
      renderer.render(scene, camera);
      return;
    }

    const highlightSet = {};
    if (paintMode && paintMode.kind === "building" && hoveredKeyId) {
      (DATA.NEIGHBORS[hoveredKeyId] || []).forEach(function (nid) { highlightSet[nid] = true; });
    }

    sharedDewHaloMat.opacity = (0.48 + 0.18 * Math.sin(simTime * 2.8)) * 0.62;
    anyKeyAnimating = false;
    const steps = dt > 0.025 ? 2 : 1;
    const stepDt = dt / steps;
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const kn = keyNodes[k.id];
      if (!kn) return;
      kn.pulse = Math.max(0, kn.pulse - dt * 2.2);
      kn.aiPulse = Math.max(0, kn.aiPulse - dt * 1.4);
      kn.hover += ((hoveredKeyId === k.id ? 1.0 : 0.0) - kn.hover) * Math.min(1, dt * 14);

      const tgtY = kn.hover * 0.022;
      for (let si = 0; si < steps; si++) {
        kn.vel += ((tgtY - kn.disp) * 245 - kn.vel * 23) * stepDt;
        kn.disp = Math.max(-0.08, Math.min(0.04, kn.disp + kn.vel * stepDt));
        kn.tiltVel += ((0 - kn.tilt) * 215 - kn.tiltVel * 20) * stepDt;
        kn.tilt = Math.max(-0.04, Math.min(0.065, kn.tilt + kn.tiltVel * stepDt));
        kn.plantScaleVel += ((1.0 - kn.plantScale) * 195 - kn.plantScaleVel * 15) * stepDt;
        kn.plantScale = Math.max(0.45, Math.min(1.28, kn.plantScale + kn.plantScaleVel * stepDt));
      }
      if (Math.abs(kn.vel) > 0.02 || Math.abs(kn.disp - tgtY) > 0.002 || kn.pulse > 0.02 || kn.aiPulse > 0.02) {
        anyKeyAnimating = true;
      }

      if (heatmapMode) {
        const tgtLift = kn.heatTargetLift + kn.hover * 0.08;
        kn.curHeatLift += (tgtLift - kn.curHeatLift) * Math.min(1, dt * 11);
        if (Math.abs(tgtLift - kn.curHeatLift) > 0.004) anyKeyAnimating = true;
        if (kn.heatPrismMesh) kn.heatPrismMesh.scale.set(1.0, Math.max(0.05, kn.curHeatLift), 1.0);
      } else {
        kn.curHeatLift = 0.075;
      }

      kn.pivot.position.y = KEY_PIVOT_Y + kn.disp;
      kn.pivot.rotation.x = kn.tilt;

      if (kn.plantMount.visible) {
        const wind = Math.sin(simTime * 1.55 + kn.wx * 0.42 + kn.wz * 0.65);
        kn.plantMount.rotation.z = wind * 0.055 + Math.sin(simTime * 8.0 + kn.phase) * kn.pulse * 0.14;
        kn.plantMount.rotation.x = Math.cos(simTime * 1.25 + kn.phase) * 0.032;
        const sy = kn.plantScale;
        const sxz = 1.0 / Math.sqrt(Math.max(0.5, sy));
        kn.plantMount.scale.set(sxz, sy, sxz);
      }

      if (kn.dewHalo.visible) {
        const dsc = 0.56 + 0.12 * Math.sin(simTime * 2.2 + kn.phase);
        kn.dewHalo.scale.set(dsc, dsc, 1);
      }

      if (!heatmapMode) {
        const isGuide = !!(guideKeyId && guideKeyId === k.id);
        const wantFront = detailMode || isGuide;
        const wantHi = !wantFront && (kn.pulse > 0.12 || kn.hover > 0.18);
        const wantMat = kn.isWaterKey
          ? (wantFront ? waterLegendMatFront : (wantHi ? waterLegendMatHi : waterLegendMatIdle))
          : (wantFront ? landLegendMatFront : (wantHi ? landLegendMatHi : landLegendMatIdle));
        if (kn.legPlane.material !== wantMat) kn.legPlane.material = wantMat;
        kn.legPlane.position.y = BED_TOP_Y + (wantFront ? 0.12 : 0.012);
      }

      let ugOp = 0;
      if (kn.aiPulse > 0.02) {
        kn.underglowMat.color.setHex(0x7ce4a8);
        ugOp = kn.aiPulse * 0.42;
      } else if (selectedEditKeyId && selectedEditKeyId === k.id) {
        kn.underglowMat.color.setHex(0x256bff);
        ugOp = 0.62;
      } else if (guideKeyId && guideKeyId === k.id && !heatmapMode) {
        kn.underglowMat.color.setHex(0x3b82ff);
        ugOp = 0.54 + 0.24 * Math.sin(simTime * 4.4);
      } else if (highlightSet[k.id] || (paintMode && kn.hover > 0.08)) {
        kn.underglowMat.color.setHex(0x256bff);
        ugOp = 0.50;
      } else if (kn.pulse > 0.02) {
        kn.underglowMat.color.setHex(0xfff0c4);
        ugOp = kn.pulse * 0.28;
      } else if (kn.hover > 0.06) {
        kn.underglowMat.color.setHex(heatmapMode ? 0x256bff : 0xfff6dc);
        ugOp = kn.hover * (heatmapMode ? 0.38 : 0.24);
      }
      kn.underglowMat.opacity = ugOp;
      kn.underglowMesh.visible = ugOp > 0.005;
    });

    if (guideBeaconMesh) {
      const gkn = (guideKeyId && !heatmapMode && !paintMode) ? keyNodes[guideKeyId] : null;
      if (gkn) {
        const pulse = 0.5 + 0.5 * Math.sin(simTime * 5.0);
        const sc = 0.96 + pulse * 0.09;
        guideBeaconMesh.visible = true;
        guideBeaconMesh.position.set(gkn.wx, KEY_PIVOT_Y + BED_TOP_Y + 0.028 + gkn.disp, gkn.wz);
        guideBeaconMesh.scale.set(gkn.key.w * sc, 1, sc);
        if (guideBeaconMat) guideBeaconMat.opacity = 0.72 + pulse * 0.26;
      } else {
        guideBeaconMesh.visible = false;
      }
    }

    for (let i = 0; i < sprinklerPivots.length; i++) sprinklerPivots[i].rotation.y += dt * 1.8;
    if (windmillSails) windmillSails.rotation.z -= dt * 0.92;

    const basketReady = !!(stateRef && stateRef.basket && stateRef.basket.length >= 3);
    const shopReady = !!(stateRef && (stateRef.totalBouquets || 0) >= 1 && (stateRef.coins || 0) >= 50 &&
      Object.values(stateRef.tileBought || {}).reduce(function (a, b) { return a + (b || 0); }, 0) === 0);
    const editReady = !!(stateRef &&
      Object.values(stateRef.tileInventory || {}).reduce(function (a, b) { return a + (b || 0); }, 0) > 0);
    let beaconLm = null;
    for (let li = 0; li < landmarkNodes.length; li++) {
      const lm = landmarkNodes[li];
      const isHov = hoveredLandmark === lm.kind && !paintMode && !heatmapMode;
      const shouldPulse = !paintMode && !heatmapMode && (
        (landmarkBeaconKind && lm.kind === landmarkBeaconKind) ||
        (!landmarkBeaconKind && lm.kind === "bouquet" && basketReady) ||
        (!landmarkBeaconKind && lm.kind === "shop" && shopReady) ||
        (!landmarkBeaconKind && lm.kind === "edit" && editReady)
      );
      if (landmarkBeaconKind && lm.kind === landmarkBeaconKind && !paintMode && !heatmapMode) beaconLm = lm;
      const readyPulse = shouldPulse ? (1 + Math.sin(simTime * 3.0) * 0.036) : 1.0;
      const tgtScale = lm.baseScale * (isHov ? 1.10 : readyPulse);
      lm.curScale += (tgtScale - lm.curScale) * Math.min(1, dt * 12);
      lm.node.scale.setScalar(lm.curScale);
      const bobY = shouldPulse ? Math.max(0, Math.sin(simTime * 3.0)) * 0.028 : 0;
      lm.node.position.y = lm.baseY + (isHov ? 0.035 : bobY);
    }
    if (landmarkBeaconMesh) {
      if (beaconLm && !(stateRef && (stateRef.onboardStep === "hello" || stateRef.onboardStep === "ready"))) {
        const lp = 0.5 + 0.5 * Math.sin(simTime * 3.6);
        landmarkBeaconMesh.visible = true;
        landmarkBeaconMesh.position.set(beaconLm.node.position.x, beaconLm.baseY + 0.04, beaconLm.node.position.z);
        const lsc = (beaconLm.kind === "bouquet" ? 0.85 : 1.08) * (0.94 + lp * 0.14);
        landmarkBeaconMesh.scale.set(lsc, 1, lsc);
        if (landmarkBeaconMat) landmarkBeaconMat.opacity = 0.52 + lp * 0.36;
      } else {
        landmarkBeaconMesh.visible = false;
      }
    }

    if (fertTourTimer > 0) fertTourTimer = Math.max(0, fertTourTimer - dt);
    if (heroWaterPause > 0) heroWaterPause = Math.max(0, heroWaterPause - dt);
    if (heroDustCooldown > 0) heroDustCooldown = Math.max(0, heroDustCooldown - dt);

    const isRoaming = !heatmapMode && (aiActive || fertTourTimer > 0);
    heroOrb.setClip(isRoaming ? "working" : "available");

    if (isRoaming) {
      heroPatrolTimer -= dt;
      if (heroPatrolTimer <= 0) {
        const tgt = pickMeadowRoamKey(heroPos.x, heroPos.z);
        if (tgt) {
          const fx = tgt.cx - 7.5, fz = tgt.cy - 2.5;
          heroTendFlower = { x: fx, z: fz };
          // Stand cleanly beside/in front of the flower bed so ORB waters over the blooms without clipping through petals!
          heroTarget = { x: Math.max(-6.8, fx - 0.34), z: Math.min(2.15, fz + 0.46) };
        }
        heroPatrolTimer = fertTourTimer > 0 ? (0.85 + Math.random() * 0.35) : (2.1 + Math.random() * 1.4);
        heroWaterPause = 0;
      }
    } else {
      heroTarget = { x: HERO_HOME.x, z: HERO_HOME.z };
    }

    const hdx = heroTarget.x - heroPos.x;
    const hdz = heroTarget.z - heroPos.z;
    const hdist = Math.hypot(hdx, hdz);
    const runSpeed = fertTourTimer > 0 ? 4.8 : (aiActive ? 2.55 : 2.9);

    if (hdist > 0.06 && !heatmapMode) {
      const stepMove = Math.min(hdist, dt * runSpeed);
      heroPos.x += (hdx / hdist) * stepMove;
      heroPos.z += (hdz / hdist) * stepMove;
      heroWalkPhase += dt * (fertTourTimer > 0 ? 18.5 : 13.0);
      heroWalkBlend += (1.0 - heroWalkBlend) * Math.min(1, dt * 10);

      let targetHead = Math.atan2(hdx, hdz);
      let diff = targetHead - heroHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      heroHeading += diff * Math.min(1, dt * 6.5);

      heroOrb.targetYaw = Math.max(-0.48, Math.min(0.48, Math.sin(heroHeading) * 0.42));
      heroOrb.targetPitch = -0.34;
      heroOrb.targetRoll = 0;

      if (fertTourTimer > 0 && heroDustCooldown <= 0 && !isMini) {
        heroDustCooldown = 0.16;
        spawnMotes3d(heroPos.x, 0.56, heroPos.z, 2, Math.random() < 0.5 ? 0xffe494 : 0x9cf0b8);
      }
    } else {
      heroWalkBlend += (0.0 - heroWalkBlend) * Math.min(1, dt * 9);
      if (isRoaming && heroWaterPause <= 0 && !isMini) {
        heroWaterPause = 0.72;
        heroOrb.nudgeProp(1.25);
        heroOrb.impulseSquash(-1.05);
        spawnMotes3d(heroTendFlower.x, 0.62, heroTendFlower.z, 4, fertTourTimer > 0 ? 0xffe494 : 0x9cf0b8);
      }
      if (isRoaming) {
        // Gently face toward the flower bed we are watering/fertilizing
        const fdx = heroTendFlower.x - heroPos.x;
        heroOrb.targetYaw = Math.max(-0.42, Math.min(0.42, fdx * 0.45 + 0.18));
        heroOrb.targetPitch = -0.34;
        let diffF = 0.18 - heroHeading;
        while (diffF > Math.PI) diffF -= Math.PI * 2;
        while (diffF < -Math.PI) diffF += Math.PI * 2;
        heroHeading += diffF * Math.min(1, dt * 5.0);
      } else {
        let diff0 = 0 - heroHeading;
        while (diff0 > Math.PI) diff0 -= Math.PI * 2;
        while (diff0 < -Math.PI) diff0 += Math.PI * 2;
        heroHeading += diff0 * Math.min(1, dt * 5.0);
      }
    }

    const nearHome = Math.hypot(heroPos.x - HERO_HOME.x, heroPos.z - HERO_HOME.z) < 0.45;
    const spaceDip = (nearHome && keyNodes.SPACE) ? Math.max(0, -keyNodes.SPACE.disp) : 0;
    const strideBob = Math.abs(Math.sin(heroWalkPhase)) * (fertTourTimer > 0 ? 0.12 : 0.082) * heroWalkBlend;

    heroOrb.walkBlend = heroWalkBlend;
    heroOrb.walkPhase = heroWalkPhase;
    heroOrb.root.rotation.y = heroHeading * 0.42;
    heroOrb.root.position.set(heroPos.x, 0.648 - spaceDip + strideBob + heroOrb.hopY, heroPos.z);
    heroOrb.step(dt, simTime);

    auraGroup.position.set(heroPos.x, 0.324 - spaceDip, heroPos.z);
    auraGroup.scale.setScalar((isRoaming ? 1.08 : 0.98) + 0.04 * Math.sin(simTime * (isRoaming ? 3.2 : 1.6)));
    auraMat.opacity = isRoaming ? 0.44 : 0.34;

    if (cloudGroup.visible) {
      for (let i = 0; i < cloudPuffs.length; i++) {
        const cp = cloudPuffs[i];
        cp.x += cp.spd * dt;
        if (cp.x > 11.5) cp.x = -11.5;
        cp.mesh.position.x = cp.x;
        cp.mesh.material.opacity = sunMood === "golden" ? 0.30 : 0.38;
      }
    }

    for (let i = 0; i < butterflies.length; i++) {
      const bf = butterflies[i];
      bf.group.visible = !heatmapMode;
      if (!bf.group.visible) continue;
      const a = simTime * (0.42 + i * 0.10) + bf.ph;
      bf.group.position.set(Math.cos(a) * bf.rX, 1.25 + Math.sin(simTime * 2.4 + bf.ph) * 0.22, Math.sin(a * 1.6) * bf.rZ);
      bf.group.rotation.y = Math.atan2(-Math.sin(a) * bf.rX, Math.cos(a * 1.6) * bf.rZ * 1.6);
      const flap = Math.sin(simTime * 16.0 + bf.ph) * 0.72;
      bf.lw.rotation.y =  flap;
      bf.rw.rotation.y = -flap;
    }

    for (let i = ripples3d.length - 1; i >= 0; i--) {
      const rp = ripples3d[i]; rp.t += dt;
      const u = rp.t / rp.dur;
      if (u >= 1) { fxGroup.remove(rp.mesh); rp.mesh.material.dispose(); ripples3d.splice(i, 1); continue; }
      rp.mesh.scale.setScalar(0.24 + (1 - Math.pow(1 - u, 3)) * rp.maxScale);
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
      p.mesh.position.set(
        p.x0 + (p.x1 - p.x0) * ease + Math.sin(u * Math.PI) * p.swirl,
        p.y0 + Math.sin(u * Math.PI) * p.arcH - u * 0.20,
        p.z0 + (p.z1 - p.z0) * ease
      );
      p.mesh.rotation.set(p.t * p.spin, p.t * p.spin * 0.7, p.t * 2.2);
      p.mesh.material.opacity = u > 0.78 ? (1 - (u - 0.78) / 0.22) * 0.92 : 0.92;
      if (u >= 1) { fxGroup.remove(p.mesh); p.mesh.material.dispose(); harvestPetals3d.splice(i, 1); }
    }

    for (let i = 0; i < ambientPetals.length; i++) {
      const a = ambientPetals[i];
      if (heatmapMode) { a.mesh.visible = false; continue; }
      a.mesh.visible = true;
      a.y -= dt * 0.30;
      a.x += dt * 0.28 + Math.sin(simTime * 1.3 + a.ph) * dt * 0.14;
      if (a.y < 0.35 || a.x > 8.8) { a.y = 2.8 + Math.random() * 0.8; a.x = -8.2 + Math.random() * 14.0; }
      a.mesh.scale.set(1.05, 0.28, 0.72);
      a.mesh.rotation.set(simTime + a.ph, simTime * 1.15, a.ph);
      a.mesh.position.set(a.x, a.y, a.z);
    }

    renderer.render(scene, camera);
  }

  function isSceneActive(ts) {
    if (ts - lastActiveTs < 2200) return true;
    if (anyKeyAnimating || ripples3d.length > 0 || motes3d.length > 0 || harvestPetals3d.length > 0) return true;
    if (heroOrb.hopY > 0.005 || heroOrb.celebrateTimer > 0 || heroWalkBlend > 0.02) return true;
    if (miniOrb && isMini && (miniOrb.hopY > 0.005 || miniOrb.celebrateTimer > 0)) return true;
    if (aiActive || fertTourTimer > 0 || guideKeyId || landmarkBeaconKind || paintMode) return true;
    return false;
  }

  function step(ts) {
    if (!hostVisible) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(step);
    const active = isSceneActive(ts);
    const minInterval = active ? 15 : (wallpaperMode ? 55 : 48);
    if (lastRenderTs > 0 && (ts - lastRenderTs) < minInterval) return;
    const dt = Math.min(0.055, Math.max(0.001, (ts - lastTs) * 0.001));
    lastTs = ts;
    lastRenderTs = ts;
    renderStep(dt);
  }

  function startLoop() {
    if (!rafId && hostVisible) {
      lastTs = performance.now();
      lastRenderTs = 0;
      rafId = requestAnimationFrame(step);
    }
  }

  loadAllKeyGeos().then(function () {
    buildAll60Keys();
    applyThemeColors();
  });
  startLoop();

  return {
    resize: resize,
    tick: function (dtSec) { renderStep(Math.min(0.05, Math.max(0.004, dtSec || 0.0416))); },
    syncState: function (st) { stateRef = st; syncVisualState(); markActive(); },
    setHostVisible: function (vis) {
      const next = !!vis;
      if (hostVisible === next) return;
      hostVisible = next;
      if (!hostVisible) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      } else {
        markActive();
        startLoop();
      }
    },
    setMiniMode: function (mini) {
      isMini = !!mini;
      if (isMini) ensureMiniBuilt();
      fullGroup.visible = !isMini;
      miniGroup.visible = isMini;
      hoveredKeyId = "";
      updateCamera();
      markActive();
      if (isMini) { if (miniOrb) miniOrb.step(0.016, simTime); }
      else heroOrb.step(0.016, simTime);
      renderer.render(scene, camera);
    },
    setWallpaperMode: function (on) {
      const next = !!on;
      if (wallpaperMode === next) return;
      wallpaperMode = next;
      if (wallpaperMode) ensureWallpaperPasture();
      else disposeWallpaperPasture();
      resize(viewW, viewH);
    },
    setSunMood: function (mood) {
      sunMood = mood === "golden" ? "golden" : "morning";
      applyThemeColors();
      syncVisualState();
      markActive();
      if (isMini) { if (miniOrb) miniOrb.step(0.016, simTime); }
      else heroOrb.step(0.016, simTime);
      renderer.render(scene, camera);
    },
    setCloudsVisible: function (on) { showClouds = !!on; cloudGroup.visible = showClouds && !heatmapMode; markActive(); },
    setDetailMode: function (on) { detailMode = !!on; markActive(); },
    setHeatmap: function (on) {
      heatmapMode = !!on;
      if (heatmapMode) {
        ensureHeatmapPrisms();
      } else {
        HEAT.releaseFloor();
      }
      applyThemeColors(); updateCamera(); syncVisualState(); markActive();
    },
    setPaintMode: function (pm) { paintMode = pm || null; markActive(); },
    setGuideKey: function (kid) { guideKeyId = kid || ""; markActive(); },
    setLandmarkBeacon: function (kind) { landmarkBeaconKind = kind || ""; markActive(); },
    setSelectedEditKey: function (kid) { selectedEditKeyId = kid || ""; markActive(); },
    setAiActive: function (on) {
      const wasActive = aiActive;
      aiActive = !!on;
      markActive();
      if (aiActive && !wasActive && !heatmapMode) {
        const tgt = pickMeadowRoamKey(heroPos.x, heroPos.z);
        if (tgt) {
          const fx = tgt.cx - 7.5, fz = tgt.cy - 2.5;
          heroTendFlower = { x: fx, z: fz };
          heroTarget = { x: Math.max(-6.8, fx - 0.34), z: Math.min(2.15, fz + 0.46) };
        }
        heroPatrolTimer = 2.4;
        heroWaterPause = 0;
        heroOrb.hop(1.35);
      } else if (!aiActive && fertTourTimer <= 0) {
        heroTarget = { x: HERO_HOME.x, z: HERO_HOME.z };
      }
      heroOrb.setClip((aiActive || fertTourTimer > 0) ? "working" : "available");
      renderer.render(scene, camera);
    },
    setHat: function (hatId) {
      currentHatId = hatId || "none";
      heroOrb.setHat(currentHatId);
      if (miniOrb) miniOrb.setHat(currentHatId);
      markActive();
    },
    lookAtPixel: function (px, py) {
      markActive();
      const nx = (px / Math.max(1, viewW)) * 2 - 1;
      const ny = (py / Math.max(1, viewH)) * 2 - 1;
      heroOrb.targetYaw   = Math.max(-0.48, Math.min(0.48, nx * 0.44 + 0.10));
      heroOrb.targetPitch = Math.max(-0.56, Math.min(-0.20, -0.38 + ny * 0.16));
      heroOrb.targetRoll  = -nx * 0.08;
      if (miniOrb) {
        miniOrb.targetYaw   = Math.max(-0.42, Math.min(0.42, nx * 0.42 + 0.14));
        miniOrb.targetPitch = Math.max(-0.30, Math.min(0.08, -0.14 + ny * 0.14));
      }
      gazeHoldTimer = 1.6;
    },
    setHover: function (hit) {
      const nextK = (hit && hit.kind === "key") ? hit.keyId : "";
      const nextL = (hit && hit.kind === "landmark") ? hit.landmark : "";
      if (nextK !== hoveredKeyId || nextL !== hoveredLandmark) markActive();
      hoveredKeyId = nextK;
      hoveredLandmark = nextL;
    },
    hitTest: hitTest,
    pressKey: function (kid, isAi) {
      const kn = keyNodes[kid];
      if (!kn) return;
      markActive();
      kn.vel = Math.min(kn.vel, -4.4);
      kn.disp = Math.min(kn.disp, -0.048);
      kn.tiltVel = Math.max(kn.tiltVel, 0.95);
      kn.plantScaleVel += 3.6;
      if (isAi) kn.aiPulse = 1.0; else kn.pulse = 1.0;

      if (isAi) {
        heroTendFlower = { x: kn.wx, z: kn.wz };
        heroTarget = { x: Math.max(-6.8, kn.wx - 0.34), z: Math.min(2.15, kn.wz + 0.46) };
        heroPatrolTimer = 2.4;
        heroWaterPause = 0;
        heroOrb.impulseSquash(-1.3);
        heroOrb.nudgeProp(1.25);
        if (miniOrb) miniOrb.nudgeProp(0.95);
      } else {
        const dx = kn.wx - heroPos.x, dz = kn.wz - heroPos.z;
        heroOrb.targetYaw   = Math.max(-0.46, Math.min(0.46, dx * 0.068));
        heroOrb.targetPitch = Math.max(-0.54, Math.min(-0.22, -0.34 + dz * 0.042));
        heroOrb.targetRoll  = Math.max(-0.09, Math.min(0.09, -dx * 0.012));
        gazeHoldTimer = 1.5;
        heroOrb.nudgeProp(0.75);
        if (miniOrb) miniOrb.nudgeProp(0.75);
      }

      if (!isMini && !heatmapMode) {
        const sid = getKeySoilId(kid);
        const sdef = DATA.SOILS[sid];
        if (sdef && sdef.water) spawnRipple3d(kn.wx, kn.wz, 0xeef8ff, 1.05, 0.56, 0.24);
        else spawnMotes3d(kn.wx, 0.50, kn.wz, isAi ? 3 : 1, isAi ? 0x9cf0b8 : (sdef ? sdef.budColor : 0xffe4a8));
        const nbrs = DATA.NEIGHBORS[kid] || [];
        for (let ni = 0; ni < nbrs.length; ni++) {
          const nk = keyNodes[nbrs[ni]];
          if (nk) nk.plantScaleVel += 1.05;
        }
      }
    },
    celebrateHarvest: function (kid, flower, isDew, label) {
      markActive();
      heroOrb.celebrate(isDew);
      if (miniOrb) miniOrb.celebrate(isDew);
      if (isMini || heatmapMode) return;
      const kn = keyNodes[kid];
      if (!kn) return;
      const colHex = flower && flower.hex ? parseInt(flower.hex.replace("#", ""), 16) : 0xf2a69c;
      spawnRipple3d(kn.wx, kn.wz, isDew ? 0xffe096 : colHex, 1.25, 0.72, 0.30);
      spawnMotes3d(kn.wx, 0.62, kn.wz, isDew ? 6 : 3, isDew ? 0xffe29a : colHex);
      spawnHarvestPetals(kn.wx, kn.wz, 1.44, 2.04, colHex, isDew ? 8 : 5);
      if (label) popHtmlText(label, new THREE.Vector3(kn.wx, 1.12, kn.wz), isDew ? "#ffe38f" : "#ffffff");
    },
    splashWaterToKey: function (kid) {
      markActive();
      const kn = keyNodes[kid];
      heroOrb.nudgeProp(1.35);
      heroOrb.hop(1.45);
      if (miniOrb) miniOrb.nudgeProp(1.2);
      if (!kn || isMini || heatmapMode) return;
      const dx = kn.wx - heroPos.x;
      heroOrb.targetYaw = Math.max(-0.52, Math.min(0.52, dx * 0.08));
      heroOrb.targetPitch = -0.34;
      gazeHoldTimer = 1.4;
      kn.plantScaleVel += 3.8;
      kn.pulse = 0.9;
      spawnHarvestPetals(heroPos.x + 0.24, heroPos.z - 0.14, kn.wx, kn.wz, 0x86d0ff, 6);
      spawnRipple3d(kn.wx, kn.wz, 0x8ad4ff, 1.15, 0.64, 0.36);
      spawnMotes3d(kn.wx, 0.56, kn.wz, 4, 0x9ce0ff);
    },
    celebrateBouquet: function (label) {
      markActive();
      heroOrb.celebrate(true);
      if (miniOrb) miniOrb.celebrate(true);
      if (isMini || heatmapMode) return;
      spawnMotes3d(1.44, 0.76, 2.04, 8, 0xffe296);
      if (label) popHtmlText(label, new THREE.Vector3(1.44, 1.26, 2.04), "#fff0b0");
    },
    celebrateFertilizerGain: function (label) {
      markActive();
      heroOrb.impulseSquash(-1.8);
      heroOrb.hop(1.35);
      heroOrb.nudgeProp(1.2);
      if (isMini || heatmapMode) return;
      spawnMotes3d(heroPos.x, 1.02, heroPos.z, 6, 0x8ef0b0);
      spawnRipple3d(heroPos.x, heroPos.z, 0x9ef2ba, 1.35, 0.72, 0.34);
      if (label) popHtmlText(label, new THREE.Vector3(heroPos.x, 1.38, heroPos.z), "#b8f5c8");
    },
    celebrateTillStep: function (kid) {
      markActive();
      if (isMini || heatmapMode) return;
      const kn = keyNodes[kid];
      if (!kn) return;
      spawnMotes3d(kn.wx, 0.52, kn.wz, 4, 0xd8b88c);
      popHtmlText("翻土 1/2", new THREE.Vector3(kn.wx, 0.96, kn.wz), "#f2e6c8");
    },
    celebrateTill: function (kid, label) {
      markActive();
      heroOrb.hop(1.35);
      heroOrb.nudgeProp(1.1);
      if (isMini || heatmapMode) return;
      const kn = keyNodes[kid];
      if (!kn) return;
      kn.plantScale = 0.56;
      kn.plantScaleVel = 5.8;
      spawnRipple3d(kn.wx, kn.wz, 0xfff8e2, 1.32, 0.62, 0.40);
      spawnMotes3d(kn.wx, 0.58, kn.wz, 7, 0xfffdf6);
      if (label) popHtmlText(label, new THREE.Vector3(kn.wx, 1.06, kn.wz), "#fff6da");
    },
    triggerFertilizerShower: function (label) {
      markActive();
      heroOrb.celebrate(true);
      if (miniOrb) miniOrb.celebrate(true);
      fertTourTimer = 7.5;
      if (!heatmapMode) {
        const firstTgt = pickMeadowRoamKey(heroPos.x, heroPos.z);
        if (firstTgt) {
          const fx = firstTgt.cx - 7.5, fz = firstTgt.cy - 2.5;
          heroTendFlower = { x: fx, z: fz };
          heroTarget = { x: Math.max(-6.8, fx - 0.34), z: Math.min(2.15, fz + 0.46) };
        }
        heroPatrolTimer = 0.9;
        heroWaterPause = 0;
        heroOrb.setClip("working");
      }
      if (isMini || heatmapMode) return;
      DATA.KEYBOARD_LAYOUT.forEach(function (k, idx) {
        const kn = keyNodes[k.id];
        if (!kn || !(stateRef && stateRef.plots && stateRef.plots[k.id])) return;
        kn.plantScaleVel += 2.8 + (idx % 3) * 0.6;
        spawnMotes3d(kn.wx, 0.65, kn.wz, 2, (idx % 2 === 0) ? 0x9cf0b8 : 0xffe494);
      });
      spawnRipple3d(heroPos.x, heroPos.z, 0x9ef2ba, 4.6, 0.92, 0.28);
      if (label) popHtmlText(label, new THREE.Vector3(0, 1.42, 0.2), "#ffe69c");
    },
    popCoins: function (kid, label) {
      markActive();
      const kn = keyNodes[kid];
      if (!kn || isMini || heatmapMode) return;
      spawnMotes3d(kn.wx, 0.62, kn.wz, 3, 0xffe096);
      if (label) popHtmlText(label, new THREE.Vector3(kn.wx, 1.04, kn.wz), "#fff0b0");
    },
    pokeOrb: function () {
      markActive();
      heroOrb.impulseSquash(-3.8); if (miniOrb) miniOrb.impulseSquash(-3.8);
      heroOrb.hop(2.1); if (miniOrb) miniOrb.hop(1.6);
      heroOrb.playOneshot("squished", ["unsquishing", "petted"]);
      if (miniOrb) miniOrb.playOneshot("squished", ["unsquishing", "petted"]);
      if (!isMini && !heatmapMode) {
        spawnMotes3d(heroOrb.root.position.x, 1.22, heroOrb.root.position.z, 4, 0xffe096);
      }
    },
    getHeroPos: function () {
      return { x: heroPos.x, z: heroPos.z, homeX: HERO_HOME.x, homeZ: HERO_HOME.z, roaming: !heatmapMode && (aiActive || fertTourTimer > 0) };
    },
    getMemStats: function () {
      return {
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs ? renderer.info.programs.length : 0,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        glbLoadedCount: Object.keys(glbReady).length,
        hasVoronoiTex: TEX.hasVoronoiTex(),
        miniBuilt: miniBuilt,
        heatPrismsLoaded: heatPrismsLoaded,
        wallpaperMode: wallpaperMode,
        hasWallpaperPasture: !!wallpaperPastureGroup,
        pixelRatio: renderer.getPixelRatio(),
      };
    },
    getKeyRect: function (kid) {
      const kn = keyNodes[kid];
      if (!kn) return null;
      const p = new THREE.Vector3(kn.wx, 0.45, kn.wz).project(camera);
      return { cx: (p.x * 0.5 + 0.5) * viewW, y: (-p.y * 0.5 + 0.5) * viewH };
    },
  };
};
