/* ============================================================
   OĞUZ EMİR - v3  ·  apps.js
   One entry per Dock app: icon, default window size, renderer.
   A renderer may return a cleanup function (run on window close).
   ============================================================ */
(function () {
  "use strict";

  /* ---------- icon helpers ---------- */
  function sq(id, c1, c2, inner) {
    return '<svg class="dock-art" viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/>' +
      "</linearGradient></defs>" +
      '<rect width="100" height="100" rx="23" fill="url(#' + id + ')"/>' +
      '<rect width="100" height="100" rx="23" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1.5"/>' +
      inner + "</svg>";
  }

  var ICONS = {
    about: '<img class="dock-art" src="assets/img/profile.jpg" alt="" ' +
      'style="object-fit:cover;box-shadow:0 0 0 1.5px rgba(255,255,255,.22) inset" ' +
      'onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'dock-art\',style:\'background:#ff6a2b;border-radius:12px\'}))">',

    skills: sq("g-sk", "#ffb02e", "#ff5a1f",
      '<g fill="#fff"><circle cx="34" cy="34" r="7"/><circle cx="66" cy="34" r="7"/>' +
      '<circle cx="34" cy="66" r="7"/><circle cx="66" cy="66" r="7"/>' +
      '<path d="M41 34h18M34 41v18M66 41v18M41 66h18" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/></g>'),

    stack: sq("g-st", "#a97bff", "#6a3ff0",
      '<g fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round">' +
      '<path d="M50 24 76 37 50 50 24 37z" fill="#fff" stroke="none"/>' +
      '<path d="M24 50l26 13 26-13" opacity=".8"/><path d="M24 63l26 13 26-13" opacity=".5"/></g>'),

    experience: sq("g-ex", "#8e97ab", "#4a5163",
      '<g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round">' +
      '<circle cx="50" cy="52" r="23"/><path d="M50 40v13l9 6"/>' +
      '<path d="M38 27h24" stroke-width="6"/></g>'),

    projects: sq("g-pr", "#5fb4ff", "#1f6fe0",
      '<path d="M24 34h20l6 7h26a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V38a4 4 0 0 1 4-4z" ' +
      'fill="rgba(255,255,255,.95)"/><path d="M20 46h60v27a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" fill="rgba(255,255,255,.72)"/>'),

    rigs: sq("g-rg", "#ff7ba8", "#e0245e",
      '<g stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none">' +
      '<path d="M34 42L66 58"/></g>' +
      '<circle cx="31" cy="40" r="9" fill="#fff"/><circle cx="69" cy="60" r="9" fill="#fff"/>'),

    contact: sq("g-ct", "#59c4ff", "#1170e4",
      '<g fill="#fff"><rect x="21" y="32" width="58" height="38" rx="6"/></g>' +
      '<path d="M23 36l27 20 27-20" fill="none" stroke="#1170e4" stroke-width="5" stroke-linejoin="round"/>'),

    cv: sq("g-cv", "#f6f7fa", "#c9ced9",
      '<g fill="#6b7280"><rect x="30" y="26" width="40" height="52" rx="5" fill="#fff"/>' +
      '<path d="M37 40h26M37 50h26M37 60h17" stroke="#9aa3b2" stroke-width="4" stroke-linecap="round"/></g>' +
      '<path d="M60 26l10 10H60z" fill="#ff6a2b"/>'),

    terminal: sq("g-tm", "#3b3f4a", "#15171d",
      '<rect x="14" y="20" width="72" height="60" rx="8" fill="#0b0d12"/>' +
      '<path d="M28 40l10 8-10 8M46 58h20" stroke="#35e0d0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'),

    browser: sq("g-br", "#6fd0ff", "#1268d8",
      '<circle cx="50" cy="50" r="30" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="3"/>' +
      '<path d="M66 34L56 56 34 66 44 44z" fill="#fff"/>' +
      '<path d="M56 56L44 44 66 34z" fill="#ff5f57"/>'),

    game: sq("g-gm", "#ffb3e6", "#a021d6",
      '<path d="M50 24l16 12-6 20H40l-6-20z" fill="#ffd23f"/>' +
      '<circle cx="34" cy="68" r="9" fill="#35e0d0"/>' +
      '<circle cx="66" cy="68" r="9" fill="#ff6a2b"/>'),

    smash: sq("g-sm", "#ffd36e", "#e05a1f",
      '<rect x="24" y="52" width="16" height="30" rx="3" fill="#8a5a2b"/>' +
      '<rect x="44" y="52" width="16" height="30" rx="3" fill="#8a5a2b"/>' +
      '<rect x="20" y="40" width="44" height="11" rx="3" fill="#6f4520"/>' +
      '<rect x="32" y="24" width="20" height="16" rx="3" fill="#5ce68a"/>' +
      '<circle cx="76" cy="34" r="11" fill="#fff"/>'),

    wallpaper: sq("g-wp", "#8ad2ff", "#4b3bd6",
      '<rect x="20" y="26" width="60" height="44" rx="6" fill="rgba(255,255,255,.92)"/>' +
      '<path d="M20 60l16-16 12 11 14-15 18 20v4a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill="#4b8cf0"/>' +
      '<circle cx="63" cy="40" r="6" fill="#ffd23f"/>'),

    graph: sq("g-gp", "#4ee7d8", "#0f9b8e",
      '<g fill="none" stroke="#fff" stroke-width="4.5">' +
      '<rect x="18" y="26" width="24" height="15" rx="4"/><rect x="58" y="59" width="24" height="15" rx="4"/>' +
      '<path d="M42 33.5c14 0 2 33 16 33" stroke-linecap="round"/></g>' +
      '<circle cx="46" cy="33.5" r="4" fill="#fff"/><circle cx="54" cy="66.5" r="4" fill="#fff"/>')
  };

  /* ---------- small builders ---------- */
  function tagRow(tags) {
    return '<div class="tags">' + tags.map(function (x) { return '<span class="tag">' + x + "</span>"; }).join("") + "</div>";
  }

  /* ============================================================
     APPS
     ============================================================ */
  window.APPS = {

    /* ---------------- About Me ---------------- */
    about: {
      key: "app.about",
      icon: ICONS.about,
      w: 660, h: 540,
      render: function (body, ctx) {
        var t = ctx.t;
        body.innerHTML =
          '<div class="about-head">' +
            '<div class="about-photo"><img src="assets/img/profile.jpg" alt="Oğuz Emir" onerror="this.closest(\'.about-photo\').remove()"></div>' +
            "<div>" +
              '<div class="about-name">' + t("mac.name") + "</div>" +
              '<div class="about-role">' + t("mac.tagline").toUpperCase() + "</div>" +
              '<span class="about-badge"><span class="pulse"></span>' + t("hero.status") + "</span>" +
            "</div>" +
          "</div>" +
          '<p class="about-lead">' + t("about.lead") + "</p>" +
          "<p>" + t("about.p1") + "</p>" +
          "<p>" + t("about.p2") + "</p>" +
          '<div class="card" style="margin-top:18px">' +
            '<span class="kicker" style="color:var(--accent-2)">' + t("about.nowTitle").toUpperCase() + "</span>" +
            "<p style=\"margin:0\">" + t("about.nowText") + "</p>" +
          "</div>" +
          '<div class="stats">' +
            '<div class="stat"><b>8</b><span>' + t("about.stat1") + "</span></div>" +
            '<div class="stat"><b>10</b><span>' + t("about.stat2") + "</span></div>" +
            '<div class="stat"><b>6</b><span>' + t("about.stat3") + "</span></div>" +
            '<div class="stat"><b>∞</b><span>' + t("about.stat4") + "</span></div>" +
          "</div>";
      }
    },

    /* ---------------- About This Mac ---------------- */
    aboutmac: {
      key: "app.aboutmac",
      icon: ICONS.about,
      w: 440, h: 500,
      hiddenFromDock: true,
      render: function (body, ctx) {
        var t = ctx.t;
        body.innerHTML =
          '<div class="atm">' +
            '<div class="atm-photo"><img src="assets/img/profile.jpg" alt="Oğuz Emir" onerror="this.closest(\'.atm-photo\').remove()"></div>' +
            "<h2>" + t("mac.name") + "</h2>" +
            '<p class="sub">' + t("mac.tagline") + "</p>" +
            '<dl class="spec">' +
              "<dt>" + t("mac.role") + "</dt><dd>" + t("mac.roleVal") + "</dd>" +
              "<dt>" + t("mac.chip") + "</dt><dd>" + t("mac.chipVal") + "</dd>" +
              "<dt>" + t("mac.engine") + "</dt><dd>" + t("mac.engineVal") + "</dd>" +
              "<dt>" + t("mac.memory") + "</dt><dd>" + t("mac.memoryVal") + "</dd>" +
              "<dt>" + t("mac.location") + "</dt><dd>" + t("mac.locationVal") + "</dd>" +
            "</dl>" +
            '<button class="btn" type="button" data-open="about">' + t("mac.more") + "</button>" +
          "</div>";
        body.querySelector("[data-open]").addEventListener("click", function () { ctx.open("about"); });
      }
    },

    /* ---------------- Core Skills ---------------- */
    skills: {
      key: "app.skills",
      icon: ICONS.skills,
      w: 780, h: 580,
      render: function (body, ctx) {
        var t = ctx.t, lang = ctx.lang;
        var groups = [
          { id: "all", label: t("skills.all") },
          { id: "art", label: t("skills.groupArt") },
          { id: "tech", label: t("skills.groupTech") },
          { id: "pipe", label: t("skills.groupPipe") }
        ];
        function gLabel(g) {
          return g === "art" ? t("skills.groupArt") : g === "tech" ? t("skills.groupTech") : t("skills.groupPipe");
        }
        body.innerHTML =
          '<span class="kicker">' + t("skills.kicker") + "</span>" +
          "<h2>" + t("skills.title") + "</h2>" +
          '<p style="margin-bottom:16px">' + t("skills.sub") + "</p>" +
          '<div class="seg">' + groups.map(function (g, i) {
            return '<button type="button" data-g="' + g.id + '"' + (i === 0 ? ' class="on"' : "") + ">" + g.label + "</button>";
          }).join("") + "</div>" +
          '<div class="grid-2">' + window.SKILLS.map(function (s, i) {
            return '<article class="skill" data-group="' + s.group + '">' +
              '<div class="skill-top"><span class="skill-idx">' + ("0" + (i + 1)).slice(-2) + "</span>" +
              '<span class="chip ' + s.group + '">' + gLabel(s.group) + "</span></div>" +
              "<h3>" + s.title[lang] + "</h3><p>" + s.desc[lang] + "</p>" + tagRow(s.tags) +
              "</article>";
          }).join("") + "</div>";

        body.querySelectorAll(".seg button").forEach(function (b) {
          b.addEventListener("click", function () {
            var g = b.getAttribute("data-g");
            body.querySelectorAll(".seg button").forEach(function (o) { o.classList.toggle("on", o === b); });
            body.querySelectorAll(".skill").forEach(function (card) {
              card.classList.toggle("out", g !== "all" && card.getAttribute("data-group") !== g);
            });
          });
        });
      }
    },

    /* ---------------- Stack ---------------- */
    stack: {
      key: "app.stack",
      icon: ICONS.stack,
      w: 660, h: 470,
      render: function (body, ctx) {
        var t = ctx.t;
        var cats = [
          { id: "dcc", label: t("stack.dcc") },
          { id: "engine", label: t("stack.engine") },
          { id: "code", label: t("stack.code") },
          { id: "ops", label: t("stack.ops") }
        ];
        body.innerHTML =
          '<span class="kicker">' + t("stack.kicker") + "</span>" +
          "<h2>" + t("stack.title") + "</h2>" +
          '<p style="margin-bottom:16px">' + t("stack.sub") + "</p>" +
          '<div class="stack-grid">' + cats.map(function (c) {
            var items = window.STACK.filter(function (s) { return s.cat === c.id; }).map(function (s) {
              var mark = s.logo
                ? '<img src="assets/img/logos/' + s.logo + '.svg" alt="" onerror="this.remove()">'
                : '<span class="stack-dot"></span>';
              return '<div class="stack-item">' + mark + "<span>" + s.name + "</span></div>";
            }).join("");
            return '<div class="stack-col"><h3>' + c.label + "</h3>" + items + "</div>";
          }).join("") + "</div>";
      }
    },

    /* ---------------- Experience ---------------- */
    experience: {
      key: "app.experience",
      icon: ICONS.experience,
      w: 700, h: 600,
      render: function (body, ctx) {
        var t = ctx.t, lang = ctx.lang;
        var VISIBLE = 5, expanded = false, freelance = false;

        function badge(b) {
          if (b === "now") return t("exp.present");
          if (b === "freelance") return "FREELANCE";
          if (b === "part-time") return lang === "tr" ? "YARI ZAMANLI" : "PART-TIME";
          return "";
        }

        body.innerHTML =
          '<span class="kicker">' + t("exp.kicker") + "</span>" +
          "<h2>" + t("exp.title") + "</h2>" +
          '<label class="switch"><input type="checkbox" data-freelance>' +
            '<span class="sw-track"><span class="sw-thumb"></span></span>' +
            "<span>" + t("exp.freelance") + "</span></label>" +
          '<div class="tline" data-list></div>' +
          '<div class="more-wrap"><button class="btn ghost" type="button" data-more></button></div>';

        var list = body.querySelector("[data-list]");
        var moreBtn = body.querySelector("[data-more]");

        function draw() {
          var jobs = window.EXPERIENCE.filter(function (j) { return freelance || j.badge !== "freelance"; });
          list.innerHTML = jobs.map(function (j, i) {
            var cls = "job" + (j.badge === "now" ? " now" : "") + (!expanded && i >= VISIBLE ? " hide" : "");
            var bd = j.badge ? '<span class="badge' + (j.badge === "now" ? " on" : "") + '">' + badge(j.badge) + "</span>" : "";
            return '<article class="' + cls + '">' +
              '<div class="job-date">' + j.date[lang] + bd + "</div>" +
              "<h3>" + j.role[lang] + "</h3>" +
              '<div class="job-co"><b>' + j.company + "</b> · " + j.type[lang] + "</div>" +
              "<p>" + j.desc[lang] + "</p>" + tagRow(j.tags) +
              "</article>";
          }).join("");
          moreBtn.textContent = expanded ? t("exp.less") : t("exp.more");
          moreBtn.hidden = jobs.length <= VISIBLE;
        }

        body.querySelector("[data-freelance]").addEventListener("change", function (e) {
          freelance = e.target.checked;
          draw();
        });
        moreBtn.addEventListener("click", function () {
          expanded = !expanded;
          draw();
          if (!expanded) body.scrollTo({ top: 0, behavior: "smooth" });
        });
        draw();
      }
    },

    /* ---------------- Projects ---------------- */
    projects: {
      key: "app.projects",
      icon: ICONS.projects,
      w: 840, h: 600,
      render: function (body, ctx) {
        var t = ctx.t, lang = ctx.lang;
        body.innerHTML =
          '<span class="kicker">' + t("proj.kicker") + "</span>" +
          "<h2>" + t("proj.title") + "</h2>" +
          '<p style="margin-bottom:16px">' + t("proj.sub") + "</p>" +
          '<div class="proj-grid">' + window.PROJECTS.map(function (p) {
            var defs = p.links || (p.url ? [{ label: null, url: p.url }] : []);
            var links = defs.map(function (l) {
              return '<a href="' + l.url + '" target="_blank" rel="noopener">' + (l.label || t("proj.visit")) + " ↗</a>";
            }).join("");
            var img = "assets/img/projects/" + (p.img || p.slug + ".jpg");
            return '<article class="proj">' +
              '<div class="proj-media"><span class="proj-year">' + p.year + "</span>" +
                '<div class="proj-fallback">' + p.initials + "</div>" +
                '<img src="' + img + '" alt="' + p.title + '" loading="lazy" onerror="this.remove()"></div>' +
              '<div class="proj-body"><span class="proj-type">' + p.type[lang] + "</span>" +
                "<h3>" + p.title + "</h3>" +
                '<div class="proj-role">' + p.role[lang] + "</div>" +
                "<p>" + p.desc[lang] + "</p>" +
                (links ? '<div class="proj-links">' + links + "</div>" : "") +
              "</div></article>";
          }).join("") + "</div>";
      }
    },

    /* ---------------- Free Rigs ---------------- */
    rigs: {
      key: "app.rigs",
      icon: ICONS.rigs,
      w: 500, h: 380,
      render: function (body, ctx) {
        var t = ctx.t;
        body.innerHTML =
          '<div class="rigs">' +
            '<span class="kicker">' + t("rigs.tag") + "</span>" +
            "<h2>" + t("rigs.title") + "</h2>" +
            "<p>" + t("rigs.desc") + "</p>" +
            '<a class="btn" href="https://physicss.gumroad.com/" target="_blank" rel="noopener">' +
              t("rigs.cta") + " ↗</a>" +
          "</div>";
      }
    },

    /* ---------------- Contact ---------------- */
    contact: {
      key: "app.contact",
      icon: ICONS.contact,
      w: 580, h: 520,
      render: function (body, ctx) {
        var t = ctx.t;
        body.innerHTML =
          '<span class="kicker">' + t("contact.kicker") + "</span>" +
          "<h2>" + t("contact.title") + "</h2>" +
          '<p style="margin-bottom:16px">' + t("contact.desc") + "</p>" +
          '<div class="card">' +
            '<div class="crow"><b>' + t("contact.mailLabel") + '</b><a class="link mono" href="mailto:oguzyeager@gmail.com">oguzyeager@gmail.com</a></div>' +
            '<div class="crow"><b>' + t("contact.locLabel") + '</b><span class="mono" style="font-size:12.5px">' + t("contact.loc") + "</span></div>" +
          "</div>" +
          '<div class="socials">' + window.SOCIALS.map(function (s) {
            return '<a class="social" href="' + s.url + '" target="_blank" rel="noopener">' +
              s.icon + "<span>" + s.name + "</span><i>" + s.handle + "</i></a>";
          }).join("") + "</div>";
      }
    },

    /* ---------------- CV (Preview) ---------------- */
    cv: {
      key: "app.cv",
      icon: ICONS.cv,
      w: 720, h: 660,
      flush: true,
      render: function (body, ctx) {
        body.innerHTML =
          '<div class="cv-wrap">' +
            '<div class="cv-bar"><span class="mono">oguz-emir-cv.pdf</span>' +
            '<a class="link" href="assets/cv/oguz-emir-cv.pdf" target="_blank" rel="noopener">' + ctx.t("cv.newtab") + "</a></div>" +
            '<iframe src="assets/cv/oguz-emir-cv.pdf#view=FitH" title="CV"></iframe>' +
          "</div>";
      }
    },

    /* ---------------- Terminal ---------------- */
    terminal: {
      key: "app.terminal",
      icon: ICONS.terminal,
      w: 640, h: 380,
      flush: true,
      titleKey: "term.title",
      render: function (body, ctx) {
        var lines = ctx.t("term.lines");
        if (!Array.isArray(lines)) lines = ["whoami"];
        var pre = document.createElement("div");
        pre.className = "term";
        body.appendChild(pre);

        var PROMPT = '<span class="p">oguz@techart</span> <span class="out">~</span> % ';
        var out = "";
        var li = 0, ci = 0;
        var timer = null;
        var stopped = false;

        function render(active) {
          pre.innerHTML = out + active + '<span class="term-caret"></span>';
          body.scrollTop = body.scrollHeight;
        }

        function tick() {
          if (stopped) return;
          if (li >= lines.length) {
            render("");
            return;
          }
          var isCmd = li % 2 === 0;
          var text = lines[li];

          if (!isCmd) {
            // output lines appear at once
            out += '<span class="out">' + text + "</span>\n";
            li++;
            timer = setTimeout(tick, 320);
            render("");
            return;
          }

          if (ci === 0) render(PROMPT);
          ci++;
          render(PROMPT + '<span class="cmd">' + text.slice(0, ci) + "</span>");
          if (ci >= text.length) {
            out += PROMPT + '<span class="cmd">' + text + "</span>\n";
            ci = 0;
            li++;
            timer = setTimeout(tick, 480);
            return;
          }
          timer = setTimeout(tick, 34 + Math.random() * 46);
        }

        timer = setTimeout(tick, 320);
        return function cleanup() {
          stopped = true;
          clearTimeout(timer);
        };
      }
    },

    /* ---------------- Safari (browser) ---------------- */
    browser: {
      key: "app.browser",
      icon: ICONS.browser,
      w: 900, h: 640,
      flush: true,
      render: function (body, ctx) {
        var t = ctx.t;

        // same-origin pages can be framed; everything else opens for real
        var MINE = [
          { name: "Portfolio (v2)", url: "../v2/", frame: true, tag: "oguzemir.github.io/v2" },
          { name: "Portfolio (v1)", url: "../v1/", frame: true, tag: "oguzemir.github.io/v1" }
        ];
        var LINKS = window.SOCIALS.map(function (s) {
          return { name: s.name, url: s.url, frame: false, tag: s.handle };
        }).concat([
          { name: "Rise Online World", url: "https://www.riseonlineworld.com/", frame: false, tag: "riseonlineworld.com" },
          { name: "V.O.L.T on Steam", url: "https://store.steampowered.com/app/3413390/VOLT/", frame: false, tag: "steampowered.com" }
        ]);

        function tile(l) {
          var initials = l.name.replace(/[^A-Za-z0-9 ]/g, "").split(" ")
            .map(function (w) { return w[0] || ""; }).join("").slice(0, 2).toUpperCase();
          return '<button class="br-tile" type="button" data-url="' + l.url + '" data-frame="' + (l.frame ? 1 : 0) + '">' +
            '<span class="br-tile-art">' + initials + "</span>" +
            "<b>" + l.name + "</b><i>" + l.tag + "</i></button>";
        }

        body.innerHTML =
          '<div class="br">' +
            '<div class="br-bar">' +
              '<span class="br-nav">' +
                '<button type="button" data-back aria-label="Back">‹</button>' +
                '<button type="button" data-home aria-label="Start page">⌂</button>' +
                '<button type="button" data-reload aria-label="Reload">↻</button>' +
              "</span>" +
              '<form class="br-url"><input type="text" spellcheck="false" placeholder="' + t("browser.url") + '">' +
              '<button type="submit">' + t("browser.go") + "</button></form>" +
            "</div>" +
            '<div class="br-view">' +
              '<div class="br-start">' +
                '<form class="br-google"><span class="br-g">Search</span>' +
                '<input type="text" spellcheck="false" placeholder="' + t("browser.url") + '">' +
                '<button type="submit">' + t("browser.go") + "</button></form>" +
                "<h4>" + t("browser.mine") + "</h4>" +
                '<div class="br-tiles">' + MINE.map(tile).join("") + "</div>" +
                "<h4>" + t("browser.favs") + "</h4>" +
                '<div class="br-tiles">' + LINKS.map(tile).join("") + "</div>" +
                '<p class="br-note">' + t("browser.note") + "</p>" +
              "</div>" +
              '<iframe title="Browser" hidden></iframe>' +
            "</div>" +
            '<div class="br-toast" hidden></div>' +
          "</div>";

        var start = body.querySelector(".br-start");
        var frame = body.querySelector("iframe");
        var toast = body.querySelector(".br-toast");
        var urlInput = body.querySelector(".br-url input");
        var toastTimer = null;

        function say(msg) {
          toast.textContent = msg;
          toast.hidden = false;
          clearTimeout(toastTimer);
          toastTimer = setTimeout(function () { toast.hidden = true; }, 2600);
        }

        function goHome() {
          frame.hidden = true;
          frame.removeAttribute("src");
          start.hidden = false;
          urlInput.value = "";
        }

        function openFramed(url, label) {
          start.hidden = true;
          frame.hidden = false;
          frame.setAttribute("src", url);
          urlInput.value = label || url;
        }

        function openReal(url) {
          window.open(url, "_blank", "noopener");
          say(t("browser.opened"));
        }

        function navigate(raw) {
          var v = String(raw || "").trim();
          if (!v) return;
          if (/^(\.\.?\/|\/)/.test(v)) { openFramed(v, v); return; }
          var looksUrl = /^https?:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v);
          if (looksUrl) openReal(/^https?:\/\//i.test(v) ? v : "https://" + v);
          else openReal("https://www.google.com/search?q=" + encodeURIComponent(v));
        }

        body.querySelectorAll(".br-tile").forEach(function (b) {
          b.addEventListener("click", function () {
            var url = b.getAttribute("data-url");
            if (b.getAttribute("data-frame") === "1") openFramed(url, b.querySelector("i").textContent);
            else openReal(url);
          });
        });
        body.querySelector("[data-home]").addEventListener("click", goHome);
        body.querySelector("[data-back]").addEventListener("click", goHome);
        body.querySelector("[data-reload]").addEventListener("click", function () {
          var src = frame.getAttribute("src");
          if (!frame.hidden && src) frame.setAttribute("src", src);
        });
        body.querySelectorAll("form").forEach(function (f) {
          f.addEventListener("submit", function (e) {
            e.preventDefault();
            navigate(f.querySelector("input").value);
          });
        });

        return function () { clearTimeout(toastTimer); };
      }
    },

    /* ---------------- Gem Rig (match 3) ---------------- */
    game: {
      key: "app.game",
      icon: ICONS.game,
      w: 520, h: 680,
      flush: true,
      titleKey: "game.title",
      render: function (body, ctx) {
        var t = ctx.t;
        body.innerHTML =
          '<div class="g3">' +
            '<div class="g3-hud">' +
              '<div class="g3-stat"><span>' + t("game.score") + '</span><b data-score>0</b></div>' +
              '<div class="g3-stat"><span>' + t("game.best") + '</span><b data-best>0</b></div>' +
              '<div class="g3-stat"><span>' + t("game.moves") + '</span><b data-moves>0</b></div>' +
              '<div class="g3-actions">' +
                '<button class="g3-btn" type="button" data-sound aria-label="Sound">🔊</button>' +
                '<button class="g3-btn" type="button" data-new>' + t("game.new") + "</button>" +
              "</div>" +
            "</div>" +
            '<div class="g3-stage"><canvas></canvas><div class="g3-over" hidden></div></div>' +
            '<p class="g3-howto">' + t("game.howto") + "</p>" +
          "</div>";

        return window.startMatch3(body.querySelector("canvas"), {
          t: t,
          scoreEl: body.querySelector("[data-score]"),
          bestEl: body.querySelector("[data-best]"),
          movesEl: body.querySelector("[data-moves]"),
          overlay: body.querySelector(".g3-over"),
          newBtn: body.querySelector("[data-new]"),
          soundBtn: body.querySelector("[data-sound]")
        });
      }
    },

    /* ---------------- Rig Smash (physics puzzle) ---------------- */
    smash: {
      key: "app.smash",
      icon: ICONS.smash,
      w: 640, h: 560,
      flush: true,
      titleKey: "smash.title",
      render: function (body, ctx) {
        var t = ctx.t;
        body.innerHTML =
          '<div class="g3">' +
            '<div class="g3-hud">' +
              '<div class="g3-stat"><span>' + t("smash.level") + '</span><b data-level>1/3</b></div>' +
              '<div class="g3-stat"><span>' + t("smash.balls") + '</span><b data-balls>0</b></div>' +
              '<div class="g3-stat"><span>' + t("game.score") + '</span><b data-score>0</b></div>' +
              '<div class="g3-stat"><span>' + t("game.best") + '</span><b data-best>0</b></div>' +
              '<div class="g3-actions">' +
                '<button class="g3-btn" type="button" data-sound aria-label="Sound">🔊</button>' +
                '<button class="g3-btn" type="button" data-new>' + t("game.new") + "</button>" +
              "</div>" +
            "</div>" +
            '<div class="g3-stage"><canvas></canvas><div class="g3-over" hidden></div></div>' +
            '<p class="g3-howto">' + t("smash.howto") + "</p>" +
          "</div>";

        return window.startSmash(body.querySelector("canvas"), {
          t: t,
          levelEl: body.querySelector("[data-level]"),
          ballsEl: body.querySelector("[data-balls]"),
          scoreEl: body.querySelector("[data-score]"),
          bestEl: body.querySelector("[data-best]"),
          overlay: body.querySelector(".g3-over"),
          newBtn: body.querySelector("[data-new]"),
          soundBtn: body.querySelector("[data-sound]")
        });
      }
    },

    /* ---------------- Wallpaper / desktop settings ---------------- */
    wallpaper: {
      key: "app.wallpaper",
      icon: ICONS.wallpaper,
      w: 560, h: 540,
      render: function (body, ctx) {
        var t = ctx.t;

        function paint() {
          var current = ctx.wallpaper();
          body.innerHTML =
            '<span class="kicker">' + t("wall.title").toUpperCase() + "</span>" +
            "<h2>" + t("wall.title") + "</h2>" +
            '<p style="margin-bottom:16px">' + t("wall.sub") + "</p>" +
            '<div class="wall-grid">' + window.WALLPAPERS.map(function (w) {
              return '<button class="wall-tile' + (w.id === current ? " on" : "") +
                '" type="button" data-wall="' + w.id + '">' +
                '<span class="wall-thumb" style="background:' + w.css + '"></span>' +
                "<b>" + w.name[ctx.lang] + "</b></button>";
            }).join("") + "</div>" +
            '<h3 style="margin-top:22px">' + t("wall.icons") + "</h3>" +
            '<p style="font-size:13px;margin:6px 0 12px">' + t("wall.iconsHint") + "</p>" +
            '<button class="btn ghost" type="button" data-tidy>' + t("wall.tidy") + "</button>";

          body.querySelectorAll("[data-wall]").forEach(function (b) {
            b.addEventListener("click", function () {
              ctx.setWallpaper(b.getAttribute("data-wall"));
              paint();
            });
          });
          body.querySelector("[data-tidy]").addEventListener("click", function () {
            ctx.tidyIcons();
          });
        }
        paint();
      }
    },

    /* ---------------- Pipeline Graph ---------------- */
    graph: {
      key: "app.graph",
      icon: ICONS.graph,
      w: 720, h: 460,
      flush: true,
      render: function (body, ctx) {
        body.innerHTML =
          '<div class="graph-wrap">' +
            "<canvas></canvas>" +
            '<div class="graph-foot"><span>EVAL <b data-eval>-</b></span>' +
            "<span>NODES <b data-nodes>0</b></span><span>FPS <b data-fps>--</b></span></div>" +
          "</div>";
        return window.startPipelineGraph(body.querySelector("canvas"), {
          evalEl: body.querySelector("[data-eval]"),
          nodesEl: body.querySelector("[data-nodes]"),
          fpsEl: body.querySelector("[data-fps]")
        });
      }
    }
  };

  /* Dock order (separator = null) */
  window.DOCK_ORDER = [
    "about", "skills", "stack", "experience", "projects",
    null,
    "browser", "game", "smash", "graph", "terminal",
    null,
    "wallpaper", "rigs", "contact", "cv"
  ];

  /* Desktop icons */
  window.DESK_ICONS = [
    {
      app: "cv", labelKey: "desk.cv",
      art: '<svg class="dicon-art" viewBox="0 0 100 100"><rect x="18" y="8" width="64" height="84" rx="7" fill="#f7f8fb"/>' +
        '<path d="M62 8l20 20H62z" fill="#d4d9e3"/><path d="M30 44h40M30 56h40M30 68h24" stroke="#98a1b2" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="14" y="58" width="42" height="28" rx="5" fill="#ff6a2b"/>' +
        '<text x="35" y="78" font-family="Inter,sans-serif" font-size="18" font-weight="800" fill="#fff" text-anchor="middle">PDF</text></svg>'
    },
    {
      app: "projects", labelKey: "desk.projects",
      art: '<svg class="dicon-art" viewBox="0 0 100 100"><path d="M12 24h28l8 10h40a5 5 0 0 1 5 5v40a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V29a5 5 0 0 1 5-5z" fill="#3f8cff"/>' +
        '<path d="M7 42h86v37a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z" fill="#6bb0ff"/></svg>'
    },
    {
      app: "game", labelKey: "desk.game",
      art: '<svg class="dicon-art" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="19" fill="#7a2bd6"/>' +
        '<path d="M50 26l17 13-6 21H39l-6-21z" fill="#ffd23f"/>' +
        '<circle cx="35" cy="72" r="9" fill="#35e0d0"/><circle cx="65" cy="72" r="9" fill="#ff6a2b"/></svg>'
    },
    {
      app: "smash", labelKey: "desk.smash",
      art: '<svg class="dicon-art" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="19" fill="#e0641f"/>' +
        '<rect x="26" y="52" width="14" height="28" rx="3" fill="#8a5a2b"/>' +
        '<rect x="46" y="52" width="14" height="28" rx="3" fill="#8a5a2b"/>' +
        '<rect x="22" y="41" width="42" height="10" rx="3" fill="#6f4520"/>' +
        '<rect x="33" y="26" width="20" height="15" rx="3" fill="#5ce68a"/>' +
        '<circle cx="76" cy="36" r="10" fill="#fff"/></svg>'
    },
    {
      app: "rigs", labelKey: "desk.rigs",
      art: '<svg class="dicon-art" viewBox="0 0 100 100"><path d="M12 24h28l8 10h40a5 5 0 0 1 5 5v40a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V29a5 5 0 0 1 5-5z" fill="#d43f6e"/>' +
        '<path d="M7 42h86v37a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z" fill="#ff7ba8"/></svg>'
    },
    {
      app: "terminal", labelKey: "desk.readme",
      art: '<svg class="dicon-art" viewBox="0 0 100 100"><rect x="18" y="8" width="64" height="84" rx="7" fill="#eef0f5"/>' +
        '<path d="M30 30h40M30 42h40M30 54h40M30 66h26" stroke="#8b93a5" stroke-width="5" stroke-linecap="round"/></svg>'
    }
  ];
})();
