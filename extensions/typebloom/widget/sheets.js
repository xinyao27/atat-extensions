/* Typebloom — AtAt Popover Sheets (花艺台 / 商店 / 图鉴 / 设置) */
window.createBloomSheets = function createBloomSheets(ctx) {
  const DATA = ctx.DATA;
  const LOCK_SVG = ctx.LOCK_SVG;
  const el = ctx.dom;

  let activeSheet = null;
  let activeSubTab = "";
  let bouquetDraftUids = [];
  let previewWrapId = "kraft";
  let lastAddedStemUid = "";
  let bqBusy = false;
  let cinchTimer = null;
  let looseArmTimer = null;
  let selectedCodexFlowerId = "tulip";
  let liveRefreshWorkbench = null;

  const FOLIAGE_EUCALYPTUS = "assets/garden_ui/foliage_eucalyptus.png";
  const FOLIAGE_FERN = "assets/garden_ui/foliage_fern.png";
  const ROLE_RANK = { line: 0, focal: 1, filler: 2 };

  function stemValue(it) {
    const fl = it && DATA.FLOWER_BY_ID[it.flowerId];
    return fl ? fl.price * (it.dew ? 2.1 : 1.0) : 0;
  }

  function calcGalleryPrice(g) {
    const archMult = 1 + ctx.countTotalBuilding("arch") * 0.15;
    if (g && Array.isArray(g.stems) && g.stems.length >= 3) {
      const ev = DATA.evaluateBouquet(g.stems, g.wrapId || "kraft");
      if (ev && isFinite(ev.price) && ev.price > 0) return Math.round(ev.price * archMult);
    }
    return (g && typeof g.price === "number" && isFinite(g.price) && g.price >= 0) ? Math.round(g.price) : 0;
  }

  // Automatic real-floristry layered composition:
  // Sorts stems into tall back silhouette (line) -> lush central heart (focal) -> airy front accents (filler)
  // with golden height/depth stagger, soft contact shadows, and horizontal mirror variety for duplicates.
  function composeFloristLayout(stems, wrapId) {
    const isVase = wrapId === "vase";
    const angleTight = isVase ? 0.72 : 1.0;
    const items = (stems || []).filter(function (st) { return !!(st && DATA.FLOWER_BY_ID[st.flowerId]); }).map(function (st, origIdx) {
      const fl = DATA.FLOWER_BY_ID[st.flowerId];
      return {
        stem: st,
        fl: fl,
        role: (fl && fl.role) || "focal",
        origIdx: origIdx,
      };
    });

    const ordered = items.slice().sort(function (a, b) {
      const ra = (a.role in ROLE_RANK) ? ROLE_RANK[a.role] : 1;
      const rb = (b.role in ROLE_RANK) ? ROLE_RANK[b.role] : 1;
      const dr = ra - rb;
      return dr !== 0 ? dr : (a.origIdx - b.origIdx);
    });

    const n = ordered.length;
    // Curated florist dome slots (xPx, yPx relative to stem anchor, deg, scale, z, bright)
    // Back slots rise delicately into the upper paper silhouette; focal blooms nestle inside the ivory tissue collar; front fillers tuck cleanly above the front lapel!
    const SLOT_TABLES = {
      1: [
        { x: 0,   y: -6,  deg: -2,  sc: 1.06, z: 6, br: 1.02 },
      ],
      2: [
        { x: -11, y: -13, deg: -14, sc: 0.98, z: 5, br: 0.96 },
        { x: 10,  y: -2,  deg: 13,  sc: 1.04, z: 7, br: 1.03 },
      ],
      3: [
        { x: -14, y: -15, deg: -18, sc: 0.96, z: 4, br: 0.93 },
        { x: 14,  y: -12, deg: 17,  sc: 0.96, z: 5, br: 0.96 },
        { x: -1,  y: 1,   deg: -2,  sc: 1.06, z: 7, br: 1.04 },
      ],
      4: [
        { x: -15, y: -18, deg: -20, sc: 0.94, z: 4, br: 0.91 },
        { x: 15,  y: -15, deg: 19,  sc: 0.95, z: 5, br: 0.94 },
        { x: -7,  y: -3,  deg: -8,  sc: 1.04, z: 6, br: 1.02 },
        { x: 9,   y: 6,   deg: 10,  sc: 0.98, z: 8, br: 1.04 },
      ],
      5: [
        { x: -3,  y: -21, deg: -5,  sc: 0.94, z: 3, br: 0.89 },
        { x: -18, y: -14, deg: -22, sc: 0.93, z: 4, br: 0.92 },
        { x: 17,  y: -12, deg: 21,  sc: 0.94, z: 5, br: 0.94 },
        { x: -8,  y: 0,   deg: -9,  sc: 1.05, z: 7, br: 1.02 },
        { x: 9,   y: 8,   deg: 11,  sc: 0.98, z: 8, br: 1.05 },
      ],
    };

    const slots = SLOT_TABLES[Math.min(5, Math.max(1, n))] || SLOT_TABLES[3];
    const seenCounts = {};

    return ordered.map(function (it, idx) {
      const slot = slots[idx] || slots[slots.length - 1];
      const dupIdx = seenCounts[it.fl.id] || 0;
      seenCounts[it.fl.id] = dupIdx + 1;

      // Subtle per-role height & scale craft adjustments
      let extraY = 0;
      let extraSc = 1.0;
      if (it.role === "line") {
        extraY = -5;
        extraSc = it.fl.id === "lavender" ? 1.04 : 1.0;
      } else if (it.role === "focal") {
        extraY = 1;
        extraSc = it.fl.id === "hydrangea" ? 1.04 : 1.01;
      } else if (it.role === "filler") {
        extraY = isVase ? 0 : 4;
        extraSc = 0.96;
      }

      // Mirror alternate duplicate stems or right-leaning lily/tulip gracefully outward
      let flipX = (dupIdx % 2 === 1) ? -1 : 1;
      if (it.fl.id === "lily" && slot.deg > 4) flipX = -1;

      return {
        stem: it.stem,
        fl: it.fl,
        x: slot.x * angleTight,
        y: slot.y + extraY + (isVase ? -3 : 0),
        deg: slot.deg * angleTight,
        sc: slot.sc * extraSc * (isVase ? 0.96 : 1.0),
        flipX: flipX,
        z: slot.z,
        br: slot.br,
      };
    });
  }

  function renderFoliageHtml(stemCount, wrapId, isMini) {
    if (!stemCount) return "";
    const isVase = wrapId === "vase";
    const k = isMini ? 0.34 : 1.0;
    const ang = isVase ? 0.72 : 1.0;
    const yBase = (isVase ? -2 : 0) * k;
    const sprigs = [
      { src: FOLIAGE_EUCALYPTUS, x: -17 * ang * k, y: (-13 * k) + yBase, deg: -22 * ang, sc: 0.90, flip: 1,  z: 2, op: 0.92 },
      { src: FOLIAGE_EUCALYPTUS, x:  16 * ang * k, y: (-11 * k) + yBase, deg:  21 * ang, sc: 0.88, flip: -1, z: 2, op: 0.92 },
      { src: FOLIAGE_FERN,       x:  -5 * ang * k, y: ((isVase ? 6 : -2) * k) + yBase, deg: -9 * ang,  sc: isVase ? 0.78 : 0.68, flip: 1,  z: 6, op: 0.88 },
    ];
    if (stemCount >= 3) {
      sprigs.push({ src: FOLIAGE_FERN, x: 10 * ang * k, y: ((isVase ? 8 : 0) * k) + yBase, deg: 13 * ang, sc: isVase ? 0.74 : 0.66, flip: -1, z: 6, op: 0.86 });
    }
    return sprigs.map(function (sp) {
      return '<img class="bq-foliage-img" src="' + sp.src + '" alt="" style="z-index:' + sp.z + ';opacity:' + sp.op + ';transform:translate(calc(-50% + ' + sp.x.toFixed(1) + 'px), ' + sp.y.toFixed(1) + 'px) rotate(' + sp.deg.toFixed(1) + 'deg) scale(' + (sp.sc * sp.flip).toFixed(3) + ',' + sp.sc.toFixed(3) + ')" />';
    }).join("");
  }

  const BLDG_SHORT_BUFF = {
    lantern: "生长 +30%",
    sprinkler: "冷门催花",
    beehive: "35% 多采1枝",
    greenhouse: "晨露翻倍",
    arch: "售价 +15%",
  };
  const HAT_SWATCH = { none: "#2b2f38", fisher: "#e5c884", crown: "#f2c144" };

  // Sorted highest-multiplier first (includes both fixed-needs & color/variety recipes!)
  const RECIPES_BY_MULT = DATA.BOUQUET_RECIPES.slice().sort(function (a, b) { return b.mult - a.mult; });
  const NEED_RECIPES = RECIPES_BY_MULT.filter(function (r) { return Array.isArray(r.needs) && r.needs.length >= 3; });

  function pickStemsForRecipe(recipe, basket) {
    const byFl = {};
    basket.forEach(function (it) {
      if (!byFl[it.flowerId]) byFl[it.flowerId] = [];
      byFl[it.flowerId].push(it);
    });
    Object.keys(byFl).forEach(function (fid) {
      byFl[fid].sort(function (a, b) { return stemValue(b) - stemValue(a); });
    });
    function take(fid) {
      const arr = byFl[fid];
      if (!arr || !arr.length) return null;
      return arr.shift();
    }
    function bestVal(fid) {
      const arr = byFl[fid];
      return (arr && arr.length) ? stemValue(arr[0]) : 0;
    }

    if (recipe.id === "pure_poem") {
      const picked = [];
      const missingLabels = [];
      const l1 = take("lily");
      const c1 = take("chamomile");
      if (l1) picked.push(l1.uid); else missingLabels.push("铃兰");
      if (c1) picked.push(c1.uid); else missingLabels.push("洋甘菊");
      const remLily = bestVal("lily");
      const remCham = bestVal("chamomile");
      if (remLily > 0 || remCham > 0) {
        picked.push(take(remLily >= remCham ? "lily" : "chamomile").uid);
      } else if (missingLabels.length === 0) {
        missingLabels.push("铃兰或洋甘菊");
      }
      return { picked: picked, complete: picked.length >= 3 && missingLabels.length === 0, missingLabels: missingLabels };
    }

    if (Array.isArray(recipe.needs) && recipe.needs.length >= 3) {
      const picked = [];
      const missingCounts = {};
      recipe.needs.forEach(function (fid) {
        const item = take(fid);
        if (item) picked.push(item.uid);
        else missingCounts[fid] = (missingCounts[fid] || 0) + 1;
      });
      const missingLabels = Object.keys(missingCounts).map(function (fid) {
        const n = DATA.shortFlowerName(DATA.FLOWER_BY_ID[fid]);
        return missingCounts[fid] > 1 ? (n + "×" + missingCounts[fid]) : n;
      });
      return { picked: picked, complete: missingLabels.length === 0, missingLabels: missingLabels };
    }

    if (recipe.id === "hokkaido_rainbow") {
      const reqColors = [
        { g: "pink",  lbl: "粉花" },
        { g: "gold",  lbl: "黄花" },
        { g: "blue",  lbl: "蓝花" },
        { g: "white", lbl: "白花" },
      ];
      const picked = [];
      const missingLabels = [];
      reqColors.forEach(function (rc) {
        let best = null;
        let bestScore = -1;
        Object.keys(byFl).forEach(function (fid) {
          const fl = DATA.FLOWER_BY_ID[fid];
          if (!fl || fl.colorGroup !== rc.g || !byFl[fid].length) return;
          const sc = bestVal(fid);
          if (sc > bestScore) { bestScore = sc; best = fid; }
        });
        if (best) picked.push(take(best).uid);
        else missingLabels.push(rc.lbl);
      });
      return { picked: picked, complete: missingLabels.length === 0, missingLabels: missingLabels };
    }

    if (recipe.id === "full_garden") {
      const fids = Object.keys(byFl).filter(function (fid) { return byFl[fid].length > 0; }).sort(function (a, b) {
        return bestVal(b) - bestVal(a);
      });
      const picked = fids.slice(0, 5).map(function (fid) { return take(fid).uid; });
      const miss = Math.max(0, 5 - picked.length);
      return { picked: picked, complete: miss === 0, missingLabels: miss > 0 ? [miss + " 种不同鲜花"] : [] };
    }

    return { picked: [], complete: false, missingLabels: [] };
  }

  function findRecipeHint(draftIds, availByFlower) {
    if (!draftIds || draftIds.length === 0 || draftIds.length >= 5) return null;
    let best = null;
    Object.keys(availByFlower).forEach(function (fid) {
      if (!availByFlower[fid] || !availByFlower[fid].length) return;
      const testIds = draftIds.concat([fid]);
      if (testIds.length < 3) return;
      for (let i = 0; i < DATA.BOUQUET_RECIPES.length; i++) {
        const r = DATA.BOUQUET_RECIPES[i];
        if (r.match(testIds)) {
          if (!best || r.mult > best.recipe.mult) best = { recipe: r, needFlowerId: fid };
        }
      }
    });
    if (best) return best;

    if (draftIds.length === 1) {
      const f0 = draftIds[0];
      for (let i = 0; i < NEED_RECIPES.length; i++) {
        const r = NEED_RECIPES[i];
        if (r.id === "pure_poem") {
          if (f0 !== "lily" && f0 !== "chamomile") continue;
          const other = f0 === "lily" ? "chamomile" : "lily";
          const hasOther = availByFlower[other] && availByFlower[other].length >= 1;
          const totalPool = ((availByFlower.lily && availByFlower.lily.length) || 0) + ((availByFlower.chamomile && availByFlower.chamomile.length) || 0);
          if (hasOther && totalPool >= 2) return { recipe: r, needFlowerId: other, twoAway: true };
          continue;
        }
        if (r.needs.indexOf(f0) < 0) continue;
        // Require ALL remaining stems in r.needs to be currently available (no broken promises!)
        const remCounts = {};
        let removedOne = false;
        r.needs.forEach(function (fid) {
          if (!removedOne && fid === f0) { removedOne = true; return; }
          remCounts[fid] = (remCounts[fid] || 0) + 1;
        });
        const remKeys = Object.keys(remCounts);
        const allReady = remKeys.length > 0 && remKeys.every(function (fid) {
          return availByFlower[fid] && availByFlower[fid].length >= remCounts[fid];
        });
        if (allReady) {
          return { recipe: r, needFlowerId: remKeys[0], twoAway: true };
        }
      }
    }
    return null;
  }

  function autoPickBestBouquet() {
    const state = ctx.getState();
    if (state.basket.length < 3) return null;
    const byUid = {};
    state.basket.forEach(function (it) { byUid[it.uid] = it; });
    const sortedBasket = state.basket.slice().sort(function (a, b) { return stemValue(b) - stemValue(a); });
    const wrapId = previewWrapId || state.selectedWrap || "kraft";

    let bestUids = null;
    let bestScore = -1;

    function scoreCandidate(uids) {
      const ev = DATA.evaluateBouquet(uids.map(function (u) { return byUid[u]; }), wrapId);
      if (!ev) return;
      const bonus = (ev.isRecipe && !(state.codexRecipes && state.codexRecipes[ev.recipeId])) ? 18 : 0;
      const sc = ev.price + bonus;
      if (sc > bestScore) { bestScore = sc; bestUids = uids.slice(); }
    }

    for (let i = 0; i < RECIPES_BY_MULT.length; i++) {
      const r = RECIPES_BY_MULT[i];
      const attempt = pickStemsForRecipe(r, sortedBasket);
      if (!attempt.complete) continue;
      const res = attempt.picked.slice();
      const baseEval = DATA.evaluateBouquet(res.map(function (u) { return byUid[u]; }), wrapId);
      scoreCandidate(res);
      for (let s = 0; s < sortedBasket.length && res.length < 5; s++) {
        const it = sortedBasket[s];
        if (res.indexOf(it.uid) >= 0) continue;
        const cand = res.concat([it.uid]);
        const testEval = DATA.evaluateBouquet(cand.map(function (u) { return byUid[u]; }), wrapId);
        if (testEval && baseEval && testEval.isRecipe && testEval.mult >= baseEval.mult) {
          res.push(it.uid);
          scoreCandidate(res);
        }
      }
    }

    const seen = new Set();
    const variety = [];
    sortedBasket.forEach(function (it) {
      if (variety.length < 5 && !seen.has(it.flowerId)) { seen.add(it.flowerId); variety.push(it.uid); }
    });
    sortedBasket.forEach(function (it) {
      if (variety.length < 5 && variety.indexOf(it.uid) < 0) variety.push(it.uid);
    });
    if (variety.length >= 3) scoreCandidate(variety);
    const pureTop = sortedBasket.slice(0, Math.min(5, sortedBasket.length)).map(function (it) { return it.uid; });
    if (pureTop.length >= 3) scoreCandidate(pureTop);

    return bestUids;
  }

  function renderMiniGalleryBouquetHtml(stems, wrapId) {
    const wrap = DATA.WRAP_BY_ID[wrapId] || DATA.WRAPS[0];
    const isVase = wrap.id === "vase";
    const placed = composeFloristLayout(stems, wrap.id);
    const k = 0.34;
    const imgs = placed.map(function (p) {
      const tx = (p.x * k).toFixed(1);
      const ty = (p.y * k).toFixed(1);
      return '<img class="bq-stem-img" src="' + p.fl.sprite + '" alt="" style="z-index:' + p.z + ';filter:brightness(' + p.br + ') drop-shadow(0 1px 2px rgba(0,0,0,0.34));transform:translate(calc(-50% + ' + tx + 'px), ' + ty + 'px) rotate(' + p.deg.toFixed(1) + 'deg) scale(' + (p.sc * p.flipX).toFixed(3) + ',' + p.sc.toFixed(3) + ')" />';
    }).join("");
    return '<img class="bq-layer-back' + (isVase ? ' is-vase' : '') + '" src="' + wrap.back + '" alt="" />' +
      '<div class="bq-stems-layer' + (isVase ? ' is-vase' : '') + '">' + renderFoliageHtml(placed.length, wrap.id, true) + imgs + '</div>' +
      '<img class="bq-layer-front' + (isVase ? ' is-vase' : '') + '" src="' + wrap.front + '" alt="" />';
  }

  function setTabs(tabs) {
    if (!tabs || !tabs.length) { el.sheetTabs.hidden = true; return; }
    el.sheetTabs.hidden = false;
    el.sheetTabs.innerHTML = tabs.map(function (t) {
      return '<button class="atat-dial-btn' + (activeSubTab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>';
    }).join("");
    el.sheetTabs.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () {
        if (bqBusy) return;
        if (looseArmTimer) { clearTimeout(looseArmTimer); looseArmTimer = null; }
        activeSubTab = b.dataset.tab;
        ctx.playSfx("ui");
        render();
      };
    });
  }

  function open(which, sub, toggleIfSame) {
    if (cinchTimer) { clearTimeout(cinchTimer); cinchTimer = null; bqBusy = false; }
    if (looseArmTimer) { clearTimeout(looseArmTimer); looseArmTimer = null; }
    ctx.onBeforeOpen();
    if (activeSheet === which && (toggleIfSame || !sub || activeSubTab === sub)) { close(); return; }
    activeSheet = which;
    activeSubTab = sub || (which === "bouquet" ? "compose" : (which === "garden" ? "tiles" : (which === "codex" ? "flowers" : "all")));
    previewWrapId = ctx.getState().selectedWrap || "kraft";
    el.sheetEl.classList.toggle("compact", which === "settings");
    el.sheetBackdrop.hidden = false;
    ctx.playSfx("ui");
    render();
    ctx.updateHud();
  }

  function close(silent) {
    const wasOpen = !!activeSheet;
    if (cinchTimer) { clearTimeout(cinchTimer); cinchTimer = null; }
    if (looseArmTimer) { clearTimeout(looseArmTimer); looseArmTimer = null; }
    activeSheet = null;
    bqBusy = false;
    liveRefreshWorkbench = null;
    el.sheetBackdrop.hidden = true;
    if (wasOpen && !silent) ctx.playSfx("ui");
    ctx.updateHud();
  }

  // ── 1) 花艺台（宽屏双栏手作台 & 花束展柜）──
  function renderBouquetSheet() {
    const state = ctx.getState();
    el.sheetTitle.textContent = "花艺台";
    el.sheetSub.textContent = state.basket.length >= 36 ? (state.basket.length + "/48 枝") : (state.basket.length + " 枝");
    setTabs([
      { id: "compose", label: "扎花束" },
      { id: "gallery", label: "展柜 " + state.gallery.length + (state.gallery.length >= 20 ? "/24" : "") },
    ]);

    if (activeSubTab === "compose") {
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
          '<div id="bq-empty-nudge" class="bq-empty-nudge" hidden>' +
            '<span id="bq-empty-text"></span>' +
            '<button id="btn-bq-back-field" class="atat-btn primary" style="height:22px;font-size:10.5px">回花田种花</button>' +
          '</div>' +
          '<div id="bq-grid" class="flower-grid"></div>' +
          '<div class="bq-footer">' +
            '<div class="bq-footer-left">' +
              '<button id="btn-bq-auto" class="atat-btn" title="自动从花篮挑出最高售价搭配">一键配束</button>' +
              '<button id="btn-bq-clear" class="atat-btn ghost">清空</button>' +
              '<button id="btn-bq-loose" class="atat-btn ghost">散售</button>' +
            '</div>' +
            '<div class="bq-footer-right">' +
              '<button id="btn-bq-save" class="atat-btn">收藏</button>' +
              '<button id="btn-bq-sell" class="atat-btn primary">选 3 枝</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      el.sheetBody.appendChild(wb);

      const visEl = wb.querySelector("#bq-vis");
      const backImg = wb.querySelector("#bq-back");
      const stemsEl = wb.querySelector("#bq-stems");
      const frontImg = wb.querySelector("#bq-front");
      const dotsEl = wb.querySelector("#bq-dots");
      const wrapsEl = wb.querySelector("#bq-wraps");
      const nameWrapEl = wb.querySelector("#bq-name-wrap");
      const emptyNudgeEl = wb.querySelector("#bq-empty-nudge");
      const emptyTextEl = wb.querySelector("#bq-empty-text");
      const btnBackField = wb.querySelector("#btn-bq-back-field");
      const gridEl = wb.querySelector("#bq-grid");
      const btnSell = wb.querySelector("#btn-bq-sell");
      const btnSave = wb.querySelector("#btn-bq-save");
      const btnAuto = wb.querySelector("#btn-bq-auto");
      const btnClear = wb.querySelector("#btn-bq-clear");
      const btnLoose = wb.querySelector("#btn-bq-loose");
      wb.querySelector("#btn-bq-recipes").onclick = function () { if (!bqBusy) open("codex", "recipes"); };
      if (btnBackField) btnBackField.onclick = function () { close(); };

      function refreshWorkbench() {
        const st = ctx.getState();
        el.sheetSub.textContent = st.basket.length >= 36 ? (st.basket.length + "/48 枝") : (st.basket.length + " 枝");
        if (emptyNudgeEl && emptyTextEl) {
          const needMore = st.basket.length < 3;
          emptyNudgeEl.hidden = !needMore;
          if (needMore) {
            emptyTextEl.textContent = st.basket.length === 0
              ? "花篮还是空的，敲键盘种花采满 3 枝就能扎束"
              : ("还差 " + (3 - st.basket.length) + " 枝就能扎束（当前 " + st.basket.length + "/3）");
          }
        }
        const byUid = {};
        st.basket.forEach(function (item) { byUid[item.uid] = item; });
        bouquetDraftUids = bouquetDraftUids.filter(function (u) { return !!byUid[u]; });
        const draftStems = bouquetDraftUids.map(function (u) { return byUid[u]; });
        const draftIds = draftStems.map(function (s) { return s.flowerId; });

        const usedSet = new Set(bouquetDraftUids);
        const availByFlower = {};
        st.basket.forEach(function (it) {
          if (usedSet.has(it.uid)) return;
          if (!availByFlower[it.flowerId]) availByFlower[it.flowerId] = [];
          availByFlower[it.flowerId].push(it);
        });

        const wrap = DATA.WRAP_BY_ID[previewWrapId] || DATA.WRAPS[0];
        const wrapOwned = !!st.unlockedWraps[wrap.id];
        const evalRes = DATA.evaluateBouquet(draftStems, wrap.id);
        const archMult = 1 + ctx.countTotalBuilding("arch") * 0.15;
        const finalPrice = evalRes ? Math.round(evalRes.price * archMult) : 0;
        const hint = (!evalRes || !evalRes.isRecipe) ? findRecipeHint(draftIds, availByFlower) : null;

        if (backImg.getAttribute("src") !== wrap.back) backImg.src = wrap.back;
        if (frontImg.getAttribute("src") !== wrap.front) frontImg.src = wrap.front;
        const isVase = wrap.id === "vase";
        backImg.classList.toggle("is-vase", isVase);
        stemsEl.classList.toggle("is-vase", isVase);
        frontImg.classList.toggle("is-vase", isVase);
        const placed = composeFloristLayout(draftStems, wrap.id);
        stemsEl.innerHTML = renderFoliageHtml(placed.length, wrap.id, false) + placed.map(function (p) {
          const popCls = (p.stem.uid === lastAddedStemUid) ? " just-in" : "";
          const tf = "translate(calc(-50% + " + p.x.toFixed(1) + "px), " + p.y.toFixed(1) + "px) rotate(" + p.deg.toFixed(1) + "deg) scale(" + (p.sc * p.flipX).toFixed(3) + "," + p.sc.toFixed(3) + ")";
          return '<button class="bq-stem-btn' + popCls + '" data-rm="' + p.stem.uid + '" data-flower="' + p.fl.id + '" title="移出 ' + DATA.shortFlowerName(p.fl) + '" style="z-index:' + p.z + ';transform:' + tf + '"><img src="' + p.fl.sprite + '" alt="' + DATA.shortFlowerName(p.fl) + '" style="filter:brightness(' + p.br + ') drop-shadow(0 4px 7px rgba(0,0,0,0.38))" /></button>';
        }).join("");
        lastAddedStemUid = "";

        dotsEl.innerHTML = [0, 1, 2, 3, 4].map(function (idx) {
          const stem = draftStems[idx];
          if (!stem) return '<span class="bq-dot-slot"></span>';
          const fl = DATA.FLOWER_BY_ID[stem.flowerId];
          return '<button class="bq-dot-slot filled" data-rm="' + stem.uid + '" title="移出 ' + DATA.shortFlowerName(fl) + '" style="background:' + (fl ? fl.hex : "#fff") + '"></button>';
        }).join("");

        function bindRemove(container) {
          container.querySelectorAll("[data-rm]").forEach(function (b) {
            b.onclick = function () {
              if (bqBusy) return;
              bouquetDraftUids = bouquetDraftUids.filter(function (u) { return u !== b.dataset.rm; });
              ctx.playSfx("ui");
              refreshWorkbench();
            };
          });
        }
        bindRemove(stemsEl);
        bindRemove(dotsEl);

        wrapsEl.innerHTML = DATA.WRAPS.map(function (w) {
          const owned = !!st.unlockedWraps[w.id];
          const cls = "bq-wrap-chip" + (previewWrapId === w.id ? " active" : "") + (owned ? "" : " locked");
          return '<button class="' + cls + '" data-wrap="' + w.id + '" title="' + w.name + ' · +' + Math.round((w.bonus - 1) * 100) + '%">' +
            '<i class="swatch-dot" style="background:' + w.swatch + '"></i>' +
            (w.shortName || w.name) + (owned ? '' : LOCK_SVG) +
            '</button>';
        }).join("");
        wrapsEl.querySelectorAll("[data-wrap]").forEach(function (b) {
          b.onclick = function () {
            if (bqBusy) return;
            previewWrapId = b.dataset.wrap;
            if (st.unlockedWraps[previewWrapId]) {
              st.selectedWrap = previewWrapId;
              ctx.scheduleSave();
            }
            ctx.playSfx("ui");
            refreshWorkbench();
          };
        });

        if (evalRes) {
          const bonusPct = Math.round((wrap.bonus - 1) * 100);
          nameWrapEl.innerHTML =
            '<span class="bq-title">' + evalRes.name + '</span>' +
            (evalRes.isRecipe ? '<span class="atat-tag accent">×' + evalRes.mult + '</span>' : '') +
            (!wrapOwned ? '<span class="atat-tag gold">试看 +' + bonusPct + '% · 可售 ' + finalPrice + '金</span>' : '');
        } else if (hint && hint.needFlowerId) {
          const nf = DATA.FLOWER_BY_ID[hint.needFlowerId];
          nameWrapEl.innerHTML = '<span class="bq-compass">' + (hint.twoAway ? '加 ' : '差 1 枝 ') + DATA.shortFlowerName(nf) + ' → ' + hint.recipe.name + ' ×' + hint.recipe.mult + '</span>';
        } else {
          nameWrapEl.innerHTML = '<span class="bq-compass idle">' + (draftStems.length === 0 ? '点花插束（3–5 枝）' : ('再选 ' + (3 - draftStems.length) + ' 枝成束')) + '</span>';
        }

        gridEl.innerHTML = "";
        DATA.FLOWERS.forEach(function (fl) {
          const list = availByFlower[fl.id] || [];
          const hasDew = list.some(function (x) { return x.dew; });
          const isHinted = !!(hint && hint.needFlowerId === fl.id && list.length > 0 && draftStems.length < 5);
          const sdef = DATA.SOILS[fl.soil];
          const btn = document.createElement("button");
          btn.className = "fl-tile" + (list.length === 0 ? " empty" : "") + (isHinted ? " hint-glow" : "");
          btn.disabled = bqBusy || (list.length > 0 && draftStems.length >= 5);
          btn.title = list.length > 0
            ? (fl.name + (hasDew ? " · 晨露×2" : ""))
            : (fl.name + " · 种植于" + (sdef ? sdef.shortName : "花土"));
          btn.innerHTML =
            (hasDew ? '<span class="fl-tile-dew">×2</span>' : '') +
            (list.length > 0 ? '<span class="fl-tile-cnt">' + list.length + '</span>' : '') +
            '<img src="' + fl.sprite + '" alt="" />' +
            '<span class="fl-tile-name">' + DATA.shortFlowerName(fl) + '</span>';
          btn.onclick = function () {
            if (bqBusy) return;
            if (!list.length) {
              ctx.playSfx("ui");
              const growWhere = (fl.id === "tulip" || fl.id === "chamomile") ? "普通花土或" + (sdef ? sdef.shortName : "彩土") : (sdef ? sdef.shortName : "彩花土");
              ctx.showToast("花篮暂无" + DATA.shortFlowerName(fl) + "，在" + growWhere + "上敲字即可采到");
              return;
            }
            if (bouquetDraftUids.length >= 5) return;
            const pick = list.find(function (x) { return x.dew; }) || list[0];
            bouquetDraftUids.push(pick.uid);
            lastAddedStemUid = pick.uid;
            ctx.playSfx("ui");
            refreshWorkbench();
          };
          gridEl.appendChild(btn);
        });

        btnClear.disabled = draftStems.length === 0 || bqBusy;
        const looseSum = st.basket.reduce(function (acc, it) {
          const fl = DATA.FLOWER_BY_ID[it.flowerId];
          return acc + (fl ? Math.round(fl.price * (it.dew ? 2.1 : 1.0)) : 0);
        }, 0);
        btnLoose.disabled = st.basket.length === 0 || bqBusy;
        btnLoose.title = st.basket.length ? ("散售全部 " + st.basket.length + " 枝花（+" + looseSum + "金，低于扎花束倍率）") : "花篮为空";
        if (looseArmed && st.basket.length > 0) {
          btnLoose.classList.add("armed-danger");
          btnLoose.textContent = "确认全部 +" + looseSum + "金";
        } else {
          looseArmed = false;
          btnLoose.classList.remove("armed-danger");
          btnLoose.textContent = "散售";
        }
        btnAuto.disabled = st.basket.length < 3 || bqBusy;
        if (!wrapOwned) {
          btnSell.disabled = bqBusy;
          btnSell.textContent = "解锁" + wrap.shortName + " · " + wrap.price + "金";
          btnSell.title = evalRes ? ("解锁后此束可售 +" + finalPrice + "金（包装加成 +" + Math.round((wrap.bonus - 1) * 100) + "%）") : (wrap.name + " · +" + Math.round((wrap.bonus - 1) * 100) + "%");
          btnSave.disabled = true;
        } else {
          btnSell.disabled = !evalRes || bqBusy;
          btnSell.textContent = evalRes ? ("扎束售出 +" + finalPrice + "金") : ("再选 " + (3 - draftStems.length) + " 枝");
          btnSell.title = "";
          btnSave.disabled = !evalRes || bqBusy;
        }
      }

      let looseArmed = false;
      function disarmLoose() {
        looseArmed = false;
        if (looseArmTimer) { clearTimeout(looseArmTimer); looseArmTimer = null; }
        btnLoose.classList.remove("armed-danger");
        btnLoose.textContent = "散售";
      }

      function runCinchAndConsume(mode) {
        if (bqBusy || cinchTimer) return;
        const st = ctx.getState();
        const wrap = DATA.WRAP_BY_ID[previewWrapId] || DATA.WRAPS[0];
        if (!st.unlockedWraps[wrap.id]) {
          if (st.coins < wrap.price) { ctx.showToast("还差 " + (wrap.price - st.coins) + " 金"); return; }
          st.coins -= wrap.price;
          st.unlockedWraps[wrap.id] = true;
          st.selectedWrap = wrap.id;
          ctx.playSfx("recipe");
          ctx.showToast("已解锁 " + wrap.name);
          ctx.updateHud(); ctx.scheduleSave(); refreshWorkbench();
          return;
        }
        const byUid = {};
        st.basket.forEach(function (item) { byUid[item.uid] = item; });
        const draftStems = bouquetDraftUids.map(function (u) { return byUid[u]; }).filter(Boolean);
        const evalRes = DATA.evaluateBouquet(draftStems, wrap.id);
        if (!evalRes) return;
        const consumedUids = new Set(draftStems.map(function (s) { return s.uid; }));
        const finalPrice = Math.round(evalRes.price * (1 + ctx.countTotalBuilding("arch") * 0.15));

        bqBusy = true;
        visEl.classList.remove("cinch");
        void visEl.offsetWidth;
        visEl.classList.add("cinch");
        const isNewRecipe = evalRes.isRecipe && !st.codexRecipes[evalRes.recipeId];
        ctx.playSfx(isNewRecipe ? "recipe" : "bouquet");

        cinchTimer = setTimeout(function () {
          cinchTimer = null;
          const liveIds = new Set(st.basket.map(function (x) { return x.uid; }));
          let allPresent = true;
          consumedUids.forEach(function (u) { if (!liveIds.has(u)) allPresent = false; });
          if (!allPresent) {
            bqBusy = false;
            visEl.classList.remove("cinch");
            if (activeSheet === "bouquet" && activeSubTab === "compose") refreshWorkbench();
            return;
          }

          st.basket = st.basket.filter(function (x) { return !consumedUids.has(x.uid); });
          st.totalBouquets = (st.totalBouquets || 0) + 1;
          if (evalRes.isRecipe) st.codexRecipes[evalRes.recipeId] = (st.codexRecipes[evalRes.recipeId] || 0) + 1;
          if (mode === "sell") {
            st.coins += finalPrice;
            ctx.flyCoinsToHud(6);
            ctx.world.celebrateBouquet(evalRes.name + " +" + finalPrice + "金");
            ctx.showToast((isNewRecipe ? "新配方 · " : "") + evalRes.name + " +" + finalPrice + "金");
          } else {
            const overflowed = st.gallery.length >= 24;
            st.gallery.unshift({
              id: "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
              name: evalRes.name,
              isRecipe: evalRes.isRecipe,
              wrapId: wrap.id,
              price: evalRes.price,
              stems: draftStems.map(function (s) { return { flowerId: s.flowerId, dew: s.dew }; }),
              date: ctx.todayKey(),
            });
            if (st.gallery.length > 24) st.gallery.pop();
            ctx.world.celebrateBouquet("收藏 · " + evalRes.name);
            ctx.showToast(overflowed ? ("已收藏「" + evalRes.name + "」（展柜满 24 束已替换最早一束）") : ("已收藏「" + evalRes.name + "」"));
            if (activeSheet === "bouquet") {
              setTabs([
                { id: "compose", label: "扎花束" },
                { id: "gallery", label: "展柜 " + st.gallery.length + (st.gallery.length >= 20 ? "/24" : "") },
              ]);
            }
          }
          bouquetDraftUids = [];
          bqBusy = false;
          visEl.classList.remove("cinch");
          ctx.updateHud(); ctx.scheduleSave();
          if (activeSheet === "bouquet") {
            if (activeSubTab === "compose") refreshWorkbench();
            else render();
          }
        }, 420);
      }

      btnSell.onclick = function () { disarmLoose(); runCinchAndConsume("sell"); };
      btnSave.onclick = function () { disarmLoose(); runCinchAndConsume("save"); };
      btnClear.onclick = function () {
        disarmLoose();
        if (bqBusy || !bouquetDraftUids.length) return;
        bouquetDraftUids = [];
        ctx.playSfx("ui");
        refreshWorkbench();
      };
      btnAuto.onclick = function () {
        disarmLoose();
        if (bqBusy) return;
        const picked = autoPickBestBouquet();
        if (!picked) { ctx.showToast("至少需要 3 枝花"); return; }
        bouquetDraftUids = picked;
        lastAddedStemUid = picked[picked.length - 1];
        ctx.playSfx("ui");
        refreshWorkbench();
      };
      btnLoose.onclick = function () {
        const st = ctx.getState();
        if (bqBusy || !st.basket.length) return;
        const sum = st.basket.reduce(function (acc, it) {
          const fl = DATA.FLOWER_BY_ID[it.flowerId];
          return acc + (fl ? Math.round(fl.price * (it.dew ? 2.1 : 1.0)) : 0);
        }, 0);
        if (!looseArmed) {
          looseArmed = true;
          btnLoose.classList.add("armed-danger");
          btnLoose.textContent = "确认全部 +" + sum + "金";
          ctx.playSfx("ui");
          if (looseArmTimer) clearTimeout(looseArmTimer);
          looseArmTimer = setTimeout(disarmLoose, 3200);
          return;
        }
        disarmLoose();
        st.coins += sum;
        st.basket = [];
        bouquetDraftUids = [];
        ctx.flyCoinsToHud(5);
        ctx.playSfx("bouquet");
        ctx.showToast("散售全部花篮 +" + sum + "金");
        ctx.updateHud(); ctx.scheduleSave(); refreshWorkbench();
      };

      liveRefreshWorkbench = refreshWorkbench;
      // First-bouquet delight: auto-load a curated 3-stem bouquet preview so player immediately sees & sells their 1st bouquet!
      if ((state.totalBouquets || 0) === 0 && state.basket.length >= 3 && bouquetDraftUids.length === 0) {
        const firstPick = autoPickBestBouquet();
        if (firstPick && firstPick.length >= 3) bouquetDraftUids = firstPick;
      }
      refreshWorkbench();
      return;
    }

    if (!state.gallery.length) {
      el.sheetBody.innerHTML = '<div class="atat-empty">暂无收藏花束</div>';
      return;
    }
    const gal = document.createElement("div");
    gal.className = "gallery-grid";
    state.gallery.forEach(function (g) {
      const livePrice = calcGalleryPrice(g);
      const card = document.createElement("div");
      card.className = "gal-card";
      card.innerHTML =
        '<div class="gal-mini-vis">' + renderMiniGalleryBouquetHtml(g.stems, g.wrapId) + '</div>' +
        '<div class="gal-meta">' +
          '<div class="gal-name">' + g.name + '</div>' +
          '<div class="gal-sub">' + g.stems.length + ' 枝 · ' + livePrice + '金</div>' +
          '<button class="atat-btn" style="height:22px;font-size:10.5px;margin-top:5px">售出</button>' +
        '</div>';
      card.querySelector("button").onclick = function () {
        const pay = calcGalleryPrice(g);
        state.coins += pay;
        state.gallery = state.gallery.filter(function (x) { return x.id !== g.id; });
        ctx.flyCoinsToHud(5);
        ctx.playSfx("bouquet");
        ctx.showToast(g.name + " +" + pay + "金");
        ctx.updateHud(); ctx.scheduleSave(); render();
      };
      gal.appendChild(card);
    });
    el.sheetBody.appendChild(gal);
  }

  // ── 2) 商店（逐块购入彩花土与水池 / 建筑与装扮 — Keyboard Farm 养成节奏）──
  function renderGardenSheet() {
    const state = ctx.getState();
    el.sheetTitle.textContent = "商店";
    el.sheetSub.textContent = (state.coins || 0) + " 金";
    setTabs([
      { id: "tiles", label: "地块" },
      { id: "bldgs", label: "建筑与装扮" },
    ]);

    if (activeSubTab === "tiles") {
      const wrap = document.createElement("div");
      wrap.className = "shop-tile-rows";
      const rowFlowers = document.createElement("div");
      rowFlowers.className = "shop-tile-row-4";
      const rowSpecial = document.createElement("div");
      rowSpecial.className = "shop-tile-row-3";
      const flowerSoils = ["rose", "honey", "indigo", "ivory"];

      DATA.SHOP_SOIL_ORDER.forEach(function (sid) {
        const s = DATA.SOILS[sid];
        if (!s || !s.buyable) return;
        const prog = DATA.getUnlockProgress(s.unlock, state);
        const bought = (state.tileBought && state.tileBought[sid]) || 0;
        const inv = (state.tileInventory && state.tileInventory[sid]) || 0;
        const price = DATA.getSoilTilePrice(sid, bought);
        const nextPrice = price + (s.priceStep || 10);
        const canAfford = (state.coins || 0) >= price;

        const card = document.createElement("button");
        card.className = "shop-tile-card" + (!prog.unlocked ? " is-locked" : "");
        card.title = prog.unlocked
          ? (s.name + "：" + s.desc + " · 当前 " + price + " 金，下一块 " + nextPrice + " 金")
          : (s.name + "：需累计" + prog.label + " " + prog.target + "（当前 " + prog.cur + "/" + prog.target + "）");
        card.innerHTML =
          (inv > 0 ? '<span class="kf-card-badge">库存 ' + inv + '</span>' : '') +
          '<div class="shop-tile-swatch" style="background:' + s.swatch + '"></div>' +
          '<div class="kf-card-name">' + s.shortName + '</div>' +
          '<div class="kf-card-sub">' + (s.shortHint || "") + '</div>' +
          (prog.unlocked
            ? '<span class="kf-card-price' + (canAfford ? ' gold' : '') + '">' + price + '金</span>'
            : '<span class="shop-lock-pill">' + price + '金 · ' + prog.label + ' ' + prog.cur + '/' + prog.target + '</span>');

        card.onclick = function () {
          if (!prog.unlocked) {
            ctx.playSfx("ui");
            ctx.showToast("还差 " + Math.max(1, prog.target - prog.cur) + " " + (prog.label === "花束" ? "束花" : "枝花") + "解锁「" + s.shortName + "」");
            return;
          }
          if ((state.coins || 0) < price) {
            ctx.showToast("还差 " + (price - (state.coins || 0)) + " 金");
            return;
          }
          state.coins -= price;
          if (!state.tileBought) state.tileBought = {};
          if (!state.tileInventory) state.tileInventory = {};
          state.tileBought[sid] = bought + 1;
          state.tileInventory[sid] = inv + 1;
          ctx.playSfx("plant");
          ctx.updateHud(); ctx.scheduleSave();
          ctx.showToast("购入 1 块" + s.shortName + "（库存 " + state.tileInventory[sid] + "）");
          render();
        };
        (flowerSoils.indexOf(sid) >= 0 ? rowFlowers : rowSpecial).appendChild(card);
      });
      wrap.appendChild(rowFlowers);
      wrap.appendChild(rowSpecial);
      el.sheetBody.appendChild(wrap);

      // Stock summary & 1-click jump into inline Edit Mode!
      const stockItems = [];
      DATA.SHOP_SOIL_ORDER.forEach(function (sid) {
        const cnt = (state.tileInventory && state.tileInventory[sid]) || 0;
        if (cnt > 0) stockItems.push({ sid: sid, s: DATA.SOILS[sid], cnt: cnt });
      });
      const bar = document.createElement("div");
      bar.className = "shop-stock-bar";
      const listHtml = stockItems.length
        ? stockItems.map(function (it) {
            return '<span class="shop-stock-item"><i class="swatch-dot" style="background:' + it.s.swatch + '"></i>' + it.s.shortName + ' ×' + it.cnt + '</span>';
          }).join("")
        : '<span>打字自动翻土开垦；购入彩土后可铺到常用键位</span>';
      bar.innerHTML =
        '<div class="shop-stock-list">' + listHtml + '</div>' +
        '<button id="btn-go-edit" class="atat-btn' + (stockItems.length ? ' primary' : '') + '">' + (stockItems.length ? '铺到花田 →' : '编排换位 →') + '</button>';
      bar.querySelector("#btn-go-edit").onclick = function () {
        const next = ctx.pickNextEditTool ? ctx.pickNextEditTool() : (stockItems.length ? { kind: "soil", id: stockItems[0].sid } : { kind: "swap", id: "" });
        ctx.enterPaintMode(next.kind, next.id);
      };
      el.sheetBody.appendChild(bar);
      return;
    }

    const g1 = document.createElement("div"); g1.className = "card-grid-5";
    DATA.BUILDINGS.forEach(function (b) {
      const prog = DATA.getUnlockProgress(b.unlock, state);
      const placed = ctx.countTotalBuilding(b.id);
      const inv = (state.bldgInventory && state.bldgInventory[b.id]) || 0;
      const ownedTotal = placed + inv;
      const maxed = ownedTotal >= b.max;
      const card = document.createElement("button");
      card.className = "kf-card" + (!prog.unlocked ? " is-locked" : ((maxed && inv === 0) ? " is-maxed" : ""));
      card.title = prog.unlocked
        ? (b.name + "：" + b.desc)
        : (b.name + "：需累计" + prog.label + " " + prog.target + "（当前 " + prog.cur + "/" + prog.target + "）");
      let pillHtml = "";
      if (!prog.unlocked) pillHtml = '<span class="shop-lock-pill">' + b.price + '金 · ' + prog.label + ' ' + prog.cur + '/' + prog.target + '</span>';
      else if (inv > 0) pillHtml = '<span class="kf-card-price primary">摆放 (' + inv + ')</span>';
      else if (maxed) pillHtml = '<span class="kf-card-price">已满</span>';
      else pillHtml = '<span class="kf-card-price' + ((state.coins || 0) >= b.price ? ' gold' : '') + '">' + b.price + '金</span>';

      card.innerHTML =
        '<span class="kf-card-badge">' + ownedTotal + '/' + b.max + '</span>' +
        '<img src="' + b.sprite + '" alt="" />' +
        '<div class="kf-card-name">' + b.name.replace(/^(庭院|铜制|杉木|迷你|爬藤)/, "") + '</div>' +
        '<div class="kf-card-sub">' + (BLDG_SHORT_BUFF[b.id] || "") + '</div>' +
        pillHtml;

      card.onclick = function () {
        if (!prog.unlocked) {
          ctx.playSfx("ui");
          ctx.showToast("还差 " + Math.max(1, prog.target - prog.cur) + " " + (prog.label === "花束" ? "束花" : "枝花") + "解锁「" + b.name + "」");
          return;
        }
        if (inv > 0) {
          ctx.enterPaintMode("building", b.id);
          return;
        }
        if (maxed) {
          ctx.playSfx("ui");
          ctx.showToast(b.name + "已达上限（" + b.max + "/" + b.max + "），可在风车编排中换位或收回");
          return;
        }
        if ((state.coins || 0) < b.price) { ctx.showToast("还差 " + (b.price - (state.coins || 0)) + " 金"); return; }
        state.coins -= b.price;
        if (!state.bldgInventory) state.bldgInventory = {};
        state.bldgInventory[b.id] = 1;
        ctx.playSfx("plant");
        ctx.updateHud(); ctx.scheduleSave();
        ctx.showToast("已购入 " + b.name + "，点选键位摆放");
        ctx.enterPaintMode("building", b.id);
      };
      g1.appendChild(card);
    });
    el.sheetBody.appendChild(g1);

    const hatHdr = document.createElement("div");
    hatHdr.className = "atat-group-label";
    hatHdr.textContent = "ORB 装扮";
    el.sheetBody.appendChild(hatHdr);

    const g2 = document.createElement("div"); g2.className = "card-grid-3";
    DATA.ORB_HATS.forEach(function (h) {
      const owned = !!state.ownedHats[h.id];
      const eq = state.equippedHat === h.id;
      const card = document.createElement("button");
      card.className = "kf-hat-card" + (eq ? " active" : "");
      card.innerHTML =
        '<div class="kf-hat-left">' +
          '<i class="kf-hat-dot" style="background:' + (HAT_SWATCH[h.id] || "#fff") + '"></i>' +
          '<span class="kf-card-name">' + h.name + '</span>' +
        '</div>' +
        '<span class="kf-card-price' + (eq ? ' primary' : (owned ? '' : ((state.coins || 0) >= h.price ? ' gold' : ''))) + '">' + (eq ? '佩戴中' : (owned ? '佩戴' : (h.price + '金'))) + '</span>';
      card.onclick = function () {
        if (!owned) {
          if (state.coins < h.price) { ctx.showToast("还差 " + (h.price - state.coins) + " 金"); return; }
          state.coins -= h.price;
          state.ownedHats[h.id] = true;
          ctx.playSfx("plant");
        } else {
          ctx.playSfx("ui");
        }
        state.equippedHat = h.id;
        ctx.world.setHat(h.id);
        ctx.updateHud(); ctx.scheduleSave(); render();
      };
      g2.appendChild(card);
    });
    el.sheetBody.appendChild(g2);
  }

  // ── 3) 图鉴（花卉 / 12 配方 / 热力图）──
  function renderCodexSheet() {
    const state = ctx.getState();
    const flFound = DATA.FLOWERS.filter(function (f) { return (state.codexFlowers[f.id] || 0) > 0; }).length;
    const rcFound = DATA.BOUQUET_RECIPES.filter(function (r) { return (state.codexRecipes[r.id] || 0) > 0; }).length;
    el.sheetTitle.textContent = "图鉴";
    el.sheetSub.textContent = flFound + "/" + DATA.FLOWERS.length + " 花 · " + rcFound + "/" + DATA.BOUQUET_RECIPES.length + " 配方";
    setTabs([
      { id: "flowers", label: "花卉" },
      { id: "recipes", label: "配方" },
      { id: "heat",    label: "热力图" },
    ]);

    if (activeSubTab === "flowers") {
      const split = document.createElement("div"); split.className = "codex-split";
      const left = document.createElement("div"); left.className = "codex-icon-grid";
      const right = document.createElement("div"); right.className = "codex-detail";

      function renderDetail(fid) {
        selectedCodexFlowerId = fid;
        left.querySelectorAll("button").forEach(function (b) { b.classList.toggle("selected", b.dataset.fid === fid); });
        const fl = DATA.FLOWER_BY_ID[fid] || DATA.FLOWERS[0];
        const cnt = state.codexFlowers[fl.id] || 0;
        const sdef = DATA.SOILS[fl.soil];
        const isStarter = fl.id === "chamomile" || fl.id === "tulip";
        right.innerHTML =
          '<img src="' + fl.sprite + '" alt="" style="' + (cnt === 0 ? 'filter:brightness(0.16);opacity:0.55' : '') + '" />' +
          '<div class="codex-detail-name">' + (cnt > 0 ? fl.name : "未发现") + '</div>' +
          '<div class="codex-detail-meta">' + (isStarter ? '基础花土 / ' : '') + (sdef ? sdef.shortName : "") + (cnt > 0 ? (' · 已采 ' + cnt + ' 枝') : '') + '</div>' +
          '<div class="codex-detail-note">' + (cnt > 0 ? fl.note : (isStarter ? "打字翻土开垦即可种出" : ("在商店购入「" + (sdef ? sdef.shortName : "") + "」后种出"))) + '</div>';
      }

      DATA.FLOWERS.forEach(function (fl) {
        const b = document.createElement("button");
        b.className = "codex-icon-btn" + ((state.codexFlowers[fl.id] || 0) === 0 ? " locked" : "");
        b.dataset.fid = fl.id;
        b.innerHTML = '<img src="' + fl.sprite + '" alt="" />';
        b.onclick = function () { ctx.playSfx("ui"); renderDetail(fl.id); };
        left.appendChild(b);
      });
      split.appendChild(left);
      split.appendChild(right);
      el.sheetBody.appendChild(split);
      renderDetail(selectedCodexFlowerId);
      return;
    }

    if (activeSubTab === "recipes") {
      const rg = document.createElement("div"); rg.className = "recipe-grid";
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
          const attempt = pickStemsForRecipe(r, state.basket);
          if (attempt.picked.length > 0) {
            bouquetDraftUids = attempt.picked;
            lastAddedStemUid = attempt.picked[attempt.picked.length - 1];
            open("bouquet", "compose");
            if (!attempt.complete && attempt.missingLabels.length > 0) {
              ctx.showToast("已填入 " + attempt.picked.length + " 枝，还缺 " + attempt.missingLabels.join("、"));
            }
            return;
          }
          if (attempt.missingLabels.length > 0) {
            ctx.playSfx("ui");
            ctx.showToast("花篮还缺 " + attempt.missingLabels.join("、"));
            return;
          }
          open("bouquet", "compose");
        };
        rg.appendChild(card);
      });
      el.sheetBody.appendChild(rg);
      return;
    }

    const row = document.createElement("div");
    row.className = "atat-row";
    const agCnt = state.agentRunsToday || 0;
    const agBonusPct = Math.min(100, agCnt * 12);
    const tilledCnt = DATA.KEYBOARD_LAYOUT.filter(function (k) {
      return k.id !== "SPACE" && state.soils[k.id] && state.soils[k.id] !== "grass";
    }).length;
    row.innerHTML =
      '<div class="atat-row-left"><div class="atat-row-text"><div class="atat-row-name">键盘敲击热力图</div>' +
      '<div class="atat-row-desc">已开垦 ' + tilledCnt + '/59 格 · 今日 ' + state.dailyKeyPresses + ' 键 · 采花 ' + state.totalHarvests + ' 枝' + (agCnt > 0 ? (' · Agent 肥力 +' + agBonusPct + '%') : ' · Agent 协作自动攒花肥') + '</div></div></div>' +
      '<button class="atat-switch' + (ctx.isHeatmapOn() ? ' on' : '') + '" aria-label="热力图开关"></button>';
    row.querySelector("button").onclick = function () {
      ctx.playSfx("ui");
      ctx.toggleHeatmap(true);
      if (!ctx.isHeatmapOn()) render();
    };
    el.sheetBody.appendChild(row);
  }

  // ── 4) 设置（单屏双栏）──
  function renderSettingsSheet() {
    const state = ctx.getState();
    const isGold = state.sunMood === "golden";
    el.sheetTitle.textContent = "设置";
    el.sheetSub.textContent = "";
    setTabs([]);

    const split = document.createElement("div"); split.className = "settings-split";
    const leftCol = document.createElement("div"); leftCol.className = "settings-col";
    const rightCol = document.createElement("div"); rightCol.className = "settings-col";
    leftCol.innerHTML = '<div class="settings-sec-lbl">画面与窗口</div>';
    rightCol.innerHTML = '<div class="settings-sec-lbl">声音与进度</div>';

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
        ctx.world.setSunMood(state.sunMood);
        ctx.playSfx("ui");
        ctx.syncAudioLoops(); ctx.updateHud(); ctx.scheduleSave(); render();
      };
    });
    leftCol.appendChild(moodRow);

    [
      { name: "动态桌面壁纸", get: function () { return !!state.wallpaperMode; }, toggle: function () { ctx.toggleWallpaperMode(false); } },
      { name: "窗口置顶", get: function () { return !!state.alwaysOnTop; }, toggle: function () { ctx.toggleAlwaysOnTop(true); } },
      { name: "滚轮缩放", get: function () { return !!state.wheelZoom; }, toggle: function () { state.wheelZoom = !state.wheelZoom; } },
      { name: "天空飘云", get: function () { return !!state.showClouds; }, toggle: function () { state.showClouds = !state.showClouds; ctx.world.setCloudsVisible(state.showClouds); } },
      { name: "键位字母", get: function () { return !!state.detailMode; }, toggle: function () { ctx.toggleKeyLetters(true); } },
      { name: "敲键热力图", get: function () { return !!ctx.isHeatmapOn(); }, toggle: function () { ctx.toggleHeatmap(true); } },
    ].forEach(function (sw) {
      const r = document.createElement("div");
      r.className = "atat-row";
      r.innerHTML = '<span class="atat-row-name">' + sw.name + '</span><button class="atat-switch' + (sw.get() ? ' on' : '') + '"></button>';
      const b = r.querySelector("button");
      b.onclick = function () {
        sw.toggle();
        b.classList.toggle("on", sw.get());
        ctx.playSfx("ui");
        ctx.scheduleSave();
      };
      leftCol.appendChild(r);
    });

    const muteRow = document.createElement("div");
    muteRow.className = "atat-row";
    muteRow.innerHTML = '<span class="atat-row-name">静音</span><button class="atat-switch' + (state.audio.muted ? ' on' : '') + '"></button>';
    const mBtn = muteRow.querySelector("button");
    mBtn.onclick = function () {
      state.audio.muted = !state.audio.muted;
      mBtn.classList.toggle("on", state.audio.muted);
      ctx.syncAudioLoops(); ctx.scheduleSave();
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
        '<input class="audio-slider" type="range" min="0" max="100" value="' + pct + '" style="--pct:' + pct + '%" />' +
        '<span class="audio-pct">' + pct + '%</span>';
      const inp = row.querySelector("input");
      const out = row.querySelector(".audio-pct");
      inp.oninput = function () {
        const v = Number(inp.value) / 100;
        inp.style.setProperty("--pct", Math.round(v * 100) + "%");
        state.audio[ch.key] = v;
        if (v > 0 && state.audio.muted) {
          state.audio.muted = false;
          mBtn.classList.remove("on");
        }
        out.textContent = Math.round(v * 100) + "%";
        ctx.syncAudioLoops();
        if (ch.key === "sfx") ctx.playSfx("bloom");
        if (ch.key === "keyTap") ctx.playSfx("key");
        ctx.scheduleSave();
      };
      rightCol.appendChild(row);
    });

    const resetRow = document.createElement("div");
    resetRow.className = "atat-row";
    resetRow.innerHTML = '<span class="atat-row-name">花田进度</span><button class="atat-btn danger-ghost" style="height:24px;font-size:11px">重新开荒</button>';
    const rBtn = resetRow.querySelector("button");
    let resetArmed = false;
    let resetArmTimer = null;
    rBtn.onclick = function () {
      if (!resetArmed) {
        resetArmed = true;
        rBtn.textContent = "再点确认清空";
        ctx.playSfx("ui");
        if (resetArmTimer) clearTimeout(resetArmTimer);
        resetArmTimer = setTimeout(function () {
          resetArmed = false;
          rBtn.textContent = "重新开荒";
        }, 3200);
        return;
      }
      if (resetArmTimer) clearTimeout(resetArmTimer);
      ctx.playSfx("ui");
      close(true);
      ctx.resetGardenFresh();
    };
    rightCol.appendChild(resetRow);

    split.appendChild(leftCol);
    split.appendChild(rightCol);
    el.sheetBody.appendChild(split);
  }

  function render() {
    if (!activeSheet) return;
    liveRefreshWorkbench = null;
    el.sheetBody.innerHTML = "";
    if (activeSheet === "bouquet") renderBouquetSheet();
    else if (activeSheet === "garden") renderGardenSheet();
    else if (activeSheet === "codex") renderCodexSheet();
    else if (activeSheet === "settings") renderSettingsSheet();
  }

  return {
    open: open,
    close: close,
    getActive: function () { return activeSheet; },
    refreshAfterHarvest: function () {
      if (!activeSheet) return;
      if (activeSheet === "bouquet") {
        if (bqBusy) return;
        if (activeSubTab === "compose" && liveRefreshWorkbench) liveRefreshWorkbench();
        else render();
      } else if (activeSheet === "garden" || activeSheet === "codex") {
        render();
      }
    },
    setDraftForDebug: function (flowerIds, wrapId) {
      const pool = ctx.getState().basket.slice();
      const picked = [];
      (flowerIds || []).forEach(function (fid) {
        const idx = pool.findIndex(function (x) { return x.flowerId === fid; });
        if (idx >= 0) picked.push(pool.splice(idx, 1)[0].uid);
      });
      bouquetDraftUids = picked;
      if (activeSheet !== "bouquet" || activeSubTab !== "compose") open("bouquet", "compose");
      if (wrapId) previewWrapId = wrapId;
      if (liveRefreshWorkbench) liveRefreshWorkbench();
    },
  };
};
