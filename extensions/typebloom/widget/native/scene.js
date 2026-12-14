/* Typebloom — Zero-WebKit Native Metal 3D & AppKit Liquid Glass Scene Controller
 * Runs directly inside AtAt's lightweight sandboxed JavaScriptCore engine:
 * - Zero DOM, zero WebView, zero Three.js (~40-60 MB total RAM, 0% GPU when occluded)
 * - Reuses 100% of Typebloom's 3D GLB assets, bouquet sprites, audio & `typebloom_v1_state` saves
 */
(function () {
  const host = window.atatScene;
  if (!host) return;
  host.loadScript("widget/data.js");
  const DATA = window.ORB_COVE_DATA;
  if (!DATA) return;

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
          name: typeof g.name === "string" && g.name ? g.name : "田园花束",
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
  let miniBloomTimer = null;
  let welcomeAutoTimer = null;
  let lastAgentGainAt = 0;
  let bloomIdx = 0, keyIdx = 0;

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
      topCapsule = { kind: "heatmap", stats: (topVal > 0 && topDef) ? ("最常敲 " + topDef.label) : "敲键热力图" };
    } else if (paintMode && !state.miniMode) {
      const chips = [
        { kind: "swap", id: "", title: "换位", active: paintMode.kind === "swap" },
        { kind: "pickup", id: "", title: "收起", active: paintMode.kind === "pickup" },
      ];
      DATA.SHOP_SOIL_ORDER.forEach(function (sid) {
        const cnt = (state.tileInventory || {})[sid] || 0;
        if (cnt > 0) chips.push({ kind: "soil", id: sid, title: DATA.SOILS[sid].shortName + " " + cnt, active: paintMode.kind === "soil" && paintMode.id === sid });
      });
      DATA.BUILDINGS.forEach(function (b) {
        const cnt = (state.bldgInventory || {})[b.id] || 0;
        if (cnt > 0) chips.push({ kind: "building", id: b.id, title: b.name.replace(/^(庭院|铜制|杉木|迷你|爬藤)/, "") + " " + cnt, active: paintMode.kind === "building" && paintMode.id === b.id });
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
        hint: "敲 " + guideKeyId + " 键（" + idx + "/5）",
      };
    } else if (!state.miniMode && state.onboardStep === "done" && !state.guideDismissed) {
      if ((state.totalBouquets || 0) === 0 && state.basket.length < 3) {
        topCapsule = { kind: "onboard", badge: "1/4", text: "继续敲字采满 3 枝花（" + state.basket.length + "/3）", cta: "" };
      } else if ((state.totalBouquets || 0) === 0 && state.basket.length >= 3) {
        landmarkBeaconKind = "bouquet";
        topCapsule = { kind: "onboard", badge: "2/4", text: "采够 " + state.basket.length + " 枝啦！去花艺台扎第一束花", cta: "去扎花束" };
      } else if (boughtTiles === 0 && (state.coins || 0) >= 50) {
        landmarkBeaconKind = "shop";
        topCapsule = { kind: "onboard", badge: "3/4", text: "赚够 " + state.coins + " 金！去花摊买第一块彩花土", cta: "逛花摊" };
      } else if (boughtTiles === 0 && (state.coins || 0) < 50) {
        if (state.basket.length >= 3) {
          landmarkBeaconKind = "bouquet";
          topCapsule = { kind: "onboard", badge: "3/4", text: "再售一束花攒够 50 金（当前 " + state.coins + " 金）", cta: "去扎花束" };
        } else if (state.gallery.length > 0) {
          landmarkBeaconKind = "bouquet";
          topCapsule = { kind: "onboard", badge: "3/4", text: "去展柜售出收藏的花束，攒够 50 金买彩花土", cta: "去展柜" };
        } else {
          topCapsule = { kind: "onboard", badge: "3/4", text: "继续敲字采花售卖，攒够 50 金买彩花土（" + state.coins + "/50 金）", cta: "" };
        }
      } else if (boughtTiles > 0 && invTiles > 0) {
        landmarkBeaconKind = "edit";
        topCapsule = { kind: "onboard", badge: "4/4", text: "把刚买的地块铺到喜欢的键位", cta: "去铺花土" };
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
    if (remSec > 0) fertText = "✦ 丰饶 " + remSec + "s" + (fert > 0 ? (" · " + fert + "肥") : "");
    else if (fert > 0) fertText = "✦ " + fert + " 肥";

    host.setHud({
      coins: state.coins || 0,
      dailyKeys: state.dailyKeyPresses || 0,
      aiActive: !!aiSession.active,
      fertText: fertText,
      miniBloom: miniBloomText,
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
    host.triggerFX("till", { keyId: kid, label: state.onboardStep === "hello" ? "" : "开垦花土" });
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
        ? (plot.dew ? ("晨露·" + shortFl) : ("+" + added + " " + shortFl))
        : ("花篮满 +" + overflowCoins + "金");
      const hex = fl.hex ? parseInt(fl.hex.replace("#", ""), 16) : 0xf2a69c;
      host.triggerFX("harvest", { keyId: kid, hex: hex, dew: !!plot.dew, label: label });
      if (!isSprinkler) playSfx(isAi ? "ai" : "bloom");
      if (state.miniMode) {
        miniBloomText = plot.dew ? ("晨露·" + shortFl) : ("+" + qty + " " + shortFl);
        if (miniBloomTimer) clearTimeout(miniBloomTimer);
        miniBloomTimer = setTimeout(function () { miniBloomText = ""; syncSceneAndHud(); }, 2800);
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
    host.triggerFX("fertGain", { label: "+" + n + " 灵感花肥" });
    if (isFirst && !state.miniMode && !activeSheet) {
      host.showToast("AtAt Agent 协作送来灵感花肥！点左下角「✦ 肥」可催熟全田");
    }
    syncSceneAndHud(); scheduleSave();
  }

  function useFertilizer() {
    if ((state.fertilizer || 0) <= 0) {
      if ((state.fertBoostUntil || 0) > Date.now()) {
        host.showToast("丰饶花期生效中 · 剩余 " + Math.max(1, Math.ceil((state.fertBoostUntil - Date.now()) / 1000)) + " 秒");
      }
      return;
    }
    const tilled = DATA.KEYBOARD_LAYOUT.filter(function (k) {
      const sd = DATA.SOILS[state.soils[k.id]];
      return sd && sd.plantable && !state.buildings[k.id];
    });
    if (!tilled.length) { host.showToast("先敲键盘开垦几格花土再撒肥吧"); return; }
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
    host.triggerFX("fertShower", { label: "丰饶花期 · 生长×2" });
    host.showToast(bloomed > 0 ? ("已撒肥！催开 " + bloomed + " 朵花，60 秒生长加倍") : "已撒肥！60 秒已垦花田生长加倍");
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
    if (a === "SPACE" || b === "SPACE") { host.showToast("空格键留给 ORB 散步，不能互换"); return; }
    const ts = state.soils[a] || "grass"; state.soils[a] = state.soils[b] || "grass"; state.soils[b] = ts;
    const tp = state.plots[a]; if (state.plots[b]) state.plots[a] = state.plots[b]; else delete state.plots[a]; if (tp) state.plots[b] = tp; else delete state.plots[b];
    const tb = state.buildings[a]; if (state.buildings[b]) state.buildings[a] = state.buildings[b]; else delete state.buildings[a]; if (tb) state.buildings[b] = tb; else delete state.buildings[b];
    playSfx("plant");
    syncSceneAndHud(); scheduleSave();
  }

  function applyPaintAtKey(kid) {
    if (!paintMode || !DATA.KEY_BY_ID[kid]) return;
    if (paintMode.kind === "swap") {
      if (kid === "SPACE") { host.showToast("空格键留给 ORB 散步，不能互换"); return; }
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
      if (kid === "SPACE" && sid !== "pond" && sid !== "path") { host.showToast("空格键只能铺小径或池塘"); return; }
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
      if (kid === "SPACE") { host.showToast("空格键不能放建筑"); return; }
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
        kind: "settings", title: "设置", sub: "", tabs: [],
        sunMood: state.sunMood,
        muted: !!state.audio.muted,
        toggles: [
          { id: "wallpaper", name: "动态桌面壁纸", on: !!state.wallpaperMode },
          { id: "pin", name: "窗口置顶", on: !!state.alwaysOnTop },
          { id: "wheelZoom", name: "滚轮缩放", on: !!state.wheelZoom },
          { id: "showClouds", name: "天空飘云", on: !!state.showClouds },
          { id: "detailMode", name: "键位字母", on: !!state.detailMode },
          { id: "heatmap", name: "敲键热力图", on: !!heatmapOn },
        ],
        sliders: [
          { key: "music", label: "音乐", value: state.audio.music || 0 },
          { key: "ambience", label: "环境", value: state.audio.ambience || 0 },
          { key: "sfx", label: "花开", value: state.audio.sfx || 0 },
          { key: "keyTap", label: "按键", value: state.audio.keyTap || 0 },
        ],
      });
      return;
    }

    if (w === "bouquet") {
      const tabs = [
        { id: "compose", label: "扎花束", active: tab === "compose" },
        { id: "gallery", label: "展柜 (" + state.gallery.length + ")", active: tab === "gallery" },
      ];
      if (tab === "gallery") {
        const archMult = 1 + countTotalBuilding("arch") * 0.15;
        host.showSheet({
          kind: "grid", title: "花束展柜", sub: state.coins + " 金", tabs: tabs,
          sections: [{
            cols: 3,
            empty: "还没有收藏的花束，先去扎一束吧",
            cards: state.gallery.map(function (g) {
              const ev = DATA.evaluateBouquet(g.stems, g.wrapId);
              const val = Math.round((ev ? ev.total : g.price) * archMult);
              const firstFl = g.stems[0] ? DATA.FLOWER_BY_ID[g.stems[0].flowerId] : null;
              return { id: g.id, title: g.name, sub: g.stems.length + " 枝 · 点击售出", badge: "+" + val + "金", sprite: firstFl ? firstFl.sprite : "", action: "galSell" };
            }),
          }],
        });
        return;
      }

      // Bouquet Compose Workbench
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

      const FAN = [
        { x: 0, y: -16, sc: 0.78 },
        { x: -18, y: -9, sc: 0.72 },
        { x: 18, y: -9, sc: 0.72 },
        { x: -30, y: -1, sc: 0.66 },
        { x: 30, y: -1, sc: 0.66 },
      ];
      const placed = draftStems.map(function (stItem, idx) {
        const fl = DATA.FLOWER_BY_ID[stItem.flowerId];
        const f = FAN[idx] || FAN[0];
        return { uid: stItem.uid, sprite: fl ? fl.sprite : "", x: f.x, y: f.y, sc: f.sc };
      });
      const looseSum = state.basket.reduce(function (acc, it) {
        const fl = DATA.FLOWER_BY_ID[it.flowerId];
        return acc + (fl ? Math.round(fl.price * (it.dew ? 2.1 : 1.0)) : 0);
      }, 0);

      host.showSheet({
        kind: "bouquet", title: "花艺台", sub: "花篮 " + state.basket.length + " 枝", tabs: tabs,
        wrapBack: wrap.back || "",
        wrapFront: wrap.front || "",
        placed: placed,
        bouquetTitle: evalRes ? (evalRes.name + (evalRes.isRecipe ? (" ×" + evalRes.mult) : "")) : (draftStems.length === 0 ? "点花插束（3–5 枝）" : ("再选 " + (3 - draftStems.length) + " 枝成束")),
        wraps: DATA.WRAPS.map(function (wr) { return { id: wr.id, label: wr.shortName || wr.name, active: previewWrapId === wr.id, owned: !!state.unlockedWraps[wr.id] }; }),
        canSell: !!evalRes && wrapOwned,
        sellText: evalRes ? (wrapOwned ? ("扎束售出 +" + finalPrice + "金") : "需先购此包装") : "扎束售出",
        looseText: looseArmed ? ("确认散售 +" + looseSum + "金") : "散售全部",
        flowers: DATA.FLOWERS.map(function (fl) {
          return { id: fl.id, name: DATA.shortFlowerName(fl), count: (availByFl[fl.id] || []).length, sprite: fl.sprite };
        }),
      });
      return;
    }

    if (w === "garden") {
      const tabs = [
        { id: "tiles", label: "花土", active: tab === "tiles" },
        { id: "bldgs", label: "建筑与帽子", active: tab === "bldgs" },
        { id: "wraps", label: "包装", active: tab === "wraps" },
      ];
      if (tab === "tiles") {
        host.showSheet({
          kind: "grid", title: "花摊商店", sub: state.coins + " 金", tabs: tabs,
          sections: [{
            cols: 4,
            cards: DATA.SHOP_SOIL_ORDER.map(function (sid) {
              const s = DATA.SOILS[sid];
              const unlocked = (state.totalHarvests || 0) >= (s.unlockHarvests || 0);
              const inv = (state.tileInventory || {})[sid] || 0;
              const price = DATA.getSoilTilePrice(sid, (state.tileBought || {})[sid] || 0);
              return {
                id: sid, title: s.shortName,
                sub: unlocked ? (inv > 0 ? ("库存 " + inv + " 块") : (s.desc || "")) : ("采满 " + s.unlockHarvests + " 枝解锁"),
                badge: unlocked ? (price + " 金") : "未解锁",
                swatchHex: s.swatch ? parseInt(s.swatch.replace("#", ""), 16) : 0x9ac074,
                dimmed: !unlocked,
                action: "buyTile",
              };
            }),
          }],
        });
      } else if (tab === "bldgs") {
        host.showSheet({
          kind: "grid", title: "花摊商店", sub: state.coins + " 金", tabs: tabs,
          sections: [
            {
              heading: "庭院建筑", cols: 3,
              cards: DATA.BUILDINGS.map(function (b) {
                const inv = (state.bldgInventory || {})[b.id] || 0;
                return { id: b.id, title: b.name, sub: inv > 0 ? ("库存 " + inv) : b.desc, badge: b.price + " 金", action: "buyBldg" };
              }),
            },
            {
              heading: "ORB 帽子", cols: 3,
              cards: (DATA.ORB_HATS || []).map(function (h) {
                const owned = !!state.ownedHats[h.id];
                const eq = state.equippedHat === h.id;
                return { id: h.id, title: h.name, sub: eq ? "佩戴中" : (owned ? "点此佩戴" : h.desc), badge: owned ? (eq ? "已佩戴" : "已拥有") : (h.price + " 金"), active: eq, action: "hatAction" };
              }),
            },
          ],
        });
      } else {
        host.showSheet({
          kind: "grid", title: "花摊商店", sub: state.coins + " 金", tabs: tabs,
          sections: [{
            cols: 4,
            cards: DATA.WRAPS.map(function (wr) {
              const owned = !!state.unlockedWraps[wr.id];
              return { id: wr.id, title: wr.name, sub: "售价 +" + Math.round((wr.bonus - 1) * 100) + "%", badge: owned ? "已拥有" : (wr.price + " 金"), sprite: wr.front || wr.back || "", active: owned, action: "buyWrap" };
            }),
          }],
        });
      }
      return;
    }

    if (w === "codex") {
      const tabs = [
        { id: "flowers", label: "鲜花图鉴", active: tab === "flowers" },
        { id: "recipes", label: "花束配方", active: tab === "recipes" },
      ];
      if (tab === "flowers") {
        host.showSheet({
          kind: "grid", title: "玻璃温室", sub: "已收 " + Object.keys(state.codexFlowers || {}).length + "/" + DATA.FLOWERS.length + " 种", tabs: tabs,
          sections: [{
            cols: 5,
            cards: DATA.FLOWERS.map(function (fl) {
              const cnt = (state.codexFlowers || {})[fl.id] || 0;
              return { id: fl.id, title: DATA.shortFlowerName(fl), sub: cnt > 0 ? ("已采 " + cnt + " 枝") : "未发现", badge: fl.price + " 金", sprite: fl.sprite, dimmed: cnt === 0 };
            }),
          }],
        });
      } else {
        host.showSheet({
          kind: "grid", title: "玻璃温室", sub: "已解锁 " + Object.keys(state.codexRecipes || {}).length + "/" + DATA.BOUQUET_RECIPES.length + " 配方", tabs: tabs,
          sections: [{
            cols: 3,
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
    if (kind === "orb") return aiSession.active ? "ORB · 正在帮花田浇水攒肥" : "ORB · 点击互动";
    if (kind === "landmark") {
      if (id === "bouquet") return "花篮 · " + state.basket.length + " 枝（点开扎花束）";
      if (id === "edit") return "风车 · 编排与换位";
      if (id === "shop") return "花摊商店 · 买花土与建筑";
      if (id === "codex") return "玻璃温室 · 图鉴与配方";
    }
    if (kind === "key" && id) {
      const k = DATA.KEY_BY_ID[id];
      const lbl = k ? k.label : id;
      if (heatmapOn) {
        const cnt = (state.keyPresses || {})[id] || 0;
        return lbl + (cnt > 0 ? (" · 累计敲击 " + cnt + " 次") : " · 尚未敲击");
      }
      if (state.buildings[id]) return DATA.BLDG_BY_ID[state.buildings[id]].name;
      if (id === "SPACE") return countTilledKeys() > 0 ? "空格键 · 洒水催花" : "空格键 · ORB 散步小径";
      const sid = state.soils[id] || "grass";
      if (sid === "grass") return lbl + " · 青草地（敲 2 下翻土开垦）";
      const p = state.plots[id];
      const fl = p ? DATA.FLOWER_BY_ID[p.flowerId] : null;
      if (!fl) return lbl;
      return p.stage >= 3 ? ((p.dew ? "晨露·" : "") + DATA.shortFlowerName(fl) + " · 敲一下入篮") : (DATA.shortFlowerName(fl) + " · 生长中");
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
          playSfx("ui"); host.showToast((DATA.KEY_BY_ID[ev.id] ? DATA.KEY_BY_ID[ev.id].label : ev.id) + (cnt > 0 ? (" · 累计敲击 " + cnt + " 次") : " · 尚未敲击"));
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
    host.showToast(next ? "已设为全屏动态桌面壁纸" : "已退出桌面壁纸模式");
    syncSceneAndHud(); scheduleSave();
  }

  host.on("uiAction", function (ev) {
    if (!ev) return;
    const act = ev.action, p = ev.payload || {};
    switch (act) {
      case "hide": playSfx("ui"); host.hide(); break;
      case "openSheet": openSheet(p.which || "settings", p.tab); break;
      case "closeSheet": playSfx("ui"); closeSheet(); break;
      case "sheetTab": if (activeSheet) { activeSheet.tab = p.tab; playSfx("ui"); renderActiveSheet(); } break;
      case "setMini": playSfx("ui"); setMiniMode(!!p.value); break;
      case "toggleWallpaper": playSfx("ui"); toggleWallpaper(); break;
      case "togglePin":
        state.alwaysOnTop = !state.alwaysOnTop;
        host.setMode("alwaysOnTop", state.alwaysOnTop);
        playSfx("ui"); host.showToast(state.alwaysOnTop ? "窗口已置顶" : "已取消置顶");
        syncSceneAndHud(); scheduleSave();
        break;
      case "toggleHeat":
        if (!heatmapOn) { closeSheet(); exitPaintMode(); }
        heatmapOn = !heatmapOn;
        host.setMode("heatmap", heatmapOn);
        playSfx("ui"); syncSceneAndHud();
        break;
      case "cycleSize": {
        const presets = [{ w: 680, name: "小" }, { w: 860, name: "中" }, { w: 1060, name: "大" }];
        const target = presets[state.curWidth < 760 ? 1 : (state.curWidth < 960 ? 2 : 0)];
        state.curWidth = target.w;
        host.setSize(target.w, Math.round(target.w / ASPECT), true);
        playSfx("ui"); host.showToast("窗口尺寸 · " + target.name); scheduleSave();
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
        host.showToast("已重新开荒");
        break;
      case "bqAdd": {
        if (bouquetDraftUids.length >= 5) return;
        const used = {}; bouquetDraftUids.forEach(function (u) { used[u] = true; });
        const cand = state.basket.find(function (x) { return x.flowerId === p.flowerId && !used[x.uid] && x.dew; })
          || state.basket.find(function (x) { return x.flowerId === p.flowerId && !used[x.uid]; });
        if (!cand) { host.showToast("花篮暂无此花，继续敲字采花吧"); return; }
        bouquetDraftUids.push(cand.uid); playSfx("ui"); renderActiveSheet();
        break;
      }
      case "bqRemove": bouquetDraftUids = bouquetDraftUids.filter(function (u) { return u !== p.uid; }); playSfx("ui"); renderActiveSheet(); break;
      case "bqWrap":
        previewWrapId = p.id || "kraft";
        if (state.unlockedWraps[previewWrapId]) state.selectedWrap = previewWrapId;
        playSfx("ui"); renderActiveSheet(); scheduleSave();
        break;
      case "bqClear": bouquetDraftUids = []; playSfx("ui"); renderActiveSheet(); break;
      case "bqLoose": {
        if (!state.basket.length) return;
        if (!looseArmed) { looseArmed = true; playSfx("ui"); renderActiveSheet(); return; }
        looseArmed = false;
        const sum = state.basket.reduce(function (a, it) { const fl = DATA.FLOWER_BY_ID[it.flowerId]; return a + (fl ? Math.round(fl.price * (it.dew ? 2.1 : 1.0)) : 0); }, 0);
        state.basket = []; bouquetDraftUids = []; state.coins += sum;
        playSfx("bouquet"); host.showToast("散售全部鲜花 +" + sum + " 金");
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "bqSell":
      case "bqKeep": {
        const bMap = {}; state.basket.forEach(function (x) { bMap[x.uid] = x; });
        const stems = bouquetDraftUids.map(function (u) { return bMap[u]; }).filter(Boolean);
        const wrap = DATA.WRAP_BY_ID[previewWrapId] || DATA.WRAPS[0];
        const evRes = DATA.evaluateBouquet(stems, wrap.id);
        if (!evRes || !state.unlockedWraps[wrap.id]) return;
        const used = {}; bouquetDraftUids.forEach(function (u) { used[u] = true; });
        state.basket = state.basket.filter(function (x) { return !used[x.uid]; });
        bouquetDraftUids = [];
        state.totalBouquets = (state.totalBouquets || 0) + 1;
        if (evRes.isRecipe && evRes.recipeId) state.codexRecipes[evRes.recipeId] = (state.codexRecipes[evRes.recipeId] || 0) + 1;
        const price = Math.round((evRes.price || 0) * (1 + countTotalBuilding("arch") * 0.15));
        if (act === "bqSell") {
          state.coins += price;
          playSfx(evRes.isRecipe ? "recipe" : "bouquet");
          host.triggerFX("bouquet", { label: evRes.name + " +" + price + "金" });
          host.showToast("售出「" + evRes.name + "」+" + price + " 金");
        } else {
          state.gallery.unshift({
            id: "b" + Date.now().toString(36), name: evRes.name, wrapId: wrap.id,
            stems: stems.map(function (x) { return { flowerId: x.flowerId, dew: !!x.dew }; }),
            price: price, recipeId: evRes.recipeId || null, date: todayKey(),
          });
          if (state.gallery.length > 24) state.gallery.pop();
          playSfx("bouquet"); host.showToast("已收藏「" + evRes.name + "」进展柜");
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
        playSfx("bouquet"); host.showToast("售出「" + g.name + "」+" + val + " 金");
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "buyTile": {
        const s = DATA.SOILS[p.id];
        if (!s) return;
        if ((state.totalHarvests || 0) < (s.unlockHarvests || 0)) {
          host.showToast("还差 " + ((s.unlockHarvests || 0) - (state.totalHarvests || 0)) + " 枝花解锁「" + s.shortName + "」");
          return;
        }
        const price = DATA.getSoilTilePrice(p.id, (state.tileBought || {})[p.id] || 0);
        if ((state.coins || 0) < price) { host.showToast("金币不足（需要 " + price + " 金）"); return; }
        state.coins -= price;
        state.tileInventory[p.id] = (state.tileInventory[p.id] || 0) + 1;
        state.tileBought[p.id] = (state.tileBought[p.id] || 0) + 1;
        playSfx("bouquet"); host.showToast("已购入「" + s.shortName + "」×1");
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "buyBldg": {
        const b = DATA.BLDG_BY_ID[p.id];
        if (!b) return;
        if ((state.coins || 0) < b.price) { host.showToast("金币不足（需要 " + b.price + " 金）"); return; }
        state.coins -= b.price;
        state.bldgInventory[p.id] = (state.bldgInventory[p.id] || 0) + 1;
        playSfx("bouquet"); host.showToast("已购入「" + b.name + "」×1");
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "hatAction": {
        const h = (DATA.ORB_HATS || []).find(function (x) { return x.id === p.id; });
        if (!h) return;
        if (!state.ownedHats[h.id]) {
          if ((state.coins || 0) < h.price) { host.showToast("金币不足（需要 " + h.price + " 金）"); return; }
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
        if ((state.coins || 0) < wr.price) { host.showToast("金币不足（需要 " + wr.price + " 金）"); return; }
        state.coins -= wr.price; state.unlockedWraps[wr.id] = true; state.selectedWrap = wr.id;
        playSfx("recipe"); host.showToast("已解锁包装「" + wr.name + "」");
        syncSceneAndHud(); renderActiveSheet(); scheduleSave();
        break;
      }
      case "tryRecipe": {
        const rec = DATA.BOUQUET_RECIPES.find(function (r) { return r.id === p.id; });
        if (!rec) return;
        const pool = state.basket.slice(), picked = [];
        (rec.needs || []).forEach(function (fid) {
          const i = pool.findIndex(function (x) { return x.flowerId === fid; });
          if (i >= 0) picked.push(pool.splice(i, 1)[0].uid);
        });
        bouquetDraftUids = picked;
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
