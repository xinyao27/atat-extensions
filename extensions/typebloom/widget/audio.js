/* Typebloom — Ultra-Lean Botanical Audio Engine (Web Audio SFX Buffers + On-Demand Streaming Loops) */
window.createBloomAudio = function createBloomAudio(getState) {
  const sfxBuffers = {};
  const sfxPending = {};
  const fallbackEls = {};
  const lastKindAt = {};
  const activeGroup = {};
  const bloomVoices = [];
  const debugStats = { counts: {}, lastKind: "", lastAt: 0, suppressed: 0 };

  let audioCtx = null;
  let suspendTimer = null;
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

  function getAudioCtx() {
    if (audioCtx) return audioCtx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch (_) {
      audioCtx = null;
    }
    return audioCtx;
  }

  function scheduleCtxSuspend() {
    if (suspendTimer) clearTimeout(suspendTimer);
    suspendTimer = setTimeout(function () {
      suspendTimer = null;
      if (audioCtx && audioCtx.state === "running" && bloomVoices.length === 0) {
        const anyActive = Object.keys(activeGroup).some(function (g) { return !!activeGroup[g]; });
        if (!anyActive) {
          audioCtx.suspend().catch(function () {});
        }
      }
    }, 4500);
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
    duckTarget = 0.62;
    if (!duckRampTimer) duckRampTimer = setInterval(stepDuckRamp, 35);
    if (duckReleaseTimer) clearTimeout(duckReleaseTimer);
    duckReleaseTimer = setTimeout(function () {
      duckReleaseTimer = null;
      duckTarget = 1.0;
      if (!duckRampTimer) duckRampTimer = setInterval(stepDuckRamp, 35);
    }, holdMs || 950);
  }

  function stopVoice(v) {
    if (!v) return;
    try {
      if (v.src && typeof v.src.stop === "function") v.src.stop();
      if (v.el) { v.el.pause(); v.el.currentTime = 0; }
    } catch (_) {}
  }

  function stopAllSfx() {
    while (bloomVoices.length) stopVoice(bloomVoices.pop());
    Object.keys(activeGroup).forEach(function (g) {
      if (activeGroup[g]) {
        stopVoice(activeGroup[g]);
        activeGroup[g] = null;
      }
    });
  }

  function unloadMediaEl(el) {
    if (!el) return null;
    try {
      el.pause();
      el.removeAttribute("src");
      el.load();
    } catch (_) {}
    return null;
  }

  function registerVoice(voice, group) {
    const cleanup = function () {
      if (group === "bloom") {
        const i = bloomVoices.indexOf(voice);
        if (i >= 0) bloomVoices.splice(i, 1);
      } else if (group && activeGroup[group] === voice) {
        activeGroup[group] = null;
      }
      scheduleCtxSuspend();
    };
    if (group === "bloom") {
      while (bloomVoices.length >= 2) stopVoice(bloomVoices.shift());
      bloomVoices.push(voice);
    } else if (group) {
      if (activeGroup[group]) stopVoice(activeGroup[group]);
      if (group === "stinger" && activeGroup.plant) {
        stopVoice(activeGroup.plant);
        activeGroup.plant = null;
      }
      activeGroup[group] = voice;
    }
    return cleanup;
  }

  function playFallbackEl(file, vol, rateJitter, group, onPlayed) {
    try {
      let el = fallbackEls[file];
      if (!el) {
        el = new Audio("assets/audio/" + file);
        el.preload = "none";
        fallbackEls[file] = el;
      }
      el.pause();
      el.currentTime = 0;
      el.volume = vol;
      if (rateJitter && el.playbackRate != null) {
        el.playbackRate = 1 + (Math.random() - 0.5) * rateJitter;
      }
      const voice = { el: el };
      const cleanup = registerVoice(voice, group);
      el.onended = cleanup;
      el.onerror = cleanup;
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(function () { if (onPlayed) onPlayed(); }).catch(cleanup);
      } else if (onPlayed) {
        onPlayed();
      }
    } catch (_) {}
  }

  function startBufferNode(ctx, buffer, vol, rateJitter, group, onPlayed) {
    try {
      if (ctx.state === "suspended") ctx.resume().catch(function () {});
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (rateJitter) src.playbackRate.value = 1 + (Math.random() - 0.5) * rateJitter;
      const gain = ctx.createGain();
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(ctx.destination);
      const voice = { src: src };
      const cleanup = registerVoice(voice, group);
      src.onended = cleanup;
      src.start(0);
      if (onPlayed) onPlayed();
    } catch (_) {}
  }

  function playClip(file, vol, rateJitter, group, onPlayed) {
    const st = getState();
    const clampedVol = safeVol(vol);
    if (!st || !st.audio || st.audio.muted || !isPageVisible() || clampedVol <= 0.005) return false;

    const ctx = getAudioCtx();
    if (!ctx || typeof fetch !== "function") {
      playFallbackEl(file, clampedVol, rateJitter, group, onPlayed);
      return true;
    }
    if (sfxBuffers[file]) {
      startBufferNode(ctx, sfxBuffers[file], clampedVol, rateJitter, group, onPlayed);
      return true;
    }
    if (!sfxPending[file]) {
      sfxPending[file] = fetch("assets/audio/" + file)
        .then(function (r) { if (!r.ok) throw new Error("http"); return r.arrayBuffer(); })
        .then(function (ab) { return ctx.decodeAudioData(ab); })
        .then(function (buf) {
          sfxBuffers[file] = buf;
          delete sfxPending[file];
          return buf;
        })
        .catch(function () {
          delete sfxPending[file];
          return null;
        });
    }
    sfxPending[file].then(function (buf) {
      const curSt = getState();
      if (!curSt || !curSt.audio || curSt.audio.muted || !isPageVisible()) return;
      if (buf) startBufferNode(ctx, buf, clampedVol, rateJitter, group, onPlayed);
      else playFallbackEl(file, clampedVol, rateJitter, group, onPlayed);
    });
    return true;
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

    if (a.muted || !vis) {
      stopAllSfx();
      if (audioCtx && audioCtx.state === "running") audioCtx.suspend().catch(function () {});
    }

    if (vis && !a.muted && safeVol(a.music) > 0.005) {
      if (!bgmEl) {
        bgmEl = new Audio("assets/audio/bgm_morning.m4a");
        bgmEl.loop = true;
      }
      applyLoopVolumes();
      if (bgmEl.paused) bgmEl.play().catch(function () {});
    } else if (bgmEl) {
      // Unload decoder pipeline completely when muted/zero so WebKit Media process reclaims RAM immediately
      bgmEl = unloadMediaEl(bgmEl);
    }

    if (vis && !a.muted && safeVol(a.ambience) > 0.005) {
      if (!ambEl) {
        ambEl = new Audio("assets/audio/amb_morning.m4a");
        ambEl.loop = true;
      }
      applyLoopVolumes();
      if (ambEl.paused) ambEl.play().catch(function () {});
    } else if (ambEl) {
      ambEl = unloadMediaEl(ambEl);
    }
  }

  function unlock() {
    const st = getState();
    if (!st || !st.audio || st.audio.muted || !isPageVisible()) return;
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(function () {});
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
      decodedBuffers: Object.keys(sfxBuffers).length,
      hasBgmEl: !!bgmEl,
      hasAmbEl: !!ambEl,
    };
  }

  return {
    playSfx: playSfx,
    syncLoops: syncLoops,
    unlock: unlock,
    setHostVisible: setHostVisible,
    getDebugStats: getDebugStats,
  };
};
