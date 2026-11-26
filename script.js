(function () {
  "use strict";
  const FIELD_WIDTH = 400,
    FIELD_HEIGHT = 640,
    GROUND_Y = 598;
  const ROUND_SECONDS = 45,
    MAX_LIVES = 3;

  const HEALTHY_FOODS = [
    { emoji: "🥕", name: "Wortel", fact: "Kaya vitamin A, baik untuk kesehatan mata." },
    { emoji: "🍎", name: "Apel", fact: "Berserat tinggi, bikin kenyang lebih lama." },
    { emoji: "🥦", name: "Brokoli", fact: "Sumber vitamin C dan serat." },
    { emoji: "🥚", name: "Telur", fact: "Sumber protein untuk tumbuh kembang." },
    { emoji: "🥛", name: "Susu", fact: "Menyumbang kalsium untuk tulang dan gigi." },
    { emoji: "🐟", name: "Ikan", fact: "Kaya protein dan lemak baik untuk otak." },
    { emoji: "🍚", name: "Nasi", fact: "Sumber karbohidrat, tenaga untuk beraktivitas." },
    { emoji: "🍌", name: "Pisang", fact: "Mengandung kalium yang baik untuk otot." },
    { emoji: "🥬", name: "Sayur hijau", fact: "Kaya zat besi, folat, dan serat." },
    { emoji: "🍊", name: "Jeruk", fact: "Vitamin C membantu daya tahan tubuh." },
    { emoji: "🍗", name: "Ayam", fact: "Sumber protein untuk membangun otot." },
    { emoji: "🍉", name: "Semangka", fact: "Banyak air, membantu tubuh tetap terhidrasi." },
  ];
  const JUNK_FOODS = [
    { emoji: "🍩", name: "Donat", fact: "Tinggi gula dan lemak, cukup sesekali." },
    { emoji: "🥤", name: "Minuman manis", fact: "Tinggi gula, batasi ya." },
    { emoji: "🍟", name: "Kentang goreng", fact: "Digoreng, tinggi lemak dan garam." },
    { emoji: "🍬", name: "Permen", fact: "Hampir seluruhnya gula." },
  ];

  const SPRITE_PATHS = {
    normal: "assets/lensy-normal.svg",
    happy: "assets/lensy-happy.svg",
    ouch: "assets/lensy-ouch.svg",
  };
  const sprites = {};
  for (const [face, path] of Object.entries(SPRITE_PATHS)) {
    const image = new Image();
    image.src = path;
    sprites[face] = image;
  }

  const $ = (id) => document.getElementById(id);
  const stage = $("stage"),
    canvas = $("c"),
    ctx = canvas.getContext("2d");
  const ui = {
    hud: $("hud"),
    score: $("score"),
    timebar: $("timebar"),
    timeTxt: $("timeTxt"),
    lives: $("lives"),
    fact: $("fact"),
    factEm: $("factEm"),
    factTitle: $("factTitle"),
    factText: $("factText"),
    combo: $("combo"),
    start: $("start"),
    pause: $("pause"),
    over: $("over"),
    snd: $("snd"),
  };

  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // State
  let state = "menu"; // menu | play | pause | over
  let game = createRound();
  let playerX = FIELD_WIDTH / 2,
    targetX = FIELD_WIDTH / 2;
  const keys = { left: false, right: false };
  let scale = 1,
    lastFrameTime = 0;
  const clouds = [];
  let muted = false,
    audioContext = null,
    factTimer = 0;

  function createRound() {
    return {
      score: 0,
      lives: MAX_LIVES,
      time: ROUND_SECONDS,
      elapsed: 0,
      combo: 0,
      bestCombo: 0,
      caught: 0,
      junkHit: 0,
      items: [],
      particles: [],
      floats: [],
      spawn: 0.6,
      face: "normal",
      faceTime: 0,
      squash: 0,
      shake: 0,
      flash: 0,
      level: 1,
    };
  }
  for (let i = 0; i < 5; i++)
    clouds.push({
      x: Math.random() * FIELD_WIDTH,
      y: 60 + Math.random() * 190,
      s: 0.7 + Math.random() * 0.8,
      v: 5 + Math.random() * 8,
    });

  // Sizing
  function resize() {
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    scale = canvas.width / FIELD_WIDTH;
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
  else window.addEventListener("resize", resize);
  resize();

  // Input
  function moveToPointer(event) {
    if (state !== "play") return;
    const bounds = canvas.getBoundingClientRect();
    targetX = ((event.clientX - bounds.left) / bounds.width) * FIELD_WIDTH;
  }
  canvas.addEventListener("pointermove", moveToPointer);
  canvas.addEventListener("pointerdown", moveToPointer);

  function handleMovementKey(event) {
    const key = event.key.toLowerCase();
    const pressed = event.type === "keydown";
    if (key === "arrowleft" || key === "a") keys.left = pressed;
    else if (key === "arrowright" || key === "d") keys.right = pressed;
    else return;
    if (state === "play") event.preventDefault();
  }
  window.addEventListener("keydown", handleMovementKey);
  window.addEventListener("keyup", handleMovementKey);

  // Sound
  function ensureAudio() {
    if (audioContext) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioContext = new AC();
    } catch (e) {
      audioContext = null;
    }
  }
  function tone(f, d, type, vol, slide, delay) {
    if (muted || !audioContext) return;
    try {
      const t = audioContext.currentTime + (delay || 0),
        o = audioContext.createOscillator(),
        g = audioContext.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), t + d);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(audioContext.destination);
      o.start(t);
      o.stop(t + d + 0.02);
    } catch (e) {
      /* audio is optional */
    }
  }
  function playCatchSound(c) {
    tone(520 + Math.min(c, 12) * 28, 0.14, "triangle", 0.14, 1.5);
    tone(780 + Math.min(c, 12) * 28, 0.12, "sine", 0.07, 1.3, 0.06);
  }
  function playHitSound() {
    tone(190, 0.32, "sawtooth", 0.11, 0.5);
  }
  function playLevelSound() {
    tone(523, 0.12, "triangle", 0.12, 1, 0);
    tone(659, 0.12, "triangle", 0.12, 1, 0.1);
    tone(784, 0.2, "triangle", 0.12, 1, 0.2);
  }
  function playEndSound() {
    tone(392, 0.18, "triangle", 0.12, 1, 0);
    tone(330, 0.18, "triangle", 0.12, 1, 0.16);
    tone(262, 0.34, "triangle", 0.12, 1, 0.32);
  }

  ui.snd.addEventListener("click", function () {
    muted = !muted;
    this.setAttribute("aria-pressed", String(muted));
    this.setAttribute("aria-label", muted ? "Nyalakan suara" : "Matikan suara");
  });

  // HUD
  const heartPath =
    "M12 21 C4 14.5 2 11 2 8 C2 5 4.3 3 7 3 C9 3 11 4.2 12 6 C13 4.2 15 3 17 3 C19.7 3 22 5 22 8 C22 11 20 14.5 12 21Z";
  function drawLives() {
    let s = "";
    for (let i = 0; i < MAX_LIVES; i++)
      s +=
        '<svg viewBox="0 0 24 24" class="' +
        (i < game.lives ? "full" : "lost") +
        '"><path d="' +
        heartPath +
        '"/></svg>';
    ui.lives.innerHTML = s;
  }
  const shown = { score: -1, time: -1 };
  function drawHud() {
    if (shown.score !== game.score) {
      ui.score.textContent = game.score;
      shown.score = game.score;
    }
    const secondsLeft = Math.max(0, Math.ceil(game.time));
    if (shown.time !== secondsLeft) {
      ui.timeTxt.textContent = secondsLeft;
      shown.time = secondsLeft;
      ui.timebar.className = secondsLeft <= 10 ? "low" : "";
    }
    ui.timebar.style.transform =
      "scaleX(" + Math.max(0, game.time / ROUND_SECONDS).toFixed(3) + ")";
  }
  function showFact(food, bad) {
    ui.factEm.textContent = food.emoji;
    ui.factTitle.textContent = bad ? "Hati-hati! " + food.name : food.name;
    ui.factTitle.className = bad ? "warn" : "";
    ui.factText.textContent = food.fact;
    ui.fact.classList.add("show");
    clearTimeout(factTimer);
    factTimer = setTimeout(function () {
      ui.fact.classList.remove("show");
    }, 2300);
  }
  function showCombo() {
    const m = scoreMultiplier();
    if (game.combo >= 3) {
      ui.combo.textContent = "Combo " + game.combo + (m > 1 ? "  x" + m : "");
      ui.combo.classList.add("show");
    } else ui.combo.classList.remove("show");
  }
  function scoreMultiplier() {
    return Math.min(4, 1 + Math.floor(game.combo / 5));
  }

  // Game flow
  function setPanel(which) {
    ui.start.hidden = which !== "start";
    ui.pause.hidden = which !== "pause";
    ui.over.hidden = which !== "over";
    ui.hud.hidden = which !== "play" && which !== "pause";
  }
  function startGame() {
    ensureAudio();
    if (audioContext && audioContext.state === "suspended") {
      try {
        audioContext.resume();
      } catch (e) {
        /* ignore */
      }
    }
    game = createRound();
    shown.score = -1;
    shown.time = -1;
    playerX = targetX = FIELD_WIDTH / 2;
    state = "play";
    setPanel("play");
    ui.fact.classList.remove("show");
    ui.combo.classList.remove("show");
    drawLives();
    drawHud();
  }
  function endGame(reason) {
    state = "over";
    playEndSound();
    let best = 0;
    try {
      best = parseInt(localStorage.getItem("tangkapGiziBest") || "0", 10) || 0;
    } catch (e) {
      best = 0;
    }
    const isNew = game.score > best;
    if (isNew) {
      best = game.score;
      try {
        localStorage.setItem("tangkapGiziBest", String(best));
      } catch (e) {
        /* ignore */
      }
    }
    $("overTitle").textContent = reason === "lives" ? "Yah, nyawa habis!" : "Waktu habis!";
    $("finalScore").textContent = game.score;
    $("rank").textContent =
      game.score >= 450 ? "Pahlawan Gizi!" : game.score >= 200 ? "Pemburu Gizi" : "Pemula Gizi";
    $("stCaught").textContent = game.caught;
    $("stCombo").textContent = game.bestCombo;
    $("stJunk").textContent = game.junkHit;
    $("best").textContent =
      isNew && game.score > 0 ? "Skor terbaik baru!" : "Skor terbaik: " + best;
    setPanel("over");
  }
  function pauseGame() {
    if (state === "play") {
      state = "pause";
      keys.left = keys.right = false;
      setPanel("pause");
    }
  }
  function resumeGame() {
    if (state === "pause") {
      state = "play";
      setPanel("play");
      lastFrameTime = performance.now();
    }
  }

  $("play").addEventListener("click", startGame);
  $("again").addEventListener("click", startGame);
  $("resume").addEventListener("click", resumeGame);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) pauseGame();
  });
  window.addEventListener("blur", pauseGame);

  // Spawning
  function level() {
    return 1 + Math.floor(game.elapsed / 12);
  }
  function spawn() {
    const currentLevel = level();
    const junkChance = Math.min(0.4, 0.2 + 0.05 * (currentLevel - 1));
    const bad = Math.random() < junkChance;
    const pool = bad ? JUNK_FOODS : HEALTHY_FOODS;
    const food = pool[Math.floor(Math.random() * pool.length)];
    const speed = (150 + 34 * (currentLevel - 1)) * (0.88 + Math.random() * 0.28);
    game.items.push({
      food: food,
      bad: bad,
      x: 34 + Math.random() * (FIELD_WIDTH - 68),
      y: -30,
      vy: speed,
      rot: (Math.random() - 0.5) * 0.6,
      vr: (Math.random() - 0.5) * 1.6,
    });
  }
  function burst(x, y, cols, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        s = (0.3 + Math.random()) * power;
      game.particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - power * 0.4,
        life: 0.6 + Math.random() * 0.4,
        c: cols[Math.floor(Math.random() * cols.length)],
        r: 2 + Math.random() * 3.5,
      });
    }
  }
  function floatText(x, y, text, col) {
    game.floats.push({ x: x, y: y, text: text, c: col, life: 0.9 });
  }

  // sprite geometry
  const SPRITE_WIDTH = 142,
    SPRITE_HEIGHT = (SPRITE_WIDTH * 490) / 470;
  function rimY() {
    return GROUND_Y - SPRITE_HEIGHT + 8 + SPRITE_HEIGHT * 0.612;
  }

  // Update
  function update(dt) {
    game.elapsed += dt;
    game.time -= dt;
    const currentLevel = level();
    if (currentLevel !== game.level) {
      game.level = currentLevel;
      playLevelSound();
      floatText(FIELD_WIDTH / 2, 170, "Level " + currentLevel, "#002920");
    }

    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) targetX += dir * 460 * dt;
    targetX = Math.max(SPRITE_WIDTH * 0.36, Math.min(FIELD_WIDTH - SPRITE_WIDTH * 0.36, targetX));
    playerX += (targetX - playerX) * Math.min(1, dt * 14);

    game.spawn -= dt;
    if (game.spawn <= 0) {
      spawn();
      game.spawn = Math.max(0.4, 0.95 - 0.11 * (currentLevel - 1)) * (0.8 + Math.random() * 0.4);
    }

    const ry = rimY(),
      halfW = SPRITE_WIDTH * 0.3;
    for (let i = game.items.length - 1; i >= 0; i--) {
      const item = game.items[i];
      item.y += item.vy * dt;
      item.rot += item.vr * dt;
      if (Math.abs(item.x - playerX) <= halfW + 6 && item.y >= ry - 6 && item.y <= ry + 26) {
        game.items.splice(i, 1);
        if (item.bad) {
          game.lives--;
          game.junkHit++;
          game.combo = 0;
          game.score = Math.max(0, game.score - 20);
          game.face = "ouch";
          game.faceTime = 0.7;
          game.shake = 0.35;
          game.flash = 0.35;
          game.squash = 0.2;
          burst(item.x, ry, ["#d9483b", "#f0a39b", "#8a5f33"], 14, 160);
          floatText(item.x, ry - 24, "-20", "#d9483b");
          showFact(item.food, true);
          playHitSound();
          drawLives();
          showCombo();
        } else {
          game.combo++;
          game.caught++;
          if (game.combo > game.bestCombo) game.bestCombo = game.combo;
          const points = 10 * scoreMultiplier();
          game.score += points;
          game.face = "happy";
          game.faceTime = 0.45;
          game.squash = 0.2;
          burst(item.x, ry, ["#8fb07a", "#d9a93b", "#ffffff", "#2e6a4f"], 12, 150);
          floatText(item.x, ry - 24, "+" + points, "#2e6a4f");
          showFact(item.food, false);
          playCatchSound(game.combo);
          showCombo();
        }
        continue;
      }
      if (item.y > GROUND_Y - 8) {
        game.items.splice(i, 1);
        burst(item.x, GROUND_Y, item.bad ? ["#d9a9a3"] : ["#b9d6b0", "#8fb07a"], 6, 70);
        if (!item.bad && game.combo > 0) {
          game.combo = 0;
          showCombo();
        }
      }
    }

    for (let j = game.particles.length - 1; j >= 0; j--) {
      const p = game.particles[j];
      p.life -= dt;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) game.particles.splice(j, 1);
    }
    for (let k = game.floats.length - 1; k >= 0; k--) {
      const f = game.floats[k];
      f.life -= dt;
      f.y -= 40 * dt;
      if (f.life <= 0) game.floats.splice(k, 1);
    }
    if (game.faceTime > 0) {
      game.faceTime -= dt;
      if (game.faceTime <= 0) game.face = "normal";
    }
    if (game.squash > 0) game.squash = Math.max(0, game.squash - dt);
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt);
    if (game.flash > 0) game.flash = Math.max(0, game.flash - dt);

    drawHud();
    if (game.lives <= 0) endGame("lives");
    else if (game.time <= 0) {
      game.time = 0;
      drawHud();
      endGame("time");
    }
  }

  // Drawing
  function hill(y, amp, freq, phase, col) {
    ctx.beginPath();
    ctx.moveTo(0, FIELD_HEIGHT);
    for (let x = 0; x <= FIELD_WIDTH; x += 10) ctx.lineTo(x, y + Math.sin(x * freq + phase) * amp);
    ctx.lineTo(FIELD_WIDTH, FIELD_HEIGHT);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  }
  function cloud(c) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.beginPath();
    ctx.arc(c.x, c.y, 16 * c.s, 0, 7);
    ctx.arc(c.x + 20 * c.s, c.y - 8 * c.s, 20 * c.s, 0, 7);
    ctx.arc(c.x + 44 * c.s, c.y, 16 * c.s, 0, 7);
    ctx.rect(c.x, c.y - 2 * c.s, 44 * c.s, 16 * c.s);
    ctx.fill();
  }
  function background(dt) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD_HEIGHT);
    g.addColorStop(0, "#cfe8d8");
    g.addColorStop(0.55, "#eef6e6");
    g.addColorStop(1, "#f6f8e8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
    ctx.fillStyle = "rgba(255, 246, 200, .9)";
    ctx.beginPath();
    ctx.arc(318, 96, 34, 0, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 246, 200, .4)";
    ctx.beginPath();
    ctx.arc(318, 96, 52, 0, 7);
    ctx.fill();
    clouds.forEach(function (c) {
      if (!reducedMotion) {
        c.x += c.v * dt;
        if (c.x > FIELD_WIDTH + 60) c.x = -80;
      }
      cloud(c);
    });
    hill(470, 16, 0.012, 1, "#bcd9b0");
    hill(520, 14, 0.02, 3, "#97c48b");
    ctx.fillStyle = "#6ba56c";
    ctx.fillRect(0, GROUND_Y - 4, FIELD_WIDTH, FIELD_HEIGHT - GROUND_Y + 4);
    ctx.fillStyle = "#86bd79";
    ctx.fillRect(0, GROUND_Y - 4, FIELD_WIDTH, 7);
    ctx.fillStyle = "#4f8a55";
    for (let x = 8; x < FIELD_WIDTH; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 4);
      ctx.lineTo(x + 4, GROUND_Y - 5);
      ctx.lineTo(x + 8, GROUND_Y + 4);
      ctx.fill();
    }
  }
  function drawItem(item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rot);
    if (item.bad) {
      ctx.fillStyle = "rgba(217, 72, 59, .16)";
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, 7);
      ctx.fill();
      ctx.strokeStyle = "rgba(217, 72, 59, .65)";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = "rgba(255,255,255,.5)";
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, 7);
      ctx.fill();
    }
    ctx.font = '40px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.food.emoji, 0, 3);
    ctx.restore();
  }
  function drawMascot(time) {
    const img = sprites[game.face] || sprites.normal;
    if (!img.complete || !img.naturalWidth) return;
    const lean = Math.max(-0.12, Math.min(0.12, (targetX - playerX) * 0.006));
    const sq = game.squash > 0 ? Math.sin((game.squash / 0.2) * Math.PI) * 0.09 : 0;
    const bob = state === "play" || state === "menu" ? Math.sin(time * 6) * 0.012 : 0;
    ctx.save();
    ctx.fillStyle = "rgba(0, 41, 32, .18)";
    ctx.beginPath();
    ctx.ellipse(playerX, GROUND_Y + 2, SPRITE_WIDTH * 0.42, 7, 0, 0, 7);
    ctx.fill();
    ctx.translate(playerX, GROUND_Y + 6);
    ctx.rotate(lean);
    ctx.scale(1 + sq * 0.7 + bob, 1 - sq + bob);
    ctx.drawImage(img, -SPRITE_WIDTH / 2, -SPRITE_HEIGHT, SPRITE_WIDTH, SPRITE_HEIGHT);
    ctx.restore();
  }
  function render(dt, time) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.save();
    if (game.shake > 0 && !reducedMotion)
      ctx.translate(
        (Math.random() - 0.5) * 8 * (game.shake / 0.35),
        (Math.random() - 0.5) * 5 * (game.shake / 0.35),
      );
    background(dt);
    drawMascot(time);
    game.items.forEach(drawItem);
    game.particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 7);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    game.floats.forEach(function (f) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '800 26px "Baloo 2","Trebuchet MS",sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.c;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;
    ctx.restore();
    if (game.flash > 0) {
      ctx.fillStyle = "rgba(217, 72, 59, " + (0.28 * game.flash) / 0.35 + ")";
      ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000 || 0);
    lastFrameTime = now;
    if (state === "play") update(dt);
    else if (state === "menu") {
      playerX = FIELD_WIDTH / 2 + Math.sin(now / 900) * 60;
      targetX = playerX;
      if (game.faceTime > 0) {
        game.faceTime -= dt;
      }
    }
    render(state === "pause" ? 0 : dt, now / 1000);
    requestAnimationFrame(frame);
  }
  if (document.fonts && document.fonts.load) {
    document.fonts.load('800 26px "Baloo 2"').catch(function () {
      /* fallback font is fine */
    });
  }
  setPanel("start");
  requestAnimationFrame(function (t) {
    lastFrameTime = t;
    frame(t);
  });
})();
