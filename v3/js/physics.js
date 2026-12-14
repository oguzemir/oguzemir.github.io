/* ============================================================
   RIG SMASH - a knock-the-tower-down physics puzzle
   window.startSmash(canvas, ui) -> stop()
   ui: { t, levelEl, ballsEl, scoreEl, bestEl, overlay, newBtn, soundBtn }

   Bodies are Verlet quads (4 points + 6 sticks), so rotation and
   toppling fall out of the integrator instead of being faked.
   The world is a fixed 480x320 box scaled to whatever the canvas is,
   which keeps levels and physics identical at every window size.
   ============================================================ */
(function () {
  "use strict";

  var WORLD_W = 480, WORLD_H = 320;
  var GROUND_Y = 300;
  // a narrow pedestal, not a wide shelf: toppled blocks have to fall off it
  var PLAT_L = 292, PLAT_R = 428, PLAT_TOP = 230;
  var TARGET_LINE = 252;   // a block resting on the pedestal sits at ~217

  var DT = 1 / 120;
  var GRAVITY = 1500;
  var AIR = 0.999;
  var STICK_ITER = 8;
  var COLLIDE_ITER = 5;
  var GROUND_FRICTION = 0.42;
  var CONTACT_FRICTION = 0.38;
  var SLEEP_SPEED = 4;   // world units/s under which a body is parked
  // range at 45 deg is v*v/g, so this has to clear the far tower (~380 units)
  var MAX_LAUNCH = 900;

  var BEST_KEY = "oe-smash-best";
  var SOUND_KEY = "oe-gemrig-sound";   // shares the Gem Rig mute switch

  var MAT = {
    wood:   { fill: "#c98a4b", edge: "#7d4f22", density: 1.0 },
    stone:  { fill: "#8d93a5", edge: "#4c5162", density: 2.2 },
    glass:  { fill: "#7fd8ff", edge: "#3a90b8", density: 0.55 },
    target: { fill: "#5ce68a", edge: "#1e8f4d", density: 0.9 },
    plat:   { fill: "#3b4256", edge: "#222736", density: 1 },
    ball:   { fill: "#ff6a2b", edge: "#a03b10", density: 5.5 }
  };

  /* ---------- levels: boxes sitting on the platform ---------- */
  function LEVELS() {
    // Rule for every stack: a beam must fully cover the columns it rests on,
    // otherwise the tower tips itself over before the player touches it.
    return [
      {
        balls: 3,
        boxes: [
          { x: 318, y: 200, w: 16, h: 60, m: "wood" },
          { x: 402, y: 200, w: 16, h: 60, m: "wood" },
          { x: 360, y: 163, w: 104, h: 14, m: "wood" },
          { x: 360, y: 143, w: 26, h: 26, m: "target" }
        ]
      },
      {
        balls: 4,
        boxes: [
          { x: 310, y: 202, w: 18, h: 56, m: "wood" },
          { x: 410, y: 202, w: 18, h: 56, m: "wood" },
          { x: 360, y: 167, w: 124, h: 14, m: "stone" },
          { x: 330, y: 145, w: 16, h: 30, m: "wood" },
          { x: 390, y: 145, w: 16, h: 30, m: "wood" },
          { x: 360, y: 124, w: 92, h: 12, m: "glass" },
          { x: 336, y: 106, w: 24, h: 24, m: "target" },
          { x: 384, y: 106, w: 24, h: 24, m: "target" }
        ]
      },
      {
        balls: 4,
        boxes: [
          { x: 306, y: 205, w: 18, h: 50, m: "stone" },
          { x: 360, y: 205, w: 18, h: 50, m: "stone" },
          { x: 414, y: 205, w: 18, h: 50, m: "stone" },
          { x: 360, y: 173, w: 132, h: 14, m: "stone" },
          { x: 324, y: 149, w: 18, h: 34, m: "wood" },
          { x: 396, y: 149, w: 18, h: 34, m: "wood" },
          { x: 360, y: 125, w: 104, h: 14, m: "wood" },
          { x: 330, y: 107, w: 22, h: 22, m: "target" },
          { x: 360, y: 107, w: 22, h: 22, m: "target" },
          { x: 390, y: 107, w: 22, h: 22, m: "target" }
        ]
      }
    ];
  }

  /* ---------- sound ---------- */
  function Synth() {
    var ac = null, on = localStorage.getItem(SOUND_KEY) !== "0";
    function ctx() {
      if (!ac) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
      }
      if (ac.state === "suspended") ac.resume();
      return ac;
    }
    return {
      get on() { return on; },
      toggle: function () {
        on = !on;
        localStorage.setItem(SOUND_KEY, on ? "1" : "0");
        return on;
      },
      hit: function (power) {
        if (!on) return;
        var a = ctx();
        if (!a) return;
        var o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
        o.type = "square";
        f.type = "lowpass";
        f.frequency.value = 400 + power * 900;
        o.frequency.setValueAtTime(90 + power * 130, a.currentTime);
        o.frequency.exponentialRampToValueAtTime(45, a.currentTime + 0.12);
        g.gain.setValueAtTime(Math.min(0.12, 0.03 + power * 0.1), a.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.16);
        o.connect(f); f.connect(g); g.connect(a.destination);
        o.start(); o.stop(a.currentTime + 0.18);
      },
      ding: function (freq, dur) {
        if (!on) return;
        var a = ctx();
        if (!a) return;
        var o = a.createOscillator(), g = a.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(freq, a.currentTime);
        g.gain.setValueAtTime(0.0001, a.currentTime);
        g.gain.exponentialRampToValueAtTime(0.09, a.currentTime + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + (dur || 0.2));
        o.connect(g); g.connect(a.destination);
        o.start(); o.stop(a.currentTime + (dur || 0.2) + 0.02);
      }
    };
  }

  window.startSmash = function (canvas, ui) {
    var ctx2 = canvas.getContext("2d");
    var snd = Synth();
    var t = ui.t || function (k) { return k; };

    var bodies = [];
    var ball = null;
    var particles = [];
    var floaters = [];
    var shake = 0;
    var level = 0;
    var balls = 0;
    var score = 0;
    var best = parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0;
    var phase = "aim";          // aim | drag | fly | settling | clear | fail
    var settleT = 0;
    var aim = null;
    var acc = 0, lastT = 0;
    var running = true;
    var W = 0, H = 0, scale = 1, offX = 0, offY = 0, dpr = 1;

    var SLING = { x: 62, y: GROUND_Y - 52 };

    /* ============================================================
       BODIES
       ============================================================ */
    function makeBox(cx, cy, w, h, mat, isStatic) {
      var hw = w / 2, hh = h / 2;
      var pts = [
        { x: cx - hw, y: cy - hh }, { x: cx + hw, y: cy - hh },
        { x: cx + hw, y: cy + hh }, { x: cx - hw, y: cy + hh }
      ];
      pts.forEach(function (p) { p.px = p.x; p.py = p.y; });
      var m = MAT[mat];
      return {
        pts: pts,
        edges: [[0, 1], [1, 2], [2, 3], [3, 0]],
        sticks: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]].map(function (e) {
          var a = pts[e[0]], b = pts[e[1]];
          return { a: e[0], b: e[1], len: Math.hypot(a.x - b.x, a.y - b.y) };
        }),
        mat: mat,
        w: w, h: h,
        st: !!isStatic,
        invM: isStatic ? 0 : 1 / Math.max(0.35, (w * h) / 900 * m.density),
        down: false,
        hitT: 0
      };
    }

    function center(b) {
      var x = 0, y = 0;
      for (var i = 0; i < 4; i++) { x += b.pts[i].x; y += b.pts[i].y; }
      return { x: x / 4, y: y / 4 };
    }

    function speed(b) {
      var s = 0;
      for (var i = 0; i < 4; i++) {
        s += Math.hypot(b.pts[i].x - b.pts[i].px, b.pts[i].y - b.pts[i].py);
      }
      return s / 4 / DT;
    }

    function buildLevel(i) {
      var defs = LEVELS();
      level = Math.min(i, defs.length - 1);
      var def = defs[level];
      bodies = [];
      // ground + platform are static bodies so blocks can rest on them
      bodies.push(makeBox(WORLD_W / 2, GROUND_Y + 40, WORLD_W * 2, 80, "plat", true));
      bodies.push(makeBox((PLAT_L + PLAT_R) / 2, (PLAT_TOP + GROUND_Y) / 2,
        PLAT_R - PLAT_L, GROUND_Y - PLAT_TOP, "plat", true));
      def.boxes.forEach(function (b) {
        bodies.push(makeBox(b.x, b.y, b.w, b.h, b.m, false));
      });
      balls = def.balls;
      ball = null;
      particles.length = 0;
      floaters.length = 0;
      phase = "aim";
      settleT = 0;
      syncUI();
    }

    function targets() {
      return bodies.filter(function (b) { return b.mat === "target"; });
    }

    /* ============================================================
       SIMULATION
       ============================================================ */
    function integrate() {
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (b.st) continue;
        for (var j = 0; j < 4; j++) {
          var p = b.pts[j];
          var vx = (p.x - p.px) * AIR;
          var vy = (p.y - p.py) * AIR;
          p.px = p.x; p.py = p.y;
          p.x += vx;
          p.y += vy + GRAVITY * DT * DT;
        }
        b.hitT = Math.max(0, b.hitT - DT * 2.5);
      }
    }

    // park bodies that are only jittering, so towers stay put while you aim
    function sleepSlow() {
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (b.st) continue;
        if (speed(b) > SLEEP_SPEED) continue;
        for (var j = 0; j < 4; j++) {
          b.pts[j].px = b.pts[j].x;
          b.pts[j].py = b.pts[j].y;
        }
      }
    }

    function solveSticks() {
      for (var it = 0; it < STICK_ITER; it++) {
        for (var i = 0; i < bodies.length; i++) {
          var b = bodies[i];
          if (b.st) continue;
          for (var s = 0; s < b.sticks.length; s++) {
            var st = b.sticks[s];
            var p1 = b.pts[st.a], p2 = b.pts[st.b];
            var dx = p2.x - p1.x, dy = p2.y - p1.y;
            var d = Math.hypot(dx, dy) || 0.0001;
            var diff = (d - st.len) / d * 0.5;
            dx *= diff; dy *= diff;
            p1.x += dx; p1.y += dy;
            p2.x -= dx; p2.y -= dy;
          }
        }
      }
    }

    function bounds(b) {
      var minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      for (var i = 0; i < 4; i++) {
        var p = b.pts[i];
        if (p.x < minx) minx = p.x;
        if (p.x > maxx) maxx = p.x;
        if (p.y < miny) miny = p.y;
        if (p.y > maxy) maxy = p.y;
      }
      return { minx: minx, miny: miny, maxx: maxx, maxy: maxy };
    }

    function project(b, ax, ay) {
      var min = Infinity, max = -Infinity;
      for (var i = 0; i < 4; i++) {
        var d = b.pts[i].x * ax + b.pts[i].y * ay;
        if (d < min) min = d;
        if (d > max) max = d;
      }
      return [min, max];
    }

    function collidePair(A, B) {
      if (A.st && B.st) return;
      var ba = bounds(A), bb = bounds(B);
      if (ba.maxx < bb.minx || bb.maxx < ba.minx || ba.maxy < bb.miny || bb.maxy < ba.miny) return;

      var minDepth = Infinity, nx = 0, ny = 0, eb = null, ei = -1;
      var pair = [[A, B], [B, A]];
      for (var k = 0; k < 2; k++) {
        var body = pair[k][0], other = pair[k][1];
        for (var i = 0; i < 4; i++) {
          var p1 = body.pts[body.edges[i][0]], p2 = body.pts[body.edges[i][1]];
          var ax = -(p2.y - p1.y), ay = p2.x - p1.x;
          var len = Math.hypot(ax, ay) || 0.0001;
          ax /= len; ay /= len;
          var a = project(body, ax, ay), b2 = project(other, ax, ay);
          var d = Math.min(a[1] - b2[0], b2[1] - a[0]);
          if (d <= 0) return;                   // separating axis found
          if (d < minDepth) { minDepth = d; nx = ax; ny = ay; eb = body; ei = i; }
        }
      }

      var vb = eb === A ? B : A;
      var ce = center(eb), cv = center(vb);
      if ((cv.x - ce.x) * nx + (cv.y - ce.y) * ny < 0) { nx = -nx; ny = -ny; }

      // deepest vertex of the other body along the normal
      var vert = null, bestD = Infinity;
      for (var v = 0; v < 4; v++) {
        var p = vb.pts[v];
        var dd = (p.x - ce.x) * nx + (p.y - ce.y) * ny;
        if (dd < bestD) { bestD = dd; vert = p; }
      }

      var e1 = eb.pts[eb.edges[ei][0]], e2 = eb.pts[eb.edges[ei][1]];
      var tt;
      if (Math.abs(e1.x - e2.x) > Math.abs(e1.y - e2.y)) {
        tt = (vert.x - nx * minDepth - e1.x) / (e2.x - e1.x);
      } else {
        tt = (vert.y - ny * minDepth - e1.y) / (e2.y - e1.y);
      }
      if (!isFinite(tt)) tt = 0.5;
      tt = Math.max(0, Math.min(1, tt));
      var lambda = 1 / (tt * tt + (1 - tt) * (1 - tt));

      var total = eb.invM + vb.invM;
      if (total <= 0) return;
      var rE = eb.invM / total, rV = vb.invM / total;

      // how hard the contact vertex was moving before we correct anything
      var vx = vert.x - vert.px, vy = vert.y - vert.py;
      var impact = Math.hypot(vx, vy) / DT;

      var d1x = -nx * minDepth * (1 - tt) * rE * lambda;
      var d1y = -ny * minDepth * (1 - tt) * rE * lambda;
      var d2x = -nx * minDepth * tt * rE * lambda;
      var d2y = -ny * minDepth * tt * rE * lambda;
      var dvx = nx * minDepth * rV;
      var dvy = ny * minDepth * rV;

      e1.x += d1x; e1.y += d1y;
      e2.x += d2x; e2.y += d2y;
      vert.x += dvx; vert.y += dvy;

      // tangential friction on the contact vertex
      var tx = -ny, ty = nx;
      var vt = (vert.x - vert.px) * tx + (vert.y - vert.py) * ty;
      vert.px += tx * vt * CONTACT_FRICTION;
      vert.py += ty * vt * CONTACT_FRICTION;
      if (impact > 260 && minDepth > 0.4) {
        if (!eb.st) eb.hitT = 1;
        if (!vb.st) vb.hitT = 1;
        if (particles.length < 260) {
          dust(vert.x, vert.y, MAT[(vb.st ? eb : vb).mat].fill, Math.min(8, 2 + impact / 220));
        }
      }
    }

    function collideAll() {
      for (var it = 0; it < COLLIDE_ITER; it++) {
        for (var i = 0; i < bodies.length; i++) {
          for (var j = i + 1; j < bodies.length; j++) {
            collidePair(bodies[i], bodies[j]);
          }
        }
        edgesAndFloor();
      }
    }

    function edgesAndFloor() {
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (b.st) continue;
        for (var j = 0; j < 4; j++) {
          var p = b.pts[j];
          if (p.y > GROUND_Y) {
            var vx = p.x - p.px;
            p.y = GROUND_Y;
            p.py = p.y;
            p.px = p.x - vx * (1 - GROUND_FRICTION);
          }
          if (p.x < -60) { p.x = -60; p.px = p.x; }
          if (p.x > WORLD_W + 60) { p.x = WORLD_W + 60; p.px = p.x; }
        }
      }
    }

    function stepPhysics() {
      integrate();
      solveSticks();
      collideAll();
      solveSticks();
      sleepSlow();
      checkTargets();
    }

    function checkTargets() {
      var list = targets();
      var justDown = 0;
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (b.down) continue;
        if (center(b).y > TARGET_LINE) {
          b.down = true;
          justDown++;
          score += 120;
          var c = center(b);
          floaters.push({ x: c.x, y: c.y, life: 1.1, text: "+120", color: "#5ce68a" });
          dust(c.x, c.y, "#5ce68a", 18);
          shake = Math.max(shake, 9);
          snd.ding(680 + i * 90, 0.22);
        }
      }
      if (justDown) syncUI();
    }

    function allDown() {
      var list = targets();
      for (var i = 0; i < list.length; i++) if (!list[i].down) return false;
      return list.length > 0;
    }

    function worldSettled() {
      for (var i = 0; i < bodies.length; i++) {
        if (bodies[i].st) continue;
        if (speed(bodies[i]) > 14) return false;
      }
      return true;
    }

    /* ============================================================
       EFFECTS
       ============================================================ */
    function dust(x, y, color, n) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2;
        var s = 18 + Math.random() * 70;
        particles.push({
          x: x, y: y,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s - 26,
          life: 0.4 + Math.random() * 0.5,
          size: 1 + Math.random() * 2.6,
          color: color
        });
      }
    }

    /* ============================================================
       GAME FLOW
       ============================================================ */
    function syncUI() {
      if (ui.levelEl) ui.levelEl.textContent = (level + 1) + "/" + LEVELS().length;
      if (ui.ballsEl) ui.ballsEl.textContent = balls;
      if (ui.scoreEl) ui.scoreEl.textContent = score;
      if (score > best) {
        best = score;
        localStorage.setItem(BEST_KEY, String(best));
      }
      if (ui.bestEl) ui.bestEl.textContent = best;
    }

    function launch(vx, vy) {
      ball = makeBox(SLING.x, SLING.y, 17, 17, "ball", false);
      for (var i = 0; i < 4; i++) {
        ball.pts[i].px = ball.pts[i].x - vx * DT;
        ball.pts[i].py = ball.pts[i].y - vy * DT;
      }
      bodies.push(ball);
      balls--;
      phase = "fly";
      settleT = 0;
      syncUI();
      snd.hit(0.5);
    }

    function showOverlay(kind) {
      phase = kind;
      if (!ui.overlay) return;
      var isClear = kind === "clear";
      if (isClear) {
        score += balls * 150;
        syncUI();
      }
      var last = level >= LEVELS().length - 1;
      ui.overlay.innerHTML =
        '<div class="go-card">' +
          "<h3>" + t(isClear ? (last ? "smash.allclear" : "smash.clear") : "smash.fail") + "</h3>" +
          '<p class="go-score">' + t("game.score") + " <b>" + score + "</b></p>" +
          '<p class="go-best">' + t("game.best") + ": " + best + "</p>" +
          '<button class="btn" type="button" data-next>' +
            t(isClear ? (last ? "smash.restart" : "smash.next") : "smash.retry") +
          "</button></div>";
      ui.overlay.hidden = false;
      var btn = ui.overlay.querySelector("[data-next]");
      btn.addEventListener("click", function () {
        ui.overlay.hidden = true;
        if (!isClear) { buildLevel(level); return; }
        if (last) { score = 0; buildLevel(0); return; }
        buildLevel(level + 1);
      });
      snd.ding(isClear ? 880 : 200, 0.35);
    }

    function newGame() {
      score = 0;
      if (ui.overlay) ui.overlay.hidden = true;
      buildLevel(0);
    }

    /* ============================================================
       VIEW
       ============================================================ */
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      if (!W || !H) return;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = Math.min(W / WORLD_W, H / WORLD_H);
      offX = (W - WORLD_W * scale) / 2;
      offY = (H - WORLD_H * scale) / 2;
    }

    function toWorld(e) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left - offX) / scale,
        y: (e.clientY - r.top - offY) / scale
      };
    }

    /* ---------------- input ---------------- */
    function onDown(e) {
      if (phase !== "aim" || balls <= 0) return;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      aim = toWorld(e);
      phase = "drag";
    }

    function onMove(e) {
      if (phase !== "drag") return;
      aim = toWorld(e);
    }

    function onUp() {
      if (phase !== "drag" || !aim) return;
      var dx = SLING.x - aim.x, dy = SLING.y - aim.y;
      var d = Math.hypot(dx, dy);
      aim = null;
      if (d < 8) { phase = "aim"; return; }
      var power = Math.min(d, 90) / 90;
      var k = MAX_LAUNCH * power / d;
      launch(dx * k, dy * k);
    }

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    if (ui.newBtn) ui.newBtn.addEventListener("click", newGame);
    if (ui.soundBtn) {
      ui.soundBtn.textContent = snd.on ? "🔊" : "🔇";
      ui.soundBtn.addEventListener("click", function () {
        ui.soundBtn.textContent = snd.toggle() ? "🔊" : "🔇";
      });
    }

    /* ============================================================
       DRAW
       ============================================================ */
    function wx(x) { return offX + x * scale; }
    function wy(y) { return offY + y * scale; }

    function polyPath(b) {
      ctx2.beginPath();
      ctx2.moveTo(wx(b.pts[0].x), wy(b.pts[0].y));
      for (var i = 1; i < 4; i++) ctx2.lineTo(wx(b.pts[i].x), wy(b.pts[i].y));
      ctx2.closePath();
    }

    function drawBody(b, now) {
      var m = MAT[b.mat];
      polyPath(b);
      if (b.mat === "glass") ctx2.globalAlpha = 0.72;
      ctx2.fillStyle = m.fill;
      ctx2.fill();
      ctx2.globalAlpha = 1;
      ctx2.lineWidth = Math.max(1, 1.4 * scale);
      ctx2.strokeStyle = m.edge;
      ctx2.stroke();

      if (b.mat === "target") {
        var c = center(b);
        var pulse = b.down ? 0 : 0.5 + Math.sin(now / 260) * 0.5;
        ctx2.save();
        ctx2.globalAlpha = 0.35 + pulse * 0.4;
        ctx2.strokeStyle = "#eafff1";
        ctx2.lineWidth = Math.max(1, 1.6 * scale);
        ctx2.beginPath();
        ctx2.arc(wx(c.x), wy(c.y), Math.min(b.w, b.h) * 0.28 * scale, 0, Math.PI * 2);
        ctx2.stroke();
        ctx2.restore();
      }
      if (b.hitT > 0.01) {
        polyPath(b);
        ctx2.fillStyle = "rgba(255,255,255," + (b.hitT * 0.45) + ")";
        ctx2.fill();
      }
    }

    function draw(now) {
      if (!W || !H) { resize(); if (!W || !H) return; }
      ctx2.clearRect(0, 0, W, H);

      var sx = 0, sy = 0;
      if (shake > 0.2) {
        sx = (Math.random() - 0.5) * shake;
        sy = (Math.random() - 0.5) * shake;
        shake *= 0.9;
      } else shake = 0;
      ctx2.save();
      ctx2.translate(sx, sy);

      // sky + ground band
      var sky = ctx2.createLinearGradient(0, offY, 0, offY + WORLD_H * scale);
      sky.addColorStop(0, "rgba(90,130,255,.16)");
      sky.addColorStop(1, "rgba(255,150,80,.10)");
      ctx2.fillStyle = sky;
      ctx2.fillRect(offX, offY, WORLD_W * scale, WORLD_H * scale);

      // drop line
      ctx2.save();
      ctx2.setLineDash([6 * scale, 5 * scale]);
      ctx2.strokeStyle = "rgba(92,230,138,.55)";
      ctx2.lineWidth = Math.max(1, 1.2 * scale);
      ctx2.beginPath();
      ctx2.moveTo(wx(0), wy(TARGET_LINE));
      ctx2.lineTo(wx(PLAT_L - 6), wy(TARGET_LINE));
      ctx2.moveTo(wx(PLAT_R + 6), wy(TARGET_LINE));
      ctx2.lineTo(wx(WORLD_W), wy(TARGET_LINE));
      ctx2.stroke();
      ctx2.restore();

      for (var i = 0; i < bodies.length; i++) drawBody(bodies[i], now);

      // slingshot
      ctx2.strokeStyle = "#7d4f22";
      ctx2.lineWidth = Math.max(2, 3 * scale);
      ctx2.beginPath();
      ctx2.moveTo(wx(SLING.x), wy(GROUND_Y));
      ctx2.lineTo(wx(SLING.x), wy(SLING.y + 6));
      ctx2.stroke();
      ctx2.beginPath();
      ctx2.moveTo(wx(SLING.x - 9), wy(SLING.y - 10));
      ctx2.lineTo(wx(SLING.x), wy(SLING.y + 6));
      ctx2.lineTo(wx(SLING.x + 9), wy(SLING.y - 10));
      ctx2.stroke();

      // waiting ball + aim guide
      if (phase === "aim" || phase === "drag") {
        if (balls > 0) {
          ctx2.fillStyle = MAT.ball.fill;
          ctx2.strokeStyle = MAT.ball.edge;
          ctx2.lineWidth = Math.max(1, 1.4 * scale);
          ctx2.beginPath();
          ctx2.arc(wx(SLING.x), wy(SLING.y), 9 * scale, 0, Math.PI * 2);
          ctx2.fill();
          ctx2.stroke();
        }
        if (phase === "drag" && aim) {
          var dx = SLING.x - aim.x, dy = SLING.y - aim.y;
          var d = Math.hypot(dx, dy) || 1;
          var power = Math.min(d, 90) / 90;
          var k = MAX_LAUNCH * power / d;
          var vx0 = dx * k, vy0 = dy * k;

          ctx2.strokeStyle = "rgba(255,255,255,.35)";
          ctx2.lineWidth = Math.max(1, 1.4 * scale);
          ctx2.beginPath();
          ctx2.moveTo(wx(SLING.x), wy(SLING.y));
          ctx2.lineTo(wx(aim.x), wy(aim.y));
          ctx2.stroke();

          ctx2.fillStyle = "rgba(255,255,255,.75)";
          for (var s = 1; s <= 26; s++) {
            var tt = s * 0.055;
            var px = SLING.x + vx0 * tt;
            var py = SLING.y + vy0 * tt + 0.5 * GRAVITY * tt * tt;
            if (py > GROUND_Y || px > WORLD_W) break;
            ctx2.globalAlpha = 0.8 - s * 0.026;
            ctx2.beginPath();
            ctx2.arc(wx(px), wy(py), Math.max(1, 1.9 * scale), 0, Math.PI * 2);
            ctx2.fill();
          }
          ctx2.globalAlpha = 1;

          // power bar
          ctx2.fillStyle = "rgba(0,0,0,.35)";
          ctx2.fillRect(wx(14), wy(28), 64 * scale, 7 * scale);
          ctx2.fillStyle = power > 0.85 ? "#ff5d5d" : "#ffd23f";
          ctx2.fillRect(wx(14), wy(28), 64 * scale * power, 7 * scale);
        }
      }

      // ball drawn as a circle over its quad
      if (ball) {
        var c = center(ball);
        ctx2.fillStyle = MAT.ball.fill;
        ctx2.strokeStyle = MAT.ball.edge;
        ctx2.lineWidth = Math.max(1, 1.4 * scale);
        ctx2.beginPath();
        ctx2.arc(wx(c.x), wy(c.y), 9.5 * scale, 0, Math.PI * 2);
        ctx2.fill();
        ctx2.stroke();
        var ang = Math.atan2(ball.pts[1].y - ball.pts[0].y, ball.pts[1].x - ball.pts[0].x);
        ctx2.beginPath();
        ctx2.moveTo(wx(c.x), wy(c.y));
        ctx2.lineTo(wx(c.x) + Math.cos(ang) * 6 * scale, wy(c.y) + Math.sin(ang) * 6 * scale);
        ctx2.stroke();
      }

      // particles
      for (var pi = particles.length - 1; pi >= 0; pi--) {
        var p = particles[pi];
        ctx2.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx2.fillStyle = p.color;
        ctx2.beginPath();
        ctx2.arc(wx(p.x), wy(p.y), p.size * scale, 0, Math.PI * 2);
        ctx2.fill();
      }
      ctx2.globalAlpha = 1;

      // floating text
      for (var fi = floaters.length - 1; fi >= 0; fi--) {
        var f = floaters[fi];
        ctx2.globalAlpha = Math.min(1, f.life);
        ctx2.font = "800 " + Math.round(15 * scale) + 'px "Inter", system-ui, sans-serif';
        ctx2.textAlign = "center";
        ctx2.lineWidth = 3 * scale;
        ctx2.strokeStyle = "rgba(0,0,0,.6)";
        ctx2.strokeText(f.text, wx(f.x), wy(f.y));
        ctx2.fillStyle = f.color;
        ctx2.fillText(f.text, wx(f.x), wy(f.y));
      }
      ctx2.globalAlpha = 1;
      ctx2.restore();
    }

    function stepEffects(dt) {
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.life -= dt * 1.5;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.vy += 220 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > GROUND_Y) { p.y = GROUND_Y; p.vy *= -0.3; p.vx *= 0.7; }
      }
      for (var j = floaters.length - 1; j >= 0; j--) {
        var f = floaters[j];
        f.life -= dt * 0.9;
        f.y -= dt * 16;
        if (f.life <= 0) floaters.splice(j, 1);
      }
    }

    function update(dt) {
      acc += dt;
      var guard = 0;
      while (acc >= DT && guard++ < 8) {
        stepPhysics();
        acc -= DT;
      }
      stepEffects(dt);

      if (phase === "fly") {
        settleT += dt;
        if (allDown()) { showOverlay("clear"); return; }
        if (settleT > 1.1 && worldSettled()) {
          if (allDown()) showOverlay("clear");
          else if (balls <= 0) showOverlay("fail");
          else { phase = "aim"; ball = null; }
        }
      }
    }

    /* ============================================================
       LOOP
       ============================================================ */
    function loop(now) {
      if (!running) return;
      var dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0.016;
      lastT = now;
      update(dt);
      draw(now);
      requestAnimationFrame(loop);
    }

    resize();
    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () { resize(); });
      ro.observe(canvas);
    } else {
      window.addEventListener("resize", resize);
    }

    newGame();
    draw(performance.now());
    requestAnimationFrame(loop);

    if (window.__SMASH_DEBUG) {
      window.__smash = {
        update: update,
        draw: draw,
        bodies: function () { return bodies; },
        center: center,
        speed: speed,
        launch: launch,
        level: function (i) { buildLevel(i); },
        state: function () {
          return {
            phase: phase, balls: balls, score: score, level: level,
            targets: targets().length,
            down: targets().filter(function (b) { return b.down; }).length
          };
        }
      };
    }

    return function stop() {
      running = false;
      if (ro) ro.disconnect(); else window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  };
})();
