/* Orb Bloom (花风湾) — Focus-Walk 3D Botanical Keyboard Garden & Bouquet Studio
 * - Authentic AtAt Liquid Glass UI, 60-key Focus-Walk 3D garden, Pixar 14-clip ORB
 * - Color-coded soil beds -> matching 3D flowers -> free custom bouquet crafting & 12 signature recipes
 * - Keyboard-Farm-inspired UX: 5s interactive onboarding, 4-channel independent audio, Mini 3-key strip,
 *   scroll-wheel zoom, zero default hover clutter + opt-in Detail View (`i`), inline top paint palette
 */
(function () {
  const DATA = window.ORB_COVE_DATA;
  const host = window.atatWidget || null;
  const FULL_W = 860, FULL_H = 378, MINI_W = 288, MINI_H = 96;
  const ASPECT = FULL_W / FULL_H;
  const STORAGE_KEY = "orb_bloom_v2_state";

  // ── DOM References ──
  const rootEl = document.getElementById("root");
  const canvas = document.getElementById("world-canvas");
  const fxLayer = document.getElementById("fx-layer");
  const miniDock = document.getElementById("mini-dock");
  const miniCounterEl = document.getElementById("mini-counter");
  const miniCounterValEl = document.getElementById("mini-counter-val");
  const miniAiDotEl = document.getElementById("mini-ai-dot");
  const miniBloomEl = document.getElementById("mini-bloom");

  const coinDock = document.getElementById("coin-dock");
  const hudCoinsEl = document.getElementById("hud-coins");
  const hudAiEl = document.getElementById("hud-ai");
  const btnMini = document.getElementById("btn-mini");
  const btnPin = document.getElementById("btn-pin");
  const btnResize = document.getElementById("btn-resize");
  const btnSettings = document.getElementById("btn-settings");
  const btnClose = document.getElementById("btn-close");

  const paintBanner = document.getElementById("paint-banner");
  const paintSwatches = document.getElementById("paint-swatches");
  const paintText = document.getElementById("paint-text");
  const btnPaintDone = document.getElementById("btn-paint-done");
  const heatBanner = document.getElementById("heat-banner");
  const heatStatsEl = document.getElementById("heat-stats");
  const btnHeatDone = document.getElementById("btn-heat-done");

  const onboardPill = document.getElementById("onboard-pill");
  const onboardText = document.getElementById("onboard-text");
  const onboardDots = document.getElementById("onboard-dots");
  const btnOnboardAction = document.getElementById("btn-onboard-action");
  const btnOnboardSkip = document.getElementById("btn-onboard-skip");

  const miniControls = document.getElementById("mini-controls");
  const btnMiniExpand = document.getElementById("btn-mini-expand");
  const btnMiniPin = document.getElementById("btn-mini-pin");
  const btnMiniClose = document.getElementById("btn-mini-close");
  const hoverTip = document.getElementById("hover-tip");
  const toastEl = document.getElementById("toast");

  const sheetBackdrop = document.getElementById("sheet-backdrop");
  const sheetEl = document.getElementById("sheet");
  const sheetTitle = document.getElementById("sheet-title");
  const sheetSub = document.getElementById("sheet-sub");
  const sheetTabs = document.getElementById("sheet-tabs");
  const sheetBody = document.getElementById("sheet-body");
  const btnSheetClose = document.getElementById("btn-sheet-close");

  // ── 4-Channel Independent Audio Engine (Real AtAt & Nature Audio, Zero Synthesis!) ──
  const sfxCache = {};
  let bgmEl = null, bgmKey = "";
  let ambEl = null, ambKey = "";
  let lastKeySfxAt = 0, lastBloomSfxAt = 0, keyVarIdx = 0, bloomVarIdx = 0;

  function playClip(file, vol, rateJitter) {
    if (!state || state.audio.muted || vol <= 0.005) return;
    try {
      let base = sfxCache[file];
      if (!base) {
        base = new Audio("assets/audio/" + file);
        sfxCache[file] = base;
      }
      const cl = base.cloneNode();
      cl.volume = Math.max(0, Math.min(1, vol));
      if (rateJitter && cl.playbackRate != null) {
        cl.playbackRate = 1 + (Math.random() - 0.5) * rateJitter;
      }
      cl.play().catch(function () {});
    } catch (_) {}
  }

  function playSfx(kind) {
    if (!state || state.audio.muted) return;
    const now = performance.now();
    if (kind === "key") {
      if (state.audio.keyTap <= 0.005 || now - lastKeySfxAt < 65) return;
      lastKeySfxAt = now;
      keyVarIdx = (keyVarIdx + 1) % 3;
      playClip("sfx_key_" + (keyVarIdx + 1) + ".m4a", state.audio.keyTap * 0.42, 0.08);
    } else if (kind === "bloom") {
      if (state.audio.sfx <= 0.005 || now - lastBloomSfxAt < 180) return;
      lastBloomSfxAt = now;
      bloomVarIdx = (bloomVarIdx + 1) % 3;
      playClip("sfx_bloom_" + (bloomVarIdx + 1) + ".m4a", state.audio.sfx * 0.46, 0.06);
    } else if (kind === "bouquet") {
      playClip("sfx_bouquet.m4a", state.audio.sfx * 0.56, 0.02);
    } else if (kind === "recipe") {
      playClip("sfx_recipe.m4a", state.audio.sfx * 0.62, 0.0);
    } else if (kind === "plant") {
      playClip("sfx_plant.m4a", state.audio.sfx * 0.48, 0.04);
    } else if (kind === "ai") {
      playClip("sfx_ai_water.m4a", state.audio.sfx * 0.34, 0.06);
    } else if (kind === "ui") {
      playClip("sfx_ui.m4a", state.audio.sfx * 0.32, 0.04);
    }
  }

  function syncAudioLoops() {
    const a = state.audio;
    const wantBgmFile = "bgm_morning.m4a";
    const wantAmbFile = "amb_morning.m4a";

    // BGM channel
    if (!a.muted && a.music > 0.005) {
      if (!bgmEl || bgmKey !== wantBgmFile) {
        if (bgmEl) { try { bgmEl.pause(); } catch (_) {} }
        bgmEl = new Audio("assets/audio/" + wantBgmFile);
        bgmEl.loop = true;
        bgmKey = wantBgmFile;
      }
      bgmEl.volume = a.music * 0.28;
      bgmEl.play().catch(function () {});
    } else if (bgmEl) {
      bgmEl.pause();
    }

    // Ambience channel
    if (!a.muted && a.ambience > 0.005) {
      if (!ambEl || ambKey !== wantAmbFile) {
        if (ambEl) { try { ambEl.pause(); } catch (_) {} }
        ambEl = new Audio("assets/audio/" + wantAmbFile);
        ambEl.loop = true;
        ambKey = wantAmbFile;
      }
      ambEl.volume = a.ambience * 0.30;
      ambEl.play().catch(function () {});
    } else if (ambEl) {
      ambEl.pause();
    }
  }

  // ── Persistent Garden State ──
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function createStarterPlots(soils) {
    const plots = {};
    DATA.KEYBOARD_LAYOUT.forEach(function (k, idx) {
      const sid = soils[k.id] || "ivory";
      const sdef = DATA.SOILS[sid];
      if (!sdef || !sdef.plantable) return;
      const fl = DATA.pickFlowerForKey(k.id, sid, 0);
      if (!fl) return;
      // Lush sunlit flower field: 75% blooming + 25% colorful buds so plants fill the scene on frame 1!
      const stagePattern = [3, 3, 3, 2, 3, 3, 3, 2];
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
      buildings: {
        GRAVE: "lantern",
        BKSP: "arch",
      },
      unlockedSoils: { rose: true, honey: true, indigo: true, ivory: true, path: true, star: false, pond: false },
      unlockedWraps: { kraft: true, linen: false, silk: false, vase: false },
      ownedHats: { none: true },
      equippedHat: "none",
      // Starter basket with 6 freshly picked stems so player can immediately play Bouquet Studio!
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
      sunMood: "morning",
      alwaysOnTop: false,
      wheelZoom: true,
      showClouds: true,
      detailMode: false,
      miniMode: false,
      onboardDone: false,
      onboardHits: 0,
      audio: { muted: false, music: 0.0, ambience: 0.22, sfx: 0.45, keyTap: 0.0 },
      weather: { kind: "clear", temp: null, city: "" },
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
    }
    return st;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return mergeSavedState(JSON.parse(raw));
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

  // ── Create 3D Focus-Walk Botanical World ──
  const world = window.createIslandWorld3D(canvas, fxLayer);
  let activeSheet = null; // "bouquet" | "garden" | "codex" | "settings"
  let activeSubTab = "";
  let paintMode = null;   // { kind: "soil"|"building", id: string }
  let heatmapOn = false;
  let bouquetDraftUids = []; // up to 5 basket uids currently arranged in Bouquet Studio!
  let previewWrapId = state.selectedWrap || "kraft";
  let lastAddedStemUid = "";
  let bqBusy = false;
  let selectedCodexFlowerId = "tulip";
  let audioUnlocked = false;
  let isBrushDragging = false;
  let lastPaintedKey = "";
  let lastSoilBrushId = "rose";
  let lastHostKeyAt = {};
  let aiSession = { active: false, count: 0 };
  let miniBloomTimer = null;
  let onboardOfferOpen = false;
  let hoverDelayTimer = null;
  let hoverTargetKey = "";
  let toastTimer = null;

  function unlockAudioOnce() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    syncAudioLoops();
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2200);
  }

  function flyCoinsToHud(count) {
    const startX = window.innerWidth * 0.5;
    const startY = window.innerHeight * 0.55;
    const targetRect = hudCoinsEl.getBoundingClientRect();
    const tx = targetRect.width ? (targetRect.left + targetRect.width * 0.5) : window.innerWidth * 0.35;
    const ty = targetRect.height ? (targetRect.top + targetRect.height * 0.5) : 26;
    for (let i = 0; i < (count || 5); i++) {
      const c = document.createElement("div");
      c.className = "fx-coin-fly";
      const ox = (Math.random() - 0.5) * 44;
      const oy = (Math.random() - 0.5) * 28;
      c.style.left = (startX + ox) + "px";
      c.style.top = (startY + oy) + "px";
      fxLayer.appendChild(c);
      setTimeout(function () {
        c.style.transform = "translate(" + (tx - startX - ox) + "px, " + (ty - startY - oy) + "px) scale(0.65)";
        c.style.opacity = "0";
      }, 30 + i * 45);
      setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 700 + i * 45);
    }
  }

  // ── Neighbor Buff Helpers ──
  function countNeighborBuilding(kid, bldgId) {
    const nbrs = DATA.NEIGHBORS[kid] || [];
    let n = 0;
    for (let i = 0; i < nbrs.length; i++) {
      if (state.buildings[nbrs[i]] === bldgId) n++;
    }
    return n;
  }
  function countNeighborSoil(kid, soilId) {
    const nbrs = DATA.NEIGHBORS[kid] || [];
    let n = 0;
    for (let i = 0; i < nbrs.length; i++) {
      if (state.soils[nbrs[i]] === soilId) n++;
    }
    return n;
  }
  function countTotalBuilding(bldgId) {
    let n = 0;
    Object.keys(state.buildings).forEach(function (k) { if (state.buildings[k] === bldgId) n++; });
    return n;
  }

  function resetPlotForKey(kid, keepSprout) {
    const sid = state.soils[kid] || "ivory";
    const sdef = DATA.SOILS[sid];
    if (!sdef || !sdef.plantable || state.buildings[kid]) {
      delete state.plots[kid];
      return;
    }
    const prev = state.plots[kid];
    const nextSalt = prev ? ((prev.salt || 0) + 1) : 0;
    const fl = DATA.pickFlowerForKey(kid, sid, nextSalt);
    if (!fl) return;
    state.plots[kid] = {
      flowerId: fl.id,
      stage: keepSprout ? 1 : 0,
      hits: 0,
      dew: false,
      salt: nextSalt,
    };
  }

  // ── Core Flower Growth & Harvest Loop (Driven by Real Keystrokes / Sprinklers / AI ORB!) ──
  function handleKeyPulse(kid, isAi, isSprinkler) {
    if (!DATA.KEY_BY_ID[kid]) return;

    if (!isAi && !isSprinkler) {
      state.totalKeyPresses = (state.totalKeyPresses || 0) + 1;
      state.dailyKeyPresses = (state.dailyKeyPresses || 0) + 1;
      state.keyPresses[kid] = (state.keyPresses[kid] || 0) + 1;
      if (state.keyPresses[kid] > (state.maxKeyHeat || 1)) state.maxKeyHeat = state.keyPresses[kid];
      playSfx("key");
      advanceOnboarding();
    }

    world.pressKey(kid, isAi || isSprinkler);
    if (heatmapOn) world.syncState(state);

    const sid = state.soils[kid] || "ivory";
    const sdef = DATA.SOILS[sid];
    if (!sdef || !sdef.plantable || state.buildings[kid]) {
      // Pressing Spacebar sunlit promenade or a garden pond visually waters 1 neighboring flowerbed!
      if ((kid === "SPACE" || sid === "pond") && !isSprinkler) {
        const nbrs = (DATA.NEIGHBORS[kid] || []).filter(function (nk) {
          const ns = DATA.SOILS[state.soils[nk]];
          return ns && ns.plantable && !state.buildings[nk];
        });
        if (nbrs.length) {
          const pick = nbrs[Math.floor(Math.random() * nbrs.length)];
          if (kid === "SPACE") world.splashWaterToKey(pick);
          advancePlot(pick, false, true);
        }
      }
      updateHud();
      scheduleSave();
      return;
    }

    advancePlot(kid, isAi, isSprinkler);
    updateHud();
    scheduleSave();
  }

  function advancePlot(kid, isAi, isSprinkler) {
    if (!state.plots[kid]) resetPlotForKey(kid, false);
    const plot = state.plots[kid];
    if (!plot) return;
    const fl = DATA.FLOWER_BY_ID[plot.flowerId];
    if (!fl) return;

    // Neighbor buffs: Kyoto Lantern (+30% speed) & Lotus Pond (+20% speed)
    const speedBoost = 1 + countNeighborBuilding(kid, "lantern") * 0.30 + countNeighborSoil(kid, "pond") * 0.20;
    const stepGain = (Math.random() < (speedBoost - 1)) ? 2 : 1;

    if (plot.stage >= 3) {
      // Harvest blooming flower into Basket!
      const extraFromHive = (countNeighborBuilding(kid, "beehive") > 0 && Math.random() < 0.35) ? 2 : 1;
      for (let c = 0; c < extraFromHive; c++) {
        if (state.basket.length < 48) {
          state.basket.push({
            uid: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            flowerId: fl.id,
            dew: !!plot.dew,
          });
        } else {
          // Soft overflow auto-sell so typing NEVER stalls or loses flowers!
          state.coins += Math.round(fl.price * (plot.dew ? 2.1 : 1.0));
        }
      }
      state.totalHarvests = (state.totalHarvests || 0) + extraFromHive;
      state.codexFlowers[fl.id] = (state.codexFlowers[fl.id] || 0) + extraFromHive;

      const shortFl = fl.name.replace(/^(珊瑚|绯霞|京都|小|杏金|晴空|无尽夏|微风|白露|晴露)/, "");
      const lbl = plot.dew
        ? ("晨露·" + shortFl + " ×2 · 入篮")
        : ("+" + extraFromHive + " " + shortFl + " · 入篮");
      world.celebrateHarvest(kid, fl, !!plot.dew, lbl);
      showMiniBloom(fl, !!plot.dew, extraFromHive);
      playSfx(isAi ? "ai" : "bloom");

      // Replant immediately as fresh tender green sprout (stage 1) so the garden ALWAYS stays lush!
      resetPlotForKey(kid, true);
      world.syncState(state);
      if (activeSheet === "bouquet") {
        if (activeSubTab === "compose" && typeof window.__refreshBqWorkbench === "function") {
          window.__refreshBqWorkbench();
        } else {
          renderSheet();
        }
      }
      return;
    }

    // Grow stage 0 -> 1 -> 2 -> 3
    plot.hits = (plot.hits || 0) + stepGain;
    const hitsPerStage = Math.max(1, Math.ceil((fl.hits || 4) / 3));
    if (plot.hits >= hitsPerStage) {
      plot.hits = 0;
      plot.stage = Math.min(3, (plot.stage || 0) + 1);
      if (plot.stage === 3) {
        // Rare Morning Dew chance (doubled by nearby Glass Greenhouse!)
        const baseDew = (state.weather.kind === "rain" || state.sunMood === "golden") ? 0.16 : 0.12;
        const ghMult = countNeighborBuilding(kid, "greenhouse") > 0 ? 2.1 : 1.0;
        plot.dew = Math.random() < Math.min(0.45, baseDew * ghMult);
        playSfx(isAi ? "ai" : "bloom");
      }
      world.syncState(state);
    }
  }

  // ── 5-Second Non-Intrusive Cold-Open Onboarding with Direct Bouquet CTA ──
  function syncOnboardingUI() {
    if ((state.onboardDone && !onboardOfferOpen) || state.miniMode) {
      onboardPill.hidden = true;
      return;
    }
    onboardPill.hidden = false;
    const dots = onboardDots.querySelectorAll(".ob-dot");
    for (let i = 0; i < dots.length; i++) {
      dots[i].classList.toggle("done", i < state.onboardHits);
    }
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

  // ── Mini Mode Live Flower Harvest Pill (Replaces Cryptic Letters!) ──
  function showMiniBloom(fl, isDew, qty) {
    if (!state.miniMode || !fl || !miniBloomEl) return;
    const shortFl = fl.name.replace(/^(珊瑚|绯霞|京都|小|杏金|晴空|无尽夏|微风|白露|晴露)/, "");
    miniBloomEl.classList.toggle("is-dew", !!isDew);
    miniBloomEl.innerHTML =
      '<img src="' + fl.sprite + '" alt="" />' +
      '<span>' + (isDew ? ("晨露·" + shortFl) : ("+" + (qty || 1) + " " + shortFl)) + '</span>';
    miniBloomEl.classList.add("visible");
    if (miniBloomTimer) clearTimeout(miniBloomTimer);
    miniBloomTimer = setTimeout(function () { miniBloomEl.classList.remove("visible"); }, 2800);
  }

  // ── Background Automation Loops (Copper Sprinklers & Live AtAt AI Buddy!) ──
  setInterval(function () {
    // 1) Copper Sprinklers automatically water a random neighboring flower bed every 4s!
    Object.keys(state.buildings).forEach(function (bkid) {
      if (state.buildings[bkid] !== "sprinkler") return;
      const nbrs = (DATA.NEIGHBORS[bkid] || []).filter(function (nk) {
        const s = DATA.SOILS[state.soils[nk]];
        return s && s.plantable && !state.buildings[nk];
      });
      if (nbrs.length) {
        const pick = nbrs[Math.floor(Math.random() * nbrs.length)];
        handleKeyPulse(pick, false, true);
      }
    });
  }, 4000);

  setInterval(function () {
    if (!aiSession.active) return;
    const cands = DATA.KEYBOARD_LAYOUT.filter(function (k) {
      const s = DATA.SOILS[state.soils[k.id]];
      return s && s.plantable && !state.buildings[k.id];
    });
    if (!cands.length) return;
    const pick = cands[Math.floor(Math.random() * cands.length)];
    handleKeyPulse(pick.id, true, false);
  }, 2400);

  // ── Shared Live Desktop Utility Toggles (Synced Across Right Rail, Mini Mode & Settings!) ──
  function hostBeginDrag() {
    if (host && typeof host.beginDrag === "function") host.beginDrag();
  }
  function hostHide() {
    if (host && typeof host.hide === "function") host.hide();
    else showToast("请在 AtAt 桌面插件中隐藏");
  }
  function hostSetSize(w, h, animate) {
    const nw = Math.max(620, Math.min(1220, Math.round(w)));
    const nh = Math.round(nw / ASPECT);
    state.curWidth = nw;
    if (host && typeof host.setSize === "function") host.setSize(nw, nh, animate !== false);
  }
  function toggleAlwaysOnTop(silent) {
    state.alwaysOnTop = !state.alwaysOnTop;
    if (host && typeof host.setAlwaysOnTop === "function") host.setAlwaysOnTop(state.alwaysOnTop);
    updateHud();
    scheduleSave();
    if (!silent) showToast(state.alwaysOnTop ? "窗口已置顶" : "已取消置顶");
  }
  function toggleKeyLetters(silent) {
    state.detailMode = !state.detailMode;
    world.setDetailMode(state.detailMode);
    updateHud();
    scheduleSave();
    if (!silent) showToast(state.detailMode ? "已显示键位字母" : "已隐藏键位字母");
  }
  function toggleHeatmap(silent) {
    if (!heatmapOn) {
      closeSheet();
      exitPaintMode();
    }
    heatmapOn = !heatmapOn;
    world.setHeatmap(heatmapOn);
    updateHud();
    if (!silent) showToast(heatmapOn ? "敲键热力图已开启" : "已返回花田");
  }

  function updateHeatBanner() {
    if (!heatStatsEl) return;
    let total = 0, topId = "", topVal = 0;
    Object.keys(state.keyPresses || {}).forEach(function (kid) {
      const v = state.keyPresses[kid] || 0;
      total += v;
      if (v > topVal) { topVal = v; topId = kid; }
    });
    const topDef = topId ? DATA.KEY_BY_ID[topId] : null;
    const topName = topDef ? topDef.label : "";
    if (topVal > 0 && topName) {
      heatStatsEl.textContent = "最常敲 " + topName;
    } else {
      heatStatsEl.textContent = "敲键热力图";
    }
  }

  // ── HUD & Layout Sync ──
  function updateHud() {
    hudCoinsEl.textContent = (state.coins || 0).toLocaleString("en-US") + " 金";
    hudAiEl.hidden = !aiSession.active;
    miniCounterValEl.textContent = (state.dailyKeyPresses || 0).toLocaleString("en-US");
    miniAiDotEl.hidden = !aiSession.active;

    btnSettings.classList.toggle("active", activeSheet === "settings");
    btnPin.classList.toggle("active", !!state.alwaysOnTop);
    btnPin.setAttribute("data-tip", state.alwaysOnTop ? "取消置顶" : "窗口置顶");
    if (btnMiniPin) btnMiniPin.classList.toggle("active", !!state.alwaysOnTop);
    if (heatBanner) {
      heatBanner.hidden = !heatmapOn || state.miniMode;
      if (heatmapOn) updateHeatBanner();
    }

    rootEl.classList.toggle("is-heatmap", !!heatmapOn);
    rootEl.classList.toggle("hud-pinned", !!(activeSheet || paintMode || heatmapOn || onboardOfferOpen));
  }

  function applyMiniModeUI(mini, notifyHost) {
    state.miniMode = !!mini;
    toastEl.hidden = true;
    if (mini) {
      closeSheet();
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
      if (typeof host.setLayoutMode === "function") {
        host.setLayoutMode(state.miniMode ? "mini" : "full", state.miniMode ? MINI_W : state.curWidth, state.miniMode ? MINI_H : Math.round(state.curWidth / ASPECT), true);
      } else if (typeof host.setSize === "function") {
        host.setSize(state.miniMode ? MINI_W : state.curWidth, state.miniMode ? MINI_H : Math.round(state.curWidth / ASPECT), true);
      }
    }
    updateHud();
    scheduleSave();
  }

  // ── Inline Top Soil Paint Palette Mode ──
  function enterPaintMode(kind, id) {
    closeSheet();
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

  const LOCK_SVG = '<svg class="paint-lock-ico" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="2.5" y="5.5" width="7" height="5" rx="1.2"/><path d="M4 5.5V4a2 2 0 1 1 4 0v1.5"/></svg>';

  function renderPaintBanner() {
    if (!paintMode) return;
    if (paintMode.kind === "soil") {
      paintSwatches.innerHTML = DATA.SOIL_ORDER.map(function (sid) {
        const s = DATA.SOILS[sid];
        const unlocked = !!state.unlockedSoils[sid];
        const act = paintMode.id === sid ? " active" : "";
        const lck = unlocked ? "" : " locked";
        const tip = unlocked ? (s.name + "：" + s.desc) : (s.name + "（" + s.price + " 金在花田解锁）");
        return '<button class="paint-swatch-btn' + act + lck + '" data-soil="' + sid + '" title="' + tip + '">' +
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
          lastSoilBrushId = sid;
          world.setPaintMode(paintMode);
          renderPaintBanner();
          playSfx("ui");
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
      playSfx("plant");
      world.pressKey(kid, false);
      world.syncState(state);
      scheduleSave();
    } else if (paintMode.kind === "building") {
      const bdef = DATA.BLDG_BY_ID[paintMode.id];
      if (!bdef) return;
      if (kid === "SPACE") { showToast("空格键不能放建筑"); return; }
      // Clicking the same building toggles / removes it cleanly!
      if (state.buildings[kid] === bdef.id) {
        delete state.buildings[kid];
        state.coins += Math.round(bdef.price * 0.5);
        playSfx("ui");
        world.syncState(state);
        updateHud(); scheduleSave();
        showToast("已收回 " + bdef.name);
        return;
      }
      if (state.soils[kid] !== "path") state.soils[kid] = "path";
      if (countTotalBuilding(bdef.id) >= bdef.max) {
        showToast(bdef.name + "上限 " + bdef.max + " 座");
        return;
      }
      if (state.coins < bdef.price) {
        showToast("还差 " + (bdef.price - state.coins) + " 金");
        return;
      }
      state.coins -= bdef.price;
      state.buildings[kid] = bdef.id;
      delete state.plots[kid];
      playSfx("plant");
      world.popCoins(kid, bdef.name);
      world.syncState(state);
      updateHud();
      scheduleSave();
      exitPaintMode();
      showToast("已放置 " + bdef.name);
    }
  }

  // ── Bouquet Preview HTML Helper (Layered Back Wrap + Fanned 3D Flower Sprites + Front Collar!) ──
  function shortFlowerName(fl) {
    if (!fl) return "";
    return fl.name.replace(/^(珊瑚|绯霞|京都|小|杏金|晴空|无尽夏|微风|白露|晴露)/, "");
  }

  // ── Live Recipe Compass (Finds 1-stem-away signature recipes so player never flips back to Codex!) ──
  function findRecipeHint(draftIds, availByFlower) {
    if (!draftIds || draftIds.length === 0 || draftIds.length >= 5) return null;
    // Check if adding any single available flower in basket completes a high-value recipe!
    let best = null;
    Object.keys(availByFlower).forEach(function (fid) {
      if (!availByFlower[fid] || !availByFlower[fid].length) return;
      const testIds = draftIds.concat([fid]);
      if (testIds.length < 3) return;
      for (let i = 0; i < DATA.BOUQUET_RECIPES.length; i++) {
        const r = DATA.BOUQUET_RECIPES[i];
        if (r.match(testIds)) {
          if (!best || r.mult > best.recipe.mult) best = { recipe: r, needFlowerId: fid };
          break;
        }
      }
    });
    if (best) return best;
    // If only 1 stem is placed, find a recipe that includes it and suggest the next available flower!
    if (draftIds.length === 1) {
      const f0 = draftIds[0];
      const pairHints = [
        { has: ["hydrangea", "lavender", "lily"], recipe: DATA.BOUQUET_RECIPES[0] },
        { has: ["tulip", "chamomile", "sunflower"], recipe: DATA.BOUQUET_RECIPES[1] },
        { has: ["hydrangea", "peony", "lily"], recipe: DATA.BOUQUET_RECIPES[4] },
        { has: ["tulip", "peony", "camellia"], recipe: DATA.BOUQUET_RECIPES[5] },
        { has: ["sunflower", "marigold", "chamomile"], recipe: DATA.BOUQUET_RECIPES[6] },
        { has: ["peony", "marigold", "chamomile"], recipe: DATA.BOUQUET_RECIPES[11] },
      ];
      for (let pi = 0; pi < pairHints.length; pi++) {
        const ph = pairHints[pi];
        if (ph.has.indexOf(f0) >= 0) {
          for (let j = 0; j < ph.has.length; j++) {
            const cand = ph.has[j];
            if (cand !== f0 && availByFlower[cand] && availByFlower[cand].length) {
              return { recipe: ph.recipe, needFlowerId: cand, twoAway: true };
            }
          }
        }
      }
    }
    return null;
  }

  // Smart recipe-seeking auto-arrange: finds highest-multiplier craftable recipe from basket!
  function autoPickBestBouquet() {
    if (state.basket.length < 3) return null;
    const byFl = {};
    state.basket.forEach(function (it) {
      if (!byFl[it.flowerId]) byFl[it.flowerId] = [];
      byFl[it.flowerId].push(it);
    });
    function take(fid) {
      const arr = byFl[fid];
      if (!arr || !arr.length) return null;
      const idx = arr.findIndex(function (x) { return x.dew; });
      return arr.splice(idx >= 0 ? idx : 0, 1)[0];
    }
    const explicitTrios = [
      { mult: 2.7, ids: ["moonflower", "lavender", "hydrangea"] },
      { mult: 2.3, ids: ["hydrangea", "lavender", "lily"] },
      { mult: 2.25, ids: ["hydrangea", "peony", "lily"] },
      { mult: 2.2, ids: ["tulip", "chamomile", "sunflower"] },
      { mult: 2.15, ids: ["tulip", "peony", "camellia"] },
      { mult: 2.1, ids: ["sunflower", "marigold", "chamomile"] },
      { mult: 2.05, ids: ["lily", "camellia", "chamomile"] },
      { mult: 2.0, ids: ["peony", "marigold", "chamomile"] },
    ];
    for (let i = 0; i < explicitTrios.length; i++) {
      const tr = explicitTrios[i];
      if (tr.ids.every(function (id) { return byFl[id] && byFl[id].length > 0; })) {
        const res = tr.ids.map(function (id) { return take(id).uid; });
        // Add 1 extra complementary stem if available for lush 4-stem silhouette!
        const extra = state.basket.find(function (it) { return res.indexOf(it.uid) < 0 && tr.ids.indexOf(it.flowerId) < 0; });
        if (extra) res.push(extra.uid);
        return res;
      }
    }
    // Otherwise pick up to 4 diverse species (may trigger Hokkaido Rainbow or Full Garden!)
    const seen = new Set();
    const picked = [];
    state.basket.forEach(function (it) {
      if (picked.length < 4 && !seen.has(it.flowerId)) { seen.add(it.flowerId); picked.push(it.uid); }
    });
    state.basket.forEach(function (it) {
      if (picked.length < 3 && picked.indexOf(it.uid) < 0) picked.push(it.uid);
    });
    return picked;
  }

  function renderMiniGalleryBouquetHtml(stems, wrapId) {
    const wrap = DATA.WRAP_BY_ID[wrapId] || DATA.WRAPS[0];
    const anglesMap = { 1: [0], 2: [-14, 14], 3: [-20, 0, 20], 4: [-24, -8, 8, 24], 5: [-26, -13, 0, 13, 26] };
    const angs = anglesMap[stems.length] || [0];
    const stemsHtml = stems.map(function (st, i) {
      const fl = DATA.FLOWER_BY_ID[st.flowerId];
      if (!fl) return "";
      const deg = angs[i] || 0;
      const lift = (Math.abs(deg) < 5) ? -4 : (Math.abs(deg) < 16 ? -1 : 2);
      const tx = deg * 0.34;
      return '<img class="bq-stem-img" src="' + fl.sprite + '" alt="" style="transform:translate(calc(-50% + ' + tx.toFixed(1) + 'px), ' + lift + 'px) rotate(' + deg + 'deg)" />';
    }).join("");
    return '<img class="bq-layer-back" src="' + wrap.back + '" alt="" />' +
      '<div class="bq-stems-layer">' + stemsHtml + '</div>' +
      '<img class="bq-layer-front" src="' + wrap.front + '" alt="" />';
  }

  // ── Authentic AtAt Wide Landscape Popover Sheets ──
  function openSheet(which, sub, toggleIfSame) {
    exitPaintMode();
    clearHoverTip();
    if (activeSheet === which && (toggleIfSame || !sub || activeSubTab === sub)) { closeSheet(); return; }
    activeSheet = which;
    activeSubTab = sub || (which === "bouquet" ? "compose" : (which === "garden" ? "styles" : (which === "codex" ? "flowers" : "all")));
    previewWrapId = state.selectedWrap || "kraft";
    sheetEl.classList.toggle("compact", which === "settings");
    sheetBackdrop.hidden = false;
    playSfx("ui");
    renderSheet();
    updateHud();
  }

  function closeSheet() {
    activeSheet = null;
    bqBusy = false;
    window.__refreshBqWorkbench = null;
    sheetBackdrop.hidden = true;
    updateHud();
  }

  function setSheetTabs(tabs) {
    if (!tabs || !tabs.length) { sheetTabs.hidden = true; return; }
    sheetTabs.hidden = false;
    sheetTabs.innerHTML = tabs.map(function (t) {
      return '<button class="atat-dial-btn' + (activeSubTab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>';
    }).join("");
    sheetTabs.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () {
        activeSubTab = b.dataset.tab;
        playSfx("ui");
        renderSheet();
      };
    });
  }

  function renderSheet() {
    if (!activeSheet) return;
    window.__refreshBqWorkbench = null;
    sheetBody.innerHTML = "";

    // ─── 1. 花艺台（宽屏双栏免滚动手作台 & 花束展柜）───
    if (activeSheet === "bouquet") {
      sheetTitle.textContent = "花艺台";
      sheetSub.textContent = state.basket.length + " 枝";
      setSheetTabs([
        { id: "compose", label: "扎花束" },
        { id: "gallery", label: "展柜 " + state.gallery.length },
      ]);

      if (activeSubTab === "compose") {
        // Build static two-column workbench shell ONCE; update in-place with zero flash & zero scroll jump!
        const wb = document.createElement("div");
        wb.className = "bq-workbench";
        wb.innerHTML =
          '<div class="bq-left">' +
            '<div id="bq-vis" class="bq-stage-vis">' +
              '<img id="bq-back" class="bq-layer-back" src="" alt="" />' +
              '<div id="bq-stems" class="bq-stems-layer"></div>' +
              '<img id="bq-front" class="bq-layer-front" src="" alt="" />' +
            '</div>' +
            '<div id="bq-dots" class="bq-stem-dots"></div>' +
            '<div id="bq-wraps" class="bq-wrap-strip"></div>' +
          '</div>' +
          '<div class="bq-right">' +
            '<div class="bq-header-bar">' +
              '<div id="bq-name-wrap" class="bq-name-wrap"></div>' +
              '<button id="btn-bq-recipes" class="atat-btn ghost" style="height:22px;font-size:10.5px">配方 →</button>' +
            '</div>' +
            '<div id="bq-grid" class="flower-grid"></div>' +
            '<div class="bq-footer">' +
              '<div class="bq-footer-left">' +
                '<button id="btn-bq-auto" class="atat-btn">灵感</button>' +
                '<button id="btn-bq-clear" class="atat-btn ghost">清空</button>' +
                '<button id="btn-bq-loose" class="atat-btn ghost">散售</button>' +
              '</div>' +
              '<div class="bq-footer-right">' +
                '<button id="btn-bq-save" class="atat-btn">收藏</button>' +
                '<button id="btn-bq-sell" class="atat-btn primary">选 3 枝</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        sheetBody.appendChild(wb);

        const visEl = wb.querySelector("#bq-vis");
        const backImg = wb.querySelector("#bq-back");
        const stemsEl = wb.querySelector("#bq-stems");
        const frontImg = wb.querySelector("#bq-front");
        const dotsEl = wb.querySelector("#bq-dots");
        const wrapsEl = wb.querySelector("#bq-wraps");
        const nameWrapEl = wb.querySelector("#bq-name-wrap");
        const gridEl = wb.querySelector("#bq-grid");
        const btnSell = wb.querySelector("#btn-bq-sell");
        const btnSave = wb.querySelector("#btn-bq-save");
        const btnAuto = wb.querySelector("#btn-bq-auto");
        const btnClear = wb.querySelector("#btn-bq-clear");
        const btnLoose = wb.querySelector("#btn-bq-loose");
        wb.querySelector("#btn-bq-recipes").onclick = function () { openSheet("codex", "recipes"); };

        const anglesMap = { 1: [0], 2: [-15, 15], 3: [-22, 0, 22], 4: [-26, -9, 9, 26], 5: [-28, -14, 0, 14, 28] };

        function refreshWorkbench() {
          sheetSub.textContent = state.basket.length + " 枝";
          const byUid = {};
          state.basket.forEach(function (item) { byUid[item.uid] = item; });
          bouquetDraftUids = bouquetDraftUids.filter(function (u) { return !!byUid[u]; });
          const draftStems = bouquetDraftUids.map(function (u) { return byUid[u]; });
          const draftIds = draftStems.map(function (s) { return s.flowerId; });

          const usedSet = new Set(bouquetDraftUids);
          const availByFlower = {};
          state.basket.forEach(function (it) {
            if (usedSet.has(it.uid)) return;
            if (!availByFlower[it.flowerId]) availByFlower[it.flowerId] = [];
            availByFlower[it.flowerId].push(it);
          });

          const wrap = DATA.WRAP_BY_ID[previewWrapId] || DATA.WRAPS[0];
          const wrapOwned = !!state.unlockedWraps[wrap.id];
          const evalRes = DATA.evaluateBouquet(draftStems, wrap.id);
          const archMult = 1 + countTotalBuilding("arch") * 0.15;
          const finalPrice = evalRes ? Math.round(evalRes.price * archMult) : 0;
          const hint = (!evalRes || !evalRes.isRecipe) ? findRecipeHint(draftIds, availByFlower) : null;

          // 1) Update live bouquet visual smoothly (no outer DOM wipe!)
          if (backImg.getAttribute("src") !== wrap.back) backImg.src = wrap.back;
          if (frontImg.getAttribute("src") !== wrap.front) frontImg.src = wrap.front;
          const angs = anglesMap[draftStems.length] || [0];
          stemsEl.innerHTML = draftStems.map(function (st, i) {
            const fl = DATA.FLOWER_BY_ID[st.flowerId];
            if (!fl) return "";
            const deg = angs[i] || 0;
            const lift = (Math.abs(deg) < 5) ? -8 : (Math.abs(deg) < 16 ? -2 : 4);
            const tx = deg * 0.95;
            const popCls = (st.uid === lastAddedStemUid) ? " just-in" : "";
            return '<button class="bq-stem-btn' + popCls + '" data-rm="' + st.uid + '" title="移出 ' + shortFlowerName(fl) + '" style="transform:translate(calc(-50% + ' + tx.toFixed(1) + 'px), ' + lift + 'px) rotate(' + deg + 'deg)"><img src="' + fl.sprite + '" alt="" /></button>';
          }).join("");
          lastAddedStemUid = "";
          stemsEl.querySelectorAll("[data-rm]").forEach(function (b) {
            b.onclick = function () {
              if (bqBusy) return;
              bouquetDraftUids = bouquetDraftUids.filter(function (u) { return u !== b.dataset.rm; });
              playSfx("ui");
              refreshWorkbench();
            };
          });

          // 2) 5 minimal color dots beneath bouquet (click dot to pluck stem)
          dotsEl.innerHTML = [0, 1, 2, 3, 4].map(function (idx) {
            const st = draftStems[idx];
            if (!st) return '<span class="bq-dot-slot"></span>';
            const fl = DATA.FLOWER_BY_ID[st.flowerId];
            return '<button class="bq-dot-slot filled" data-rm="' + st.uid + '" title="移出 ' + shortFlowerName(fl) + '" style="background:' + (fl ? fl.hex : "#fff") + '"></button>';
          }).join("");
          dotsEl.querySelectorAll("[data-rm]").forEach(function (b) {
            b.onclick = function () {
              if (bqBusy) return;
              bouquetDraftUids = bouquetDraftUids.filter(function (u) { return u !== b.dataset.rm; });
              playSfx("ui");
              refreshWorkbench();
            };
          });

          // 3) 4 wrap chips (free try-on preview!)
          wrapsEl.innerHTML = DATA.WRAPS.map(function (w) {
            const owned = !!state.unlockedWraps[w.id];
            const act = previewWrapId === w.id ? " active" : "";
            const lck = owned ? "" : " locked";
            return '<button class="bq-wrap-chip' + act + lck + '" data-wrap="' + w.id + '" title="' + w.name + ' · +' + Math.round((w.bonus - 1) * 100) + '%">' +
              '<i class="swatch-dot" style="background:' + w.swatch + '"></i>' +
              (w.shortName || w.name) + (owned ? '' : LOCK_SVG) +
              '</button>';
          }).join("");
          wrapsEl.querySelectorAll("[data-wrap]").forEach(function (b) {
            b.onclick = function () {
              if (bqBusy) return;
              previewWrapId = b.dataset.wrap;
              if (state.unlockedWraps[previewWrapId]) {
                state.selectedWrap = previewWrapId;
                scheduleSave();
              }
              playSfx("ui");
              refreshWorkbench();
            };
          });

          // 4) Live Bouquet Title / Recipe Compass
          if (evalRes) {
            nameWrapEl.innerHTML =
              '<span class="bq-title">' + evalRes.name + '</span>' +
              (evalRes.isRecipe ? '<span class="atat-tag accent">×' + evalRes.mult + '</span>' : '') +
              (!wrapOwned ? '<span class="atat-tag gold">试看 ' + wrap.shortName + '</span>' : '');
          } else if (hint && hint.needFlowerId) {
            const nf = DATA.FLOWER_BY_ID[hint.needFlowerId];
            nameWrapEl.innerHTML = '<span class="bq-compass">' + (hint.twoAway ? '加 ' : '差 1 枝 ') + shortFlowerName(nf) + ' → ' + hint.recipe.name + ' ×' + hint.recipe.mult + '</span>';
          } else {
            nameWrapEl.innerHTML = '<span class="bq-compass idle">' + (draftStems.length === 0 ? '点花插束（3–5 枝）' : ('再选 ' + (3 - draftStems.length) + ' 枝成束')) + '</span>';
          }

          // 5) All 10 Basket Flowers in ONE 5x2 Grid (zero scroll + glowing recipe suggestion!)
          gridEl.innerHTML = "";
          DATA.FLOWERS.forEach(function (fl) {
            const list = availByFlower[fl.id] || [];
            const hasDew = list.some(function (x) { return x.dew; });
            const isHinted = !!(hint && hint.needFlowerId === fl.id && list.length > 0 && draftStems.length < 5);
            const btn = document.createElement("button");
            btn.className = "fl-tile" + (list.length === 0 ? " empty" : "") + (isHinted ? " hint-glow" : "");
            btn.disabled = list.length === 0 || draftStems.length >= 5 || bqBusy;
            btn.title = fl.name + (hasDew ? " · 晨露×2" : "");
            btn.innerHTML =
              (hasDew ? '<span class="fl-tile-dew">×2</span>' : '') +
              (list.length > 0 ? '<span class="fl-tile-cnt">' + list.length + '</span>' : '') +
              '<img src="' + fl.sprite + '" alt="" />' +
              '<span class="fl-tile-name">' + shortFlowerName(fl) + '</span>';
            btn.onclick = function () {
              if (bqBusy || !list.length || bouquetDraftUids.length >= 5) return;
              const pick = list.find(function (x) { return x.dew; }) || list[0];
              bouquetDraftUids.push(pick.uid);
              lastAddedStemUid = pick.uid;
              playSfx("ui");
              refreshWorkbench();
            };
            gridEl.appendChild(btn);
          });

          // 6) Footer action state (including direct wrap unlock if previewing locked wrap!)
          btnClear.disabled = draftStems.length === 0 || bqBusy;
          btnLoose.disabled = state.basket.length === 0 || bqBusy;
          btnAuto.disabled = state.basket.length < 3 || bqBusy;

          if (!wrapOwned) {
            btnSell.disabled = bqBusy;
            btnSell.textContent = "解锁" + wrap.shortName + " · " + wrap.price + "金";
            btnSave.disabled = true;
          } else {
            btnSell.disabled = !evalRes || bqBusy;
            btnSell.textContent = evalRes ? ("扎束售出 +" + finalPrice + "金") : ("再选 " + (3 - draftStems.length) + " 枝");
            btnSave.disabled = !evalRes || bqBusy;
          }
        }

        function runCinchAndConsume(mode) {
          if (bqBusy) return;
          const wrap = DATA.WRAP_BY_ID[previewWrapId] || DATA.WRAPS[0];
          if (!state.unlockedWraps[wrap.id]) {
            if (state.coins < wrap.price) { showToast("还差 " + (wrap.price - state.coins) + " 金"); return; }
            state.coins -= wrap.price;
            state.unlockedWraps[wrap.id] = true;
            state.selectedWrap = wrap.id;
            playSfx("recipe");
            showToast("已解锁 " + wrap.name);
            updateHud(); scheduleSave(); refreshWorkbench();
            return;
          }
          const byUid = {};
          state.basket.forEach(function (item) { byUid[item.uid] = item; });
          const draftStems = bouquetDraftUids.map(function (u) { return byUid[u]; }).filter(Boolean);
          const evalRes = DATA.evaluateBouquet(draftStems, wrap.id);
          if (!evalRes) return;
          const archMult = 1 + countTotalBuilding("arch") * 0.15;
          const finalPrice = Math.round(evalRes.price * archMult);

          bqBusy = true;
          visEl.classList.remove("cinch");
          void visEl.offsetWidth;
          visEl.classList.add("cinch");
          const isNewRecipe = evalRes.isRecipe && !state.codexRecipes[evalRes.recipeId];
          playSfx(isNewRecipe ? "recipe" : "bouquet");

          setTimeout(function () {
            const usedSet = new Set(bouquetDraftUids);
            state.basket = state.basket.filter(function (x) { return !usedSet.has(x.uid); });
            state.totalBouquets = (state.totalBouquets || 0) + 1;
            if (evalRes.isRecipe) state.codexRecipes[evalRes.recipeId] = (state.codexRecipes[evalRes.recipeId] || 0) + 1;
            if (mode === "sell") {
              state.coins += finalPrice;
              flyCoinsToHud(6);
              world.celebrateBouquet(evalRes.name + " +" + finalPrice + "金");
              showToast((isNewRecipe ? "新配方 · " : "") + evalRes.name + " +" + finalPrice + "金");
            } else {
              state.gallery.unshift({
                id: "g" + Date.now().toString(36),
                name: evalRes.name,
                isRecipe: evalRes.isRecipe,
                wrapId: wrap.id,
                price: finalPrice,
                stems: draftStems.map(function (s) { return { flowerId: s.flowerId, dew: s.dew }; }),
                date: todayKey(),
              });
              if (state.gallery.length > 24) state.gallery.pop();
              world.celebrateBouquet("收藏 · " + evalRes.name);
              showToast("已收藏「" + evalRes.name + "」");
              setSheetTabs([
                { id: "compose", label: "扎花束" },
                { id: "gallery", label: "展柜 " + state.gallery.length },
              ]);
            }
            bouquetDraftUids = [];
            bqBusy = false;
            visEl.classList.remove("cinch");
            updateHud(); scheduleSave();
            if (activeSheet === "bouquet" && activeSubTab === "compose") refreshWorkbench();
          }, 420);
        }

        btnSell.onclick = function () { runCinchAndConsume("sell"); };
        btnSave.onclick = function () { runCinchAndConsume("save"); };
        btnClear.onclick = function () {
          if (bqBusy || !bouquetDraftUids.length) return;
          bouquetDraftUids = [];
          playSfx("ui");
          refreshWorkbench();
        };
        btnAuto.onclick = function () {
          if (bqBusy) return;
          const picked = autoPickBestBouquet();
          if (!picked) { showToast("至少需要 3 枝花"); return; }
          bouquetDraftUids = picked;
          lastAddedStemUid = picked[picked.length - 1];
          playSfx("ui");
          refreshWorkbench();
        };
        btnLoose.onclick = function () {
          if (bqBusy || !state.basket.length) return;
          const sum = state.basket.reduce(function (acc, it) {
            const fl = DATA.FLOWER_BY_ID[it.flowerId];
            return acc + (fl ? Math.round(fl.price * (it.dew ? 2.1 : 1.0)) : 0);
          }, 0);
          state.coins += sum;
          state.basket = [];
          bouquetDraftUids = [];
          flyCoinsToHud(5);
          playSfx("bouquet");
          showToast("散售 +" + sum + "金");
          updateHud(); scheduleSave(); refreshWorkbench();
        };

        window.__refreshBqWorkbench = refreshWorkbench;
        refreshWorkbench();
      } else {
        if (!state.gallery.length) {
          sheetBody.innerHTML = '<div class="atat-empty">暂无收藏花束</div>';
        } else {
          const gal = document.createElement("div");
          gal.className = "gallery-grid";
          state.gallery.forEach(function (g) {
            const card = document.createElement("div");
            card.className = "gal-card";
            card.innerHTML =
              '<div class="gal-mini-vis">' + renderMiniGalleryBouquetHtml(g.stems, g.wrapId) + '</div>' +
              '<div class="gal-meta">' +
                '<div class="gal-name">' + g.name + '</div>' +
                '<div class="gal-sub">' + g.stems.length + ' 枝 · ' + g.price + '金</div>' +
                '<button class="atat-btn" style="height:22px;font-size:10.5px;margin-top:5px">售出</button>' +
              '</div>';
            card.querySelector("button").onclick = function () {
              state.coins += g.price;
              state.gallery = state.gallery.filter(function (x) { return x.id !== g.id; });
              flyCoinsToHud(5);
              playSfx("bouquet");
              showToast(g.name + " +" + g.price + "金");
              updateHud(); scheduleSave(); renderSheet();
            };
            gal.appendChild(card);
          });
          sheetBody.appendChild(gal);
        }
      }
      return;
    }

    // ─── 2. 花田（Keyboard-Farm 极简卡片：风格 + 铺色 / 建筑 + 装扮）───
    if (activeSheet === "garden") {
      sheetTitle.textContent = "花田";
      sheetSub.textContent = state.coins + " 金";
      setSheetTabs([
        { id: "styles", label: "风格与铺色" },
        { id: "bldgs",  label: "建筑与帽子" },
      ]);

      if (activeSubTab === "styles") {
        const presetSwatches = {
          monet: ["#e59285", "#efc862", "#8ab3e5", "#a1c482"],
          hokkaido: ["#a1c482", "#e59285", "#efc862", "#8ab3e5"],
          sunrise: ["#e59285", "#efc862", "#efc862", "#8ab3e5"],
          kyoto: ["#96b47a", "#a1c482", "#8ab3e5", "#e59285"],
        };
        const g1 = document.createElement("div"); g1.className = "card-grid-4";
        DATA.GARDEN_PRESETS.forEach(function (pr) {
          const isCur = (state.activePreset || "monet") === pr.id && state.activePreset !== "";
          const btn = document.createElement("button");
          btn.className = "kf-card" + (isCur ? " active" : "");
          const bars = (presetSwatches[pr.id] || []).map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("");
          btn.innerHTML =
            '<div class="preset-strip">' + bars + '</div>' +
            '<div class="kf-card-name">' + pr.name + '</div>' +
            '<span class="kf-card-price">' + (isCur ? '使用中' : '切换') + '</span>';
          btn.onclick = function () {
            state.activePreset = pr.id;
            state.soils = Object.assign({}, pr.soils);
            // Keep existing buildings ONLY on keys that are path in the preset, otherwise clear stray paths cleanly!
            const nextBldgs = {};
            Object.keys(state.buildings).forEach(function (bk) {
              if (state.soils[bk] === "path") nextBldgs[bk] = state.buildings[bk];
            });
            state.buildings = nextBldgs;
            state.plots = createStarterPlots(state.soils);
            Object.keys(state.buildings).forEach(function (bk) { delete state.plots[bk]; });
            playSfx("plant");
            world.syncState(state);
            scheduleSave();
            showToast("已切换 · " + pr.name);
            closeSheet();
          };
          g1.appendChild(btn);
        });
        sheetBody.appendChild(g1);

        const g2 = document.createElement("div"); g2.className = "card-grid-3";
        // Free brush paint card
        const brushCard = document.createElement("button");
        brushCard.className = "kf-card";
        brushCard.innerHTML =
          '<div class="preset-strip" style="height:18px"><i style="background:#e59285"></i><i style="background:#efc862"></i><i style="background:#8ab3e5"></i><i style="background:#a1c482"></i></div>' +
          '<div class="kf-card-name">自由刷色</div>' +
          '<span class="kf-card-price primary">开始</span>';
        brushCard.onclick = function () { enterPaintMode("soil", "rose"); };
        g2.appendChild(brushCard);

        ["star", "pond"].forEach(function (sid) {
          const s = DATA.SOILS[sid];
          const owned = !!state.unlockedSoils[sid];
          const card = document.createElement("button");
          card.className = "kf-card";
          card.innerHTML =
            '<div class="preset-strip" style="height:18px"><i style="background:' + s.swatch + '"></i></div>' +
            '<div class="kf-card-name">' + s.shortName + '</div>' +
            '<span class="kf-card-price' + (owned ? '' : ' primary') + '">' + (owned ? '铺设' : (s.price + '金')) + '</span>';
          card.onclick = function () {
            if (owned) { enterPaintMode("soil", sid); return; }
            if (state.coins < s.price) { showToast("还差 " + (s.price - state.coins) + " 金"); return; }
            state.coins -= s.price;
            state.unlockedSoils[sid] = true;
            playSfx("recipe");
            updateHud(); scheduleSave();
            showToast("已解锁 " + s.shortName);
            enterPaintMode("soil", sid);
          };
          g2.appendChild(card);
        });
        sheetBody.appendChild(g2);
      } else {
        const shortBuff = {
          lantern: "生长 +30%",
          sprinkler: "自动浇水",
          beehive: "多采 1 枝",
          greenhouse: "晨露翻倍",
          arch: "售价 +15%",
        };
        const g1 = document.createElement("div"); g1.className = "card-grid-5";
        DATA.BUILDINGS.forEach(function (b) {
          const cur = countTotalBuilding(b.id);
          const maxed = cur >= b.max;
          const card = document.createElement("button");
          card.className = "kf-card";
          card.disabled = maxed;
          card.innerHTML =
            '<span class="kf-card-badge">' + cur + '/' + b.max + '</span>' +
            '<img src="' + b.sprite + '" alt="" />' +
            '<div class="kf-card-name">' + b.name.replace(/^(庭院|铜制|杉木|迷你|爬藤)/, "") + '</div>' +
            '<div class="kf-card-sub">' + (shortBuff[b.id] || "") + '</div>' +
            '<span class="kf-card-price' + (maxed ? '' : ' primary') + '">' + (maxed ? '已满' : (b.price + '金')) + '</span>';
          card.onclick = function () {
            if (maxed) return;
            if (state.coins < b.price) { showToast("还差 " + (b.price - state.coins) + " 金"); return; }
            enterPaintMode("building", b.id);
          };
          g1.appendChild(card);
        });
        sheetBody.appendChild(g1);

        const hatHdr = document.createElement("div");
        hatHdr.className = "atat-group-label";
        hatHdr.textContent = "ORB 装扮";
        sheetBody.appendChild(hatHdr);

        const hatSwatch = { none: "#2b2f38", fisher: "#e5c884", crown: "#f2c144" };
        const g2 = document.createElement("div"); g2.className = "card-grid-3";
        DATA.ORB_HATS.forEach(function (h) {
          const owned = !!state.ownedHats[h.id];
          const eq = state.equippedHat === h.id;
          const card = document.createElement("button");
          card.className = "kf-hat-card" + (eq ? " active" : "");
          card.innerHTML =
            '<div class="kf-hat-left">' +
              '<i class="kf-hat-dot" style="background:' + (hatSwatch[h.id] || "#fff") + '"></i>' +
              '<span class="kf-card-name">' + h.name + '</span>' +
            '</div>' +
            '<span class="kf-card-price' + (eq ? '' : (owned ? '' : ' primary')) + '">' + (eq ? '佩戴中' : (owned ? '佩戴' : (h.price + '金'))) + '</span>';
          card.onclick = function () {
            if (!owned) {
              if (state.coins < h.price) { showToast("还差 " + (h.price - state.coins) + " 金"); return; }
              state.coins -= h.price;
              state.ownedHats[h.id] = true;
              playSfx("plant");
            } else {
              playSfx("ui");
            }
            state.equippedHat = h.id;
            world.setHat(h.id);
            updateHud(); scheduleSave(); renderSheet();
          };
          g2.appendChild(card);
        });
        sheetBody.appendChild(g2);
      }
      return;
    }

    // ─── 3. 图鉴（Keyboard-Farm 风格：左纯图标格 + 右选中详情 / 12 配方 / 热力图）───
    if (activeSheet === "codex") {
      const flFound = DATA.FLOWERS.filter(function (f) { return (state.codexFlowers[f.id] || 0) > 0; }).length;
      const rcFound = DATA.BOUQUET_RECIPES.filter(function (r) { return (state.codexRecipes[r.id] || 0) > 0; }).length;
      sheetTitle.textContent = "图鉴";
      sheetSub.textContent = flFound + "/" + DATA.FLOWERS.length + " 花 · " + rcFound + "/" + DATA.BOUQUET_RECIPES.length + " 配方";
      setSheetTabs([
        { id: "flowers", label: "花卉" },
        { id: "recipes", label: "配方" },
        { id: "heat",    label: "热力图" },
      ]);

      if (activeSubTab === "flowers") {
        const split = document.createElement("div");
        split.className = "codex-split";
        const left = document.createElement("div");
        left.className = "codex-icon-grid";
        const right = document.createElement("div");
        right.className = "codex-detail";

        function renderDetail(fid) {
          selectedCodexFlowerId = fid;
          left.querySelectorAll("button").forEach(function (b) {
            b.classList.toggle("selected", b.dataset.fid === fid);
          });
          const fl = DATA.FLOWER_BY_ID[fid] || DATA.FLOWERS[0];
          const cnt = state.codexFlowers[fl.id] || 0;
          const sdef = DATA.SOILS[fl.soil];
          right.innerHTML =
            '<img src="' + fl.sprite + '" alt="" style="' + (cnt === 0 ? 'filter:brightness(0.16);opacity:0.55' : '') + '" />' +
            '<div class="codex-detail-name">' + (cnt > 0 ? fl.name : "未发现") + '</div>' +
            '<div class="codex-detail-meta">' + (sdef ? sdef.shortName : "") + (cnt > 0 ? (' · 已采 ' + cnt + ' 枝') : '') + '</div>' +
            '<div class="codex-detail-note">' + (cnt > 0 ? fl.note : "铺设对应花土即可种出") + '</div>';
        }

        DATA.FLOWERS.forEach(function (fl) {
          const cnt = state.codexFlowers[fl.id] || 0;
          const b = document.createElement("button");
          b.className = "codex-icon-btn" + (cnt === 0 ? " locked" : "");
          b.dataset.fid = fl.id;
          b.innerHTML = '<img src="' + fl.sprite + '" alt="" />';
          b.onclick = function () { playSfx("ui"); renderDetail(fl.id); };
          left.appendChild(b);
        });
        split.appendChild(left);
        split.appendChild(right);
        sheetBody.appendChild(split);
        renderDetail(selectedCodexFlowerId);
      } else if (activeSubTab === "recipes") {
        const recipeNeedIds = {
          sky_breeze: ["hydrangea", "lavender", "lily"],
          morning_market: ["tulip", "chamomile", "sunflower"],
          dew_starlight: ["moonflower", "lavender", "hydrangea"],
          monet_meadow: ["hydrangea", "peony", "lily"],
          french_rose: ["tulip", "peony", "camellia"],
          sunny_noon: ["sunflower", "marigold", "chamomile"],
          kyoto_rain: ["lily", "camellia", "chamomile"],
          provence_breeze: ["lavender", "lavender", "lavender"],
          pure_poem: ["lily", "chamomile", "lily"],
          peach_tea: ["peony", "marigold", "chamomile"],
        };
        const rg = document.createElement("div");
        rg.className = "recipe-grid";
        DATA.BOUQUET_RECIPES.forEach(function (r) {
          const cnt = state.codexRecipes[r.id] || 0;
          const card = document.createElement("button");
          card.className = "recipe-pill-card" + (cnt > 0 ? " done" : "");
          card.innerHTML =
            '<div class="atat-row-text">' +
              '<div class="atat-row-name">' + r.name + '</div>' +
              '<div class="atat-row-desc">' + r.hint + '</div>' +
            '</div>' +
            '<span class="atat-tag' + (cnt > 0 ? ' accent' : '') + '">' + (cnt > 0 ? ('✓ ×' + r.mult) : ('×' + r.mult)) + '</span>';
          card.onclick = function () {
            const need = recipeNeedIds[r.id];
            if (need) {
              const pool = state.basket.slice();
              const picked = [];
              const missing = [];
              need.forEach(function (fid) {
                let idx = pool.findIndex(function (x) { return x.flowerId === fid && x.dew; });
                if (idx < 0) idx = pool.findIndex(function (x) { return x.flowerId === fid; });
                if (idx >= 0) { picked.push(pool.splice(idx, 1)[0].uid); }
                else { missing.push(shortFlowerName(DATA.FLOWER_BY_ID[fid])); }
              });
              if (picked.length > 0) {
                bouquetDraftUids = picked;
                lastAddedStemUid = picked[picked.length - 1];
                openSheet("bouquet", "compose");
                if (missing.length > 0) showToast("已填入 " + picked.length + " 枝，还缺 " + missing.join("、"));
                return;
              }
              showToast("花篮还缺 " + missing.join("、"));
              return;
            }
            openSheet("bouquet", "compose");
          };
          rg.appendChild(card);
        });
        sheetBody.appendChild(rg);
      } else {
        const row = document.createElement("div");
        row.className = "atat-row";
        row.innerHTML =
          '<div class="atat-row-left"><div class="atat-row-text"><div class="atat-row-name">键盘敲击热力图</div>' +
          '<div class="atat-row-desc">今日 ' + state.dailyKeyPresses + ' 键 · 采摘 ' + state.totalHarvests + ' 枝 · 花束 ' + (state.totalBouquets || 0) + ' 束</div></div></div>' +
          '<button class="atat-switch' + (heatmapOn ? ' on' : '') + '" aria-label="热力图开关"></button>';
        row.querySelector("button").onclick = function () {
          playSfx("ui");
          toggleHeatmap(true);
          if (!heatmapOn) renderSheet();
        };
        sheetBody.appendChild(row);
      }
      return;
    }

    // ─── 4. 设置（单屏左右双栏，零长句，零切页！）───
    if (activeSheet === "settings") {
      const isGold = state.sunMood === "golden";
      sheetTitle.textContent = "设置";
      sheetSub.textContent = "";
      setSheetTabs([]);

      const split = document.createElement("div");
      split.className = "settings-split";

      // Left column: Display switches (2-4 words each, zero prose!)
      const leftCol = document.createElement("div");
      leftCol.className = "settings-col";

      const moodRow = document.createElement("div");
      moodRow.className = "atat-row";
      moodRow.innerHTML =
        '<span class="atat-row-name">光照</span>' +
        '<div class="atat-dial" style="margin:0">' +
          '<button class="atat-dial-btn' + (!isGold ? ' active' : '') + '" data-m="morning">晨光</button>' +
          '<button class="atat-dial-btn' + (isGold ? ' active' : '') + '" data-m="golden">暖阳</button>' +
        '</div>';
      moodRow.querySelectorAll("button").forEach(function (b) {
        b.onclick = function () {
          state.sunMood = b.dataset.m;
          world.setSunMood(state.sunMood);
          playSfx("ui");
          syncAudioLoops(); updateHud(); scheduleSave(); renderSheet();
        };
      });
      leftCol.appendChild(moodRow);

      [
        {
          name: "窗口置顶",
          on: !!state.alwaysOnTop,
          toggle: function () { toggleAlwaysOnTop(true); },
        },
        {
          name: "滚轮缩放",
          on: !!state.wheelZoom,
          toggle: function () { state.wheelZoom = !state.wheelZoom; },
        },
        {
          name: "天空飘云",
          on: !!state.showClouds,
          toggle: function () { state.showClouds = !state.showClouds; world.setCloudsVisible(state.showClouds); },
        },
        {
          name: "键位字母",
          on: !!state.detailMode,
          toggle: function () { toggleKeyLetters(true); },
        },
        {
          name: "敲键热力图",
          on: !!heatmapOn,
          toggle: function () { toggleHeatmap(true); },
        },
      ].forEach(function (sw) {
        const r = document.createElement("div");
        r.className = "atat-row";
        r.innerHTML = '<span class="atat-row-name">' + sw.name + '</span><button class="atat-switch' + (sw.on ? ' on' : '') + '"></button>';
        const b = r.querySelector("button");
        b.onclick = function () {
          sw.toggle();
          b.classList.toggle("on");
          playSfx("ui");
          scheduleSave();
        };
        leftCol.appendChild(r);
      });

      // Right column: Mute + 4 compact sliders
      const rightCol = document.createElement("div");
      rightCol.className = "settings-col";

      const muteRow = document.createElement("div");
      muteRow.className = "atat-row";
      muteRow.innerHTML = '<span class="atat-row-name">静音</span><button class="atat-switch' + (state.audio.muted ? ' on' : '') + '"></button>';
      const mBtn = muteRow.querySelector("button");
      mBtn.onclick = function () {
        state.audio.muted = !state.audio.muted;
        mBtn.classList.toggle("on", state.audio.muted);
        syncAudioLoops(); scheduleSave();
      };
      rightCol.appendChild(muteRow);

      [
        { key: "music",    label: "音乐" },
        { key: "ambience", label: "环境" },
        { key: "sfx",      label: "花开" },
        { key: "keyTap",   label: "按键" },
      ].forEach(function (ch) {
        const row = document.createElement("div");
        row.className = "audio-row";
        const pct = Math.round((state.audio[ch.key] || 0) * 100);
        row.innerHTML =
          '<span class="audio-lbl">' + ch.label + '</span>' +
          '<input class="audio-slider" type="range" min="0" max="100" value="' + pct + '" />' +
          '<span class="audio-pct">' + pct + '%</span>';
        const inp = row.querySelector("input");
        const out = row.querySelector(".audio-pct");
        inp.oninput = function () {
          const v = Number(inp.value) / 100;
          state.audio[ch.key] = v;
          if (v > 0 && state.audio.muted) {
            state.audio.muted = false;
            mBtn.classList.remove("on");
          }
          out.textContent = Math.round(v * 100) + "%";
          syncAudioLoops();
          if (ch.key === "sfx") playSfx("bloom");
          if (ch.key === "keyTap") playSfx("key");
          scheduleSave();
        };
        rightCol.appendChild(row);
      });

      split.appendChild(leftCol);
      split.appendChild(rightCol);
      sheetBody.appendChild(split);
    }
  }

  // ── Pointer & Brush-Drag & Smart Edge-Clamped Tooltips ──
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
        if (cnt > 0 && sum > 0) {
          const pct = Math.max(1, Math.round((cnt / sum) * 100));
          return keyLbl + ' · ' + cnt + ' 次<span class="tip-sub">占 ' + pct + '%</span>';
        }
        return keyLbl + '<span class="tip-sub">尚未敲击</span>';
      }
      const sid = state.soils[hit.keyId] || "ivory";
      const sdef = DATA.SOILS[sid];
      const bldg = state.buildings[hit.keyId] ? DATA.BLDG_BY_ID[state.buildings[hit.keyId]] : null;
      if (hit.keyId === "SPACE") {
        return '空格键<span class="tip-sub">洒水催花</span>';
      }
      if (bldg) {
        return bldg.name + (paintMode && paintMode.kind === "building" && paintMode.id === bldg.id ? '<span class="tip-sub">再点收回</span>' : '');
      }
      if (paintMode) {
        return keyLbl + ' · ' + (sdef ? sdef.shortName : "");
      }
      const plot = state.plots[hit.keyId];
      const fl = plot ? DATA.FLOWER_BY_ID[plot.flowerId] : null;
      if (!fl) return keyLbl + ' · ' + (sdef ? sdef.shortName : "");
      const stg = (plot && plot.stage) || 0;
      if (stg >= 3) {
        return (plot.dew ? "晨露·" : "") + shortFlowerName(fl) + '<span class="tip-sub">敲一下入篮</span>';
      }
      const perStg = Math.max(1, Math.ceil((fl.hits || 4) / 3));
      const rem = Math.max(1, (3 - stg) * perStg - ((plot && plot.hits) || 0));
      return shortFlowerName(fl) + '<span class="tip-sub">还差 ' + rem + ' 下</span>';
    }
    return "";
  }

  function positionHoverTip(clientX, clientY, rect) {
    const rawX = clientX - rect.left;
    const rawY = clientY - rect.top;
    const halfW = Math.max(54, (hoverTip.offsetWidth || 120) * 0.5 + 10);
    const lx = Math.max(halfW, Math.min(rect.width - halfW, rawX));
    const flip = rawY < 58;
    hoverTip.classList.toggle("flip-below", flip);
    hoverTip.style.left = Math.round(lx) + "px";
    hoverTip.style.top = Math.round(rawY) + "px";
  }

  function clearHoverTip() {
    if (hoverDelayTimer) { clearTimeout(hoverDelayTimer); hoverDelayTimer = null; }
    hoverTargetKey = "";
    hoverTip.hidden = true;
  }

  canvas.addEventListener("pointermove", function (e) {
    if (activeSheet) { clearHoverTip(); return; }
    const hit = world.hitTest(e.clientX, e.clientY);
    world.setHover(hit);
    const rect = canvas.getBoundingClientRect();
    world.lookAtPixel(e.clientX - rect.left, e.clientY - rect.top);

    // Brush-drag soil painting! Sweep mouse across keys to paint effortlessly!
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
            if (hoverTargetKey === tKey && !activeSheet) {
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
    unlockAudioOnce();
    if (e.button !== 0 || activeSheet) return;
    clearHoverTip();
    const hit = world.hitTest(e.clientX, e.clientY);
    pointerDownInfo = { x: e.clientX, y: e.clientY, hit: hit };
    if (paintMode && paintMode.kind === "soil" && hit.kind === "key" && hit.keyId) {
      isBrushDragging = true;
      lastPaintedKey = hit.keyId;
      applyPaintAtKey(hit.keyId, false);
      return;
    }
    if ((hit.kind === "rim" || hit.kind === "mini_drag" || hit.kind === "empty") && !paintMode) {
      hostBeginDrag();
    }
  });

  window.addEventListener("pointerup", function () {
    isBrushDragging = false;
    lastPaintedKey = "";
  });

  canvas.addEventListener("pointerup", function (e) {
    if (!pointerDownInfo) return;
    const dx = e.clientX - pointerDownInfo.x, dy = e.clientY - pointerDownInfo.y;
    const hit = pointerDownInfo.hit;
    pointerDownInfo = null;
    if (paintMode && paintMode.kind === "soil") return; // Already painted on pointerdown/move!
    if (Math.hypot(dx, dy) > 8) return;

    if (hit.kind === "mini") {
      if (hit.target === "orb") { world.pokeOrb(); playSfx("ui"); }
      else if (hit.target === "bouquet") { applyMiniModeUI(false, true); openSheet("bouquet", "compose"); }
      else if (hit.target === "shop") { applyMiniModeUI(false, true); openSheet("garden", "styles"); }
      return;
    }
    if (hit.kind === "orb") { world.pokeOrb(); playSfx("ui"); return; }
    if (hit.kind === "landmark") {
      if (hit.landmark === "bouquet") openSheet("bouquet", "compose");
      else if (hit.landmark === "shop") openSheet("garden", "styles");
      else if (hit.landmark === "codex") openSheet("codex", "flowers");
      return;
    }
    if (hit.kind === "key" && hit.keyId) {
      if (paintMode) applyPaintAtKey(hit.keyId, false);
      else handleKeyPulse(hit.keyId, false, false);
    }
  });

  // Scroll-wheel smooth window zoom (Keyboard-Farm-inspired!)
  canvas.addEventListener("wheel", function (e) {
    if (!state.wheelZoom || state.miniMode || activeSheet) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheelAt < 50) return;
    lastWheelAt = now;
    const step = e.deltaY < 0 ? 48 : -48;
    const nextW = Math.max(620, Math.min(1220, (state.curWidth || FULL_W) + step));
    if (nextW === state.curWidth) return;
    hostSetSize(nextW, Math.round(nextW / ASPECT), true);
    scheduleSave();
  }, { passive: false });

  // Window Drag Handles (Coin pill + Mini counter pill + Meadow rim/edges!)
  coinDock.addEventListener("pointerdown", function (e) {
    if (e.button === 0) hostBeginDrag();
  });
  miniCounterEl.addEventListener("pointerdown", function (e) {
    if (e.button === 0) hostBeginDrag();
  });

  // Single Right Rail: ONLY 5 Essential Desktop-Widget Controls (All Gameplay via 3D Landmarks!)
  btnMini.onclick     = function () { playSfx("ui"); applyMiniModeUI(true, true); };
  btnPin.onclick      = function () { playSfx("ui"); toggleAlwaysOnTop(false); };
  btnSettings.onclick = function () { openSheet("settings", "all", true); };
  btnClose.onclick    = function () { playSfx("ui"); hostHide(); };
  btnHeatDone.onclick = function () { playSfx("ui"); toggleHeatmap(true); };

  // Resize Button: Drag diagonally to freely resize OR click to step Small / Medium / Large!
  (function wireResizeButton() {
    let dragging = false, moved = false, startX = 0, startY = 0, startW = FULL_W, lastSent = 0;
    btnResize.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || state.miniMode) return;
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      moved = false;
      startX = e.screenX;
      startY = e.screenY;
      startW = window.innerWidth || state.curWidth || FULL_W;
      try { btnResize.setPointerCapture(e.pointerId); } catch (_) {}
    });
    btnResize.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      const dx = e.screenX - startX;
      const dy = e.screenY - startY;
      if (Math.hypot(dx, dy) >= 5) moved = true;
      if (!moved) return;
      const now = performance.now();
      if (now - lastSent < 22) return;
      lastSent = now;
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : Math.round(dy * ASPECT);
      hostSetSize(startW + delta, Math.round((startW + delta) / ASPECT), false);
    });
    function finishResize(e) {
      if (!dragging) return;
      dragging = false;
      try { btnResize.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!moved) {
        // Click without dragging: step cleanly across Small (680) -> Medium (860) -> Large (1060)!
        const presets = [
          { w: 680,  name: "小" },
          { w: 860,  name: "中" },
          { w: 1060, name: "大" },
        ];
        const curW = window.innerWidth || state.curWidth || FULL_W;
        let nextIdx = 0;
        if (curW < 760) nextIdx = 1;
        else if (curW < 960) nextIdx = 2;
        else nextIdx = 0;
        const target = presets[nextIdx];
        playSfx("ui");
        hostSetSize(target.w, Math.round(target.w / ASPECT), true);
        showToast("窗口尺寸 · " + target.name);
      }
      scheduleSave();
    }
    btnResize.addEventListener("pointerup", finishResize);
    btnResize.addEventListener("pointercancel", finishResize);
  })();

  // Mini Controls
  btnMiniExpand.onclick = function () { playSfx("ui"); applyMiniModeUI(false, true); };
  btnMiniPin.onclick    = function () { playSfx("ui"); toggleAlwaysOnTop(false); };
  btnMiniClose.onclick  = function () { playSfx("ui"); hostHide(); };

  btnPaintDone.onclick = function () { playSfx("ui"); exitPaintMode(); };
  btnOnboardAction.onclick = function () {
    onboardOfferOpen = false;
    onboardPill.hidden = true;
    openSheet("bouquet", "compose");
  };
  btnOnboardSkip.onclick = function () {
    state.onboardDone = true;
    onboardOfferOpen = false;
    onboardPill.hidden = true;
    updateHud();
    scheduleSave();
  };
  btnSheetClose.onclick = closeSheet;
  sheetBackdrop.addEventListener("click", function (e) { if (e.target === sheetBackdrop) closeSheet(); });

  // Local keyboard fallback when widget has focus (deduped against global host key stream!)
  window.addEventListener("keydown", function (e) {
    unlockAudioOnce();
    if (e.key === "Escape") {
      clearHoverTip();
      if (activeSheet) closeSheet();
      else if (paintMode) exitPaintMode();
      else if (heatmapOn) toggleHeatmap(true);
      return;
    }
    const k = DATA.KEY_BY_CODE[e.code] || (DATA.EXTRA_CODE_TO_KEY[e.code] ? DATA.KEY_BY_ID[DATA.EXTRA_CODE_TO_KEY[e.code]] : null);
    if (k && !activeSheet) {
      const now = performance.now();
      if (now - (lastHostKeyAt[k.id] || 0) < 55) return;
      handleKeyPulse(k.id, false, false);
    }
  });

  // ── Real AtAt Host Bridge (window.atatWidget: Global Keys + AI Tasks + Lifecycle + Storage!) ──
  function applyFullStateToUI(syncHostFrame) {
    world.setSunMood(state.sunMood || "morning");
    world.setCloudsVisible(state.showClouds);
    world.setDetailMode(state.detailMode);
    world.setHat(state.equippedHat);
    world.syncState(state);
    applyMiniModeUI(!!state.miniMode, !!(syncHostFrame && state.miniMode));
    syncOnboardingUI();
    updateHud();
    syncAudioLoops();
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
      aiSession.active = !!snap.active;
      aiSession.count = snap.count || (snap.active ? 1 : 0);
      world.setAiActive(aiSession.active);
      updateHud();
    });

    host.on("lifecycle", function (info) {
      if (!info) return;
      if (typeof info.alwaysOnTop === "boolean" && state.alwaysOnTop !== info.alwaysOnTop) {
        state.alwaysOnTop = info.alwaysOnTop;
        updateHud();
      }
    });

    // Hydrate persisted state from AtAt's real ExtensionStorageStore (survives restarts!)
    if (typeof host.getStorage === "function") {
      host.getStorage(STORAGE_KEY).then(function (raw) {
        if (!raw) return;
        const parsed = (typeof raw === "string") ? JSON.parse(raw) : raw;
        if (!parsed || typeof parsed !== "object") return;
        const hostPin = (typeof host.alwaysOnTop === "boolean") ? host.alwaysOnTop : parsed.alwaysOnTop;
        state = mergeSavedState(parsed);
        if (typeof hostPin === "boolean") state.alwaysOnTop = hostPin;
        applyFullStateToUI(true);
      }).catch(function () {});
    }

    if (typeof host.ready === "function") host.ready();
  }

  // ── Resize Observer & Initial Boot ──
  function syncViewport() {
    if (!state.miniMode && window.innerWidth >= 560) {
      state.curWidth = window.innerWidth;
    }
    world.resize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener("resize", syncViewport);

  applyFullStateToUI();
  syncViewport();

  // ── QA / Demo Harness Debug Handle ──
  window.__orbCoveDebug = {
    getState: function () { return state; },
    pulseKey: function (kid, isAi) { handleKeyPulse(kid || "H", !!isAi, false); },
    setSunMood: function (m) { state.sunMood = m === "golden" ? "golden" : "morning"; world.setSunMood(state.sunMood); updateHud(); },
    setNight: function (g) { state.sunMood = g ? "golden" : "morning"; world.setSunMood(state.sunMood); updateHud(); },
    setMini: function (m) { applyMiniModeUI(!!m, false); },
    setAi: function (on) { aiSession.active = !!on; world.setAiActive(!!on); updateHud(); },
    setDetail: function (on) { state.detailMode = !!on; world.setDetailMode(!!on); updateHud(); },
    openSheet: function (w, s) { openSheet(w, s); },
    closeSheet: function () { closeSheet(); },
    enterPaint: function (sid) { enterPaintMode("soil", sid || "rose"); },
    exitPaint: function () { exitPaintMode(); },
    applyPreset: function (pid) {
      const pr = DATA.GARDEN_PRESETS.find(function (x) { return x.id === pid; });
      if (!pr) return;
      state.soils = Object.assign({}, pr.soils);
      const nextBldgs = {};
      Object.keys(state.buildings).forEach(function (bk) {
        if (state.soils[bk] === "path") nextBldgs[bk] = state.buildings[bk];
      });
      state.buildings = nextBldgs;
      state.plots = createStarterPlots(state.soils);
      Object.keys(state.buildings).forEach(function (bk) { delete state.plots[bk]; });
      world.syncState(state);
    },
    setDraft: function (flowerIds, wrapId) {
      if (wrapId) previewWrapId = wrapId;
      const pool = state.basket.slice();
      const picked = [];
      (flowerIds || []).forEach(function (fid) {
        let idx = pool.findIndex(function (x) { return x.flowerId === fid; });
        if (idx >= 0) picked.push(pool.splice(idx, 1)[0].uid);
      });
      bouquetDraftUids = picked;
      if (activeSheet !== "bouquet" || activeSubTab !== "compose") openSheet("bouquet", "compose");
      if (wrapId) previewWrapId = wrapId;
      if (typeof window.__refreshBqWorkbench === "function") window.__refreshBqWorkbench();
    },
    autoBouquet: function () {
      openSheet("bouquet", "compose");
      const btn = document.getElementById("btn-bq-auto");
      if (btn) btn.click();
    },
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
    showRails: function (on) { rootEl.classList.toggle("hud-pinned", !!on); },
    toggleHeat: function () { toggleHeatmap(true); },
    togglePin: function () { toggleAlwaysOnTop(true); },
    triggerMiniBloom: function (flId, dew) {
      const fl = DATA.FLOWER_BY_ID[flId || "tulip"];
      if (fl) showMiniBloom(fl, !!dew, 1);
    },
  };
})();
