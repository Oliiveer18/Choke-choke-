/* Procedural Web Audio engine — no external samples */
window.CaosAudio = (function () {
  let ctx = null;
  let masterGain = null;
  let muted = false;
  let unlocked = false;

  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let nitroOsc = null;
  let nitroGain = null;
  let beatTimer = null;
  let speedNorm = 0;
  let boosting = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.85;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (unlocked) return;
    unlocked = true;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.00001, t + 0.02);
    o.connect(g);
    g.connect(masterGain);
    o.start(t);
    o.stop(t + 0.03);
    startEngine();
    startBeat();
  }

  function startEngine() {
    if (!ctx || engineOsc) return;
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineFilter = ctx.createBiquadFilter();
    engineOsc.type = "sawtooth";
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 400;
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);
    engineOsc.start();

    nitroOsc = ctx.createOscillator();
    nitroGain = ctx.createGain();
    nitroOsc.type = "square";
    nitroOsc.frequency.value = 120;
    nitroGain.gain.value = 0;
    const nF = ctx.createBiquadFilter();
    nF.type = "bandpass";
    nF.frequency.value = 800;
    nitroOsc.connect(nF);
    nF.connect(nitroGain);
    nitroGain.connect(masterGain);
    nitroOsc.start();
  }

  function startBeat() {
    if (!ctx || beatTimer) return;
    let step = 0;
    const bpm = 118;
    const interval = (60 / bpm / 2) * 1000;
    beatTimer = setInterval(() => {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      const bass = [55, 55, 73.4, 55][step % 4];
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(bass, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.08 + speedNorm * 0.06, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      o.connect(g);
      g.connect(masterGain);
      o.start(now);
      o.stop(now + 0.14);
      if (step % 2 === 0) {
        const h = ctx.createOscillator();
        const hg = ctx.createGain();
        h.type = "triangle";
        h.frequency.value = 880;
        hg.gain.setValueAtTime(0.02, now);
        hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
        h.connect(hg);
        hg.connect(masterGain);
        h.start(now);
        h.stop(now + 0.05);
      }
      step++;
    }, interval);
  }

  function updateEngine(speed01, isBoost) {
    if (!engineOsc || !ctx) return;
    boosting = isBoost;
    speedNorm = Math.max(0, Math.min(1, speed01));
    const f = 52 + speedNorm * 110 + (isBoost ? 45 : 0);
    const now = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(f, now, 0.08);
    engineFilter.frequency.setTargetAtTime(280 + speedNorm * 900, now, 0.1);
    engineGain.gain.setTargetAtTime(muted ? 0 : 0.04 + speedNorm * 0.09, now, 0.12);
    nitroGain.gain.setTargetAtTime(muted || !isBoost ? 0 : 0.05 + speedNorm * 0.04, now, 0.06);
    if (nitroOsc) nitroOsc.frequency.setTargetAtTime(90 + speedNorm * 180, now, 0.05);
  }

  function noiseBurst(duration, filterFreq, vol) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const n = ctx.sampleRate * duration;
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.25));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(f);
    f.connect(g);
    g.connect(masterGain);
    src.start(now);
  }

  function play(type) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    try {
      if (type === "slam") {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(180, now);
        o.frequency.exponentialRampToValueAtTime(42, now + 0.16);
        g.gain.setValueAtTime(0.35, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        o.connect(g);
        g.connect(masterGain);
        o.start(now);
        o.stop(now + 0.18);
        noiseBurst(0.08, 600, 0.15);
      } else if (type === "crash" || type === "scrape") {
        noiseBurst(type === "scrape" ? 0.35 : 0.22, type === "scrape" ? 2400 : 1100, type === "scrape" ? 0.22 : 0.38);
      } else if (type === "boom") {
        noiseBurst(0.55, 380, 0.62);
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(55, now);
        o.frequency.exponentialRampToValueAtTime(28, now + 0.4);
        g.gain.setValueAtTime(0.5, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        o.connect(g);
        g.connect(masterGain);
        o.start(now);
        o.stop(now + 0.5);
      } else if (type === "takedown") {
        [392, 494, 587, 784].forEach((freq, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(freq, now + i * 0.05);
          g.gain.setValueAtTime(0.16, now + i * 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.28);
          o.connect(g);
          g.connect(masterGain);
          o.start(now + i * 0.05);
          o.stop(now + i * 0.05 + 0.3);
        });
      } else if (type === "nearmiss") {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(1200, now);
        o.frequency.exponentialRampToValueAtTime(400, now + 0.12);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        o.connect(g);
        g.connect(masterGain);
        o.start(now);
        o.stop(now + 0.15);
      } else if (type === "combo") {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "square";
        o.frequency.setValueAtTime(660, now);
        o.frequency.setValueAtTime(880, now + 0.06);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        o.connect(g);
        g.connect(masterGain);
        o.start(now);
        o.stop(now + 0.12);
      } else if (type === "beep") {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.15, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        o.connect(g);
        g.connect(masterGain);
        o.start(now);
        o.stop(now + 0.09);
      } else if (type === "go") {
        [523, 659, 784].forEach((f, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = f;
          g.gain.setValueAtTime(0.12, now + i * 0.1);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.15);
          o.connect(g);
          g.connect(masterGain);
          o.start(now + i * 0.1);
          o.stop(now + i * 0.1 + 0.16);
        });
      }
    } catch (e) { /* ignore */ }
  }

  function setMuted(m) {
    muted = m;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.05);
    }
    if (engineGain && ctx) {
      engineGain.gain.setTargetAtTime(m ? 0 : 0.04 + speedNorm * 0.09, ctx.currentTime, 0.05);
    }
  }

  function isMuted() {
    return muted;
  }

  return { unlock, play, updateEngine, setMuted, isMuted };
})();