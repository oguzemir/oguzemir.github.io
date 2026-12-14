/* ============================================================
   BRICK OUT - Block Out style 3D stacking, built out of LEGO-ish
   bricks. Polycubes fall into a 5 x 5 x 12 pit; fill a whole
   horizontal layer and it pops.

   window.startBlockOut(canvas, ui) -> stop()
   ============================================================ */
(function () {
  "use strict";

  var COLS = 5, DEPTH = 5, HEIGHT = 12;
  var BEST_KEY = "oe-brickout-best";
  var SOUND_KEY = "oe-gemrig-sound";

  var COLORS = [
    [214, 58, 46],    // red
    [40, 110, 210],   // blue
    [246, 196, 44],   // yellow
    [66, 174, 90],    // green
    [238, 128, 36],   // orange
    [140, 84, 200],   // purple
    [64, 196, 206],   // cyan
    [176, 196, 60]    // lime
  ];

  var PIECES = [
    [[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0]],              // I
    [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 0, 1]],              // L
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [2, 0, 1]],              // S
    [[0, 0, 0], [1, 0, 0], [2, 0, 0], [1, 0, 1]],              // T
    [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]],              // O
    [[0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]],              // tripod
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1]],              // twist
    [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1], [0, 1, 0]]    // step
  ];

  function Synth() {
    var ac = null, on = localStorage.getItem(SOUND_KEY) !== "0";
    function c() {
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
      toggle: function () { on = !on; localStorage.setItem(SOUND_KEY, on ? "1" : "0"); return on; },
      tone: function (f, d, type, vol) {
        if (!on) return;
        var a = c();
        if (!a) return;
        var o = a.createOscillator(), g = a.createGain();
        o.type = type || "square";
        o.frequency.setValueAtTime(f, a.currentTime);
        g.gain.setValueAtTime(0.0001, a.currentTime);
        g.gain.exponentialRampToValueAtTime(vol || 0.06, a.currentTime + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + (d || 0.1));
        o.connect(g); g.connect(a.destination);
        o.start(); o.stop(a.currentTime + (d || 0.1) + 0.02);
      }
    };
  }

  window.startBlockOut = function (canvas, ui) {
    var R = new window.R3D.Renderer(canvas);
    var snd = Synth();
    var t = ui.t || function (k) { return k; };

    var grid = [];                       // grid[y][z][x] = colour index + 1, or 0
    var piece = null;
    var nextIdx = 0;
    var score = 0, layers = 0, levelNo = 1;
    var best = parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0;
    var over = false;
    var fallT = 0;
    var flash = [];                      // clearing layers
    var bits = [];                       // particles
    var shake = 0;
    var running = true, lastT = 0;

    // camera orbit
    var az = -0.62, el = 0.72, rad = 17.5;
    var target = { x: COLS / 2, y: HEIGHT * 0.36, z: DEPTH / 2 };

    /* ---------------- grid ---------------- */
    function emptyGrid() {
      grid = [];
      for (var y = 0; y < HEIGHT; y++) {
        grid[y] = [];
        for (var z = 0; z < DEPTH; z++) {
          grid[y][z] = [];
          for (var x = 0; x < COLS; x++) grid[y][z][x] = 0;
        }
      }
    }

    function cellAt(x, y, z) {
      if (x < 0 || x >= COLS || z < 0 || z >= DEPTH || y < 0 || y >= HEIGHT) return -1;
      return grid[y][z][x];
    }

    /* ---------------- pieces ---------------- */
    function normalize(cells) {
      var mx = Infinity, my = Infinity, mz = Infinity;
      cells.forEach(function (c) {
        if (c[0] < mx) mx = c[0];
        if (c[1] < my) my = c[1];
        if (c[2] < mz) mz = c[2];
      });
      return cells.map(function (c) { return [c[0] - mx, c[1] - my, c[2] - mz]; });
    }

    function rot(cells, axis) {
      return normalize(cells.map(function (c) {
        var x = c[0], y = c[1], z = c[2];
        if (axis === "x") return [x, -z, y];
        if (axis === "y") return [z, y, -x];
        return [-y, x, z];
      }));
    }

    function spawn() {
      var idx = nextIdx;
      nextIdx = (Math.random() * PIECES.length) | 0;
      var cells = normalize(PIECES[idx].map(function (c) { return c.slice(); }));
      var w = 0, d = 0;
      cells.forEach(function (c) { w = Math.max(w, c[0]); d = Math.max(d, c[2]); });
      piece = {
        cells: cells,
        color: idx % COLORS.length,
        x: Math.floor((COLS - (w + 1)) / 2),
        z: Math.floor((DEPTH - (d + 1)) / 2),
        y: HEIGHT - 1
      };
      // drop the spawn down until the piece is fully inside the pit
      var top = 0;
      cells.forEach(function (c) { top = Math.max(top, c[1]); });
      piece.y = HEIGHT - 1 - top;
      if (!fits(piece.cells, piece.x, piece.y, piece.z)) gameOver();
    }

    function fits(cells, px, py, pz) {
      for (var i = 0; i < cells.length; i++) {
        var x = px + cells[i][0], y = py + cells[i][1], z = pz + cells[i][2];
        if (x < 0 || x >= COLS || z < 0 || z >= DEPTH || y < 0) return false;
        if (y >= HEIGHT) continue;                  // still poking out of the top
        if (grid[y][z][x]) return false;
      }
      return true;
    }

    function move(dx, dz) {
      if (!piece || over) return false;
      if (fits(piece.cells, piece.x + dx, piece.y, piece.z + dz)) {
        piece.x += dx; piece.z += dz;
        snd.tone(420, 0.05, "sine", 0.03);
        return true;
      }
      return false;
    }

    function rotate(axis) {
      if (!piece || over) return false;
      var turned = rot(piece.cells, axis);
      var kicks = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
      for (var i = 0; i < kicks.length; i++) {
        if (fits(turned, piece.x + kicks[i][0], piece.y, piece.z + kicks[i][1])) {
          piece.cells = turned;
          piece.x += kicks[i][0];
          piece.z += kicks[i][1];
          snd.tone(560, 0.06, "square", 0.035);
          return true;
        }
      }
      return false;
    }

    function stepDown() {
      if (!piece || over) return;
      if (fits(piece.cells, piece.x, piece.y - 1, piece.z)) {
        piece.y--;
      } else {
        lock();
      }
    }

    function hardDrop() {
      if (!piece || over) return;
      var n = 0;
      while (fits(piece.cells, piece.x, piece.y - 1, piece.z)) { piece.y--; n++; }
      score += n * 2;
      shake = Math.min(10, 3 + n * 0.5);
      lock();
    }

    function ghostY() {
      if (!piece) return 0;
      var y = piece.y;
      while (fits(piece.cells, piece.x, y - 1, piece.z)) y--;
      return y;
    }

    function lock() {
      var spill = false;
      piece.cells.forEach(function (c) {
        var x = piece.x + c[0], y = piece.y + c[1], z = piece.z + c[2];
        if (y >= HEIGHT) { spill = true; return; }
        grid[y][z][x] = piece.color + 1;
      });
      snd.tone(180, 0.12, "square", 0.05);
      clearLayers();
      if (spill) { gameOver(); return; }
      spawn();
      syncUI();
    }

    function layerFull(y) {
      for (var z = 0; z < DEPTH; z++) {
        for (var x = 0; x < COLS; x++) if (!grid[y][z][x]) return false;
      }
      return true;
    }

    function clearLayers() {
      var full = [];
      for (var y = 0; y < HEIGHT; y++) if (layerFull(y)) full.push(y);
      if (!full.length) return;

      full.forEach(function (y) {
        flash.push({ y: y, life: 1 });
        for (var z = 0; z < DEPTH; z++) {
          for (var x = 0; x < COLS; x++) {
            var col = COLORS[(grid[y][z][x] - 1) % COLORS.length];
            for (var i = 0; i < 4; i++) {
              bits.push({
                x: x + 0.5 + (Math.random() - 0.5) * 0.6,
                y: y + 0.5,
                z: z + 0.5 + (Math.random() - 0.5) * 0.6,
                vx: (Math.random() - 0.5) * 3.4,
                vy: 1.5 + Math.random() * 3.2,
                vz: (Math.random() - 0.5) * 3.4,
                life: 0.6 + Math.random() * 0.5,
                rgb: col
              });
            }
          }
        }
      });

      // drop everything above each cleared layer
      full.sort(function (a, b) { return b - a; });
      full.forEach(function (y) {
        for (var yy = y; yy < HEIGHT - 1; yy++) grid[yy] = grid[yy + 1];
        grid[HEIGHT - 1] = [];
        for (var z = 0; z < DEPTH; z++) {
          grid[HEIGHT - 1][z] = [];
          for (var x = 0; x < COLS; x++) grid[HEIGHT - 1][z][x] = 0;
        }
      });

      layers += full.length;
      score += 120 * full.length * full.length * levelNo;
      levelNo = 1 + Math.floor(layers / 6);
      shake = Math.max(shake, 7 + full.length * 4);
      snd.tone(660 + full.length * 120, 0.28, "triangle", 0.08);
      syncUI();
    }

    function fallInterval() { return Math.max(0.14, 0.85 - (levelNo - 1) * 0.08); }

    /* ---------------- flow ---------------- */
    function syncUI() {
      if (ui.scoreEl) ui.scoreEl.textContent = score;
      if (ui.layersEl) ui.layersEl.textContent = layers;
      if (ui.levelEl) ui.levelEl.textContent = levelNo;
      if (score > best) { best = score; localStorage.setItem(BEST_KEY, String(best)); }
      if (ui.bestEl) ui.bestEl.textContent = best;
    }

    function gameOver() {
      over = true;
      piece = null;
      if (ui.overlay) {
        ui.overlay.innerHTML =
          '<div class="go-card"><h3>' + t("brick.over") + "</h3>" +
          '<p class="go-score">' + t("game.score") + " <b>" + score + "</b></p>" +
          '<p class="go-best">' + t("brick.layers") + ": " + layers + " · " + t("game.best") + ": " + best + "</p>" +
          '<button class="btn" type="button" data-again>' + t("game.again") + "</button></div>";
        ui.overlay.hidden = false;
        var b = ui.overlay.querySelector("[data-again]");
        if (b) b.addEventListener("click", reset);
      }
      snd.tone(120, 0.4, "sawtooth", 0.07);
    }

    function reset() {
      emptyGrid();
      score = 0; layers = 0; levelNo = 1;
      over = false; fallT = 0;
      flash.length = 0; bits.length = 0;
      if (ui.overlay) { ui.overlay.hidden = true; ui.overlay.innerHTML = ""; }
      nextIdx = (Math.random() * PIECES.length) | 0;
      spawn();
      syncUI();
    }

    /* ---------------- input ---------------- */
    function focused() {
      var win = canvas.closest(".win");
      return !win || win.classList.contains("focused");
    }

    function onKey(e) {
      if (over || !focused()) return;
      var k = e.key.toLowerCase();
      var used = true;
      if (k === "arrowleft") move(-1, 0);
      else if (k === "arrowright") move(1, 0);
      else if (k === "arrowup") move(0, -1);
      else if (k === "arrowdown") move(0, 1);
      else if (k === " ") hardDrop();
      else if (k === "q") rotate("x");
      else if (k === "w") rotate("y");
      else if (k === "e") rotate("z");
      else used = false;
      if (used) e.preventDefault();
    }
    document.addEventListener("keydown", onKey);

    // drag to orbit the camera
    var drag = null;
    function onDown(e) {
      drag = { x: e.clientX, y: e.clientY, az: az, el: el };
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    }
    function onMove(e) {
      if (!drag) return;
      az = drag.az + (e.clientX - drag.x) * 0.008;
      el = Math.max(0.12, Math.min(1.35, drag.el + (e.clientY - drag.y) * 0.006));
    }
    function onUp() { drag = null; }
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    if (ui.pad) {
      ui.pad.innerHTML =
        '<button class="pad-btn" data-a="rx" title="Rotate X">Q</button>' +
        '<button class="pad-btn" data-a="ry" title="Rotate Y">W</button>' +
        '<button class="pad-btn" data-a="rz" title="Rotate Z">E</button>' +
        '<span class="pad-gap"></span>' +
        '<button class="pad-btn" data-a="left">←</button>' +
        '<button class="pad-btn" data-a="up">↑</button>' +
        '<button class="pad-btn" data-a="down">↓</button>' +
        '<button class="pad-btn" data-a="right">→</button>' +
        '<button class="pad-btn wide" data-a="drop">' + t("brick.drop") + "</button>";
      ui.pad.querySelectorAll("[data-a]").forEach(function (b) {
        b.addEventListener("click", function () {
          var a = b.getAttribute("data-a");
          if (a === "left") move(-1, 0);
          else if (a === "right") move(1, 0);
          else if (a === "up") move(0, -1);
          else if (a === "down") move(0, 1);
          else if (a === "drop") hardDrop();
          else rotate(a.charAt(1));
        });
      });
    }

    if (ui.newBtn) ui.newBtn.addEventListener("click", reset);
    if (ui.soundBtn) {
      ui.soundBtn.textContent = snd.on ? "🔊" : "🔇";
      ui.soundBtn.addEventListener("click", function () {
        ui.soundBtn.textContent = snd.toggle() ? "🔊" : "🔇";
      });
    }

    /* ---------------- draw ---------------- */
    function placeCamera() {
      R.look({
        x: target.x + Math.sin(az) * Math.cos(el) * rad,
        y: target.y + Math.sin(el) * rad,
        z: target.z + Math.cos(az) * Math.cos(el) * rad
      }, target);
    }

    function covered(x, y, z) { return cellAt(x, y + 1, z) > 0; }

    function draw() {
      if (!R.W || !R.H) { if (!R.resize()) return; }
      placeCamera();
      R.shakeX = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      R.shakeY = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      R.begin();

      // pit floor and walls
      R.quad([
        { x: 0, y: 0, z: 0 }, { x: COLS, y: 0, z: 0 },
        { x: COLS, y: 0, z: DEPTH }, { x: 0, y: 0, z: DEPTH }
      ], [34, 38, 52], { twoSided: true, edge: false });
      R.flush();

      var g = "rgba(255,255,255,.13)";
      for (var i = 0; i <= COLS; i++) R.line({ x: i, y: 0.01, z: 0 }, { x: i, y: 0.01, z: DEPTH }, g);
      for (var j = 0; j <= DEPTH; j++) R.line({ x: 0, y: 0.01, z: j }, { x: COLS, y: 0.01, z: j }, g);
      var corners = [[0, 0], [COLS, 0], [COLS, DEPTH], [0, DEPTH]];
      corners.forEach(function (c) {
        R.line({ x: c[0], y: 0, z: c[1] }, { x: c[0], y: HEIGHT, z: c[1] }, "rgba(255,255,255,.18)");
      });
      for (var k = 0; k < 4; k++) {
        var a = corners[k], b = corners[(k + 1) % 4];
        R.line({ x: a[0], y: HEIGHT, z: a[1] }, { x: b[0], y: HEIGHT, z: b[1] }, "rgba(255,255,255,.12)");
      }

      R.begin();

      // settled bricks
      for (var y = 0; y < HEIGHT; y++) {
        var fl = 0;
        for (var f = 0; f < flash.length; f++) if (flash[f].y === y) fl = flash[f].life;
        for (var z = 0; z < DEPTH; z++) {
          for (var x = 0; x < COLS; x++) {
            var v = grid[y][z][x];
            if (!v) continue;
            var rgb = COLORS[(v - 1) % COLORS.length];
            if (fl > 0) rgb = [255, 255, 255];
            R.box({ x: x + 0.5, y: y + 0.5, z: z + 0.5 }, { x: 0.94, y: 0.94, z: 0.94 }, rgb,
              { studs: covered(x, y, z) ? null : [1, 1], studR: 0.2 });
          }
        }
      }

      // ghost
      if (piece && !over) {
        var gy = ghostY();
        if (gy !== piece.y) {
          piece.cells.forEach(function (c) {
            R.box({ x: piece.x + c[0] + 0.5, y: gy + c[1] + 0.5, z: piece.z + c[2] + 0.5 },
              { x: 0.94, y: 0.94, z: 0.94 }, COLORS[piece.color], { alpha: 0.18 });
          });
        }
        piece.cells.forEach(function (c) {
          var wy = piece.y + c[1];
          if (wy >= HEIGHT) return;
          R.box({ x: piece.x + c[0] + 0.5, y: wy + 0.5, z: piece.z + c[2] + 0.5 },
            { x: 0.96, y: 0.96, z: 0.96 }, COLORS[piece.color], { studs: [1, 1], studR: 0.2 });
        });
      }

      // debris
      for (var bi = 0; bi < bits.length; bi++) {
        var p = bits[bi];
        R.box({ x: p.x, y: p.y, z: p.z }, { x: 0.22, y: 0.22, z: 0.22 }, p.rgb,
          { alpha: Math.max(0.05, Math.min(1, p.life)), edge: false });
      }

      R.flush();
    }

    function stepFx(dt) {
      for (var i = flash.length - 1; i >= 0; i--) {
        flash[i].life -= dt * 4;
        if (flash[i].life <= 0) flash.splice(i, 1);
      }
      for (var j = bits.length - 1; j >= 0; j--) {
        var p = bits[j];
        p.life -= dt * 1.3;
        if (p.life <= 0) { bits.splice(j, 1); continue; }
        p.vy -= 13 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
      if (shake > 0.2) shake *= Math.pow(0.002, dt); else shake = 0;
    }

    function update(dt) {
      if (!over) {
        fallT += dt;
        if (fallT >= fallInterval()) {
          fallT = 0;
          stepDown();
        }
      }
      stepFx(dt);
    }

    function loop(now) {
      if (!running) return;
      var dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0.016;
      lastT = now;
      update(dt);
      draw();
      requestAnimationFrame(loop);
    }

    R.resize();
    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () { R.resize(); });
      ro.observe(canvas);
    } else {
      window.addEventListener("resize", function () { R.resize(); });
    }

    reset();
    draw();
    requestAnimationFrame(loop);

    if (window.__BO_DEBUG) {
      window.__bo = {
        update: update, draw: draw,
        grid: function () { return grid; },
        piece: function () { return piece; },
        move: move, rotate: rotate, drop: hardDrop, step: stepDown,
        state: function () {
          return { score: score, layers: layers, level: levelNo, over: over,
                   piece: piece ? { x: piece.x, y: piece.y, z: piece.z, n: piece.cells.length } : null };
        },
        fill: function (y) {
          for (var z = 0; z < DEPTH; z++) for (var x = 0; x < COLS; x++) grid[y][z][x] = 1;
        },
        clear: clearLayers
      };
    }

    return function stop() {
      running = false;
      document.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      if (ro) ro.disconnect();
    };
  };
})();
