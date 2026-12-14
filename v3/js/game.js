/* ============================================================
   GEM RIG - a match-3 that actually plays
   window.startMatch3(canvas, ui) -> stop()
   ui: { t, scoreEl, bestEl, movesEl, comboEl, overlay, newBtn, soundBtn }
   ============================================================ */
(function () {
  "use strict";

  var COLS = 8, ROWS = 8, TYPES = 6;
  var START_MOVES = 25;
  var BEST_KEY = "oe-gemrig-best";
  var SOUND_KEY = "oe-gemrig-sound";

  var GEMS = [
    { fill: "#ff6a2b", glow: "#ffb08a", shape: "square" },
    { fill: "#35e0d0", glow: "#a6fff5", shape: "circle" },
    { fill: "#9aa6ff", glow: "#d6dbff", shape: "diamond" },
    { fill: "#ffd23f", glow: "#fff0ad", shape: "triangle" },
    { fill: "#ff5d8f", glow: "#ffc0d4", shape: "hex" },
    { fill: "#5ce68a", glow: "#c2ffd7", shape: "star" }
  ];

  /* ---------- tiny WebAudio blip synth (no assets) ---------- */
  function Audio2() {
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
        if (on) this.blip(660, 0.06, "sine");
        return on;
      },
      blip: function (freq, dur, type, vol) {
        if (!on) return;
        var a = ctx();
        if (!a) return;
        var o = a.createOscillator(), g = a.createGain();
        o.type = type || "triangle";
        o.frequency.setValueAtTime(freq, a.currentTime);
        g.gain.setValueAtTime(0.0001, a.currentTime);
        g.gain.exponentialRampToValueAtTime(vol || 0.08, a.currentTime + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + (dur || 0.14));
        o.connect(g); g.connect(a.destination);
        o.start();
        o.stop(a.currentTime + (dur || 0.14) + 0.02);
      },
      thud: function () {
        if (!on) return;
        var a = ctx();
        if (!a) return;
        var o = a.createOscillator(), g = a.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(180, a.currentTime);
        o.frequency.exponentialRampToValueAtTime(60, a.currentTime + 0.16);
        g.gain.setValueAtTime(0.09, a.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.18);
        o.connect(g); g.connect(a.destination);
        o.start(); o.stop(a.currentTime + 0.2);
      }
    };
  }

  window.startMatch3 = function (canvas, ui) {
    var ctx = canvas.getContext("2d");
    var snd = Audio2();
    var t = ui.t || function (k) { return k; };

    var board = [];          // board[r][c] = cell | null
    var particles = [];
    var floaters = [];
    var shake = 0;
    var phase = "idle";      // idle | swap | back | clear | fall | over
    var phaseT = 0;
    var swapA = null, swapB = null;
    var sel = null;
    var score = 0, moves = START_MOVES, cascade = 0;
    var best = parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0;
    var idleT = 0, hint = null;
    var W = 0, H = 0, cell = 0, ox = 0, oy = 0, dpr = 1;
    var running = true;
    var last = 0;

    /* ---------------- board helpers ---------------- */
    function mk(type, r, c) {
      return { type: type, sp: 0, r: r, c: c, dx: 0, dy: 0, scale: 1, pop: 0 };
    }

    function newBoard() {
      board = [];
      for (var r = 0; r < ROWS; r++) {
        board[r] = [];
        for (var c = 0; c < COLS; c++) {
          var bad = true, ty = 0, guard = 0;
          while (bad && guard++ < 40) {
            ty = (Math.random() * TYPES) | 0;
            bad =
              (c >= 2 && board[r][c - 1] && board[r][c - 2] &&
                board[r][c - 1].type === ty && board[r][c - 2].type === ty) ||
              (r >= 2 && board[r - 1][c] && board[r - 2][c] &&
                board[r - 1][c].type === ty && board[r - 2][c].type === ty);
          }
          board[r][c] = mk(ty, r, c);
        }
      }
      if (!hasMoves()) newBoard();
    }

    function at(r, c) {
      return (r >= 0 && r < ROWS && c >= 0 && c < COLS) ? board[r][c] : null;
    }

    /* ---------------- matching ---------------- */
    function findRuns() {
      var runs = [];
      var r, c, i;
      for (r = 0; r < ROWS; r++) {
        c = 0;
        while (c < COLS) {
          var a = at(r, c);
          if (!a) { c++; continue; }
          var n = 1;
          while (c + n < COLS && at(r, c + n) && at(r, c + n).type === a.type) n++;
          if (n >= 3) {
            var cellsH = [];
            for (i = 0; i < n; i++) cellsH.push({ r: r, c: c + i });
            runs.push({ cells: cellsH, len: n, dir: "h", type: a.type });
          }
          c += n;
        }
      }
      for (c = 0; c < COLS; c++) {
        r = 0;
        while (r < ROWS) {
          var b = at(r, c);
          if (!b) { r++; continue; }
          var m = 1;
          while (r + m < ROWS && at(r + m, c) && at(r + m, c).type === b.type) m++;
          if (m >= 3) {
            var cellsV = [];
            for (i = 0; i < m; i++) cellsV.push({ r: r + i, c: c });
            runs.push({ cells: cellsV, len: m, dir: "v", type: b.type });
          }
          r += m;
        }
      }
      return runs;
    }

    function wouldMatch(r1, c1, r2, c2) {
      var a = at(r1, c1), b = at(r2, c2);
      if (!a || !b) return false;
      board[r1][c1] = b; board[r2][c2] = a;
      var ok = findRuns().length > 0;
      board[r1][c1] = a; board[r2][c2] = b;
      return ok;
    }

    function hasMoves() {
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          if (c + 1 < COLS && wouldMatch(r, c, r, c + 1)) return { r: r, c: c, r2: r, c2: c + 1 };
          if (r + 1 < ROWS && wouldMatch(r, c, r + 1, c)) return { r: r, c: c, r2: r + 1, c2: c };
        }
      }
      return null;
    }

    function shuffleBoard() {
      var flat = [];
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (board[r][c]) flat.push(board[r][c].type);
      var guard = 0;
      do {
        for (var i = flat.length - 1; i > 0; i--) {
          var j = (Math.random() * (i + 1)) | 0;
          var tmp = flat[i]; flat[i] = flat[j]; flat[j] = tmp;
        }
        var k = 0;
        for (var rr = 0; rr < ROWS; rr++) for (var cc = 0; cc < COLS; cc++) {
          board[rr][cc] = mk(flat[k++], rr, cc);
          board[rr][cc].pop = 1;
        }
      } while ((findRuns().length || !hasMoves()) && guard++ < 30);
    }

    /* ---------------- clearing ---------------- */
    function key(r, c) { return r + "," + c; }

    function resolveClear(runs, originR, originC) {
      var set = {};
      var makeSpecial = null;

      runs.forEach(function (run) {
        run.cells.forEach(function (p) { set[key(p.r, p.c)] = true; });
        if (run.len >= 5) makeSpecial = { sp: 2, type: run.type, run: run };
        else if (run.len === 4 && (!makeSpecial || makeSpecial.sp < 2)) makeSpecial = { sp: 1, type: run.type, run: run };
      });

      // propagate specials that are being cleared
      var seen = {}, changed = true, guard = 0;
      while (changed && guard++ < 12) {
        changed = false;
        Object.keys(set).forEach(function (k) {
          if (seen[k]) return;
          seen[k] = true;
          var p = k.split(","), r = +p[0], c = +p[1];
          var cl = at(r, c);
          if (!cl || !cl.sp) return;
          changed = true;
          if (cl.sp === 1) {
            for (var i = 0; i < COLS; i++) if (at(r, i)) set[key(r, i)] = true;
            for (var j = 0; j < ROWS; j++) if (at(j, c)) set[key(j, c)] = true;
            shake = Math.max(shake, 11);
            snd.blip(220, 0.25, "sawtooth", 0.07);
          } else if (cl.sp === 2) {
            for (var rr = 0; rr < ROWS; rr++) for (var cc = 0; cc < COLS; cc++) {
              if (at(rr, cc) && at(rr, cc).type === cl.type) set[key(rr, cc)] = true;
            }
            shake = Math.max(shake, 16);
            snd.blip(140, 0.4, "sawtooth", 0.08);
          }
        });
      }

      var keys = Object.keys(set);
      if (!keys.length) return 0;

      // where the special gem should survive
      var keepR = -1, keepC = -1;
      if (makeSpecial) {
        var inRun = makeSpecial.run.cells.some(function (p) { return p.r === originR && p.c === originC; });
        if (inRun && originR >= 0) { keepR = originR; keepC = originC; }
        else {
          var mid = makeSpecial.run.cells[(makeSpecial.run.cells.length / 2) | 0];
          keepR = mid.r; keepC = mid.c;
        }
      }

      cascade++;
      var mult = Math.min(cascade, 8);
      var gained = 0;
      var cx = 0, cy = 0, n = 0;

      keys.forEach(function (k) {
        var p = k.split(","), r = +p[0], c = +p[1];
        var cl = at(r, c);
        if (!cl) return;
        n++;
        cx += c; cy += r;
        gained += 10 * mult + (cl.sp ? 40 : 0);
        burst(r, c, GEMS[cl.type].fill, cl.sp ? 22 : 10);
        if (r === keepR && c === keepC) {
          cl.sp = makeSpecial.sp;
          cl.pop = 1;
        } else {
          board[r][c] = null;
        }
      });

      score += gained;
      if (score > best) { best = score; localStorage.setItem(BEST_KEY, String(best)); }
      shake = Math.max(shake, Math.min(4 + n * 0.7, 18));
      floaters.push({
        x: (cx / n + 0.5), y: (cy / n + 0.5), life: 1,
        text: "+" + gained, color: "#ffffff", size: 1 + Math.min(mult, 4) * 0.14
      });
      if (cascade >= 2) {
        floaters.push({
          x: COLS / 2, y: ROWS / 2 - 0.6, life: 1.25,
          text: t("game.combo") + " ×" + mult, color: "#ffd23f", size: 1.5
        });
      }
      snd.blip(380 + cascade * 90, 0.16, "triangle", 0.07);
      syncUI();
      return n;
    }

    /* ---------------- gravity ---------------- */
    function applyGravity() {
      var moved = false;
      for (var c = 0; c < COLS; c++) {
        var write = ROWS - 1;
        for (var r = ROWS - 1; r >= 0; r--) {
          if (board[r][c]) {
            if (write !== r) {
              var cl = board[r][c];
              board[write][c] = cl;
              board[r][c] = null;
              cl.dy = (r - write) * -1;   // visual offset in cells, eases to 0
              cl.r = write;
              moved = true;
            }
            write--;
          }
        }
        for (var k = write; k >= 0; k--) {
          var nc = mk((Math.random() * TYPES) | 0, k, c);
          nc.dy = -(write - k + 1.4);
          board[k][c] = nc;
          moved = true;
        }
      }
      for (var rr = 0; rr < ROWS; rr++) for (var cc = 0; cc < COLS; cc++) {
        if (board[rr][cc]) { board[rr][cc].r = rr; board[rr][cc].c = cc; }
      }
      return moved;
    }

    /* ---------------- effects ---------------- */
    function burst(r, c, color, count) {
      for (var i = 0; i < count; i++) {
        var a = Math.random() * Math.PI * 2;
        var sp = 0.6 + Math.random() * 2.6;
        particles.push({
          x: c + 0.5, y: r + 0.5,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8,
          life: 0.5 + Math.random() * 0.5,
          max: 1, color: color, size: 0.04 + Math.random() * 0.07
        });
      }
    }

    /* ---------------- UI ---------------- */
    function syncUI() {
      if (ui.scoreEl) ui.scoreEl.textContent = score;
      if (ui.bestEl) ui.bestEl.textContent = best;
      if (ui.movesEl) ui.movesEl.textContent = moves;
    }

    function gameOver() {
      phase = "over";
      if (ui.overlay) {
        ui.overlay.innerHTML =
          '<div class="go-card"><h3>' + t("game.over") + "</h3>" +
          '<p class="go-score">' + t("game.final") + ' <b>' + score + "</b></p>" +
          '<p class="go-best">' + t("game.best") + ": " + best + "</p>" +
          '<button class="btn" type="button" data-again>' + t("game.again") + "</button></div>";
        ui.overlay.hidden = false;
        var b = ui.overlay.querySelector("[data-again]");
        if (b) b.addEventListener("click", reset);
      }
      snd.thud();
    }

    function reset() {
      score = 0;
      moves = START_MOVES;
      cascade = 0;
      particles.length = 0;
      floaters.length = 0;
      sel = null;
      hint = null;
      if (ui.overlay) { ui.overlay.hidden = true; ui.overlay.innerHTML = ""; }
      newBoard();
      phase = "idle";
      syncUI();
    }

    /* ---------------- geometry ---------------- */
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      if (!W || !H) return;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var pad = 14;
      cell = Math.floor(Math.min((W - pad * 2) / COLS, (H - pad * 2) / ROWS));
      ox = Math.round((W - cell * COLS) / 2);
      oy = Math.round((H - cell * ROWS) / 2);
    }

    function hit(e) {
      var r = canvas.getBoundingClientRect();
      var x = e.clientX - r.left - ox;
      var y = e.clientY - r.top - oy;
      var c = Math.floor(x / cell), rr = Math.floor(y / cell);
      if (rr < 0 || rr >= ROWS || c < 0 || c >= COLS) return null;
      return { r: rr, c: c };
    }

    /* ---------------- input ---------------- */
    var down = null;

    function trySwap(a, b) {
      if (phase !== "idle" || moves <= 0) return;
      if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return;
      swapA = a; swapB = b;
      phase = "swap";
      phaseT = 0;
      sel = null;
      hint = null;
      snd.blip(520, 0.07, "sine", 0.05);
    }

    function onDown(e) {
      if (phase === "over") return;
      var p = hit(e);
      if (!p) return;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      down = { p: p, x: e.clientX, y: e.clientY, dragged: false };
      idleT = 0;
      if (sel && (Math.abs(sel.r - p.r) + Math.abs(sel.c - p.c) === 1)) trySwap(sel, p);
      else sel = p;
    }

    function onMove(e) {
      if (!down || down.dragged || phase !== "idle") return;
      var dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.abs(dx) < cell * 0.45 && Math.abs(dy) < cell * 0.45) return;
      down.dragged = true;
      var tgt = Math.abs(dx) > Math.abs(dy)
        ? { r: down.p.r, c: down.p.c + (dx > 0 ? 1 : -1) }
        : { r: down.p.r + (dy > 0 ? 1 : -1), c: down.p.c };
      if (at(tgt.r, tgt.c)) trySwap(down.p, tgt);
    }

    function onUp() { down = null; }

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    if (ui.newBtn) ui.newBtn.addEventListener("click", reset);
    if (ui.soundBtn) {
      ui.soundBtn.textContent = snd.on ? "🔊" : "🔇";
      ui.soundBtn.addEventListener("click", function () {
        ui.soundBtn.textContent = snd.toggle() ? "🔊" : "🔇";
      });
    }

    /* ---------------- drawing ---------------- */
    function gemPath(x, y, s, shape) {
      var h = s / 2;
      ctx.beginPath();
      if (shape === "circle") {
        ctx.arc(x, y, h, 0, Math.PI * 2);
      } else if (shape === "diamond") {
        ctx.moveTo(x, y - h); ctx.lineTo(x + h, y); ctx.lineTo(x, y + h); ctx.lineTo(x - h, y);
        ctx.closePath();
      } else if (shape === "triangle") {
        ctx.moveTo(x, y - h); ctx.lineTo(x + h * 0.92, y + h * 0.7); ctx.lineTo(x - h * 0.92, y + h * 0.7);
        ctx.closePath();
      } else if (shape === "hex") {
        for (var i = 0; i < 6; i++) {
          var a = Math.PI / 6 + i * Math.PI / 3;
          var px = x + Math.cos(a) * h, py = y + Math.sin(a) * h;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else if (shape === "star") {
        for (var j = 0; j < 10; j++) {
          var rad = j % 2 ? h * 0.46 : h;
          var ang = -Math.PI / 2 + j * Math.PI / 5;
          var sx = x + Math.cos(ang) * rad, sy = y + Math.sin(ang) * rad;
          if (j === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
      } else {
        var rr = s * 0.24;
        ctx.moveTo(x - h + rr, y - h);
        ctx.arcTo(x + h, y - h, x + h, y + h, rr);
        ctx.arcTo(x + h, y + h, x - h, y + h, rr);
        ctx.arcTo(x - h, y + h, x - h, y - h, rr);
        ctx.arcTo(x - h, y - h, x + h, y - h, rr);
        ctx.closePath();
      }
    }

    function drawGem(cl, px, py, size, now) {
      var g = GEMS[cl.type];
      var s = size * cl.scale;

      ctx.save();
      if (cl.sp) {
        ctx.shadowColor = cl.sp === 2 ? "rgba(255,255,255,.9)" : g.glow;
        ctx.shadowBlur = 16 + Math.sin(now / 220) * 6;
      }
      var grd = ctx.createLinearGradient(px, py - s / 2, px, py + s / 2);
      grd.addColorStop(0, g.glow);
      grd.addColorStop(0.45, g.fill);
      grd.addColorStop(1, g.fill);
      gemPath(px, py, s, g.shape);
      ctx.fillStyle = grd;
      ctx.fill();
      ctx.restore();

      gemPath(px, py, s, g.shape);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(0,0,0,.28)";
      ctx.stroke();

      // gloss
      ctx.save();
      gemPath(px, py, s, g.shape);
      ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,.28)";
      ctx.beginPath();
      ctx.ellipse(px - s * 0.14, py - s * 0.22, s * 0.3, s * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (cl.sp === 1) {
        ctx.strokeStyle = "rgba(255,255,255,.95)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px - s * 0.34, py); ctx.lineTo(px + s * 0.34, py);
        ctx.moveTo(px, py - s * 0.34); ctx.lineTo(px, py + s * 0.34);
        ctx.stroke();
      } else if (cl.sp === 2) {
        var rot = now / 700;
        for (var i = 0; i < 6; i++) {
          ctx.strokeStyle = GEMS[i].fill;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(px, py, s * 0.36, rot + i * Math.PI / 3, rot + i * Math.PI / 3 + 0.42);
          ctx.stroke();
        }
      }
    }

    function draw(now, dt) {
      if (!W || !H) { resize(); if (!W || !H) return; }
      ctx.clearRect(0, 0, W, H);

      var sx = 0, sy = 0;
      if (shake > 0.2) {
        sx = (Math.random() - 0.5) * shake;
        sy = (Math.random() - 0.5) * shake;
        shake *= Math.pow(0.0025, dt);
      } else shake = 0;

      ctx.save();
      ctx.translate(sx, sy);

      // board plate
      var bw = cell * COLS, bh = cell * ROWS;
      ctx.fillStyle = "rgba(255,255,255,.035)";
      ctx.strokeStyle = "rgba(255,255,255,.09)";
      ctx.lineWidth = 1;
      var rad = 12;
      ctx.beginPath();
      ctx.moveTo(ox + rad, oy);
      ctx.arcTo(ox + bw, oy, ox + bw, oy + bh, rad);
      ctx.arcTo(ox + bw, oy + bh, ox, oy + bh, rad);
      ctx.arcTo(ox, oy + bh, ox, oy, rad);
      ctx.arcTo(ox, oy, ox + bw, oy, rad);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          if ((r + c) % 2) continue;
          ctx.fillStyle = "rgba(255,255,255,.022)";
          ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
        }
      }

      // gems
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, bw, bh);
      ctx.clip();

      var size = cell * 0.78;
      for (var rr = 0; rr < ROWS; rr++) {
        for (var cc = 0; cc < COLS; cc++) {
          var cl = board[rr][cc];
          if (!cl) continue;
          var px = ox + (cc + 0.5 + cl.dx) * cell;
          var py = oy + (rr + 0.5 + cl.dy) * cell;
          var sc = 1;
          if (cl.pop > 0) sc = 1 + Math.sin(cl.pop * Math.PI) * 0.22;
          if (hint && hint.r === rr && hint.c === cc) sc *= 1 + Math.sin(now / 160) * 0.06;
          cl.scale = sc;
          drawGem(cl, px, py, size, now);
        }
      }

      // selection ring
      if (sel && board[sel.r] && board[sel.r][sel.c]) {
        var s2 = cell * (0.86 + Math.sin(now / 170) * 0.05);
        ctx.strokeStyle = "rgba(255,255,255,.85)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ox + (sel.c + 0.5) * cell, oy + (sel.r + 0.5) * cell, s2 / 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // particles
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.life -= dt * 1.5;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.vy += dt * 7;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(ox + p.x * cell, oy + p.y * cell, p.size * cell, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // floating text
      for (var f = floaters.length - 1; f >= 0; f--) {
        var fl = floaters[f];
        fl.life -= dt * 0.9;
        if (fl.life <= 0) { floaters.splice(f, 1); continue; }
        fl.y -= dt * 0.9;
        ctx.globalAlpha = Math.min(1, fl.life);
        ctx.font = "800 " + Math.round(cell * 0.42 * fl.size) + 'px "Inter", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(0,0,0,.55)";
        ctx.strokeText(fl.text, ox + fl.x * cell, oy + fl.y * cell);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, ox + fl.x * cell, oy + fl.y * cell);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    /* ---------------- update ---------------- */
    function ease(v, dt) { return v * Math.pow(0.00008, dt); }

    function settle(dt) {
      var moving = false;
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var cl = board[r][c];
          if (!cl) continue;
          if (Math.abs(cl.dy) > 0.004) { cl.dy = ease(cl.dy, dt); moving = true; }
          else if (cl.dy !== 0) { cl.dy = 0; cl.pop = 1; }
          if (Math.abs(cl.dx) > 0.004) { cl.dx = ease(cl.dx, dt); moving = true; }
          else cl.dx = 0;
          if (cl.pop > 0) cl.pop = Math.max(0, cl.pop - dt * 4);
        }
      }
      return moving;
    }

    function step(dt, now) {
      settle(dt);

      if (phase === "swap" || phase === "back") {
        phaseT += dt * 5.5;
        var k = Math.min(phaseT, 1);
        var e = 1 - Math.pow(1 - k, 3);
        var a = at(swapA.r, swapA.c), b = at(swapB.r, swapB.c);
        if (a && b) {
          var dr = swapB.r - swapA.r, dc = swapB.c - swapA.c;
          a.dx = dc * e; a.dy = dr * e;
          b.dx = -dc * e; b.dy = -dr * e;
        }
        if (k >= 1) {
          if (a && b) {
            board[swapA.r][swapA.c] = b; board[swapB.r][swapB.c] = a;
            a.r = swapB.r; a.c = swapB.c; b.r = swapA.r; b.c = swapA.c;
            a.dx = a.dy = b.dx = b.dy = 0;
          }
          if (phase === "back") {
            phase = "idle";
          } else {
            var runs = findRuns();
            if (runs.length) {
              moves--;
              cascade = 0;
              resolveClear(runs, swapB.r, swapB.c);
              phase = "fall";
              phaseT = 0;
            } else {
              phase = "back";
              phaseT = 0;
              var tmp = swapA; swapA = swapB; swapB = tmp;
              snd.blip(180, 0.1, "square", 0.04);
            }
          }
        }
        return;
      }

      if (phase === "fall") {
        phaseT += dt;
        if (phaseT > 0.16) {
          applyGravity();
          phaseT = 0;
          phase = "check";
        }
        return;
      }

      if (phase === "check") {
        if (settle(0)) { phaseT += dt; if (phaseT < 0.5) return; }
        var more = findRuns();
        if (more.length) {
          resolveClear(more, -1, -1);
          phase = "fall";
          phaseT = 0;
        } else {
          cascade = 0;
          if (!hasMoves()) shuffleBoard();
          phase = moves <= 0 ? "pending-over" : "idle";
          idleT = 0;
        }
        return;
      }

      if (phase === "pending-over") {
        phaseT += dt;
        if (phaseT > 0.4) gameOver();
        return;
      }

      if (phase === "idle") {
        idleT += dt;
        if (idleT > 6 && !hint) {
          var mv = hasMoves();
          if (mv) hint = { r: mv.r, c: mv.c };
        }
      }
    }

    /* ---------------- loop ---------------- */
    function loop(now) {
      if (!running) return;
      var dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      last = now;
      step(dt, now);
      draw(now, dt);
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

    newBoard();
    syncUI();
    draw(performance.now(), 0);   // paint once so the board is never blank
    requestAnimationFrame(loop);

    // opt-in hook for driving the loop by hand (tests, frozen rAF)
    if (window.__M3_DEBUG) {
      window.__m3 = {
        step: step,
        draw: draw,
        board: function () { return board; },
        runs: findRuns,
        swap: trySwap,
        state: function () { return { score: score, moves: moves, phase: phase, cascade: cascade }; }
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
