'use strict';

// One IK chain, with the live site's display layers and pointer response.
(() => {
  const hero = document.querySelector('#hero');
  const canvas = hero.querySelector('#armature');
  const ctx = canvas.getContext('2d');
  const pause = hero.querySelector('#motion-toggle');
  const onion = hero.querySelector('#onion-switch');
  const buttons = [...hero.querySelectorAll('[data-layer]')];
  const tx = hero.querySelector('#hudTx');
  const ty = hero.querySelector('#hudTy');
  const fps = hero.querySelector('#hudFps');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
  const lerp = (a, b, t) => a + (b - a) * t;
  const layers = { skin: true, joints: true, wire: false };
  const target = { x: 0, y: 0, vx: 0, vy: 0 };
  const history = [];
  const step = 1000 / 60;
  let width, height, chain, scale, hasHud;
  let paused = motion.matches, visible = true, showTrail = false;
  let pointer = null, pressed = null, request = null;
  let lastTime = 0, elapsed = 0, remainder = 0, fpsTime = 0, frames = 0;
  let manualSample = -Infinity;

  function buildChain() {
    const total = Math.min(height * .98, width * .95);
    const root = { x: width * .627, y: height + 10 * Math.min(1, height / 440) };
    const lens = Array.from({length: 14}, (_, i) => .93 ** i);
    const ratio = total / lens.reduce((sum, length) => sum + length, 0);
    const pts = Array.from({ length: lens.length + 1 }, () => ({ ...root }));
    scale = clamp(total / 460, .62, 1.12);
    chain = { root, pts, lens: lens.map(n => n * ratio), total, w0: 83 * scale, w1: 28 * scale };
  }

  function restPose() {
    elapsed = remainder = 0;
    pointer = null;
    history.length = 0;
    Object.assign(target, idleGoal(), {vx: 0, vy: 0});
    solve(chain, target.x, target.y);
  }

  function layout() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(bounds.width * dpr), h = Math.round(bounds.height * dpr);
    if (width === bounds.width && height === bounds.height && canvas.width === w && canvas.height === h) return;
    width = bounds.width;
    height = bounds.height;
    hasHud = fps.getClientRects().length > 0;
    canvas.width = w;
    canvas.height = h;
    ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    const previous = chain;
    buildChain();
    if (previous) {
      const ratio = chain.total / previous.total;
      const adapt = p => bounded(chain.root.x + (p.x - previous.root.x) * ratio,
                                 chain.root.y + (p.y - previous.root.y) * ratio);
      Object.assign(target, adapt(target), { vx: 0, vy: 0 });
      if (pointer) Object.assign(pointer, adapt(pointer));
      history.length = 0;
      solve(chain, target.x, target.y);
    } else {
      restPose();
    }
    draw();
  }

  // Distribute curvature along one continuous S bend. The reach decreases
  // monotonically over this range, so the chain can't flip between solutions.
  function solve(c, x, y) {
    const dx = x - c.root.x, dy = y - c.root.y;
    const reach = Math.hypot(dx, dy);
    const direction = Math.atan2(dy, dx);
    const phase = .81 + .86 * clamp(dx / reach, -1, 1);
    const bend = c.lens.map((_, i) => Math.sin(i * .455 - phase));
    let low = 0, high = 1.85, angle, amount;
    for (let pass = 0; pass < 16; pass++) {
      amount = (low + high) / 2;
      let sx = 0, sy = 0;
      for (let i = 0; i < bend.length; i++) {
        sx += Math.cos(amount * bend[i]) * c.lens[i];
        sy += Math.sin(amount * bend[i]) * c.lens[i];
      }
      if (Math.hypot(sx, sy) > reach) low = amount;
      else high = amount;
      angle = direction - Math.atan2(sy, sx);
    }
    for (let i = 0; i < c.lens.length; i++) {
      const a = angle + amount * bend[i];
      c.pts[i+1].x = c.pts[i].x + Math.cos(a) * c.lens[i];
      c.pts[i+1].y = c.pts[i].y + Math.sin(a) * c.lens[i];
    }
  }

  function sides(c) {
    const p = c.pts, n = p.length, L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
      let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const w = lerp(c.w0, c.w1, Math.pow(i / (n - 1), 0.85)) / 2;
      L.push({ x: p[i].x - ty * w, y: p[i].y + tx * w });
      R.push({ x: p[i].x + ty * w, y: p[i].y - tx * w });
    }
    return { L, R };
  }

  function smoothPath(pts, move = true) {
    if (move) ctx.moveTo(pts[0].x, pts[0].y); else ctx.lineTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const e = pts[pts.length - 1]; ctx.lineTo(e.x, e.y);
  }

  // Each housing shares a pivot with the next one. The two shrouds, bearing
  // and internal cable are drawn in local joint coordinates, at any DPR.
  function drawSkin(c) {
    const {pts, lens} = c;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = 0; i < lens.length; i++) {
      const a = pts[i], b = pts[i + 1];
      const r = lerp(c.w0, c.w1, (i + .5) / lens.length) * .5;
      ctx.strokeStyle = '#080a0e';
      ctx.lineWidth = r * 1.48;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = '#40424b';
      ctx.lineWidth = r * 1.12;
      ctx.stroke();
    }
    for (let i = 0; i < lens.length; i++) {
      const a = pts[i], b = pts[i + 1], length = lens[i];
      const r = lerp(c.w0, c.w1, (i + .5) / lens.length) * .5;
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(angle);
      const start = length * .11, end = length * .91;
      const light = .38 + Math.cos(angle) * .12;
      const steel = ctx.createLinearGradient(0, -r, 0, r);
      for (const [stop, color] of [
        [0, '#f3f5fb'], [.045,'#79828e'], [.1,'#383d46'],
        [light - .13, '#585f6c'], [light, '#9ea6ae'], [light + .068, '#686f7a'],
        [.64, '#343845'], [.82, '#1e2028'], [.93, '#111218'], [.98, '#b6502e'], [1, '#252227']
      ]) steel.addColorStop(stop, color);

      // Dark flexible bushing and thin, concentric collars.
      ctx.fillStyle = '#13161c';
      ctx.beginPath(); ctx.ellipse(0, 0, length * .25, r * .82, 0, 0, 2*Math.PI); ctx.fill();
      ctx.lineWidth = scale;
      for (const offset of [-.05, .025, .10]) {
        ctx.strokeStyle = '#646973';
        ctx.beginPath(); ctx.ellipse(length * offset,0,length*.085,r*.77,0,0,2*Math.PI); ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(start, -r * .8);
      ctx.lineTo(length * .20, -r);
      ctx.lineTo(length * .79, -r * .96);
      ctx.lineTo(end, -r * .76);
      ctx.lineTo(end, r * .65);
      ctx.lineTo(length * .80, r * .94);
      ctx.lineTo(length * .20, r);
      ctx.lineTo(start, r * .78);
      ctx.closePath();
      ctx.fillStyle = steel;
      ctx.fill();
      ctx.lineWidth = Math.max(1, scale * 1.3);
      ctx.strokeStyle = '#08090f';
      ctx.stroke();
      ctx.clip();
      const mark = (x, top, bottom, tint, size) => {
        ctx.strokeStyle = tint;
        ctx.lineWidth = size * scale;
        ctx.beginPath();
        ctx.moveTo(x * length, top * r);
        ctx.lineTo(x * length, bottom * r);
        ctx.stroke();
      };
      mark(.145, -.83, .8, '#e6ecf6ab', 1);
      mark(.85, -.9, .85, '#11141c', 2);
      mark(.795, -.95, .91, '#b0bbcc75', .8);
      if (i % 3 === 1 || i === 13) {
        mark(.735, -1, 1, '#572911', 4.6);
        mark(.735, -.96, .87, '#ff6a22', 3.1);
        mark(.735, -.68, -.25, '#ffc68d', 1.5);
      }
      ctx.fillStyle = '#10131a';
      ctx.fillRect(length * .26, r * .43, length * .37, r * .25);
      ctx.fillStyle = i % 3 === 1 ? '#ff8c49' : '#7b828d';
      ctx.fillRect(length * .31, r * .49, length * .24, Math.max(.9, r * .06));
      ctx.fillStyle = '#181a20';
      ctx.beginPath(); ctx.arc(length * .30, -r * .7, r * .055, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // The IK control and the end bearing have exactly the same center.
    const tip = pts.at(-1);
    ctx.translate(tip.x, tip.y);
    ctx.scale(scale, scale);
    const ring = ctx.createLinearGradient(-12,-14,10,16);
    ring.addColorStop(0, '#e7e9f2');
    ring.addColorStop(.26, '#686d79');
    ring.addColorStop(.55, '#24262e');
    ring.addColorStop(1, '#a85d3b');
    for (const [r,color] of [[18,'#0d0e13'],[16,ring],[13,'#111219'],[10,'#ff712e'],[8,'#42281e']]) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0,0,r,0,2*Math.PI); ctx.fill();
    }
    ctx.restore();
  }

  function drawWire(c, alpha) {
    const { L, R } = sides(c), p = c.pts;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "rgba(111,195,255,.5)"; ctx.lineWidth = 0.8;
    for (let i = 0; i < p.length; i++) { // edge loops
      ctx.beginPath(); ctx.moveTo(L[i].x, L[i].y); ctx.lineTo(R[i].x, R[i].y); ctx.stroke();
    }
    const mid = p.map((q, i) => ({ x: lerp(L[i].x, R[i].x, 0.25), y: lerp(L[i].y, R[i].y, 0.25) }));
    const mid2 = p.map((q, i) => ({ x: lerp(L[i].x, R[i].x, 0.75), y: lerp(L[i].y, R[i].y, 0.75) }));
    [L, R, mid, mid2].forEach((s) => { ctx.beginPath(); smoothPath(s); ctx.stroke(); });
    ctx.restore();
  }

  function drawJoints(c, alpha, scale) {
    const p = c.pts;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < p.length - 1; i++) { // Maya-style bone wedges
      const a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l, r = Math.min(7, l * 0.22) * scale;
      const bx = a.x + dx * 0.18, by = a.y + dy * 0.18;
      ctx.beginPath();
      ctx.moveTo(a.x + nx * r * 0.2, a.y + ny * r * 0.2);
      ctx.lineTo(bx + nx * r, by + ny * r);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(bx - nx * r, by - ny * r);
      ctx.lineTo(a.x - nx * r * 0.2, a.y - ny * r * 0.2);
      ctx.closePath();
      ctx.fillStyle = "rgba(111,195,255,.08)"; ctx.fill();
      ctx.strokeStyle = "rgba(111,195,255,.75)"; ctx.stroke();
    }
    for (let i = 0; i < p.length; i++) {
      const r = (i === 0 ? 6 : 4) * scale;
      ctx.beginPath(); ctx.arc(p[i].x, p[i].y, r, 0, Math.PI * 2);
      ctx.fillStyle = "#0d0d0f"; ctx.fill();
      ctx.strokeStyle = i === p.length - 1 ? "#f4d35e" : "rgba(111,195,255,.95)"; ctx.stroke();
    }
    ctx.restore();
  }

  function drawControl() {
    const { x, y } = chain.pts.at(-1);
    const r = (29 + Math.sin(elapsed * .002) * 1.25) * scale;
    const color = pressed !== null ? '#f4d35e' : '#ff773e';
    ctx.save();
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(236,232,225,.20)';
    ctx.beginPath();
    ctx.moveTo(chain.root.x, chain.root.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * .74, -.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7);
    ctx.stroke();
    ctx.font = '500 ' + (width < 400 ? 10 : 11) + 'px Consolas, monospace';
    ctx.fillStyle = color;
    const labelX = clamp(x, 48, width - 48);
    const labelY = y - r - 7;
    const nearHud = labelX < 170 || width - labelX < 130;
    if (hasHud && nearHud) ctx.globalAlpha = clamp((labelY - 52) / 14, 0, 1);
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#101014';
    ctx.strokeText('ctrl_hand_IK', labelX, labelY);
    ctx.fillText('ctrl_hand_IK', labelX, labelY);
    ctx.restore();
  }

  // Record only solved positions, at regular intervals on the animation clock.
  function sample(time) {
    if (!showTrail || (history.length && time - history.at(-1).time < 80)) return;
    history.push({ time, pts: chain.pts.map(p => ({...p})) });
    if (history.length > 4) history.shift();
  }

  function drawHistory() {
    ctx.save();
    ctx.strokeStyle = '#ff9662';
    ctx.lineWidth = 1.3;
    let previous = chain.pts;
    for (let i = history.length - 1; i >= 0; i--) {
      const { time, pts } = history[i];
      const distance = Math.max(...pts.map((p, j) => Math.hypot(p.x - previous[j].x, p.y - previous[j].y)));
      if (distance < 3) continue;
      const age = paused ? (history.length - i) * 80 : elapsed - time;
      ctx.globalAlpha = .6 * clamp(1 - age / 360, 0, 1) * Math.min(1, distance / 10);
      ctx.beginPath();
      smoothPath(pts);
      ctx.stroke();
      const tip = pts.at(-1);
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 3, 0, 2 * Math.PI);
      ctx.stroke();
      previous = pts;
    }
    ctx.restore();
  }

  function draw() {
    if (!chain) return;
    ctx.clearRect(0, 0, width, height);
    if (showTrail) drawHistory();
    if (layers.skin) drawSkin(chain);
    if (layers.wire) drawWire(chain, .9);
    if (layers.joints) drawJoints(chain, 1, scale);
    drawControl();
    tx.textContent = ((target.x - chain.root.x) / 10).toFixed(2);
    ty.textContent = ((chain.root.y - target.y) / 10).toFixed(2);
  }

  function idleGoal() {
    const { root, total } = chain;
    return {
      x: root.x + total * (-.415 + Math.sin(elapsed * .00055) * .27),
      y: root.y + total * (-.725 + Math.sin(elapsed * .0011) * .12)
    };
  }

  function bounded(x, y) {
    const margin = 30 * scale + 4;
    const {root, total} = chain;
    const dx = clamp(x, margin, width - Math.max(margin, total * .145)) - root.x;
    const maxY = root.y - total * Math.max(.32, Math.sqrt(Math.max(0, .42 ** 2 - (dx / total) ** 2)));
    const edge = Math.max(clamp((115 - x) / 48, 0, 1), clamp((x - width + 115) / 48, 0, 1));
    const minY = hasHud ? 53 + edge * 25 * scale : 20 + 31 * scale;
    const dy = clamp(y, minY, maxY) - root.y;
    const factor = Math.min(1, total * .984 / Math.hypot(dx, dy));
    return { x: root.x + dx * factor, y: root.y + dy * factor };
  }

  function advance() {
    sample(elapsed);
    elapsed += step;
    const idle = !pointer || (pressed === null && elapsed - pointer.time > 2600);
    const goal = idle ? idleGoal() : pointer;
    const stiffness = idle ? .03 : .11, damping = idle ? .86 : .72;
    target.vx = (target.vx + (goal.x - target.x) * stiffness) * damping;
    target.vy = (target.vy + (goal.y - target.y) * stiffness) * damping;
    Object.assign(target, bounded(target.x + target.vx, target.y + target.vy));
    solve(chain, target.x, target.y);
  }

  function frame(now) {
    request = null;
    if (paused || !visible || document.hidden || !chain) return;
    remainder += clamp(now - lastTime, 0, 65);
    lastTime = now;
    if (remainder >= step) {
      do {
        advance();
        remainder -= step;
      } while (remainder >= step);
      draw();
      frames++;
      if (now - fpsTime >= 500) {
        fps.textContent = Math.round(frames * 1000 / (now - fpsTime));
        fpsTime = now;
        frames = 0;
      }
    }
    request = requestAnimationFrame(frame);
  }

  function syncPlayback() {
    pause.setAttribute('aria-pressed', paused);
    if (paused || !visible || document.hidden) {
      if (request !== null) cancelAnimationFrame(request);
      request = null;
      fps.textContent = '0';
    } else if (request === null) {
      lastTime = fpsTime = performance.now();
      frames = 0;
      request = requestAnimationFrame(frame);
    }
  }

  function pose(x, y) {
    pointer = { ...bounded(x, y), time: elapsed };
    canvas.parentElement.classList.add('used');
    if (!paused) return;
    const now = performance.now();
    if (showTrail && now - manualSample >= 80) {
      sample((history.at(-1)?.time ?? elapsed) + 80);
      manualSample = now;
    }
    Object.assign(target, {x: pointer.x, y: pointer.y, vx: 0, vy: 0});
    solve(chain, target.x, target.y);
    draw();
  }

  function follow(event) {
    if (!chain || event.isPrimary === false) return;
    if (pressed === null && (paused || event.pointerType === 'touch' || event.target.closest('.pose-tools, a, button'))) return;
    if (pressed !== null && pressed !== event.pointerId) return;
    const bounds = canvas.getBoundingClientRect();
    pose(event.clientX - bounds.left, event.clientY - bounds.top);
  }

  hero.addEventListener('pointermove', follow, {passive: true});
  hero.addEventListener('pointerleave', () => { if (!paused && pressed === null) pointer = null; });
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pressed = event.pointerId;
    canvas.setPointerCapture(pressed);
    follow(event);
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== pressed) return;
    pressed = null;
    draw();
  });
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Escape') return reset();
    const vector = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] }[event.key];
    if (!vector) return;
    event.preventDefault();
    const amount = event.shiftKey ? 30 : 10;
    const from = !paused && pointer && elapsed - pointer.time < 2600 ? pointer : target;
    pose(from.x + vector[0] * amount, from.y + vector[1] * amount);
  });

  function updateLayers() {
    for (const b of buttons) b.setAttribute('aria-pressed', layers[b.dataset.layer]);
    onion.setAttribute('aria-pressed', showTrail);
    draw();
  }
  function reset() {
    if (pressed !== null && canvas.hasPointerCapture(pressed)) canvas.releasePointerCapture(pressed);
    pressed = null;
    Object.assign(layers, {skin: true, joints: true, wire: false});
    showTrail = false;
    canvas.parentElement.classList.remove('used');
    restPose();
    updateLayers();
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.layer;
    layers[key] = !layers[key];
    if (!Object.values(layers).some(Boolean)) layers.joints = true;
    updateLayers();
  }));
  onion.addEventListener('click', () => {
    showTrail = !showTrail;
    manualSample = -Infinity;
    history.length = 0;
    updateLayers();
  });
  function setPaused(next) {
    paused = next;
    if (!paused) history.length = 0;
    manualSample = -Infinity;
    syncPlayback();
  }
  pause.addEventListener('click', () => setPaused(!paused));
  hero.querySelector('#restore').addEventListener('click', reset);
  motion.addEventListener('change', event => setPaused(event.matches));
  document.addEventListener('visibilitychange', syncPlayback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }).observe(canvas);
  new ResizeObserver(layout).observe(canvas);
  window.addEventListener('resize', layout);
  layout();
  syncPlayback();
})();
