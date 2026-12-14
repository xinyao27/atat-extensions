/* Typebloom — Desktop Widget State, Gameplay Loop & AtAt Host Bridge */
(function () {
  const DATA = window.ORB_COVE_DATA;
  const host = window.atatWidget || null;
  const FULL_W = 860, FULL_H = 378, MINI_W = 288, MINI_H = 96;
  const ASPECT = FULL_W / FULL_H;
  const STORAGE_KEY = "typebloom_v1_state";
  const HELLO_SEQ = ["H", "E", "L", "L", "O"];
  const TILL_HITS_REQUIRED = 2;
  const LOCK_SVG = '<svg class="paint-lock-ico" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="2.5" y="5.5" width="7" height="5" rx="1.2"/><path d="M4 5.5V4a2 2 0 1 1 4 0v1.5"/></svg>';

  const $ = function (id) { return document.getElementById(id); };
  const rootEl = $("root");
  const canvas = $("world-canvas");
  const fxLayer = $("fx-layer");
  const miniDock = $("mini-dock");
  const miniCounterEl = $("mini-counter");
  const miniCounterValEl = $("mini-counter-val");
  const miniAiDotEl = $("mini-ai-dot");
  const miniBloomEl = $("mini-bloom");
  const coinDock = $("coin-dock");
  const hudCoinsEl = $("hud-coins");
  const btnFertilizer = $("btn-fertilizer");
  const hudAiEl = $("hud-ai");
  const btnMini = $("btn-mini");
  const btnPin = $("btn-pin");
  const btnResize = $("btn-resize");
  const btnSettings = $("btn-settings");
  const btnClose = $("btn-close");
  const paintBanner = $("paint-banner");
  const paintSwatches = $("paint-swatches");
  const paintText = $("paint-text");
  const btnPaintShop = $("btn-paint-shop");
  const btnPaintDone = $("btn-paint-done");
  const heatBanner = $("heat-banner");
  const heatStatsEl = $("heat-stats");
  const btnHeatDone = $("btn-heat-done");
  const helloDock = $("hello-dock");
  const helloLetters = $("hello-letters");
  const helloHint = $("hello-hint");
  const btnHelloSkip = $("btn-hello-skip");
  const welcomeCard = $("welcome-card");
  const btnWelcomeStart = $("btn-welcome-start");
  const onboardPill = $("onboard-pill");
  const onboardStepBadge = $("onboard-step-badge");
  const onboardText = $("onboard-text");
  const btnOnboardAction = $("btn-onboard-action");
  const btnOnboardSkip = $("btn-onboard-skip");
  const miniControls = $("mini-controls");
  const btnMiniExpand = $("btn-mini-expand");
  const btnMiniPin = $("btn-mini-pin");
  const btnMiniClose = $("btn-mini-close");
  const hoverTip = $("hover-tip");
  const toastEl = $("toast");
  const sheetBackdrop = $("sheet-backdrop");
  const sheetEl = $("sheet");
  const sheetTitle = $("sheet-title");
  const sheetSub = $("sheet-sub");
  const sheetTabs = $("sheet-tabs");
  const sheetBody = $("sheet-body");
  const btnSheetClose = $("btn-sheet-close");

  // ── 1) Persistent Garden State (Keyboard Farm Blank-Grass Start!) ──
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function defaultState() {
    return {
      coins: 0,
      totalKeyPresses: 0,
      dailyKeyPresses: 0,
      todayDate: todayKey(),
      totalHarvests: 0,
      totalBouquets: 0,
      soils: Object.assign({}, DATA.STARTER_SOILS),
      tillHits: {},
      plots: {},
      buildings: {},
      tileInventory: {},
      tileBought: {},
      bldgInventory: {},
      unlockedWraps: { kraft: true, linen: false, silk: false, vase: false },
      ownedHats: { none: true },
      equippedHat: "none",
      basket: [],
      selectedWrap: "kraft",
      gallery: [],
      codexFlowers: {},
      codexRecipes: {},
      keyPresses: {},
      maxKeyHeat: 1,
      fertilizer: 0,
      agentRunsToday: 0,
      totalAgentRuns: 0,
      fertBoostUntil: 0,
      sunMood: "morning",
      alwaysOnTop: false,
      wheelZoom: true,
      showClouds: true,
      detailMode: false,
      miniMode: false,
      onboardStep: "hello",
      helloIdx: 0,
      guideDismissed: false,
      audio: { muted: false, music: 0.0, ambience: 0.22, sfx: 0.45, keyTap: 0.0 },
      curWidth: FULL_W,
    };
  }

  function isPlainObj(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }
  function safeNum(v, fallback, minVal) {
    const n = (typeof v === "number" && isFinite(v)) ? v : fallback;
    return minVal != null ? Math.max(minVal, n) : n;
  }

  function mergeSavedState(saved) {
    const base = defaultState();
    if (!isPlainObj(saved)) return base;
    const st = Object.assign({}, base);

    st.coins = safeNum(saved.coins, base.coins, 0);
    st.totalKeyPresses = safeNum(saved.totalKeyPresses, base.totalKeyPresses, 0);
    st.dailyKeyPresses = safeNum(saved.dailyKeyPresses, base.dailyKeyPresses, 0);
    st.todayDate = typeof saved.todayDate === "string" ? saved.todayDate : base.todayDate;
    st.totalHarvests = safeNum(saved.totalHarvests, base.totalHarvests, 0);
    st.totalBouquets = safeNum(saved.totalBouquets, base.totalBouquets, 0);
    st.maxKeyHeat = safeNum(saved.maxKeyHeat, base.maxKeyHeat, 1);
    st.fertilizer = safeNum(saved.fertilizer, base.fertilizer, 0);
    st.agentRunsToday = safeNum(saved.agentRunsToday, base.agentRunsToday, 0);
    st.totalAgentRuns = safeNum(saved.totalAgentRuns, base.totalAgentRuns, 0);
    st.fertBoostUntil = safeNum(saved.fertBoostUntil, base.fertBoostUntil, 0);
    st.sunMood = saved.sunMood === "golden" ? "golden" : "morning";
    st.alwaysOnTop = typeof saved.alwaysOnTop === "boolean" ? saved.alwaysOnTop : base.alwaysOnTop;
    st.wheelZoom = typeof saved.wheelZoom === "boolean" ? saved.wheelZoom : base.wheelZoom;
    st.showClouds = typeof saved.showClouds === "boolean" ? saved.showClouds : base.showClouds;
    st.detailMode = typeof saved.detailMode === "boolean" ? saved.detailMode : base.detailMode;
    st.miniMode = typeof saved.miniMode === "boolean" ? saved.miniMode : base.miniMode;
    st.guideDismissed = typeof saved.guideDismissed === "boolean" ? saved.guideDismissed : false;
    st.curWidth = safeNum(saved.curWidth, base.curWidth, 620);
    st.selectedWrap = (typeof saved.selectedWrap === "string" && DATA.WRAP_BY_ID[saved.selectedWrap]) ? saved.selectedWrap : base.selectedWrap;
    st.equippedHat = typeof saved.equippedHat === "string" ? saved.equippedHat : base.equippedHat;

    if (typeof saved.onboardStep === "string" && (saved.onboardStep === "hello" || saved.onboardStep === "ready" || saved.onboardStep === "done")) {
      st.onboardStep = saved.onboardStep;
    } else if (st.totalKeyPresses > 0 || st.totalHarvests > 0 || st.coins > 0) {
      st.onboardStep = "done";
    }
    st.helloIdx = safeNum(saved.helloIdx, base.helloIdx, 0);

    st.soils = Object.assign({}, base.soils);
    if (isPlainObj(saved.soils)) {
      Object.keys(saved.soils).forEach(function (k) {
        if (DATA.KEY_BY_ID[k] && DATA.SOILS[saved.soils[k]]) st.soils[k] = saved.soils[k];
      });
    }
    st.tillHits = isPlainObj(saved.tillHits) ? Object.assign({}, saved.tillHits) : {};
    st.plots = {};
    if (isPlainObj(saved.plots)) {
      Object.keys(saved.plots).forEach(function (k) {
        const p = saved.plots[k];
        if (DATA.KEY_BY_ID[k] && isPlainObj(p) && DATA.FLOWER_BY_ID[p.flowerId]) st.plots[k] = Object.assign({}, p);
      });
    }
    st.buildings = {};
    if (isPlainObj(saved.buildings)) {
      Object.keys(saved.buildings).forEach(function (k) {
        if (DATA.KEY_BY_ID[k] && DATA.BLDG_BY_ID[saved.buildings[k]]) st.buildings[k] = saved.buildings[k];
      });
    }
    st.tileInventory = isPlainObj(saved.tileInventory) ? Object.assign({}, saved.tileInventory) : {};
    st.tileBought = isPlainObj(saved.tileBought) ? Object.assign({}, saved.tileBought) : {};
    st.bldgInventory = isPlainObj(saved.bldgInventory) ? Object.assign({}, saved.bldgInventory) : {};
    st.unlockedWraps = Object.assign({}, base.unlockedWraps, isPlainObj(saved.unlockedWraps) ? saved.unlockedWraps : {});
    st.ownedHats = Object.assign({}, base.ownedHats, isPlainObj(saved.ownedHats) ? saved.ownedHats : {});
    st.audio = Object.assign({}, base.audio, isPlainObj(saved.audio) ? saved.audio : {});
    st.codexFlowers = isPlainObj(saved.codexFlowers) ? Object.assign({}, saved.codexFlowers) : {};
    st.codexRecipes = isPlainObj(saved.codexRecipes) ? Object.assign({}, saved.codexRecipes) : {};
    st.keyPresses = isPlainObj(saved.keyPresses) ? Object.assign({}, saved.keyPresses) : {};
    st.basket = Array.isArray(saved.basket)
      ? saved.basket.filter(function (it) {
          return isPlainObj(it) && typeof it.uid === "string" && it.uid.length > 0 && !!DATA.FLOWER_BY_ID[it.flowerId];
        })
      : [];
    st.gallery = Array.isArray(saved.gallery)
      ? saved.gallery.filter(function (g) {
          return isPlainObj(g) && typeof g.id === "string" && Array.isArray(g.stems) && g.stems.length > 0;
        })
      : [];

    if (st.todayDate !== todayKey()) {
      st.todayDate = todayKey();
      st.dailyKeyPresses = 0;
      st.agentRunsToday = 0;
    }
    return st;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? mergeSavedState(JSON.parse(raw)) : defaultState();
    } catch (_) {
      return defaultState();
    }
  }

  let state = loadState();
  if (host && typeof host.alwaysOnTop === "boolean") state.alwaysOnTop = host.alwaysOnTop;

  let saveTimer = null;
  let hostStoragePending = !!(host && typeof host.getStorage === "function");
  function flushSaveNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
    if (host && typeof host.setStorage === "function") {
      try {
        Promise.resolve(host.setStorage(STORAGE_KEY, state)).catch(function () {});
      } catch (_) {}
    }
  }
  function scheduleSave() {
    if (hostStoragePending) return;
    if (saveTimer) return;
    saveTimer = setTimeout(flushSaveNow, 350);
  }

  // ── 2) Core Subsystems (3D World, Audio, Popover Sheets) ──
  const world = window.createIslandWorld3D(canvas, fxLayer);
  const audio = window.createBloomAudio(function () { return state; });

  let paintMode = null;
  let selectedEditKey = "";
  let heatmapOn = false;
  let lastHostKeyAt = {};
  let lastDomKeyAt = {};
  let aiSession = { active: false, count: 0, workSecs: 0 };
  let miniBloomTimer = null;
  let hoverDelayTimer = null;
  let hoverTargetKey = "";
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2200);
  }

  function flyCoinsToHud(count) {
    const startX = window.innerWidth * 0.5;
    const startY = window.innerHeight * 0.55;
    const rect = hudCoinsEl.getBoundingClientRect();
    const tx = rect.width ? (rect.left + rect.width * 0.5) : window.innerWidth * 0.35;
    const ty = rect.height ? (rect.top + rect.height * 0.5) : 26;
    for (let i = 0; i < (count || 5); i++) {
      const dot = document.createElement("div");
      dot.className = "fx-coin-fly";
      dot.style.left = (startX + (Math.random() - 0.5) * 44) + "px";
      dot.style.top = (startY + (Math.random() - 0.5) * 26) + "px";
      fxLayer.appendChild(dot);
      setTimeout(function () {
        dot.style.transform = "translate(" + Math.round(tx - startX) + "px," + Math.round(ty - startY) + "px) scale(0.55)";
        dot.style.opacity = "0.15";
      }, 24 + i * 52);
      setTimeout(function () { if (dot.parentNode) dot.parentNode.removeChild(dot); }, 640 + i * 52);
    }
  }

  function countNeighborBuilding(kid, bldgId) {
    let n = 0;
    (DATA.NEIGHBORS[kid] || []).forEach(function (nid) { if (state.buildings[nid] === bldgId) n++; });
    return n;
  }
  function countNeighborSoil(kid, soilId) {
    let n = 0;
    (DATA.NEIGHBORS[kid] || []).forEach(function (nid) { if (state.soils[nid] === soilId) n++; });
    return n;
  }
  function countTotalBuilding(bldgId) {
    let n = 0;
    Object.keys(state.buildings).forEach(function (k) { if (state.buildings[k] === bldgId) n++; });
    return n;
  }

  function resetGardenFresh() {
    if (welcomeAutoTimer) { clearTimeout(welcomeAutoTimer); welcomeAutoTimer = null; }
    const keepAudio = Object.assign({}, state.audio);
    const keepPin = !!state.alwaysOnTop;
    const keepZoom = !!state.wheelZoom;
    const keepClouds = !!state.showClouds;
    const keepW = state.curWidth || FULL_W;
    exitPaintMode();
    heatmapOn = false;
    world.setHeatmap(false);
    state = defaultState();
    state.audio = keepAudio;
    state.alwaysOnTop = keepPin;
    state.wheelZoom = keepZoom;
    state.showClouds = keepClouds;
    state.curWidth = keepW;
    hostStoragePending = false;
    applyFullStateToUI(false);
    flushSaveNow();
    showToast("已重新开荒！敲出 hello 开始种花");
  }

  const sheets = window.createBloomSheets({
    DATA: DATA,
    LOCK_SVG: LOCK_SVG,
    world: world,
    dom: { sheetBackdrop: sheetBackdrop, sheetEl: sheetEl, sheetTitle: sheetTitle, sheetSub: sheetSub, sheetTabs: sheetTabs, sheetBody: sheetBody },
    getState: function () { return state; },
    isHeatmapOn: function () { return heatmapOn; },
    playSfx: audio.playSfx,
    syncAudioLoops: audio.syncLoops,
    showToast: showToast,
    flyCoinsToHud: flyCoinsToHud,
    todayKey: todayKey,
    countTotalBuilding: countTotalBuilding,
    enterPaintMode: enterPaintMode,
    resetGardenFresh: resetGardenFresh,
    toggleAlwaysOnTop: toggleAlwaysOnTop,
    toggleKeyLetters: toggleKeyLetters,
    toggleHeatmap: toggleHeatmap,
    updateHud: updateHud,
    scheduleSave: scheduleSave,
    onBeforeOpen: function () {
      exitPaintMode(); clearHoverTip();
      if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
      toastEl.hidden = true;
    },
  });

  // ── 3) Core Key-by-Key Tilling, Growth & Harvest Loop ──
  function resetPlotForKey(kid, keepSprout) {
    const sid = state.soils[kid] || "grass";
    const sdef = DATA.SOILS[sid];
    if (!sdef || !sdef.plantable || state.buildings[kid]) {
      delete state.plots[kid];
      return;
    }
    const prevSalt = state.plots[kid] ? (state.plots[kid].salt || 0) : 0;
    const fl = DATA.pickFlowerForKey(kid, sid, prevSalt + 1);
    if (!fl) return;
    state.plots[kid] = { flowerId: fl.id, stage: keepSprout ? 1 : 0, hits: 0, dew: false, salt: prevSalt + 1 };
  }

  function tillGrassKey(kid, instant, silent) {
    if ((state.soils[kid] || "grass") !== "grass" || state.buildings[kid]) return false;
    if (!state.tillHits) state.tillHits = {};
    const nextHits = instant ? TILL_HITS_REQUIRED : ((state.tillHits[kid] || 0) + 1);
    if (nextHits < TILL_HITS_REQUIRED) {
      state.tillHits[kid] = nextHits;
      world.celebrateTillStep(kid);
      world.syncState(state);
      return false;
    }
    delete state.tillHits[kid];
    state.soils[kid] = "loam";
    resetPlotForKey(kid, true);
    if (!silent) audio.playSfx("plant");
    world.celebrateTill(kid, state.onboardStep === "hello" ? "" : "开垦花土");
    world.syncState(state);
    return true;
  }

  function advancePlot(kid, isAi, isSprinkler) {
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
      let addedBasket = 0;
      let earnedOverflow = 0;
      for (let c = 0; c < qty; c++) {
        if (state.basket.length < 48) {
          state.basket.push({
            uid: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            flowerId: fl.id,
            dew: !!plot.dew,
          });
          addedBasket++;
        } else {
          const val = Math.round(fl.price * (plot.dew ? 2.1 : 1.0));
          state.coins += val;
          earnedOverflow += val;
        }
      }
      state.totalHarvests = (state.totalHarvests || 0) + qty;
      state.codexFlowers[fl.id] = (state.codexFlowers[fl.id] || 0) + qty;

      const shortFl = DATA.shortFlowerName(fl);
      let lbl = "";
      if (addedBasket === 0 && earnedOverflow > 0) {
        lbl = "+" + earnedOverflow + "金 · 满篮折算";
      } else {
        lbl = plot.dew ? ("晨露·" + shortFl + " ×2 · 入篮") : ("+" + qty + " " + shortFl + " · 入篮");
      }
      world.celebrateHarvest(kid, fl, !!plot.dew, lbl);
      showMiniBloom(fl, !!plot.dew, qty);
      // Only human keystrokes ring the warm harvest marimba; background sprinklers stay politely silent
      if (!isAi && !isSprinkler) audio.playSfx("bloom");

      if (state.basket.length === 3 && (state.totalBouquets || 0) === 0 && !state.miniMode) {
        showToast("采够 3 枝花啦！点空格旁的花篮扎第一束花");
      }

      resetPlotForKey(kid, true);
      world.syncState(state);
      sheets.refreshAfterHarvest();
      return;
    }

    plot.hits = (plot.hits || 0) + stepGain;
    const hitsPerStage = Math.max(1, Math.ceil((fl.hits || 4) / 3));
    if (plot.hits >= hitsPerStage) {
      plot.hits = 0;
      plot.stage = Math.min(3, (plot.stage || 0) + 1);
      if (plot.stage === 3) {
        const fertDew = ((state.fertBoostUntil || 0) > Date.now() ? 0.10 : 0) + Math.min(0.08, (state.agentRunsToday || 0) * 0.01);
        const baseDew = (state.sunMood === "golden" ? 0.16 : 0.12) + fertDew;
        const ghMult = countNeighborBuilding(kid, "greenhouse") > 0 ? 2.1 : 1.0;
        plot.dew = Math.random() < Math.min(0.55, baseDew * ghMult);
      }
      world.syncState(state);
    }
  }

  function handleKeyPulse(kid, isAi, isSprinkler) {
    if (!kid || !DATA.KEY_BY_ID[kid]) return;
    if (!isAi && !isSprinkler) {
      if (state.onboardStep === "ready") {
        // Never freeze typing on the welcome card: Enter/Space dismisses cleanly, any typing key dismisses AND plants!
        finishWelcomeCard(true);
        if (kid === "ENTER" || kid === "SPACE") return;
      }
      if (state.todayDate !== todayKey()) {
        state.todayDate = todayKey();
        state.dailyKeyPresses = 0;
        state.agentRunsToday = 0;
      }
      state.totalKeyPresses = (state.totalKeyPresses || 0) + 1;
      state.dailyKeyPresses = (state.dailyKeyPresses || 0) + 1;
      state.keyPresses[kid] = (state.keyPresses[kid] || 0) + 1;
      if (state.keyPresses[kid] > (state.maxKeyHeat || 1)) state.maxKeyHeat = state.keyPresses[kid];
      audio.playSfx("key");
    }

    world.pressKey(kid, !!isAi);

    const sid = state.soils[kid] || "grass";
    const sdef = DATA.SOILS[sid];
    if (sid === "grass" && !state.buildings[kid]) {
      // Only human keystrokes till untouched wild grass (AI & sprinklers never auto-till!)
      // During "hello" intro, only the highlighted target letter instant-tills in 1 tap; others use standard 2-tap till.
      if (!isAi && !isSprinkler) {
        const curHelloIdx = state.helloIdx || 0;
        const isHelloTarget = state.onboardStep === "hello" && kid === HELLO_SEQ[curHelloIdx];
        const isFinalHelloKey = isHelloTarget && curHelloIdx === HELLO_SEQ.length - 1;
        tillGrassKey(kid, isHelloTarget, isFinalHelloKey);
      }
    } else if (sdef && sdef.plantable && !state.buildings[kid]) {
      advancePlot(kid, isAi, isSprinkler);
    } else if (!isAi && !isSprinkler) {
      const cands = DATA.KEYBOARD_LAYOUT.filter(function (k) {
        const s = DATA.SOILS[state.soils[k.id]];
        return s && s.plantable && !state.buildings[k.id];
      });
      if (cands.length) {
        const pick = cands[Math.floor(Math.random() * cands.length)];
        world.splashWaterToKey(pick.id);
        advancePlot(pick.id, false, false);
      }
    }

    if (!isAi && !isSprinkler && state.onboardStep === "hello") {
      advanceHelloOnboarding(kid);
      if (state.onboardStep === "hello") maybeAutoGraduateHello(false);
    }

    if (heatmapOn) world.syncState(state);
    updateHud();
    scheduleSave();
  }

  // ── 4) Keyboard-Farm Cold-Open "hello" Onboarding & 4-Step First-Loop Progression ──
  let onboardActionHandler = null;
  let welcomeAutoTimer = null;

  function countMapValues(obj) {
    let sum = 0;
    Object.keys(obj || {}).forEach(function (k) { sum += obj[k] || 0; });
    return sum;
  }

  function countTilledKeys() {
    let n = 0;
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const s = DATA.SOILS[state.soils[k.id]];
      if (s && s.plantable && !state.buildings[k.id]) n++;
    });
    return n;
  }

  // Anti-stuck safeguard: if a player types freely & already harvests a flower or tills 5+ keys, never trap them in "hello"!
  function maybeAutoGraduateHello(silent) {
    if (state.onboardStep !== "hello") return false;
    const harvested = (state.totalHarvests || 0) >= 1 || (state.basket && state.basket.length >= 1);
    const tilledEnough = countTilledKeys() >= 5;
    if (!harvested && !tilledEnough) return false;
    state.onboardStep = "done";
    state.helloIdx = HELLO_SEQ.length;
    if (!silent) {
      if (state.basket && state.basket.length >= 3) {
        showToast("已采满 " + state.basket.length + " 枝花！点上方「去扎花束」或点击花篮");
      } else {
        showToast("花田已开垦！继续敲字采满 3 枝花就能扎第一束花");
      }
    }
    scheduleSave();
    return true;
  }

  function syncOnboardingUI() {
    const blocked = !!(state.miniMode || paintMode || heatmapOn || sheets.getActive());
    if (blocked) {
      if (helloDock) helloDock.hidden = true;
      if (welcomeCard) welcomeCard.hidden = true;
      onboardPill.hidden = true;
      rootEl.classList.remove("has-onboard");
      world.setGuideKey("");
      return;
    }
    if (state.onboardStep === "ready") {
      if (helloDock) helloDock.hidden = true;
      onboardPill.hidden = true;
      rootEl.classList.remove("has-onboard");
      if (welcomeCard) welcomeCard.hidden = false;
      world.setGuideKey("");
      return;
    }
    if (state.onboardStep === "hello") {
      if (welcomeCard) welcomeCard.hidden = true;
      onboardPill.hidden = true;
      const idx = Math.max(0, Math.min(HELLO_SEQ.length - 1, state.helloIdx || 0));
      const curCh = HELLO_SEQ[idx] || "H";
      if (helloDock && helloLetters) {
        helloDock.hidden = false;
        helloLetters.innerHTML = HELLO_SEQ.map(function (ch, i) {
          const cls = "hello-char" + (i < idx ? " done" : (i === idx ? " cur" : ""));
          return '<span class="' + cls + '">' + ch.toLowerCase() + '</span>';
        }).join("");
      }
      if (helloHint) {
        helloHint.textContent = idx === 0
          ? "敲 H 键开垦第一格"
          : ("敲 " + curCh + " 键（" + idx + "/" + HELLO_SEQ.length + "）");
      }
      world.setGuideKey(curCh);
      onboardActionHandler = null;
      rootEl.classList.add("has-onboard");
      return;
    }

    // Unified Top-Center 4-Step First-Loop Progression Capsule (always 1-click actionable & dismissible!)
    if (helloDock) helloDock.hidden = true;
    if (welcomeCard) welcomeCard.hidden = true;
    world.setGuideKey("");
    if (state.guideDismissed) {
      onboardPill.hidden = true;
      rootEl.classList.remove("has-onboard");
      return;
    }

    const boughtTiles = countMapValues(state.tileBought);
    const invTiles = countMapValues(state.tileInventory);
    const setGuide = function (stepLabel, text, ctaLabel, ctaFn) {
      onboardPill.hidden = false;
      if (onboardStepBadge) onboardStepBadge.textContent = stepLabel;
      onboardText.textContent = text;
      if (btnOnboardAction) {
        btnOnboardAction.hidden = !ctaLabel;
        if (ctaLabel) btnOnboardAction.textContent = ctaLabel;
      }
      onboardActionHandler = ctaFn || null;
    };

    if ((state.totalBouquets || 0) === 0 && state.basket.length < 3) {
      setGuide("1/4", "继续敲字采满 3 枝花（" + state.basket.length + "/3）", "", null);
    } else if ((state.totalBouquets || 0) === 0 && state.basket.length >= 3) {
      setGuide("2/4", "采够 " + state.basket.length + " 枝啦！去花艺台扎第一束花", "去扎花束", function () {
        sheets.open("bouquet", "compose");
      });
    } else if (boughtTiles === 0 && (state.coins || 0) >= 50) {
      setGuide("3/4", "赚够 " + state.coins + " 金！去花摊买第一块彩花土", "逛花摊", function () {
        sheets.open("garden", "tiles");
      });
    } else if (boughtTiles === 0 && (state.coins || 0) < 50) {
      if (state.basket.length >= 3) {
        setGuide("3/4", "再售一束花攒够 50 金（当前 " + (state.coins || 0) + " 金）", "去扎花束", function () {
          sheets.open("bouquet", "compose");
        });
      } else {
        setGuide("3/4", "继续敲字采花售卖，攒够 50 金买彩花土（" + (state.coins || 0) + "/50 金）", "", null);
      }
    } else if (boughtTiles > 0 && invTiles > 0) {
      setGuide("4/4", "把刚买的彩花土铺到高频键位", "去铺花土", function () {
        const nextTool = pickNextEditTool();
        enterPaintMode(nextTool.kind, nextTool.id);
      });
    } else {
      if (boughtTiles > 0 && invTiles === 0) state.guideDismissed = true;
      onboardPill.hidden = true;
      onboardActionHandler = null;
    }
    rootEl.classList.toggle("has-onboard", !onboardPill.hidden);
  }

  function advanceHelloOnboarding(kid) {
    if (state.onboardStep !== "hello") return;
    const idx = state.helloIdx || 0;
    if (kid === HELLO_SEQ[idx]) {
      state.helloIdx = idx + 1;
      if (state.helloIdx >= HELLO_SEQ.length) {
        state.onboardStep = "ready";
        // Celebratory sprout boost + petals across the 4 tilled H/E/L/O keys so the meadow visibly comes alive!
        ["H", "E", "L", "O"].forEach(function (hk) {
          const p = state.plots[hk];
          if (p && (p.stage || 0) < 2) p.stage = 2;
          world.celebrateTill(hk, "");
        });
        world.syncState(state);
        audio.playSfx("recipe");
        if (welcomeAutoTimer) clearTimeout(welcomeAutoTimer);
        welcomeAutoTimer = setTimeout(function () {
          welcomeAutoTimer = null;
          if (state.onboardStep === "ready") finishWelcomeCard(true);
        }, 4500);
      }
      syncOnboardingUI();
    }
  }

  function finishWelcomeCard(silent) {
    if (welcomeAutoTimer) { clearTimeout(welcomeAutoTimer); welcomeAutoTimer = null; }
    state.onboardStep = "done";
    if (!silent) audio.playSfx("ui");
    syncOnboardingUI();
    updateHud();
    scheduleSave();
  }

  function showMiniBloom(fl, isDew, qty) {
    if (!state.miniMode || !fl || !miniBloomEl) return;
    const shortFl = DATA.shortFlowerName(fl);
    miniBloomEl.classList.toggle("is-dew", !!isDew);
    miniBloomEl.innerHTML =
      '<img src="' + fl.sprite + '" alt="" />' +
      '<span>' + (isDew ? ("晨露·" + shortFl) : ("+" + (qty || 1) + " " + shortFl)) + '</span>';
    miniBloomEl.classList.add("visible");
    if (miniBloomTimer) clearTimeout(miniBloomTimer);
    miniBloomTimer = setTimeout(function () { miniBloomEl.classList.remove("visible"); }, 2800);
  }

  setInterval(function () {
    Object.keys(state.buildings).forEach(function (bkid) {
      if (state.buildings[bkid] !== "sprinkler") return;
      const nbrs = (DATA.NEIGHBORS[bkid] || []).filter(function (nk) {
        const s = DATA.SOILS[state.soils[nk]];
        return s && s.plantable && !state.buildings[nk];
      });
      if (nbrs.length) handleKeyPulse(nbrs[Math.floor(Math.random() * nbrs.length)], false, true);
    });
  }, 4000);

  function grantAgentFertilizer(amount, reasonToast) {
    const n = Math.max(1, Math.round(amount || 1));
    if (state.todayDate !== todayKey()) {
      state.todayDate = todayKey();
      state.dailyKeyPresses = 0;
      state.agentRunsToday = 0;
    }
    state.fertilizer = Math.min(99, (state.fertilizer || 0) + n);
    state.agentRunsToday = (state.agentRunsToday || 0) + n;
    state.totalAgentRuns = (state.totalAgentRuns || 0) + n;
    world.celebrateFertilizerGain("+" + n + " 灵感花肥");
    if (reasonToast) showToast(reasonToast);
    updateHud();
    scheduleSave();
  }

  function useFertilizer() {
    if ((state.fertilizer || 0) <= 0) {
      if ((state.fertBoostUntil || 0) > Date.now()) {
        const rem = Math.max(1, Math.ceil((state.fertBoostUntil - Date.now()) / 1000));
        showToast("丰饶花期生效中 · 剩余 " + rem + " 秒");
      }
      return;
    }
    const tilledKeys = DATA.KEYBOARD_LAYOUT.filter(function (k) {
      const s = DATA.SOILS[state.soils[k.id]];
      return s && s.plantable && !state.buildings[k.id];
    });
    if (!tilledKeys.length) {
      showToast("先敲键盘开垦几格花土再撒肥吧");
      return;
    }
    state.fertilizer -= 1;
    let bloomed = 0;
    tilledKeys.forEach(function (k) {
      if (!state.plots[k.id]) resetPlotForKey(k.id, false);
      const plot = state.plots[k.id];
      if (!plot) return;
      if ((plot.stage || 0) < 3) {
        plot.stage = Math.min(3, (plot.stage || 0) + 1);
        plot.hits = 0;
        if (plot.stage === 3) {
          bloomed++;
          if (Math.random() < 0.22) plot.dew = true;
        }
      }
    });
    const now = Date.now();
    state.fertBoostUntil = Math.max(now, state.fertBoostUntil || 0) + 60000;
    audio.playSfx("recipe");
    world.syncState(state);
    world.triggerFertilizerShower("丰饶花期 · 生长×2");
    showToast(bloomed > 0 ? ("已撒肥！催开 " + bloomed + " 朵花，60 秒生长加倍") : "已撒肥！60 秒已垦花田生长加倍");
    updateHud();
    scheduleSave();
  }

  setInterval(function () {
    if (!aiSession.active) return;
    aiSession.workSecs += 2.4 * Math.max(1, aiSession.count || 1);
    if (aiSession.workSecs >= 30) {
      aiSession.workSecs -= 30;
      grantAgentFertilizer(1, "");
    }
    const cands = DATA.KEYBOARD_LAYOUT.filter(function (k) {
      const s = DATA.SOILS[state.soils[k.id]];
      return s && s.plantable && !state.buildings[k.id];
    });
    if (cands.length) handleKeyPulse(cands[Math.floor(Math.random() * cands.length)].id, true, false);
  }, 2400);

  setInterval(function () {
    if ((state.fertBoostUntil || 0) > Date.now() || (btnFertilizer && btnFertilizer.classList.contains("boosting"))) {
      updateHud();
    }
  }, 1000);

  // ── 5) Host Utilities, HUD Sync & Paint Mode ──
  function hostBeginDrag() {
    if (host && typeof host.beginDrag === "function") host.beginDrag();
  }
  function hostHide() {
    if (host && typeof host.hide === "function") host.hide();
    else showToast("请在 AtAt 桌面插件中隐藏");
  }
  function hostSetSize(w, animate) {
    const nw = Math.max(620, Math.min(1220, Math.round(w)));
    state.curWidth = nw;
    if (host && typeof host.setSize === "function") host.setSize(nw, Math.round(nw / ASPECT), animate !== false);
  }
  function toggleAlwaysOnTop(silent) {
    state.alwaysOnTop = !state.alwaysOnTop;
    if (host && typeof host.setAlwaysOnTop === "function") host.setAlwaysOnTop(state.alwaysOnTop);
    updateHud(); scheduleSave();
    if (!silent) showToast(state.alwaysOnTop ? "窗口已置顶" : "已取消置顶");
  }
  function toggleKeyLetters(silent) {
    state.detailMode = !state.detailMode;
    world.setDetailMode(state.detailMode);
    updateHud(); scheduleSave();
    if (!silent) showToast(state.detailMode ? "已显示键位字母" : "已隐藏键位字母");
  }
  function toggleHeatmap(silent) {
    if (!heatmapOn) { sheets.close(); exitPaintMode(); }
    heatmapOn = !heatmapOn;
    world.setHeatmap(heatmapOn);
    updateHud();
    if (!silent) showToast(heatmapOn ? "敲键热力图已开启" : "已返回花田");
  }

  function updateHeatBanner() {
    if (!heatStatsEl) return;
    let topId = "", topVal = 0;
    Object.keys(state.keyPresses || {}).forEach(function (kid) {
      const v = state.keyPresses[kid] || 0;
      if (v > topVal) { topVal = v; topId = kid; }
    });
    const topDef = topId ? DATA.KEY_BY_ID[topId] : null;
    heatStatsEl.textContent = (topVal > 0 && topDef) ? ("最常敲 " + topDef.label) : "敲键热力图";
  }

  function updateHud() {
    hudCoinsEl.textContent = (state.coins || 0).toLocaleString("en-US") + " 金";
    hudAiEl.hidden = !aiSession.active;
    miniCounterValEl.textContent = (state.dailyKeyPresses || 0).toLocaleString("en-US");
    miniAiDotEl.hidden = !aiSession.active;

    if (btnFertilizer) {
      const fert = state.fertilizer || 0;
      const remSec = Math.max(0, Math.ceil(((state.fertBoostUntil || 0) - Date.now()) / 1000));
      const agToday = state.agentRunsToday || 0;
      const passivePct = Math.min(100, agToday * 12);
      if (remSec > 0) {
        btnFertilizer.hidden = false;
        btnFertilizer.classList.add("boosting");
        btnFertilizer.textContent = "✦ 丰饶 " + remSec + "s" + (fert > 0 ? (" · " + fert + "肥") : "");
        btnFertilizer.title = "全田生长加速中（今日 Agent 肥力 +" + passivePct + "% + 撒肥加倍）" + (fert > 0 ? " · 点击再撒 1 肥" : "");
      } else if (fert > 0) {
        btnFertilizer.hidden = false;
        btnFertilizer.classList.remove("boosting");
        btnFertilizer.textContent = "✦ " + fert + " 肥";
        btnFertilizer.title = "来自 AtAt Agent 协作（今日土壤肥力 +" + passivePct + "%）· 点击撒肥催熟全田";
      } else {
        btnFertilizer.hidden = true;
        btnFertilizer.classList.remove("boosting");
      }
    }

    btnSettings.classList.toggle("active", sheets.getActive() === "settings");
    btnPin.classList.toggle("active", !!state.alwaysOnTop);
    btnPin.setAttribute("data-tip", state.alwaysOnTop ? "取消置顶" : "窗口置顶");
    if (btnMiniPin) btnMiniPin.classList.toggle("active", !!state.alwaysOnTop);
    if (heatBanner) {
      heatBanner.hidden = !heatmapOn || state.miniMode;
      if (heatmapOn) updateHeatBanner();
    }
    rootEl.classList.toggle("is-heatmap", !!heatmapOn);
    rootEl.classList.toggle("sheet-open", !!sheets.getActive());
    rootEl.classList.toggle("hud-pinned", !!(sheets.getActive() || paintMode || heatmapOn || state.onboardStep !== "done"));
    syncOnboardingUI();
  }

  function applyMiniModeUI(mini, notifyHost, skipSave) {
    state.miniMode = !!mini;
    toastEl.hidden = true;
    if (mini) {
      sheets.close();
      exitPaintMode();
      heatmapOn = false;
      world.setHeatmap(false);
    }
    rootEl.classList.toggle("is-mini", state.miniMode);
    miniDock.hidden = !state.miniMode;
    miniControls.hidden = !state.miniMode;
    syncOnboardingUI();
    world.setMiniMode(state.miniMode);
    if (notifyHost && host) {
      const w = state.miniMode ? MINI_W : state.curWidth;
      const h = state.miniMode ? MINI_H : Math.round(state.curWidth / ASPECT);
      if (typeof host.setLayoutMode === "function") host.setLayoutMode(state.miniMode ? "mini" : "full", w, h, true);
      else if (typeof host.setSize === "function") host.setSize(w, h, true);
    }
    updateHud();
    if (!skipSave) scheduleSave();
  }

  function enterPaintMode(kind, id) {
    sheets.close();
    heatmapOn = false;
    world.setHeatmap(false);
    selectedEditKey = "";
    world.setSelectedEditKey("");
    paintMode = { kind: kind || "swap", id: id || "" };
    world.setPaintMode(paintMode);
    renderPaintBanner();
    paintBanner.hidden = false;
    updateHud();
  }

  function exitPaintMode() {
    paintMode = null;
    selectedEditKey = "";
    world.setSelectedEditKey("");
    world.setPaintMode(null);
    paintBanner.hidden = true;
    hoverTip.hidden = true;
    updateHud();
  }

  function pickNextEditTool() {
    const inv = state.tileInventory || {};
    for (let i = 0; i < DATA.SHOP_SOIL_ORDER.length; i++) {
      const sid = DATA.SHOP_SOIL_ORDER[i];
      if ((inv[sid] || 0) > 0) return { kind: "soil", id: sid };
    }
    const binv = state.bldgInventory || {};
    for (let i = 0; i < DATA.BUILDINGS.length; i++) {
      const bid = DATA.BUILDINGS[i].id;
      if ((binv[bid] || 0) > 0) return { kind: "building", id: bid };
    }
    return { kind: "swap", id: "" };
  }

  function renderPaintBanner() {
    if (!paintMode) return;
    const chips = [];
    chips.push(
      '<button class="paint-swatch-btn' + (paintMode.kind === "swap" ? ' active' : '') + '" data-tool="swap" title="点两格或拖拽互换地块与建筑位置">换位</button>'
    );
    chips.push(
      '<button class="paint-swatch-btn' + (paintMode.kind === "pickup" ? ' active' : '') + '" data-tool="pickup" title="点击收回已购买的彩土或建筑到库存">收起</button>'
    );

    const inv = state.tileInventory || {};
    DATA.SHOP_SOIL_ORDER.forEach(function (sid) {
      const cnt = inv[sid] || 0;
      if (cnt <= 0) return;
      const s = DATA.SOILS[sid];
      const act = paintMode.kind === "soil" && paintMode.id === sid;
      chips.push(
        '<button class="paint-swatch-btn' + (act ? ' active' : '') + '" data-soil="' + sid + '" title="点选键位铺设 ' + s.shortName + '">' +
          '<i class="swatch-dot" style="background:' + s.swatch + '"></i>' + s.shortName + '<span class="paint-cnt">' + cnt + '</span>' +
        '</button>'
      );
    });

    const binv = state.bldgInventory || {};
    DATA.BUILDINGS.forEach(function (b) {
      const cnt = binv[b.id] || 0;
      if (cnt <= 0) return;
      const act = paintMode.kind === "building" && paintMode.id === b.id;
      chips.push(
        '<button class="paint-swatch-btn' + (act ? ' active' : '') + '" data-bldg="' + b.id + '" title="点选键位放置 ' + b.name + '">' +
          b.name.replace(/^(庭院|铜制|杉木|迷你|爬藤)/, "") + '<span class="paint-cnt">' + cnt + '</span>' +
        '</button>'
      );
    });

    paintSwatches.innerHTML = chips.join("");
    paintSwatches.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () {
        selectedEditKey = "";
        world.setSelectedEditKey("");
        if (b.dataset.tool) paintMode = { kind: b.dataset.tool, id: "" };
        else if (b.dataset.soil) paintMode = { kind: "soil", id: b.dataset.soil };
        else if (b.dataset.bldg) paintMode = { kind: "building", id: b.dataset.bldg };
        world.setPaintMode(paintMode);
        renderPaintBanner();
        audio.playSfx("ui");
      };
    });

    if (paintMode.kind === "swap") {
      paintText.textContent = selectedEditKey ? ("点目标键与 " + (DATA.KEY_BY_ID[selectedEditKey] ? DATA.KEY_BY_ID[selectedEditKey].label : selectedEditKey) + " 互换") : "点两格或拖拽换位";
    } else if (paintMode.kind === "pickup") {
      paintText.textContent = "点彩土或建筑收回";
    } else if (paintMode.kind === "soil") {
      const s = DATA.SOILS[paintMode.id];
      paintText.textContent = s ? ("点键位铺" + s.shortName) : "点键位铺地块";
    } else if (paintMode.kind === "building") {
      const bdef = DATA.BLDG_BY_ID[paintMode.id];
      paintText.textContent = bdef ? ("点键位摆" + bdef.name) : "点键位摆建筑";
    }
  }

  function swapTwoKeys(a, b) {
    if (!a || !b || a === b) return;
    if (a === "SPACE" || b === "SPACE") {
      showToast("空格键留给 ORB 散步，不能互换");
      return;
    }
    const tmpSoil = state.soils[a] || "grass";
    state.soils[a] = state.soils[b] || "grass";
    state.soils[b] = tmpSoil;

    const tmpPlot = state.plots[a];
    if (state.plots[b]) state.plots[a] = state.plots[b]; else delete state.plots[a];
    if (tmpPlot) state.plots[b] = tmpPlot; else delete state.plots[b];

    const tmpBldg = state.buildings[a];
    if (state.buildings[b]) state.buildings[a] = state.buildings[b]; else delete state.buildings[a];
    if (tmpBldg) state.buildings[b] = tmpBldg; else delete state.buildings[b];

    const tmpTill = state.tillHits && state.tillHits[a];
    if (state.tillHits) {
      if (state.tillHits[b]) state.tillHits[a] = state.tillHits[b]; else delete state.tillHits[a];
      if (tmpTill) state.tillHits[b] = tmpTill; else delete state.tillHits[b];
    }

    audio.playSfx("plant");
    world.pressKey(a, false);
    world.pressKey(b, false);
    world.syncState(state);
    scheduleSave();
  }

  function applyPaintAtKey(kid) {
    if (!paintMode || !kid) return;

    if (paintMode.kind === "swap") {
      if (kid === "SPACE") { showToast("空格键不能互换位置"); return; }
      if (!selectedEditKey) {
        selectedEditKey = kid;
        world.setSelectedEditKey(kid);
        audio.playSfx("ui");
        renderPaintBanner();
        return;
      }
      if (selectedEditKey === kid) {
        selectedEditKey = "";
        world.setSelectedEditKey("");
        audio.playSfx("ui");
        renderPaintBanner();
        return;
      }
      const fromKey = selectedEditKey;
      selectedEditKey = "";
      world.setSelectedEditKey("");
      swapTwoKeys(fromKey, kid);
      renderPaintBanner();
      return;
    }

    if (paintMode.kind === "pickup") {
      if (kid === "SPACE") {
        if (state.soils.SPACE === "pond") {
          state.soils.SPACE = "path";
          state.tileInventory.pond = (state.tileInventory.pond || 0) + 1;
          audio.playSfx("ui");
          world.syncState(state);
          renderPaintBanner(); scheduleSave();
          showToast("已收回小水池到库存");
        }
        return;
      }
      if (state.buildings[kid]) {
        const bid = state.buildings[kid];
        const bdef = DATA.BLDG_BY_ID[bid];
        delete state.buildings[kid];
        state.bldgInventory[bid] = (state.bldgInventory[bid] || 0) + 1;
        state.soils[kid] = "grass";
        delete state.plots[kid];
        if (state.tillHits) delete state.tillHits[kid];
        audio.playSfx("ui");
        world.syncState(state);
        renderPaintBanner(); scheduleSave();
        showToast("已收回 " + (bdef ? bdef.name : "建筑") + " 到库存");
        return;
      }
      const curSid = state.soils[kid] || "grass";
      const curDef = DATA.SOILS[curSid];
      if (curDef && curDef.buyable) {
        state.tileInventory[curSid] = (state.tileInventory[curSid] || 0) + 1;
        state.soils[kid] = "grass";
        delete state.plots[kid];
        if (state.tillHits) delete state.tillHits[kid];
        audio.playSfx("ui");
        world.syncState(state);
        renderPaintBanner(); scheduleSave();
        showToast("已收回 1 块" + curDef.shortName + "到库存");
      } else {
        showToast("基础草土无需收回");
      }
      return;
    }

    if (paintMode.kind === "soil") {
      const sid = paintMode.id;
      const sdef = DATA.SOILS[sid];
      if (!sdef || (state.tileInventory[sid] || 0) <= 0) {
        paintMode = pickNextEditTool();
        world.setPaintMode(paintMode);
        renderPaintBanner();
        return;
      }
      if (kid === "SPACE" && sid !== "path" && sid !== "pond") {
        showToast("空格键留给 ORB 散步，只能铺石板路或小水池");
        return;
      }
      const oldSid = state.soils[kid] || "grass";
      if (oldSid === sid && !state.buildings[kid]) return;

      // Return any replaced building or bought specialty tile back into inventory (zero waste!)
      if (state.buildings[kid]) {
        const oldBid = state.buildings[kid];
        state.bldgInventory[oldBid] = (state.bldgInventory[oldBid] || 0) + 1;
        delete state.buildings[kid];
      }
      if (kid !== "SPACE" && DATA.SOILS[oldSid] && DATA.SOILS[oldSid].buyable) {
        state.tileInventory[oldSid] = (state.tileInventory[oldSid] || 0) + 1;
      } else if (kid === "SPACE" && oldSid === "pond") {
        state.tileInventory.pond = (state.tileInventory.pond || 0) + 1;
      }

      state.tileInventory[sid] = Math.max(0, (state.tileInventory[sid] || 0) - 1);
      state.soils[kid] = sid;
      if (state.tillHits) delete state.tillHits[kid];
      resetPlotForKey(kid, true);
      audio.playSfx("plant");
      world.pressKey(kid, false);
      world.celebrateTill(kid, sdef.shortName);
      world.syncState(state);
      if ((state.tileInventory[sid] || 0) <= 0) {
        paintMode = pickNextEditTool();
        world.setPaintMode(paintMode);
      }
      if (!state.guideDismissed && countMapValues(state.tileBought) > 0 && countMapValues(state.tileInventory) === 0) {
        state.guideDismissed = true;
        audio.playSfx("recipe");
        showToast("第一轮花田闭环完成！自由装扮你的桌面花田吧");
      }
      renderPaintBanner();
      updateHud(); scheduleSave();
      return;
    }

    if (paintMode.kind === "building") {
      const bid = paintMode.id;
      const bdef = DATA.BLDG_BY_ID[bid];
      if (!bdef || (state.bldgInventory[bid] || 0) <= 0) return;
      if (kid === "SPACE") { showToast("空格键不能放建筑"); return; }

      if (state.buildings[kid]) {
        const oldBid = state.buildings[kid];
        state.bldgInventory[oldBid] = (state.bldgInventory[oldBid] || 0) + 1;
      }
      // Refund ANY replaced buyable soil (including bought "path") so no tile is ever forged or lost!
      const oldSid = state.soils[kid] || "grass";
      if (DATA.SOILS[oldSid] && DATA.SOILS[oldSid].buyable) {
        state.tileInventory[oldSid] = (state.tileInventory[oldSid] || 0) + 1;
      }

      state.bldgInventory[bid] = Math.max(0, (state.bldgInventory[bid] || 0) - 1);
      state.soils[kid] = "grass";
      state.buildings[kid] = bid;
      delete state.plots[kid];
      if (state.tillHits) delete state.tillHits[kid];
      audio.playSfx("plant");
      world.popCoins(kid, bdef.name);
      world.syncState(state);
      if ((state.bldgInventory[bid] || 0) <= 0) {
        paintMode = pickNextEditTool();
        world.setPaintMode(paintMode);
      }
      renderPaintBanner();
      updateHud(); scheduleSave();
      showToast("已放置 " + bdef.name);
    }
  }

  // ── 6) Pointer, Hover Tooltips, Resize & Keyboard Input ──
  let pointerDownInfo = null;
  let lastWheelAt = 0;

  function formatHoverTipHtml(hit) {
    if (!hit) return "";
    if (hit.kind === "orb") return 'ORB<span class="tip-sub">互动</span>';
    if (hit.kind === "landmark") {
      if (hit.landmark === "bouquet") return '花篮 · ' + state.basket.length + ' 枝<span class="tip-sub">点开扎花束</span>';
      if (hit.landmark === "edit") return '风车<span class="tip-sub">编排与换位</span>';
      if (hit.landmark === "shop") return '花摊商店<span class="tip-sub">买花土与建筑</span>';
      if (hit.landmark === "codex") return '玻璃温室<span class="tip-sub">图鉴与配方</span>';
      return "";
    }
    if (hit.kind === "key" && hit.keyId) {
      const k = DATA.KEY_BY_ID[hit.keyId];
      const keyLbl = k ? k.label : hit.keyId;
      if (heatmapOn) {
        const cnt = (state.keyPresses && state.keyPresses[hit.keyId]) || 0;
        let sum = 0;
        Object.keys(state.keyPresses || {}).forEach(function (id) { sum += state.keyPresses[id] || 0; });
        if (cnt > 0 && sum > 0) return keyLbl + ' · ' + cnt + ' 次<span class="tip-sub">占 ' + Math.max(1, Math.round((cnt / sum) * 100)) + '%</span>';
        return keyLbl + '<span class="tip-sub">尚未敲击</span>';
      }
      if (hit.keyId === "SPACE") return '空格键<span class="tip-sub">洒水催花</span>';
      const bldg = state.buildings[hit.keyId] ? DATA.BLDG_BY_ID[state.buildings[hit.keyId]] : null;
      if (bldg) return bldg.name + (paintMode && paintMode.kind === "pickup" ? '<span class="tip-sub">点击收回</span>' : '');
      const sid = state.soils[hit.keyId] || "grass";
      const sdef = DATA.SOILS[sid];
      if (paintMode) return keyLbl + ' · ' + (sdef ? sdef.shortName : "");
      if (sid === "grass") {
        const th = (state.tillHits && state.tillHits[hit.keyId]) || 0;
        return th > 0
          ? (keyLbl + ' · 开垦中 ' + th + '/' + TILL_HITS_REQUIRED + '<span class="tip-sub">再敲 1 下翻土</span>')
          : (keyLbl + ' · 青草地<span class="tip-sub">敲 ' + TILL_HITS_REQUIRED + ' 下翻土开垦</span>');
      }
      const plot = state.plots[hit.keyId];
      const fl = plot ? DATA.FLOWER_BY_ID[plot.flowerId] : null;
      if (!fl) return keyLbl + ' · ' + (sdef ? sdef.shortName : "");
      const stg = (plot && plot.stage) || 0;
      if (stg >= 3) return (plot.dew ? "晨露·" : "") + DATA.shortFlowerName(fl) + '<span class="tip-sub">敲一下入篮</span>';
      const perStg = Math.max(1, Math.ceil((fl.hits || 4) / 3));
      const rem = Math.max(1, (3 - stg) * perStg - ((plot && plot.hits) || 0));
      return DATA.shortFlowerName(fl) + '<span class="tip-sub">还差 ' + rem + ' 下</span>';
    }
    return "";
  }

  function positionHoverTip(clientX, clientY, rect) {
    const rawX = clientX - rect.left, rawY = clientY - rect.top;
    const halfW = Math.max(54, (hoverTip.offsetWidth || 120) * 0.5 + 10);
    hoverTip.classList.toggle("flip-below", rawY < 58);
    hoverTip.style.left = Math.round(Math.max(halfW, Math.min(rect.width - halfW, rawX))) + "px";
    hoverTip.style.top = Math.round(rawY) + "px";
  }

  function clearHoverTip() {
    if (hoverDelayTimer) { clearTimeout(hoverDelayTimer); hoverDelayTimer = null; }
    hoverTargetKey = "";
    hoverTip.hidden = true;
  }

  canvas.addEventListener("pointermove", function (e) {
    if (sheets.getActive()) { clearHoverTip(); return; }
    const hit = world.hitTest(e.clientX, e.clientY);
    world.setHover(hit);
    const rect = canvas.getBoundingClientRect();
    world.lookAtPixel(e.clientX - rect.left, e.clientY - rect.top);

    const tipHtml = formatHoverTipHtml(hit);
    const tKey = hit.kind + ":" + (hit.keyId || hit.landmark || "");
    if (tipHtml) {
      const immediate = !!(paintMode || heatmapOn || hit.kind === "landmark" || hit.kind === "orb");
      if (hoverTargetKey !== tKey) {
        hoverTargetKey = tKey;
        if (hoverDelayTimer) clearTimeout(hoverDelayTimer);
        if (immediate) {
          hoverTip.innerHTML = tipHtml;
          hoverTip.hidden = false;
          positionHoverTip(e.clientX, e.clientY, rect);
        } else {
          hoverTip.hidden = true;
          hoverDelayTimer = setTimeout(function () {
            if (hoverTargetKey === tKey && !sheets.getActive()) {
              hoverTip.innerHTML = tipHtml;
              hoverTip.hidden = false;
              positionHoverTip(e.clientX, e.clientY, rect);
            }
          }, 320);
        }
      } else if (!hoverTip.hidden) {
        hoverTip.innerHTML = tipHtml;
        positionHoverTip(e.clientX, e.clientY, rect);
      }
      canvas.style.cursor = "pointer";
    } else if (hit.kind === "mini" && hit.target) {
      clearHoverTip();
      canvas.style.cursor = "pointer";
    } else {
      clearHoverTip();
      canvas.style.cursor = (hit.kind === "rim" || hit.kind === "mini_drag") ? "grab" : "default";
    }
  });

  canvas.addEventListener("pointerleave", function () {
    clearHoverTip();
    world.setHover(null);
  });

  canvas.addEventListener("pointerdown", function (e) {
    audio.unlock();
    if (e.button !== 0 || sheets.getActive()) return;
    clearHoverTip();
    const hit = world.hitTest(e.clientX, e.clientY);
    pointerDownInfo = { x: e.clientX, y: e.clientY, hit: hit };
    if ((hit.kind === "rim" || hit.kind === "mini_drag" || hit.kind === "empty") && !paintMode) hostBeginDrag();
  });

  canvas.addEventListener("pointerup", function (e) {
    if (!pointerDownInfo) return;
    const dx = e.clientX - pointerDownInfo.x, dy = e.clientY - pointerDownInfo.y;
    const hit = pointerDownInfo.hit;
    pointerDownInfo = null;

    // Support direct drag-to-swap between two keys in Edit Swap mode! (Clean > 8px threshold, zero deadzone!)
    if (paintMode && paintMode.kind === "swap" && hit.kind === "key" && hit.keyId && Math.hypot(dx, dy) > 8) {
      const dropHit = world.hitTest(e.clientX, e.clientY);
      if (dropHit.kind === "key" && dropHit.keyId && dropHit.keyId !== hit.keyId) {
        selectedEditKey = "";
        world.setSelectedEditKey("");
        swapTwoKeys(hit.keyId, dropHit.keyId);
        renderPaintBanner();
      }
      return;
    }
    if (Math.hypot(dx, dy) > 8) return;

    if (hit.kind === "mini") {
      if (hit.target === "orb") { world.pokeOrb(); audio.playSfx("ui"); }
      else if (hit.target === "bouquet") { applyMiniModeUI(false, true); sheets.open("bouquet", "compose"); }
      return;
    }
    if (hit.kind === "orb") { world.pokeOrb(); audio.playSfx("ui"); return; }
    if (hit.kind === "landmark") {
      if (hit.landmark === "bouquet") sheets.open("bouquet", "compose");
      else if (hit.landmark === "edit") {
        const nextTool = pickNextEditTool();
        enterPaintMode(nextTool.kind, nextTool.id);
        audio.playSfx("ui");
      }
      else if (hit.landmark === "shop") sheets.open("garden", "tiles");
      else if (hit.landmark === "codex") sheets.open("codex", "flowers");
      return;
    }
    if (hit.kind === "key" && hit.keyId) {
      if (paintMode) applyPaintAtKey(hit.keyId);
      else handleKeyPulse(hit.keyId, false, false);
    }
  });

  canvas.addEventListener("wheel", function (e) {
    if (!state.wheelZoom || state.miniMode || sheets.getActive()) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheelAt < 50) return;
    lastWheelAt = now;
    const nextW = Math.max(620, Math.min(1220, (state.curWidth || FULL_W) + (e.deltaY < 0 ? 48 : -48)));
    if (nextW === state.curWidth) return;
    hostSetSize(nextW, true);
    scheduleSave();
  }, { passive: false });

  (function () {
    let downX = 0, downY = 0, dragStarted = false;
    coinDock.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      downX = e.clientX; downY = e.clientY; dragStarted = false;
    });
    coinDock.addEventListener("pointermove", function (e) {
      if (e.buttons !== 1 || dragStarted) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 5) {
        dragStarted = true;
        hostBeginDrag();
      }
    });
    coinDock.addEventListener("pointerup", function (e) {
      if (e.button !== 0 || dragStarted) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) < 5) {
        audio.unlock();
        sheets.open("garden", "tiles", true);
      }
    });
  })();
  if (btnFertilizer) {
    btnFertilizer.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    btnFertilizer.addEventListener("pointerup", function (e) { e.stopPropagation(); });
    btnFertilizer.onclick = function (e) { e.stopPropagation(); audio.unlock(); useFertilizer(); };
  }
  miniCounterEl.addEventListener("pointerdown", function (e) { if (e.button === 0) hostBeginDrag(); });

  btnMini.onclick     = function () { audio.playSfx("ui"); applyMiniModeUI(true, true); };
  btnPin.onclick      = function () { audio.playSfx("ui"); toggleAlwaysOnTop(false); };
  btnSettings.onclick = function () { sheets.open("settings", "all", true); };
  btnClose.onclick    = function () { audio.playSfx("ui"); hostHide(); };
  btnHeatDone.onclick = function () { audio.playSfx("ui"); clearHoverTip(); toggleHeatmap(true); };
  btnMiniExpand.onclick = function () { audio.playSfx("ui"); applyMiniModeUI(false, true); };
  btnMiniPin.onclick    = function () { audio.playSfx("ui"); toggleAlwaysOnTop(false); };
  btnMiniClose.onclick  = function () { audio.playSfx("ui"); hostHide(); };
  if (btnPaintShop) btnPaintShop.onclick = function () { exitPaintMode(); sheets.open("garden", "tiles"); };
  btnPaintDone.onclick  = function () { audio.playSfx("ui"); exitPaintMode(); };
  btnSheetClose.onclick = sheets.close;
  sheetBackdrop.addEventListener("click", function (e) { if (e.target === sheetBackdrop) sheets.close(); });

  if (btnWelcomeStart) btnWelcomeStart.onclick = function () { finishWelcomeCard(false); };
  if (btnHelloSkip) {
    btnHelloSkip.onclick = function () {
      state.onboardStep = "done";
      state.helloIdx = HELLO_SEQ.length;
      audio.playSfx("ui");
      syncOnboardingUI();
      updateHud(); scheduleSave();
    };
  }
  if (btnOnboardAction) {
    btnOnboardAction.onclick = function () {
      audio.playSfx("ui");
      if (onboardActionHandler) onboardActionHandler();
    };
  }
  btnOnboardSkip.onclick = function () {
    if (state.onboardStep !== "done") state.onboardStep = "done";
    else state.guideDismissed = true;
    audio.playSfx("ui");
    syncOnboardingUI();
    updateHud(); scheduleSave();
  };

  // Drag resize button diagonally OR click to step Small / Medium / Large
  (function () {
    let dragging = false, moved = false, startX = 0, startY = 0, startW = FULL_W, lastSent = 0;
    btnResize.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || state.miniMode) return;
      e.preventDefault(); e.stopPropagation();
      dragging = true; moved = false;
      startX = e.screenX; startY = e.screenY;
      startW = window.innerWidth || state.curWidth || FULL_W;
      try { btnResize.setPointerCapture(e.pointerId); } catch (_) {}
    });
    btnResize.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      const dx = e.screenX - startX, dy = e.screenY - startY;
      if (Math.hypot(dx, dy) >= 5) moved = true;
      if (!moved) return;
      const now = performance.now();
      if (now - lastSent < 22) return;
      lastSent = now;
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : Math.round(dy * ASPECT);
      hostSetSize(startW + delta, false);
    });
    function finishResize(e) {
      if (!dragging) return;
      dragging = false;
      try { btnResize.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!moved) {
        const presets = [{ w: 680, name: "小" }, { w: 860, name: "中" }, { w: 1060, name: "大" }];
        const curW = window.innerWidth || state.curWidth || FULL_W;
        const target = presets[curW < 760 ? 1 : (curW < 960 ? 2 : 0)];
        audio.playSfx("ui");
        hostSetSize(target.w, true);
        showToast("窗口尺寸 · " + target.name);
      }
      scheduleSave();
    }
    btnResize.addEventListener("pointerup", finishResize);
    btnResize.addEventListener("pointercancel", finishResize);
  })();

  let hostKeyActive = false;
  window.addEventListener("keydown", function (e) {
    if (e.repeat) return;
    audio.unlock();
    if (e.key === "Escape") {
      clearHoverTip();
      if (sheets.getActive()) sheets.close();
      else if (paintMode) exitPaintMode();
      else if (heatmapOn) toggleHeatmap(true);
      return;
    }
    // Once AtAt's native global key bridge is delivering events, skip DOM typing keydown to prevent double-fires
    if (hostKeyActive) return;
    const k = DATA.KEY_BY_CODE[e.code] || (DATA.EXTRA_CODE_TO_KEY[e.code] ? DATA.KEY_BY_ID[DATA.EXTRA_CODE_TO_KEY[e.code]] : null);
    if (k && !sheets.getActive()) {
      const now = performance.now();
      if (now - (lastHostKeyAt[k.id] || 0) < 180) return;
      if (now - (lastDomKeyAt[k.id] || 0) < 75) return;
      lastDomKeyAt[k.id] = now;
      handleKeyPulse(k.id, false, false);
    }
  });

  // ── 7) Real AtAt Host Bridge (window.atatWidget) & Boot ──
  function applyFullStateToUI(syncHostFrame, skipSave) {
    maybeAutoGraduateHello(true);
    world.setSunMood(state.sunMood || "morning");
    world.setCloudsVisible(state.showClouds);
    world.setDetailMode(state.detailMode);
    world.setHat(state.equippedHat);
    world.syncState(state);
    applyMiniModeUI(!!state.miniMode, !!(syncHostFrame && state.miniMode), !!skipSave);
    syncOnboardingUI();
    updateHud();
    audio.syncLoops();
  }

  if (host && typeof host.on === "function") {
    host.on("key", function (payload) {
      if (!payload || payload.down === false) return;
      if (payload.repeat || payload.isRepeat || payload.isARepeat) return;
      hostKeyActive = true;
      audio.unlock();
      const vk = payload.vk != null ? payload.vk : payload.keyCode;
      const k = DATA.KEY_BY_VK[vk] || (DATA.EXTRA_VK_TO_KEY[vk] ? DATA.KEY_BY_ID[DATA.EXTRA_VK_TO_KEY[vk]] : null);
      if (!k) return;
      const now = performance.now();
      if (now - (lastDomKeyAt[k.id] || 0) < 180) return;
      if (now - (lastHostKeyAt[k.id] || 0) < 75) return;
      lastHostKeyAt[k.id] = now;
      handleKeyPulse(k.id, false, false);
    });
    host.on("activity", function (snap) {
      if (!snap) return;
      const prevActive = aiSession.active;
      const prevCount = aiSession.count || 0;
      const nextActive = !!snap.active;
      const nextCount = snap.count || (nextActive ? 1 : 0);
      aiSession.active = nextActive;
      aiSession.count = nextCount;
      if (!nextActive) aiSession.workSecs = 0;
      world.setAiActive(aiSession.active);
      if (nextActive && (!prevActive || nextCount > prevCount)) {
        const gain = !prevActive ? Math.max(1, nextCount) : Math.max(1, nextCount - prevCount);
        grantAgentFertilizer(gain, "");
      } else {
        updateHud();
      }
    });
    host.on("lifecycle", function (info) {
      if (info && typeof info.alwaysOnTop === "boolean" && state.alwaysOnTop !== info.alwaysOnTop) {
        state.alwaysOnTop = info.alwaysOnTop;
        updateHud();
      }
    });
    if (typeof host.getStorage === "function") {
      Promise.resolve(host.getStorage(STORAGE_KEY)).then(function (raw) {
        hostStoragePending = false;
        if (!raw) return;
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!isPlainObj(parsed)) return;
        const hostPin = typeof host.alwaysOnTop === "boolean" ? host.alwaysOnTop : parsed.alwaysOnTop;
        state = mergeSavedState(parsed);
        if (typeof hostPin === "boolean") state.alwaysOnTop = hostPin;
        applyFullStateToUI(true, true);
      }).catch(function () { hostStoragePending = false; });
    } else {
      hostStoragePending = false;
    }
    if (typeof host.ready === "function") host.ready();
  }

  function syncViewport() {
    if (!state.miniMode && window.innerWidth >= 560) state.curWidth = window.innerWidth;
    world.resize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener("resize", syncViewport);

  applyFullStateToUI(false, true);
  syncViewport();

  // Compact QA / verification handle
  window.__orbCoveDebug = {
    getState: function () { return state; },
    getAudioStats: audio.getDebugStats,
    pulseKey: function (kid, isAi) { handleKeyPulse(kid || "H", !!isAi, false); },
    pulseSprinkler: function (kid) { handleKeyPulse(kid || "H", false, true); },
    setSunMood: function (m) { state.sunMood = m === "golden" ? "golden" : "morning"; world.setSunMood(state.sunMood); updateHud(); },
    setMini: function (m) { applyMiniModeUI(!!m, false); },
    setAi: function (on) { aiSession.active = !!on; world.setAiActive(!!on); updateHud(); },
    setDetail: function (on) { state.detailMode = !!on; world.setDetailMode(!!on); updateHud(); },
    openSheet: function (w, s) { sheets.open(w, s); },
    closeSheet: function () { sheets.close(); },
    enterPaint: function (kind, id) { enterPaintMode(kind || "swap", id || ""); },
    exitPaint: function () { exitPaintMode(); },
    resetFresh: resetGardenFresh,
    setDraft: sheets.setDraftForDebug,
    pokeOrb: function () { world.pokeOrb(); },
    tick: function (dt) { world.tick(dt || 0.0416); },
    skipOnboard: function () { state.onboardStep = "done"; syncOnboardingUI(); updateHud(); },
    finishWelcome: finishWelcomeCard,
    showTipAt: function (kid) {
      const r = world.getKeyRect(kid || "E");
      if (!r) return;
      hoverTip.innerHTML = formatHoverTipHtml({ kind: "key", keyId: kid || "E" });
      hoverTip.style.left = Math.round(r.cx) + "px";
      hoverTip.style.top = Math.round(r.y) + "px";
      hoverTip.hidden = false;
    },
    toggleHeat: function () { toggleHeatmap(true); },
    togglePin: function () { toggleAlwaysOnTop(true); },
    grantFertilizer: function (n) { grantAgentFertilizer(n || 3, ""); },
    useFertilizer: useFertilizer,
  };
})();
