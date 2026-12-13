/* Orb Bloom (花风湾) — 4-Channel Audio Engine (Music / Ambience / Bloom SFX / Key Tap) */
window.createBloomAudio = function createBloomAudio(getState) {
  const sfxCache = {};
  let bgmEl = null;
  let ambEl = null;
  let unlocked = false;
  let lastKeyAt = 0;
  let lastBloomAt = 0;
  let keyIdx = 0;
  let bloomIdx = 0;

  function playClip(file, vol, rateJitter) {
    const st = getState();
    if (!st || st.audio.muted || vol <= 0.005) return;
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
    const st = getState();
    if (!st || st.audio.muted) return;
    const now = performance.now();
    if (kind === "key") {
      if (st.audio.keyTap <= 0.005 || now - lastKeyAt < 65) return;
      lastKeyAt = now;
      keyIdx = (keyIdx + 1) % 3;
      playClip("sfx_key_" + (keyIdx + 1) + ".m4a", st.audio.keyTap * 0.42, 0.08);
    } else if (kind === "bloom") {
      if (st.audio.sfx <= 0.005 || now - lastBloomAt < 180) return;
      lastBloomAt = now;
      bloomIdx = (bloomIdx + 1) % 3;
      playClip("sfx_bloom_" + (bloomIdx + 1) + ".m4a", st.audio.sfx * 0.46, 0.06);
    } else if (kind === "bouquet") {
      playClip("sfx_bouquet.m4a", st.audio.sfx * 0.56, 0.02);
    } else if (kind === "recipe") {
      playClip("sfx_recipe.m4a", st.audio.sfx * 0.62, 0.0);
    } else if (kind === "plant") {
      playClip("sfx_plant.m4a", st.audio.sfx * 0.48, 0.04);
    } else if (kind === "ai") {
      playClip("sfx_ai_water.m4a", st.audio.sfx * 0.34, 0.06);
    } else if (kind === "ui") {
      playClip("sfx_ui.m4a", st.audio.sfx * 0.32, 0.04);
    }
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
      bgmEl.volume = a.music * 0.28;
      bgmEl.play().catch(function () {});
    } else if (bgmEl) {
      bgmEl.pause();
    }

    if (!a.muted && a.ambience > 0.005) {
      if (!ambEl) {
        ambEl = new Audio("assets/audio/amb_morning.m4a");
        ambEl.loop = true;
      }
      ambEl.volume = a.ambience * 0.30;
      ambEl.play().catch(function () {});
    } else if (ambEl) {
      ambEl.pause();
    }
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    syncLoops();
  }

  return { playSfx: playSfx, syncLoops: syncLoops, unlock: unlock };
};
