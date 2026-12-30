/* ===== 梦里花落 · 全息小熊贴纸 v2（WebGL2 渲染，复刻 jhey.dev 的 holo-sticker 效果） =====
   小熊素材来自 jhey.dev（© Jhey Tompkins，个人站非商用，已在页面署名）
   实现：per-sticker WebGL2 canvas —— 折叠掀起弯曲 + 镭射全息镀层（调色板/指针跟随/倾斜增强）+ 光泽光照 + 软阴影
*/
(function () {
  "use strict";

  var BEARS = [
    { id: "001", aspect: 0.875 }, { id: "002", aspect: 1.189 }, { id: "003", aspect: 1.237 },
    { id: "004", aspect: 1.207 }, { id: "005", aspect: 1.568 }, { id: "008", aspect: 1.022 },
    { id: "010", aspect: 0.795 }, { id: "011", aspect: 1.512 }, { id: "012", aspect: 0.859 },
    { id: "015", aspect: 0.664 }, { id: "018", aspect: 0.667 }, { id: "022", aspect: 1.0 },
    { id: "025", aspect: 0.733 }
  ];

  var MAX_BEARS = 5;
  var STORE_KEY = "mhh-bears2";
  var PAD = 1.9; // canvas 相对贴纸的放大倍数（给卷边和阴影留空间）
  var BORDER_RATIO = 0.04; // 小熊白边宽度（相对原图宽度，可调：0.03~0.05）
  var layer = document.getElementById("bearLayer");
  if (!layer) return;

  var stickers = [];

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.slice(0, MAX_BEARS) : null;
    } catch (e) { return null; }
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(stickers.map(function (s) { return s.data; })));
    } catch (e) {}
  }
  function clampPos(x, y, w, h) {
    var vw = window.innerWidth, vh = window.innerHeight;
    return {
      x: Math.max(-w * 0.25, Math.min(vw - w * 0.75, x)),
      y: Math.max(-h * 0.25, Math.min(vh - h * 0.75, y))
    };
  }

  /* ---------- GLSL ---------- */
  var VS = [
    "#version 300 es",
    "in vec2 aPos;",
    "in vec2 aUV;",
    "uniform vec2 uCanvas;",
    "uniform vec2 uSticker;",
    "uniform float uRot;",
    "uniform vec2 uPeelDir;",
    "uniform float uPeel;",
    "uniform float uShadow;",
    "out vec2 vUV;",
    "out vec3 vN;",
    "out vec2 vLocal;",
    "vec3 bend(vec2 p, out vec3 n) {",
    "  float angle = uPeel * 2.25;",
    "  float radius = uSticker.y * 0.30;",
    "  float u = dot(p, uPeelDir);",
    "  n = vec3(0.0, 0.0, 1.0);",
    "  if (u <= 0.0 || angle <= 0.002) return vec3(p, 0.0);",
    "  float r = max(radius, 0.5);",
    "  float arc = r * angle;",
    "  float t, along, h;",
    "  if (u < arc) { t = u / r; along = r * sin(t); h = r * (1.0 - cos(t)); }",
    "  else { t = angle; float s = u - arc; along = r * sin(t) + s * cos(t); h = r * (1.0 - cos(t)) + s * sin(t); }",
    "  n = normalize(vec3(-uPeelDir * sin(t), cos(t)));",
    "  return vec3(p + uPeelDir * (along - u), h);",
    "}",
    "void main() {",
    "  vec2 lp = aPos * uSticker * 0.5;",
    "  vec3 b = bend(lp, vN);",
    "  float c = cos(uRot), s = sin(uRot);",
    "  vec2 rp = vec2(b.x * c - b.y * s, b.x * s + b.y * c);",
    "  float persp = 1.0 / (1.0 - clamp(b.z, 0.0, 240.0) * 0.0024);",
    "  rp *= persp;",
    "  vec2 pos = uCanvas * 0.5 + rp;",
    "  pos.y -= b.z * 0.85 * persp + uPeel * 16.0;",
    "  if (uShadow > 0.5) {",
    "    pos.x += 5.0 + b.z * 1.0 + uPeel * 8.0;",
    "    pos.y += 8.0 + b.z * 1.5 + uPeel * 14.0;",
    "  }",
    "  vUV = aUV;",
    "  vLocal = lp;",
    "  vec2 clip = (pos / uCanvas) * 2.0 - 1.0;",
    "  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);",
    "}"
  ].join("\n");

  var FS = [
    "#version 300 es",
    "precision highp float;",
    "in vec2 vUV;",
    "in vec3 vN;",
    "in vec2 vLocal;",
    "uniform sampler2D uTex;",
    "uniform vec2 uPointer;",
    "uniform float uPointerOn;",
    "uniform float uTime;",
    "uniform float uPeel;",
    "uniform float uShadow;",
    "out vec4 outColor;",
    "vec3 palette(float t) {",
    "  t = fract(t);",
    "  vec3 lavender = vec3(0.80, 0.68, 1.00);",
    "  vec3 periwinkle = vec3(0.64, 0.74, 1.00);",
    "  vec3 cyan = vec3(0.66, 0.95, 1.00);",
    "  vec3 cream = vec3(1.00, 0.95, 0.70);",
    "  vec3 peach = vec3(1.00, 0.78, 0.72);",
    "  vec3 pink = vec3(1.00, 0.66, 0.90);",
    "  vec3 c = mix(lavender, periwinkle, smoothstep(0.0, 0.2, t));",
    "  c = mix(c, cyan, smoothstep(0.2, 0.34, t));",
    "  c = mix(c, cream, smoothstep(0.36, 0.48, t));",
    "  c = mix(c, peach, smoothstep(0.48, 0.58, t));",
    "  c = mix(c, pink, smoothstep(0.58, 0.72, t));",
    "  return mix(c, lavender, smoothstep(0.78, 1.0, t));",
    "}",
    "void main() {",
    "  if (uShadow > 0.5) {",
    "    vec4 s = textureLod(uTex, vUV, 2.4);",
    "    if (s.a < 0.02) discard;",
    "    outColor = vec4(0.0, 0.0, 0.0, s.a * (0.34 - uPeel * 0.16));",
    "    return;",
    "  }",
    "  vec4 tex = texture(uTex, vUV);",
    "  if (tex.a < 0.01) discard;",
    "  vec3 art = tex.rgb;",
    "  float lum = dot(art, vec3(0.299, 0.587, 0.114));",
    "  float whiteness = smoothstep(0.90, 0.97, min(art.r, min(art.g, art.b)));",
    "  vec3 N = normalize(vN);",
    "  vec3 L = normalize(vec3(-0.35, 0.55, 0.75));",
    "  float diff = clamp(dot(N, L), 0.0, 1.0);",
    "  float shade = 0.55 + 0.45 * diff;",
    "  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));",
    "  float spec = pow(max(dot(N, H), 0.0), 26.0);",
    "  float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.5);",
    "  float holo = 0.0;",
    "  holo += (1.0 - N.z) * 1.6;",
    "  holo += uPeel * 0.85;",
    "  holo += dot(vUV, vec2(0.8, 1.2)) * 0.4;",
    "  holo += uTime * 0.035;",
    "  if (uPointerOn > 0.5) {",
    "    float d = distance(vUV, uPointer);",
    "    holo += (1.0 - clamp(d / 0.85, 0.0, 1.0)) * (0.45 + 0.25 * sin(uTime * 1.8));",
    "  }",
    "  holo += (fract(sin(dot(vUV, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.07;",
    "  vec3 foil = palette(holo * 1.15);",
    "  float foilAmt = (1.0 - whiteness * 0.92) * (0.22 + 0.55 * (1.0 - N.z)) * (0.7 + 0.3 * uPeel);",
    "  vec3 col = art * shade;",
    "  col = mix(col, col * 0.45 + foil * (0.40 + 0.60 * lum), foilAmt);",
    "  col += vec3(0.05) * diff * (1.0 - whiteness);",
    "  col += vec3(0.55) * spec * (0.35 + 0.65 * uPeel);",
    "  col += vec3(0.16) * rim * (0.40 + 0.60 * uPeel);",
    "  float edge = smoothstep(0.0, 0.5, N.z);",
    "  col *= mix(0.86, 1.0, edge);",
    "  outColor = vec4(col * tex.a, tex.a);",
    "}"
  ].join("\n");

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn("shader error", gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  function makeProgram(gl) {
    var vs = compile(gl, gl.VERTEX_SHADER, VS);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    var p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, "aPos");
    gl.bindAttribLocation(p, 1, "aUV");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn("link error", gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  var GRID = 24;
  function makeGeometry(gl) {
    var pos = [], uv = [], idx = [];
    for (var y = 0; y <= GRID; y++) {
      for (var x = 0; x <= GRID; x++) {
        var fx = (x / GRID) * 2 - 1;
        var fy = (y / GRID) * 2 - 1;
        pos.push(fx, fy);
        uv.push((fx + 1) / 2, (fy + 1) / 2);
      }
    }
    for (var yy = 0; yy < GRID; yy++) {
      for (var xx = 0; xx < GRID; xx++) {
        var a = yy * (GRID + 1) + xx;
        var b = a + 1;
        var c = a + GRID + 1;
        var d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    var vboPos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    var vboUv = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboUv);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    var ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vboPos: vboPos, vboUv: vboUv, ibo: ibo, count: idx.length };
  }

  /* ---------- 贴纸刀模边：给原图生成"白边贴纸" ---------- */
  function composeSticker(imgEl) {
    var w = imgEl.naturalWidth || imgEl.width;
    var h = imgEl.naturalHeight || imgEl.height;
    var R = Math.max(2, Math.round(Math.max(w, h) * BORDER_RATIO));
    var cw = w + R * 2;
    var chh = h + R * 2;

    // 把原图染成纯色剪影
    function tinted(color) {
      var c = document.createElement("canvas");
      c.width = w; c.height = h;
      var g = c.getContext("2d");
      g.drawImage(imgEl, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      return c;
    }
    var whiteSil = tinted("#ffffff");
    var graySil = tinted("rgba(31,29,26,0.16)");

    var out = document.createElement("canvas");
    out.width = cw;
    out.height = chh;
    var g2 = out.getContext("2d");

    var STEPS = 28;
    // 外层淡灰轮廓（比白边多 1.5px）
    var Rg = R + 1.5;
    for (var i = 0; i < STEPS; i++) {
      var a = (i / STEPS) * Math.PI * 2;
      g2.drawImage(graySil, R + Math.cos(a) * Rg, R + Math.sin(a) * Rg);
    }
    g2.drawImage(graySil, R, R);

    // 白色刀模边
    for (var j = 0; j < STEPS; j++) {
      var b = (j / STEPS) * Math.PI * 2;
      g2.drawImage(whiteSil, R + Math.cos(b) * R, R + Math.sin(b) * R);
    }
    g2.drawImage(whiteSil, R, R);

    // 原图叠在上面
    g2.drawImage(imgEl, R, R);
    return out;
  }

  /* ---------- 贴纸 ---------- */
  function createSticker(data, silent) {
    var def = BEARS[data.type % BEARS.length];
    var w = window.innerWidth < 640 ? 104 : 158;
    var h = Math.round(w / def.aspect > 0 ? w / def.aspect : w);
    if (!isFinite(h) || h <= 0) h = w;
    var el = document.createElement("div");
    el.className = "holo-bear";
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", "全息小熊贴纸：拖动摆放；回车掀起、方向键移动、Q/E 旋转、再按回车贴回、双击收起");
    el.style.width = w + "px";
    el.style.height = h + "px";
    el.style.left = data.x + "px";
    el.style.top = data.y + "px";

    var cw = Math.round(w * PAD);
    var ch = Math.round(h * PAD);
    var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    var cv = document.createElement("canvas");
    cv.className = "hb-canvas";
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    cv.style.width = cw + "px";
    cv.style.height = ch + "px";
    el.appendChild(cv);
    layer.appendChild(el);

    cv.style.transition = "none";
    var gl = cv.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    var rec = {
      el: el, cv: cv, gl: gl, data: data, def: def,
      w: w, h: h, cw: cw, ch: ch, dpr: dpr,
      peel: 0, peelTarget: 0, peelDir: [-0.25, -1],
      rot: data.rot || 0, rotTarget: data.rot || 0,
      pointer: [0, 0], pointerOn: 0,
      tex: null, prog: null, geo: null, ok: false
    };

    if (!gl) {
      // 降级：普通图片贴纸
      el.classList.add("no-gl");
      var img = document.createElement("img");
      img.src = "bears/bear-" + def.id + ".png";
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "contain";
      img.style.position = "absolute";
      img.style.left = "50%";
      img.style.top = "50%";
      img.style.transform = "translate(-50%,-50%)";
      img.style.pointerEvents = "none";
      el.appendChild(img);
      bindSticker(rec, silent);
      stickers.push(rec);
      return rec;
    }

    rec.prog = makeProgram(gl);
    if (!rec.prog) { el.remove(); return null; }
    rec.geo = makeGeometry(gl);
    rec.uni = {
      uCanvas: gl.getUniformLocation(rec.prog, "uCanvas"),
      uSticker: gl.getUniformLocation(rec.prog, "uSticker"),
      uRot: gl.getUniformLocation(rec.prog, "uRot"),
      uPeelDir: gl.getUniformLocation(rec.prog, "uPeelDir"),
      uPeel: gl.getUniformLocation(rec.prog, "uPeel"),
      uShadow: gl.getUniformLocation(rec.prog, "uShadow"),
      uTex: gl.getUniformLocation(rec.prog, "uTex"),
      uPointer: gl.getUniformLocation(rec.prog, "uPointer"),
      uPointerOn: gl.getUniformLocation(rec.prog, "uPointerOn"),
      uTime: gl.getUniformLocation(rec.prog, "uTime")
    };
    gl.useProgram(rec.prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(rec.uni.uTex, 0);
    gl.uniform2f(rec.uni.uCanvas, cv.width, cv.height);
    gl.uniform2f(rec.uni.uSticker, w * dpr, h * dpr);

    var imgEl = new Image();
    imgEl.onload = function () {
      var composed = composeSticker(imgEl);
      var tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, composed);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      rec.tex = tex;
      rec.ok = true;
    };
    imgEl.src = "bears/bear-" + def.id + ".png";

    stickers.push(rec);
    bindSticker(rec, silent);
    return rec;
  }

  /* ---------- 交互 ---------- */
  function bindSticker(rec, silent) {
    var el = rec.el;
    var dragging = false, moved = false;
    var startX = 0, startY = 0, originX = 0, originY = 0;
    var peelSound = null;

    function ensureSound() {
      if (peelSound !== null) return peelSound;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { peelSound = false; return false; }
        peelSound = new AC();
        return peelSound;
      } catch (e) { peelSound = false; return false; }
    }
    function playPeelSound() {
      var ctx = ensureSound();
      if (!ctx) return;
      try {
        var len = ctx.sampleRate * 0.22;
        var buf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          var t = i / len;
          d[i] = (Math.random() * 2 - 1) * (1 - t) * (1 - t) * 0.6;
        }
        var src = ctx.createBufferSource();
        src.buffer = buf;
        var bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(900, ctx.currentTime);
        bp.frequency.linearRampToValueAtTime(2400, ctx.currentTime + 0.22);
        bp.Q.value = 0.8;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.5, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
        src.connect(bp).connect(g).connect(ctx.destination);
        src.start();
      } catch (e) {}
    }

    el.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX; startY = e.clientY;
      originX = rec.data.x; originY = rec.data.y;
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      el.classList.add("peeled");
      el.focus({ preventScroll: true });
      rec.peelTarget = 0.35;
      playPeelSound();
      e.preventDefault();
      e.stopPropagation();
    });

    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      rec.pointer[0] = (e.clientX - r.left) / r.width;
      rec.pointer[1] = 1 - (e.clientY - r.top) / r.height;
      rec.pointerOn = 1;
      if (!dragging) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      var pos = clampPos(originX + dx, originY + dy, rec.w, rec.h);
      rec.data.x = pos.x;
      rec.data.y = pos.y;
      el.style.left = pos.x + "px";
      el.style.top = pos.y + "px";
      // 掀起方向跟随拖动方向
      var len = Math.hypot(dx, dy) || 1;
      rec.peelDir = [-dx / len, -dy / len];
      // 拖得越远，掀得越深（0.35 → 0.92）
      rec.peelTarget = Math.min(0.92, 0.35 + (len / 150) * 0.55);
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      el.classList.remove("peeled");
      rec.peelTarget = 0;
      el.classList.add("stickbounce");
      setTimeout(function () { el.classList.remove("stickbounce"); }, 420);
      save();
      if (!moved && !silent) {
        el.classList.add("bounce");
        setTimeout(function () { el.classList.remove("bounce"); }, 500);
        var lines = ["🐻 嗷呜～", "🐻 熊在写代码呢", "🐻 贴纸是撕不下来的哦", "🐻：别戳啦，痒！"];
        if (window.__unlockAchievement) window.__unlockAchievement(lines[(Math.random() * lines.length) | 0]);
      }
      if (moved && window.__unlockAchievement) window.__unlockAchievement("🐻 成就解锁：贴纸手艺人（拖动了一只熊）");
    }
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);

    el.addEventListener("dblclick", function (e) {
      e.stopPropagation();
      removeSticker(rec);
    });

    var held = false;
    el.addEventListener("keydown", function (e) {
      var step = e.shiftKey ? 24 : 10;
      var k = e.key;
      if (k === "Enter" || k === " ") {
        e.preventDefault();
        held = !held;
        el.classList.toggle("peeled", held);
        rec.peelTarget = held ? 0.95 : 0;
        if (held) {
          playPeelSound();
        } else {
          el.classList.add("stickbounce");
          setTimeout(function () { el.classList.remove("stickbounce"); }, 420);
          save();
        }
        return;
      }
      if (!held) return;
      if (k === "ArrowLeft") rec.data.x -= step;
      else if (k === "ArrowRight") rec.data.x += step;
      else if (k === "ArrowUp") rec.data.y -= step;
      else if (k === "ArrowDown") rec.data.y += step;
      else if (k === "q" || k === "Q") rec.rotTarget -= 8;
      else if (k === "e" || k === "E") rec.rotTarget += 8;
      else return;
      e.preventDefault();
      var pos = clampPos(rec.data.x, rec.data.y, rec.w, rec.h);
      rec.data.x = pos.x; rec.data.y = pos.y;
      el.style.left = pos.x + "px";
      el.style.top = pos.y + "px";
      save();
    });
  }

  function removeSticker(rec) {
    var i = stickers.indexOf(rec);
    if (i !== -1) stickers.splice(i, 1);
    rec.el.classList.add("leaving");
    setTimeout(function () {
      var gl = rec.gl;
      if (gl) {
        var lose = gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      }
      rec.el.remove();
    }, 300);
    save();
    if (window.__unlockAchievement) window.__unlockAchievement("🐻 小熊收进贴纸册了");
  }

  /* ---------- 渲染循环 ---------- */
  var t0 = performance.now();
  var lastNow = t0;
  function renderAll(now) {
    var time = (now - t0) / 1000;
    var dt = Math.min(0.06, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    var easeP = 1 - Math.exp(-dt * 9);
    var easeR = 1 - Math.exp(-dt * 14);
    for (var i = 0; i < stickers.length; i++) {
      var s = stickers[i];
      if (!s.ok) continue;
      // 动画缓动（帧率无关）
      s.peel += (s.peelTarget - s.peel) * easeP;
      s.rot += (s.rotTarget - s.rot) * easeR;
      // 掀起时画布轻微上扬 + 放大（连续跟随 peel 变化）
      if (s.cv) {
        s.cv.style.transform =
          "translate(-50%, -50%) rotate(" + (s.peel * 4).toFixed(2) + "deg) scale(" + (1 + s.peel * 0.09).toFixed(3) + ")";
      }
      var gl = s.gl;
      var uni = s.uni;
      gl.viewport(0, 0, s.cv.width, s.cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(s.prog);
      gl.uniform2f(uni.uCanvas, s.cv.width, s.cv.height);
      gl.uniform2f(uni.uSticker, s.w * s.dpr, s.h * s.dpr);
      gl.uniform1f(uni.uRot, (s.rot * Math.PI) / 180);
      var dirLen = Math.hypot(s.peelDir[0], s.peelDir[1]) || 1;
      gl.uniform2f(uni.uPeelDir, s.peelDir[0] / dirLen, s.peelDir[1] / dirLen);
      gl.uniform1f(uni.uPeel, s.peel);
      gl.uniform2f(uni.uPointer, s.pointer[0], s.pointer[1]);
      gl.uniform1f(uni.uPointerOn, s.pointerOn);
      gl.uniform1f(uni.uTime, time);
      gl.bindBuffer(gl.ARRAY_BUFFER, s.geo.vboPos);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, s.geo.vboUv);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.geo.ibo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      // 阴影 → 贴纸
      gl.uniform1f(uni.uShadow, 1.0);
      gl.drawElements(gl.TRIANGLES, s.geo.count, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(uni.uShadow, 0.0);
      gl.drawElements(gl.TRIANGLES, s.geo.count, gl.UNSIGNED_SHORT, 0);
    }
  }
  function frame(now) {
    renderAll(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 指针离开
  document.addEventListener("pointermove", function () {
    for (var i = 0; i < stickers.length; i++) stickers[i].pointerOn = 0;
  }, true);

  /* ---------- 初始化 ---------- */
  function spawnDefault() {
    var w = window.innerWidth;
    var size = w < 640 ? 104 : 158;
    createSticker({
      type: 0,
      x: w < 640 ? (w - size - 16) : Math.min(w - size - 40, w * 0.72),
      y: w < 640 ? 120 : 150,
      rot: 6
    });
  }

  var saved = load();
  if (saved && saved.length) {
    saved.forEach(function (d) { createSticker(d, true); });
  } else {
    spawnDefault();
  }

  var addBtn = document.getElementById("bearAdd");
  var resetBtn = document.getElementById("bearReset");
  if (addBtn) {
    addBtn.addEventListener("click", function () {
      if (stickers.length >= MAX_BEARS) {
        if (window.__unlockAchievement) window.__unlockAchievement("🐻 最多同时贴 5 只小熊哦");
        return;
      }
      var size = window.innerWidth < 640 ? 104 : 158;
      var jitter = function (base, range) { return base + (Math.random() * 2 - 1) * range; };
      var pos = clampPos(jitter(window.innerWidth * 0.5, 120), jitter(240, 70), size, size);
      createSticker({
        type: (Math.random() * BEARS.length) | 0,
        x: pos.x,
        y: pos.y,
        rot: Math.round((Math.random() * 2 - 1) * 10)
      });
      save();
      if (window.__unlockAchievement) window.__unlockAchievement("🐻 又贴了一只小熊！");
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      stickers.slice().forEach(removeSticker);
      if (window.__unlockAchievement) window.__unlockAchievement("🧹 小熊们都回贴纸册了");
    });
  }

  window.addEventListener("resize", function () {
    stickers.forEach(function (s) {
      var pos = clampPos(s.data.x, s.data.y, s.w, s.h);
      if (pos.x !== s.data.x || pos.y !== s.data.y) {
        s.data.x = pos.x; s.data.y = pos.y;
        s.el.style.left = pos.x + "px";
        s.el.style.top = pos.y + "px";
      }
    });
    save();
  });

  // 调试接口：直接设置掀开程度（0~1）
  window.__holoPeel = function (v) {
    stickers.forEach(function (s) { s.peel = Math.max(0, Math.min(1, v)); s.peelTarget = s.peel; });
  };
  // 调试接口：立即同步渲染一帧
  window.__holoRenderOnce = function () { renderAll(performance.now()); };
  // 调试钩子
  window.__holoDebug = function () {
    return stickers.map(function (s) {
      return { ok: !!s.ok, x: Math.round(s.data.x), y: Math.round(s.data.y), peel: +s.peel.toFixed(2), target: +s.peelTarget.toFixed(2), type: s.data.type };
    });
  };
})();