/* Self-contained animation lab. The original three games share a local canvas kit. */
(() => {
  'use strict';
  const lab = document.getElementById('lab');
  if (!lab) return;
  const one = (selector, scope = lab) => scope.querySelector(selector);
  const all = (selector, scope = lab) => [...scope.querySelectorAll(selector)];
  const turkish = () => document.documentElement.lang === 'tr';
  const t = (en, tr) => turkish() ? tr : en;
  const textFor = t;
  const pair = (en, tr) => `<span data-lab-en="${en}" data-lab-tr="${tr}">${t(en, tr)}</span>`;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const pad = n => String(n).padStart(2, '0');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const games = {};
  const languages = [];
  const localize = () => {
    all('[data-lab-en]').forEach(el => { el.textContent = t(el.dataset.labEn, el.dataset.labTr); });
    all('[data-en-label]').forEach(el => {
      el.setAttribute('aria-label', t(el.dataset.enLabel, el.dataset.trLabel));
    });
    languages.forEach(fn => fn());
  };

  // Keep hidden games paused. A single clock controls both the game and its audio.
  function loop(el, frame, onPause, onResume) {
    let tickId = 0, active = false, last = 0, visible = false;
    function tick(now) {
      if (!active) return;
      if (el.clientHeight && el.clientWidth) frame(clamp((now - last) / 1000, 0, .05), now);
      last = now;
      if (active) tickId = requestAnimationFrame(tick);
    }
    function sync() {
      const shouldRun = visible && !document.hidden && !el.closest('[hidden]') && !document.querySelector('dialog[open]');
      if (active === shouldRun) return;
      active = shouldRun;
      if (active) {
        onResume?.();
        last = performance.now();
        tickId = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(tickId);
        onPause?.();
      }
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(el);
    document.addEventListener('visibilitychange', sync);
    lab.addEventListener('lab-panel-change', sync);
    document.querySelectorAll('dialog').forEach(dialog =>
      new MutationObserver(sync).observe(dialog, { attributes: true, attributeFilter: ['open'] })
    );
    return { get visible() { return active; } };
  }

  function fit(canvas) {
    const ctx = canvas.getContext('2d');
    const box = { W: 0, H: 0, ctx };
    box.check = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || (w === box.W && h === box.H && dpr === box.dpr)) return;
      box.W = w;
      box.H = h;
      box.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    box.check();
    return box;
  }
  const kit = {
    clamp, lerp, fit, loop,
    wrap: a => Math.atan2(Math.sin(a), Math.cos(a)),
    rand: (a, b) => a + Math.random() * (b - a),
    store: {
      get(key) { try { return localStorage.getItem(key); } catch { return null; } },
      set(key, value) { try { localStorage.setItem(key, value); } catch {} }
    }
  };

  const demos = [
    ['graph', 'Graph Editor', 'Eğri editörü',
      'Drag the orange handles to change the timing, or scrub through the 24 frames.',
      'Zamanlamayı değiştirmek için turuncu noktaları sürükle. Alttaki çubukla 24 kareyi tek tek inceleyebilirsin.',
      '<path d="M3 20C14 20 8 4 21 4M3 20h7M21 4h-6"/><circle cx="11" cy="20" r="1.5"/><circle cx="14" cy="4" r="1.5"/>'],
    ['pose', 'Pose Match', 'Pozu eşleştir',
      'Drag the joints to match the blue pose. After five poses, watch your keyframes play back.',
      'Mavi pozu yakalamak için eklemleri sürükle. Beş pozun sonunda kendi animasyonunu izle.',
      '<circle cx="12" cy="4" r="2"/><path d="m3 7 9 3 9-3m-9 3v5m-6 6 6-6 6 6"/>'],
    ['rig', 'Fix the Rig', 'Rigi düzelt',
      'Fix three issues against the clock. Start with the knee, then repair the hierarchy and skin weights.',
      'Süreye karşı üç sorunu çöz. Önce dizi, sonra hiyerarşiyi ve eklem ağırlıklarını düzelt.',
      '<circle cx="7" cy="17" r="4"/><circle cx="17" cy="5" r="2.5"/><path d="m4 14 11-10m-5 16 9-13M7 17h.01"/>'],
    ['beat', 'Key the Beat', 'Ritmi yakala',
      'Tap when a diamond crosses the blue line. With the game in focus, use Space or K.',
      'Turuncu kare mavi çizgiyi geçtiğinde dokun. Oyun alanı seçiliyken Boşluk veya K tuşunu da kullanabilirsin.',
      '<path d="M4 9v6m4-9v12m4-15v18m4-14v10m4-8v6"/>']
  ];
  const presets = [
    ['Linear', 'Doğrusal', 0, 0, 1, 1],
    ['Ease in', 'Hızlan', .55, 0, 1, .45],
    ['Ease out', 'Yavaşla', 0, .55, .45, 1],
    ['Ease in-out', 'Yumuşak geçiş', .65, 0, .35, 1],
    ['Overshoot', 'Aşım', .34, 1.4, .64, 1],
    ['Anticipate', 'Hazırlık', .6, -.28, .735, .045]
  ];
  const startPaused = reduced.matches;
  const drawing = `
    <div class="lab-editor">
      <div class="lab-graph">
        <div class="lab-bar"><span>translateX</span><code id="geCode"></code></div>
        <svg id="geSvg" viewBox="-20 -60 340 279" data-en-label="Motion curve. Adjust the handles by dragging or using arrow keys." data-tr-label="Hareket eğrisi. Noktaları sürükleyerek veya yön tuşlarıyla ayarla.">
          <g id="geGrid"></g>
          <path id="geTime"/><path id="geCurve"/><g id="geTicks"></g>
          <path class="ge-tangents" id="geTans"/>
          <path class="ge-key" d="M0 138l6 6-6 6-6-6ZM300 2l6 6-6 6-6-6Z"/>
          <circle id="geHead" r="4"/>
          <circle id="geH1" class="ge-handle" r="7" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="1" data-en-label="First control point" data-tr-label="İlk kontrol noktası"/>
          <circle id="geH2" class="ge-handle" r="7" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="1" data-en-label="Second control point" data-tr-label="İkinci kontrol noktası"/>
        </svg>
        <div class="lab-presets" role="group" data-en-label="Curve presets" data-tr-label="Eğri ayarları">
          ${presets.map(([en,tr,...args],i)=>`<button type="button" class="chip" data-preset="${args.join(',')}" aria-pressed="${i===3}">${pair(en,tr)}</button>`).join('')}
        </div>
      </div>
      <div class="lab-monitor">
        <div class="lab-bar"><span>${pair('Preview','Ön izleme')}</span><span>24 FPS</span></div>
        <div class="lab-preview">
          <canvas id="geCanvas" data-en-label="Ball moving along the selected curve" data-tr-label="Seçilen eğriye göre hareket eden top"></canvas>
        </div>
        <div class="lab-transport">
          <button type="button" class="lab-play" id="gePlay">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path class="go" d="M5 3v14l12-7z"/><path class="stop" d="M4 3h4v14H4Zm8 0h4v14h-4Z"/></svg>
          </button>
          <input id="geScrub" data-en-label="Animation frame" data-tr-label="Animasyon karesi" type="range" min="0" max="24" value="0">
          <span class="mono"><b id="geFrame">00</b> / 24</span>
        </div>
        <div class="lab-options" role="group" data-en-label="Preview options" data-tr-label="Ön izleme ayarları">
          <button type="button" data-opt="onion" aria-pressed="true">${pair('Onion skin','İzler')}</button>
          <button type="button" data-opt="squash" aria-pressed="true">${pair('Squash &amp; stretch','Esneme')}</button>
          <button type="button" data-opt="arc" aria-pressed="true">${pair('Arc','Yay')}</button>
        </div>
      </div>
    </div>`;

  lab.innerHTML = `
    <div class="lab-tabs" role="tablist" data-en-label="Animation exercises" data-tr-label="Animasyon alıştırmaları">
      ${demos.map(([id,en,tr,,,icon],i)=>`
        <button type="button" role="tab" aria-selected="${i===0}" tabindex="${i===0?0:-1}" id="lab-tab-${id}" aria-controls="lab-${id}">
          <svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg>${pair(en,tr)}
        </button>`).join('')}
    </div>
    ${demos.map(([id,,,en,tr],i)=>`
      <div role="tabpanel" id="lab-${id}" aria-labelledby="lab-tab-${id}" ${i ? 'hidden' : ''}>
        <p class="lab-intro">${pair(en,tr)}</p>
        ${i ? '<div class="game-slot"></div>' : drawing}
      </div>`).join('')}`;

  function graphEditor() {
    const svg = one('#geSvg');
    const preview = one('#geCanvas'), box = fit(preview);
    const controls = [one('#geH1'),one('#geH2')];
    const opts = {onion:true, squash:true, arc:true};
    const presetsUI = all('[data-preset]');
    const scrub = one('#geScrub'), play = one('#gePlay');
    const x = f => f * 300, y = v => 144 - v * 136;
    let points = presets[3].slice(2);
    let playing = !startPaused, frame = startPaused ? 12 : 0;
    let backwards = false, waiting = 0, presetTransition = 0;
    let showFrame = true, samples = [];
    const path = (selector,d) => one(selector).setAttribute('d', d);
    const position = (node,cx,cy) => {
      node.setAttribute('cx', cx);
      node.setAttribute('cy', cy);
    };
    one('#geGrid').innerHTML =
      Array.from({length:13},(_,i)=>`<path d="M${i*25} -50V190"/>${i%2 ? '' : `<text x="${i*25}" y="201">${i*2}</text>`}`).join('') +
      Array.from({length:7},(_,i)=>`<path class="${i===1||i===5?'axis':''}" d="M0 ${y((i-1)/4)}h300"/>`).join('');
    one('#geTicks').innerHTML = '<circle r="1.5"/>'.repeat(25);
    const ticks = all('#geTicks circle');
    const bezier = (a,b,k) => 3*(1-k)*(1-k)*k*a + 3*(1-k)*k*k*b + k*k*k;
    function value(time) {
      if (time <= 0 || time >= 1) return clamp(time,0,1);
      // Horizontal distance encodes elapsed time. Invert the x component first.
      let lo=0, hi=1;
      for (let i=0; i<18; i++) {
        const mid = (lo+hi)/2;
        if (bezier(points[0], points[2], mid)<time) lo=mid;
        else hi=mid;
      }
      return bezier(points[1], points[3], (lo+hi)/2);
    }
    function drawCurve() {
      const [a,b,c,d] = points;
      path('#geCurve', `M0 144C${x(a)} ${y(b)} ${x(c)} ${y(d)} 300 8`);
      path('#geTans', `M0 144L${x(a)} ${y(b)}M300 8L${x(c)} ${y(d)}`);
      controls.forEach((node,i)=>{
        const u = points[2*i], v = points[2*i+1];
        position(node, x(u), y(v));
        node.setAttribute('aria-valuenow',u.toFixed(2));
        node.setAttribute('aria-valuetext',`X ${u.toFixed(2)}, Y ${v.toFixed(2)}`);
      });
      samples = ticks.map((node,i)=>{
        const v = value(i / 24);
        position(node,x(i/24),y(v));
        return v;
      });
      one('#geCode').textContent = 'cubic-bezier(' + points.map(n=>Number(n.toFixed(3))).join(', ') + ')';
      showFrame = true;
    }
    function edit(i,u,v) {
      cancelAnimationFrame(presetTransition);
      points[2*i]=clamp(u,0,1);
      points[2*i+1]=clamp(v,-.36,1.43);
      presetsUI.forEach(b=>b.setAttribute('aria-pressed','false'));
      drawCurve();
    }
    controls.forEach((node,i)=>{
      node.addEventListener('pointerdown',e=>{
        e.preventDefault();
        node.setPointerCapture(e.pointerId);
        node.focus({preventScroll:true});
      });
      node.addEventListener('pointermove',e=>{
        if (!node.hasPointerCapture(e.pointerId)) return;
        const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        edit(i,p.x/300,(144-p.y)/136);
      });
      node.addEventListener('keydown',e=>{
        const step = e.shiftKey ? .1 : .02;
        const delta = {ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[e.key];
        if (!delta) return;
        e.preventDefault();
        e.stopPropagation();
        edit(i,points[i*2]+delta[0],points[i*2+1]+delta[1]);
      });
    });
    presetsUI.forEach((button,i)=>button.addEventListener('click',()=>{
      cancelAnimationFrame(presetTransition);
      const from = [...points], target = presets[i].slice(2);
      const started = performance.now();
      presetsUI.forEach(b=>b.setAttribute('aria-pressed',b===button));
      function tick(now) {
        const k = reduced.matches ? 1 : clamp((now-started)/260,0,1);
        points = target.map((v,j)=>lerp(from[j],v,1-(1-k)**3));
        drawCurve();
        if (k<1) presetTransition=requestAnimationFrame(tick);
      }
      tick(started);
    }));
    all('[data-opt]').forEach(button=>button.addEventListener('click',()=>{
      const key = button.dataset.opt;
      opts[key] = !opts[key];
      button.setAttribute('aria-pressed',opts[key]);
      showFrame = true;
    }));
    function syncButtons() {
      play.dataset.playing = String(playing);
      play.setAttribute('aria-label',playing ? t('Pause','Duraklat') : t('Play','Oynat'));
    }
    languages.push(syncButtons);
    play.addEventListener('click',()=>{
      playing = !playing;
      waiting=0;
      syncButtons();
    });
    scrub.addEventListener('input',()=>{
      frame = Number(scrub.value);
      playing=false;
      waiting=0;
      backwards=frame===24;
      showFrame=true;
      syncButtons();
    });
    reduced.addEventListener('change',()=>{
      if (reduced.matches) { playing=false; syncButtons(); }
    });
    function render() {
      box.check();
      const {W,H,ctx} = box;
      if (!W || !H) return;
      const u=frame/24, v=value(u);
      const floor=H*.81, radius=Math.min(H*.105,W*.051,34);
      const loc = n => [W*(.16+.68*n), floor-radius-(opts.arc ? 4*clamp(n,0,1)*(1-clamp(n,0,1))*H*.45 : 0)];
      const [px,py] = loc(v);
      const [prevX,prevY] = loc(value(u-1/96)), [nextX,nextY] = loc(value(u+1/96));
      const lift = clamp((floor-radius-py)/(.45*H),0,1);
      const speed = Math.hypot(nextX-prevX,nextY-prevY) / W;
      const stretch = opts.squash ? clamp(speed*3.2,0,.43)*Math.sin(Math.PI*u) : 0;
      const angle = Math.atan2(nextY-prevY, nextX-prevX);

      const shown = Math.round(frame);
      one('#geFrame').textContent = pad(shown);
      if (Number(scrub.value)!==shown) scrub.value=shown;
      position(one('#geHead'),x(u),y(v));
      path('#geTime',`M${x(u)} -50V190`);

      ctx.clearRect(0,0,W,H);
      ctx.fillStyle='rgba(255,255,255,.19)';
      ctx.fillRect(W*.05,floor,W*.9,1);
      if (opts.onion) {
        samples.forEach((n,i)=>{
          const [sx,sy]=loc(n);
          ctx.beginPath();
          ctx.arc(sx,sy,radius,0,Math.PI*2);
          ctx.strokeStyle = i===0||i===24 ? '#ff8458' : 'rgba(140,203,252,.35)';
          ctx.lineWidth=1;
          ctx.stroke();
          ctx.fillStyle='rgba(180,202,220,.6)';
          ctx.fillRect(sx,floor+8,1,i%4===0?10:5);
        });
      }
      ctx.save();
      ctx.translate(px,floor);
      ctx.scale(1,.16);
      const s = radius*(1.6-.4*lift);
      const shadow = ctx.createRadialGradient(0,0,0,0,0,s);
      shadow.addColorStop(0,'rgba(0,0,0,.8)');
      shadow.addColorStop(1,'rgba(0,0,0,0)');
      ctx.globalAlpha=1-lift*.5;
      ctx.fillStyle=shadow;
      ctx.fillRect(-s,-s,s*2,s*2);
      ctx.restore();

      ctx.save();
      ctx.translate(px,py+(opts.arc?0:radius*stretch/(1+stretch)));
      ctx.rotate(angle);
      ctx.scale(1+stretch,1/(1+stretch));
      ctx.beginPath();
      ctx.arc(0,0,radius,0,Math.PI*2);
      // Counter-rotate the light direction while the ball changes orientation.
      const light = -2.2-angle;
      const shine = ctx.createRadialGradient(Math.cos(light)*radius*.6,Math.sin(light)*radius*.6,0,0,0,radius);
      shine.addColorStop(0,'#ffe2b2');
      shine.addColorStop(.22,'#ffad63');
      shine.addColorStop(.66,'#ff632e');
      shine.addColorStop(.94,'#bd310e');
      shine.addColorStop(1,'#ff875d');
      ctx.fillStyle=shine;
      ctx.fill();
      ctx.restore();
    }
    drawCurve();
    new ResizeObserver(()=>{showFrame=true;}).observe(preview);
    loop(preview,dt=>{
      if (playing) {
        if (waiting>0) waiting-=dt;
        else {
          frame=clamp(frame+dt*24*(backwards?-1:1),0,24);
          if (frame===24 || frame===0) {
            backwards = frame===24;
            waiting=.28;
          }
          showFrame=true;
        }
      }
      if (showFrame) { showFrame=false; render(); }
    });
  }

  /* Pose Match: drag the limbs (FK) to match the ghost. Five poses, then your
     keys play back as an animation. Mounted on first use. */
  (() => {
    "use strict";
    const K = kit, { clamp, lerp, wrap, store } = K;
    const D = Math.PI / 180;

    // FK hierarchy. at = offset of the joint from its parent's tip (or the root)
    const BONES = {
      spine: { p: null, len: 64, w: 22 },
      neck: { p: "spine", len: 18, w: 8 },
      uArmL: { p: "spine", len: 38, w: 11 }, lArmL: { p: "uArmL", len: 36, w: 9 },
      uArmR: { p: "spine", len: 38, w: 11 }, lArmR: { p: "uArmR", len: 36, w: 9 },
      thighL: { p: null, len: 46, w: 13, at: -5 }, shinL: { p: "thighL", len: 46, w: 11 },
      thighR: { p: null, len: 46, w: 13, at: 5 }, shinR: { p: "thighR", len: 46, w: 11 },
    };
    const EVAL = ["spine", "neck", "uArmL", "lArmL", "uArmR", "lArmR", "thighL", "shinL", "thighR", "shinR"];
    const DRAW = ["thighL", "shinL", "uArmL", "lArmL", "spine", "neck", "thighR", "shinR", "uArmR", "lArmR"];
    const BACK = new Set(["thighL", "shinL", "uArmL", "lArmL"]);

    // world angles in degrees (0 = right, 90 = down)
    const w = (a) => Object.fromEntries(EVAL.map((id, i) => [id, a[i] * D]));
    const REST = w([-90, -90, 100, 95, 80, 85, 95, 92, 85, 88]);
    const POSES = [
      { name: "Wave", a: w([-90, -100, 105, 100, -35, -95, 100, 95, 80, 85]) },
      { name: "Star jump", a: w([-90, -90, -145, -155, -35, -25, 120, 125, 60, 55]) },
      { name: "Run", a: w([-78, -72, 140, 95, 35, -45, 135, 165, 40, 105]) },
      { name: "Punch", a: w([-82, -80, 65, -75, 0, 0, 118, 100, 62, 92]) },
      { name: "Victory", a: w([-95, -105, -125, -110, -55, -70, 100, 88, 80, 92]) },
    ];
    const TIME = 20, PASS = 88;

    const toLocal = (world) => Object.fromEntries(EVAL.map((id) => {
      const p = BONES[id].p; return [id, world[id] - (p ? world[p] : 0)];
    }));
    const toWorld = (local) => {
      const out = {};
      for (const id of EVAL) { const p = BONES[id].p; out[id] = local[id] + (p ? out[p] : 0); }
      return out;
    };
    const match = (local, target) => {
      const wd = toWorld(local);
      let sum = 0;
      for (const id of EVAL) sum += Math.abs(wrap(wd[id] - target[id]));
      return clamp(1 - sum / EVAL.length / (60 * D), 0, 1) * 100;
    };

    function mount(slot) {
      slot.innerHTML = `
        <div class="panel arcade-game">
          <div class="panel__bar"><span>pose_rig</span><span class="mono">${pair("pose","poz")} <b data-r="round">1/5</b> · ${pair("best","rekor")} <span data-r="best">--</span></span></div>
          <canvas data-en-label="Drag the limbs to match the blue pose" data-tr-label="Mavi pozla eşleştirmek için uzuvları sürükle"></canvas>
          <div class="game__bar">
            <div class="seg">
              <button class="chip" data-a="next">${pair("Next pose","Sonraki poz")}</button>
              <button class="chip" data-a="restart">${pair("Restart","Yeniden başla")}</button>
            </div>
            <span class="game__hint mono">${pair("Drag a limb · FK","Bir uzvu sürükle · FK")}</span>
          </div>
        </div>`;
      const cvs = slot.querySelector("canvas"), box = K.fit(cvs);
      const $r = (k) => slot.querySelector(`[data-r="${k}"]`);
      let best = +(store.get("oe-v5-pose-best") || 0);
      $r("best").textContent = best ? best + "%" : "--";

      let state = "intro", round = 0, timer = TIME, hitT = 0, t = 0, pct = 0, results = [], keys = [], newBest = false;
      let local = toLocal(REST), drag = null, hover = null, lastPct = 0;

      const U = () => box.H / 360;
      const rootPos = () => ({ x: box.W * 0.5, y: box.H * 0.6 });

      function joints(loc) {
        const u = U(), r = rootPos(), wd = toWorld(loc), J = {};
        for (const id of EVAL) {
          const b = BONES[id];
          const s = b.p ? { x: J[b.p].ex, y: J[b.p].ey } : { x: r.x + (b.at || 0) * u, y: r.y };
          J[id] = { sx: s.x, sy: s.y, ex: s.x + Math.cos(wd[id]) * b.len * u, ey: s.y + Math.sin(wd[id]) * b.len * u, a: wd[id] };
        }
        return J;
      }

      function drawRig(J, mode) {
        const { ctx } = box, u = U();
        ctx.lineCap = "round";
        for (const id of DRAW) {
          const j = J[id], b = BONES[id];
          ctx.beginPath(); ctx.moveTo(j.sx, j.sy); ctx.lineTo(j.ex, j.ey);
          if (mode === "ghost") { ctx.strokeStyle = "rgba(111,195,255,.28)"; ctx.lineWidth = b.w * u + 8 * u; }
          else if (mode === "onion") { ctx.strokeStyle = "rgba(111,195,255,.12)"; ctx.lineWidth = b.w * u; }
          else { ctx.strokeStyle = id === hover || id === drag ? "#f4d35e" : BACK.has(id) ? "#b8461b" : id === "spine" ? "#ff7d45" : "#ff6a35"; ctx.lineWidth = b.w * u; }
          ctx.stroke();
          if (id === "neck") {
            ctx.beginPath(); ctx.arc(j.ex + Math.cos(j.a) * 13 * u, j.ey + Math.sin(j.a) * 13 * u, (mode === "ghost" ? 19 : 15) * u, 0, Math.PI * 2);
            ctx.fillStyle = mode === "ghost" ? "rgba(111,195,255,.28)" : mode === "onion" ? "rgba(111,195,255,.12)" : drag === "neck" || hover === "neck" ? "#f4d35e" : "#ff7d45";
            ctx.fill();
          }
        }
        if (mode === "solid") { // joints on top, like a rig in the viewport
          for (const id of EVAL) {
            const j = J[id];
            ctx.beginPath(); ctx.arc(j.sx, j.sy, 3.5 * u, 0, Math.PI * 2);
            ctx.fillStyle = "#0d0d0f"; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = "#6fc3ff"; ctx.stroke();
          }
        }
      }

      function pick(x, y) {
        const J = joints(local), u = U();
        let bestId = null, bestD = Infinity;
        for (const id of DRAW.slice().reverse()) {
          const j = J[id];
          let ex = j.ex, ey = j.ey;
          if (id === "neck") { ex += Math.cos(j.a) * 26 * u; ey += Math.sin(j.a) * 26 * u; }
          const dx = ex - j.sx, dy = ey - j.sy, l2 = dx * dx + dy * dy || 1;
          const k = clamp(((x - j.sx) * dx + (y - j.sy) * dy) / l2, 0, 1);
          const d = Math.hypot(x - (j.sx + dx * k), y - (j.sy + dy * k)) - BONES[id].w * u / 2;
          // prefer the far end of a bone so grabbing a hand doesn't grab the upper arm
          const score = d - k * 4;
          if (d < 18 && score < bestD) { bestD = score; bestId = id; }
        }
        return bestId;
      }

      const xy = (e) => { const r = cvs.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

      function start() {
        state = "play"; round = 0; timer = TIME; results = []; keys = []; newBest = false; local = toLocal(REST);
        $r("round").textContent = "1/5";
      }
      function accept() {
        pct = match(local, POSES[round].a);
        drag = null;
        results.push(Math.round(pct)); keys.push({ ...local });
        state = "hit"; hitT = 0.9;
      }
      function next() {
        round++;
        if (round >= POSES.length) {
          state = "end"; t = 0;
          const avg = Math.round(results.reduce((a, b) => a + b, 0) / results.length);
          if (avg > best) { best = avg; newBest = true; store.set("oe-v5-pose-best", best); $r("best").textContent = best + "%"; }
          return;
        }
        state = "play"; timer = TIME;
        $r("round").textContent = `${round + 1}/5`;
      }

      cvs.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (state === "intro" || state === "end") { start(); return; }
        if (state !== "play") return;
        const p = xy(e); drag = pick(p.x, p.y);
        if (drag) { try { cvs.setPointerCapture(e.pointerId); } catch { /* synthetic */ } }
      });
      cvs.addEventListener("pointermove", (e) => {
        const p = xy(e);
        if (!drag) { hover = state === "play" ? pick(p.x, p.y) : null; cvs.style.cursor = hover ? "grab" : "pointer"; return; }
        const J = joints(local), j = J[drag], par = BONES[drag].p;
        const want = Math.atan2(p.y - j.sy, p.x - j.sx);
        const parentWorld = par ? toWorld(local)[par] : 0;
        local[drag] = wrap(want - parentWorld);
      });
      const up = () => {
        if (drag && state === "play" && match(local, POSES[round].a) >= PASS) accept();
        drag = null;
      };
      cvs.addEventListener("pointerup", up);
      cvs.addEventListener("pointercancel", up);
      cvs.addEventListener("pointerleave", () => { if (!drag) hover = null; });
      slot.querySelector('[data-a="next"]').addEventListener("click", () => { if (state === "play") accept(); else if (state !== "hit") start(); });
      slot.querySelector('[data-a="restart"]').addEventListener("click", start);

      const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

      function frame(dt) {
        box.check();
        t += dt;
        const { ctx, W, H } = box, u = U();
        if (state === "play") {
          timer -= dt;
          pct = match(local, POSES[round].a);
          if (timer <= 0) { timer = 0; accept(); }
        } else if (state === "hit") {
          hitT -= dt; if (hitT <= 0) next();
        }

        ctx.clearRect(0, 0, W, H);
        // floor + grid
        ctx.strokeStyle = "rgba(255,255,255,.04)"; ctx.lineWidth = 1;
        for (let x = (W / 2) % (40 * u); x < W; x += 40 * u) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        const r = rootPos(), floor = r.y + 94 * u;
        ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(W, floor); ctx.stroke();

        let shown = local;
        if (state === "end") { // play back the player's keys, pose to pose
          const seq = [toLocal(REST), ...keys], seg = 0.55, hold = 0.22, per = seg + hold;
          const T = t % (per * seq.length), i = Math.floor(T / per), f = clamp((T - i * per) / seg, 0, 1);
          const a = seq[i], b = seq[(i + 1) % seq.length];
          shown = Object.fromEntries(EVAL.map((id) => [id, a[id] + wrap(b[id] - a[id]) * ease(f)]));
          keys.forEach((k) => drawRig(joints(k), "onion"));
        } else {
          const target = POSES[Math.min(round, POSES.length - 1)].a;
          drawRig(joints(toLocal(target)), "ghost");
        }
        drawRig(joints(shown), "solid");

        // HUD
        ctx.textAlign = "left"; ctx.fillStyle = "rgba(255,255,255,.45)";
        ctx.font = `500 ${Math.max(10, 11 * u)}px 'Consolas', monospace`;
        if (state === "play" || state === "hit") {
          ctx.fillText(`${textFor("pose","poz")} ${round + 1}/5 · ${textFor(POSES[round].name,["Selam","Yıldız","Koşu","Yumruk","Zafer"][round])}`, 14 * u, 22 * u);
          // match meter
          const shownPct = state === "hit" ? results[results.length - 1] : pct;
          lastPct = lerp(lastPct, shownPct, 0.25);
          ctx.textAlign = "right";
          ctx.fillStyle = lastPct >= PASS ? "#5fd68a" : lastPct > 60 ? "#f4d35e" : "#ff6a35";
          ctx.font = `700 ${30 * u}px 'DM Sans', sans-serif`;
          ctx.fillText(Math.round(lastPct) + "%", W - 14 * u, 40 * u);
          ctx.font = `500 ${Math.max(10, 10 * u)}px 'Consolas', monospace`; ctx.fillStyle = "rgba(255,255,255,.45)";
          ctx.fillText(textFor(`match · ${PASS}% to pass`, `hedef · %${PASS}`), W - 14 * u, 56 * u);
          // timer bar
          ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(0, H - 4 * u, W, 4 * u);
          ctx.fillStyle = timer < 5 ? "#ff6a35" : "#6fc3ff"; ctx.fillRect(0, H - 4 * u, W * (timer / TIME), 4 * u);
        }
        ctx.textAlign = "center";
        const title = (big, small, small2) => {
          ctx.fillStyle = "#ece8e1"; ctx.font = `700 ${28 * u}px 'DM Sans', sans-serif`;
          ctx.fillText(big, W / 2, H * 0.14);
          ctx.font = `500 ${Math.max(11, 11 * u)}px 'Consolas', monospace`;
          if (small) { ctx.fillStyle = "rgba(236,232,225,.65)"; ctx.fillText(small, W / 2, H * 0.14 + 22 * u,W*.92); }
          if (small2) { ctx.fillStyle = "#ff6a35"; ctx.fillText(small2, W / 2, H * 0.14 + 40 * u); }
        };
        if (state === "intro") title(textFor("Pose Match","Pozu eşleştir"), textFor("5 poses · 20 s per pose","5 poz · poz başına 20 sn"), textFor("click to start","başlamak için dokun"));
        else if (state === "hit") {
          const last = results[results.length - 1];
          ctx.fillStyle = last >= PASS ? "#5fd68a" : "#f4d35e"; ctx.font = `700 ${26 * u}px 'DM Sans', sans-serif`;
          ctx.fillText(last >= PASS ? textFor("Nailed it!","Tam isabet!") : last >= 60 ? textFor("Close enough","Çok yakın") : textFor("Pose saved","Poz kaydedildi"), W / 2, H * 0.14);
        } else if (state === "end") {
          const avg = Math.round(results.reduce((a, b) => a + b, 0) / results.length);
          title(textFor("Your animation","Animasyonun"), `${keys.length} ${textFor("keys · average match","kare · ortalama")} ${avg}%${newBest ? textFor(" · new best!"," · yeni rekor!") : ""}`, textFor("click to play again","yeniden oyna"));
        }
      }
      K.loop(cvs, frame);
    }

    games.pose = { mount };
  })();

  /* Fix the Rig: three broken rigs against the clock.
     1 · pole vector (2-bone IK knee flips)   2 · hierarchy (reparent, like P in Maya)
     3 · skin weights (linear blend skinning falloff at the elbow)
     Mounted on first use. */
  (() => {
    "use strict";
    const K = kit, { clamp, lerp, store } = K;
    const D = Math.PI / 180;

    // rigid 2D transforms {x, y, a}
    const compose = (P, L) => ({ x: P.x + Math.cos(P.a) * L.x - Math.sin(P.a) * L.y, y: P.y + Math.sin(P.a) * L.x + Math.cos(P.a) * L.y, a: P.a + L.a });
    const relative = (P, Wt) => { const dx = Wt.x - P.x, dy = Wt.y - P.y, c = Math.cos(P.a), s = Math.sin(P.a); return { x: c * dx + s * dy, y: -s * dx + c * dy, a: Wt.a - P.a }; };

    function mount(slot) {
      slot.innerHTML = `
        <div class="panel arcade-game">
          <div class="panel__bar"><span>broken_rig</span><span class="mono">${pair("level","bölüm")} <b data-r="lvl">1/3</b> · <span data-r="time">00.0</span>s · ${pair("best","rekor")} <span data-r="best">--</span></span></div>
          <canvas data-en-label="Three rigging puzzles" data-tr-label="Üç rig bulmacası"></canvas>
          <div class="game__bar">
            <label class="range" data-r="slider" hidden>${pair("Falloff","Etki alanı")} <input type="range" min="0" max="80" value="0" data-en-label="Skin weight falloff at the elbow" data-tr-label="Dirsek ağırlıklarının etki alanı"> <span data-r="fval">0</span></label>
            <div class="seg"><button class="chip" data-a="restart">${pair("Restart","Yeniden başla")}</button></div>
            <span class="game__hint mono" data-r="hint"></span>
          </div>
        </div>`;
      const cvs = slot.querySelector("canvas"), box = K.fit(cvs);
      const $r = (k) => slot.querySelector(`[data-r="${k}"]`);
      const slider = $r("slider").querySelector("input");
      let best = +(store.get("oe-v5-rig-best") || 0);
      $r("best").textContent = best ? best.toFixed(1) + "s" : "--";

      let state = "intro", level = 0, time = 0, t = 0, winT = 0, okT = 0, newBest = false;
      const U = () => box.H / 360;
      const xy = (e) => { const r = cvs.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

      /* ---------- level 1: pole vector ---------- */
      const L1 = { pole: null, drag: false };
      function l1Setup() { L1.pole = { x: -115, y: 105 }; L1.drag = false; } // in u, relative to the hip
      function l1Solve() {
        const u = U(), hip = { x: box.W * 0.5, y: box.H * 0.24 }, len = 95 * u;
        const ph = t * 2.4;
        const foot = { x: hip.x + Math.cos(ph) * 55 * u, y: hip.y + 175 * u - Math.max(0, Math.sin(ph)) * 35 * u };
        const dx = foot.x - hip.x, dy = foot.y - hip.y, d = Math.min(Math.hypot(dx, dy), len * 2 - 0.01);
        const base = Math.atan2(dy, dx), a = Math.acos(clamp(d / (2 * len), -1, 1));
        const pole = { x: hip.x + L1.pole.x * u, y: hip.y + L1.pole.y * u };
        const c = [base + a, base - a].map((ang) => ({ x: hip.x + Math.cos(ang) * len, y: hip.y + Math.sin(ang) * len }));
        const knee = Math.hypot(c[0].x - pole.x, c[0].y - pole.y) < Math.hypot(c[1].x - pole.x, c[1].y - pole.y) ? c[0] : c[1];
        const forward = dx * (knee.y - hip.y) - dy * (knee.x - hip.x) < 0; // knee on the toe side
        return { hip, foot, knee, pole, forward, u };
      }
      function l1Frame(dt) {
        const { ctx, W } = box, s = l1Solve(), u = s.u;
        okT = s.forward ? okT + dt : 0;
        // body
        ctx.fillStyle = "#2a2a32"; roundRect(ctx, s.hip.x - 30 * u, s.hip.y - 90 * u, 60 * u, 96 * u, 16 * u); ctx.fill();
        // leg
        ctx.lineCap = "round"; ctx.strokeStyle = "#ff6a35"; ctx.lineWidth = 20 * u;
        ctx.beginPath(); ctx.moveTo(s.hip.x, s.hip.y); ctx.lineTo(s.knee.x, s.knee.y); ctx.lineTo(s.foot.x, s.foot.y); ctx.stroke();
        ctx.fillStyle = "#ff6a35"; ctx.beginPath(); // foot points to the right = "forward"
        ctx.moveTo(s.foot.x - 10 * u, s.foot.y - 8 * u); ctx.lineTo(s.foot.x + 38 * u, s.foot.y + 6 * u); ctx.lineTo(s.foot.x + 36 * u, s.foot.y + 12 * u); ctx.lineTo(s.foot.x - 12 * u, s.foot.y + 12 * u); ctx.closePath(); ctx.fill();
        // floor
        ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, s.hip.y + 187 * u); ctx.lineTo(W, s.hip.y + 187 * u); ctx.stroke();
        // rig overlay
        ctx.setLineDash([4, 5]); ctx.strokeStyle = "rgba(244,211,94,.7)";
        ctx.beginPath(); ctx.moveTo(s.knee.x, s.knee.y); ctx.lineTo(s.pole.x, s.pole.y); ctx.stroke(); ctx.setLineDash([]);
        joint(ctx, s.hip, 5 * u, "#6fc3ff"); joint(ctx, s.foot, 5 * u, "#6fc3ff");
        joint(ctx, s.knee, 7 * u, s.forward ? "#5fd68a" : "#ff4d4d");
        diamond(ctx, s.pole.x, s.pole.y, 11 * u); ctx.fillStyle = L1.drag ? "#fff" : "#f4d35e"; ctx.fill();
        label(ctx, "pole_ctrl", s.pole.x + 16 * u, s.pole.y + 4 * u, "#f4d35e");
        label(ctx, textFor("toes →","uç →"), s.foot.x + 44 * u, s.foot.y + 12 * u, "rgba(255,255,255,.5)");
        bar(ctx, s.forward ? `${textFor("knee forward · hold","diz önde · bekle")} ${Math.max(0, 1.6 - okT).toFixed(1)}s` : textFor("knee is bending backwards","diz geriye bükülüyor"), s.forward ? "#5fd68a" : "#ff4d4d");
        if (okT >= 1.6) win();
      }

      /* ---------- level 2: hierarchy ---------- */
      const NODES = ["shoulder", "upperArm", "foreArm", "hand", "prop"];
      const CORRECT = { upperArm: "shoulder", foreArm: "upperArm", hand: "foreArm", prop: "hand" };
      const NAMES = { shoulder: "shoulder_jnt", upperArm: "upperArm_jnt", foreArm: "foreArm_jnt", hand: "hand_jnt", prop: "prop_geo" };
      const L2 = { parent: {}, sel: null, rows: [], msg: "", msgT: 0 };
      function l2Setup() { L2.parent = { upperArm: "shoulder", foreArm: "shoulder", hand: "upperArm", prop: "shoulder" }; L2.sel = null; L2.msg = ""; }
      function l2World() {
        const u = U();
        const restLocal = { shoulder: { x: box.W * 0.62, y: box.H * 0.3, a: 0.95 }, upperArm: { x: 0, y: 0, a: 0 }, foreArm: { x: 82 * u, y: 0, a: 0.35 }, hand: { x: 72 * u, y: 0, a: 0 }, prop: { x: 16 * u, y: 0, a: -1.45 } };
        const rest = {};
        for (const n of NODES) rest[n] = n === "shoulder" ? restLocal.shoulder : compose(rest[CORRECT[n]], restLocal[n]);
        const anim = { shoulder: 0, upperArm: Math.sin(t * 1.6) * 0.7, foreArm: (Math.sin(t * 1.6 + 1) + 1) * 0.55, hand: Math.sin(t * 3) * 0.25, prop: 0 };
        const world = {};
        const get = (n) => {
          if (world[n]) return world[n];
          if (n === "shoulder") return (world[n] = rest.shoulder);
          const p = L2.parent[n], off = relative(rest[p], rest[n]);
          return (world[n] = compose(get(p), { x: off.x, y: off.y, a: off.a + anim[n] }));
        };
        NODES.forEach(get);
        return { world, u };
      }
      const depthFirst = () => {
        const out = [];
        const walk = (n, d) => { out.push({ n, d }); NODES.filter((c) => L2.parent[c] === n).forEach((c) => walk(c, d + 1)); };
        walk("shoulder", 0);
        return out;
      };
      const broken = () => Object.keys(CORRECT).filter((n) => L2.parent[n] !== CORRECT[n]).length;
      function l2Click(p) {
        const { world, u } = l2World();
        let hit = null;
        for (const r of L2.rows) if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) hit = r.n;
        if (!hit) { // or click the part in the viewport
          let bestD = 26 * u;
          for (const n of NODES) {
            const wt = world[n], len = { shoulder: 0, upperArm: 82, foreArm: 72, hand: 16, prop: 90 }[n] * u;
            for (let k = 0; k <= 1; k += 0.25) {
              const d = Math.hypot(p.x - (wt.x + Math.cos(wt.a) * len * k), p.y - (wt.y + Math.sin(wt.a) * len * k));
              if (d < bestD) { bestD = d; hit = n; }
            }
          }
        }
        if (!hit) { L2.sel = null; return; }
        if (!L2.sel) { if (hit !== "shoulder") L2.sel = hit; else say(textFor("shoulder_jnt is the root","shoulder_jnt sabit kalır")); return; }
        if (hit === L2.sel) { L2.sel = null; return; }
        // no cycles: the new parent can't be a descendant of the child
        let a = hit; while (a && a !== "shoulder") { if (a === L2.sel) { say(textFor("that would make a cycle","bu bağlantı döngü oluşturur")); L2.sel = null; return; } a = L2.parent[a]; }
        L2.parent[L2.sel] = hit;
        say(`${NAMES[L2.sel]} → ${NAMES[hit]}`);
        L2.sel = null;
      }
      const say = (m) => { L2.msg = m; L2.msgT = 2; };
      function l2Frame(dt) {
        const { ctx, W, H } = box, { world, u } = l2World();
        L2.msgT -= dt;
        // torso
        const sh = world.shoulder;
        ctx.fillStyle = "#2a2a32"; roundRect(ctx, sh.x - 46 * u, sh.y - 30 * u, 60 * u, 150 * u, 20 * u); ctx.fill();
        ctx.beginPath(); ctx.arc(sh.x - 16 * u, sh.y - 58 * u, 24 * u, 0, Math.PI * 2); ctx.fill();
        // parts, each drawn in its own space so a bad parent shows up as a detached piece
        const limb = (n, len, wdt, color) => {
          const wt = world[n]; ctx.save(); ctx.translate(wt.x, wt.y); ctx.rotate(wt.a);
          ctx.fillStyle = color; roundRect(ctx, -wdt / 2, -wdt / 2, len + wdt, wdt, wdt / 2); ctx.fill(); ctx.restore();
        };
        const sw = world.prop; ctx.save(); ctx.translate(sw.x, sw.y); ctx.rotate(sw.a);
        ctx.fillStyle = "#b9c3cc"; roundRect(ctx, -5*u,-4*u,80*u,8*u,4*u); ctx.fill();
        ctx.fillStyle = "#f4d35e"; ctx.beginPath(); ctx.arc(75*u,0,16*u,0,Math.PI*2); ctx.fill(); ctx.restore();
        limb("upperArm", 82 * u, 22 * u, "#ff6a35"); limb("foreArm", 72 * u, 18 * u, "#ff7d45"); limb("hand", 16 * u, 18 * u, "#ffb08d");
        for (const n of NODES) {
          const bad = CORRECT[n] && L2.parent[n] !== CORRECT[n];
          joint(ctx, world[n], (L2.sel === n ? 8 : 5) * u, L2.sel === n ? "#f4d35e" : bad ? "#ff4d4d" : "#6fc3ff");
        }
        // outliner
        const x0 = 12 * u, y0 = 44 * u, rh = 24 * u, wOut = Math.min(W * 0.34, 210 * u);
        ctx.fillStyle = "rgba(22,22,26,.92)"; roundRect(ctx, x0, y0 - 26 * u, wOut, rh * 5 + 34 * u, 8 * u); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.08)"; ctx.stroke();
        label(ctx, "Outliner", x0 + 10 * u, y0 - 9 * u, "rgba(255,255,255,.45)");
        L2.rows = depthFirst().map((r, i) => ({ ...r, x: x0 + 4 * u, y: y0 + i * rh, w: wOut - 8 * u, h: rh - 2 * u }));
        for (const r of L2.rows) {
          if (L2.sel === r.n) { ctx.fillStyle = "rgba(244,211,94,.14)"; roundRect(ctx, r.x, r.y, r.w, r.h, 5 * u); ctx.fill(); }
          const bad = CORRECT[r.n] && L2.parent[r.n] !== CORRECT[r.n];
          ctx.strokeStyle = bad ? "#ff4d4d" : "#6fc3ff"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(r.x + 12 * u + r.d * 14 * u, r.y + r.h / 2, 4 * u, 0, Math.PI * 2); ctx.stroke();
          label(ctx, NAMES[r.n], r.x + 22 * u + r.d * 14 * u, r.y + r.h / 2 + 4 * u, L2.sel === r.n ? "#f4d35e" : "#ece8e1");
        }
        const b = broken();
        bar(ctx, L2.msgT > 0 ? L2.msg : b ? textFor(`${b} broken · select child, then parent`,`${b} hata · önce alt, sonra üst öğeyi seç`) : textFor("hierarchy clean","hiyerarşi düzeldi"), b ? "#ff6a35" : "#5fd68a");
        okT = b ? 0 : okT + dt;
        if (okT >= 0.8) win();
      }

      /* ---------- level 3: skin weights ---------- */
      const N = 44, HW = 22, LB = 110, MAXBEND = 110 * D;
      function skin(f, bend, u) {
        const top = [], bot = [], elbowX = LB, fu = Math.max(0.0001, f);
        const c = Math.cos(-bend), s = Math.sin(-bend);
        const def = (x, y, wgt) => { // linear blend of bone1 (static) and bone2 (rotated about the elbow)
          const rx = elbowX + (x - elbowX) * c - y * s, ry = (x - elbowX) * s + y * c;
          return { x: lerp(x, rx, wgt), y: lerp(y, ry, wgt) };
        };
        for (let i = 0; i <= N; i++) {
          const x = (i / N) * LB * 2;
          const k = clamp((x - (elbowX - fu)) / (2 * fu), 0, 1), wgt = f < 0.5 ? (x >= elbowX ? 1 : 0) : k * k * (3 - 2 * k);
          top.push(def(x, -HW, wgt)); bot.push(def(x, HW, wgt));
        }
        return { top, bot, u };
      }
      function metrics(f) {
        const { top, bot } = skin(f, MAXBEND, 1);
        let crease = 0, fold = false;
        for (let i = 1; i < N; i++) { // outer edge (bottom) sharpness
          const a1 = Math.atan2(bot[i].y - bot[i - 1].y, bot[i].x - bot[i - 1].x), a2 = Math.atan2(bot[i + 1].y - bot[i].y, bot[i + 1].x - bot[i].x);
          crease = Math.max(crease, Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))) / D);
          const t1 = { x: top[i].x - top[i - 1].x, y: top[i].y - top[i - 1].y }, t2 = { x: top[i + 1].x - top[i].x, y: top[i + 1].y - top[i].y };
          const turn = Math.abs(Math.atan2(t1.x * t2.y - t1.y * t2.x, t1.x * t2.x + t1.y * t2.y)) / D;
          if (turn > 50) fold = true; // inner edge kinks
        }
        const rubber = (2 * f) / (2 * HW);
        return { crease, fold, rubber, ok: crease < 22 && !fold && rubber < 1.1 };
      }
      function l3Setup() { slider.value = 0; $r("fval").textContent = "0"; }
      function l3Frame(dt) {
        const { ctx, W, H } = box, u = U(), f = +slider.value;
        const bend = (Math.sin(t * 1.5) * 0.5 + 0.5) * MAXBEND;
        const { top, bot } = skin(f, bend, u);
        const ox = W * 0.5 - LB * u * 0.9, oy = H * 0.62;
        const P = (p) => ({ x: ox + p.x * u, y: oy + p.y * u });
        // skin
        ctx.beginPath(); top.map(P).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        bot.map(P).reverse().forEach((p) => ctx.lineTo(p.x, p.y)); ctx.closePath();
        ctx.fillStyle = "rgba(255,106,43,.85)"; ctx.fill();
        ctx.strokeStyle = "rgba(20,10,4,.45)"; ctx.lineWidth = 1;
        for (let i = 0; i <= N; i += 2) { const a = P(top[i]), b = P(bot[i]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        // bones
        const sh = P({ x: 0, y: 0 }), el = P({ x: LB, y: 0 }), wr = { x: el.x + Math.cos(-bend) * LB * u, y: el.y + Math.sin(-bend) * LB * u };
        ctx.strokeStyle = "#6fc3ff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(el.x, el.y); ctx.lineTo(wr.x, wr.y); ctx.stroke();
        [sh, el, wr].forEach((p) => joint(ctx, p, 5 * u, "#6fc3ff"));
        // weight gradient strip (black = upper arm, white = forearm), like a weight paint view
        const g = ctx.createLinearGradient(14 * u, 0, 164 * u, 0), fu = Math.max(0.5, f);
        const a = clamp((LB - fu) / (2 * LB), 0, 1), b = clamp((LB + fu) / (2 * LB), 0, 1);
        g.addColorStop(0, "#1c1c22"); g.addColorStop(a, "#1c1c22"); g.addColorStop(b, "#ece8e1"); g.addColorStop(1, "#ece8e1");
        ctx.fillStyle = g; ctx.fillRect(14 * u, 44 * u, 150 * u, 8 * u);
        label(ctx, textFor("weights · foreArm_jnt","ağırlık · foreArm_jnt"), 14 * u, 38 * u, "rgba(255,255,255,.45)");
        // meters at full bend
        const m = metrics(f);
        const row = (txt, good, i) => label(ctx, (good ? "✓ " : "✗ ") + txt, W - 200 * u, 30 * u + i * 18 * u, good ? "#5fd68a" : "#ff6a35");
        label(ctx, textFor("at full bend (110°)","tam bükülme (110°)"), W - 200 * u, 12 * u + 6, "rgba(255,255,255,.45)");
        row(`${textFor("crease","kırışma")} ${m.crease.toFixed(0)}° (<22°)`, m.crease < 22, 1);
        row(m.fold ? textFor("inner elbow kinks","içte katlanma") : textFor("inner elbow clean","iç dirsek düzgün"), !m.fold, 2);
        row(`${textFor("rubber","esneme")} ${m.rubber.toFixed(2)} (<1.1)`, m.rubber < 1.1, 3);
        bar(ctx, m.ok ? `${textFor("weights look good · hold","ağırlıklar doğru · bekle")} ${Math.max(0, 1 - okT).toFixed(1)}s` : textFor("adjust falloff for three green checks","üç yeşil işaret için etki alanını ayarla"), m.ok ? "#5fd68a" : "#ff6a35");
        okT = m.ok ? okT + dt : 0;
        if (okT >= 1) win();
      }

      /* ---------- flow ---------- */
      const LEVELS = [
        { name: ["Pole vector","Kutup vektörü"], tip: ["Drag the yellow diamond","Sarı noktayı sürükle"], setup: l1Setup, frame: l1Frame },
        { name: ["Hierarchy","Hiyerarşi"], tip: ["Select child, then parent","Önce alt öğeyi, sonra üst öğeyi seç"], setup: l2Setup, frame: l2Frame },
        { name: ["Skin weights","Ağırlıklar"], tip: ["Adjust the falloff","Etki alanını ayarla"], setup: l3Setup, frame: l3Frame },
      ];
      function updateHint() {
        $r("hint").textContent = state === "intro" ? textFor("Tap to begin","Başlamak için dokun")
          : state === "end" ? textFor("Play again","Yeniden oyna") : textFor(...LEVELS[level].tip);
      }
      languages.push(updateHint);
      function go(i) {
        level = i; okT = 0; winT = 0;
        LEVELS[i].setup();
        $r("lvl").textContent = `${i + 1}/3`;
        updateHint();
        $r("slider").hidden = i !== 2;
      }
      function start() { state = "play"; time = 0; newBest = false; go(0); }
      function win() {
        if (state !== "play") return;
        state = "won"; winT = 0.9;
      }

      slider.addEventListener("input", () => { $r("fval").textContent = slider.value; });
      slot.querySelector('[data-a="restart"]').addEventListener("click", start);
      cvs.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (state === "intro" || state === "end") { start(); return; }
        if (state !== "play") return;
        const p = xy(e);
        if (level === 0) {
          const s = l1Solve();
          if (Math.hypot(p.x - s.pole.x, p.y - s.pole.y) < 30 * s.u) { L1.drag = true; try { cvs.setPointerCapture(e.pointerId); } catch { /* synthetic */ } }
        } else if (level === 1) l2Click(p);
      });
      cvs.addEventListener("pointermove", (e) => {
        if (level !== 0 || !L1.drag) return;
        const p = xy(e), u = U(), hip = { x: box.W * 0.5, y: box.H * 0.24 };
        L1.pole = { x: clamp((p.x - hip.x) / u, -box.W / 2 / u + 10, box.W / 2 / u - 10), y: clamp((p.y - hip.y) / u, -60, 250) };
      });
      const up = () => { L1.drag = false; };
      cvs.addEventListener("pointerup", up); cvs.addEventListener("pointercancel", up);

      function frame(dt) {
        box.check();
        const { ctx, W, H } = box, u = U();
        t += dt;
        ctx.clearRect(0, 0, W, H);
        ctx.strokeStyle = "rgba(255,255,255,.035)"; ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 40 * u) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 40 * u) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

        if (state === "play" || state === "won") {
          if (state === "play") time += dt;
          $r("time").textContent = time.toFixed(1).padStart(4, "0");
          LEVELS[level].frame(dt);
          ctx.textAlign = "left";
          label(ctx, `${textFor("level","bölüm")} ${level + 1}/3 · ${textFor(...LEVELS[level].name)}`, 14 * u, 20 * u, "rgba(255,255,255,.55)", level === 1 ? W - 14 * u : 0);
          if (state === "won") {
            winT -= dt;
            ctx.fillStyle = "rgba(13,13,15,.55)"; ctx.fillRect(0, 0, W, H);
            center(ctx, textFor("Fixed ✓","Düzeldi ✓"), level < 2 ? textFor("next rig…","sıradaki rig…") : "", "", u, "#5fd68a");
            if (winT <= 0) {
              if (level < 2) { state = "play"; go(level + 1); }
              else {
                state = "end";
                if (!best || time < best) { best = +time.toFixed(1); newBest = true; store.set("oe-v5-rig-best", best); $r("best").textContent = best.toFixed(1) + "s"; }
                $r("hint").textContent = textFor("click to play again","yeniden oyna"); $r("slider").hidden = true;
              }
            }
          }
        } else if (state === "intro") {
          center(ctx, textFor("Fix the Rig","Rigi düzelt"), textFor("3 rigging puzzles · beat the clock","3 rig bulmacası · süreye karşı yarış"), textFor("click to start","başlamak için dokun"), u);
        } else if (state === "end") {
          center(ctx, textFor("Rig approved ✓","Rig hazır ✓"), `${textFor("total","toplam")} ${time.toFixed(1)}s${newBest ? textFor(" · new best!"," · yeni rekor!") : ""}`, textFor("click to play again","yeniden oyna"), u);
        }
      }

      function center(ctx, big, small, cta, u, color) {
        const { W, H } = box;
        ctx.textAlign = "center";
        ctx.fillStyle = color || "#ece8e1"; ctx.font = `700 ${30 * u}px 'DM Sans', sans-serif`; ctx.fillText(big, W / 2, H * 0.42);
        ctx.font = `500 ${Math.max(11, 11 * u)}px 'Consolas', monospace`;
        if (small) { ctx.fillStyle = "rgba(236,232,225,.65)"; ctx.fillText(small, W / 2, H * 0.42 + 24 * u,W*.92); }
        if (cta) { ctx.fillStyle = "#ff6a35"; ctx.fillText(cta, W / 2, H * 0.42 + 44 * u); }
        ctx.textAlign = "left";
      }
      function bar(ctx, text, color) {
        const { W, H } = box, u = U();
        ctx.textAlign = "center"; ctx.fillStyle = color;
        ctx.font = `600 ${Math.max(11, 12 * u)}px 'Consolas', monospace`;
        ctx.fillText(text, W / 2, H - 14 * u,W*.92);
        ctx.textAlign = "left";
      }
      function label(ctx, text, x, y, color, rightAlignX) {
        ctx.font = `500 ${Math.max(10, 10.5 * U())}px 'Consolas', monospace`;
        ctx.fillStyle = color;
        if (rightAlignX) { ctx.textAlign = "right"; ctx.fillText(text, rightAlignX, y); ctx.textAlign = "left"; }
        else ctx.fillText(text, x, y, Math.max(16, box.W-x-4));
      }

      K.loop(cvs, frame);
    }

    function joint(ctx, p, r, color) { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = "#0d0d0f"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke(); }
    function diamond(ctx, x, y, s) { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); }
    function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

    games.rig = { mount };
  })();

  /* Key the Beat: set a key when each diamond crosses the playhead. The music is
     synthesised with WebAudio (no audio files). Mounted on first use. */
  (() => {
    "use strict";
    const K = kit, { clamp, lerp, rand, store } = K;

    const BPM = 112, BEAT = 60 / BPM, COUNT_IN = 4;
    const CHART = [0, 1, 2, 3, 4, 5, 6, 6.5, 7, 8, 9, 9.5, 10, 11, 12, 12.5, 13, 14, 15, 16, 17, 18, 18.5, 19, 19.5, 20, 21, 22, 23, 24, 24.5, 25, 26, 26.5, 27, 28, 29, 30, 30.5, 31];
    const SONG_BEATS = COUNT_IN + 32 + 2;
    const PERFECT = 0.05, GOOD = 0.11, LATE = 0.16;
    const BASS = [45, 45, 48, 43]; // A2 A2 C3 G2, one per bar

    function mount(slot) {
      slot.innerHTML = `
        <div class="panel arcade-game">
          <div class="panel__bar"><span>beat_rig · ${BPM} bpm</span><span class="mono">${pair("score","puan")} <b data-r="score">0</b> · ${pair("best","rekor")} <span data-r="best">--</span></span></div>
          <canvas tabindex="0" data-en-label="Press Space or K on each beat" data-tr-label="Her vuruşta Boşluk veya K tuşuna bas"></canvas>
          <div class="game__bar">
            <div class="seg"><button class="chip" data-a="sound" aria-pressed="true">Sound on</button><button class="chip" data-a="restart">${pair("Restart","Yeniden başla")}</button></div>
            <span class="game__hint mono">${pair("Tap or press Space or K on the beat","Ritimle dokun veya Boşluk ya da K tuşuna bas")}</span>
          </div>
        </div>`;
      const cvs = slot.querySelector("canvas"), box = K.fit(cvs);
      const $r = (k) => slot.querySelector(`[data-r="${k}"]`);
      const soundBtn = slot.querySelector('[data-a="sound"]');
      let best = +(store.get("oe-v5-beat-best") || 0);
      $r("best").textContent = best || "--";
      let muted = store.get("oe-v5-beat-mute") === "1";
      const setSoundBtn = () => { soundBtn.textContent = muted ? textFor("Sound off","Ses kapalı") : textFor("Sound on","Ses açık"); soundBtn.classList.toggle("is-on", !muted); soundBtn.setAttribute("aria-pressed", String(!muted)); };
      setSoundBtn();
      languages.push(setSoundBtn);

      /* ---------- audio ---------- */
      let ac = null, master = null, noiseBuf = null;
      function audio() {
        if (ac) return ac;
        try {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          master = ac.createGain(); master.gain.value = muted ? 0 : 0.32; master.connect(ac.destination);
          noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate);
          const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        } catch { ac = null; }
        return ac;
      }
      const env = (g, at, peak, dur) => { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); };
      function kick(at) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.14); env(g, at, 0.9, 0.22); o.connect(g).connect(master); o.start(at); o.stop(at + 0.25); }
      function noise(at, freq, peak, dur) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = "highpass"; f.frequency.value = freq; env(g, at, peak, dur); s.connect(f).connect(g).connect(master); s.start(at); s.stop(at + dur + 0.02); }
      function tone(at, midi, type, peak, dur) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12); env(g, at, peak, dur); o.connect(g).connect(master); o.start(at); o.stop(at + dur + 0.02); }
      function blip(good) { if (!clockAudio || muted) return; const at = ac.currentTime; good ? tone(at, 88, "square", 0.12, 0.06) : tone(at, 40, "sawtooth", 0.15, 0.12); }

      /* ---------- game state ---------- */
      let state = "intro", t0 = 0, pausedAt = null, sched = 0, schedTimer = 0, notes = [], score = 0, combo = 0, maxCombo = 0;
      let judge = null, flash = 0, newBest = false;
      const hero = { y: 0, vy: 0, sq: 0, sqv: 0, lean: 0, leanT: 0, side: 1, hurt: 0 };
      let clockAudio = false; // audio clock when the context really runs, otherwise a silent wall clock
      const now = () => (clockAudio ? ac.currentTime : performance.now() / 1000);
      const latency = () => (clockAudio ? (ac.outputLatency || ac.baseLatency || 0) : 0);
      const songTime = () => now() - t0 - latency();

      function schedule() {
        if (!clockAudio || state !== "play") return;
        while (sched < SONG_BEATS * 2 && t0 + sched * BEAT / 2 < ac.currentTime + 0.15) {
          const at = t0 + sched * BEAT / 2, beat = sched / 2;
          if (sched % 2 === 0) {
            if (beat < COUNT_IN) tone(at, beat === 0 ? 84 : 79, "sine", 0.35, 0.08);
            else if (beat < COUNT_IN + 32) {
              kick(at);
              if (beat % 2 === 1) noise(at, 1800, 0.35, 0.12);
              tone(at, BASS[Math.floor((beat - COUNT_IN) / 4) % 4], "triangle", 0.5, BEAT * 0.8);
            }
          } else if (beat > COUNT_IN && beat < COUNT_IN + 32) noise(at, 7000, 0.12, 0.04);
          sched++;
        }
      }

      function start() {
        cvs.focus({preventScroll:true});
        pausedAt = null;
        audio();
        if (ac && ac.state === "suspended") ac.resume().catch(()=>{});
        clockAudio = !!ac;
        state = "play"; score = 0; combo = 0; maxCombo = 0; newBest = false; judge = null;
        notes = CHART.map((b) => ({ t: (b + COUNT_IN) * BEAT, hit: null }));
        t0 = now() + 0.25; sched = 0;
        clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
        $r("score").textContent = "0";
      }
      function finish() {
        state = "end"; clearInterval(schedTimer);
        if (score > best) { best = score; newBest = true; store.set("oe-v5-beat-best", best); $r("best").textContent = best; }
      }

      function press(evTime) {
        if (state !== "play") { start(); return; }
        const lag = evTime ? Math.max(0, (performance.now() - evTime) / 1000) : 0;
        const st = songTime() - lag;
        let n = null, bestD = LATE;
        for (const x of notes) { if (x.hit) continue; const d = Math.abs(st - x.t); if (d <= bestD) { bestD = d; n = x; } }
        if (!n) return; // ghost taps don't hurt
        const off = st - n.t, ad = Math.abs(off);
        if (ad <= PERFECT) grade(n, "perfect", off);
        else if (ad <= GOOD) grade(n, "good", off);
        else grade(n, "miss", off);
      }
      function grade(n, kind, off) {
        n.hit = kind; n.off = off;
        if (kind === "miss") {
          combo = 0; blip(false);
          hero.lean = rand(-0.45, 0.45); hero.hurt = 0.4; hero.sqv -= 3;
        } else {
          combo++; maxCombo = Math.max(maxCombo, combo);
          const mult = Math.min(3, 1 + Math.floor(combo / 8) * 0.5);
          score += Math.round((kind === "perfect" ? 300 : 100) * mult);
          blip(true);
          hero.vy = (kind === "perfect" ? 430 : 270); hero.side *= -1; hero.leanT = 0.2 * hero.side; hero.sqv -= kind === "perfect" ? 6 : 4;
          flash = kind === "perfect" ? 1 : 0.5;
        }
        judge = { kind, life: 0.6, off };
        $r("score").textContent = score;
      }

      cvs.addEventListener("pointerdown", (e) => { e.preventDefault(); cvs.focus({preventScroll:true}); press(e.timeStamp); });
      const loop = K.loop(cvs, frame, () => {
        if (state !== "play" || pausedAt !== null) return;
        pausedAt = now();
        clearInterval(schedTimer);
        if (clockAudio) ac.suspend().catch(()=>{});
      }, () => {
        if (pausedAt === null || state !== "play") return;
        t0 += now() - pausedAt;
        pausedAt = null;
        if (clockAudio) ac.resume().catch(()=>{});
        schedTimer = setInterval(schedule, 25);
      });
      cvs.addEventListener("keydown", (e) => {
        if (!loop.visible || e.metaKey || e.ctrlKey || e.altKey || !["Space", "KeyK"].includes(e.code)) return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) press(e.timeStamp);
      });
      soundBtn.addEventListener("click", () => {
        muted = !muted; store.set("oe-v5-beat-mute", muted ? "1" : "0"); setSoundBtn();
        if (master) master.gain.value = muted ? 0 : 0.32;
      });
      slot.querySelector('[data-a="restart"]').addEventListener("click", start);

      function frame(dt) {
        box.check();
        const { ctx, W, H } = box, u = H / 360;
        const st = state === "play" ? songTime() : 0;
        if (state === "play") {
          for (const n of notes) if (!n.hit && st - n.t > LATE) grade(n, "miss", LATE);
          if (st > SONG_BEATS * BEAT) finish();
        }

        // character springs
        const beatPhase = state === "play" ? ((st / BEAT) % 1 + 1) % 1 : (performance.now() / 1000 / BEAT) % 1;
        hero.vy -= 1800 * dt; hero.y = Math.max(0, hero.y + hero.vy * dt); if (hero.y === 0 && hero.vy < 0) { if (hero.vy < -200) hero.sqv -= 4; hero.vy = 0; }
        const sqTarget = hero.y > 0 ? clamp(hero.vy / 430 * 0.3, -0.2, 0.3) : -Math.pow(1 - beatPhase, 6) * 0.08;
        hero.sqv += ((sqTarget - hero.sq) * 320 - hero.sqv * 14) * dt; hero.sq += hero.sqv * dt;
        hero.lean = lerp(hero.lean, hero.leanT, 0.12); hero.leanT *= Math.pow(0.02, dt);
        hero.hurt = Math.max(0, hero.hurt - dt); flash = Math.max(0, flash - dt * 3);
        if (judge) judge.life -= dt;

        ctx.clearRect(0, 0, W, H);
        // beat pulse on the backdrop
        ctx.fillStyle = `rgba(255,106,43,${(0.05 * Math.pow(1 - beatPhase, 3) + flash * 0.06).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);

        const laneY = H * 0.8, hitX = W * 0.22, pps = 250 * u;
        // stage + character
        const floor = laneY - 58 * u;
        ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(W, floor); ctx.stroke();
        drawHero(ctx, W * 0.6, floor, u);

        // ruler lane
        ctx.fillStyle = "#121215"; ctx.fillRect(0, laneY - 26 * u, W, 52 * u);
        const fpx = pps / 24, f0 = Math.floor((st * pps - hitX) / fpx);
        ctx.font = `500 ${Math.max(9, 9 * u)}px 'Consolas', monospace`; ctx.textAlign = "center";
        for (let i = f0; i * fpx - st * pps + hitX < W + fpx; i++) {
          const x = i * fpx - st * pps + hitX, major = i % 12 === 0;
          ctx.fillStyle = major ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.1)";
          ctx.fillRect(Math.round(x), laneY + 26 * u - (major ? 10 : 5) * u, 1, (major ? 10 : 5) * u);
          if (i % 24 === 0 && i >= 0) ctx.fillText(i, x, laneY + 38 * u);
        }
        // notes
        for (const n of notes) {
          const x = hitX + (n.t - st) * pps;
          if (x < -20 || x > W + 20) continue;
          if (n.hit && n.hit !== "miss") continue;
          diamond(ctx, x, laneY, 11 * u);
          ctx.fillStyle = n.hit === "miss" ? "rgba(255,255,255,.18)" : "#ff6a35"; ctx.fill();
          ctx.strokeStyle = "#0d0d0f"; ctx.lineWidth = 2; ctx.stroke();
        }
        // playhead
        ctx.fillStyle = "#6fc3ff"; ctx.fillRect(hitX - 1, laneY - 34 * u, 2, 68 * u);
        diamond(ctx, hitX, laneY, 14 * u); ctx.strokeStyle = "rgba(111,195,255,.8)"; ctx.lineWidth = 1.5; ctx.stroke();
        const fr = Math.max(0, Math.floor(st * 24));
        ctx.fillStyle = "#6fc3ff"; roundRect(ctx, hitX - 20 * u, laneY - 50 * u, 40 * u, 15 * u, 4 * u); ctx.fill();
        ctx.fillStyle = "#07131d"; ctx.font = `700 ${Math.max(9, 10 * u)}px 'Consolas', monospace`; ctx.fillText(String(fr).padStart(4, "0"), hitX, laneY - 39 * u);

        // judgement + combo
        if (judge && judge.life > 0) {
          ctx.globalAlpha = clamp(judge.life / 0.3, 0, 1);
          ctx.fillStyle = judge.kind === "perfect" ? "#f4d35e" : judge.kind === "good" ? "#6fc3ff" : "#ff4d4d";
          ctx.font = `700 ${20 * u}px 'DM Sans', sans-serif`;
          const txt = judge.kind === "miss" ? (judge.off < 0 ? "early" : "miss") : judge.kind;
          ctx.fillText(textFor(txt, {early:"erken",miss:"kaçtı",perfect:"mükemmel",good:"iyi"}[txt]), hitX, laneY - 64 * u - (0.6 - judge.life) * 30 * u);
          ctx.globalAlpha = 1;
        }
        ctx.textAlign = "left"; ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.font = `500 ${Math.max(10, 11 * u)}px 'Consolas', monospace`;
        if (state === "play") {
          ctx.fillText(`${textFor("combo","seri")} ${combo}${combo >= 8 ? ` · ×${Math.min(3, 1 + Math.floor(combo / 8) * 0.5)}` : ""}`, 14 * u, 22 * u);
          if (st < COUNT_IN * BEAT) {
            const c = COUNT_IN - Math.floor(st / BEAT);
            ctx.textAlign = "center"; ctx.fillStyle = "#ece8e1"; ctx.font = `700 ${46 * u}px 'DM Sans', sans-serif`;
            if (st >= 0) ctx.fillText(String(c), W / 2, H * 0.32);
          }
        }

        ctx.textAlign = "center";
        if (state === "intro") {
          title(ctx, textFor("Key the Beat","Ritmi yakala"), `${CHART.length} ${textFor("keys","kare")} · ${BPM} BPM`, textFor("tap or press Space to start","dokun veya Boşluk tuşuna bas"), u);
        } else if (state === "end") {
          const p = notes.filter((n) => n.hit === "perfect").length, g = notes.filter((n) => n.hit === "good").length;
          const acc = Math.round(((p + g * 0.5) / notes.length) * 100);
          const gradeL = acc >= 95 ? "S" : acc >= 85 ? "A" : acc >= 70 ? "B" : acc >= 50 ? "C" : "D";
          ctx.fillStyle = "rgba(13,13,15,.8)"; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = gradeL === "S" ? "#f4d35e" : "#ff6a35"; ctx.font = `800 ${64 * u}px 'DM Sans', sans-serif`;
          ctx.fillText(gradeL, W / 2, H * 0.3);
          ctx.fillStyle = "#ece8e1"; ctx.font = `500 ${Math.max(11, 12 * u)}px 'Consolas', monospace`;
          ctx.fillText(`${score} ${textFor("pts","puan")}${newBest ? textFor(" · new best!"," · yeni rekor!") : ""} · ${textFor("accuracy","isabet")} ${acc}% · ${textFor("max combo","seri")} ${maxCombo}`, W / 2, H * 0.3 + 30 * u, W*.92);
          ctx.fillStyle = "rgba(236,232,225,.6)";
          ctx.fillText(`${p} ${textFor("perfect","mükemmel")} · ${g} ${textFor("good","iyi")} · ${notes.length - p - g} ${textFor("missed","kaçan")}`, W / 2, H * 0.3 + 50 * u);
          // your keys vs the chart, as a dopesheet row
          const x0 = W * 0.08, x1 = W * 0.92, y = H * 0.66, span = CHART[CHART.length - 1];
          ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(x0, y - 1, x1 - x0, 2);
          notes.forEach((n, i) => {
            const x = lerp(x0, x1, CHART[i] / span), off = clamp((n.off || 0) / LATE, -1, 1) * 10 * u;
            diamond(ctx, x, y, 4 * u); ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fill();
            ctx.fillStyle = n.hit === "perfect" ? "#f4d35e" : n.hit === "good" ? "#6fc3ff" : "#ff4d4d";
            ctx.fillRect(x - 1, y + 8 * u + off, 2, 8 * u);
          });
          ctx.fillStyle = "rgba(236,232,225,.5)"; ctx.font = `500 ${Math.max(10, 10 * u)}px 'Consolas', monospace`;
          ctx.fillText(textFor("Above = early · Below = late","Üstte = erken · Altta = geç"), W / 2, y + 38 * u,W*.92);
          ctx.fillStyle = "#ff6a35"; ctx.fillText(textFor("tap or press Space to play again","yeniden oynamak için dokun"), W / 2, H * 0.9);
        }
        ctx.textAlign = "left";
      }

      function title(ctx, big, small, cta, u) {
        const { W, H } = box;
        ctx.fillStyle = "#ece8e1"; ctx.font = `700 ${30 * u}px 'DM Sans', sans-serif`; ctx.fillText(big, W / 2, H * 0.2);
        ctx.font = `500 ${Math.max(11, 11 * u)}px 'Consolas', monospace`;
        ctx.fillStyle = "rgba(236,232,225,.65)"; ctx.fillText(small, W / 2, H * 0.2 + 24 * u,W*.92);
        ctx.fillStyle = "#ff6a35"; ctx.fillText(cta, W / 2, H * 0.2 + 44 * u);
      }

      function drawHero(ctx, x, floor, u) {
        const sy = clamp(1 + hero.sq, 0.6, 1.4), sx = 1 / Math.sqrt(sy);
        const base = floor - hero.y * u * 0.8, w = 26 * u * sx, h = 78 * u * sy;
        ctx.save(); ctx.translate(x, base); ctx.rotate(hero.lean);
        // shadow is drawn unrotated below, body here
        const hurt = hero.hurt > 0;
        ctx.fillStyle = hurt ? "#8a8a93" : "#ff6a35";
        roundRect(ctx, -w, -h, w * 2, h, w); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.ellipse(-w * 0.45, -h * 0.78, w * 0.18, h * 0.08, -0.4, 0, Math.PI * 2); ctx.fill();
        // headphones
        ctx.strokeStyle = "#ece8e1"; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.arc(0, -h * 0.72, w * 1.05, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        ctx.fillStyle = "#6fc3ff"; roundRect(ctx, -w * 1.18, -h * 0.74, 9 * u, 18 * u, 4 * u); ctx.fill(); roundRect(ctx, w * 1.18 - 9 * u, -h * 0.74, 9 * u, 18 * u, 4 * u); ctx.fill();
        // face
        const ey = -h * 0.66;
        ctx.fillStyle = "#fff";
        [-w * 0.38, w * 0.38].forEach((ex) => { ctx.beginPath(); ctx.ellipse(ex, ey, 6 * u, (hurt ? 1.5 : 7.5) * u, 0, 0, Math.PI * 2); ctx.fill(); if (!hurt) { ctx.fillStyle = "#1a0d06"; ctx.beginPath(); ctx.arc(ex + 1.5 * u, ey + 1 * u, 3 * u, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#fff"; } });
        ctx.strokeStyle = "#1a0d06"; ctx.lineWidth = 2.2 * u; ctx.lineCap = "round"; ctx.beginPath();
        if (hurt) { ctx.moveTo(-6 * u, ey + 16 * u); ctx.lineTo(6 * u, ey + 14 * u); } else ctx.arc(0, ey + 10 * u, 7 * u, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        if (hurt) { ctx.fillStyle = "#ff4d4d"; ctx.font = `800 ${22 * u}px 'DM Sans', sans-serif`; ctx.textAlign = "center"; ctx.fillText("!", w * 1.6, -h * 0.9); }
        ctx.restore();
        ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(x, floor + 2, 30 * u * (1 - Math.min(0.5, hero.y / 120)), 5 * u, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    function diamond(ctx, x, y, s) { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); }
    function roundRect(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

    games.beat = { mount };
  })();

  graphEditor();
  const tabs = all('[role=tab]');
  function select(index, moveFocus) {
    tabs.forEach((tab,i) => {
      const current = i === index;
      const panel = one('#'+tab.getAttribute('aria-controls'));
      tab.setAttribute('aria-selected', current);
      tab.tabIndex = current ? 0 : -1;
      panel.hidden = !current;
      if (!current) return;
      const game = demos[i][0], slot = one('.game-slot', panel);
      if (slot && !slot.firstElementChild) {
        games[game].mount(slot);
        localize();
      }
      if (moveFocus) tab.focus({preventScroll:true});
    });
    lab.dispatchEvent(new Event('lab-panel-change'));
  }
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>select(i,false));
    tab.addEventListener('keydown',e=>{
      const next = { ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:tabs.length-1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      select((next+tabs.length)%tabs.length,true);
    });
  });
  localize();
  new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
