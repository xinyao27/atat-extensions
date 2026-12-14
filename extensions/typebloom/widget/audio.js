/* Typebloom — Cohesive Botanical Audio Engine (Music / Ambience / Tactile Wood SFX / Key Tap) */
window.createBloomAudio = function createBloomAudio(getState) {
  const sfxCache = {};
  const lastKindAt = {};
  const activeGroup = {};
  const bloomVoices = [];
  const debugStats = { counts: {}, lastKind: "", lastAt: 0, suppressed: 0 };

  let bgmEl = null;
  let ambEl = null;
  let hostVisible = true;
  let keyIdx = 0;
  let bloomIdx = 0;

  // Smooth ambience/BGM ducking when a bouquet or recipe flourish plays
  let duckFactor = 1.0;
  let duckTarget = 1.0;
  let duckReleaseTimer = null;
  let duckRampTimer = null;

  const COOLDOWN_MS = {
    key: 70,
    ui: 85,
    plant: 260,
    bloom: 450,
    ai: 2400,
    bouquet: 550,
    recipe: 650,
  };

  function safeVol(v) {
    return (typeof v === "number" && isFinite(v)) ? Math.max(0, Math.min(1, v)) : 0;
  }

  function isPageVisible() {
    return hostVisible;
  }

  function applyLoopVolumes() {
    const st = getState();
    if (!st || !st.audio) return;
    const a = st.audio;
    if (bgmEl) {
      bgmEl.volume = a.muted ? 0 : safeVol(safeVol(a.music) * 0.36 * duckFactor);
    }
    if (ambEl) {
      ambEl.volume = a.muted ? 0 : safeVol(safeVol(a.ambience) * 0.38 * duckFactor);
    }
  }

  function stepDuckRamp() {
    const diff = duckTarget - duckFactor;
    if (Math.abs(diff) < 0.015) {
      duckFactor = duckTarget;
      applyLoopVolumes();
      clearInterval(duckRampTimer);
      duckRampTimer = null;
      return;
    }
    duckFactor += diff * (diff < 0 ? 0.35 : 0.14);
    applyLoopVolumes();
  }

  function triggerDuck(holdMs) {
    duckTarget = 0.62; // ~ -4 dB calm space for wooden marimba / paper wrap flourish
    if (!duckRampTimer) duckRampTimer = setInterval(stepDuckRamp, 35);
    if (duckReleaseTimer) clearTimeout(duckReleaseTimer);
    duckReleaseTimer = setTimeout(function () {
      duckReleaseTimer = null;
      duckTarget = 1.0;
      if (!duckRampTimer) duckRampTimer = setInterval(stepDuckRamp, 35);
    }, holdMs || 950);
  }

  function stopClip(el) {
    if (!el) return;
    try {
      el.pause();
      el.currentTime = 0;
    } catch (_) {}
  }

  function stopAllSfx() {
    while (bloomVoices.length) stopClip(bloomVoices.pop());
    Object.keys(activeGroup).forEach(function (g) {
      if (activeGroup[g]) {
        stopClip(activeGroup[g]);
        activeGroup[g] = null;
      }
    });
  }

  function playClip(file, vol, rateJitter, group, onPlayed) {
    const st = getState();
    const clampedVol = safeVol(vol);
    if (!st || !st.audio || st.audio.muted || !isPageVisible() || clampedVol <= 0.005) return false;
    try {
      let base = sfxCache[file];
      if (!base) {
        base = new Audio("assets/audio/" + file);
        base.preload = "auto";
        sfxCache[file] = base;
      }
      const cl = base.cloneNode();
      cl.volume = clampedVol;
      if (rateJitter && cl.playbackRate != null) {
        cl.playbackRate = 1 + (Math.random() - 0.5) * rateJitter;
      }

      const cleanup = function () {
        if (group === "bloom") {
          const i = bloomVoices.indexOf(cl);
          if (i >= 0) bloomVoices.splice(i, 1);
        } else if (group && activeGroup[group] === cl) {
          activeGroup[group] = null;
        }
      };

      if (group === "bloom") {
        while (bloomVoices.length >= 2) stopClip(bloomVoices.shift());
        bloomVoices.push(cl);
      } else if (group) {
        if (activeGroup[group]) stopClip(activeGroup[group]);
        if (group === "stinger" && activeGroup.plant) {
          stopClip(activeGroup.plant);
          activeGroup.plant = null;
        }
        activeGroup[group] = cl;
      }
      cl.onended = cleanup;
      cl.onerror = cleanup;

      const p = cl.play();
      if (p && typeof p.then === "function") {
        p.then(function () {
          if (onPlayed) onPlayed();
        }).catch(function () {
          cleanup();
        });
      } else if (onPlayed) {
        onPlayed();
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function playSfx(kind) {
    const st = getState();
    if (!st || !st.audio || st.audio.muted || !isPageVisible()) return false;

    const now = performance.now();
    const cd = COOLDOWN_MS[kind] || 80;
    if (now - (lastKindAt[kind] || 0) < cd) {
      debugStats.suppressed++;
      return false;
    }

    const sfxVol = safeVol(st.audio.sfx);
    const keyVol = safeVol(st.audio.keyTap);
    let played = false;
    if (kind === "key") {
      if (keyVol <= 0.005) return false;
      keyIdx = (keyIdx + 1) % 3;
      played = playClip("sfx_key_" + (keyIdx + 1) + ".m4a", keyVol * 0.36, 0.05, "key");
    } else if (kind === "bloom") {
      if (sfxVol <= 0.005) return false;
      bloomIdx = (bloomIdx + 1) % 3;
      played = playClip("sfx_bloom_" + (bloomIdx + 1) + ".m4a", sfxVol * 0.46, 0.03, "bloom");
    } else if (kind === "bouquet") {
      if (sfxVol <= 0.005) return false;
      played = playClip("sfx_bouquet.m4a", sfxVol * 0.56, 0.0, "stinger", function () { triggerDuck(950); });
    } else if (kind === "recipe") {
      if (sfxVol <= 0.005) return false;
      played = playClip("sfx_recipe.m4a", sfxVol * 0.56, 0.0, "stinger", function () { triggerDuck(1050); });
    } else if (kind === "plant") {
      if (sfxVol <= 0.005) return false;
      played = playClip("sfx_plant.m4a", sfxVol * 0.44, 0.04, "plant");
    } else if (kind === "ai") {
      if (sfxVol <= 0.005) return false;
      played = playClip("sfx_ai_water.m4a", sfxVol * 0.28, 0.04, "ai");
    } else if (kind === "ui") {
      if (sfxVol <= 0.005) return false;
      played = playClip("sfx_ui.m4a", sfxVol * 0.28, 0.03, "ui");
    }

    if (played) {
      lastKindAt[kind] = now;
      debugStats.counts[kind] = (debugStats.counts[kind] || 0) + 1;
      debugStats.lastKind = kind;
      debugStats.lastAt = now;
    }
    return played;
  }

  function syncLoops() {
    const st = getState();
    if (!st || !st.audio) return;
    const a = st.audio;
    const vis = isPageVisible();

    if (a.muted || !vis) stopAllSfx();

    if (vis && !a.muted && safeVol(a.music) > 0.005) {
      if (!bgmEl) {
        bgmEl = new Audio("assets/audio/bgm_morning.m4a");
        bgmEl.loop = true;
      }
      applyLoopVolumes();
      if (bgmEl.paused) bgmEl.play().catch(function () {});
    } else if (bgmEl && !bgmEl.paused) {
      bgmEl.pause();
    }

    if (vis && !a.muted && safeVol(a.ambience) > 0.005) {
      if (!ambEl) {
        ambEl = new Audio("assets/audio/amb_morning.m4a");
        ambEl.loop = true;
      }
      applyLoopVolumes();
      if (ambEl.paused) ambEl.play().catch(function () {});
    } else if (ambEl && !ambEl.paused) {
      ambEl.pause();
    }
  }

  function unlock() {
    const st = getState();
    if (!st || !st.audio || st.audio.muted || !isPageVisible()) return;
    const needBgm = safeVol(st.audio.music) > 0.005 && (!bgmEl || bgmEl.paused);
    const needAmb = safeVol(st.audio.ambience) > 0.005 && (!ambEl || ambEl.paused);
    if (needBgm || needAmb) syncLoops();
  }

  function setHostVisible(vis) {
    hostVisible = vis !== false;
    syncLoops();
  }

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", function () {
      hostVisible = false;
      syncLoops();
    });
  }

  function getDebugStats() {
    return {
      counts: Object.assign({}, debugStats.counts),
      lastKind: debugStats.lastKind,
      suppressed: debugStats.suppressed,
      duckFactor: duckFactor,
      activeBloomVoices: bloomVoices.length,
    };
  }

  return {
    playSfx: playSfx,
    syncLoops: syncLoops,
    stopAllSfx: stopAllSfx,
    unlock: unlock,
    setHostVisible: setHostVisible,
    getDebugStats: getDebugStats,
  };
};
