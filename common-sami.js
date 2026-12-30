/* ===== 梦里花落 · sami 交互内核 v1（贴纸手账 × 炫彩游戏机） ===== */
(function () {
  "use strict";

  /* ---------- 哈希路由 ---------- */
  (function () {
    var pages = document.querySelectorAll(".page");
    if (!pages.length) return;
    var TITLES = { "/": "首页", "/blog": "随笔", "/gallery": "相册", "/play": "玩乐室", "/portfolio": "作品集" };

    function currentRoute() {
      var h = location.hash.replace(/^#/, "");
      if (!h || h === "/") return "/";
      return h;
    }
    function show() {
      var route = currentRoute();
      var found = false;
      pages.forEach(function (p) {
        var isMine = p.getAttribute("data-route") === route;
        p.hidden = !isMine;
        if (isMine) found = true;
      });
      if (!found) pages.forEach(function (p, i) { p.hidden = i !== 0; });
      document.title = "梦里花落 | " + (TITLES[route] || "首页");
      document.querySelectorAll(".nav-links a").forEach(function (a) {
        var target = (a.getAttribute("href") || "").replace(/^#/, "");
        a.classList.toggle("active", target === route);
      });
      window.scrollTo({ top: 0, behavior: "auto" });
      try { window.dispatchEvent(new CustomEvent("mhh-route", { detail: route })); } catch (e) {}
    }
    window.addEventListener("hashchange", show);
    show();
  })();

  /* ---------- 彩纸飘落 ---------- */
  var canvas = document.getElementById("confetti");
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext("2d");
    var pieces = [];
    var COLORS = ["#ff5a5f", "#ffd93d", "#4d96ff", "#6bcb77", "#ff8fab", "#9b5de5", "#ff9f43"];

    function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
    window.addEventListener("resize", resize);
    resize();

    function makePiece(initial) {
      return {
        x: Math.random() * canvas.width,
        y: initial ? Math.random() * canvas.height : -20 - Math.random() * 60,
        w: 5 + Math.random() * 7,
        h: 4 + Math.random() * 6,
        speedY: 0.7 + Math.random() * 1.2,
        sway: 0.5 + Math.random() * 1,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 0.08,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        round: Math.random() < 0.35,
        opacity: 0.75 + Math.random() * 0.25
      };
    }
    var n = Math.max(20, Math.min(40, Math.floor(canvas.width / 36)));
    for (var i = 0; i < n; i++) pieces.push(makePiece(true));

    function draw(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.opacity;
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
    window.addEventListener("mhh-burst", function (ev) {
      var n = (ev.detail && ev.detail.n) || 60;
      var cx = canvas.width / 2;
      var cy = canvas.height / 3;
      for (var b = 0; b < n; b++) {
        var pc = makePiece(false);
        pc.x = cx + (Math.random() - 0.5) * 160;
        pc.y = cy + (Math.random() - 0.5) * 80;
        pc.speedY = 3 + Math.random() * 4;
        pc.opacity = 1;
        pieces.push(pc);
      }
      if (pieces.length > 220) pieces.splice(0, pieces.length - 220);
    });

    (function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (var j = 0; j < pieces.length; j++) {
        var p = pieces[j];
        p.phase += 0.02;
        p.x += Math.sin(p.phase) * p.sway;
        p.y += p.speedY;
        p.rot += p.rotSpeed;
        if (p.y > canvas.height + 30) pieces[j] = makePiece(false);
        draw(p);
      }
      requestAnimationFrame(step);
    })();
  }

  /* ---------- 科乐美秘技彩蛋 ---------- */
  (function () {
    var KONAMI = ["arrowup","arrowup","arrowdown","arrowdown","arrowleft","arrowright","arrowleft","arrowright","b","a"];
    var kIdx = 0;
    function burst(n) {
      var cvEl = document.getElementById("confetti");
      if (!cvEl) return;
      // 通过自定义事件让彩纸系统在中心爆发
      window.dispatchEvent(new CustomEvent("mhh-burst", { detail: { n: n } }));
    }
    document.addEventListener("keydown", function (e) {
      var k = e.key.toLowerCase();
      if (k === KONAMI[kIdx]) {
        kIdx++;
        if (kIdx === KONAMI.length) {
          kIdx = 0;
          burst(80);
          unlockAchievement("🎮 秘密发现：老玩家密码（+80 彩纸）");
        }
      } else {
        kIdx = k === KONAMI[0] ? 1 : 0;
      }
    });
  })();

  /* ---------- 点击星光（成就计数） ---------- */
  var sparkleCount = 0;
  try { sparkleCount = parseInt(localStorage.getItem("mhh-sparkles") || "0", 10) || 0; } catch (e) {}
  var STAR_CHARS = ["✦", "✧", "⭐", "✨", "💫"];
  document.addEventListener("pointerdown", function (e) {
    for (var k = 0; k < 5; k++) {
      var s = document.createElement("span");
      s.className = "sparkle";
      s.textContent = STAR_CHARS[(Math.random() * STAR_CHARS.length) | 0];
      s.style.left = e.clientX + "px";
      s.style.top = e.clientY + "px";
      s.style.setProperty("--dx", ((Math.random() - 0.5) * 90).toFixed(0) + "px");
      s.style.setProperty("--dy", (-30 - Math.random() * 50).toFixed(0) + "px");
      document.body.appendChild(s);
      setTimeout(function (el) { return function () { el.remove(); }; }(s), 750);
    }
    sparkleCount++;
    try { localStorage.setItem("mhh-sparkles", String(sparkleCount)); } catch (e) {}
    if (sparkleCount === 50) unlockAchievement("✨ 成就解锁：星尘收藏家（点亮 50 次星光）");
    if (sparkleCount === 200) unlockAchievement("🌟 成就解锁：小站之光（点亮 200 次星光）");
  });

  /* ---------- 成就 toast ---------- */
  var toastTimer = null;
  function unlockAchievement(text) {
    var t = document.createElement("div");
    t.className = "toast show";
    t.textContent = text;
    document.body.appendChild(t);
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove("show");
      setTimeout(function () { t.remove(); }, 400);
    }, 2600);
  }
  window.__unlockAchievement = unlockAchievement;

  /* ---------- 动态问候 ---------- */
  (function () {
    var el = document.getElementById("greeting");
    if (!el) return;
    var h = new Date().getHours();
    var word;
    if (h < 5) word = "夜猫子好，星夜赶工中";
    else if (h < 9) word = "早安！新的一天开张啦";
    else if (h < 12) word = "上午好，元气满格";
    else if (h < 14) word = "午安，饭点万岁";
    else if (h < 18) word = "下午好，来点甜的";
    else word = "晚上好，进来玩会儿";
    el.textContent = word;
  })();

  /* ---------- 时辰时钟 ---------- */
  (function () {
    var el = document.getElementById("dateline");
    if (!el) return;
    var DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    function tick() {
      var now = new Date();
      var week = "日一二三四五六"[now.getDay()];
      var sc = DIZHI[Math.floor(((now.getHours() + 1) % 24) / 2)] + "时";
      el.textContent =
        "今日 · " + now.getFullYear() + "年" + (now.getMonth() + 1) + "月" +
        now.getDate() + "日 · 星期" + week + " · " + sc;
    }
    tick();
    setInterval(tick, 30000);
  })();

  /* ---------- 今日诗词 ---------- */
  (function () {
    var elC = document.getElementById("pdContent");
    if (!elC) return;
    var elM = document.getElementById("pdMeta");
    var FALLBACK = [
      ["此心安处是吾乡。", "苏轼 · 定风波"],
      ["人间有味是清欢。", "苏轼 · 浣溪沙"],
      ["落花人独立，微雨燕双飞。", "晏几道 · 临江仙"],
      ["疏影横斜水清浅，暗香浮动月黄昏。", "林逋 · 山园小梅"],
      ["近乡情更怯，不敢问来人。", "宋之问 · 渡汉江"],
      ["小舟从此逝，江海寄余生。", "苏轼 · 临江仙"]
    ];
    var dayIdx = Math.floor((Date.now() - new Date(new Date().toDateString()).getTime()) / 86400000);
    fetch("https://v1.jinrishici.com/all.json")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (elC) elC.textContent = d.content;
        if (elM) elM.textContent = (d.origin || "佚名") + (d.author ? " · " + d.author : "");
      })
      .catch(function () {
        var f = FALLBACK[dayIdx % FALLBACK.length];
        if (elC) elC.textContent = f[0];
        if (elM) elM.textContent = f[1];
      });
  })();

  /* ---------- 一言（点击换一句） ---------- */
  (function () {
    var el = document.getElementById("hitokoto");
    if (!el) return;
    el.title = "点击换一句";
    el.style.cursor = "pointer";
    function fetchOne() {
      el.style.opacity = "0.4";
      fetch("https://v1.hitokoto.cn/?c=a&c=b&c=i&c=k&max_length=26")
        .then(function (r) { return r.json(); })
        .then(function (d) {
          el.textContent = "「" + d.hitokoto + "」" + (d.from ? " —— " + d.from : "");
          el.style.opacity = "1";
        })
        .catch(function () { el.style.opacity = "1"; });
    }
    fetchOne();
    el.addEventListener("click", fetchOne);
  })();

  /* ---------- 建站运行天数 ---------- */
  (function () {
    var el = document.getElementById("uptime");
    if (!el) return;
    var BIRTH = new Date("2026-11-17T00:00:00+08:00").getTime();
    setInterval(function () {
      var diff = Math.max(0, Date.now() - BIRTH);
      var d = Math.floor(diff / 86400000);
      var hh = Math.floor((diff % 86400000) / 3600000);
      var m = Math.floor((diff % 3600000) / 60000);
      var s = Math.floor((diff % 60000) / 1000);
      el.textContent = "🎪 本站已开张 " + d + " 天 " + hh + " 小时 " + m + " 分 " + s + " 秒";
    }, 1000);
  })();

  /* ---------- 停留时长 ---------- */
  (function () {
    var el = document.getElementById("staytime");
    if (!el) return;
    var start = Date.now();
    setInterval(function () {
      var sec = Math.floor((Date.now() - start) / 1000);
      el.textContent = "你已在小站停留 " + Math.floor(sec / 60) + " 分 " + (sec % 60) + " 秒";
    }, 1000);
  })();

  /* ---------- 访客计数（每次进站一次） ---------- */
  (function () {
    fetch("/api/visits").catch(function () {});
  })();

  /* ---------- 背景音乐（SPA：跨页不断 + 断点续播 + 入卷扉页） ---------- */
  var musicState = { playing: false, trackName: "" };
  (function () {
    var TRACKS = [
      { id: 2137511621, name: "高山流水 · 古筝" },
      { id: 2078653253, name: "春江花月夜 · 古筝" },
      { id: 396322, name: "渔舟唱晚 · 民乐" }
    ];
    var idx = 0;
    var audio = document.getElementById("bgm");
    var btn = document.getElementById("musicBtn");
    var switchBtn = document.getElementById("trackBtn");
    var gate = document.getElementById("enterGate");
    if (!audio || !btn) return;
    var playing = false;
    var userPaused = false;
    var pref = null;
    try { pref = localStorage.getItem("mhh-bgm"); } catch (e) {}
    audio.volume = 0.3;

    var pos = null;
    try { pos = JSON.parse(localStorage.getItem("mhh-music-pos") || "null"); } catch (e) {}
    if (pos && typeof pos.idx === "number" && TRACKS[pos.idx]) idx = pos.idx;
    var pendingSeek = (pos && pos.idx === idx && typeof pos.time === "number" && pos.time > 0) ? pos.time : 0;

    function applyTrack() {
      audio.src = "https://music.163.com/song/media/outer/url?id=" + TRACKS[idx].id + ".mp3";
      musicState.trackName = TRACKS[idx].name;
      btn.title = "正在循环：" + TRACKS[idx].name;
      if (switchBtn) switchBtn.title = "下一首（当前：" + TRACKS[idx].name + "）";
      updateNow();
    }
    applyTrack();

    audio.addEventListener("loadedmetadata", function onMeta() {
      if (pendingSeek > 0 && isFinite(audio.duration) && pendingSeek < audio.duration - 2) {
        try { audio.currentTime = pendingSeek; } catch (e) {}
      }
      audio.removeEventListener("loadedmetadata", onMeta);
    });

    var lastSave = 0;
    audio.addEventListener("timeupdate", function () {
      var now = Date.now();
      if (now - lastSave > 4000) {
        lastSave = now;
        try {
          localStorage.setItem("mhh-music-pos", JSON.stringify({ idx: idx, time: audio.currentTime || 0 }));
        } catch (e) {}
      }
      updateNow();
    });

    function updateNow() {
      var el = document.getElementById("nowTrack");
      if (el) {
        el.innerHTML = '<span class="dot"></span>' + TRACKS[idx].name + (playing ? " · 循环中" : " · 已暂停");
      }
    }
    window.__updateNow = updateNow;

    function hideGate() {
      if (!gate) return;
      gate.classList.remove("show");
      gate.classList.add("leave");
      setTimeout(function () { gate.style.display = "none"; }, 700);
    }

    function tryPlay() {
      audio.play().then(function () {
        playing = true;
        musicState.playing = true;
        btn.classList.add("playing");
        btn.setAttribute("aria-label", "暂停背景音乐");
        hideGate();
        try { localStorage.setItem("mhh-bgm", "playing"); } catch (e) {}
        updateNow();
      }).catch(function () {
        if (!userPaused && gate) {
          gate.classList.remove("leave");
          gate.style.display = "";
          gate.classList.add("show");
        }
      });
    }

    if (pref === "paused") {
      userPaused = true;
      updateNow();
    } else {
      tryPlay();
    }

    // 进玩乐室自动调低古筝（给鼓声让位），离开恢复
    window.addEventListener("mhh-route", function (ev) {
      audio.volume = ev.detail === "/play" ? 0.12 : 0.3;
      updateNow();
    });

    btn.addEventListener("click", function () {
      if (playing) {
        audio.pause();
        userPaused = true;
        playing = false;
        musicState.playing = false;
        btn.classList.remove("playing");
        btn.setAttribute("aria-label", "播放背景音乐");
        try { localStorage.setItem("mhh-bgm", "paused"); } catch (e) {}
        updateNow();
      } else {
        userPaused = false;
        tryPlay();
      }
    });

    if (switchBtn) {
      switchBtn.addEventListener("click", function () {
        idx = (idx + 1) % TRACKS.length;
        pendingSeek = 0;
        applyTrack();
        if (playing || !userPaused) {
          playing = false;
          tryPlay();
        }
      });
    }

    var enterBtn = document.getElementById("gateEnter");
    if (enterBtn) {
      enterBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        userPaused = false;
        tryPlay();
      });
    }
    var muteLink = document.getElementById("gateMute");
    if (muteLink) {
      muteLink.addEventListener("click", function (e) {
        e.stopPropagation();
        userPaused = true;
        hideGate();
        try { localStorage.setItem("mhh-bgm", "paused"); } catch (err) {}
      });
    }
  })();

  /* ---------- 架子鼓（WebAudio 合成，joshwcomeau 风） ---------- */
  (function () {
    var actx = null;
    var drumCount = 0;
    try { drumCount = parseInt(localStorage.getItem("mhh-drums") || "0", 10) || 0; } catch (e) {}

    function ensureCtx() {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        actx = new AC();
      }
      if (actx.state === "suspended") actx.resume();
      return actx;
    }

    function noiseBuffer(c, seconds) {
      var buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      return buf;
    }

    function playDrum(type) {
      var c = ensureCtx();
      if (!c) return;
      var now = c.currentTime;
      if (type === "kick") {
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(150, now);
        o.frequency.exponentialRampToValueAtTime(45, now + 0.32);
        g.gain.setValueAtTime(0.9, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        o.connect(g).connect(c.destination);
        o.start(now); o.stop(now + 0.42);
      } else if (type === "snare") {
        var src = c.createBufferSource();
        src.buffer = noiseBuffer(c, 0.2);
        var hp = c.createBiquadFilter();
        hp.type = "highpass"; hp.frequency.value = 1200;
        var g2 = c.createGain();
        g2.gain.setValueAtTime(0.7, now);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        src.connect(hp).connect(g2).connect(c.destination);
        src.start(now); src.stop(now + 0.2);
      } else if (type === "hihat") {
        var src2 = c.createBufferSource();
        src2.buffer = noiseBuffer(c, 0.08);
        var hp2 = c.createBiquadFilter();
        hp2.type = "highpass"; hp2.frequency.value = 7000;
        var g3 = c.createGain();
        g3.gain.setValueAtTime(0.45, now);
        g3.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        src2.connect(hp2).connect(g3).connect(c.destination);
        src2.start(now); src2.stop(now + 0.09);
      } else if (type === "clap") {
        for (var i = 0; i < 3; i++) {
          var s3 = c.createBufferSource();
          s3.buffer = noiseBuffer(c, 0.1);
          var bp = c.createBiquadFilter();
          bp.type = "bandpass"; bp.frequency.value = 1500; bp.Q.value = 1.2;
          var g4 = c.createGain();
          var t0 = now + i * 0.025;
          g4.gain.setValueAtTime(0.5, t0);
          g4.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
          s3.connect(bp).connect(g4).connect(c.destination);
          s3.start(t0); s3.stop(t0 + 0.1);
        }
      }
      drumCount++;
      try { localStorage.setItem("mhh-drums", String(drumCount)); } catch (e) {}
      if (drumCount === 30) unlockAchievement("🥁 成就解锁：打击乐手（敲了 30 下鼓）");
      if (drumCount === 100) unlockAchievement("🎼 成就解锁：节奏大师（敲了 100 下鼓）");
    }

    var DRUM_MAP = { q: "kick", w: "snare", e: "hihat", a: "clap" };
    document.addEventListener("keydown", function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      var type = DRUM_MAP[e.key.toLowerCase()];
      if (!type) return;
      var btnEl = document.querySelector('.drum-btn[data-drum="' + type + '"]');
      if (btnEl) {
        btnEl.classList.add("hit");
        setTimeout(function () { btnEl.classList.remove("hit"); }, 120);
      }
      playDrum(type);
    });

    document.querySelectorAll(".drum-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        playDrum(b.getAttribute("data-drum"));
        b.classList.add("hit");
        setTimeout(function () { b.classList.remove("hit"); }, 120);
      });
    });
  })();

  /* ---------- 接花瓣小游戏 ---------- */
  (function () {
    var cv = document.getElementById("gameCanvas");
    if (!cv || !cv.getContext) return;
    var g = cv.getContext("2d");
    var W = cv.width, H = cv.height;
    var running = false, raf = null;
    var basket = { x: W / 2, w: 76, h: 26 };
    var drops = [];
    var score = 0, lives = 3, spawnT = 0;
    var best = 0;
    try { best = parseInt(localStorage.getItem("mhh-game-best") || "0", 10) || 0; } catch (e) {}
    var bestEl = document.getElementById("gameBest");
    var scoreEl = document.getElementById("gameScore");
    var livesEl = document.getElementById("gameLives");
    var msgEl = document.getElementById("gameMsg");
    var startBtn = document.getElementById("gameStart");
    function updateHud() {
      if (scoreEl) scoreEl.textContent = "得分 " + score;
      if (livesEl) livesEl.textContent = "生命 " + lives;
      if (bestEl) bestEl.textContent = "最佳 " + best;
    }
    updateHud();

    var keys = {};
    document.addEventListener("keydown", function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      keys[e.key] = true;
    });
    document.addEventListener("keyup", function (e) { keys[e.key] = false; });

    cv.addEventListener("pointermove", function (e) {
      var rect = cv.getBoundingClientRect();
      basket.x = (e.clientX - rect.left) * (W / rect.width);
    });

    function drawStar(x, y, r, color) {
      g.beginPath();
      for (var k = 0; k < 5; k++) {
        var a = -Math.PI / 2 + k * ((Math.PI * 2) / 5);
        var a2 = a + Math.PI / 5;
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        g.lineTo(x + Math.cos(a2) * r * 0.45, y + Math.sin(a2) * r * 0.45);
      }
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.stroke();
    }

    function spawn() {
      var roll = Math.random();
      var bad = roll < 0.2;
      var bonus = !bad && roll < 0.3;
      drops.push({
        x: 30 + Math.random() * (W - 60),
        y: -16,
        vy: 1.6 + Math.random() * 1.4 + score * 0.02,
        bad: bad,
        bonus: bonus,
        r: bad ? 10 : (bonus ? 11 : 8),
        color: bad ? "#55524b" : (bonus ? "#ffd93d" : ["#ff5a5f", "#ff8fab", "#9b5de5"][(Math.random() * 3) | 0])
      });
    }

    function loop() {
      if (!running) return;
      g.clearRect(0, 0, W, H);
      // 花丛地面
      g.fillStyle = "#ffe3ee";
      g.fillRect(0, H - 14, W, 14);
      if (keys.ArrowLeft) basket.x -= 6;
      if (keys.ArrowRight) basket.x += 6;
      basket.x = Math.max(basket.w / 2, Math.min(W - basket.w / 2, basket.x));
      // 篮子
      g.fillStyle = "#ffd93d";
      g.strokeStyle = "#1f1d1a";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(basket.x - basket.w / 2, H - 14 - basket.h);
      g.lineTo(basket.x + basket.w / 2, H - 14 - basket.h);
      g.lineTo(basket.x + basket.w / 2 - 8, H - 14);
      g.lineTo(basket.x - basket.w / 2 + 8, H - 14);
      g.closePath();
      g.fill(); g.stroke();
      spawnT--;
      if (spawnT <= 0) { spawn(); spawnT = 26; }
      for (var i = drops.length - 1; i >= 0; i--) {
        var d = drops[i];
        d.y += d.vy;
        g.beginPath();
        g.fillStyle = d.color;
        g.strokeStyle = "#1f1d1a";
        g.lineWidth = 2;
        if (d.bad) {
          g.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          g.fill(); g.stroke();
          g.strokeStyle = "#fff";
          g.beginPath();
          g.moveTo(d.x - 4, d.y - 4); g.lineTo(d.x + 4, d.y + 4);
          g.moveTo(d.x + 4, d.y - 4); g.lineTo(d.x - 4, d.y + 4);
          g.stroke();
        } else if (d.bonus) {
          drawStar(d.x, d.y, d.r + 3, d.color);
        } else {
          g.moveTo(d.x, d.y - d.r);
          g.bezierCurveTo(d.x + d.r, d.y - d.r * 0.6, d.x + d.r * 0.8, d.y + d.r * 0.8, d.x, d.y + d.r);
          g.bezierCurveTo(d.x - d.r * 0.8, d.y + d.r * 0.8, d.x - d.r, d.y - d.r * 0.6, d.x, d.y - d.r);
          g.fill(); g.stroke();
        }
        var caught = d.y + d.r >= H - 14 - basket.h && d.y <= H - 14 && Math.abs(d.x - basket.x) < basket.w / 2 + 4;
        if (caught) {
          drops.splice(i, 1);
          if (d.bad) {
            lives--;
            updateHud();
            if (lives <= 0) return gameOver();
          } else if (d.bonus) {
            score += 3;
            updateHud();
            if (msgEl) msgEl.textContent = "⭐ 金色花瓣 +3！";
          } else {
            score++;
            updateHud();
          }
          continue;
        }
        if (d.y > H + 20) {
          drops.splice(i, 1);
          if (!d.bad) {
            lives--;
            updateHud();
            if (lives <= 0) return gameOver();
          }
        }
      }
      raf = requestAnimationFrame(loop);
    }

    function gameOver() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      if (score > best) {
        best = score;
        try { localStorage.setItem("mhh-game-best", String(best)); } catch (e) {}
        if (msgEl) msgEl.textContent = "🎉 新纪录 " + score + " 分！手气不错！";
        if (score >= 10) unlockAchievement("🌸 成就解锁：接住春天（单局 10 分）");
        if (score >= 25) unlockAchievement("🏆 成就解锁：花瓣大师（单局 25 分）");
      } else {
        if (msgEl) msgEl.textContent = "本局 " + score + " 分，再来一局？";
      }
      updateHud();
      if (startBtn) startBtn.textContent = "再 来 一 局";
      if (startBtn) startBtn.disabled = false;
    }

    function start() {
      drops = [];
      score = 0; lives = 3; spawnT = 0;
      updateHud();
      if (msgEl) msgEl.textContent = "用 ← → 或手指拖动小篮子！";
      if (startBtn) startBtn.disabled = true;
      running = true;
      loop();
    }
    if (startBtn) startBtn.addEventListener("click", start);
  })();

  /* ---------- 分屏滑块（诗意 / 代码） ---------- */
  (function () {
    var split = document.getElementById("aboutSplit");
    if (!split) return;
    var handle = split.querySelector(".split-handle");
    var clip = split.querySelector(".split-clip");
    var pct = 50;
    function apply() {
      split.style.setProperty("--split", pct + "%");
      if (handle) handle.style.left = pct + "%";
      if (clip) clip.style.clipPath = "inset(0 0 0 " + pct + "%)";
    }
    apply();
    var dragging = false;
    function move(clientX) {
      var rect = split.getBoundingClientRect();
      pct = Math.max(18, Math.min(82, ((clientX - rect.left) / rect.width) * 100));
      apply();
    }
    if (handle) {
      handle.addEventListener("pointerdown", function (e) {
        dragging = true;
        e.preventDefault();
      });
    }
    split.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".split-handle")) { dragging = true; e.preventDefault(); return; }
      dragging = true;
      move(e.clientX);
    });
    window.addEventListener("pointermove", function (e) {
      if (dragging) move(e.clientX);
    });
    window.addEventListener("pointerup", function () { dragging = false; });
  })();

  /* ---------- 日夜主题 ---------- */
  (function () {
    var btn = document.getElementById("themeToggle");
    var root = document.documentElement;
    if (!btn) return;
    function setTheme(t) {
      root.setAttribute("data-theme", t);
      btn.textContent = t === "night" ? "☀️" : "🌙";
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", t === "night" ? "#17161d" : "#fffcf2");
    }
    var saved = null;
    try { saved = localStorage.getItem("mhh-theme"); } catch (e) {}
    setTheme(saved === "night" ? "night" : "day");
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "night" ? "day" : "night";
      setTheme(next);
      try { localStorage.setItem("mhh-theme", next); } catch (e) {}
    });
  })();

  /* ---------- 滚动渐入 + 回到顶部 ---------- */
  (function () {
    var cards = document.querySelectorAll(".card");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("visible");
            io.unobserve(en.target);
          }
        });
      }, { threshold: 0.1 });
      cards.forEach(function (c) { io.observe(c); });
    } else {
      cards.forEach(function (c) { c.classList.add("visible"); });
    }
    var backTop = document.getElementById("backTop");
    window.addEventListener("scroll", function () {
      if (backTop) backTop.classList.toggle("show", window.scrollY > 300);
    });
    if (backTop) {
      backTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  })();
})();
