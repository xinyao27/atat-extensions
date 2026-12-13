/* Orb Bloom (花风湾) — Desktop Widget State, Gameplay Loop & AtAt Host Bridge */
(function () {
  const DATA = window.ORB_COVE_DATA;
  const host = window.atatWidget || null;
  const FULL_W = 860, FULL_H = 378, MINI_W = 288, MINI_H = 96;
  const ASPECT = FULL_W / FULL_H;
  const STORAGE_KEY = "orb_bloom_v2_state";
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
  const btnPaintDone = $("btn-paint-done");
  const heatBanner = $("heat-banner");
  const heatStatsEl = $("heat-stats");
  const btnHeatDone = $("btn-heat-done");
  const onboardPill = $("onboard-pill");
  const onboardText = $("onboard-text");
  const onboardDots = $("onboard-dots");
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

  // ── 1) Persistent Garden State ──
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function createStarterPlots(soils) {
    const plots = {};
    const stagePattern = [3, 3, 3, 2, 3, 3, 3, 2];
    DATA.KEYBOARD_LAYOUT.forEach(function (k, idx) {
      const sid = soils[k.id] || "ivory";
      const sdef = DATA.SOILS[sid];
      if (!sdef || !sdef.plantable) return;
      const fl = DATA.pickFlowerForKey(k.id, sid, 0);
      if (!fl) return;
      const stg = stagePattern[(idx + k.r * 3) % stagePattern.length];
      plots[k.id] = {
        flowerId: fl.id,
        stage: stg,
        hits: 0,
        dew: stg === 3 && (k.id === "H" || k.id === "E" || k.id === "U"),
        salt: 0,
      };
    });
    return plots;
  }

  function defaultState() {
    const soils = Object.assign({}, DATA.STARTER_SOILS);
    return {
      coins: 180,
      totalKeyPresses: 0,
      dailyKeyPresses: 0,
      todayDate: todayKey(),
      totalHarvests: 6,
      totalBouquets: 0,
      soils: soils,
      plots: createStarterPlots(soils),
      buildings: { GRAVE: "lantern", BKSP: "arch" },
      unlockedSoils: { rose: true, honey: true, indigo: true, ivory: true, path: true, star: false, pond: false },
      unlockedWraps: { kraft: true, linen: false, silk: false, vase: false },
      ownedHats: { none: true },
      equippedHat: "none",
      basket: [
        { uid: "st1", flowerId: "hydrangea", dew: false },
        { uid: "st2", flowerId: "lavender",  dew: false },
        { uid: "st3", flowerId: "lily",      dew: true  },
        { uid: "st4", flowerId: "tulip",     dew: false },
        { uid: "st5", flowerId: "chamomile", dew: false },
        { uid: "st6", flowerId: "peony",     dew: false },
      ],
      selectedWrap: "kraft",
      gallery: [],
      codexFlowers: { tulip: 2, peony: 1, chamomile: 1, hydrangea: 2, lavender: 1, lily: 1 },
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
      onboardDone: false,
      onboardHits: 0,
      audio: { muted: false, music: 0.0, ambience: 0.22, sfx: 0.45, keyTap: 0.0 },
      curWidth: FULL_W,
    };
  }

  function mergeSavedState(saved) {
    const base = defaultState();
    if (!saved || typeof saved !== "object") return base;
    const st = Object.assign(base, saved);
    st.soils = Object.assign({}, base.soils, saved.soils || {});
    st.plots = Object.assign({}, base.plots, saved.plots || {});
    st.buildings = Object.assign({}, saved.buildings || base.buildings);
    st.unlockedSoils = Object.assign({}, base.unlockedSoils, saved.unlockedSoils || {});
    st.unlockedWraps = Object.assign({}, base.unlockedWraps, saved.unlockedWraps || {});
    st.ownedHats = Object.assign({}, base.ownedHats, saved.ownedHats || {});
    st.audio = Object.assign({}, base.audio, saved.audio || {});
    st.codexFlowers = Object.assign({}, base.codexFlowers, saved.codexFlowers || {});
    st.codexRecipes = Object.assign({}, saved.codexRecipes || {});
    st.keyPresses = Object.assign({}, saved.keyPresses || {});
    st.basket = Array.isArray(saved.basket) ? saved.basket : base.basket;
    st.gallery = Array.isArray(saved.gallery) ? saved.gallery : [];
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
  function scheduleSave() {
    if (saveTimer) return;
    saveTimer = setTimeout(function () {
      saveTimer = null;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
      if (host && typeof host.setStorage === "function") {
        host.setStorage(STORAGE_KEY, state).catch(function () {});
      }
    }, 350);
  }

  // ── 2) Core Subsystems (3D World, Audio, Popover Sheets) ──
  const world = window.createIslandWorld3D(canvas, fxLayer);
  const audio = window.createBloomAudio(function () { return state; });

  let paintMode = null;
  let heatmapOn = false;
  let isBrushDragging = false;
  let lastPaintedKey = "";
  let lastHostKeyAt = {};
  let aiSession = { active: false, count: 0, workSecs: 0 };
  let miniBloomTimer = null;
  let onboardOfferOpen = false;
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

  function applyGardenPreset(presetId) {
    const pr = DATA.GARDEN_PRESETS.find(function (x) { return x.id === presetId; });
    if (!pr) return false;
    state.activePreset = pr.id;
    state.soils = Object.assign({}, pr.soils);
    const nextBldgs = {};
    Object.keys(state.buildings).forEach(function (bk) {
      if (state.soils[bk] === "path") nextBldgs[bk] = state.buildings[bk];
    });
    state.buildings = nextBldgs;
    state.plots = createStarterPlots(state.soils);
    Object.keys(state.buildings).forEach(function (bk) { delete state.plots[bk]; });
    world.syncState(state);
    scheduleSave();
    return true;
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
    applyGardenPreset: applyGardenPreset,
    enterPaintMode: enterPaintMode,
    toggleAlwaysOnTop: toggleAlwaysOnTop,
    toggleKeyLetters: toggleKeyLetters,
    toggleHeatmap: toggleHeatmap,
    updateHud: updateHud,
    scheduleSave: scheduleSave,
    onBeforeOpen: function () { exitPaintMode(); clearHoverTip(); },
  });

  // ── 3) Core Flower Growth & Harvest Loop ──
  function resetPlotForKey(kid, keepSprout) {
    const sid = state.soils[kid] || "ivory";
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

  function advancePlot(kid, isAi) {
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
      for (let c = 0; c < qty; c++) {
        if (state.basket.length < 48) {
          state.basket.push({
            uid: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            flowerId: fl.id,
            dew: !!plot.dew,
          });
        } else {
          state.coins += Math.round(fl.price * (plot.dew ? 2.1 : 1.0));
        }
      }
      state.totalHarvests = (state.totalHarvests || 0) + qty;
      state.codexFlowers[fl.id] = (state.codexFlowers[fl.id] || 0) + qty;

      const shortFl = DATA.shortFlowerName(fl);
      const lbl = plot.dew ? ("晨露·" + shortFl + " ×2 · 入篮") : ("+" + qty + " " + shortFl + " · 入篮");
      world.celebrateHarvest(kid, fl, !!plot.dew, lbl);
      showMiniBloom(fl, !!plot.dew, qty);
      audio.playSfx(isAi ? "ai" : "bloom");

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
        audio.playSfx(isAi ? "ai" : "bloom");
      }
      world.syncState(state);
    }
  }

  function handleKeyPulse(kid, isAi, isSprinkler) {
    if (!kid || !DATA.KEY_BY_ID[kid]) return;
    if (!isAi && !isSprinkler) {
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
      advanceOnboarding();
    }

    world.pressKey(kid, !!isAi);

    const sid = state.soils[kid] || "ivory";
    const sdef = DATA.SOILS[sid];
    if (sdef && sdef.plantable && !state.buildings[kid]) {
      advancePlot(kid, isAi);
    } else if (!isAi && !isSprinkler) {
      const cands = DATA.KEYBOARD_LAYOUT.filter(function (k) {
        const s = DATA.SOILS[state.soils[k.id]];
        return s && s.plantable && !state.buildings[k.id];
      });
      if (cands.length) {
        const pick = cands[Math.floor(Math.random() * cands.length)];
        world.splashWaterToKey(pick.id);
        advancePlot(pick.id, false);
      }
    }

    if (heatmapOn) world.syncState(state);
    updateHud();
    scheduleSave();
  }

  // ── 4) Onboarding, Mini Bloom Toast & Background Automation ──
  function syncOnboardingUI() {
    if ((state.onboardDone && !onboardOfferOpen) || state.miniMode) {
      onboardPill.hidden = true;
      return;
    }
    onboardPill.hidden = false;
    const dots = onboardDots.querySelectorAll(".ob-dot");
    for (let i = 0; i < dots.length; i++) dots[i].classList.toggle("done", i < state.onboardHits);
  }

  function advanceOnboarding() {
    if (state.onboardDone) return;
    state.onboardHits = Math.min(3, (state.onboardHits || 0) + 1);
    syncOnboardingUI();
    if (state.onboardHits >= 3) {
      state.onboardDone = true;
      onboardOfferOpen = true;
      onboardText.textContent = "已采入花篮";
      onboardDots.style.display = "none";
      btnOnboardAction.hidden = false;
      btnOnboardSkip.textContent = "稍后";
      updateHud();
      scheduleSave();
    }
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
    state.fertilizer -= 1;
    let bloomed = 0;
    DATA.KEYBOARD_LAYOUT.forEach(function (k) {
      const plot = state.plots[k.id];
      if (!plot || state.buildings[k.id]) return;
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
    showToast(bloomed > 0 ? ("已撒肥！催开 " + bloomed + " 朵花，60 秒生长加倍") : "已撒肥！60 秒全田生长加倍");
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
    rootEl.classList.toggle("hud-pinned", !!(sheets.getActive() || paintMode || heatmapOn || onboardOfferOpen));
  }

  function applyMiniModeUI(mini, notifyHost) {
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
    scheduleSave();
  }

  function enterPaintMode(kind, id) {
    sheets.close();
    heatmapOn = false;
    world.setHeatmap(false);
    paintMode = { kind: kind, id: id };
    world.setPaintMode(paintMode);
    renderPaintBanner();
    paintBanner.hidden = false;
    updateHud();
  }

  function exitPaintMode() {
    paintMode = null;
    world.setPaintMode(null);
    paintBanner.hidden = true;
    hoverTip.hidden = true;
    updateHud();
  }

  function renderPaintBanner() {
    if (!paintMode) return;
    if (paintMode.kind === "soil") {
      paintSwatches.innerHTML = DATA.SOIL_ORDER.map(function (sid) {
        const s = DATA.SOILS[sid];
        const unlocked = !!state.unlockedSoils[sid];
        const cls = "paint-swatch-btn" + (paintMode.id === sid ? " active" : "") + (unlocked ? "" : " locked");
        const tip = unlocked ? (s.name + "：" + s.desc) : (s.name + "（" + s.price + " 金在花田解锁）");
        return '<button class="' + cls + '" data-soil="' + sid + '" title="' + tip + '">' +
          '<i class="swatch-dot" style="background:' + s.swatch + '"></i>' + (s.shortName || s.name) +
          (unlocked ? '' : LOCK_SVG) +
          '</button>';
      }).join("");
      paintSwatches.querySelectorAll("button").forEach(function (b) {
        b.onclick = function () {
          const sid = b.dataset.soil;
          if (!state.unlockedSoils[sid]) {
            const s = DATA.SOILS[sid];
            showToast(s.shortName + "需在「花田」解锁（" + s.price + " 金）");
            return;
          }
          paintMode.id = sid;
          world.setPaintMode(paintMode);
          renderPaintBanner();
          audio.playSfx("ui");
        };
      });
      paintText.textContent = "拖拽刷色";
    } else {
      const bdef = DATA.BLDG_BY_ID[paintMode.id];
      paintSwatches.innerHTML = "";
      paintText.textContent = bdef ? ("点击放置 · " + bdef.name) : "放置建筑";
    }
  }

  function applyPaintAtKey(kid, isDrag) {
    if (!paintMode || !kid) return;
    if (paintMode.kind === "soil") {
      if (kid === "SPACE" && paintMode.id !== "path" && paintMode.id !== "pond") {
        if (!isDrag) showToast("空格键留给 ORB 散步，可切石板路或小水池");
        return;
      }
      if (!state.unlockedSoils[paintMode.id]) return;
      if (state.soils[kid] === paintMode.id && !state.buildings[kid]) return;
      state.soils[kid] = paintMode.id;
      state.activePreset = "";
      if (paintMode.id !== "path" && state.buildings[kid]) delete state.buildings[kid];
      resetPlotForKey(kid, true);
      if (state.plots[kid]) state.plots[kid].stage = 2;
      audio.playSfx("plant");
      world.pressKey(kid, false);
      world.syncState(state);
      scheduleSave();
      return;
    }

    const bdef = DATA.BLDG_BY_ID[paintMode.id];
    if (!bdef) return;
    if (kid === "SPACE") { showToast("空格键不能放建筑"); return; }
    if (state.buildings[kid] === bdef.id) {
      delete state.buildings[kid];
      state.coins += Math.round(bdef.price * 0.5);
      audio.playSfx("ui");
      world.syncState(state);
      updateHud(); scheduleSave();
      showToast("已收回 " + bdef.name);
      return;
    }
    if (state.soils[kid] !== "path") state.soils[kid] = "path";
    if (countTotalBuilding(bdef.id) >= bdef.max) { showToast(bdef.name + "上限 " + bdef.max + " 座"); return; }
    if (state.coins < bdef.price) { showToast("还差 " + (bdef.price - state.coins) + " 金"); return; }
    state.coins -= bdef.price;
    state.buildings[kid] = bdef.id;
    delete state.plots[kid];
    audio.playSfx("plant");
    world.popCoins(kid, bdef.name);
    world.syncState(state);
    updateHud(); scheduleSave(); exitPaintMode();
    showToast("已放置 " + bdef.name);
  }

  // ── 6) Pointer, Hover Tooltips, Resize & Keyboard Input ──
  let pointerDownInfo = null;
  let lastWheelAt = 0;

  function formatHoverTipHtml(hit) {
    if (!hit) return "";
    if (hit.kind === "orb") return 'ORB<span class="tip-sub">互动</span>';
    if (hit.kind === "landmark") {
      if (hit.landmark === "bouquet") return '花篮 · ' + state.basket.length + ' 枝<span class="tip-sub">点开扎花束</span>';
      if (hit.landmark === "shop") return '花摊与风车<span class="tip-sub">花田与刷色</span>';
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
      if (bldg) return bldg.name + (paintMode && paintMode.kind === "building" && paintMode.id === bldg.id ? '<span class="tip-sub">再点收回</span>' : '');
      const sdef = DATA.SOILS[state.soils[hit.keyId] || "ivory"];
      if (paintMode) return keyLbl + ' · ' + (sdef ? sdef.shortName : "");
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

    if (isBrushDragging && paintMode && paintMode.kind === "soil" && hit.kind === "key" && hit.keyId && hit.keyId !== lastPaintedKey) {
      lastPaintedKey = hit.keyId;
      applyPaintAtKey(hit.keyId, true);
    }

    const tipHtml = formatHoverTipHtml(hit);
    const tKey = hit.kind + ":" + (hit.keyId || hit.landmark || "");
    if (tipHtml && !isBrushDragging) {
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
    isBrushDragging = false;
    lastPaintedKey = "";
    clearHoverTip();
    world.setHover(null);
  });

  canvas.addEventListener("pointerdown", function (e) {
    audio.unlock();
    if (e.button !== 0 || sheets.getActive()) return;
    clearHoverTip();
    const hit = world.hitTest(e.clientX, e.clientY);
    pointerDownInfo = { x: e.clientX, y: e.clientY, hit: hit };
    if (paintMode && paintMode.kind === "soil" && hit.kind === "key" && hit.keyId) {
      isBrushDragging = true;
      lastPaintedKey = hit.keyId;
      applyPaintAtKey(hit.keyId, false);
      return;
    }
    if ((hit.kind === "rim" || hit.kind === "mini_drag" || hit.kind === "empty") && !paintMode) hostBeginDrag();
  });

  window.addEventListener("pointerup", function () { isBrushDragging = false; lastPaintedKey = ""; });

  canvas.addEventListener("pointerup", function (e) {
    if (!pointerDownInfo) return;
    const dx = e.clientX - pointerDownInfo.x, dy = e.clientY - pointerDownInfo.y;
    const hit = pointerDownInfo.hit;
    pointerDownInfo = null;
    if (paintMode && paintMode.kind === "soil") return;
    if (Math.hypot(dx, dy) > 8) return;

    if (hit.kind === "mini") {
      if (hit.target === "orb") { world.pokeOrb(); audio.playSfx("ui"); }
      else if (hit.target === "bouquet") { applyMiniModeUI(false, true); sheets.open("bouquet", "compose"); }
      return;
    }
    if (hit.kind === "orb") { world.pokeOrb(); audio.playSfx("ui"); return; }
    if (hit.kind === "landmark") {
      if (hit.landmark === "bouquet") sheets.open("bouquet", "compose");
      else if (hit.landmark === "shop") sheets.open("garden", "styles");
      else if (hit.landmark === "codex") sheets.open("codex", "flowers");
      return;
    }
    if (hit.kind === "key" && hit.keyId) {
      if (paintMode) applyPaintAtKey(hit.keyId, false);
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

  coinDock.addEventListener("pointerdown", function (e) { if (e.button === 0) hostBeginDrag(); });
  if (btnFertilizer) {
    btnFertilizer.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    btnFertilizer.onclick = function (e) { e.stopPropagation(); audio.unlock(); useFertilizer(); };
  }
  miniCounterEl.addEventListener("pointerdown", function (e) { if (e.button === 0) hostBeginDrag(); });

  btnMini.onclick     = function () { audio.playSfx("ui"); applyMiniModeUI(true, true); };
  btnPin.onclick      = function () { audio.playSfx("ui"); toggleAlwaysOnTop(false); };
  btnSettings.onclick = function () { sheets.open("settings", "all", true); };
  btnClose.onclick    = function () { audio.playSfx("ui"); hostHide(); };
  btnHeatDone.onclick = function () { audio.playSfx("ui"); toggleHeatmap(true); };
  btnMiniExpand.onclick = function () { audio.playSfx("ui"); applyMiniModeUI(false, true); };
  btnMiniPin.onclick    = function () { audio.playSfx("ui"); toggleAlwaysOnTop(false); };
  btnMiniClose.onclick  = function () { audio.playSfx("ui"); hostHide(); };
  btnPaintDone.onclick  = function () { audio.playSfx("ui"); exitPaintMode(); };
  btnSheetClose.onclick = sheets.close;
  sheetBackdrop.addEventListener("click", function (e) { if (e.target === sheetBackdrop) sheets.close(); });

  btnOnboardAction.onclick = function () {
    onboardOfferOpen = false;
    onboardPill.hidden = true;
    sheets.open("bouquet", "compose");
  };
  btnOnboardSkip.onclick = function () {
    state.onboardDone = true;
    onboardOfferOpen = false;
    onboardPill.hidden = true;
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

  window.addEventListener("keydown", function (e) {
    audio.unlock();
    if (e.key === "Escape") {
      clearHoverTip();
      if (sheets.getActive()) sheets.close();
      else if (paintMode) exitPaintMode();
      else if (heatmapOn) toggleHeatmap(true);
      return;
    }
    const k = DATA.KEY_BY_CODE[e.code] || (DATA.EXTRA_CODE_TO_KEY[e.code] ? DATA.KEY_BY_ID[DATA.EXTRA_CODE_TO_KEY[e.code]] : null);
    if (k && !sheets.getActive()) {
      if (performance.now() - (lastHostKeyAt[k.id] || 0) < 55) return;
      handleKeyPulse(k.id, false, false);
    }
  });

  // ── 7) Real AtAt Host Bridge (window.atatWidget) & Boot ──
  function applyFullStateToUI(syncHostFrame) {
    world.setSunMood(state.sunMood || "morning");
    world.setCloudsVisible(state.showClouds);
    world.setDetailMode(state.detailMode);
    world.setHat(state.equippedHat);
    world.syncState(state);
    applyMiniModeUI(!!state.miniMode, !!(syncHostFrame && state.miniMode));
    syncOnboardingUI();
    updateHud();
    audio.syncLoops();
  }

  if (host && typeof host.on === "function") {
    host.on("key", function (payload) {
      if (!payload || payload.down === false) return;
      const vk = payload.vk != null ? payload.vk : payload.keyCode;
      const k = DATA.KEY_BY_VK[vk] || (DATA.EXTRA_VK_TO_KEY[vk] ? DATA.KEY_BY_ID[DATA.EXTRA_VK_TO_KEY[vk]] : null);
      if (!k) return;
      lastHostKeyAt[k.id] = performance.now();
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
      host.getStorage(STORAGE_KEY).then(function (raw) {
        if (!raw) return;
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!parsed || typeof parsed !== "object") return;
        const hostPin = typeof host.alwaysOnTop === "boolean" ? host.alwaysOnTop : parsed.alwaysOnTop;
        state = mergeSavedState(parsed);
        if (typeof hostPin === "boolean") state.alwaysOnTop = hostPin;
        applyFullStateToUI(true);
      }).catch(function () {});
    }
    if (typeof host.ready === "function") host.ready();
  }

  function syncViewport() {
    if (!state.miniMode && window.innerWidth >= 560) state.curWidth = window.innerWidth;
    world.resize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener("resize", syncViewport);

  applyFullStateToUI();
  syncViewport();

  // Compact QA / verification handle
  window.__orbCoveDebug = {
    getState: function () { return state; },
    pulseKey: function (kid, isAi) { handleKeyPulse(kid || "H", !!isAi, false); },
    setSunMood: function (m) { state.sunMood = m === "golden" ? "golden" : "morning"; world.setSunMood(state.sunMood); updateHud(); },
    setMini: function (m) { applyMiniModeUI(!!m, false); },
    setAi: function (on) { aiSession.active = !!on; world.setAiActive(!!on); updateHud(); },
    setDetail: function (on) { state.detailMode = !!on; world.setDetailMode(!!on); updateHud(); },
    openSheet: function (w, s) { sheets.open(w, s); },
    closeSheet: function () { sheets.close(); },
    enterPaint: function (sid) { enterPaintMode("soil", sid || "rose"); },
    exitPaint: function () { exitPaintMode(); },
    applyPreset: applyGardenPreset,
    setDraft: sheets.setDraftForDebug,
    pokeOrb: function () { world.pokeOrb(); },
    tick: function (dt) { world.tick(dt || 0.0416); },
    skipOnboard: function () { state.onboardDone = true; onboardOfferOpen = false; onboardPill.hidden = true; updateHud(); },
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
