/* Typebloom — Zero-WebKit Native Metal 3D & AppKit Liquid Glass Scene Controller
 * Runs directly inside AtAt's lightweight sandboxed JavaScriptCore engine:
 * - Zero DOM, zero WebView, zero Three.js (~40-60 MB total RAM, 0% GPU when occluded)
 * - Reuses 100% of Typebloom's 3D GLB assets, bouquet sprites, audio & `typebloom_v1_state` saves
 */
(function () {
  const host = window.atatScene;
  if (!host) return;
  host.loadScript("widget/i18n.js");
  host.loadScript("widget/data.js");
  const I18N = window.TYPEBLOOM_I18N;
  const DATA = window.ORB_COVE_DATA;
  if (!DATA || !I18N) return;
  const T = I18N.t;

  const FULL_W = 860, FULL_H = 378, MINI_W = 288, MINI_H = 96;
  const ASPECT = FULL_W / FULL_H;
  const STORAGE_KEY = "typebloom_v1_state";
  const HELLO_SEQ = ["H", "E", "L", "L", "O"];
  const TILL_HITS_REQUIRED = 2;
  const MODIFIER_KEYS = { CMD_L: 1, CMD_R: 1, SHIFT_L: 1, SHIFT_R: 1, OPT_L: 1, OPT_R: 1, CTRL_L: 1, CTRL_R: 1, CAPS: 1 };
  const VALID_HATS = {}; (DATA.ORB_HATS || []).forEach(function (h) { VALID_HATS[h.id] = true; });
  const VALID_RECIPES = {}; (DATA.BOUQUET_RECIPES || []).forEach(function (r) { VALID_RECIPES[r.id] = true; });

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function isPlainObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function safeNum(v, fb, mn) { const n = (typeof v === "number" && isFinite(v)) ? v : fb; return mn != null ? Math.max(mn, n) : n; }
  function sanitizeIntMap(obj, fn, mn, mx) {
    const out = {};
    if (!isPlainObj(obj)) return out;
    Object.keys(obj).forEach(function (k) {
      if (fn && !fn(k)) return;
      const raw = obj[k];
      if (typeof raw !== "number" || !isFinite(raw)) return;
      let v = Math.floor(raw);
      if (mn != null && v < mn) return;
      if (mx != null) v = Math.min(mx, v);
      out[k] = v;
    });
    return out;
  }

  function defaultState() {
    return {
      coins: 0, totalKeyPresses: 0, dailyKeyPresses: 0, todayDate: todayKey(),
      totalHarvests: 0, totalBouquets: 0,
      soils: Object.assign({}, DATA.STARTER_SOILS),
      tillHits: {}, plots: {}, buildings: {},
      tileInventory: {}, tileBought: {}, bldgInventory: {},
      unlockedWraps: { kraft: true, linen: false, silk: false, vase: false },
      ownedHats: { none: true }, equippedHat: "none",
      basket: [], selectedWrap: "kraft", gallery: [],
      codexFlowers: {}, codexRecipes: {},
      keyPresses: {}, maxKeyHeat: 1,
      fertilizer: 0, agentRunsToday: 0, totalAgentRuns: 0, fertBoostUntil: 0,
      sunMood: "morning", alwaysOnTop: !!host.alwaysOnTop, wheelZoom: true,
      showClouds: true, detailMode: false, miniMode: false, wallpaperMode: !!host.wallpaperMode,
      onboardStep: "hello", helloIdx: 0, guideDismissed: false,
      audio: { muted: false, music: 0.0, ambience: 0.22, sfx: 0.45, keyTap: 0.0 },
      curWidth: FULL_W,
    };
  }

  function mergeSavedState(saved) {
    const base = defaultState();
    if (!isPlainObj(saved)) return base;
    const st = Object.assign({}, base);
    st.coins = Math.floor(safeNum(saved.coins, 0, 0));
    st.totalKeyPresses = Math.floor(safeNum(saved.totalKeyPresses, 0, 0));
    st.dailyKeyPresses = Math.floor(safeNum(saved.dailyKeyPresses, 0, 0));
    st.todayDate = typeof saved.todayDate === "string" ? saved.todayDate : base.todayDate;
    st.totalHarvests = Math.floor(safeNum(saved.totalHarvests, 0, 0));
    st.totalBouquets = Math.floor(safeNum(saved.totalBouquets, 0, 0));
    st.fertilizer = Math.min(99, Math.floor(safeNum(saved.fertilizer, 0, 0)));
    st.agentRunsToday = Math.floor(safeNum(saved.agentRunsToday, 0, 0));
    st.totalAgentRuns = Math.floor(safeNum(saved.totalAgentRuns, 0, 0));
    st.fertBoostUntil = safeNum(saved.fertBoostUntil, 0, 0);
    st.sunMood = saved.sunMood === "golden" ? "golden" : "morning";
    st.alwaysOnTop = typeof saved.alwaysOnTop === "boolean" ? saved.alwaysOnTop : base.alwaysOnTop;
    st.wheelZoom = typeof saved.wheelZoom === "boolean" ? saved.wheelZoom : true;
    st.showClouds = typeof saved.showClouds === "boolean" ? saved.showClouds : true;
    st.detailMode = typeof saved.detailMode === "boolean" ? saved.detailMode : false;
    st.miniMode = typeof saved.miniMode === "boolean" ? saved.miniMode : false;
    st.wallpaperMode = typeof saved.wallpaperMode === "boolean" ? saved.wallpaperMode : base.wallpaperMode;
    if (st.wallpaperMode) st.miniMode = false;
    st.guideDismissed = typeof saved.guideDismissed === "boolean" ? saved.guideDismissed : false;
    st.curWidth = Math.min(1220, Math.round(safeNum(saved.curWidth, FULL_W, 620)));

    if (saved.onboardStep === "hello" || saved.onboardStep === "ready" || saved.onboardStep === "done") st.onboardStep = saved.onboardStep;
    else if (st.totalKeyPresses > 0 || st.totalHarvests > 0 || st.coins > 0) st.onboardStep = "done";
    st.helloIdx = Math.min(HELLO_SEQ.length, Math.floor(safeNum(saved.helloIdx, 0, 0)));
    if (st.onboardStep === "hello" && st.helloIdx >= HELLO_SEQ.length) st.onboardStep = "done";

    st.soils = Object.assign({}, base.soils);
    if (isPlainObj(saved.soils)) {
      Object.keys(saved.soils).forEach(function (k) {
        if (DATA.KEY_BY_ID[k] && DATA.SOILS[saved.soils[k]]) st.soils[k] = saved.soils[k];
      });
    }
    st.soils.SPACE = (isPlainObj(saved.soils) && saved.soils.SPACE === "pond") ? "pond" : "path";

    st.buildings = {};
    if (isPlainObj(saved.buildings)) {
      Object.keys(saved.buildings).forEach(function (k) {
        if (k !== "SPACE" && DATA.KEY_BY_ID[k] && DATA.BLDG_BY_ID[saved.buildings[k]]) st.buildings[k] = saved.buildings[k];
      });
    }
    st.tillHits = sanitizeIntMap(saved.tillHits, function (k) { return k !== "SPACE" && st.soils[k] === "grass" && !st.buildings[k]; }, 1, TILL_HITS_REQUIRED - 1);

    st.plots = {};
    if (isPlainObj(saved.plots)) {
      Object.keys(saved.plots).forEach(function (k) {
        const p = saved.plots[k];
        const sd = DATA.SOILS[st.soils[k]];
        if (k !== "SPACE" && DATA.KEY_BY_ID[k] && sd && sd.plantable && !st.buildings[k] && isPlainObj(p) && DATA.FLOWER_BY_ID[p.flowerId]) {
          st.plots[k] = {
            flowerId: p.flowerId,
            stage: Math.min(3, Math.floor(safeNum(p.stage, 0, 0))),
            hits: Math.floor(safeNum(p.hits, 0, 0)),
            dew: !!p.dew,
            salt: Math.floor(safeNum(p.salt, 0, 0)),
          };
        }
      });
    }

    st.tileInventory = sanitizeIntMap(saved.tileInventory, function (k) { return !!(DATA.SOILS[k] && DATA.SOILS[k].buyable); }, 1);
    st.tileBought = sanitizeIntMap(saved.tileBought, function (k) { return !!(DATA.SOILS[k] && DATA.SOILS[k].buyable); }, 1);
    st.bldgInventory = sanitizeIntMap(saved.bldgInventory, function (k) { return !!DATA.BLDG_BY_ID[k]; }, 1);

    st.unlockedWraps = Object.assign({}, base.unlockedWraps);
    if (isPlainObj(saved.unlockedWraps)) {
      Object.keys(DATA.WRAP_BY_ID).forEach(function (wid) { if (wid in saved.unlockedWraps) st.unlockedWraps[wid] = !!saved.unlockedWraps[wid]; });
    }
    st.unlockedWraps.kraft = true;
    st.selectedWrap = (typeof saved.selectedWrap === "string" && DATA.WRAP_BY_ID[saved.selectedWrap] && st.unlockedWraps[saved.selectedWrap]) ? saved.selectedWrap : "kraft";

    st.ownedHats = Object.assign({}, base.ownedHats);
    if (isPlainObj(saved.ownedHats)) {
      Object.keys(VALID_HATS).forEach(function (hid) { if (hid in saved.ownedHats) st.ownedHats[hid] = !!saved.ownedHats[hid]; });
    }
    st.ownedHats.none = true;
    st.equippedHat = (typeof saved.equippedHat === "string" && VALID_HATS[saved.equippedHat] && st.ownedHats[saved.equippedHat]) ? saved.equippedHat : "none";

    st.audio = Object.assign({}, base.audio);
    if (isPlainObj(saved.audio)) {
      st.audio.muted = typeof saved.audio.muted === "boolean" ? saved.audio.muted : false;
      ["music", "ambience", "sfx", "keyTap"].forEach(function (k) { st.audio[k] = Math.min(1, safeNum(saved.audio[k], base.audio[k], 0)); });
    }

    st.codexFlowers = sanitizeIntMap(saved.codexFlowers, function (k) { return !!DATA.FLOWER_BY_ID[k]; }, 1);
    st.codexRecipes = sanitizeIntMap(saved.codexRecipes, function (k) { return !!VALID_RECIPES[k]; }, 1);
    st.keyPresses = sanitizeIntMap(saved.keyPresses, function (k) { return !!DATA.KEY_BY_ID[k]; }, 1);
    let mh = 1;
    Object.keys(st.keyPresses).forEach(function (k) { if (st.keyPresses[k] > mh) mh = st.keyPresses[k]; });
    st.maxKeyHeat = mh;

    if (Array.isArray(saved.basket)) {
      st.basket = saved.basket.filter(function (it) { return isPlainObj(it) && DATA.FLOWER_BY_ID[it.flowerId]; }).slice(0, 48).map(function (it, i) {
        return { uid: typeof it.uid === "string" && it.uid ? it.uid : ("f_" + i), flowerId: it.flowerId, dew: !!it.dew };
      });
    }
    if (Array.isArray(saved.gallery)) {
      st.gallery = saved.gallery.filter(function (g) {
        return isPlainObj(g) && Array.isArray(g.stems) && g.stems.length >= 3 && g.stems.every(function (x) { return isPlainObj(x) && DATA.FLOWER_BY_ID[x.flowerId]; });
      }).slice(0, 24).map(function (g, i) {
        const wid = (typeof g.wrapId === "string" && DATA.WRAP_BY_ID[g.wrapId]) ? g.wrapId : "kraft";
        return {
          id: typeof g.id === "string" && g.id ? g.id : ("b_" + i),
          name: typeof g.name === "string" && g.name ? g.name : I18N.customBouquet("default_bq"),
          wrapId: wid,
          stems: g.stems.slice(0, 5).map(function (x) { return { flowerId: x.flowerId, dew: !!x.dew }; }),
          price: Math.floor(safeNum(g.price, 0, 0)),
          recipeId: (typeof g.recipeId === "string" && VALID_RECIPES[g.recipeId]) ? g.recipeId : null,
          date: typeof g.date === "string" ? g.date : base.todayDate,
        };
      });
    }
    return st;
  }

  let state = defaultState();
  let saveTimer = null;
  let aiSession = { active: false, count: 0, workSecs: 0 };
  let heatmapOn = false;
  let paintMode = null;
  let selectedEditKey = "";
  let activeSheet = null;      // { which, tab }
  let bouquetDraftUids = [];
  let previewWrapId = "kraft";
  let looseArmed = false;
  let miniBloomText = "";
  let miniBloomSprite = "";
  let miniBloomTimer = null;
  let welcomeAutoTimer = null;
  let lastAgentGainAt = 0;
  let bloomIdx = 0, keyIdx = 0;

  const BLDG_SHORT_BUFF = {};
  DATA.BUILDINGS.forEach(function (b) { BLDG_SHORT_BUFF[b.id] = b.shortBuff || ""; });
  const HAT_SWATCH = { none: 0x2b2f38, fisher: 0xe5c884, crown: 0xf2c144 };
  const ROLE_RANK = { line: 0, focal: 1, filler: 2 };
  const RECIPES_BY_MULT = DATA.BOUQUET_RECIPES.slice().sort(function (a, b) { return b.mult - a.mult; });

  function hexToInt(s, fb) {
    if (typeof s === "number") return s;
    if (typeof s === "string" && s.charAt(0) === "#") {
      const n = parseInt(s.slice(1), 16);
      if (isFinite(n)) return n;
    }
    return fb != null ? fb : 0x9ac074;
  }

  function stemValue(it) {
    const fl = it && DATA.FLOWER_BY_ID[it.flowerId];
    return fl ? fl.price * (it.dew ? 2.1 : 1.0) : 0;
  }

  function pickStemsForRecipe(recipe, basket) {
    const byFl = {};
    basket.forEach(function (it) { (byFl[it.flowerId] = byFl[it.flowerId] || []).push(it); });
    Object.keys(byFl).forEach(function (fid) { byFl[fid].sort(function (a, b) { return stemValue(b) - stemValue(a); }); });
    function take(fid) { const arr = byFl[fid]; return (arr && arr.length) ? arr.shift() : null; }
    function bestVal(fid) { const arr = byFl[fid]; return (arr && arr.length) ? stemValue(arr[0]) : 0; }

    if (recipe.id === "pure_poem") {
      const picked = [];
      const l1 = take("lily"), c1 = take("chamomile");
      if (l1) picked.push(l1.uid);
      if (c1) picked.push(c1.uid);
      const rl = bestVal("lily"), rc = bestVal("chamomile");
      if (rl > 0 || rc > 0) picked.push(take(rl >= rc ? "lily" : "chamomile").uid);
      return { picked: picked, complete: picked.length >= 3 && !!l1 && !!c1 };
    }
    if (Array.isArray(recipe.needs) && recipe.needs.length >= 3) {
      const picked = [];
      let ok = true;
      recipe.needs.forEach(function (fid) {
        const it = take(fid);
        if (it) picked.push(it.uid); else ok = false;
      });
      return { picked: picked, complete: ok && picked.length >= 3 };
    }
    if (recipe.id === "hokkaido_rainbow") {
      const reqColors = ["pink", "gold", "blue", "white"];
      const picked = [];
      let ok = true;
      reqColors.forEach(function (g) {
        let bestFid = null, bestSc = -1;
        Object.keys(byFl).forEach(function (fid) {
          const fl = DATA.FLOWER_BY_ID[fid];
          if (fl && fl.colorGroup === g && byFl[fid].length > 0) {
            const v = stemValue(byFl[fid][0]);
            if (v > bestSc) { bestSc = v; bestFid = fid; }
          }
        });
        if (bestFid) picked.push(take(bestFid).uid); else ok = false;
      });
      return { picked: picked, complete: ok && picked.length >= 4 };
    }
    if (recipe.id === "monochrome_garden") {
      const byColor = {};
      basket.forEach(function (it) {
        const fl = DATA.FLOWER_BY_ID[it.flowerId];
        if (fl && fl.colorGroup) (byColor[fl.colorGroup] = byColor[fl.colorGroup] || []).push(it);
      });
      let best = [];
      Object.keys(byColor).forEach(function (g) {
        const arr = byColor[g].slice().sort(function (a, b) { return stemValue(b) - stemValue(a); });
        if (arr.length >= 3 && arr.length > best.length) best = arr.slice(0, Math.min(5, arr.length));
      });
      return { picked: best.map(function (x) { return x.uid; }), complete: best.length >= 3 };
    }
    return { picked: [], complete: false };
  }

  function autoPickBestBouquet() {
    if (state.basket.length < 3) return null;
    const byUid = {}; state.basket.forEach(function (it) { byUid[it.uid] = it; });
    const sorted = state.basket.slice().sort(function (a, b) { return stemValue(b) - stemValue(a); });
    const wrapId = previewWrapId || state.selectedWrap || "kraft";
    let bestUids = null, bestScore = -1;
    function score(uids) {
      const ev = DATA.evaluateBouquet(uids.map(function (u) { return byUid[u]; }), wrapId);
      if (!ev) return;
      const bonus = (ev.isRecipe && !(state.codexRecipes && state.codexRecipes[ev.recipeId])) ? 18 : 0;
      const sc = (ev.price || 0) + bonus;
      if (sc > bestScore) { bestScore = sc; bestUids = uids.slice(); }
    }
    for (let i = 0; i < RECIPES_BY_MULT.length; i++) {
      const att = pickStemsForRecipe(RECIPES_BY_MULT[i], sorted);
      if (!att.complete) continue;
      const res = att.picked.slice();
      const baseEv = DATA.evaluateBouquet(res.map(function (u) { return byUid[u]; }), wrapId);
      score(res);
      for (let s = 0; s < sorted.length && res.length < 5; s++) {
        const it = sorted[s];
        if (res.indexOf(it.uid) >= 0) continue;
        const cand = res.concat([it.uid]);
        const tEv = DATA.evaluateBouquet(cand.map(function (u) { return byUid[u]; }), wrapId);
        if (tEv && baseEv && tEv.isRecipe && tEv.mult >= baseEv.mult) { res.push(it.uid); score(res); }
      }
    }
    const seen = {}, variety = [];
    sorted.forEach(function (it) { if (variety.length < 5 && !seen[it.flowerId]) { seen[it.flowerId] = true; variety.push(it.uid); } });
    sorted.forEach(function (it) { if (variety.length < 5 && variety.indexOf(it.uid) < 0) variety.push(it.uid); });
    if (variety.length >= 3) score(variety);
    const pureTop = sorted.slice(0, Math.min(5, sorted.length)).map(function (it) { return it.uid; });
    if (pureTop.length >= 3) score(pureTop);
    return bestUids;
  }

  function composeFloristLayout(stems, wrapId) {
    const isVase = wrapId === "vase";
    const angleTight = isVase ? 0.72 : 1.0;
    const ordered = (stems || []).filter(function (st) { return !!(st && DATA.FLOWER_BY_ID[st.flowerId]); }).map(function (st, idx) {
      const fl = DATA.FLOWER_BY_ID[st.flowerId];
      return { stem: st, fl: fl, role: (fl && fl.role) || "focal", origIdx: idx };
    }).sort(function (a, b) {
      const ra = (a.role in ROLE_RANK) ? ROLE_RANK[a.role] : 1;
      const rb = (b.role in ROLE_RANK) ? ROLE_RANK[b.role] : 1;
      return ra !== rb ? (ra - rb) : (a.origIdx - b.origIdx);
    });
    const SLOT_TABLES = {
      1: [{ x: 0, y: -14, deg: -2, sc: 0.90 }],
      2: [{ x: -13, y: -19, deg: -14, sc: 0.84 }, { x: 12, y: -9, deg: 13, sc: 0.88 }],
      3: [{ x: -17, y: -21, deg: -18, sc: 0.82 }, { x: 17, y: -18, deg: 17, sc: 0.82 }, { x: -1, y: -7, deg: -2, sc: 0.92 }],
      4: [{ x: -18, y: -24, deg: -20, sc: 0.80 }, { x: 18, y: -21, deg: 19, sc: 0.81 }, { x: -8, y: -10, deg: -8, sc: 0.89 }, { x: 10, y: -2, deg: 10, sc: 0.85 }],
      5: [{ x: -3, y: -27, deg: -5, sc: 0.80 }, { x: -21, y: -20, deg: -22, sc: 0.79 }, { x: 20, y: -18, deg: 21, sc: 0.80 }, { x: -9, y: -8, deg: -9, sc: 0.90 }, { x: 11, y: 0, deg: 11, sc: 0.84 }],
    };
    const slots = SLOT_TABLES[Math.min(5, Math.max(1, ordered.length))] || SLOT_TABLES[3];
    return ordered.map(function (it, idx) {
      const sl = slots[idx] || slots[slots.length - 1];
      let extraY = it.role === "line" ? -6 : (it.role === "filler" ? 4 : 0);
      let extraSc = it.role === "line" ? 1.04 : (it.role === "filler" ? 0.92 : 1.0);
      return {
        uid: it.stem.uid,
        name: it.fl.name || DATA.shortFlowerName(it.fl),
        sprite: it.fl.sprite || "",
        colorHex: hexToInt(it.fl.hex, 0xf4a8b8),
        x: Math.round(sl.x * (isVase ? 0.82 : 1.0)),
        y: Math.round(sl.y + extraY),
        deg: Math.round(sl.deg * angleTight),
        sc: +(sl.sc * extraSc).toFixed(2),
      };
    });
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      host.setStorage(STORAGE_KEY, state).catch(function () {});
    }, 320);
  }

  // ── Native Audio Helpers ──
  function syncAudio() {
    host.audioMute(!!state.audio.muted);
    host.audioLoop("bgm", "widget/assets/audio/bgm_morning.m4a", state.audio.music || 0);
    host.audioLoop("amb", "widget/assets/audio/amb_morning.m4a", state.audio.ambience || 0);
  }
  function playSfx(kind) {
    if (state.audio.muted) return;
    if (kind === "key") {
      const v = (state.audio.keyTap || 0) * 0.48;
      if (v < 0.004) return;
      const n = (keyIdx++ % 3) + 1;
      host.audioPlay("widget/assets/audio/sfx_key_" + n + ".m4a", v, 1.0, 45, null, 0);
      return;
    }
    const base = state.audio.sfx || 0;
    if (base < 0.004) return;
    if (kind === "bloom") {
      const n = (bloomIdx++ % 3) + 1;
      host.audioPlay("widget/assets/audio/sfx_bloom_" + n + ".m4a", base * 0.56, 1.0, 220, null, 0);
    } else if (kind === "plant") {
      host.audioPlay("widget/assets/audio/sfx_plant.m4a", base * 0.52, 1.0, 140, null, 0);
    } else if (kind === "ui") {
      host.audioPlay("widget/assets/audio/sfx_ui.m4a", base * 0.42, 1.0, 75, null, 0);
    } else if (kind === "bouquet") {
      host.audioPlay("widget/assets/audio/sfx_bouquet.m4a", base * 0.72, 1.0, 450, 0.45, 0.9);
    } else if (kind === "recipe") {
      host.audioPlay("widget/assets/audio/sfx_recipe.m4a", base * 0.78, 1.0, 650, 0.35, 1.15);
    } else if (kind === "ai") {
      host.audioPlay("widget/assets/audio/sfx_ai_water.m4a", base * 0.46, 1.0, 1200, null, 0);
    }
  }

  // ── Garden Queries & Sync to Metal Renderer ──
  function getGrassMatKey(k) {
    const h = (k.r * 7 + Math.round(k.x * 3)) % 5;
    return (h === 0 || h === 3) ? "grassL" : (h === 2 ? "grassD" : "grass");
  }
  function countNeighborBuilding(kid, bid) {
    return (DATA.NEIGHBORS[kid] || []).reduce(function (c, nid) { return c + (state.buildings[nid] === bid ? 1 : 0); }, 0);
  }
  function countNeighborSoil(kid, sid) {
    return (DATA.NEIGHBORS[kid] || []).reduce(function (c, nid) { return c + (state.soils[nid] === sid ? 1 : 0); }, 0);
  }
  function countTotalBuilding(bid) {
    return Object.values(state.buildings).filter(function (v) { return v === bid; }).length;
  }
  function countTilledKeys() {
    let n = 0;
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const sd = DATA.SOILS[state.soils[k.id] || "grass"];
      if (sd && sd.plantable && !state.buildings[k.id]) n++;
    });
    return n;
  }
  function computeHeatNorm(presses, maxHeat) {
    if (presses <= 0 || maxHeat <= 0) return 0;
    const effMax = Math.max(5, maxHeat);
    const lin = Math.min(1, presses / effMax);
    const logN = Math.min(1, Math.log1p(presses) / Math.log1p(effMax));
    return Math.min(1, 0.18 * logN + 0.82 * Math.pow(lin, 0.90));
  }

  function computeOnboardingState() {
    const boughtTiles = Object.values(state.tileBought || {}).reduce(function (a, b) { return a + (b || 0); }, 0);
    const invTiles = Object.values(state.tileInventory || {}).reduce(function (a, b) { return a + (b || 0); }, 0);
    let guideKeyId = "", landmarkBeaconKind = "", topCapsule = null;
    const welcomeVisible = (state.onboardStep === "ready" && !state.miniMode);

    if (heatmapOn && !state.miniMode) {
      let topId = "", topVal = 0;
      Object.keys(state.keyPresses || {}).forEach(function (kid) {
        const v = state.keyPresses[kid] || 0;
        if (v > topVal) { topVal = v; topId = kid; }
      });
      const topDef = topId ? DATA.KEY_BY_ID[topId] : null;
      topCapsule = { kind: "heatmap", stats: (topVal > 0 && topDef) ? T("heat_top", { k: topDef.label }) : T("heat_title") };
    } else if (paintMode && !state.miniMode) {
      const chips = [
        { kind: "swap", id: "", title: T("tool_swap"), active: paintMode.kind === "swap" },
        { kind: "pickup", id: "", title: T("tool_pickup"), active: paintMode.kind === "pickup" },
      ];
      DATA.SHOP_SOIL_ORDER.forEach(function (sid) {
        const cnt = (state.tileInventory || {})[sid] || 0;
        if (cnt > 0) chips.push({
          kind: "soil", id: sid,
          title: DATA.SOILS[sid].shortName + " " + cnt,
          swatchHex: hexToInt(DATA.SOILS[sid].swatch, 0x9ac074),
          active: paintMode.kind === "soil" && paintMode.id === sid,
        });
      });
      DATA.BUILDINGS.forEach(function (b) {
        const cnt = (state.bldgInventory || {})[b.id] || 0;
        if (cnt > 0) chips.push({ kind: "building", id: b.id, title: (b.shortName || b.name) + " " + cnt, active: paintMode.kind === "building" && paintMode.id === b.id });
      });
      topCapsule = { kind: "paint", chips: chips };
    } else if (!state.miniMode && state.onboardStep === "hello") {
      const idx = Math.min(HELLO_SEQ.length - 1, state.helloIdx || 0);
      guideKeyId = HELLO_SEQ[idx];
      topCapsule = {
        kind: "hello",
        letters: HELLO_SEQ.map(function (ch, i) {
          return { char: ch.toLowerCase(), state: i < idx ? "done" : (i === idx ? "cur" : "todo") };
        }),
        hint: T("hello_hint", { k: guideKeyId, i: idx }),
      };
    } else if (!state.miniMode && state.onboardStep === "done" && !state.guideDismissed) {
      if ((state.totalBouquets || 0) === 0 && state.basket.length < 3) {
        topCapsule = { kind: "onboard", badge: "1/4", text: T("ob_1", { n: state.basket.length }), cta: "" };
      } else if ((state.totalBouquets || 0) === 0 && state.basket.length >= 3) {
        landmarkBeaconKind = "bouquet";
        topCapsule = { kind: "onboard", badge: "2/4", text: T("ob_2", { n: state.basket.length }), cta: T("ob_2_cta") };
      } else if (boughtTiles === 0 && (state.coins || 0) >= 50) {
        landmarkBeaconKind = "shop";
        topCapsule = { kind: "onboard", badge: "3/4", text: T("ob_3_buy", { c: I18N.coin(state.coins) }), cta: T("ob_3_shop") };
      } else if (boughtTiles === 0 && (state.coins || 0) < 50) {
        if (state.basket.length >= 3) {
          landmarkBeaconKind = "bouquet";
          topCapsule = { kind: "onboard", badge: "3/4", text: T("ob_3_sell", { c: I18N.coin(state.coins || 0) }), cta: T("ob_2_cta") };
        } else if (state.gallery.length > 0) {
          landmarkBeaconKind = "bouquet";
          topCapsule = { kind: "onboard", badge: "3/4", text: T("ob_3_gal"), cta: T("ob_3_gal_cta") };
        } else {
          topCapsule = { kind: "onboard", badge: "3/4", text: T("ob_3_type", { n: state.coins || 0 }), cta: "" };
        }
      } else if (boughtTiles > 0 && invTiles > 0) {
        landmarkBeaconKind = "edit";
        topCapsule = { kind: "onboard", badge: "4/4", text: T("ob_4"), cta: T("ob_4_cta") };
      } else if (boughtTiles > 0 && invTiles === 0 && (state.totalBouquets || 0) > 0) {
        state.guideDismissed = true;
      }
    }
    return { guideKeyId: guideKeyId, landmarkBeaconKind: landmarkBeaconKind, topCapsule: topCapsule, welcomeVisible: welcomeVisible };
  }

  function syncSceneAndHud() {
    const ob = computeOnboardingState();
    let maxHeat = Math.max(1, state.maxKeyHeat || 1);
    Object.keys(state.keyPresses || {}).forEach(function (kid) {
      if ((state.keyPresses[kid] || 0) > maxHeat) maxHeat = state.keyPresses[kid];
    });
    const keysMap = {};
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const sid = state.soils[k.id] || DATA.STARTER_SOILS[k.id] || "grass";
      const sdef = DATA.SOILS[sid] || DATA.SOILS.grass;
      const bldgId = state.buildings[k.id] || "";
      const bdef = bldgId ? DATA.BLDG_BY_ID[bldgId] : null;
      const plot = state.plots[k.id] || null;
      const tillStep = (sid === "grass" && state.tillHits && state.tillHits[k.id]) || 0;
      const matKey = sid === "grass" ? (tillStep > 0 ? "grassT" : getGrassMatKey(k)) : sid;

      let plantModel = "", budTint = sdef.budColor || 0xe8d8c8, wantDew = false;
      if (sdef.plantable && !bldgId && plot) {
        const fl = DATA.FLOWER_BY_ID[plot.flowerId];
        if ((plot.stage || 0) <= 0) plantModel = "stage_seed.glb";
        else if (plot.stage === 1) plantModel = "stage_sprout.glb";
        else if (plot.stage === 2) plantModel = "stage_bud.glb";
        else if (fl && fl.model) { plantModel = fl.model; wantDew = !!plot.dew; }
        if (fl && fl.hex) budTint = parseInt(fl.hex.replace("#", ""), 16);
      }
      const presses = (state.keyPresses && state.keyPresses[k.id]) || 0;
      keysMap[k.id] = {
        soil: sid, matKey: matKey, water: !!sdef.water,
        building: bldgId, buildingModel: bdef ? bdef.model : "",
        plantModel: plantModel, budTint: budTint, dew: wantDew,
        presses: presses, heatNorm: computeHeatNorm(presses, maxHeat),
      };
    });

    const boughtCount = Object.values(state.tileBought || {}).reduce(function (a, b) { return a + (b || 0); }, 0);
    const invCount = Object.values(state.tileInventory || {}).reduce(function (a, b) { return a + (b || 0); }, 0);

    host.syncGarden({
      totalHarvests: state.totalHarvests || 0,
      basketReady: state.basket.length >= 3,
      shopReady: (state.totalBouquets || 0) >= 1 && (state.coins || 0) >= 50 && boughtCount === 0,
      editReady: invCount > 0,
      sunMood: state.sunMood,
      showClouds: state.showClouds,
      detailMode: state.detailMode,
      equippedHat: state.equippedHat,
      guideKeyId: ob.guideKeyId,
      landmarkBeaconKind: ob.landmarkBeaconKind,
      selectedEditKeyId: selectedEditKey,
      paintModeKind: paintMode ? paintMode.kind : "",
      keys: keysMap,
    });

    const fert = state.fertilizer || 0;
    const remSec = Math.max(0, Math.ceil(((state.fertBoostUntil || 0) - Date.now()) / 1000));
    let fertText = "";
    if (remSec > 0) fertText = fert > 0 ? T("fert_active_more", { s: remSec, n: fert }) : T("fert_active", { s: remSec });
    else if (fert > 0) fertText = T("fert_ready", { n: fert });

    host.setHud({
      coins: state.coins || 0,
      coinText: I18N.coinHud(state.coins || 0),
      dailyKeys: state.dailyKeyPresses || 0,
      aiActive: !!aiSession.active,
      fertText: fertText,
      miniBloom: miniBloomText,
      miniBloomSprite: miniBloomSprite,
      miniMode: !!state.miniMode,
      wallpaperMode: !!state.wallpaperMode,
      heatmapOn: !!heatmapOn,
      alwaysOnTop: !!state.alwaysOnTop,
      sheetOpen: !!activeSheet,
      welcomeVisible: ob.welcomeVisible,
      topCapsule: ob.topCapsule,
    });
  }

  // ── Core Gameplay: Tilling, Growing, Harvesting, Fertilizer & Edit ──
  function rolloverDailyIfNeeded() {
    const tk = todayKey();
    if (state.todayDate !== tk) {
      state.todayDate = tk; state.dailyKeyPresses = 0; state.agentRunsToday = 0;
      return true;
    }
    return false;
  }

  function resetPlotForKey(kid, keepSprout) {
    const sd = DATA.SOILS[state.soils[kid] || "grass"];
    if (!sd || !sd.plantable || state.buildings[kid]) { delete state.plots[kid]; return; }
    const prevSalt = state.plots[kid] ? (state.plots[kid].salt || 0) : 0;
    const fl = DATA.pickFlowerForKey(kid, state.soils[kid] || "grass", prevSalt + 1);
    if (!fl) return;
    state.plots[kid] = { flowerId: fl.id, stage: keepSprout ? 1 : 0, hits: 0, dew: false, salt: prevSalt + 1 };
  }

  function tillGrassKey(kid, instant, silent) {
    if ((state.soils[kid] || "grass") !== "grass" || state.buildings[kid]) return false;
    const nextHits = instant ? TILL_HITS_REQUIRED : ((state.tillHits[kid] || 0) + 1);
    if (nextHits < TILL_HITS_REQUIRED) {
      state.tillHits[kid] = nextHits;
      host.triggerFX("tillStep", { keyId: kid });
      return false;
    }
    delete state.tillHits[kid];
    state.soils[kid] = "loam";
    resetPlotForKey(kid, true);
    if (!silent) playSfx("plant");
    host.triggerFX("till", { keyId: kid, label: state.onboardStep === "hello" ? "" : T("fx_till") });
    return true;
  }

  function advancePlot(kid, isAi, isSprinkler) {
    rolloverDailyIfNeeded();
    if (!state.plots[kid]) resetPlotForKey(kid, false);
    const plot = state.plots[kid];
    if (!plot) return;
    const fl = DATA.FLOWER_BY_ID[plot.flowerId];
    if (!fl) return;
    const boostActive = (state.fertBoostUntil || 0) > Date.now();
    const passiveFert = Math.min(1.0, (state.agentRunsToday || 0) * 0.12);
    const speedBoost = 1 + countNeighborBuilding(kid, "lantern") * 0.30 + countNeighborSoil(kid, "pond") * 0.20 + passiveFert + (boostActive ? 1.0 : 0);
    const baseGain = Math.floor(speedBoost);
    const stepGain = baseGain + (Math.random() < (speedBoost - baseGain) ? 1 : 0);

    if (plot.stage >= 3) {
      const qty = (countNeighborBuilding(kid, "beehive") > 0 && Math.random() < 0.35) ? 2 : 1;
      let added = 0, overflowCoins = 0;
      for (let c = 0; c < qty; c++) {
        if (state.basket.length < 48) {
          state.basket.push({ uid: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), flowerId: fl.id, dew: !!plot.dew });
          added++;
        } else {
          const val = Math.round(fl.price * (plot.dew ? 2.1 : 1.0));
          state.coins += val; overflowCoins += val;
        }
      }
      state.totalHarvests = (state.totalHarvests || 0) + qty;
      state.codexFlowers[fl.id] = (state.codexFlowers[fl.id] || 0) + qty;
      const shortFl = DATA.shortFlowerName(fl);
      const label = added > 0
        ? (plot.dew ? T("fx_dew", { fl: shortFl }) : T("fx_added", { n: added, fl: shortFl }))
        : T("fx_overflow", { c: I18N.coinCompact(overflowCoins) });
      const hex = fl.hex ? parseInt(fl.hex.replace("#", ""), 16) : 0xf2a69c;
      host.triggerFX("harvest", { keyId: kid, hex: hex, dew: !!plot.dew, label: label });
      if (!isSprinkler) playSfx(isAi ? "ai" : "bloom");
      if (state.miniMode) {
        miniBloomText = plot.dew ? T("fx_dew", { fl: shortFl }) : T("fx_added", { n: qty, fl: shortFl });
        miniBloomSprite = fl.sprite || "";
        if (miniBloomTimer) clearTimeout(miniBloomTimer);
        miniBloomTimer = setTimeout(function () { miniBloomText = ""; miniBloomSprite = ""; syncSceneAndHud(); }, 2800);
      }
      resetPlotForKey(kid, false);
      if (state.onboardStep === "hello" && (state.totalHarvests >= 2 || countTilledKeys() >= 4)) {
        state.onboardStep = "done";
      }
      if (activeSheet) renderActiveSheet();
      return;
    }

    const perStage = Math.max(1, Math.ceil((fl.hits || 4) / 3));
    plot.hits = (plot.hits || 0) + stepGain;
    while (plot.hits >= perStage && plot.stage < 3) {
      plot.hits -= perStage;
      plot.stage++;
      if (plot.stage === 3) {
        const fertDew = (state.fertBoostUntil > Date.now() ? 0.10 : 0) + Math.min(0.08, (state.agentRunsToday || 0) * 0.01);
        const baseDew = (state.sunMood === "golden" ? 0.16 : 0.12) + fertDew;
        const ghMult = countNeighborBuilding(kid, "greenhouse") > 0 ? 2.1 : 1.0;
        if (Math.random() < Math.min(0.55, baseDew * ghMult)) plot.dew = true;
      }
    }
  }

  function handleKeyPulse(kid, isAi, isSprinkler) {
    if (!DATA.KEY_BY_ID[kid]) return;
    rolloverDailyIfNeeded();
    if (!isAi && !isSprinkler) {
      if (state.onboardStep === "ready") finishWelcomeCard(true);
      state.totalKeyPresses = (state.totalKeyPresses || 0) + 1;
      state.dailyKeyPresses = (state.dailyKeyPresses || 0) + 1;
      state.keyPresses[kid] = (state.keyPresses[kid] || 0) + 1;
      if (state.keyPresses[kid] > (state.maxKeyHeat || 1)) state.maxKeyHeat = state.keyPresses[kid];
      playSfx("key");
    }

    const sid = state.soils[kid] || "grass";
    const sdef = DATA.SOILS[sid] || DATA.SOILS.grass;
    host.pressKey(kid, !!isAi, sdef.water ? 0xeef8ff : null, sdef.budColor || 0xffe4a8);

    if (kid === "SPACE") {
      if (!isAi && !isSprinkler) {
        const cands = DATA.KEYBOARD_LAYOUT.filter(function (k) {
          const sd = DATA.SOILS[state.soils[k.id]];
          return sd && sd.plantable && !state.buildings[k.id];
        });
        if (cands.length) {
          const pick = cands[Math.floor(Math.random() * cands.length)];
          host.triggerFX("splash", { keyId: pick.id });
          advancePlot(pick.id, false, false);
        }
      }
      syncSceneAndHud(); scheduleSave();
      return;
    }

    if (sid === "grass" && !state.buildings[kid]) {
      if (!isAi && !isSprinkler && !MODIFIER_KEYS[kid]) {
        const isHelloTarget = (state.onboardStep === "hello" && kid === HELLO_SEQ[state.helloIdx || 0]);
        const isFinalO = (isHelloTarget && (state.helloIdx || 0) === HELLO_SEQ.length - 1);
        tillGrassKey(kid, isHelloTarget, isFinalO);
        if (isHelloTarget) advanceHelloOnboarding(kid);
      }
      syncSceneAndHud(); scheduleSave();
      return;
    }

    if (sdef.plantable && !state.buildings[kid]) {
      advancePlot(kid, !!isAi, !!isSprinkler);
      if (!isAi && !isSprinkler && state.onboardStep === "hello" && kid === HELLO_SEQ[state.helloIdx || 0]) {
        advanceHelloOnboarding(kid);
      }
    }
    syncSceneAndHud();
    scheduleSave();
  }

  function advanceHelloOnboarding(kid) {
    if (state.onboardStep !== "hello") return;
    const idx = state.helloIdx || 0;
    if (kid === HELLO_SEQ[idx]) {
      state.helloIdx = idx + 1;
      if (state.helloIdx >= HELLO_SEQ.length) {
        state.onboardStep = "ready";
        ["H", "E", "L", "O"].forEach(function (hk) {
          const p = state.plots[hk];
          if (p && (p.stage || 0) < 2) p.stage = 2;
          host.triggerFX("till", { keyId: hk, label: "" });
        });
        playSfx("recipe");
        if (welcomeAutoTimer) clearTimeout(welcomeAutoTimer);
        welcomeAutoTimer = setTimeout(function () {
          welcomeAutoTimer = null;
          if (state.onboardStep === "ready") finishWelcomeCard(true);
        }, 4500);
      }
    }
  }

  function finishWelcomeCard(silent) {
    if (welcomeAutoTimer) { clearTimeout(welcomeAutoTimer); welcomeAutoTimer = null; }
    state.onboardStep = "done";
    if (!silent) playSfx("ui");
    syncSceneAndHud(); scheduleSave();
  }

  function grantAgentFertilizer(amount) {
    const n = Math.max(1, Math.round(amount || 1));
    rolloverDailyIfNeeded();
    const isFirst = (state.totalAgentRuns || 0) === 0;
    state.fertilizer = Math.min(99, (state.fertilizer || 0) + n);
    state.agentRunsToday = (state.agentRunsToday || 0) + n;
    state.totalAgentRuns = (state.totalAgentRuns || 0) + n;
    host.triggerFX("fertGain", { label: T("fx_fert_gain", { n: n }) });
    if (isFirst && !state.miniMode && !activeSheet) {
      host.showToast(T("toast_fert_agent"));
    }
    syncSceneAndHud(); scheduleSave();
  }

  function useFertilizer() {
    if ((state.fertilizer || 0) <= 0) {
      if ((state.fertBoostUntil || 0) > Date.now()) {
        host.showToast(T("toast_fert_active", { s: Math.max(1, Math.ceil((state.fertBoostUntil - Date.now()) / 1000)) }));
      }
      return;
    }
    const tilled = DATA.KEYBOARD_LAYOUT.filter(function (k) {
      const sd = DATA.SOILS[state.soils[k.id]];
      return sd && sd.plantable && !state.buildings[k.id];
    });
    if (!tilled.length) { host.showToast(T("toast_fert_need_soil")); return; }
    state.fertilizer -= 1;
    let bloomed = 0;
    tilled.forEach(function (k) {
      if (!state.plots[k.id]) resetPlotForKey(k.id, false);
      const p = state.plots[k.id];
      if (p && (p.stage || 0) < 3) {
        p.stage = Math.min(3, (p.stage || 0) + 1);
        p.hits = 0;
        if (p.stage === 3) {
          bloomed++;
          const baseDew = (state.sunMood === "golden" ? 0.16 : 0.12) + 0.10 + Math.min(0.08, (state.agentRunsToday || 0) * 0.01);
          const ghMult = countNeighborBuilding(k.id, "greenhouse") > 0 ? 2.1 : 1.0;
          if (Math.random() < Math.min(0.55, baseDew * ghMult)) p.dew = true;
        }
      }
    });
    state.fertBoostUntil = Math.max(Date.now(), state.fertBoostUntil || 0) + 60000;
    playSfx("recipe");
    syncSceneAndHud();
    host.triggerFX("fertShower", { label: T("fx_fert_shower") });
    host.showToast(bloomed > 0 ? T("toast_fert_bloomed", { n: bloomed }) : T("toast_fert_used"));
    scheduleSave();
  }

  // ── Garden Edit Mode ──
  function pickNextEditTool() {
    for (let i = 0; i < DATA.SHOP_SOIL_ORDER.length; i++) {
      const sid = DATA.SHOP_SOIL_ORDER[i];
      if (((state.tileInventory || {})[sid] || 0) > 0) return { kind: "soil", id: sid };
    }
    for (let i = 0; i < DATA.BUILDINGS.length; i++) {
      const bid = DATA.BUILDINGS[i].id;
      if (((state.bldgInventory || {})[bid] || 0) > 0) return { kind: "building", id: bid };
    }
    return { kind: "swap", id: "" };
  }

  function enterPaintMode(kind, id) {
    closeSheet();
    if (heatmapOn) { heatmapOn = false; host.setMode("heatmap", false); }
    selectedEditKey = "";
    paintMode = { kind: kind || "swap", id: id || "" };
    playSfx("ui");
    syncSceneAndHud();
  }

  function exitPaintMode() {
    paintMode = null; selectedEditKey = "";
    syncSceneAndHud();
  }

  function swapTwoKeys(a, b) {
    if (!a || !b || a === b) return;
    if (a === "SPACE" || b === "SPACE") { host.showToast(T("toast_space_swap")); return; }
    const ts = state.soils[a] || "grass"; state.soils[a] = state.soils[b] || "grass"; state.soils[b] = ts;
    const tp = state.plots[a]; if (state.plots[b]) state.plots[a] = state.plots[b]; else delete state.plots[a]; if (tp) state.plots[b] = tp; else delete state.plots[b];
    const tb = state.buildings[a]; if (state.buildings[b]) state.buildings[a] = state.buildings[b]; else delete state.buildings[a]; if (tb) state.buildings[b] = tb; else delete state.buildings[b];
    playSfx("plant");
    syncSceneAndHud(); scheduleSave();
  }

  function applyPaintAtKey(kid) {
    if (!paintMode || !DATA.KEY_BY_ID[kid]) return;
    if (paintMode.kind === "swap") {
      if (kid === "SPACE") { host.showToast(T("toast_space_swap")); return; }
      if (!selectedEditKey) { selectedEditKey = kid; playSfx("ui"); syncSceneAndHud(); }
      else if (selectedEditKey === kid) { selectedEditKey = ""; playSfx("ui"); syncSceneAndHud(); }
      else { const first = selectedEditKey; selectedEditKey = ""; swapTwoKeys(first, kid); }
      return;
    }
    if (paintMode.kind === "pickup") {
      if (state.buildings[kid]) {
        const bid = state.buildings[kid]; delete state.buildings[kid];
        state.bldgInventory[bid] = (state.bldgInventory[bid] || 0) + 1;
        playSfx("ui"); syncSceneAndHud(); scheduleSave(); return;
      }
      const sid = state.soils[kid] || "grass";
      if (kid === "SPACE") {
        if (sid === "pond") { state.soils.SPACE = "path"; state.tileInventory.pond = (state.tileInventory.pond || 0) + 1; playSfx("ui"); syncSceneAndHud(); scheduleSave(); }
        return;
      }
      if (DATA.SOILS[sid] && DATA.SOILS[sid].buyable) {
        state.tileInventory[sid] = (state.tileInventory[sid] || 0) + 1;
        state.soils[kid] = "loam"; resetPlotForKey(kid, false);
        playSfx("ui"); syncSceneAndHud(); scheduleSave();
      }
      return;
    }
    if (paintMode.kind === "soil") {
      const sid = paintMode.id;
      const oldSid = state.soils[kid] || "grass";
      if (oldSid === sid) return;
      if (kid === "SPACE" && sid !== "pond" && sid !== "path") { host.showToast(T("toast_space_soil")); return; }
      if (!(kid === "SPACE" && sid === "path")) {
        if (((state.tileInventory || {})[sid] || 0) <= 0) { paintMode = pickNextEditTool(); syncSceneAndHud(); return; }
        state.tileInventory[sid] -= 1;
      }
      if (state.buildings[kid]) { const ob = state.buildings[kid]; delete state.buildings[kid]; state.bldgInventory[ob] = (state.bldgInventory[ob] || 0) + 1; }
      if (DATA.SOILS[oldSid] && DATA.SOILS[oldSid].buyable && !(kid === "SPACE" && oldSid === "path")) {
        state.tileInventory[oldSid] = (state.tileInventory[oldSid] || 0) + 1;
      }
      state.soils[kid] = sid;
      delete state.tillHits[kid];
      resetPlotForKey(kid, false);
      if (((state.tileInventory || {})[sid] || 0) <= 0) paintMode = pickNextEditTool();
      playSfx("plant"); syncSceneAndHud(); scheduleSave();
      return;
    }
    if (paintMode.kind === "building") {
      const bid = paintMode.id;
      if (kid === "SPACE") { host.showToast(T("toast_space_bldg")); return; }
      if (((state.bldgInventory || {})[bid] || 0) <= 0 || state.buildings[kid] === bid) return;
      if (state.buildings[kid]) { const ob = state.buildings[kid]; state.bldgInventory[ob] = (state.bldgInventory[ob] || 0) + 1; }
      const oldSid = state.soils[kid] || "grass";
      if (DATA.SOILS[oldSid] && DATA.SOILS[oldSid].buyable) state.tileInventory[oldSid] = (state.tileInventory[oldSid] || 0) + 1;
      state.bldgInventory[bid] -= 1;
      state.soils[kid] = "grass";
      state.buildings[kid] = bid;
      delete state.plots[kid]; delete state.tillHits[kid];
      if (((state.bldgInventory || {})[bid] || 0) <= 0) paintMode = pickNextEditTool();
      playSfx("plant"); syncSceneAndHud(); scheduleSave();
    }
  }

  // ── Native Liquid Glass Sheets Builder ──
  function openSheet(which, tab) {
    exitPaintMode();
    if (heatmapOn) { heatmapOn = false; host.setMode("heatmap", false); }
    const defTab = which === "bouquet" ? "compose" : (which === "garden" ? "tiles" : (which === "codex" ? "flowers" : "all"));
    activeSheet = { which: which, tab: tab || defTab };
    looseArmed = false;
    if (which === "bouquet" && activeSheet.tab === "compose") {
      previewWrapId = state.selectedWrap || "kraft";
      if (bouquetDraftUids.length === 0 && state.basket.length >= 3 && (state.totalBouquets || 0) === 0) {
        bouquetDraftUids = state.basket.slice(0, 3).map(function (x) { return x.uid; });
      }
    }
    playSfx("ui");
    renderActiveSheet();
    syncSceneAndHud();
  }

  function closeSheet() {
    if (!activeSheet) return;
    activeSheet = null;
    host.closeSheet();
    syncSceneAndHud();
  }

  function renderActiveSheet() {
    if (!activeSheet) return;
    const w = activeSheet.which, tab = activeSheet.tab;
    if (w === "settings") {
      host.showSheet({
        kind: "settings", title: T("settings_title"), sub: "", tabs: [],
        sunMood: state.sunMood,
        muted: !!state.audio.muted,
        toggles: [
          { id: "wallpaper", name: T("set_wallpaper"), on: !!state.wallpaperMode },
          { id: "pin", name: T("set_pin"), on: !!state.alwaysOnTop },
          { id: "wheelZoom", name: T("set_zoom"), on: !!state.wheelZoom },
          { id: "showClouds", name: T("set_clouds"), on: !!state.showClouds },
          { id: "detailMode", name: T("set_keys"), on: !!state.detailMode },
          { id: "heatmap", name: T("set_heat"), on: !!heatmapOn },
        ],
        sliders: [
          { key: "music", label: T("aud_music"), value: state.audio.music || 0 },
          { key: "ambience", label: T("aud_ambience"), value: state.audio.ambience || 0 },
          { key: "sfx", label: T("aud_sfx"), value: state.audio.sfx || 0 },
          { key: "keyTap", label: T("aud_keytap"), value: state.audio.keyTap || 0 },
        ],
      });
      return;
    }

    if (w === "bouquet") {
      const galLabel = T("bq_tab_gallery", { n: state.gallery.length + (state.gallery.length >= 20 ? "/24" : "") });
      const tabs = [
        { id: "compose", label: T("bq_tab_compose"), active: tab === "compose" },
        { id: "gallery", label: galLabel, active: tab === "gallery" },
      ];
      if (tab === "gallery") {
        const archMult = 1 + countTotalBuilding("arch") * 0.15;
        host.showSheet({
          kind: "grid", title: T("bq_title"), sub: I18N.coinHud(state.coins || 0), tabs: tabs,
          sections: [{
            cols: 3,
            style: "bouquet",
            empty: T("bq_gal_empty"),
            cards: state.gallery.map(function (g) {
              const ev = DATA.evaluateBouquet(g.stems, g.wrapId || "kraft");
              const basePrice = (ev && isFinite(ev.price) && ev.price > 0) ? ev.price : (g.price || 0);
              const val = Math.round(basePrice * archMult);
              const wr = DATA.WRAP_BY_ID[g.wrapId || "kraft"] || DATA.WRAPS[0];
              const stemSprites = (g.stems || []).map(function (st) {
                const fl = DATA.FLOWER_BY_ID[st.flowerId];
                return fl ? fl.sprite : "";
              }).filter(Boolean);
              return {
                id: g.id, title: g.name, sub: T("bq_gal_sub", { n: (g.stems || []).length }),
                badge: "+" + I18N.coinCompact(val),
                wrapBack: wr.back || "", wrapFront: wr.front || "", stemSprites: stemSprites,
                action: "galSell",
              };
            }),
          }],
        });
        return;
      }

      // Bouquet Compose Workbench (100% parity with original florist layout & foliage!)
      const basketMap = {}; state.basket.forEach(function (x) { basketMap[x.uid] = x; });
      bouquetDraftUids = bouquetDraftUids.filter(function (u) { return !!basketMap[u]; });
      const draftStems = bouquetDraftUids.map(function (u) { return basketMap[u]; });
      const usedSet = {}; bouquetDraftUids.forEach(function (u) { usedSet[u] = true; });
      const availByFl = {};
      state.basket.forEach(function (it) { if (!usedSet[it.uid]) (availByFl[it.flowerId] = availByFl[it.flowerId] || []).push(it); });

      const wrap = DATA.WRAP_BY_ID[previewWrapId] || DATA.WRAPS[0];
      const wrapOwned = !!state.unlockedWraps[wrap.id];
      const evalRes = DATA.evaluateBouquet(draftStems, wrap.id);
      const archMult = 1 + countTotalBuilding("arch") * 0.15;
      const finalPrice = evalRes ? Math.round((evalRes.price || 0) * archMult) : 0;

      const placed = composeFloristLayout(draftStems, wrap.id);
      const foliage = [
        { sprite: "assets/garden_ui/foliage_eucalyptus.png", x: -30, y: -14, sz: 62, deg: -24 },
        { sprite: "assets/garden_ui/foliage_eucalyptus.png", x:  30, y: -12, sz: 60, deg:  22 },
        { sprite: "assets/garden_ui/foliage_fern.png",       x: -24, y:   4, sz: 54, deg: -16 },
        { sprite: "assets/garden_ui/foliage_fern.png",       x:  25, y:   5, sz: 54, deg:  16 },
      ];
      const looseSum = state.basket.reduce(function (acc, it) {
        const fl = DATA.FLOWER_BY_ID[it.flowerId];
        return acc + (fl ? Math.round(fl.price * (it.dew ? 2.1 : 1.0)) : 0);
      }, 0);
      const canUnlockNow = !wrapOwned;
      const needMore = Math.max(0, 3 - draftStems.length);
      const sellText = !wrapOwned
        ? T("bq_unlock_wrap", { w: wrap.shortName || wrap.name, c: I18N.coinCompact(wrap.price) })
        : (evalRes ? T("bq_sell_btn", { c: I18N.coinCompact(finalPrice) }) : (draftStems.length === 0 ? T("bq_pick_3") : T("bq_pick_more", { n: needMore })));

      const selectedByFl = {};
      draftStems.forEach(function (st) { selectedByFl[st.flowerId] = (selectedByFl[st.flowerId] || 0) + 1; });

      const matchedRecipe = (evalRes && evalRes.recipeId)
        ? (DATA.BOUQUET_RECIPES || []).find(function (r) { return r.id === evalRes.recipeId; })
        : null;
      const wrapBonusPct = wrap.bonus > 1 ? Math.round((wrap.bonus - 1) * 100) : 0;
      let bouquetSub = "";
      if (matchedRecipe) {
        bouquetSub = wrapBonusPct > 0
          ? T("bq_sub_recipe_wrap", { h: matchedRecipe.hint, w: wrap.shortName, p: wrapBonusPct })
          : T("bq_sub_recipe", { h: matchedRecipe.hint });
      } else if (evalRes) {
        bouquetSub = T("bq_sub_custom", { m: Number(evalRes.mult || 1.5).toFixed(2) });
      } else if (draftStems.length > 0) {
        bouquetSub = T("bq_sub_progress", { c: draftStems.length, n: needMore });
      } else {
        bouquetSub = T("bq_sub_empty");
      }

      host.showSheet({
        kind: "bouquet",
        title: T("bq_title"),
        sub: state.basket.length >= 36 ? T("bq_basket_full", { n: state.basket.length }) : T("bq_basket_sub", { n: state.basket.length }),
        tabs: tabs,
        wrapBack: wrap.back || "",
        wrapFront: wrap.front || "",
        foliage: foliage,
        placed: placed,
        bouquetTitle: evalRes ? evalRes.name : (draftStems.length === 0 ? T("bq_empty_title") : T("bq_need_title", { n: needMore })),
        bouquetSub: bouquetSub,
        stageHint: draftStems.length === 0 ? T("bq_stage_empty") : T("bq_stage_remove"),
        recipeMult: (evalRes && evalRes.isRecipe) ? ("×" + evalRes.mult) : "",
        wraps: DATA.WRAPS.map(function (wr) {
          const pct = wr.bonus > 1 ? Math.round((wr.bonus - 1) * 100) : 0;
          return {
            id: wr.id,
            label: wr.shortName || wr.name,
            swatchHex: hexToInt(wr.swatch, 0xcfa87c),
            active: previewWrapId === wr.id,
            owned: !!state.unlockedWraps[wr.id],
            isBase: pct === 0,
            bonusText: pct > 0 ? ("+" + pct + "%") : T("bq_base"),
            priceText: I18N.coinCompact(wr.price),
            tipTitle: wr.name + (pct > 0 ? (" · +" + pct + "%") : ""),
            tipDetail: wr.desc || "",
          };
        }),
        canSell: canUnlockNow || (!!evalRes && wrapOwned),
        canKeep: !!evalRes && wrapOwned,
        sellText: sellText,
        looseArmed: looseArmed && state.basket.length > 0,
        looseText: (looseArmed && state.basket.length > 0) ? T("bq_loose_confirm", { c: I18N.coinCompact(looseSum) }) : T("bq_loose"),
        flowers: DATA.FLOWERS.map(function (fl) {
          const avail = availByFl[fl.id] || [];
          const dewCount = avail.reduce(function (n, it) { return n + (it.dew ? 1 : 0); }, 0);
          return {
            id: fl.id,
            name: DATA.shortFlowerName(fl),
            count: avail.length,
            selected: selectedByFl[fl.id] || 0,
            dewCount: dewCount,
            sprite: fl.sprite,
            tipTitle: T("bq_flower_tip", { name: fl.name, c: I18N.coinCompact(fl.price) }),
            tipDetail: fl.note || "",
          };
        }),
      });
      return;
    }

    if (w === "garden") {
      const tabs = [
        { id: "tiles", label: T("shop_tab_tiles"), active: tab === "tiles" },
        { id: "bldgs", label: T("shop_tab_bldgs"), active: tab === "bldgs" },
      ];
      if (tab === "tiles") {
        const flowerSoils = ["rose", "honey", "indigo", "ivory"];
        const specialSoils = ["pond", "star", "path"];
        function makeSoilCard(sid) {
          const s = DATA.SOILS[sid];
          const prog = DATA.getUnlockProgress(s.unlock, state);
          const inv = (state.tileInventory || {})[sid] || 0;
          const price = DATA.getSoilTilePrice(sid, (state.tileBought || {})[sid] || 0);
          return {
            id: sid,
            title: s.shortName,
            sub: s.shortHint || "",
            cornerBadge: inv > 0 ? T("shop_inv", { n: inv }) : "",
            badge: prog.unlocked ? I18N.coinCompact(price) : (I18N.coinCompact(price) + " · " + prog.label + " " + prog.cur + "/" + prog.target),
            swatchHex: hexToInt(s.swatch, 0x9ac074),
            pillSwatch: true,
            dimmed: !prog.unlocked,
            action: "buyTile",
          };
        }
        const stockItems = [];
        DATA.SHOP_SOIL_ORDER.forEach(function (sid) {
          const cnt = (state.tileInventory || {})[sid] || 0;
          if (cnt > 0) stockItems.push({ text: DATA.SOILS[sid].shortName + " ×" + cnt, swatchHex: hexToInt(DATA.SOILS[sid].swatch, 0x9ac074) });
        });
        host.showSheet({
          kind: "grid", title: T("shop_title"), sub: I18N.coinHud(state.coins || 0), tabs: tabs,
          sections: [
            { cols: 4, cards: flowerSoils.map(makeSoilCard) },
            { cols: 3, cards: specialSoils.map(makeSoilCard) },
          ],
          footer: {
            items: stockItems.length ? stockItems : [{ text: T("shop_footer_empty") }],
            cta: stockItems.length ? T("shop_footer_place") : T("shop_footer_edit"),
            ctaAction: "enterPaintFromShop",
          },
        });
      } else {
        host.showSheet({
          kind: "grid", title: T("shop_title"), sub: I18N.coinHud(state.coins || 0), tabs: tabs,
          sections: [
            {
              cols: 5,
              cards: DATA.BUILDINGS.map(function (b) {
                const prog = DATA.getUnlockProgress(b.unlock, state);
                const placedCnt = countTotalBuilding(b.id);
                const inv = (state.bldgInventory || {})[b.id] || 0;
                const ownedTotal = placedCnt + inv;
                const maxed = ownedTotal >= b.max;
                let badge = I18N.coinCompact(b.price);
                if (!prog.unlocked) badge = I18N.coinCompact(b.price) + " · " + prog.label + " " + prog.cur + "/" + prog.target;
                else if (inv > 0) badge = T("shop_bldg_place", { n: inv });
                else if (maxed) badge = T("shop_bldg_max");
                return {
                  id: b.id,
                  title: b.shortName || b.name,
                  sub: BLDG_SHORT_BUFF[b.id] || "",
                  cornerBadge: ownedTotal + "/" + b.max,
                  badge: badge,
                  sprite: b.sprite || "",
                  dimmed: !prog.unlocked || (maxed && inv === 0),
                  active: inv > 0,
                  action: "buyBldg",
                };
              }),
            },
            {
              heading: T("shop_hats"), cols: 3, style: "row",
              cards: (DATA.ORB_HATS || []).map(function (h) {
                const owned = !!state.ownedHats[h.id];
                const eq = state.equippedHat === h.id;
                return {
                  id: h.id,
                  title: h.name,
                  sub: "",
                  badge: eq ? T("shop_hat_on") : (owned ? T("shop_hat_wear") : I18N.coinCompact(h.price)),
                  swatchHex: HAT_SWATCH[h.id] != null ? HAT_SWATCH[h.id] : 0xffffff,
                  active: eq,
                  action: "hatAction",
                };
              }),
            },
          ],
        });
      }
      return;
    }

    if (w === "codex") {
      const flFound = DATA.FLOWERS.filter(function (f) { return ((state.codexFlowers || {})[f.id] || 0) > 0; }).length;
      const rcFound = DATA.BOUQUET_RECIPES.filter(function (r) { return ((state.codexRecipes || {})[r.id] || 0) > 0; }).length;
      const tabs = [
        { id: "flowers", label: T("codex_tab_flowers"), active: tab === "flowers" },
        { id: "recipes", label: T("codex_tab_recipes"), active: tab === "recipes" },
        { id: "heat", label: T("codex_tab_heat"), active: false },
      ];
      const codexSub = T("codex_sub", { f: flFound, ft: DATA.FLOWERS.length, r: rcFound, rt: DATA.BOUQUET_RECIPES.length });
      if (tab === "flowers") {
        host.showSheet({
          kind: "grid", title: T("codex_title"), sub: codexSub, tabs: tabs,
          sections: [{
            cols: 5,
            cards: DATA.FLOWERS.map(function (fl) {
              const cnt = (state.codexFlowers || {})[fl.id] || 0;
              return { id: fl.id, title: DATA.shortFlowerName(fl), sub: cnt > 0 ? T("codex_picked", { n: cnt }) : T("codex_locked"), badge: I18N.coin(fl.price), sprite: fl.sprite, dimmed: cnt === 0 };
            }),
          }],
        });
      } else {
        host.showSheet({
          kind: "grid", title: T("codex_title"), sub: codexSub, tabs: tabs,
          sections: [{
            cols: 3,
            style: "row",
            cards: DATA.BOUQUET_RECIPES.map(function (r) {
              const done = !!(state.codexRecipes || {})[r.id];
              return { id: r.id, title: r.name, sub: r.hint, badge: "×" + r.mult, active: done, action: "tryRecipe" };
            }),
          }],
        });
      }
    }
  }

  // ── UI & Pointer Event Handlers ──
  function formatHoverTip(kind, id) {
    if (kind === "orb") return aiSession.active ? T("tip_orb_ai") : T("tip_orb_idle");
    if (kind === "landmark") {
      if (id === "bouquet") return T("tip_basket", { n: state.basket.length });
      if (id === "edit") return T("tip_windmill");
      if (id === "shop") return T("tip_shop");
      if (id === "codex") return T("tip_codex");
    }
    if (kind === "key" && id) {
      const k = DATA.KEY_BY_ID[id];
      const lbl = k ? k.label : id;
      if (heatmapOn) {
        const cnt = (state.keyPresses || {})[id] || 0;
        return cnt > 0 ? T("tip_heat_hits", { k: lbl, n: cnt }) : T("tip_heat_zero", { k: lbl });
      }
      if (state.buildings[id]) return DATA.BLDG_BY_ID[state.buildings[id]].name;
      if (id === "SPACE") return countTilledKeys() > 0 ? T("tip_space_water") : T("tip_space_walk");
      const sid = state.soils[id] || "grass";
      if (sid === "grass") return T("tip_grass", { k: lbl });
      const p = state.plots[id];
      const fl = p ? DATA.FLOWER_BY_ID[p.flowerId] : null;
      if (!fl) return lbl;
      const flDisp = p.dew ? T("fx_dew", { fl: DATA.shortFlowerName(fl) }) : DATA.shortFlowerName(fl);
      return p.stage >= 3 ? T("tip_ready", { fl: flDisp }) : T("tip_growing", { fl: DATA.shortFlowerName(fl) });
    }
    return "";
  }

  host.on("pointer", function (ev) {
    if (!ev || activeSheet) return;
    if (ev.phase === "move") {
      const txt = formatHoverTip(ev.kind, ev.id);
      if (txt) host.showHoverTip(txt, ev.x, ev.y); else host.hideHoverTip();
      return;
    }
    if (ev.phase === "up") {
      const dist = Math.hypot(ev.dx || 0, ev.dy || 0);
      if (paintMode && paintMode.kind === "swap" && ev.startKind === "key" && ev.kind === "key" && ev.startId && ev.id && ev.startId !== ev.id && dist > 8) {
        selectedEditKey = ""; swapTwoKeys(ev.startId, ev.id); return;
      }
      if (dist > 8) return;
      if (ev.kind === "mini") {
        if (ev.id === "orb") { host.triggerFX("pokeOrb", {}); playSfx("ui"); }
        else if (ev.id === "bouquet") { setMiniMode(false); openSheet("bouquet", "compose"); }
      } else if (ev.kind === "orb") {
        host.triggerFX("pokeOrb", {}); playSfx("ui");
      } else if (ev.kind === "landmark") {
        if (ev.id === "bouquet") openSheet("bouquet", "compose");
        else if (ev.id === "edit") { const nt = pickNextEditTool(); enterPaintMode(nt.kind, nt.id); }
        else if (ev.id === "shop") openSheet("garden", "tiles");
        else if (ev.id === "codex") openSheet("codex", "flowers");
      } else if (ev.kind === "key" && ev.id) {
        if (heatmapOn) {
          const cnt = (state.keyPresses || {})[ev.id] || 0;
          const lbl = DATA.KEY_BY_ID[ev.id] ? DATA.KEY_BY_ID[ev.id].label : ev.id;
          playSfx("ui"); host.showToast(cnt > 0 ? T("tip_heat_hits", { k: lbl, n: cnt }) : T("tip_heat_zero", { k: lbl }));
        } else if (paintMode) {
          applyPaintAtKey(ev.id);
        } else {
          handleKeyPulse(ev.id, false, false);
        }
      }
    }
  });

  function setMiniMode(mini) {
    state.miniMode = !!mini;
    if (state.miniMode) {
      closeSheet(); exitPaintMode();
      if (heatmapOn) { heatmapOn = false; host.setMode("heatmap", false); }
      if (state.wallpaperMode) { state.wallpaperMode = false; host.setMode("wallpaper", false); }
    }
    const w = state.miniMode ? MINI_W : state.curWidth;
    const h = state.miniMode ? MINI_H : Math.round(state.curWidth / ASPECT);
    host.setMode("mini", state.miniMode, w, h);
    syncSceneAndHud(); scheduleSave();
  }

  function toggleWallpaper() {
    const next = !state.wallpaperMode;
    if (next) {
      closeSheet();
      if (state.miniMode) state.miniMode = false;
    }
    state.wallpaperMode = next;
    host.setMode("wallpaper", next);
    host.showToast(next ? T("toast_wall_on") : T("toast_wall_off"));
    syncSceneAndHud(); scheduleSave();
  }

  host.on("uiAction", function (ev) {
    if (!ev) return;
    const act = ev.action, p = ev.payload || {};
    switch (act) {
      case "hide": playSfx("ui"); host.hide(); break;
      case "openSheet": openSheet(p.which || "settings", p.tab); break;
      case "closeSheet": playSfx("ui"); closeSheet(); break;
      case "sheetTab":
        if (activeSheet) {
          if (activeSheet.which === "codex" && p.tab === "heat") {
            closeSheet();
            heatmapOn = true;
            host.setMode("heatmap", true);
            playSfx("ui");
            syncSceneAndHud();
            break;
          }
          activeSheet.tab = p.tab;
          playSfx("ui");
          renderActiveSheet();
        }
        break;
      case "openRecipes": openSheet("codex", "recipes"); break;
      case "enterPaintFromShop": {
        const nt = pickNextEditTool();
        enterPaintMode(nt.kind, nt.id);
        break;
      }
      case "setMini": playSfx("ui"); setMiniMode(!!p.value); break;
      case "toggleWallpaper": playSfx("ui"); toggleWallpaper(); break;
      case "togglePin":
        state.alwaysOnTop = !state.alwaysOnTop;
        host.setMode("alwaysOnTop", state.alwaysOnTop);
        playSfx("ui"); host.showToast(state.alwaysOnTop ? T("toast_pin_on") : T("toast_pin_off"));
        syncSceneAndHud(); scheduleSave();
        break;
      case "toggleHeat":
        if (!heatmapOn) { closeSheet(); exitPaintMode(); }
        heatmapOn = !heatmapOn;
        host.setMode("heatmap", heatmapOn);
        playSfx("ui"); syncSceneAndHud();
        break;
      case "cycleSize": {
        const presets = [{ w: 680, name: T("size_s") }, { w: 860, name: T("size_m") }, { w: 1060, name: T("size_l") }];
        const target = presets[state.curWidth < 760 ? 1 : (state.curWidth < 960 ? 2 : 0)];
        state.curWidth = target.w;
        host.setSize(target.w, Math.round(target.w / ASPECT), true);
        playSfx("ui"); host.showToast(T("toast_size", { s: target.name })); scheduleSave();
        break;
      }
      case "resized":
        if (typeof p.width === "number") { state.curWidth = Math.max(620, Math.min(1220, Math.round(p.width))); scheduleSave(); }
        break;
      case "useFertilizer": useFertilizer(); break;
      case "finishWelcome": finishWelcomeCard(false); break;
      case "skipHello": state.onboardStep = "done"; state.helloIdx = HELLO_SEQ.length; playSfx("ui"); syncSceneAndHud(); scheduleSave(); break;
      case "skipOnboard": state.onboardStep = "done"; state.guideDismissed = true; playSfx("ui"); syncSceneAndHud(); scheduleSave(); break;
      case "onboardCTA": {
        const ob = computeOnboardingState();
        if (ob.landmarkBeaconKind === "bouquet") openSheet("bouquet", (state.basket.length < 3 && state.gallery.length > 0) ? "gallery" : "compose");
        else if (ob.landmarkBeaconKind === "shop") openSheet("garden", "tiles");
        else if (ob.landmarkBeaconKind === "edit") { const nt = pickNextEditTool(); enterPaintMode(nt.kind, nt.id); }
        break;
      }
      case "selectPaintTool": selectedEditKey = ""; paintMode = { kind: p.kind || "swap", id: p.id || "" }; playSfx("ui"); syncSceneAndHud(); break;
      case "paintOpenShop": exitPaintMode(); openSheet("garden", "tiles"); break;
      case "exitPaint": playSfx("ui"); exitPaintMode(); break;
      case "setSunMood": state.sunMood = p.mood === "golden" ? "golden" : "morning"; playSfx("ui"); syncSceneAndHud(); renderActiveSheet(); scheduleSave(); break;
      case "settingToggle":
        if (p.id === "wallpaper") toggleWallpaper();
        else if (p.id === "pin") { state.alwaysOnTop = !!p.value; host.setMode("alwaysOnTop", state.alwaysOnTop); syncSceneAndHud(); }
        else if (p.id === "wheelZoom") state.wheelZoom = !!p.value;
        else if (p.id === "showClouds") { state.showClouds = !!p.value; syncSceneAndHud(); }
        else if (p.id === "detailMode") { state.detailMode = !!p.value; syncSceneAndHud(); }
        else if (p.id === "heatmap") { heatmapOn = !!p.value; if (heatmapOn) closeSheet(); host.setMode("heatmap", heatmapOn); syncSceneAndHud(); }
        else if (p.id === "muted") { state.audio.muted = !!p.value; syncAudio(); }
        playSfx("ui"); scheduleSave();
        break;
      case "settingSlider":
        if (p.key && typeof p.value === "number") {
          state.audio[p.key] = Math.max(0, Math.min(1, p.value));
          if (state.audio[p.key] > 0 && state.audio.muted) state.audio.muted = false;
          syncAudio();
          if (p.key === "sfx") playSfx("bloom");
          if (p.key === "keyTap") playSfx("key");
          scheduleSave();
        }
        break;
      case "resetFresh":
        state = defaultState(); state.wallpaperMode = false;
        host.setMode("wallpaper", false); host.setMode("heatmap", false);
        heatmapOn = false; paintMode = null; bouquetDraftUids = [];
        closeSheet(); syncAudio(); syncSceneAndHud(); scheduleSave();
        host.showToast(T("toast_reset"));
        break;
      case "bqAdd": {
        if (bouquetDraftUids.length >= 5) return;
        const used = {}; bouquetDraftUids.forEach(function (u) { used[u] = true; });
        const cand = state.basket.find(function (x) { return x.flowerId === p.flowerId && !used[x.uid] && x.dew; })
          || state.basket.find(function (x) { return x.flowerId === p.flowerId && !used[x.uid]; });
        if (!cand) { host.showToast(T("toast_no_flower")); return; }
        bouquetDraftUids.push(cand.uid); playSfx("ui"); renderActiveSheet();
        break;
      }
      case "bqRemove": bouquetDraftUids = bouquetDraftUids.filter(function (u) { return u !== p.uid; }); playSfx("ui"); renderActiveSheet(); break;
      case "bqWrap":
        previewWrapId = p.id || "kraft";
        if (state.unlockedWraps[previewWrapId]) state.selectedWrap = previewWrapId;
        playSfx("ui"); renderActiveSheet(); scheduleSave();
        break;
      case "bqClear": bouquetDraftUids = []; looseArmed = false; playSfx("ui"); renderActiveSheet(); break;
      case "bqLoose": {
        if (!state.basket.length) return;
        if (!looseArmed) { looseArmed = true; playSfx("ui"); renderActiveSheet(); return; }
        looseArmed = false;
        const sum = state.basket.reduce(function (a, it) { const fl = DATA.FLOWER_BY_ID[it.flowerId]; return a + (fl ? Math.round(fl.price * (it.dew ? 2.1 : 1.0)) : 0); }, 0);
        state.basket = []; bouquetDraftUids = []; state.coins += sum;
        playSfx("bouquet"); host.showToast(T("toast_sold_loose", { c: I18N.coin(sum) }));
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "bqSell":
      case "bqKeep": {
        const wrap = DATA.WRAP_BY_ID[previewWrapId] || DATA.WRAPS[0];
        if (!state.unlockedWraps[wrap.id]) {
          if (act === "bqKeep") return;
          if ((state.coins || 0) < wrap.price) { host.showToast(T("toast_need_coins", { c: I18N.coin(wrap.price - (state.coins || 0)) })); return; }
          state.coins -= wrap.price;
          state.unlockedWraps[wrap.id] = true;
          state.selectedWrap = wrap.id;
          playSfx("recipe");
          host.showToast(T("toast_unlocked_wrap", { w: wrap.name }));
          syncSceneAndHud(); renderActiveSheet(); scheduleSave();
          return;
        }
        const bMap = {}; state.basket.forEach(function (x) { bMap[x.uid] = x; });
        const stems = bouquetDraftUids.map(function (u) { return bMap[u]; }).filter(Boolean);
        const evRes = DATA.evaluateBouquet(stems, wrap.id);
        if (!evRes) return;
        const used = {}; bouquetDraftUids.forEach(function (u) { used[u] = true; });
        state.basket = state.basket.filter(function (x) { return !used[x.uid]; });
        bouquetDraftUids = [];
        state.totalBouquets = (state.totalBouquets || 0) + 1;
        if (evRes.isRecipe && evRes.recipeId) state.codexRecipes[evRes.recipeId] = (state.codexRecipes[evRes.recipeId] || 0) + 1;
        const price = Math.round((evRes.price || 0) * (1 + countTotalBuilding("arch") * 0.15));
        if (act === "bqSell") {
          state.coins += price;
          playSfx(evRes.isRecipe ? "recipe" : "bouquet");
          host.triggerFX("bouquet", { label: evRes.name + " +" + I18N.coinCompact(price) });
          host.showToast(T("toast_sold_bq", { name: evRes.name, c: I18N.coin(price) }));
        } else {
          state.gallery.unshift({
            id: "b" + Date.now().toString(36), name: evRes.name, wrapId: wrap.id,
            stems: stems.map(function (x) { return { flowerId: x.flowerId, dew: !!x.dew }; }),
            price: price, recipeId: evRes.recipeId || null, date: todayKey(),
          });
          if (state.gallery.length > 24) state.gallery.pop();
          playSfx("bouquet"); host.showToast(T("toast_saved_bq", { name: evRes.name }));
        }
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "galSell": {
        const idx = state.gallery.findIndex(function (g) { return g.id === p.id; });
        if (idx < 0) return;
        const g = state.gallery.splice(idx, 1)[0];
        const evG = DATA.evaluateBouquet(g.stems, g.wrapId);
        const val = Math.round((evG ? (evG.price || 0) : (g.price || 0)) * (1 + countTotalBuilding("arch") * 0.15));
        state.coins += val;
        playSfx("bouquet"); host.showToast(T("toast_sold_bq", { name: g.name, c: I18N.coin(val) }));
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "buyTile": {
        const s = DATA.SOILS[p.id];
        if (!s) return;
        const prog = DATA.getUnlockProgress(s.unlock, state);
        if (!prog.unlocked) {
          playSfx("ui");
          host.showToast(T("toast_unlock_need", { n: Math.max(1, prog.target - prog.cur), u: prog.kind === "bouquets" ? T("toast_unit_bouquets") : T("toast_unit_blooms"), name: s.shortName }));
          return;
        }
        const price = DATA.getSoilTilePrice(p.id, (state.tileBought || {})[p.id] || 0);
        if ((state.coins || 0) < price) { host.showToast(T("toast_need_coins", { c: I18N.coin(price - (state.coins || 0)) })); return; }
        state.coins -= price;
        state.tileInventory[p.id] = (state.tileInventory[p.id] || 0) + 1;
        state.tileBought[p.id] = (state.tileBought[p.id] || 0) + 1;
        playSfx("plant"); host.showToast(T("toast_bought_tile", { name: s.shortName, n: state.tileInventory[p.id] }));
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "buyBldg": {
        const b = DATA.BLDG_BY_ID[p.id];
        if (!b) return;
        const prog = DATA.getUnlockProgress(b.unlock, state);
        if (!prog.unlocked) {
          playSfx("ui");
          host.showToast(T("toast_unlock_need", { n: Math.max(1, prog.target - prog.cur), u: prog.kind === "bouquets" ? T("toast_unit_bouquets") : T("toast_unit_blooms"), name: b.name }));
          return;
        }
        const inv = (state.bldgInventory || {})[b.id] || 0;
        if (inv > 0) { enterPaintMode("building", b.id); return; }
        const ownedTotal = countTotalBuilding(b.id) + inv;
        if (ownedTotal >= b.max) {
          playSfx("ui");
          host.showToast(T("toast_bldg_max", { name: b.name, m: b.max }));
          return;
        }
        if ((state.coins || 0) < b.price) { host.showToast(T("toast_need_coins", { c: I18N.coin(b.price - (state.coins || 0)) })); return; }
        state.coins -= b.price;
        state.bldgInventory[p.id] = inv + 1;
        playSfx("plant"); host.showToast(T("toast_bought_bldg", { name: b.name }));
        syncSceneAndHud(); scheduleSave();
        enterPaintMode("building", b.id);
        break;
      }
      case "hatAction": {
        const h = (DATA.ORB_HATS || []).find(function (x) { return x.id === p.id; });
        if (!h) return;
        if (!state.ownedHats[h.id]) {
          if ((state.coins || 0) < h.price) { host.showToast(T("toast_need_gold_exact", { c: I18N.coin(h.price) })); return; }
          state.coins -= h.price; state.ownedHats[h.id] = true;
          playSfx("recipe");
        } else { playSfx("ui"); }
        state.equippedHat = h.id;
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "buyWrap": {
        const wr = DATA.WRAP_BY_ID[p.id];
        if (!wr) return;
        if (state.unlockedWraps[wr.id]) { state.selectedWrap = wr.id; playSfx("ui"); renderActiveSheet(); scheduleSave(); return; }
        if ((state.coins || 0) < wr.price) { host.showToast(T("toast_need_gold_exact", { c: I18N.coin(wr.price) })); return; }
        state.coins -= wr.price; state.unlockedWraps[wr.id] = true; state.selectedWrap = wr.id;
        playSfx("recipe"); host.showToast(T("toast_unlocked_wrap", { w: wr.name }));
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "tryRecipe": {
        const rec = DATA.BOUQUET_RECIPES.find(function (r) { return r.id === p.id; });
        if (!rec) return;
        const att = pickStemsForRecipe(rec, state.basket.slice());
        bouquetDraftUids = att.picked;
        openSheet("bouquet", "compose");
        break;
      }
    }
  });

  host.on("wheel", function (ev) {
    if (!state.wheelZoom || state.miniMode || state.wallpaperMode || activeSheet || !ev || !ev.deltaY) return;
    const nw = Math.max(620, Math.min(1220, (state.curWidth || FULL_W) + (ev.deltaY > 0 ? 48 : -48)));
    if (nw === state.curWidth) return;
    state.curWidth = nw;
    host.setSize(nw, Math.round(nw / ASPECT), true);
    scheduleSave();
  });

  host.on("key", function (payload) {
    if (!payload || payload.down === false) return;
    const vk = payload.vk != null ? payload.vk : payload.keyCode;
    const k = DATA.KEY_BY_VK[vk] || (DATA.EXTRA_VK_TO_KEY[vk] ? DATA.KEY_BY_ID[DATA.EXTRA_VK_TO_KEY[vk]] : null);
    if (k) handleKeyPulse(k.id, false, false);
  });

  host.on("activity", function (snap) {
    if (!snap) return;
    const prevActive = aiSession.active, prevCount = aiSession.count || 0;
    const nextActive = !!snap.active;
    const nextCount = nextActive ? Math.max(1, Math.floor(Number(snap.count) || 0)) : 0;
    aiSession.active = nextActive; aiSession.count = nextCount;
    if (!nextActive) aiSession.workSecs = 0;
    host.setMode("ai", aiSession.active);
    const now = Date.now();
    if (nextActive && (!prevActive || nextCount > prevCount) && (now - lastAgentGainAt >= 5000)) {
      lastAgentGainAt = now;
      grantAgentFertilizer(!prevActive ? nextCount : Math.max(1, nextCount - prevCount));
    } else {
      syncSceneAndHud();
    }
  });

  host.on("lifecycle", function (info) {
    if (!info) return;
    if (typeof info.alwaysOnTop === "boolean") state.alwaysOnTop = info.alwaysOnTop;
    if (typeof info.wallpaperMode === "boolean") state.wallpaperMode = info.wallpaperMode;
    syncSceneAndHud();
  });

  // Background Timers (Sprinkler + Agent Fertilizer Tick + Daily Rollover)
  setInterval(function () {
    Object.keys(state.buildings).forEach(function (bkid) {
      if (state.buildings[bkid] !== "sprinkler") return;
      const nbrs = (DATA.NEIGHBORS[bkid] || []).filter(function (nk) {
        const sd = DATA.SOILS[state.soils[nk]];
        return sd && sd.plantable && !state.buildings[nk];
      });
      if (!nbrs.length) return;
      let minP = Infinity;
      nbrs.forEach(function (nk) { const c = (state.keyPresses || {})[nk] || 0; if (c < minP) minP = c; });
      const coldest = nbrs.filter(function (nk) { return ((state.keyPresses || {})[nk] || 0) === minP; });
      handleKeyPulse(coldest[Math.floor(Math.random() * coldest.length)], false, true);
    });
  }, 4000);

  setInterval(function () {
    if (!aiSession.active) return;
    aiSession.workSecs += 2.4 * Math.max(1, aiSession.count || 1);
    if (aiSession.workSecs >= 30) { aiSession.workSecs -= 30; grantAgentFertilizer(1); }
    const cands = DATA.KEYBOARD_LAYOUT.filter(function (k) {
      const sd = DATA.SOILS[state.soils[k.id]];
      return sd && sd.plantable && !state.buildings[k.id];
    });
    if (cands.length) handleKeyPulse(cands[Math.floor(Math.random() * cands.length)].id, true, false);
  }, 2400);

  setInterval(function () {
    if (rolloverDailyIfNeeded() || (state.fertBoostUntil || 0) > Date.now()) syncSceneAndHud();
  }, 1000);

  // ── Declarative 3D Scene Configuration (Keeps AtAt's Engine 100% Plugin-Agnostic!) ──
  host.configureScene({
    assets: {
      baseModel: "widget/assets/models3d/garden/island_meadow_fw.glb",
      miniBaseModel: "widget/assets/models3d/garden/mini_meadow_fw.glb",
      modelsBaseDir: "widget/assets/models3d/garden",
      bedModelPrefix: "widget/assets/models3d/garden/bed_",
      heatPrismPrefix: "widget/assets/models3d/garden/heat_prism_",
      tuftModel: "widget/assets/models3d/garden/prop_meadow_tuft.glb",
      lotusModel: "widget/assets/models3d/prop_lotus.glb",
      steppingStonesModel: "widget/assets/models3d/garden/prop_stepping_stones.glb",
      orbModel: "widget/assets/orb/atat-orb.glb",
      orbAnim: "widget/assets/orb/atat-orb-anim.json",
      orbPropModel: "widget/assets/models3d/garden/prop_watering_can.glb",
      hatModels: {
        fisher: "widget/assets/orb/hat_fisher.glb",
        crown: "widget/assets/orb/hat_crown.glb",
      },
    },
    soilStyles: {
      grass:  { morning: 0x9ac074, golden: 0xa7c270, isWater: false, useMoss: true,  roughness: 0.90, opacity: 1.0 },
      grassL: { morning: 0xa5ca7e, golden: 0xb1ca7a, isWater: false, useMoss: true,  roughness: 0.90, opacity: 1.0 },
      grassD: { morning: 0x8db468, golden: 0x9bb666, isWater: false, useMoss: true,  roughness: 0.91, opacity: 1.0 },
      grassT: { morning: 0xb7ba80, golden: 0xc2b87a, isWater: false, useMoss: true,  roughness: 0.87, opacity: 1.0 },
      loam:   { morning: 0xd8b288, golden: 0xe0b282, isWater: false, useMoss: false, roughness: 0.85, opacity: 1.0 },
      rose:   { morning: 0xdfb4a4, golden: 0xe6af94, isWater: false, useMoss: false, roughness: 0.84, opacity: 1.0 },
      honey:  { morning: 0xe8daae, golden: 0xf0d49a, isWater: false, useMoss: false, roughness: 0.84, opacity: 1.0 },
      indigo: { morning: 0xb6cee0, golden: 0xbeccd8, isWater: false, useMoss: false, roughness: 0.84, opacity: 1.0 },
      ivory:  { morning: 0xc8d8b6, golden: 0xd4d8ae, isWater: false, useMoss: false, roughness: 0.85, opacity: 1.0 },
      star:   { morning: 0xa6c4e6, golden: 0xb2c8e0, isWater: false, useMoss: false, roughness: 0.82, opacity: 1.0 },
      path:   { morning: 0x94b670, golden: 0xa2ba70, isWater: false, useMoss: true,  roughness: 0.88, opacity: 1.0 },
      pond:   { morning: 0x6cb2cd, golden: 0x76b4c4, isWater: true,  useMoss: false, roughness: 0.24, opacity: 0.88, bedM: 0x487a92, bedG: 0x527d8e, emitM: 0xeef9ff, emitG: 0xfff3d8, emitStrM: 0.28, emitStrG: 0.25 },
    },
    landmarks: [
      { kind: "codex",   model: "widget/assets/models3d/garden/prop_greenhouse.glb",    pos: [-5.48, 0.26, -3.08], scale: 1.28, rotY:  0.12, rotatesSails: false, hitSize: [1.45, 1.35, 1.35] },
      { kind: "edit",    model: "widget/assets/models3d/garden/prop_windmill.glb",      pos: [ 1.55, 0.26, -3.10], scale: 1.38, rotY: -0.06, rotatesSails: true,  hitSize: [1.40, 1.65, 1.40] },
      { kind: "shop",    model: "widget/assets/models3d/garden/prop_flower_stall.glb",  pos: [ 5.16, 0.26, -3.06], scale: 1.24, rotY: -0.10, rotatesSails: false, hitSize: [1.50, 1.45, 1.35] },
      { kind: "bouquet", model: "widget/assets/models3d/garden/prop_flower_basket.glb", pos: [ 1.44, 0.312, 2.04], scale: 1.38, rotY:  0.22, rotatesSails: false, hitSize: [1.15, 0.95, 1.15] },
    ],
    borderProps: [
      { model: "widget/assets/models3d/garden/flower_tulip.glb",     pos: [-6.65, 0.25,  2.76], scale: 0.92, rotY: 0.00, reqHarvests: 3 },
      { model: "widget/assets/models3d/garden/flower_peony.glb",     pos: [-5.65, 0.25,  2.86], scale: 0.88, rotY: 0.95, reqHarvests: 6 },
      { model: "widget/assets/models3d/garden/flower_hydrangea.glb", pos: [ 5.85, 0.25,  2.82], scale: 0.94, rotY: 1.90, reqHarvests: 9 },
      { model: "widget/assets/models3d/garden/flower_sunflower.glb", pos: [ 6.68, 0.25,  2.72], scale: 0.90, rotY: 2.85, reqHarvests: 12 },
      { model: "widget/assets/models3d/garden/flower_lavender.glb",  pos: [-0.45, 0.25, -2.96], scale: 0.92, rotY: 3.80, reqHarvests: 15 },
      { model: "widget/assets/models3d/garden/flower_chamomile.glb", pos: [ 0.42, 0.25, -2.92], scale: 0.88, rotY: 4.75, reqHarvests: 18 },
      { model: "widget/assets/models3d/garden/flower_marigold.glb",  pos: [-7.95, 0.25, -1.65], scale: 0.86, rotY: 5.70, reqHarvests: 21 },
      { model: "widget/assets/models3d/garden/flower_hydrangea.glb", pos: [ 7.92, 0.25,  1.62], scale: 0.90, rotY: 6.65, reqHarvests: 24 },
      { model: "widget/assets/models3d/garden/flower_lily.glb",      pos: [-7.88, 0.25,  1.65], scale: 0.88, rotY: 7.60, reqHarvests: 27 },
      { model: "widget/assets/models3d/garden/flower_tulip.glb",     pos: [ 7.90, 0.25, -1.55], scale: 0.88, rotY: 8.55, reqHarvests: 30 },
    ],
    miniProps: [
      { model: "widget/assets/models3d/garden/flower_sunflower.glb",   pos: [ 0.88, 0.37, -0.26], scale: 1.06, rotY: -0.18, sways: true },
      { model: "widget/assets/models3d/garden/flower_lavender.glb",    pos: [ 1.46, 0.34, -0.20], scale: 1.02, rotY:  0.30, sways: true },
      { model: "widget/assets/models3d/garden/flower_tulip.glb",       pos: [ 0.22, 0.30,  0.04], scale: 1.08, rotY:  0.22, sways: true },
      { model: "widget/assets/models3d/garden/flower_hydrangea.glb",   pos: [ 0.96, 0.33,  0.26], scale: 1.12, rotY: -0.35, sways: true },
      { model: "widget/assets/models3d/garden/flower_chamomile.glb",   pos: [ 1.62, 0.28,  0.22], scale: 0.94, rotY:  0.55, sways: true },
      { model: "widget/assets/models3d/garden/prop_flower_basket.glb", pos: [-0.26, 0.27,  0.46], scale: 0.92, rotY:  0.20, sways: false },
    ],
  });

  // ── Boot Sequence ──
  host.configureLayout(DATA.KEYBOARD_LAYOUT, DATA.NEIGHBORS);
  syncSceneAndHud();
  host.getStorage(STORAGE_KEY).then(function (raw) {
    if (raw) {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      state = mergeSavedState(parsed);
      if (typeof host.alwaysOnTop === "boolean") state.alwaysOnTop = host.alwaysOnTop;
      if (typeof host.wallpaperMode === "boolean") state.wallpaperMode = host.wallpaperMode;
    }
    if (state.wallpaperMode) host.setMode("wallpaper", true);
    else if (state.miniMode) setMiniMode(true);
    syncAudio();
    syncSceneAndHud();
  }).catch(function () {
    syncAudio();
    syncSceneAndHud();
  });
})();
