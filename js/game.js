(() => {
  const W = 420;
  const H = 760;
  const ROAD_LEFT = 40;
  const ROAD_RIGHT = 380;
  const ROAD_W = ROAD_RIGHT - ROAD_LEFT;
  const LANE_W = ROAD_W / 4;
  const WIN_SCORE = 5;
  const PEER_PREFIX = "caos-burnout-v1-";
  const STORAGE_KEY = "caos_burnout_stats_v2";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const audio = window.CaosAudio;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function loadStats() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { wins: 0, games: 0, bestCombo: 0, takedowns: 0 };
    } catch (e) {
      return { wins: 0, games: 0, bestCombo: 0, takedowns: 0 };
    }
  }
  function saveStats(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) { /* */ }
  }
  let stats = loadStats();

  function refreshStatsUI() {
    const w = document.getElementById("stat-wins");
    const g = document.getElementById("stat-games");
    const c = document.getElementById("stat-combo");
    if (w) w.textContent = stats.wins;
    if (g) g.textContent = stats.games;
    if (c) c.textContent = stats.bestCombo;
  }
  refreshStatsUI();

  let mode = "menu";
  let running = false;
  let paused = false;
  let peer = null;
  let conn = null;
  let roomCode = "";
  let netTick = 0;
  let matchTime = 0;
  let intensity = 0;

  const localInput = { left: false, right: false, nitro: false, slam: false };
  const remoteInput = { left: false, right: false, nitro: false, slam: false };

  let roadScroll = 0;
  let baseSpeed = 470;
  let timeScale = 1;
  let slowMoTimer = 0;
  let hitstopTimer = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let flashTimer = 0;
  let camZoom = 1;
  let camZoomTarget = 1;
  let trafficTimer = 0.5;
  let nextTrafficId = 1;
  let bannerText = "";
  let bannerColor = "#00f3ff";
  let bannerTimer = 0;
  let countdown = 0;
  let countdownPhase = null;

  const particles = [];
  const shockwaves = [];
  const skidMarks = [];
  const floatingTexts = [];
  const tailTrails = [];
  const speedStreaks = [];
  const streetLights = Array.from({ length: 8 }, (_, i) => ({ offset: i * 95 }));

  const rainDrops = Array.from({ length: 80 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    len: 16 + Math.random() * 22,
    spd: 800 + Math.random() * 450
  }));

  function createPlayer(id, x, color) {
    return {
      id, x, y: H - 185, vx: 0, vy: 0, w: 32, h: 58, angle: 0,
      hp: 100, nitro: 100, score: 0, color,
      slamCd: 0, slamTimer: 0, invuln: 0, deadTimer: 0,
      lastHitBy: 0, lastHitTimer: 0, boosting: false,
      combo: 0, comboTimer: 0, damage: 0, prevVx: 0
    };
  }

  let players = [
    createPlayer(1, ROAD_LEFT + LANE_W * 1.2, "#00f3ff"),
    createPlayer(2, ROAD_LEFT + LANE_W * 2.8, "#ff0055")
  ];
  let traffic = [];

  function resetMatch() {
    players = [
      createPlayer(1, ROAD_LEFT + LANE_W * 1.2, "#00f3ff"),
      createPlayer(2, ROAD_LEFT + LANE_W * 2.8, "#ff0055")
    ];
    traffic = [];
    particles.length = 0;
    shockwaves.length = 0;
    skidMarks.length = 0;
    floatingTexts.length = 0;
    tailTrails.length = 0;
    speedStreaks.length = 0;
    trafficTimer = 0.5;
    matchTime = 0;
    intensity = 0;
    timeScale = 1;
    slowMoTimer = 0;
    hitstopTimer = 0;
    shakeTime = 0;
    flashTimer = 0;
    bannerTimer = 0;
    countdown = 3;
    countdownPhase = "countdown";
    paused = false;
    updateHUD();
  }

  function zoneLabel() {
    if (intensity < 0.35) return "ZONA URBANA";
    if (intensity < 0.7) return "TRAMO VELOZ";
    return "MODO FURIA";
  }

  function addShake(mag, dur) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, dur);
  }
  function addFlash(a) {
    flashTimer = Math.max(flashTimer, a);
  }
  function addHitstop(t) {
    hitstopTimer = Math.max(hitstopTimer, t);
  }

  function spawnSparks(x, y, count, color = "#ffae00", speed = 280) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.35 + Math.random() * 0.95) * speed;
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.2 + Math.random() * 0.35, maxLife: 0.55,
        size: 2 + Math.random() * 4, color, type: "spark"
      });
    }
  }

  function spawnExplosion(x, y, big = false) {
    const count = big ? 55 : 30;
    shockwaves.push({
      x, y, r: 12, maxR: big ? 190 : 100,
      life: big ? 0.58 : 0.4, maxLife: big ? 0.58 : 0.4,
      color: big ? "#ff6a00" : "#ffae00"
    });
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.25 + Math.random() * 1.15) * (big ? 450 : 270);
      const colors = ["#fff", "#ffe600", "#ff6a00", "#ff0044", "#88a", "#334"];
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.3 + Math.random() * (big ? 0.6 : 0.4), maxLife: 1,
        size: (big ? 9 : 5) + Math.random() * (big ? 16 : 9),
        color: colors[Math.floor(Math.random() * colors.length)], type: "fire"
      });
    }
    addShake(big ? 20 : 11, big ? 0.48 : 0.28);
    addFlash(big ? 0.55 : 0.28);
    addHitstop(big ? 0.055 : 0.025);
    audio.play(big ? "boom" : "crash");
  }

  function addFloatingText(x, y, text, color = "#fff", scale = 1) {
    floatingTexts.push({ x, y, text, color, life: 1.1, maxLife: 1.1, scale });
  }

  function showBanner(text, color) {
    bannerText = text;
    bannerColor = color;
    bannerTimer = 1.85;
  }

  function registerNearMiss(p, combo) {
    p.combo = combo;
    p.comboTimer = 2.8;
    const bonus = 6 + combo * 3;
    p.nitro = Math.min(100, p.nitro + bonus);
  }

  function spawnTraffic() {
    const lane = Math.floor(Math.random() * 4);
    const x = ROAD_LEFT + LANE_W * (lane + 0.5);
    if (traffic.some(t => t.y < 120 && Math.abs(t.x - x) < 44)) return;

    const r = Math.random();
    const density = 0.12 + intensity * 0.08;
    let kind = "car", w = 28, h = 50, speed = 165 + Math.random() * 85, hp = 38;
    let color = "#4d79ff";
    const carColors = ["#3b82f6", "#e2e8f0", "#10b981", "#f59e0b", "#8b5cf6", "#f472b6"];
    let weaveTimer = 0, weaveDir = 0, signalOn = false, targetLane = lane;

    if (r < 0.11) {
      kind = "tanker"; w = 38; h = 94; speed = 118; hp = 58; color = "#ff5500";
    } else if (r < 0.22) {
      kind = "bus"; w = 36; h = 90; speed = 128; hp = 95; color = "#eab308";
    } else if (r < 0.34) {
      kind = "police"; w = 31; h = 56; speed = 265 + intensity * 40; hp = 52; color = "#1e293b";
    } else if (r < 0.34 + density) {
      kind = "compact"; w = 24; h = 44; speed = 200 + Math.random() * 60; hp = 28;
      color = carColors[Math.floor(Math.random() * carColors.length)];
    } else if (r < 0.34 + density + 0.14) {
      kind = "weaver";
      w = 30; h = 52; speed = 195 + Math.random() * 70; hp = 40;
      color = carColors[Math.floor(Math.random() * carColors.length)];
      weaveTimer = 0.8 + Math.random() * 1.2;
      weaveDir = Math.random() < 0.5 ? -1 : 1;
      targetLane = lane;
      signalOn = true;
    } else {
      color = carColors[Math.floor(Math.random() * carColors.length)];
    }

    traffic.push({
      id: nextTrafficId++, kind, x, y: -120,
      vx: 0, vy: 0, w, h, speed, hp, color, angle: 0, spin: 0,
      launchedBy: 0, dead: false, weaveTimer, weaveDir, signalOn, targetLane,
      nearMiss: new Set()
    });
  }

  function triggerTakedown(attackerId, victim, reason) {
    const attacker = players[attackerId - 1];
    attacker.score++;
    stats.takedowns++;
    victim.deadTimer = 1.55;
    victim.hp = 0;
    victim.lastHitBy = 0;
    spawnExplosion(victim.x, victim.y, true);
    timeScale = 0.28;
    slowMoTimer = 0.45;
    audio.play("takedown");

    const isLocalAttacker = (mode === "guest" && attackerId === 2) || (mode !== "guest" && attackerId === 1);
    const label = isLocalAttacker ? "¡TAKEDOWN!" : "¡DESTRUIDO!";
    const mult = attacker.combo > 1 ? ` x${attacker.combo}` : "";
    showBanner(`${label}${mult} ${reason}`, attacker.color);
    addFloatingText(victim.x, victim.y - 35, "+1 TAKEDOWN", attacker.color, 1.2);
    attacker.combo = 0;
    attacker.comboTimer = 0;

    if (attacker.score >= WIN_SCORE) setTimeout(() => endGame(attackerId), 800);
  }

  function killPlayer(p, reason = "") {
    if (p.deadTimer > 0) return;
    if (p.lastHitBy && p.lastHitTimer > 0) triggerTakedown(p.lastHitBy, p, reason);
    else {
      p.deadTimer = 1.45;
      p.hp = 0;
      spawnExplosion(p.x, p.y, false);
      addFloatingText(p.x, p.y - 28, "¡SINIESTRO!", "#ffaa00");
    }
  }

  function getAIInput(ai, target) {
    const out = { left: false, right: false, nitro: false, slam: false };
    if (ai.deadTimer > 0) return out;

    let dangerX = null;
    let minDist = 280;
    for (const t of traffic) {
      if (t.y < ai.y + 15 && ai.y - t.y < minDist && Math.abs(t.x - ai.x) < (t.w + ai.w) * 0.9) {
        minDist = ai.y - t.y;
        dangerX = t.x;
      }
    }

    if (dangerX !== null) {
      if (ai.x <= dangerX && ai.x > ROAD_LEFT + 48) out.left = true;
      else if (ai.x < ROAD_RIGHT - 48) out.right = true;
      else out.left = true;
      if (ai.nitro > 30 && minDist < 120) out.nitro = true;
    } else if (target.deadTimer <= 0) {
      const dx = target.x - ai.x;
      const dy = Math.abs(target.y - ai.y);
      if (Math.abs(dx) > 34) {
        if (dx < 0) out.left = true;
        else out.right = true;
      }
      if (dy < 70 && Math.abs(dx) < 78 && ai.slamCd <= 0) out.slam = true;
      if (ai.nitro > 40 && target.y < ai.y - 25) out.nitro = true;
    }
    return out;
  }

  function updateWeaver(t, dt) {
    if (t.kind !== "weaver" || t.dead) return;
    t.weaveTimer -= dt;
    if (t.weaveTimer <= 0) {
      t.weaveTimer = 1.1 + Math.random() * 1.4;
      t.signalOn = true;
      let nl = t.targetLane + t.weaveDir;
      if (nl < 0 || nl > 3) { t.weaveDir *= -1; nl = t.targetLane + t.weaveDir; }
      t.targetLane = nl;
    }
    const tx = ROAD_LEFT + LANE_W * (t.targetLane + 0.5);
    const dx = tx - t.x;
    if (Math.abs(dx) > 4) t.vx = dx * 2.8;
    else { t.vx *= 0.9; if (Math.abs(dx) < 8) t.signalOn = false; }
  }

  function checkNearMisses(p, t, dt) {
    if (p.deadTimer > 0 || t.dead) return;
    const key = p.id;
    if (t.nearMiss.has(key)) return;
    if (t.y > p.y + 25 && t.y - p.y < 90) {
      const lat = Math.abs(t.x - p.x);
      const minG = (t.w + p.w) * 0.42;
      const maxG = (t.w + p.w) * 0.78;
      if (lat >= minG && lat <= maxG) {
        t.nearMiss.add(key);
        const combo = p.comboTimer > 0 ? p.combo + 1 : 1;
        registerNearMiss(p, combo);
        if (combo > stats.bestCombo) stats.bestCombo = combo;
        const isMe = (mode === "guest" && p.id === 2) || (mode !== "guest" && p.id === 1);
        if (isMe) {
          addFloatingText(p.x, p.y - 45, combo > 1 ? `¡ROCE! x${combo}` : "¡ROCE!", "#00f3ff", 1 + combo * 0.05);
          audio.play(combo > 2 ? "combo" : "nearmiss");
          for (let i = 0; i < 4; i++) {
            speedStreaks.push({
              x: p.x + (Math.random() - 0.5) * 60,
              y: p.y - 20 - Math.random() * 40,
              len: 40 + Math.random() * 50,
              life: 0.25
            });
          }
        }
      }
    }
  }

  function updateSimulation(dt) {
    if (countdownPhase === "countdown") return;

    matchTime += dt;
    intensity = Math.min(1, matchTime / 90);
    baseSpeed = 470 + intensity * 95;

    const inputs = [localInput, mode === "solo" ? getAIInput(players[1], players[0]) : remoteInput];
    const anyBoost = players.some(p => p.boosting && p.deadTimer <= 0);
    const currentRoadSpd = baseSpeed + (anyBoost ? 155 : 0);

    camZoomTarget = anyBoost ? 1.045 : 1;
    roadScroll = (roadScroll + currentRoadSpd * dt) % 10000;

    const spawnRate = Math.max(0.22, 0.5 - intensity * 0.2);
    trafficTimer -= dt;
    if (trafficTimer <= 0) {
      spawnTraffic();
      if (intensity > 0.5 && Math.random() < 0.35) spawnTraffic();
      trafficTimer = spawnRate + Math.random() * 0.35;
    }

    players.forEach((p, idx) => {
      const inp = inputs[idx];
      const other = players[1 - idx];

      if (p.comboTimer > 0) {
        p.comboTimer -= dt;
        if (p.comboTimer <= 0) p.combo = 0;
      }

      if (p.deadTimer > 0) {
        p.deadTimer -= dt;
        if (p.deadTimer <= 0) {
          p.hp = 100; p.nitro = 100; p.invuln = 1.7; p.vx = 0; p.vy = 0;
          p.damage = 0;
          p.y = H - 185;
          p.x = idx === 0 ? ROAD_LEFT + LANE_W * 1.2 : ROAD_LEFT + LANE_W * 2.8;
        }
        return;
      }

      if (p.invuln > 0) p.invuln -= dt;
      if (p.slamCd > 0) p.slamCd -= dt;
      if (p.slamTimer > 0) p.slamTimer -= dt;
      if (p.lastHitTimer > 0) {
        p.lastHitTimer -= dt;
        if (p.lastHitTimer <= 0) p.lastHitBy = 0;
      }
      p.damage = 1 - p.hp / 100;

      const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const steerPow = p.slamTimer > 0 ? 1480 : 1380;
      p.prevVx = p.vx;
      p.vx += steer * steerPow * dt;
      p.vx *= Math.pow(0.012, dt);

      if (inp.nitro && p.nitro > 3) {
        p.boosting = true;
        p.nitro = Math.max(0, p.nitro - 42 * dt);
        p.vy -= 380 * dt;
        if (Math.random() < 0.75) {
          particles.push({
            x: p.x + (Math.random() - 0.5) * 16,
            y: p.y + p.h * 0.45,
            vx: (Math.random() - 0.5) * 50,
            vy: 260 + Math.random() * 140,
            life: 0.28, maxLife: 0.28, size: 4 + Math.random() * 5,
            color: Math.random() < 0.4 ? "#00f3ff" : Math.random() < 0.7 ? "#ff6a00" : "#ffe600",
            type: "nitro"
          });
        }
      } else {
        p.boosting = false;
        p.nitro = Math.min(100, p.nitro + 14 * dt);
      }

      if (inp.slam && p.slamCd <= 0) {
        let dir = steer;
        if (dir === 0) dir = other.x >= p.x ? 1 : -1;
        p.vx = dir * 580;
        p.slamTimer = 0.26;
        p.slamCd = 1.2;
        audio.play("slam");
        spawnSparks(p.x - dir * 14, p.y, 14, p.color, 200);
        shockwaves.push({ x: p.x + dir * 18, y: p.y, r: 8, maxR: 55, life: 0.2, maxLife: 0.2, color: p.color });
        if (idx === 0) localInput.slam = false;
      }

      const targetY = p.boosting ? H - 262 : H - 185;
      p.vy += (targetY - p.y) * 6 * dt;
      p.vy *= Math.pow(0.04, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle = Math.max(-0.42, Math.min(0.42, p.vx * 0.0012));

      tailTrails.push({ x: p.x, y: p.y + p.h * 0.42, life: 0.35, color: "#ff2244", w: p.w * 0.7 });

      if (Math.abs(p.vx) > 200 && Math.random() < 0.7) {
        skidMarks.push({
          x: p.x + (Math.random() - 0.5) * 18, y: p.y + 20,
          life: 0.85, color: p.slamTimer > 0 ? p.color : "rgba(0,0,0,0.6)", w: 5
        });
      }

      if (p.damage > 0.35 && Math.random() < 0.25) {
        particles.push({
          x: p.x + (Math.random() - 0.5) * p.w,
          y: p.y - p.h * 0.2,
          vx: (Math.random() - 0.5) * 20, vy: -40 - Math.random() * 30,
          life: 0.5, maxLife: 0.8, size: 6 + Math.random() * 8,
          color: "rgba(80,80,90,0.7)", type: "smoke"
        });
      }

      const minX = ROAD_LEFT + p.w * 0.5;
      const maxX = ROAD_RIGHT - p.w * 0.5;
      if (p.x < minX || p.x > maxX) {
        const hitWallRight = p.x > maxX;
        p.x = hitWallRight ? maxX : minX;
        const impact = Math.abs(p.vx);
        p.vx = -p.vx * 0.42;
        if (impact > 170) {
          spawnSparks(hitWallRight ? ROAD_RIGHT : ROAD_LEFT, p.y, 14, "#ffae00");
          audio.play(impact > 300 ? "crash" : "scrape");
          addShake(7, 0.16);
          if (p.invuln <= 0) {
            p.hp -= Math.round(impact * 0.08);
            if (p.hp <= 0) killPlayer(p, "CONTRA EL MURO");
          }
        }
      }
    });

    const p1 = players[0], p2 = players[1];
    if (p1.deadTimer <= 0 && p2.deadTimer <= 0) {
      const dx = p2.x - p1.x, dy = p2.y - p1.y;
      const ox = (p1.w + p2.w) * 0.5 - Math.abs(dx);
      const oy = (p1.h + p2.h) * 0.5 - Math.abs(dy);
      if (ox > 0 && oy > 0) {
        const cx = (p1.x + p2.x) * 0.5, cy = (p1.y + p2.y) * 0.5;
        if (ox < oy) {
          const sign = dx >= 0 ? 1 : -1;
          p1.x -= sign * ox * 0.52;
          p2.x += sign * ox * 0.52;
          const p1Power = (p1.slamTimer > 0 ? 2.2 : 1) * (p1.boosting ? 1.35 : 1);
          const p2Power = (p2.slamTimer > 0 ? 2.2 : 1) * (p2.boosting ? 1.35 : 1);
          p1.vx = -sign * 290 * p2Power;
          p2.vx = sign * 290 * p1Power;
          if (p1Power >= p2Power) {
            p2.lastHitBy = 1; p2.lastHitTimer = 3.8;
            if (p2.invuln <= 0) p2.hp -= p1.slamTimer > 0 ? 26 : 11;
          } else {
            p1.lastHitBy = 2; p1.lastHitTimer = 3.8;
            if (p1.invuln <= 0) p1.hp -= p2.slamTimer > 0 ? 26 : 11;
          }
        } else {
          const sign = dy >= 0 ? 1 : -1;
          p1.y -= sign * oy * 0.52;
          p2.y += sign * oy * 0.52;
          p1.vy = -sign * 190;
          p2.vy = sign * 190;
          p1.lastHitBy = 2; p1.lastHitTimer = 3.5;
          p2.lastHitBy = 1; p2.lastHitTimer = 3.5;
        }
        spawnSparks(cx, cy, 22, "#fff", 340);
        addShake(10, 0.22);
        addFlash(0.22);
        audio.play("crash");
        if (p1.hp <= 0) killPlayer(p1, "EMBESTIDA BRUTAL");
        if (p2.hp <= 0) killPlayer(p2, "EMBESTIDA BRUTAL");
      }
    }

    for (let i = traffic.length - 1; i >= 0; i--) {
      const t = traffic[i];
      updateWeaver(t, dt);
      const relSpeed = currentRoadSpd - t.speed;
      t.y += (relSpeed + t.vy) * dt;
      t.x += t.vx * dt;
      t.angle += t.spin * dt;
      t.vx *= Math.pow(0.08, dt);
      t.vy *= Math.pow(0.15, dt);

      tailTrails.push({ x: t.x - 8, y: t.y + t.h * 0.42, life: 0.2, color: "#cc1122", w: 4 });
      tailTrails.push({ x: t.x + 8, y: t.y + t.h * 0.42, life: 0.2, color: "#cc1122", w: 4 });

      if (t.x < ROAD_LEFT + t.w * 0.5) {
        t.x = ROAD_LEFT + t.w * 0.5;
        t.vx = Math.abs(t.vx) * 0.55;
      } else if (t.x > ROAD_RIGHT - t.w * 0.5) {
        t.x = ROAD_RIGHT - t.w * 0.5;
        t.vx = -Math.abs(t.vx) * 0.55;
      }

      for (const p of players) checkNearMisses(p, t, dt);

      for (const p of players) {
        if (p.deadTimer > 0 || t.dead) continue;
        const dx = t.x - p.x, dy = t.y - p.y;
        const ox = (t.w + p.w) * 0.48 - Math.abs(dx);
        const oy = (t.h + p.h) * 0.48 - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (t.kind === "tanker") {
            t.dead = true;
            triggerTankerExplosion(t, p.id);
            break;
          }
          if ((p.slamTimer > 0 || p.boosting) && Math.abs(dx) > 6) {
            const sign = dx >= 0 ? 1 : -1;
            t.vx = sign * 450;
            t.vy = -175;
            t.spin = sign * 8;
            t.launchedBy = p.id;
            p.vx = -sign * 140;
            spawnSparks((p.x + t.x) * 0.5, (p.y + t.y) * 0.5, 18, "#00f3ff");
            addFloatingText(t.x, t.y - 22, "¡PROYECTIL!", p.color);
            addShake(8, 0.15);
            audio.play("slam");
            t.x += sign * ox;
          } else {
            const signX = dx >= 0 ? 1 : -1;
            t.vx += signX * 175;
            p.vx -= signX * 175;
            p.vy += 190;
            t.hp -= 28;
            spawnSparks((p.x + t.x) * 0.5, (p.y + t.y) * 0.5, 18, "#ffae00");
            audio.play("crash");
            addShake(11, 0.24);
            addFlash(0.18);
            if (p.invuln <= 0) {
              let dmg = 32;
              if (t.kind === "bus") dmg = 58;
              else if (t.kind === "compact") dmg = 22;
              p.hp -= dmg;
              if (t.launchedBy && t.launchedBy !== p.id) {
                p.lastHitBy = t.launchedBy;
                p.lastHitTimer = 3.5;
              }
              if (p.hp <= 0) {
                const msg = t.kind === "bus" ? "CONTRA EL AUTOBÚS" : "CONTRA EL TRÁFICO";
                killPlayer(p, msg);
              }
            }
            if (t.hp <= 0) { t.dead = true; spawnExplosion(t.x, t.y, false); }
            else t.y -= oy;
          }
        }
      }

      if (!t.dead && (Math.abs(t.vx) > 95 || Math.abs(t.vy) > 65)) {
        for (let j = i - 1; j >= 0; j--) {
          const o = traffic[j];
          if (o.dead) continue;
          if (Math.abs(t.x - o.x) < (t.w + o.w) * 0.5 && Math.abs(t.y - o.y) < (t.h + o.h) * 0.5) {
            if (o.kind === "tanker") {
              o.dead = true;
              triggerTankerExplosion(o, t.launchedBy);
            } else if (t.kind === "tanker") {
              t.dead = true;
              triggerTankerExplosion(t, t.launchedBy);
            } else {
              o.vx = t.vx * 0.72;
              o.spin = -t.spin;
              spawnSparks(o.x, o.y, 14, "#ffae00");
            }
          }
        }
      }

      if (t.dead || t.y > H + 160 || t.y < -280) traffic.splice(i, 1);
    }
  }

  function triggerTankerExplosion(tanker, triggerPlayerId) {
    spawnExplosion(tanker.x, tanker.y, true);
    addFloatingText(tanker.x, tanker.y - 32, "¡CISTERNA BOOM!", "#ff6a00", 1.15);
    for (const p of players) {
      if (p.deadTimer > 0 || p.invuln > 0) continue;
      const dist = Math.hypot(p.x - tanker.x, p.y - tanker.y);
      if (dist < 165) {
        if (triggerPlayerId && triggerPlayerId !== p.id) {
          p.lastHitBy = triggerPlayerId;
          p.lastHitTimer = 3.5;
        }
        p.hp -= Math.round((1 - dist / 165) * 100);
        if (p.hp <= 0) killPlayer(p, "¡EXPLOSIÓN CISTERNA!");
      }
    }
    for (const o of traffic) {
      if (!o.dead && o !== tanker && Math.hypot(o.x - tanker.x, o.y - tanker.y) < 155) {
        o.dead = true;
        spawnExplosion(o.x, o.y, false);
      }
    }
  }

  /* ——— RENDER ——— */
  function drawHeadlightCone(x, y, w, intensity = 0.18, tint = "220, 245, 255") {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(x, y, x, y - 180);
    g.addColorStop(0, `rgba(${tint}, ${intensity})`);
    g.addColorStop(0.6, `rgba(${tint}, ${intensity * 0.35})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.38, y - 20);
    ctx.lineTo(x + w * 0.38, y - 20);
    ctx.lineTo(x + w * 1.5, y - 190);
    ctx.lineTo(x - w * 1.5, y - 190);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCarBody(w, h, bodyColor, accent, opts = {}) {
    const { damage = 0, police = false, tanker = false, bus = false, compact = false } = opts;
    const rad = compact ? 5 : 7;
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, shade(bodyColor, -25));
    g.addColorStop(0.35, bodyColor);
    g.addColorStop(0.65, shade(bodyColor, 15));
    g.addColorStop(1, shade(bodyColor, -20));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, rad);
    ctx.fill();

    if (accent) {
      ctx.fillStyle = accent;
      ctx.fillRect(-2.5, -h / 2 + 3, 5, h - 6);
    }

    ctx.fillStyle = "rgba(5, 10, 20, 0.92)";
    ctx.beginPath();
    ctx.roundRect(-w * 0.34, -h * 0.17, w * 0.68, h * 0.34, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(120, 180, 255, 0.15)";
    ctx.fillRect(-w * 0.32, -h * 0.15, w * 0.2, h * 0.12);

    ctx.fillStyle = "#fffef0";
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 6;
    ctx.fillRect(-w * 0.4, -h / 2 + 1, 7, 5);
    ctx.fillRect(w * 0.4 - 7, -h / 2 + 1, 7, 5);
    ctx.shadowBlur = 0;

    const brake = Math.abs(opts.vx || 0) > Math.abs(opts.prevVx || 0) + 30 ? 1 : 0.65;
    ctx.fillStyle = `rgba(255, 30, 50, ${brake})`;
    ctx.shadowColor = "#ff0033";
    ctx.shadowBlur = 8;
    ctx.fillRect(-w * 0.42, h / 2 - 5, 9, 5);
    ctx.fillRect(w * 0.42 - 9, h / 2 - 5, 9, 5);
    ctx.shadowBlur = 0;

    if (tanker) {
      ctx.fillStyle = "#e8ecf0";
      ctx.beginPath();
      ctx.roundRect(-w * 0.38, -h * 0.32, w * 0.76, h * 0.72, 7);
      ctx.fill();
      ctx.fillStyle = "#ff4500";
      ctx.fillRect(-w * 0.38, -5, w * 0.76, 10);
      ctx.strokeStyle = "#ff2200";
      ctx.lineWidth = 1;
      ctx.strokeRect(-w * 0.38, -5, w * 0.76, 10);
    }
    if (bus) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(-w * 0.34, -h * 0.36, w * 0.68, h * 0.7);
      for (let wy = -h * 0.28; wy < h * 0.28; wy += 14) {
        ctx.fillStyle = "rgba(100, 180, 255, 0.25)";
        ctx.fillRect(-w * 0.28, wy, w * 0.56, 8);
      }
    }
    if (police) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(-w / 2 + 1, -11, w - 2, 22);
      const flash = Math.floor(performance.now() / 100) % 2 === 0;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = flash ? "rgba(255,0,60,0.8)" : "rgba(0,120,255,0.8)";
      ctx.beginPath();
      ctx.arc(flash ? -8 : 8, -2, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (damage > 0.25) {
      ctx.strokeStyle = `rgba(40,40,50,${0.3 + damage * 0.5})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, -h * 0.1);
      ctx.lineTo(w * 0.15, h * 0.05);
      ctx.stroke();
    }
  }

  function shade(hex, amt) {
    const n = parseInt(hex.replace("#", ""), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    return `rgb(${r},${g},${b})`;
  }

  function drawPlayerCar(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    drawHeadlightCone(0, -p.h * 0.35, p.w, p.boosting ? 0.32 : 0.2, p.boosting ? "0, 243, 255" : "220, 245, 255");
    ctx.shadowColor = p.color;
    ctx.shadowBlur = p.slamTimer > 0 ? 32 : p.boosting ? 24 : 18;
    drawCarBody(p.w, p.h, "#121a2a", p.color, { damage: p.damage, vx: p.vx, prevVx: p.prevVx });
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(-p.w / 2 - 2, p.h / 2, p.w + 4, 6);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawTrafficCar(t) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    drawHeadlightCone(0, -t.h * 0.35, t.w * 0.85, 0.1);
    if (t.signalOn && t.kind === "weaver") {
      const blink = Math.floor(performance.now() / 220) % 2 === 0;
      if (blink) {
        const sx = t.weaveDir < 0 ? -t.w * 0.42 : t.w * 0.42 - 6;
        ctx.fillStyle = "#ffaa00";
        ctx.shadowColor = "#ffaa00";
        ctx.shadowBlur = 10;
        ctx.fillRect(sx, -t.h * 0.35, 6, 8);
        ctx.fillRect(sx, t.h * 0.25, 6, 8);
        ctx.shadowBlur = 0;
      }
    }
    drawCarBody(t.w, t.h, t.color, null, {
      tanker: t.kind === "tanker",
      bus: t.kind === "bus",
      police: t.kind === "police",
      compact: t.kind === "compact"
    });
    ctx.restore();
  }

  function render(dt) {
    camZoom += (camZoomTarget - camZoom) * 8 * dt;
    ctx.save();
    const shakeX = shakeTime > 0 ? (Math.random() - 0.5) * shakeMag * (shakeTime / 0.4) : 0;
    const shakeY = shakeTime > 0 ? (Math.random() - 0.5) * shakeMag * (shakeTime / 0.4) : 0;
    if (shakeTime > 0) shakeTime -= dt;

    ctx.translate(W / 2, H / 2);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-W / 2 + shakeX, -H / 2 + shakeY);

    ctx.fillStyle = "#05070e";
    ctx.fillRect(-20, -20, W + 40, H + 40);

    ctx.fillStyle = "#0c1018";
    ctx.fillRect(0, 0, ROAD_LEFT, H);
    ctx.fillRect(ROAD_RIGHT, 0, W - ROAD_RIGHT, H);

    const asphalt = ctx.createLinearGradient(ROAD_LEFT, 0, ROAD_RIGHT, 0);
    asphalt.addColorStop(0, "#0a0e16");
    asphalt.addColorStop(0.25, "#141b2a");
    asphalt.addColorStop(0.5, "#1a2238");
    asphalt.addColorStop(0.75, "#141b2a");
    asphalt.addColorStop(1, "#0a0e16");
    ctx.fillStyle = asphalt;
    ctx.fillRect(ROAD_LEFT, 0, ROAD_W, H);

    ctx.globalAlpha = 0.04;
    for (let sy = (roadScroll * 0.3) % 12; sy < H; sy += 12) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(ROAD_LEFT + 8, sy, ROAD_W - 16, 1);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(ROAD_LEFT + 55, 0, 22, H);
    ctx.fillRect(ROAD_RIGHT - 77, 0, 22, H);

    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 3;
    ctx.setLineDash([36, 36]);
    ctx.lineDashOffset = -roadScroll;
    for (let i = 1; i <= 3; i++) {
      const lx = ROAD_LEFT + LANE_W * i;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const stripeOff = roadScroll % 72;
    for (let y = -72 + stripeOff; y < H; y += 72) {
      ctx.fillStyle = "#ffae00";
      ctx.shadowColor = "#ffae00";
      ctx.shadowBlur = 8;
      ctx.fillRect(ROAD_LEFT - 8, y, 8, 32);
      ctx.fillRect(ROAD_RIGHT, y, 8, 32);
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(0, 243, 255, 0.35)";
    ctx.fillRect(ROAD_LEFT - 3, 0, 3, H);
    ctx.fillRect(ROAD_RIGHT, 0, 3, H);

    const lightOff = roadScroll % 300;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let y = -120 + lightOff; y < H + 120; y += 300) {
      for (const side of [ROAD_LEFT, ROAD_RIGHT]) {
        const g = ctx.createRadialGradient(side, y, 3, side + (side < W / 2 ? 40 : -40), y, 130);
        g.addColorStop(0, "rgba(255, 150, 50, 0.28)");
        g.addColorStop(0.5, "rgba(255, 100, 20, 0.08)");
        g.addColorStop(1, "rgba(255, 150, 50, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(side - 80, y - 130, 200, 260);
        ctx.fillStyle = "#334";
        ctx.fillRect(side - (side < W / 2 ? 18 : 0), y - 4, 18, 8);
      }
    }
    ctx.restore();

    for (let i = skidMarks.length - 1; i >= 0; i--) {
      const s = skidMarks[i];
      s.y += baseSpeed * dt;
      s.life -= dt;
      if (s.life <= 0) { skidMarks.splice(i, 1); continue; }
      ctx.globalAlpha = s.life * 0.85;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - (s.w || 4) / 2, s.y, s.w || 4, 16);
    }
    ctx.globalAlpha = 1;

    for (const t of traffic) drawTrafficCar(t);
    for (const p of players) {
      if (p.deadTimer > 0) continue;
      if (p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0) continue;
      drawPlayerCar(p);
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = tailTrails.length - 1; i >= 0; i--) {
      const tr = tailTrails[i];
      tr.y += baseSpeed * dt;
      tr.life -= dt;
      if (tr.life <= 0) { tailTrails.splice(i, 1); continue; }
      ctx.globalAlpha = tr.life * 0.5;
      ctx.fillStyle = tr.color;
      ctx.fillRect(tr.x - tr.w / 2, tr.y, tr.w, 8);
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) { shockwaves.splice(i, 1); continue; }
      const prog = 1 - sw.life / sw.maxLife;
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = 1 - prog;
      ctx.lineWidth = 7 * (1 - prog);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r + (sw.maxR - sw.r) * prog, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += (pt.vy + baseSpeed * 0.32) * dt;
      pt.life -= dt;
      if (pt.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.type === "spark") {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - pt.vx * 0.028, pt.y - pt.vy * 0.028);
        ctx.stroke();
      } else if (pt.type === "nitro") {
        const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.size);
        g.addColorStop(0, pt.color);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.type === "smoke") {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (pt.life / pt.maxLife), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    const localP = mode === "guest" ? players[1] : players[0];
    if (running && localP && localP.boosting) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(0, 243, 255, 0.35)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const sx = (i * 37 + roadScroll * 0.5) % W;
        const sy = (i * 53) % H;
        ctx.globalAlpha = 0.15 + Math.random() * 0.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 8, sy + 45);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = speedStreaks.length - 1; i >= 0; i--) {
      const s = speedStreaks[i];
      s.y += baseSpeed * 1.2 * dt;
      s.life -= dt;
      if (s.life <= 0) { speedStreaks.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(0, 243, 255, ${s.life * 2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + 6, s.y + s.len);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(170, 210, 255, 0.18)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const r of rainDrops) {
      r.y += r.spd * dt;
      r.x -= r.spd * 0.1 * dt;
      if (r.y > H) { r.y = -20; r.x = Math.random() * (W + 80); }
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 2.5, r.y + r.len);
    }
    ctx.stroke();

    ctx.textAlign = "center";
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 60 * dt;
      ft.life -= dt;
      if (ft.life <= 0) { floatingTexts.splice(i, 1); continue; }
      ctx.globalAlpha = ft.life / ft.maxLife;
      const sz = 16 * (ft.scale || 1);
      ctx.font = `900 ${sz}px system-ui, sans-serif`;
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 12;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, bannerTimer * 2.2);
      ctx.fillStyle = "rgba(4, 6, 14, 0.82)";
      ctx.fillRect(0, H * 0.34, W, 70);
      ctx.strokeStyle = bannerColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(4, H * 0.34, W - 8, 70);
      ctx.fillStyle = bannerColor;
      ctx.font = "italic 900 24px system-ui, sans-serif";
      ctx.shadowColor = bannerColor;
      ctx.shadowBlur = 18;
      ctx.fillText(bannerText, W / 2, H * 0.34 + 44);
      ctx.restore();
    }

    if (countdownPhase === "countdown" && countdown > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff";
      ctx.font = "900 72px system-ui";
      ctx.textAlign = "center";
      ctx.shadowColor = "#00f3ff";
      ctx.shadowBlur = 30;
      ctx.fillText(String(countdown), W / 2, H * 0.45);
      ctx.font = "900 28px system-ui";
      ctx.fillStyle = "#ffae00";
      ctx.fillText("¡PREPÁRATE!", W / 2, H * 0.45 + 50);
      ctx.shadowBlur = 0;
    } else if (countdownPhase === "go") {
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = "#00f3ff";
      ctx.font = "900 52px system-ui";
      ctx.fillText("¡YA!", W / 2, H * 0.42);
      ctx.globalAlpha = 1;
    }

    if (flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashTimer * 0.55})`;
      ctx.fillRect(0, 0, W, H);
      flashTimer -= dt * 2.2;
    }

    ctx.restore();
  }

  function updateHUD() {
    const isGuest = mode === "guest";
    const me = isGuest ? players[1] : players[0];
    const rival = isGuest ? players[0] : players[1];

    document.getElementById("score-p1").textContent = `${me.score}/${WIN_SCORE}`;
    document.getElementById("score-p2").textContent = `${rival.score}/${WIN_SCORE}`;
    document.getElementById("hp-p1").style.width = `${Math.max(0, me.hp)}%`;
    document.getElementById("hp-p2").style.width = `${Math.max(0, rival.hp)}%`;
    document.getElementById("nitro-p1").style.width = `${Math.max(0, me.nitro)}%`;
    document.getElementById("nitro-p2").style.width = `${Math.max(0, me.nitro)}%`;

    const comboEl = document.getElementById("combo-pill");
    if (me.combo > 0 && me.comboTimer > 0) {
      comboEl.textContent = `COMBO x${me.combo}`;
      comboEl.classList.add("visible");
    } else comboEl.classList.remove("visible");

    const zoneEl = document.getElementById("zone-pill");
    if (zoneEl && running) zoneEl.textContent = zoneLabel();

    const slamBtn = document.getElementById("btn-slam");
    if (me.slamCd > 0) slamBtn.classList.add("cooldown");
    else slamBtn.classList.remove("cooldown");
  }

  let lastTime = performance.now();
  let countdownAcc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (paused) {
      render(0);
      return;
    }

    if (hitstopTimer > 0) {
      hitstopTimer -= rawDt;
      updateHUD();
      render(0.016);
      return;
    }

    if (!running) {
      roadScroll = (roadScroll + 150 * rawDt) % 10000;
      render(rawDt);
      audio.updateEngine(0.15, false);
      return;
    }

    if (countdownPhase === "countdown") {
      countdownAcc += rawDt;
      if (countdownAcc >= 1) {
        countdownAcc = 0;
        audio.play("beep");
        countdown--;
        if (countdown <= 0) {
          countdownPhase = "go";
          audio.play("go");
          setTimeout(() => { countdownPhase = null; }, 600);
        }
      }
      render(rawDt);
      updateHUD();
      return;
    }

    if (slowMoTimer > 0) {
      slowMoTimer -= rawDt;
      if (slowMoTimer <= 0) timeScale = 1;
    }
    const dt = rawDt * timeScale;

    if (mode === "solo" || mode === "host") updateSimulation(dt);
    else if (mode === "guest" && conn && conn.open) {
      netTick++;
      if (netTick % 2 === 0) {
        conn.send({ type: "input", input: localInput });
        localInput.slam = false;
      }
    }

    if (mode === "host" && conn && conn.open) {
      netTick++;
      if (netTick % 2 === 0) {
        conn.send({
          type: "state",
          players: players.map(p => ({
            x: Math.round(p.x), y: Math.round(p.y), angle: +p.angle.toFixed(2),
            hp: Math.round(p.hp), nitro: Math.round(p.nitro), score: p.score,
            slamCd: +p.slamCd.toFixed(2), slamTimer: +p.slamTimer.toFixed(2),
            invuln: +p.invuln.toFixed(2), deadTimer: +p.deadTimer.toFixed(2),
            boosting: p.boosting, combo: p.combo,
            comboTimer: +p.comboTimer.toFixed(2), damage: +p.damage.toFixed(2)
          })),
          traffic: traffic.map(t => ({
            id: t.id, kind: t.kind, x: Math.round(t.x), y: Math.round(t.y),
            w: t.w, h: t.h, color: t.color, angle: +t.angle.toFixed(2),
            signalOn: !!t.signalOn, weaveDir: t.weaveDir
          })),
          roadScroll: Math.round(roadScroll),
          matchTime: +matchTime.toFixed(2),
          intensity: +intensity.toFixed(3),
          banner: bannerTimer > 0 ? { text: bannerText, color: bannerColor, t: +bannerTimer.toFixed(2) } : null,
          countdownPhase,
          countdown
        });
      }
    }

    const me = mode === "guest" ? players[1] : players[0];
    const spd01 = running ? 0.35 + intensity * 0.55 + (me.boosting ? 0.15 : 0) : 0.15;
    audio.updateEngine(spd01, me.boosting && countdownPhase !== "countdown");

    updateHUD();
    render(dt);
  }
  requestAnimationFrame(loop);

  /* ——— UI & MULTIPLAYER ——— */
  const menuMain = document.getElementById("menu-main");
  const menuLobby = document.getElementById("menu-lobby");
  const menuOver = document.getElementById("menu-gameover");
  const menuPause = document.getElementById("menu-pause");
  const hud = document.getElementById("hud");
  const controls = document.getElementById("controls");
  const netStatus = document.getElementById("net-status");

  function setConnStatus(cls, text, show) {
    const dot = document.querySelector("#lobby-status .conn-dot") || document.getElementById("lobby-conn-dot");
    if (dot) { dot.className = "conn-dot " + cls; }
    const mainDot = document.getElementById("main-conn-dot");
    if (mainDot) mainDot.className = "conn-dot " + cls;
    if (text) {
      const el = document.getElementById("lobby-status");
      if (el && show !== "main") el.innerHTML = `<span class="conn-dot ${cls}"></span>${text}`;
    }
    if (show === "net" && netStatus) {
      netStatus.style.display = text ? "block" : "none";
      netStatus.textContent = text || "";
    }
  }

  function showGameUI() {
    menuMain.classList.add("hidden");
    menuLobby.classList.add("hidden");
    menuOver.classList.add("hidden");
    menuPause.classList.add("hidden");
    hud.style.display = "flex";
    controls.style.display = "flex";
    document.getElementById("p2-label").textContent = mode === "solo" ? "IA RIVAL" : "AMIGO";
    if (mode === "host" || mode === "guest") setConnStatus("live", "En línea", "net");
  }

  function backToMenu() {
    running = false;
    paused = false;
    mode = "menu";
    countdownPhase = null;
    if (conn) { try { conn.close(); } catch (e) { /* */ } conn = null; }
    if (peer) { try { peer.destroy(); } catch (e) { /* */ } peer = null; }
    hud.style.display = "none";
    controls.style.display = "none";
    if (netStatus) netStatus.style.display = "none";
    menuLobby.classList.add("hidden");
    menuOver.classList.add("hidden");
    menuPause.classList.add("hidden");
    menuMain.classList.remove("hidden");
    refreshStatsUI();
  }

  function endGame(winnerId) {
    running = false;
    stats.games++;
    const isGuest = mode === "guest";
    const won = (isGuest && winnerId === 2) || (!isGuest && winnerId === 1);
    if (won) stats.wins++;
    saveStats(stats);
    document.getElementById("winner-title").textContent = won ? "🏆 ¡HAS GANADO!" : "💀 HAS CAÍDO";
    document.getElementById("winner-sub").textContent = won
      ? "Eres el rey nocturno de la autopista."
      : "Tu rival te ha reventado. ¡Pide revancha!";
    const s1 = isGuest ? players[1].score : players[0].score;
    const s2 = isGuest ? players[0].score : players[1].score;
    document.getElementById("final-score").textContent = `${s1} - ${s2}`;
    menuOver.classList.remove("hidden");
    if (mode === "host" && conn && conn.open) conn.send({ type: "gameover", winnerId });
  }

  function startSolo() {
    audio.unlock();
    mode = "solo";
    resetMatch();
    showGameUI();
    running = true;
  }

  document.getElementById("btn-solo").addEventListener("click", startSolo);

  document.getElementById("btn-create").addEventListener("click", () => {
    audio.unlock();
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    roomCode = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    document.getElementById("lobby-code").textContent = roomCode;
    setConnStatus("wait", "Conectando servidor P2P...");
    document.getElementById("main-status").textContent = "";
    menuMain.classList.add("hidden");
    menuLobby.classList.remove("hidden");

    if (peer) peer.destroy();
    peer = new Peer(PEER_PREFIX + roomCode);
    peer.on("open", () => setConnStatus("wait", "Esperando a que tu amigo entre con el código..."));
    peer.on("connection", c => {
      conn = c;
      mode = "host";
      conn.on("open", () => {
        setConnStatus("live", "¡Rival conectado! Iniciando...");
        resetMatch();
        showGameUI();
        running = true;
      });
      conn.on("data", data => {
        if (data.type === "input") Object.assign(remoteInput, data.input);
        if (data.type === "rematch") { resetMatch(); showGameUI(); running = true; }
      });
      conn.on("close", () => {
        setConnStatus("err", "Desconectado");
        alert("Tu amigo se desconectó.");
        backToMenu();
      });
    });
    peer.on("error", err => setConnStatus("err", "Error de red: " + err.type));
  });

  document.getElementById("btn-join").addEventListener("click", () => {
    audio.unlock();
    const code = document.getElementById("input-code").value.trim().toUpperCase();
    if (code.length !== 4) {
      document.getElementById("main-status").textContent = "Introduce un código de 4 letras.";
      return;
    }
    document.getElementById("main-status").innerHTML = '<span class="conn-dot wait"></span> Conectando a ' + code + "...";
    if (peer) peer.destroy();
    peer = new Peer();
    peer.on("open", () => {
      conn = peer.connect(PEER_PREFIX + code);
      conn.on("open", () => {
        mode = "guest";
        resetMatch();
        showGameUI();
        running = true;
        setConnStatus("live", "Conectado", "net");
      });
      conn.on("data", data => {
        if (data.type === "state") {
          data.players.forEach((sp, i) => Object.assign(players[i], sp));
          traffic = data.traffic.map(t => ({ ...t, nearMiss: new Set(), dead: false, vx: 0, vy: 0, spin: 0, hp: 40, speed: 170, launchedBy: 0, weaveTimer: 0 }));
          roadScroll = data.roadScroll;
          matchTime = data.matchTime || 0;
          intensity = data.intensity || 0;
          if (data.banner) {
            bannerText = data.banner.text;
            bannerColor = data.banner.color;
            bannerTimer = data.banner.t;
          }
          if (data.countdownPhase !== undefined) {
            countdownPhase = data.countdownPhase;
            countdown = data.countdown;
          }
        } else if (data.type === "gameover") endGame(data.winnerId);
        else if (data.type === "rematch") { resetMatch(); showGameUI(); running = true; }
      });
      conn.on("close", () => {
        alert("Partida terminada.");
        backToMenu();
      });
    });
    peer.on("error", () => {
      document.getElementById("main-status").textContent = "No se encontró esa sala. Revisa el código.";
    });
  });

  document.getElementById("btn-copy-code").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      document.getElementById("lobby-status").innerHTML = '<span class="conn-dot live"></span>¡Código copiado al portapapeles!';
      setTimeout(() => setConnStatus("wait", "Esperando a que tu amigo entre con el código..."), 2000);
    } catch (e) {
      document.getElementById("lobby-status").textContent = "Código: " + roomCode;
    }
  });

  document.getElementById("btn-whatsapp").addEventListener("click", () => {
    const baseUrl = window.location.href.split("?")[0];
    const link = `${baseUrl}?room=${roomCode}`;
    const txt = `¡Échate un pique en Caos en la Autopista! Código ${roomCode}: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank");
  });

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("room")) document.getElementById("input-code").value = urlParams.get("room").toUpperCase().slice(0, 4);

  document.getElementById("btn-cancel-lobby").addEventListener("click", backToMenu);
  document.getElementById("btn-exit").addEventListener("click", backToMenu);
  document.getElementById("btn-back-menu").addEventListener("click", backToMenu);
  document.getElementById("btn-pause").addEventListener("click", () => {
    if (!running) return;
    paused = true;
    menuPause.classList.remove("hidden");
  });
  document.getElementById("btn-resume").addEventListener("click", () => {
    paused = false;
    menuPause.classList.add("hidden");
  });
  document.getElementById("btn-pause-menu").addEventListener("click", () => {
    paused = false;
    backToMenu();
  });
  document.getElementById("btn-rematch").addEventListener("click", () => {
    resetMatch();
    showGameUI();
    running = true;
    if (conn && conn.open) conn.send({ type: "rematch" });
  });
  document.getElementById("btn-mute").addEventListener("click", e => {
    const m = !audio.isMuted();
    audio.setMuted(m);
    e.currentTarget.textContent = m ? "🔇" : "🔊";
  });

  function bindTouchBtn(id, onDown, onUp) {
    const el = document.getElementById(id);
    const active = new Set();
    el.addEventListener("pointerdown", e => {
      e.preventDefault();
      audio.unlock();
      el.setPointerCapture(e.pointerId);
      active.add(e.pointerId);
      el.classList.add("active");
      onDown();
    }, { passive: false });
    const release = e => {
      if (!active.has(e.pointerId)) return;
      active.delete(e.pointerId);
      if (active.size === 0) {
        el.classList.remove("active");
        onUp();
      }
    };
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
  }

  bindTouchBtn("btn-left", () => { localInput.left = true; }, () => { localInput.left = false; });
  bindTouchBtn("btn-right", () => { localInput.right = true; }, () => { localInput.right = false; });
  bindTouchBtn("btn-nitro", () => { localInput.nitro = true; }, () => { localInput.nitro = false; });
  bindTouchBtn("btn-slam", () => { localInput.slam = true; }, () => {});

  window.addEventListener("keydown", e => {
    audio.unlock();
    if (e.key === "Escape" && running) {
      paused = !paused;
      menuPause.classList.toggle("hidden", !paused);
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") localInput.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") localInput.right = true;
    if (e.key === " " || e.key === "ArrowUp" || e.key === "w") localInput.nitro = true;
    if (e.key === "Shift" || e.key === "e" || e.key === "E") localInput.slam = true;
  });
  window.addEventListener("keyup", e => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") localInput.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") localInput.right = false;
    if (e.key === " " || e.key === "ArrowUp" || e.key === "w") localInput.nitro = false;
  });
})();