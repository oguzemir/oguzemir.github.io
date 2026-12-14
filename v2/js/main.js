/* ============================================================
   OĞUZ EMİR - TECHNICAL ARTIST  ·  v2  ·  main.js
   Live node-graph hero, section scrubber, i18n, renderers
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ============================================================
     LANGUAGE
     ============================================================ */
  var LANG_KEY = "oe-lang-v2";
  var lang = localStorage.getItem(LANG_KEY) || "en";
  if (!window.I18N[lang]) lang = "en";

  function t(key) {
    var dict = window.I18N[lang];
    return dict[key] !== undefined ? dict[key] : (window.I18N.en[key] || key);
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.title = t("meta.title");
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", t("meta.desc"));

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    // values below come from our own dictionary, so the markup is trusted
    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      el.innerHTML = t(el.getAttribute("data-i18n-html"));
    });
    document.querySelectorAll(".lang-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lang") === lang);
    });

    renderScrubKeys();
    renderFilters();
    renderSkills();
    renderStack();
    renderTimeline();
    renderProjects();
    restartTypewriter();
  }

  document.querySelectorAll(".lang-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      var next = b.getAttribute("data-lang");
      if (next === lang) return;
      lang = next;
      localStorage.setItem(LANG_KEY, lang);
      applyLang();
    });
  });

  /* ============================================================
     REVEAL ON SCROLL
     ============================================================ */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
      if (e.target.querySelector && e.target.querySelector(".stat-num[data-count]")) {
        animateCounters(e.target);
      }
    });
  }, { threshold: 0.1 });

  function observeReveals(scope) {
    (scope || document).querySelectorAll(".reveal:not(.in)").forEach(function (el) { io.observe(el); });
  }

  var countersDone = false;
  function animateCounters(scope) {
    if (countersDone) return;
    countersDone = true;
    scope.querySelectorAll(".stat-num[data-count]").forEach(function (el) {
      var target = parseInt(el.getAttribute("data-count"), 10);
      if (reduceMotion) { el.textContent = target; return; }
      var start = null;
      function step(ts) {
        if (start === null) start = ts;
        var p = Math.min((ts - start) / 1100, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  /* ============================================================
     SOCIALS
     ============================================================ */
  (function renderSocials() {
    var hero = document.getElementById("heroSocials");
    var contact = document.getElementById("contactSocials");
    if (hero) {
      hero.innerHTML = window.SOCIALS.map(function (s) {
        return '<a class="social" href="' + s.url + '" target="_blank" rel="noopener" ' +
          'aria-label="' + s.name + '" title="' + s.name + '">' + s.icon + "</a>";
      }).join("");
    }
    if (contact) {
      contact.innerHTML = window.SOCIALS.map(function (s) {
        return '<a class="social" href="' + s.url + '" target="_blank" rel="noopener">' +
          s.icon + "<span>" + s.name + "</span><i>" + s.handle + "</i></a>";
      }).join("");
    }
  })();

  /* ============================================================
     SECTION SCRUBBER (left rail)
     ============================================================ */
  var scrubKeys = document.getElementById("scrubKeys");
  var playhead = document.getElementById("scrubPlayhead");

  function renderScrubKeys() {
    if (!scrubKeys) return;
    scrubKeys.innerHTML = window.SECTIONS.map(function (s) {
      return '<button class="skey" type="button" data-target="' + s.id + '" ' +
        'aria-label="' + s.label[lang] + '"><span>' + s.label[lang] + "</span></button>";
    }).join("");
    scrubKeys.querySelectorAll(".skey").forEach(function (k) {
      k.addEventListener("click", function () {
        var el = document.getElementById(k.getAttribute("data-target"));
        if (el) el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      });
    });
    updateScrub();
  }

  function updateScrub() {
    if (!scrubKeys) return;
    var y = window.scrollY + window.innerHeight * 0.35;
    var activeId = window.SECTIONS[0].id;
    window.SECTIONS.forEach(function (s) {
      var el = document.getElementById(s.id);
      if (el && el.offsetTop <= y) activeId = s.id;
    });
    scrubKeys.querySelectorAll(".skey").forEach(function (k) {
      k.classList.toggle("on", k.getAttribute("data-target") === activeId);
    });
    if (playhead) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
      playhead.style.top = "16vh";
      playhead.style.height = (p * window.innerHeight * 0.68) + "px";
    }
  }

  /* ============================================================
     SKILLS + FILTERS
     ============================================================ */
  var activeFilter = "all";

  function groupLabel(g) {
    if (g === "art") return t("skills.groupArt");
    if (g === "tech") return t("skills.groupTech");
    return t("skills.groupPipe");
  }

  function renderFilters() {
    var wrap = document.getElementById("skillFilters");
    if (!wrap) return;
    var defs = [
      { id: "all", label: t("skills.all") },
      { id: "art", label: t("skills.groupArt") },
      { id: "tech", label: t("skills.groupTech") },
      { id: "pipe", label: t("skills.groupPipe") }
    ];
    wrap.innerHTML = defs.map(function (d) {
      return '<button class="filter' + (d.id === activeFilter ? " on" : "") +
        '" type="button" data-filter="' + d.id + '" aria-pressed="' + (d.id === activeFilter) + '">' +
        d.label + "</button>";
    }).join("");
    wrap.querySelectorAll(".filter").forEach(function (b) {
      b.addEventListener("click", function () {
        activeFilter = b.getAttribute("data-filter");
        wrap.querySelectorAll(".filter").forEach(function (o) {
          var on = o === b;
          o.classList.toggle("on", on);
          o.setAttribute("aria-pressed", on);
        });
        applyFilter();
      });
    });
  }

  function applyFilter() {
    document.querySelectorAll(".skill").forEach(function (card) {
      var g = card.getAttribute("data-group");
      card.classList.toggle("out", activeFilter !== "all" && g !== activeFilter);
    });
  }

  function renderSkills() {
    var grid = document.getElementById("skillGrid");
    if (!grid) return;
    grid.innerHTML = window.SKILLS.map(function (s, i) {
      var idx = ("0" + (i + 1)).slice(-2);
      return (
        '<article class="skill reveal" data-group="' + s.group + '">' +
          '<div class="skill-top">' +
            '<span class="mono skill-idx">' + idx + "</span>" +
            '<span class="skill-group ' + s.group + '">' + groupLabel(s.group) + "</span>" +
          "</div>" +
          "<h3>" + s.title[lang] + "</h3>" +
          "<p>" + s.desc[lang] + "</p>" +
          '<div class="tags">' + s.tags.map(function (x) { return '<span class="tag">' + x + "</span>"; }).join("") + "</div>" +
        "</article>"
      );
    }).join("");
    applyFilter();
    observeReveals(grid);
  }

  /* ============================================================
     STACK
     ============================================================ */
  function renderStack() {
    var grid = document.getElementById("stackGrid");
    if (!grid) return;
    var cats = [
      { id: "dcc", label: t("stack.dcc") },
      { id: "engine", label: t("stack.engine") },
      { id: "code", label: t("stack.code") },
      { id: "ops", label: t("stack.ops") }
    ];
    grid.innerHTML = cats.map(function (c) {
      var items = window.STACK.filter(function (s) { return s.cat === c.id; }).map(function (s) {
        var mark = s.logo
          ? '<img src="assets/img/logos/' + s.logo + '.svg" alt="" onerror="this.remove()">'
          : '<span class="stack-dot"></span>';
        return '<div class="stack-item">' + mark + "<span>" + s.name + "</span></div>";
      }).join("");
      return '<div class="stack-col reveal"><h3>' + c.label + "</h3>" + items + "</div>";
    }).join("");
    observeReveals(grid);
  }

  /* ============================================================
     TIMELINE
     ============================================================ */
  var VISIBLE = 5;
  var expanded = false;
  var showFreelance = false;

  function badgeLabel(b) {
    if (b === "now") return t("exp.present");
    if (b === "freelance") return "FREELANCE";
    if (b === "part-time") return lang === "tr" ? "YARI ZAMANLI" : "PART-TIME";
    return "";
  }

  function renderTimeline() {
    var wrap = document.getElementById("timeline");
    if (!wrap) return;
    var jobs = window.EXPERIENCE.filter(function (j) {
      return showFreelance || j.badge !== "freelance";
    });
    wrap.innerHTML = jobs.map(function (j, i) {
      var hide = !expanded && i >= VISIBLE ? " hide" : "";
      var badge = j.badge
        ? '<span class="mono badge' + (j.badge === "now" ? " now" : "") + '">' + badgeLabel(j.badge) + "</span>"
        : "";
      return (
        '<article class="tl reveal' + hide + '">' +
          '<div class="mono tl-date">' + j.date[lang] + badge + "</div>" +
          '<h3 class="tl-role">' + j.role[lang] + "</h3>" +
          '<div class="tl-co"><b>' + j.company + "</b> · " + j.type[lang] + "</div>" +
          '<p class="tl-desc">' + j.desc[lang] + "</p>" +
          '<div class="tags">' + j.tags.map(function (x) { return '<span class="tag">' + x + "</span>"; }).join("") + "</div>" +
        "</article>"
      );
    }).join("");
    var more = document.getElementById("timelineMore");
    if (more) more.textContent = expanded ? t("exp.less") : t("exp.more");
    observeReveals(wrap);
  }

  var freelanceToggle = document.getElementById("freelanceToggle");
  if (freelanceToggle) {
    freelanceToggle.addEventListener("change", function () {
      showFreelance = freelanceToggle.checked;
      renderTimeline();
    });
  }

  var moreBtn = document.getElementById("timelineMore");
  if (moreBtn) {
    moreBtn.addEventListener("click", function () {
      expanded = !expanded;
      renderTimeline();
      if (!expanded) {
        document.getElementById("experience").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      }
    });
  }

  /* ============================================================
     PROJECTS
     ============================================================ */
  function renderProjects() {
    var grid = document.getElementById("projGrid");
    if (!grid) return;
    grid.innerHTML = window.PROJECTS.map(function (p) {
      var defs = p.links || (p.url ? [{ label: null, url: p.url }] : []);
      var links = defs.map(function (l) {
        return '<a class="proj-link" href="' + l.url + '" target="_blank" rel="noopener">' +
          (l.label || t("proj.visit")) + " ↗</a>";
      }).join("");
      var img = "assets/img/projects/" + (p.img || p.slug + ".jpg");
      return (
        '<article class="proj reveal">' +
          '<div class="proj-media">' +
            '<span class="mono proj-year">' + p.year + "</span>" +
            '<div class="proj-fallback">' + p.initials + "</div>" +
            '<img src="' + img + '" alt="' + p.title + '" loading="lazy" onerror="this.remove()">' +
          "</div>" +
          '<div class="proj-body">' +
            '<span class="mono proj-type">' + p.type[lang] + "</span>" +
            '<div class="proj-top"><h3 class="proj-title">' + p.title + "</h3>" +
              '<div class="proj-links">' + links + "</div></div>" +
            '<div class="proj-role">' + p.role[lang] + "</div>" +
            '<p class="proj-desc">' + p.desc[lang] + "</p>" +
            '<div class="tags">' + p.tags.map(function (x) { return '<span class="tag">' + x + "</span>"; }).join("") + "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");
    observeReveals(grid);
  }

  /* ============================================================
     TYPEWRITER
     ============================================================ */
  var typeTimer = null;
  function restartTypewriter() {
    var el = document.getElementById("typewriter");
    if (!el) return;
    clearTimeout(typeTimer);
    var lines = t("hero.roles");
    if (!Array.isArray(lines)) lines = ["technical art"];
    if (reduceMotion) { el.textContent = lines[0]; return; }

    var li = 0, ci = 0, del = false;
    function tick() {
      var cur = lines[li];
      if (!del) {
        ci++;
        el.textContent = cur.slice(0, ci);
        if (ci === cur.length) { del = true; typeTimer = setTimeout(tick, 2000); return; }
        typeTimer = setTimeout(tick, 42 + Math.random() * 46);
      } else {
        ci--;
        el.textContent = cur.slice(0, ci);
        if (ci === 0) { del = false; li = (li + 1) % lines.length; }
        typeTimer = setTimeout(tick, 18);
      }
    }
    tick();
  }

  /* ============================================================
     NAV + SCROLL
     ============================================================ */
  var nav = document.getElementById("nav");
  function onScroll() {
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 24);
    updateScrub();
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", updateScrub);

  var burger = document.getElementById("navBurger");
  var navLinks = document.getElementById("navLinks");
  if (burger && navLinks) {
    burger.addEventListener("click", function () {
      var open = navLinks.classList.toggle("open");
      burger.classList.toggle("open", open);
      burger.setAttribute("aria-expanded", open);
    });
    navLinks.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        navLinks.classList.remove("open");
        burger.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ============================================================
     CV MODAL
     ============================================================ */
  var cvModal = document.getElementById("cvModal");
  var cvFrame = document.getElementById("cvFrame");
  var CV_PDF = "assets/cv/oguz-emir-cv.pdf";

  function openCv() {
    if (!cvFrame.getAttribute("src")) cvFrame.setAttribute("src", CV_PDF + "#view=FitH");
    cvModal.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeCv() {
    cvModal.hidden = true;
    document.body.style.overflow = "";
  }
  document.querySelectorAll(".cv-open").forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); openCv(); });
  });
  if (cvModal) {
    cvModal.querySelectorAll("[data-cv-close]").forEach(function (el) {
      el.addEventListener("click", closeCv);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !cvModal.hidden) closeCv();
    });
  }

  /* ============================================================
     MARQUEE - duplicate until it can loop seamlessly
     ============================================================ */
  var track = document.getElementById("marqueeTrack");
  if (track) {
    track.innerHTML += track.innerHTML;
    var guard = 0;
    while (track.scrollWidth < window.innerWidth * 2 && guard++ < 6) {
      track.innerHTML += track.innerHTML;
    }
  }

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ============================================================
     HERO - LIVE NODE GRAPH
     A shader/blueprint-style dependency graph of the pipeline.
     Nodes evaluate as data packets arrive; nothing follows the cursor.
     ============================================================ */
  (function nodeGraph() {
    var canvas = document.getElementById("graphCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");

    var ACC = "255, 106, 43";      // orange - art / DCC
    var TEAL = "53, 224, 208";     // teal   - tech / tools
    var VIO = "154, 166, 255";     // violet - engines

    // x/y are relative (0..1) inside the canvas
    var NODES = [
      { id: "maya",   x: 0.15, y: 0.14, label: "MAYA",       kind: "SOURCE", c: ACC },
      { id: "blend",  x: 0.15, y: 0.45, label: "BLENDER",    kind: "SOURCE", c: ACC },
      { id: "spine",  x: 0.15, y: 0.79, label: "SPINE2D",    kind: "SOURCE", c: ACC },
      { id: "rig",    x: 0.48, y: 0.20, label: "RIG SYSTEM", kind: "BUILD",  c: TEAL },
      { id: "tools",  x: 0.48, y: 0.52, label: "PY / MEL",   kind: "TOOL",   c: TEAL },
      { id: "anim",   x: 0.48, y: 0.84, label: "ANIM LAYER", kind: "BUILD",  c: TEAL },
      { id: "unreal", x: 0.82, y: 0.30, label: "UNREAL 5",   kind: "ENGINE", c: VIO },
      { id: "unity",  x: 0.82, y: 0.68, label: "UNITY",      kind: "ENGINE", c: VIO }
    ];

    var LINKS = [
      ["maya", "rig"], ["blend", "rig"], ["maya", "tools"],
      ["blend", "anim"], ["spine", "anim"], ["tools", "rig"],
      ["rig", "unreal"], ["rig", "unity"], ["anim", "unity"], ["anim", "unreal"]
    ];

    var byId = {};
    NODES.forEach(function (n) {
      byId[n.id] = n;
      n.flash = 0;
      n.seed = Math.random() * Math.PI * 2;
    });

    var packets = LINKS.map(function (l, i) {
      return {
        from: byId[l[0]],
        to: byId[l[1]],
        t: -(i * 0.07 + Math.random() * 0.25),
        speed: 0.34 + Math.random() * 0.22
      };
    });

    var W = 0, H = 0, NW = 0, NH = 0, dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      NW = Math.max(64, Math.min(W * 0.2, 112));
      NH = Math.max(28, Math.min(H * 0.1, 38));
    }

    function nodePos(n, tSec) {
      // slow independent drift so the graph breathes without chasing anything
      var dx = Math.sin(tSec * 0.28 + n.seed) * W * 0.008;
      var dy = Math.cos(tSec * 0.23 + n.seed * 1.7) * H * 0.012;
      return {
        x: n.x * W - NW / 2 + dx,
        y: n.y * (H - NH - 16) + 8 + dy
      };
    }

    function bez(p, a, b) {
      // cubic bezier with horizontal handles, like a blueprint wire
      var d = Math.max(36, (b.x - a.x) * 0.55);
      var c1x = a.x + d, c1y = a.y, c2x = b.x - d, c2y = b.y;
      var v = 1 - p;
      return {
        x: v * v * v * a.x + 3 * v * v * p * c1x + 3 * v * p * p * c2x + p * p * p * b.x,
        y: v * v * v * a.y + 3 * v * v * p * c1y + 3 * v * p * p * c2y + p * p * p * b.y,
        c1x: c1x, c1y: c1y, c2x: c2x, c2y: c2y
      };
    }

    function drawBackdrop() {
      ctx.fillStyle = "rgba(233, 235, 241, 0.05)";
      var gap = 26;
      for (var x = gap; x < W; x += gap) {
        for (var y = gap; y < H; y += gap) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    function drawNode(n, pos) {
      var x = pos.x, y = pos.y, w = NW, h = NH, r = 4;
      var flash = n.flash;

      // glow while evaluating
      if (flash > 0.01) {
        ctx.save();
        ctx.shadowColor = "rgba(" + n.c + ", " + (0.55 * flash) + ")";
        ctx.shadowBlur = 22 * flash;
      }

      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fillStyle = "rgba(10, 12, 17, 0.94)";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(" + n.c + ", " + (0.3 + flash * 0.6) + ")";
      ctx.stroke();
      if (flash > 0.01) ctx.restore();

      // header strip
      ctx.fillStyle = "rgba(" + n.c + ", " + (0.5 + flash * 0.5) + ")";
      ctx.fillRect(x + 1, y + 1, w - 2, 2.5);

      // labels
      ctx.textBaseline = "middle";
      ctx.font = "500 6.5px " + MONO;
      ctx.fillStyle = "rgba(" + n.c + ", 0.75)";
      ctx.fillText(n.kind, x + 9, y + h * 0.35);

      ctx.font = "700 9.5px " + MONO;
      ctx.fillStyle = "rgba(233, 235, 241, " + (0.72 + flash * 0.28) + ")";
      ctx.fillText(n.label, x + 9, y + h * 0.68);

      // sockets
      ctx.fillStyle = "rgba(" + n.c + ", 0.85)";
      ctx.beginPath(); ctx.arc(x, y + h / 2, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w, y + h / 2, 2.6, 0, Math.PI * 2); ctx.fill();
    }

    var MONO = '"JetBrains Mono", ui-monospace, monospace';

    var lastFpsAt = 0, frames = 0, fps = 0, lastEval = "";
    var gpFps = document.querySelector("#gpFps b");
    var gpNodes = document.querySelector("#gpNodes b");
    var gpEval = document.querySelector("#gpEval b");
    if (gpNodes) gpNodes.textContent = NODES.length;

    var prev = 0;

    function frame(now) {
      var dt = prev ? Math.min((now - prev) / 1000, 0.05) : 0.016;
      prev = now;
      var tSec = now / 1000;

      ctx.clearRect(0, 0, W, H);
      drawBackdrop();

      var pos = {};
      NODES.forEach(function (n) { pos[n.id] = nodePos(n, tSec); });

      // ---- wires ----
      packets.forEach(function (pk) {
        var a = pos[pk.from.id], b = pos[pk.to.id];
        var from = { x: a.x + NW, y: a.y + NH / 2 };
        var to = { x: b.x, y: b.y + NH / 2 };
        var g = bez(0, from, to);

        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.bezierCurveTo(g.c1x, g.c1y, g.c2x, g.c2y, to.x, to.y);
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(233, 235, 241, 0.10)";
        ctx.stroke();
        pk._from = from;
        pk._to = to;
      });

      // ---- packets ----
      packets.forEach(function (pk) {
        pk.t += pk.speed * dt;
        if (pk.t >= 1) {
          pk.t = -Math.random() * 0.45;
          pk.to.flash = 1;
          lastEval = pk.to.label;
        }
        if (pk.t < 0) return;

        var col = pk.from.c;
        // short comet trail along the wire
        for (var i = 0; i < 7; i++) {
          var tt = pk.t - i * 0.028;
          if (tt < 0) break;
          var p = bez(tt, pk._from, pk._to);
          var a = (1 - i / 7) * 0.9;
          ctx.fillStyle = "rgba(" + col + ", " + a * 0.55 + ")";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.4 - i * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
        var head = bez(pk.t, pk._from, pk._to);
        var grd = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 11);
        grd.addColorStop(0, "rgba(" + col + ", 0.4)");
        grd.addColorStop(1, "rgba(" + col + ", 0)");
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(head.x, head.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.beginPath(); ctx.arc(head.x, head.y, 1.9, 0, Math.PI * 2); ctx.fill();
      });

      // ---- nodes ----
      NODES.forEach(function (n) {
        n.flash = Math.max(0, n.flash - dt * 1.6);
        drawNode(n, pos[n.id]);
      });

      // ---- readouts ----
      frames++;
      if (now - lastFpsAt > 500) {
        fps = Math.round((frames * 1000) / (now - lastFpsAt));
        frames = 0;
        lastFpsAt = now;
        if (gpFps) gpFps.textContent = fps;
        if (gpEval) gpEval.textContent = lastEval || "-";
      }
    }

    resize();
    window.addEventListener("resize", resize);

    if (reduceMotion) {
      // one static, fully-wired frame
      packets.forEach(function (pk, i) { pk.t = 0.2 + (i % 5) * 0.15; });
      frame(performance.now());
      if (gpFps) gpFps.textContent = "static";
      return;
    }

    var running = true;
    function loop(now) {
      if (!running) return;
      frame(now);
      requestAnimationFrame(loop);
    }
    frame(performance.now());
    requestAnimationFrame(loop);

    new IntersectionObserver(function (entries) {
      var visible = entries[0].isIntersecting;
      if (visible && !running) {
        running = true;
        prev = 0;
        requestAnimationFrame(loop);
      } else {
        running = visible;
      }
    }, { threshold: 0.02 }).observe(canvas);
  })();

  /* ============================================================
     INIT
     ============================================================ */
  applyLang();
  observeReveals(document);
  onScroll();
})();
