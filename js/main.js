/* ==========================================================================
   Oguz Emir · Portfolio
   1. boot + loader        5. product filters         9.  skill curves
   2. top bar + nav        6. spring letters           10. playground
   3. reveals + counters   7. page timeline HUD        11. small things
   4. smooth anchors       8. career dopesheet
   ========================================================================== */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad = (n, l = 4) => String(Math.max(0, Math.round(n))).padStart(l, "0");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const root = document.documentElement;
  root.classList.add("js");

  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  /* ------------------------------------------------------------------------
     1. BOOT + LOADER — counts frames 0 → 30, then wipes up
     ------------------------------------------------------------------------ */
  const loader = $("#loader");
  const onReady = [];
  function finishLoader() {
    loader.classList.add("is-done");
    setTimeout(() => loader.remove(), 900);
    onReady.forEach((fn) => fn());
  }
  if (reduced || store.get("oguzemir-intro-30")) {
    loader.remove();
    setTimeout(() => onReady.forEach((fn) => fn()), 30);
  } else {
    store.set("oguzemir-intro-30", "1");
    const lf = $("#loaderFrame"), lb = $("#loaderBar");
    const t0 = performance.now(), dur = 950;
    const tick = (t) => {
      const p = clamp((t - t0) / dur, 0, 1);
      lf.textContent = pad(p * 30);
      lb.style.width = p * 100 + "%";
      if (p < 1) requestAnimationFrame(tick); else setTimeout(finishLoader, 120);
    };
    requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     2. TOP BAR + MOBILE MENU
     ------------------------------------------------------------------------ */
  const top = $("#top"), nav = $("#nav"), menuBtn = $("#menuBtn");
  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    top.classList.toggle("menu-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  document.addEventListener("click", (e) => {
    if (nav.classList.contains("is-open") && !top.contains(e.target)) setMenu(false);
  });

  /* ------------------------------------------------------------------------
     3. REVEALS + COUNTERS
     ------------------------------------------------------------------------ */
  const counters = new WeakSet();
  function runCounter(el) {
    if (counters.has(el)) return;
    counters.add(el);
    const to = +el.dataset.count, from = +(el.dataset.from || 0);
    if (reduced) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1400;
    const step = (t) => {
      const p = clamp((t - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(lerp(from, to, e));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function startReveals() {
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        el.style.setProperty("--d", (i++ * 0.07).toFixed(2) + "s");
        el.classList.add("in");
        $$("[data-count]", el).forEach(runCounter);
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$(".reveal").forEach((el) => io.observe(el));
  }
  onReady.push(startReveals);

  /* ------------------------------------------------------------------------
     4. SMOOTH ANCHORS
     ------------------------------------------------------------------------ */
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href").slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    setMenu(false);
    stopPlay();
    const y = id === "hero" ? 0 : target.getBoundingClientRect().top + scrollY;
    scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
    history.replaceState(null, "", "#" + id);
  });

  /* ------------------------------------------------------------------------
     5. FREE PRODUCTS
     ------------------------------------------------------------------------ */
  const filters = $$("#products [data-tool]");
  const products = $$("#products [data-app]");
  filters.forEach(button => button.addEventListener("click", () => {
    stopPlay();
    const tool = button.dataset.tool;
    filters.forEach(other => other.setAttribute("aria-pressed", String(other === button)));
    for (const card of products) card.hidden = tool !== "all" && tool !== card.dataset.app;
    $("#product-title sup").textContent = pad(products.filter(card => !card.hidden).length, 2);
    measure();
  }));

  /* ------------------------------------------------------------------------
     6. SPRING LETTERS — the name is rigged too
     ------------------------------------------------------------------------ */
  const springs = (() => {
    const chars = [];
    $$("[data-spring]").forEach((el) => {
      const text = el.textContent;
      el.textContent = "";
      el.setAttribute("aria-hidden", el.closest("[aria-label]") ? "true" : "false");
      if (el.getAttribute("aria-hidden") === "false") el.setAttribute("aria-label", text), el.removeAttribute("aria-hidden");
      [...text].forEach((ch) => {
        const s = document.createElement("span");
        s.className = "spring-ch";
        s.textContent = ch;
        if (!el.hasAttribute("aria-hidden")) s.setAttribute("aria-hidden", "true");
        el.appendChild(s);
        chars.push({ el: s, y: 0, vy: 0, r: 0, vr: 0 });
      });
    });
    let running = false, last = { x: 0, y: 0, t: 0 }, prevT = 0, acc = 0;

    function loop(now) {
      let energy = 0;
      // fixed 60 Hz steps so the settle looks the same at any frame rate
      acc += Math.min(0.1, (now - (prevT || now)) / 1000); prevT = now;
      let steps = 0;
      while (acc >= 1 / 60 && steps < 8) {
        acc -= 1 / 60; steps++;
        for (const c of chars) {
          c.vy += -c.y * 0.12; c.vy *= 0.8; c.y += c.vy;
          c.vr += -c.r * 0.1; c.vr *= 0.82; c.r += c.vr;
        }
      }
      for (const c of chars) {
        const st = clamp(Math.abs(c.vy) * 0.012, 0, 0.3);
        c.el.style.transform = `translateY(${c.y.toFixed(2)}px) rotate(${c.r.toFixed(2)}deg) scale(${(1 - st * 0.6).toFixed(3)}, ${(1 + st).toFixed(3)})`;
        energy += Math.abs(c.y) + Math.abs(c.vy) + Math.abs(c.r) + Math.abs(c.vr);
      }
      if (energy > 0.05) requestAnimationFrame(loop);
      else { running = false; prevT = 0; acc = 0; chars.forEach((c) => (c.el.style.transform = "")); }
    }
    const kick = () => { if (!running) { running = true; prevT = 0; requestAnimationFrame(loop); } };

    if (!reduced && finePointer) {
      addEventListener("pointermove", (e) => {
        const dx = e.clientX - last.x, dy = e.clientY - last.y;
        last = { x: e.clientX, y: e.clientY };
        if (Math.abs(dx) + Math.abs(dy) < 1) return;
        let hit = false;
        for (const c of chars) {
          const r = c.el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > innerHeight) continue;
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const d = Math.hypot(e.clientX - cx, e.clientY - cy), R = Math.max(90, r.height * 0.7);
          if (d < R) {
            const f = 1 - d / R;
            c.vy += clamp(dy, -40, 40) * 0.35 * f;
            c.vr += clamp(dx, -40, 40) * 0.18 * f;
            hit = true;
          }
        }
        if (hit) kick();
      }, { passive: true });
    }

    // intro: letters drop in and settle (pose → overshoot → settle)
    function drop() {
      if (reduced) return;
      $$(".hero__title .spring-ch").forEach((s, i) => {
        const c = chars.find((x) => x.el === s);
        c.y = -window.innerHeight * 0.35 - i * 26; c.vy = 0; c.r = (i % 2 ? 1 : -1) * (8 + i * 2);
        s.style.transform = `translateY(${c.y}px)`;
      });
      setTimeout(kick, 60);
    }
    return { drop, kick };
  })();
  onReady.unshift(springs.drop);

  /* ------------------------------------------------------------------------
     7. PAGE TIMELINE — scroll is the playhead, sections are keys
     ------------------------------------------------------------------------ */
  const FRAMES = 720; // 30 s @ 24 fps
  const tb = $("#timebar"), ruler = $("#tbRuler"), head = $("#tbHead"), headNum = $("#tbHeadNum");
  const tbFrame = $("#tbFrame"), tbShot = $("#tbShot"), tbKeys = $("#tbKeys"), tbTicks = $("#tbTicks");
  const navLinks = $$(".nav a");
  const sections = $$("[data-key]");
  const compact = matchMedia("(max-width: 860px), (max-width: 960px) and (max-height: 520px)");
  $("#tbTotal").textContent = pad(FRAMES);
  let keys = [], maxScroll = 1;

  // On small screens give each section its own touch target. Keep taps,
  // dragging and the playhead on the same scale, even after a filter changes.
  function mapTimeline(value, from, to) {
    if (!compact.matches) return value;
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1], b = keys[i];
      if (value <= b[from] && b[from] > a[from]) {
        return lerp(a[to], b[to], (value - a[from]) / (b[from] - a[from]));
      }
    }
    return value;
  }

  function measure() {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    keys = sections.map((s, i) => ({
      el: s, name: s.dataset.key, shot: s.dataset.shot,
      p: i === 0 ? 0 : clamp((s.getBoundingClientRect().top + scrollY) / maxScroll, 0, 1),
    }));
    tbKeys.innerHTML = "";
    keys.forEach((k, i) => {
      k.x = compact.matches ? i * keys.at(-1).p / (keys.length - 1) : k.p;
      const b = document.createElement("button");
      b.className = "tb-key";
      b.style.left = k.x * 100 + "%";
      b.setAttribute("aria-label", `Jump to ${k.name}`);
      b.innerHTML = `<span>${k.shot} · ${k.name}</span>`;
      b.addEventListener("click", () => { stopPlay(); scrollTo({ top: k.p * maxScroll, behavior: reduced ? "auto" : "smooth" }); });
      k.btn = b;
      tbKeys.appendChild(b);
    });
    // frame range labels in section heads
    keys.forEach((k, i) => {
      const next = keys[i + 1] ? keys[i + 1].p : 1;
      const r = $("[data-range]", k.el);
      if (r) r.textContent = `f ${pad(k.p * FRAMES)} – ${pad(next * FRAMES)}`;
    });
    // ruler ticks
    const w = ruler.clientWidth, step = w < 500 ? 48 : 24;
    tbTicks.innerHTML = "";
    for (let f = 0; f <= FRAMES; f += step / 2) {
      const i = document.createElement("i");
      if (f % (step * 2) === 0) i.className = "maj";
      i.style.left = (f / FRAMES) * 100 + "%";
      tbTicks.appendChild(i);
    }
    update();
  }

  let ticking = false;
  function update() {
    ticking = false;
    const p = clamp(scrollY / maxScroll, 0, 1);
    const f = p * FRAMES;
    head.style.left = mapTimeline(p, "p", "x") * 100 + "%";
    headNum.textContent = Math.round(f);
    tbFrame.textContent = pad(f);
    ruler.setAttribute("aria-valuenow", Math.round(p * 100));
    let cur = keys[0];
    for (const k of keys) { if (p + 0.002 >= k.p) cur = k; k.btn && k.btn.classList.toggle("is-past", p + 0.002 >= k.p); }
    if (cur) {
      tbShot.textContent = `${cur.shot} · ${cur.name}`;
      navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + cur.el.id));
    }
    top.classList.toggle("is-scrolled", scrollY > 20);
  }
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  let mt; addEventListener("resize", () => { clearTimeout(mt); mt = setTimeout(measure, 150); });
  addEventListener("load", measure);
  if (document.fonts) document.fonts.ready.then(measure);
  measure();

  // scrubbing
  function scrubTo(clientX) {
    const r = ruler.getBoundingClientRect();
    const p = clamp((clientX - r.left) / r.width, 0, 1);
    scrollTo(0, mapTimeline(p, "x", "p") * maxScroll);
  }
  ruler.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    stopPlay();
    const key = e.target.closest(".tb-key");
    let dragging = !key;
    (key || ruler).setPointerCapture(e.pointerId);
    if (dragging) scrubTo(e.clientX);
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!dragging) {
        if (Math.abs(ev.clientX - e.clientX) < 5) return;
        dragging = true;
        ruler.setPointerCapture(e.pointerId);
      }
      scrubTo(ev.clientX);
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      ruler.removeEventListener("pointermove", mv);
      ruler.removeEventListener("pointerup", up);
      ruler.removeEventListener("pointercancel", up);
    };
    ruler.addEventListener("pointermove", mv);
    ruler.addEventListener("pointerup", up);
    ruler.addEventListener("pointercancel", up);
  });
  ruler.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 0.02, ArrowLeft: -0.02, PageDown: 0.1, PageUp: -0.1 }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    scrollTo(0, clamp(scrollY / maxScroll + d, 0, 1) * maxScroll);
  });

  // playback: the page plays itself like a shot
  const speeds = [0.5, 1, 2]; let speedI = 1;
  let playing = false, playPos = 0, playLast = 0;
  const BASE = 120; // px per second at 1×
  function playLoop(t) {
    if (!playing) return;
    const dt = Math.min(0.05, (t - playLast) / 1000); playLast = t;
    if (Math.abs(scrollY - playPos) > 4) playPos = scrollY; // user nudged it, follow along
    playPos += BASE * speeds[speedI] * dt;
    if (playPos >= maxScroll) { scrollTo(0, maxScroll); stopPlay(); toast("End of shot. Frame " + FRAMES); return; }
    scrollTo(0, playPos);
    requestAnimationFrame(playLoop);
  }
  function startPlay() {
    if (playing) return;
    if (scrollY >= maxScroll - 2) scrollTo(0, 0);
    playing = true; playPos = scrollY; playLast = performance.now();
    tb.classList.add("is-playing");
    $("#tbPlay").setAttribute("aria-label", "Pause (Space)");
    requestAnimationFrame(playLoop);
  }
  function stopPlay() {
    if (!playing) return;
    playing = false;
    tb.classList.remove("is-playing");
    $("#tbPlay").setAttribute("aria-label", "Play the page (Space)");
  }
  $("#tbPlay").addEventListener("click", () => (playing ? stopPlay() : startPlay()));
  $("#tbSpeed").addEventListener("click", (e) => { speedI = (speedI + 1) % speeds.length; e.currentTarget.textContent = speeds[speedI] + "×"; });
  addEventListener("wheel", stopPlay, { passive: true });
  addEventListener("touchstart", (e) => { if (!tb.contains(e.target)) stopPlay(); }, { passive: true });

  function jumpKey(dir) {
    const p = scrollY / maxScroll;
    const list = dir > 0 ? keys.filter((k) => k.p > p + 0.004) : keys.filter((k) => k.p < p - 0.004).reverse();
    const k = list[0] || (dir > 0 ? keys[keys.length - 1] : keys[0]);
    stopPlay();
    scrollTo({ top: k.p * maxScroll, behavior: reduced ? "auto" : "smooth" });
  }
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.target.closest?.("#lab, #armature")) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || e.target.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "Space" && tag !== "button" && tag !== "a" && !e.target.closest("[role=slider]")) {
      e.preventDefault(); playing ? stopPlay() : startPlay();
    } else if (e.key === "," || e.key === ".") {
      jumpKey(e.key === "." ? 1 : -1);
    } else if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(e.key)) {
      stopPlay();
    }
  });

  /* ------------------------------------------------------------------------
     8. CAREER DOPESHEET
     ------------------------------------------------------------------------ */
  (() => {
    const sheet = $("#sheet"); if (!sheet) return;
    const ym = (s) => { const [y, m] = s.split("-").map(Number); return y * 12 + (m - 1); };
    const d = new Date(), now = d.getFullYear() * 12 + d.getMonth() + d.getDate() / 31;
    const from = ym(sheet.dataset.from), to = Math.max(ym(sheet.dataset.to), Math.ceil(now) + 2), span = to - from;
    const pct = (m) => ((m - from) / span) * 100;

    // ruler: years + months
    const ruler = $("#sheetRuler");
    for (let m = Math.ceil(from / 12) * 12; m < to; m += 12) {
      const y = document.createElement("span"); y.className = "yr"; y.style.left = pct(m) + "%"; y.textContent = "'" + String(m / 12).slice(2);
      ruler.appendChild(y);
    }
    for (let m = from; m < to; m += 3) {
      if (m % 12 === 0) continue;
      const t = document.createElement("span"); t.className = "mo"; t.style.left = pct(m) + "%"; ruler.appendChild(t);
    }
    // year grid lines across the lanes
    const lines = document.createElement("div"); lines.className = "sheet__lines"; lines.setAttribute("aria-hidden", "true");
    for (let m = Math.ceil(from / 12) * 12; m < to; m += 12) { const l = document.createElement("i"); l.style.left = pct(m) + "%"; lines.appendChild(l); }
    sheet.insertBefore(lines, ruler.nextSibling);
    const nowLine = $("#sheetNow");
    nowLine.style.left = `calc(var(--label-w) + (100% - var(--label-w)) * ${pct(now) / 100})`;
    // Keep the year ticks, but omit labels that run into the live date.
    const years = $$(".yr", ruler);
    new ResizeObserver(() => {
      const limit = nowLine.offsetLeft - ruler.offsetLeft - $("span", nowLine).offsetWidth - 5;
      let next = 0;
      for (const year of years) {
        const end = year.offsetLeft + year.offsetWidth;
        const fits = year.offsetLeft >= next && end <= limit;
        year.style.visibility = fits ? "" : "hidden";
        if (fits) next = end + 5;
      }
    }).observe(ruler);

    $$(".track", sheet).forEach((tr, i) => {
      const s = ym(tr.dataset.start), e = tr.dataset.end === "now" ? now : ym(tr.dataset.end) + 1;
      if (tr.dataset.end === "now") tr.classList.add("is-now");
      const bar = $(".track__bar", tr);
      bar.style.setProperty("--s", pct(s) + "%");
      bar.style.setProperty("--w", Math.max(0.8, pct(e) - pct(s)) + "%");
      bar.style.setProperty("--td", (0.15 + i * 0.09).toFixed(2) + "s");
      const body = $(".track__body", tr), inner = document.createElement("div");
      inner.className = "track__inner";
      while (body.firstChild) inner.appendChild(body.firstChild);
      body.appendChild(inner);
      const btn = $(".track__head", tr);
      const id = "trk" + i; inner.id = id; btn.setAttribute("aria-controls", id);
      const toggle = () => {
        const open = !tr.classList.contains("is-open");
        tr.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", String(open));
        setTimeout(measure, 520);
      };
      btn.addEventListener("click", toggle);
      $(".track__lane", tr).addEventListener("click", toggle);
    });
  })();

  /* ------------------------------------------------------------------------
     9. SKILL CURVES — tiny animation curves with a ball riding them
     ------------------------------------------------------------------------ */
  $$(".curve[data-curve]").forEach((svg, n) => {
    const pts = svg.dataset.curve.split(" ").map((p) => p.split(",").map(Number));
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) { // flat tangents at every key, like a clamped curve
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], dx = (x1 - x0) * 0.45;
      d += ` C${x0 + dx},${y0} ${x1 - dx},${y1} ${x1},${y1}`;
    }
    const path = svg.querySelector("path");
    path.setAttribute("d", d);
    path.id = "cv" + n;
    const NS = "http://www.w3.org/2000/svg";
    pts.forEach(([x, y]) => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", 2.6);
      svg.appendChild(c);
    });
    const len = path.getTotalLength();
    path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
    path.style.transition = "stroke-dashoffset 1.4s cubic-bezier(.65,0,.35,1) .2s";
    if (!reduced) {
      const ball = document.createElementNS(NS, "circle");
      ball.setAttribute("r", 3.4); ball.setAttribute("class", "ball");
      ball.innerHTML = `<animateMotion dur="${2.2 + (n % 3) * 0.4}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;1" keySplines=".65 0 .35 1"><mpath href="#cv${n}"/></animateMotion>`;
      svg.appendChild(ball);
    }
    const card = svg.closest(".reveal");
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { path.style.strokeDashoffset = 0; io.disconnect(); } }, { threshold: 0.4 });
    io.observe(card || svg);
  });

  /* ------------------------------------------------------------------------
     10. PLAYGROUND (arcade.js)
     ------------------------------------------------------------------------ */
  $("#lab").addEventListener("lab-panel-change", () => {
    stopPlay();
    requestAnimationFrame(measure);
  });
  new ResizeObserver(measure).observe($("#lab"));

  /* ------------------------------------------------------------------------
     11. SMALL THINGS
     ------------------------------------------------------------------------ */
  const toastEl = $("#toast"); let toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }
  $("#copyMail").addEventListener("click", async (e) => {
    const v = e.currentTarget.dataset.copy;
    try { await navigator.clipboard.writeText(v); toast("Email copied. Talk soon."); }
    catch { location.href = "mailto:" + v; }
  });
  $("#year").textContent = new Date().getFullYear();
})();
