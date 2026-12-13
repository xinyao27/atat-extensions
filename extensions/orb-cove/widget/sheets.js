/* Orb Bloom (花风湾) — AtAt Popover Sheets (花艺台 / 花田 / 图鉴 / 设置) */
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
  let selectedCodexFlowerId = "tulip";
  let liveRefreshWorkbench = null;

  const ANGLES_BY_COUNT = { 1: [0], 2: [-15, 15], 3: [-22, 0, 22], 4: [-26, -9, 9, 26], 5: [-28, -14, 0, 14, 28] };
  const PRESET_SWATCHES = {
    monet: ["#e59285", "#efc862", "#8ab3e5", "#a1c482"],
    hokkaido: ["#a1c482", "#e59285", "#efc862", "#8ab3e5"],
    sunrise: ["#e59285", "#efc862", "#efc862", "#8ab3e5"],
    kyoto: ["#96b47a", "#a1c482", "#8ab3e5", "#e59285"],
  };
  const BLDG_SHORT_BUFF = {
    lantern: "生长 +30%",
    sprinkler: "自动浇水",
    beehive: "多采 1 枝",
    greenhouse: "晨露翻倍",
    arch: "售价 +15%",
  };
  const HAT_SWATCH = { none: "#2b2f38", fisher: "#e5c884", crown: "#f2c144" };

  // Derived directly from DATA.BOUQUET_RECIPES (single source of truth!)
  const NEED_RECIPES = DATA.BOUQUET_RECIPES
    .filter(function (r) { return Array.isArray(r.needs) && r.needs.length >= 3; })
    .slice()
    .sort(function (a, b) { return b.mult - a.mult; });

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
          break;
        }
      }
    });
    if (best) return best;

    if (draftIds.length === 1) {
      const f0 = draftIds[0];
      for (let i = 0; i < NEED_RECIPES.length; i++) {
        const r = NEED_RECIPES[i];
        if (r.needs.indexOf(f0) < 0) continue;
        for (let j = 0; j < r.needs.length; j++) {
          const cand = r.needs[j];
          if (cand !== f0 && availByFlower[cand] && availByFlower[cand].length) {
            return { recipe: r, needFlowerId: cand, twoAway: true };
          }
        }
      }
    }
    return null;
  }

  function autoPickBestBouquet() {
    const state = ctx.getState();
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

    for (let i = 0; i < NEED_RECIPES.length; i++) {
      const r = NEED_RECIPES[i];
      const counts = {};
      r.needs.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });
      const canBuild = Object.keys(counts).every(function (id) {
        return byFl[id] && byFl[id].length >= counts[id];
      });
      if (!canBuild) continue;
      const res = r.needs.map(function (id) { return take(id).uid; });
      const extra = state.basket.find(function (it) {
        return res.indexOf(it.uid) < 0 && r.needs.indexOf(it.flowerId) < 0;
      });
      if (extra) res.push(extra.uid);
      return res;
    }

    const seen = new Set();
    const picked = [];
    state.basket.forEach(function (it) {
      if (picked.length < 4 && !seen.has(it.flowerId)) { seen.add(it.flowerId); picked.push(it.uid); }
    });
    state.basket.forEach(function (it) {
      if (picked.length < 3 && picked.indexOf(it.uid) < 0) picked.push(it.uid);
    });
    return picked.length >= 3 ? picked : null;
  }

  function renderMiniGalleryBouquetHtml(stems, wrapId) {
    const wrap = DATA.WRAP_BY_ID[wrapId] || DATA.WRAPS[0];
    const angs = ANGLES_BY_COUNT[stems.length] || [0];
    const imgs = stems.map(function (st, i) {
      const fl = DATA.FLOWER_BY_ID[st.flowerId];
      if (!fl) return "";
      const deg = angs[i] || 0;
      return '<img class="bq-stem-img" src="' + fl.sprite + '" alt="" style="transform:translate(calc(-50% + ' + (deg * 0.36).toFixed(1) + 'px),0) rotate(' + deg + 'deg)" />';
    }).join("");
    return '<img class="bq-layer-back" src="' + wrap.back + '" alt="" />' +
      '<div class="bq-stems-layer">' + imgs + '</div>' +
      '<img class="bq-layer-front" src="' + wrap.front + '" alt="" />';
  }

  function setTabs(tabs) {
    if (!tabs || !tabs.length) { el.sheetTabs.hidden = true; return; }
    el.sheetTabs.hidden = false;
    el.sheetTabs.innerHTML = tabs.map(function (t) {
      return '<button class="atat-dial-btn' + (activeSubTab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>';
    }).join("");
    el.sheetTabs.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () {
        activeSubTab = b.dataset.tab;
        ctx.playSfx("ui");
        render();
      };
    });
  }

  function open(which, sub, toggleIfSame) {
    ctx.onBeforeOpen();
    if (activeSheet === which && (toggleIfSame || !sub || activeSubTab === sub)) { close(); return; }
    activeSheet = which;
    activeSubTab = sub || (which === "bouquet" ? "compose" : (which === "garden" ? "styles" : (which === "codex" ? "flowers" : "all")));
    previewWrapId = ctx.getState().selectedWrap || "kraft";
    el.sheetEl.classList.toggle("compact", which === "settings");
    el.sheetBackdrop.hidden = false;
    ctx.playSfx("ui");
    render();
    ctx.updateHud();
  }

  function close() {
    activeSheet = null;
    bqBusy = false;
    liveRefreshWorkbench = null;
    el.sheetBackdrop.hidden = true;
    ctx.updateHud();
  }

  // ── 1) 花艺台（宽屏双栏手作台 & 花束展柜）──
  function renderBouquetSheet() {
    const state = ctx.getState();
    el.sheetTitle.textContent = "花艺台";
    el.sheetSub.textContent = state.basket.length + " 枝";
    setTabs([
      { id: "compose", label: "扎花束" },
      { id: "gallery", label: "展柜 " + state.gallery.length },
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
      el.sheetBody.appendChild(wb);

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
      wb.querySelector("#btn-bq-recipes").onclick = function () { open("codex", "recipes"); };

      function refreshWorkbench() {
        const st = ctx.getState();
        el.sheetSub.textContent = st.basket.length + " 枝";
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
        const angs = ANGLES_BY_COUNT[draftStems.length] || [0];
        stemsEl.innerHTML = draftStems.map(function (stem, i) {
          const fl = DATA.FLOWER_BY_ID[stem.flowerId];
          if (!fl) return "";
          const deg = angs[i] || 0;
          const lift = (Math.abs(deg) < 5) ? -8 : (Math.abs(deg) < 16 ? -2 : 4);
          const popCls = (stem.uid === lastAddedStemUid) ? " just-in" : "";
          return '<button class="bq-stem-btn' + popCls + '" data-rm="' + stem.uid + '" title="移出 ' + DATA.shortFlowerName(fl) + '" style="transform:translate(calc(-50% + ' + (deg * 0.95).toFixed(1) + 'px), ' + lift + 'px) rotate(' + deg + 'deg)"><img src="' + fl.sprite + '" alt="" /></button>';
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
          nameWrapEl.innerHTML =
            '<span class="bq-title">' + evalRes.name + '</span>' +
            (evalRes.isRecipe ? '<span class="atat-tag accent">×' + evalRes.mult + '</span>' : '') +
            (!wrapOwned ? '<span class="atat-tag gold">试看 ' + wrap.shortName + '</span>' : '');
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
          const btn = document.createElement("button");
          btn.className = "fl-tile" + (list.length === 0 ? " empty" : "") + (isHinted ? " hint-glow" : "");
          btn.disabled = list.length === 0 || draftStems.length >= 5 || bqBusy;
          btn.title = fl.name + (hasDew ? " · 晨露×2" : "");
          btn.innerHTML =
            (hasDew ? '<span class="fl-tile-dew">×2</span>' : '') +
            (list.length > 0 ? '<span class="fl-tile-cnt">' + list.length + '</span>' : '') +
            '<img src="' + fl.sprite + '" alt="" />' +
            '<span class="fl-tile-name">' + DATA.shortFlowerName(fl) + '</span>';
          btn.onclick = function () {
            if (bqBusy || !list.length || bouquetDraftUids.length >= 5) return;
            const pick = list.find(function (x) { return x.dew; }) || list[0];
            bouquetDraftUids.push(pick.uid);
            lastAddedStemUid = pick.uid;
            ctx.playSfx("ui");
            refreshWorkbench();
          };
          gridEl.appendChild(btn);
        });

        btnClear.disabled = draftStems.length === 0 || bqBusy;
        btnLoose.disabled = st.basket.length === 0 || bqBusy;
        btnAuto.disabled = st.basket.length < 3 || bqBusy;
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
        const finalPrice = Math.round(evalRes.price * (1 + ctx.countTotalBuilding("arch") * 0.15));

        bqBusy = true;
        visEl.classList.remove("cinch");
        void visEl.offsetWidth;
        visEl.classList.add("cinch");
        const isNewRecipe = evalRes.isRecipe && !st.codexRecipes[evalRes.recipeId];
        ctx.playSfx(isNewRecipe ? "recipe" : "bouquet");

        setTimeout(function () {
          const usedSet = new Set(bouquetDraftUids);
          st.basket = st.basket.filter(function (x) { return !usedSet.has(x.uid); });
          st.totalBouquets = (st.totalBouquets || 0) + 1;
          if (evalRes.isRecipe) st.codexRecipes[evalRes.recipeId] = (st.codexRecipes[evalRes.recipeId] || 0) + 1;
          if (mode === "sell") {
            st.coins += finalPrice;
            ctx.flyCoinsToHud(6);
            ctx.world.celebrateBouquet(evalRes.name + " +" + finalPrice + "金");
            ctx.showToast((isNewRecipe ? "新配方 · " : "") + evalRes.name + " +" + finalPrice + "金");
          } else {
            st.gallery.unshift({
              id: "g" + Date.now().toString(36),
              name: evalRes.name,
              isRecipe: evalRes.isRecipe,
              wrapId: wrap.id,
              price: finalPrice,
              stems: draftStems.map(function (s) { return { flowerId: s.flowerId, dew: s.dew }; }),
              date: ctx.todayKey(),
            });
            if (st.gallery.length > 24) st.gallery.pop();
            ctx.world.celebrateBouquet("收藏 · " + evalRes.name);
            ctx.showToast("已收藏「" + evalRes.name + "」");
            setTabs([
              { id: "compose", label: "扎花束" },
              { id: "gallery", label: "展柜 " + st.gallery.length },
            ]);
          }
          bouquetDraftUids = [];
          bqBusy = false;
          visEl.classList.remove("cinch");
          ctx.updateHud(); ctx.scheduleSave();
          if (activeSheet === "bouquet" && activeSubTab === "compose") refreshWorkbench();
        }, 420);
      }

      btnSell.onclick = function () { runCinchAndConsume("sell"); };
      btnSave.onclick = function () { runCinchAndConsume("save"); };
      btnClear.onclick = function () {
        if (bqBusy || !bouquetDraftUids.length) return;
        bouquetDraftUids = [];
        ctx.playSfx("ui");
        refreshWorkbench();
      };
      btnAuto.onclick = function () {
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
        st.coins += sum;
        st.basket = [];
        bouquetDraftUids = [];
        ctx.flyCoinsToHud(5);
        ctx.playSfx("bouquet");
        ctx.showToast("散售 +" + sum + "金");
        ctx.updateHud(); ctx.scheduleSave(); refreshWorkbench();
      };

      liveRefreshWorkbench = refreshWorkbench;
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
        ctx.flyCoinsToHud(5);
        ctx.playSfx("bouquet");
        ctx.showToast(g.name + " +" + g.price + "金");
        ctx.updateHud(); ctx.scheduleSave(); render();
      };
      gal.appendChild(card);
    });
    el.sheetBody.appendChild(gal);
  }

  // ── 2) 花田（风格与铺色 / 建筑与帽子）──
  function renderGardenSheet() {
    const state = ctx.getState();
    el.sheetTitle.textContent = "花田";
    el.sheetSub.textContent = state.coins + " 金";
    setTabs([
      { id: "styles", label: "风格与铺色" },
      { id: "bldgs",  label: "建筑与帽子" },
    ]);

    if (activeSubTab === "styles") {
      const g1 = document.createElement("div"); g1.className = "card-grid-4";
      DATA.GARDEN_PRESETS.forEach(function (pr) {
        const isCur = (state.activePreset || "monet") === pr.id && state.activePreset !== "";
        const btn = document.createElement("button");
        btn.className = "kf-card" + (isCur ? " active" : "");
        const bars = (PRESET_SWATCHES[pr.id] || []).map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("");
        btn.innerHTML =
          '<div class="preset-strip">' + bars + '</div>' +
          '<div class="kf-card-name">' + pr.name + '</div>' +
          '<span class="kf-card-price">' + (isCur ? '使用中' : '切换') + '</span>';
        btn.onclick = function () {
          ctx.applyGardenPreset(pr.id);
          ctx.playSfx("plant");
          ctx.showToast("已切换 · " + pr.name);
          close();
        };
        g1.appendChild(btn);
      });
      el.sheetBody.appendChild(g1);

      const g2 = document.createElement("div"); g2.className = "card-grid-3";
      const brushCard = document.createElement("button");
      brushCard.className = "kf-card";
      brushCard.innerHTML =
        '<div class="preset-strip" style="height:18px"><i style="background:#e59285"></i><i style="background:#efc862"></i><i style="background:#8ab3e5"></i><i style="background:#a1c482"></i></div>' +
        '<div class="kf-card-name">自由刷色</div>' +
        '<span class="kf-card-price primary">开始</span>';
      brushCard.onclick = function () { ctx.enterPaintMode("soil", "rose"); };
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
          if (owned) { ctx.enterPaintMode("soil", sid); return; }
          if (state.coins < s.price) { ctx.showToast("还差 " + (s.price - state.coins) + " 金"); return; }
          state.coins -= s.price;
          state.unlockedSoils[sid] = true;
          ctx.playSfx("recipe");
          ctx.updateHud(); ctx.scheduleSave();
          ctx.showToast("已解锁 " + s.shortName);
          ctx.enterPaintMode("soil", sid);
        };
        g2.appendChild(card);
      });
      el.sheetBody.appendChild(g2);
      return;
    }

    const g1 = document.createElement("div"); g1.className = "card-grid-5";
    DATA.BUILDINGS.forEach(function (b) {
      const cur = ctx.countTotalBuilding(b.id);
      const maxed = cur >= b.max;
      const card = document.createElement("button");
      card.className = "kf-card";
      card.disabled = maxed;
      card.innerHTML =
        '<span class="kf-card-badge">' + cur + '/' + b.max + '</span>' +
        '<img src="' + b.sprite + '" alt="" />' +
        '<div class="kf-card-name">' + b.name.replace(/^(庭院|铜制|杉木|迷你|爬藤)/, "") + '</div>' +
        '<div class="kf-card-sub">' + (BLDG_SHORT_BUFF[b.id] || "") + '</div>' +
        '<span class="kf-card-price' + (maxed ? '' : ' primary') + '">' + (maxed ? '已满' : (b.price + '金')) + '</span>';
      card.onclick = function () {
        if (maxed) return;
        if (state.coins < b.price) { ctx.showToast("还差 " + (b.price - state.coins) + " 金"); return; }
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
        '<span class="kf-card-price' + (eq ? '' : (owned ? '' : ' primary')) + '">' + (eq ? '佩戴中' : (owned ? '佩戴' : (h.price + '金'))) + '</span>';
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
        right.innerHTML =
          '<img src="' + fl.sprite + '" alt="" style="' + (cnt === 0 ? 'filter:brightness(0.16);opacity:0.55' : '') + '" />' +
          '<div class="codex-detail-name">' + (cnt > 0 ? fl.name : "未发现") + '</div>' +
          '<div class="codex-detail-meta">' + (sdef ? sdef.shortName : "") + (cnt > 0 ? (' · 已采 ' + cnt + ' 枝') : '') + '</div>' +
          '<div class="codex-detail-note">' + (cnt > 0 ? fl.note : "铺设对应花土即可种出") + '</div>';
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
          if (r.needs) {
            const pool = state.basket.slice();
            const picked = [], missing = [];
            r.needs.forEach(function (fid) {
              let idx = pool.findIndex(function (x) { return x.flowerId === fid && x.dew; });
              if (idx < 0) idx = pool.findIndex(function (x) { return x.flowerId === fid; });
              if (idx >= 0) picked.push(pool.splice(idx, 1)[0].uid);
              else missing.push(DATA.shortFlowerName(DATA.FLOWER_BY_ID[fid]));
            });
            if (picked.length > 0) {
              bouquetDraftUids = picked;
              lastAddedStemUid = picked[picked.length - 1];
              open("bouquet", "compose");
              if (missing.length > 0) ctx.showToast("已填入 " + picked.length + " 枝，还缺 " + missing.join("、"));
              return;
            }
            ctx.showToast("花篮还缺 " + missing.join("、"));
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
    row.innerHTML =
      '<div class="atat-row-left"><div class="atat-row-text"><div class="atat-row-name">键盘敲击热力图</div>' +
      '<div class="atat-row-desc">今日 ' + state.dailyKeyPresses + ' 键 · 采摘 ' + state.totalHarvests + ' 枝 · 花束 ' + (state.totalBouquets || 0) + ' 束</div></div></div>' +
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
      { name: "窗口置顶", on: !!state.alwaysOnTop, toggle: function () { ctx.toggleAlwaysOnTop(true); } },
      { name: "滚轮缩放", on: !!state.wheelZoom, toggle: function () { state.wheelZoom = !state.wheelZoom; } },
      { name: "天空飘云", on: !!state.showClouds, toggle: function () { state.showClouds = !state.showClouds; ctx.world.setCloudsVisible(state.showClouds); } },
      { name: "键位字母", on: !!state.detailMode, toggle: function () { ctx.toggleKeyLetters(true); } },
      { name: "敲键热力图", on: !!ctx.isHeatmapOn(), toggle: function () { ctx.toggleHeatmap(true); } },
    ].forEach(function (sw) {
      const r = document.createElement("div");
      r.className = "atat-row";
      r.innerHTML = '<span class="atat-row-name">' + sw.name + '</span><button class="atat-switch' + (sw.on ? ' on' : '') + '"></button>';
      const b = r.querySelector("button");
      b.onclick = function () {
        sw.toggle();
        b.classList.toggle("on");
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
        ctx.syncAudioLoops();
        if (ch.key === "sfx") ctx.playSfx("bloom");
        if (ch.key === "keyTap") ctx.playSfx("key");
        ctx.scheduleSave();
      };
      rightCol.appendChild(row);
    });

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
      if (activeSheet !== "bouquet") return;
      if (activeSubTab === "compose" && liveRefreshWorkbench) liveRefreshWorkbench();
      else render();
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
