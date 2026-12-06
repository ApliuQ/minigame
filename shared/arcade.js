(function () {
  "use strict";

  const font = [...document.fonts].find((face) => face.family.replaceAll('"', "") === "Pocket CJK");
  const ready = font ? font.load().catch(() => {}) : Promise.resolve();

  function onBackground(callback) {
    document.addEventListener("visibilitychange", () => { if (document.hidden) callback(); });
    window.addEventListener("blur", callback);
    window.addEventListener("pagehide", callback);
  }

  function readSave(key, normalize = (value) => value) {
    let value;
    try { value = JSON.parse(localStorage.getItem(key)); } catch {}
    return normalize(value && typeof value === "object" && !Array.isArray(value) ? value : {});
  }

  function updateSave(key, update, normalize) {
    const next = update(readSave(key, normalize));
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    return next;
  }

  function watchSave(key, normalize, refresh) {
    window.addEventListener("storage", (event) => {
      if (event.storageArea === localStorage && (event.key === key || event.key === null)) {
        refresh(readSave(key, normalize));
      }
    });
  }

  function saveStore(key, normalize, refresh) {
    let transient;
    watchSave(key, normalize, (next) => { transient = undefined; refresh(next); });
    return (update) => {
      const next = transient === undefined ? readSave(key, normalize) : normalize(JSON.parse(transient));
      const result = update(next);
      const serialized = JSON.stringify(next);
      try { localStorage.setItem(key, serialized); transient = undefined; }
      catch { transient = serialized; }
      refresh(next);
      return result;
    };
  }

  function rewardTimer(delay, settle, automatic = false) {
    let remaining = delay, started, timer, finished = false;
    const listeners = new AbortController();
    function pause() {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      remaining = Math.max(0, remaining - (performance.now() - started));
    }
    function resume() {
      if (finished || timer !== undefined || document.hidden) return;
      started = performance.now();
      timer = setTimeout(() => {
        pause();
        if (document.hidden) return;
        finished = true;
        listeners.abort();
        settle();
      }, remaining);
    }
    if (automatic) {
      const options = { signal: listeners.signal };
      document.addEventListener("visibilitychange", () => (document.hidden ? pause() : resume()), options);
      window.addEventListener("blur", pause, options);
      window.addEventListener("pagehide", pause, options);
      window.addEventListener("focus", resume, options);
      window.addEventListener("pageshow", resume, options);
      resume();
    }
    return {
      pause, resume,
      progress() { return 1 - Math.max(0, remaining - (timer === undefined ? 0 : performance.now() - started)) / delay; },
      cancel() { pause(); finished = true; listeners.abort(); },
    };
  }

  function targetAt(canvas, width, height, targets, x, y) {
    const inside = (target) => x >= target.x && x < target.x + target.w && y >= target.y && y < target.y + target.h;
    const exact = targets.findLast(inside);
    if (exact) return exact;
    const sx = canvas.clientWidth / width, sy = canvas.clientHeight / height;
    let nearest, distance = Infinity;
    for (const target of targets) {
      if (target.key?.startsWith("tile-")) continue;
      const dx = Math.abs(x - target.x - target.w / 2) * sx;
      const dy = Math.abs(y - target.y - target.h / 2) * sy;
      if (dx > Math.max(22, target.w * sx / 2) || dy > Math.max(22, target.h * sy / 2)) continue;
      const candidate = dx * dx + dy * dy;
      if (candidate < distance) { nearest = target; distance = candidate; }
    }
    return nearest;
  }

  const outputs = new WeakMap(), audioContexts = new Map();
  let audioInBackground = document.hidden;
  onBackground(() => {
    audioInBackground = true;
    for (const [audio, state] of audioContexts) {
      mute(audio, true);
      if (audio.state === "running" || state.pending) {
        state.resume = true;
        void audio.suspend().catch(() => {});
      }
    }
  });
  function foregroundAudio() {
    if (document.hidden || !audioInBackground) return;
    audioInBackground = false;
    for (const [audio, state] of audioContexts) {
      if (state.resume) {
        state.resume = false;
        void resumeAudio(audio, true).catch(() => {});
      }
    }
  }
  document.addEventListener("visibilitychange", foregroundAudio);
  window.addEventListener("focus", foregroundAudio);
  window.addEventListener("pageshow", foregroundAudio);
  document.addEventListener("pointerup", (event) => {
    if (!event.isTrusted) return;
    for (const [audio] of audioContexts) {
      if (audio.state !== "running") void resumeAudio(audio, true).catch(() => {});
    }
  }, true);
  async function resumeAudio(audio, force = false) {
    if (!audioContexts.has(audio)) audioContexts.set(audio, {});
    if (audioInBackground || document.hidden) return false;
    const state = audioContexts.get(audio);
    if (force || audio.state !== "running") {
      if (force || !state.pending) {
        const pending = audio.resume().finally(() => { if (state.pending === pending) state.pending = null; });
        state.pending = pending;
      }
      await state.pending;
    }
    return !audioInBackground && !document.hidden;
  }
  function output(audio) {
    let bus = outputs.get(audio);
    if (!bus) {
      bus = audio.createGain();
      if (!audioInBackground && !document.hidden) {
        bus.connect(audio.destination);
        outputs.set(audio, bus);
      }
    }
    return bus;
  }
  function mute(audio, muted) {
    if (!muted || !outputs.has(audio)) return;
    const bus = outputs.get(audio);
    bus.gain.setValueAtTime(0, audio.currentTime);
    bus.disconnect();
    outputs.delete(audio);
  }

  const restartButtons = new Set(["retry", "restart", "again"]);
  const blocked = new WeakMap();
  function guardRestarts(canvas) {
    canvas.addEventListener("pointerdown", (event) => {
      const transition = blocked.get(canvas);
      if (transition && performance.now() < transition.until
        && Math.hypot(event.clientX - transition.x, event.clientY - transition.y) <= 24) {
        event.stopImmediatePropagation();
      } else blocked.delete(canvas);
    }, true);
  }
  function activate(canvas, target, event) {
    if (target.guardRepeat || restartButtons.has(target.id ?? target.key)) {
      blocked.set(canvas, { x: event.clientX, y: event.clientY, until: performance.now() + 300 });
    }
    (target.fn ?? target.run ?? target.action ?? target.perform)();
  }

  globalThis.PocketArcade = { ready, onBackground, readSave, updateSave, saveStore, rewardTimer, targetAt, resumeAudio, output, mute, guardRestarts, activate };
})();
