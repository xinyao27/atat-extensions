/* Typebloom — Cohesive Botanical Audio Engine (Music / Ambience / Tactile Wood SFX / Key Tap) */
window.createBloomAudio = function createBloomAudio(getState) {
  const sfxCache = {};
  const lastKindAt = {};
  const activeGroup = {};
  const bloomVoices = [];
  const debugStats = { counts: {}, lastKind: "", lastAt: 0, suppressed: 0 };

  let bgmEl = null;
  let ambEl = null;
  let unlocked = false;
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

  function applyLoopVolumes() {
    const st = getState();
    if (!st) return;
    const a = st.audio;
    if (bgmEl) {
      bgmEl.volume = a.muted ? 0 : Math.max(0, Math.min(1, a.music * 0.36 * duckFactor));
    }
    if (ambEl) {
      ambEl.volume = a.muted ? 0 : Math.max(0, Math.min(1, a.ambience * 0.38 * duckFactor));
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
    // Faster attack (duck down), silky slow release back to full ambience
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

  function playClip(file, vol, rateJitter, group) {
    const st = getState();
    if (!st || st.audio.muted || vol <= 0.005) return false;
    try {
      let base = sfxCache[file];
      if (!base) {
        base = new Audio("assets/audio/" + file);
        base.preload = "auto";
        sfxCache[file] = base;
      }
      const cl = base.cloneNode();
      cl.volume = Math.max(0, Math.min(1, vol));
      if (rateJitter && cl.playbackRate != null) {
        cl.playbackRate = 1 + (Math.random() - 0.5) * rateJitter;
      }

      if (group === "bloom") {
        // Keep at most 2 gentle overlapping marimba decay tails; never let voices pile up
        while (bloomVoices.length >= 2) stopClip(bloomVoices.shift());
        bloomVoices.push(cl);
        cl.onended = function () {
          const i = bloomVoices.indexOf(cl);
          if (i >= 0) bloomVoices.splice(i, 1);
        };
      } else if (group) {
        if (activeGroup[group]) stopClip(activeGroup[group]);
        if (group === "stinger" && activeGroup.plant) {
          stopClip(activeGroup.plant);
          activeGroup.plant = null;
        }
        activeGroup[group] = cl;
        cl.onended = function () {
          if (activeGroup[group] === cl) activeGroup[group] = null;
        };
      }

      cl.play().catch(function () {});
      return true;
    } catch (_) {
      return false;
    }
  }

  function playSfx(kind) {
    const st = getState();
    if (!st || st.audio.muted) return false;

    const now = performance.now();
    const cd = COOLDOWN_MS[kind] || 80;
    if (now - (lastKindAt[kind] || 0) < cd) {
      debugStats.suppressed++;
      return false;
    }

    let played = false;
    if (kind === "key") {
      if (st.audio.keyTap <= 0.005) return false;
      keyIdx = (keyIdx + 1) % 3;
      played = playClip("sfx_key_" + (keyIdx + 1) + ".m4a", st.audio.keyTap * 0.36, 0.05, "key");
    } else if (kind === "bloom") {
      if (st.audio.sfx <= 0.005) return false;
      bloomIdx = (bloomIdx + 1) % 3;
      played = playClip("sfx_bloom_" + (bloomIdx + 1) + ".m4a", st.audio.sfx * 0.46, 0.03, "bloom");
    } else if (kind === "bouquet") {
      if (st.audio.sfx <= 0.005) return false;
      played = playClip("sfx_bouquet.m4a", st.audio.sfx * 0.56, 0.0, "stinger");
      if (played) triggerDuck(950);
    } else if (kind === "recipe") {
      if (st.audio.sfx <= 0.005) return false;
      played = playClip("sfx_recipe.m4a", st.audio.sfx * 0.56, 0.0, "stinger");
      if (played) triggerDuck(1050);
    } else if (kind === "plant") {
      if (st.audio.sfx <= 0.005) return false;
      played = playClip("sfx_plant.m4a", st.audio.sfx * 0.44, 0.04, "plant");
    } else if (kind === "ai") {
      if (st.audio.sfx <= 0.005) return false;
      played = playClip("sfx_ai_water.m4a", st.audio.sfx * 0.28, 0.04, "ai");
    } else if (kind === "ui") {
      if (st.audio.sfx <= 0.005) return false;
      played = playClip("sfx_ui.m4a", st.audio.sfx * 0.28, 0.03, "ui");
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
    if (!st) return;
    const a = st.audio;

    if (!a.muted && a.music > 0.005) {
      if (!bgmEl) {
        bgmEl = new Audio("assets/audio/bgm_morning.m4a");
        bgmEl.loop = true;
      }
      applyLoopVolumes();
      if (bgmEl.paused) bgmEl.play().catch(function () {});
    } else if (bgmEl && !bgmEl.paused) {
      bgmEl.pause();
    }

    if (!a.muted && a.ambience > 0.005) {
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
    unlocked = true;
    syncLoops();
  }

  function getDebugStats() {
    return {
      counts: Object.assign({}, debugStats.counts),
      lastKind: debugStats.lastKind,
      suppressed: debugStats.suppressed,
      duckFactor: duckFactor,
    };
  }

  return { playSfx: playSfx, syncLoops: syncLoops, unlock: unlock, getDebugStats: getDebugStats };
};
