/* ============================================================
   OĞUZ EMİR - v3  ·  main.js
   The shell: menu bar, Dock, desktop icons and a small window
   manager (drag / focus / minimize / zoom / resize).
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // A viewport can briefly measure as 0 (restoring a window, some embedded
  // browsers). Treat that as "unknown" rather than "tiny phone".
  function vw() { return window.innerWidth || document.documentElement.clientWidth || 1200; }
  function vh() { return window.innerHeight || document.documentElement.clientHeight || 800; }
  function isSmall() { return vw() <= 860 || vh() <= 520; }

  /* ============================================================
     LANGUAGE
     ============================================================ */
  var LANG_KEY = "oe-lang-v3";
  var lang = localStorage.getItem(LANG_KEY) || "en";
  if (!window.I18N[lang]) lang = "en";

  function t(key) {
    var dict = window.I18N[lang];
    return dict[key] !== undefined ? dict[key] : (window.I18N.en[key] || key);
  }

  var ctx = {
    t: t,
    get lang() { return lang; },
    open: function (id) { openApp(id); },
    wallpaper: function () { return wallId; },
    setWallpaper: function (id) { applyWallpaper(id); },
    tidyIcons: function () { tidyIcons(); }
  };

  /* ============================================================
     ELEMENTS
     ============================================================ */
  var desktop = document.getElementById("desktop");
  var winLayer = document.getElementById("windows");
  var dockInner = document.getElementById("dockInner");
  var deskIcons = document.getElementById("deskIcons");
  var deskHint = document.getElementById("deskHint");
  var mbApp = document.getElementById("mbApp");
  var clockEl = document.getElementById("clock");
  var appleBtn = document.getElementById("appleBtn");
  var appleMenu = document.getElementById("appleMenu");
  var ctxMenu = document.getElementById("ctxMenu");
  var widgetsEl = document.getElementById("widgets");
  var wifiBtn = document.getElementById("wifiBtn");
  var battBtn = document.getElementById("battBtn");
  var spotBtn = document.getElementById("spotBtn");
  var wifiPop = document.getElementById("wifiPop");
  var battPop = document.getElementById("battPop");
  var spotlight = document.getElementById("spotlight");
  var spotInput = document.getElementById("spotInput");
  var spotResults = document.getElementById("spotResults");

  /* ============================================================
     WINDOW MANAGER
     ============================================================ */
  var booting = true;
  var openWins = {};       // id -> record
  var zTop = 10;
  var cascade = 0;
  var focusedId = null;

  function dockIconFor(id) {
    return dockInner.querySelector('.dock-app[data-app="' + id + '"]');
  }

  function setFocus(id) {
    focusedId = id;
    Object.keys(openWins).forEach(function (k) {
      openWins[k].el.classList.toggle("focused", k === id);
    });
    var app = id && window.APPS[id];
    mbApp.textContent = app ? t(app.key) : "Finder";
  }

  function raise(rec) {
    rec.el.style.zIndex = ++zTop;
    setFocus(rec.id);
  }

  function nextTopId() {
    var best = null;
    Object.keys(openWins).forEach(function (k) {
      var r = openWins[k];
      if (r.minimized) return;
      if (!best || parseInt(r.el.style.zIndex, 10) > parseInt(best.el.style.zIndex, 10)) best = r;
    });
    return best ? best.id : null;
  }

  function layerArea() {
    var r = winLayer.getBoundingClientRect();
    return {
      width: r.width > 1 ? r.width : vw(),
      height: r.height > 1 ? r.height : Math.max(240, vh() - 112),
      left: r.left,
      top: r.top
    };
  }

  function placeWindow(el, app) {
    var area = layerArea();
    var w = Math.min(app.w, Math.max(320, area.width - 40));
    var h = Math.min(app.h, Math.max(220, area.height - 40));
    var step = (cascade++ % 6) * 28;
    var left = Math.round((area.width - w) / 2 + step - 70);
    var top = Math.round(Math.max(12, (area.height - h) / 2 - 30) + step * 0.6);
    el.style.width = w + "px";
    el.style.height = h + "px";
    el.style.left = Math.max(8, Math.min(left, area.width - w - 8)) + "px";
    el.style.top = Math.max(8, Math.min(top, area.height - 60)) + "px";
  }

  var LIGHT_ICONS = {
    red: '<svg viewBox="0 0 10 10"><path d="M2.6 2.6l4.8 4.8M7.4 2.6L2.6 7.4" stroke="#5c0d07" stroke-width="1.6" stroke-linecap="round"/></svg>',
    amber: '<svg viewBox="0 0 10 10"><path d="M2.4 5h5.2" stroke="#6b4300" stroke-width="1.6" stroke-linecap="round"/></svg>',
    green: '<svg viewBox="0 0 10 10"><path d="M3 3h4v4z" fill="#0c4b12"/><path d="M7 7H3V3z" fill="#0c4b12" opacity="0"/></svg>'
  };

  function buildWindow(id) {
    var app = window.APPS[id];
    var el = document.createElement("section");
    el.className = "win";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", t(app.key));
    el.dataset.app = id;

    var title = app.titleKey ? t(app.titleKey) : t(app.key);
    el.innerHTML =
      '<div class="win-bar">' +
        '<div class="lights">' +
          '<button class="light red" type="button" aria-label="Close" data-act="close">' + LIGHT_ICONS.red + "</button>" +
          '<button class="light amber" type="button" aria-label="Minimize" data-act="min">' + LIGHT_ICONS.amber + "</button>" +
          '<button class="light green" type="button" aria-label="Zoom" data-act="zoom">' + LIGHT_ICONS.green + "</button>" +
        "</div>" +
        '<div class="win-title">' + title + "</div>" +
      "</div>" +
      '<div class="win-body' + (app.flush ? " flush" : "") + '"></div>' +
      '<span class="win-grip" aria-hidden="true"></span>';

    placeWindow(el, app);
    winLayer.appendChild(el);

    var body = el.querySelector(".win-body");
    var cleanup = app.render(body, ctx);

    var rec = { id: id, el: el, body: body, cleanup: cleanup, minimized: false, maxed: false, prev: null };
    openWins[id] = rec;

    /* --- traffic lights --- */
    el.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var act = b.getAttribute("data-act");
        if (act === "close") closeApp(id);
        else if (act === "min") minimizeApp(id);
        else zoomApp(id);
      });
    });

    /* --- focus on any interaction --- */
    el.addEventListener("pointerdown", function () { raise(rec); }, true);

    /* --- drag --- */
    var bar = el.querySelector(".win-bar");
    bar.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".light") || isSmall() || rec.maxed) return;
      var area = layerArea();
      var r = el.getBoundingClientRect();
      var offX = e.clientX - r.left, offY = e.clientY - r.top;
      bar.setPointerCapture(e.pointerId);

      function move(ev) {
        var x = ev.clientX - area.left - offX;
        var y = ev.clientY - area.top - offY;
        x = Math.max(-r.width + 90, Math.min(x, area.width - 90));
        y = Math.max(0, Math.min(y, area.height - 38));
        el.style.left = Math.round(x) + "px";
        el.style.top = Math.round(y) + "px";
      }
      function up(ev) {
        bar.releasePointerCapture(ev.pointerId);
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("pointerup", up);
        bar.removeEventListener("pointercancel", up);
      }
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", up);
      bar.addEventListener("pointercancel", up);
    });
    bar.addEventListener("dblclick", function (e) {
      if (e.target.closest(".light")) return;
      zoomApp(id);
    });

    /* --- resize --- */
    var grip = el.querySelector(".win-grip");
    grip.addEventListener("pointerdown", function (e) {
      if (isSmall() || rec.maxed) return;
      e.stopPropagation();
      var area = layerArea();
      var r = el.getBoundingClientRect();
      var sx = e.clientX, sy = e.clientY, sw = r.width, sh = r.height;
      grip.setPointerCapture(e.pointerId);

      function move(ev) {
        var w = Math.max(320, Math.min(sw + ev.clientX - sx, area.width - r.left + area.left - 8));
        var h = Math.max(200, Math.min(sh + ev.clientY - sy, area.height - r.top + area.top - 8));
        el.style.width = Math.round(w) + "px";
        el.style.height = Math.round(h) + "px";
      }
      function up(ev) {
        grip.releasePointerCapture(ev.pointerId);
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
      }
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
    });

    raise(rec);
    return rec;
  }

  function openApp(id) {
    if (!window.APPS[id]) return;
    hideMenus();
    if (deskHint && !booting) deskHint.classList.add("gone");

    var rec = openWins[id];
    if (rec) {
      if (rec.minimized) restoreApp(id);
      else raise(rec);
      return;
    }
    var icon = dockIconFor(id);
    if (icon && !reduceMotion) {
      icon.classList.remove("dock-bounce");
      void icon.offsetWidth;
      icon.classList.add("dock-bounce");
    }
    buildWindow(id);
    updateDock();
  }

  function closeApp(id) {
    var rec = openWins[id];
    if (!rec) return;
    if (typeof rec.cleanup === "function") rec.cleanup();
    rec.el.remove();
    delete openWins[id];
    updateDock();
    setFocus(nextTopId());
  }

  function minimizeApp(id) {
    var rec = openWins[id];
    if (!rec || rec.minimized) return;
    var icon = dockIconFor(id);
    var r = rec.el.getBoundingClientRect();
    if (icon && !reduceMotion) {
      var ir = icon.getBoundingClientRect();
      var dx = ir.left + ir.width / 2 - (r.left + r.width / 2);
      var dy = ir.top + ir.height / 2 - (r.top + r.height / 2);
      rec.el.style.transformOrigin = "center center";
      rec.el.classList.add("minimizing");
      rec.el.style.transform = "translate(" + dx + "px," + dy + "px) scale(0.06)";
    }
    rec.minimized = true;
    setTimeout(function () {
      if (openWins[id] && openWins[id].minimized) rec.el.style.display = "none";
    }, reduceMotion ? 0 : 340);
    setFocus(nextTopId());
  }

  function restoreApp(id) {
    var rec = openWins[id];
    if (!rec) return;
    rec.minimized = false;
    rec.el.style.display = "";
    void rec.el.offsetWidth;
    rec.el.classList.remove("minimizing");
    rec.el.style.transform = "";
    raise(rec);
  }

  function zoomApp(id) {
    var rec = openWins[id];
    if (!rec || isSmall()) return;
    var el = rec.el;
    if (rec.maxed) {
      el.classList.remove("maxed");
      el.style.left = rec.prev.left;
      el.style.top = rec.prev.top;
      el.style.width = rec.prev.width;
      el.style.height = rec.prev.height;
      rec.maxed = false;
    } else {
      rec.prev = { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height };
      el.classList.add("maxed");
      el.style.left = "0px";
      el.style.top = "0px";
      el.style.width = "100%";
      el.style.height = "100%";
      rec.maxed = true;
    }
    raise(rec);
  }

  function closeAll() {
    Object.keys(openWins).forEach(closeApp);
  }

  /* ============================================================
     DOCK
     ============================================================ */
  function buildDock() {
    dockInner.innerHTML = window.DOCK_ORDER.map(function (id) {
      if (id === null) return '<span class="dock-sep"></span>';
      var app = window.APPS[id];
      if (!app) return "";
      return '<button class="dock-app" type="button" data-app="' + id + '" aria-label="' + t(app.key) + '">' +
        app.icon + '<span class="dot"></span><span class="tip">' + t(app.key) + "</span></button>";
    }).join("");

    dockInner.querySelectorAll(".dock-app").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-app");
        var rec = openWins[id];
        if (rec && !rec.minimized && focusedId === id) minimizeApp(id);
        else openApp(id);
      });
    });
    updateDock();
  }

  function updateDock() {
    dockInner.querySelectorAll(".dock-app").forEach(function (b) {
      b.classList.toggle("running", !!openWins[b.getAttribute("data-app")]);
    });
    document.getElementById("screen").classList.toggle("has-win", Object.keys(openWins).length > 0);
  }

  /* Dock magnification - scale by distance from the pointer */
  (function dockMagnify() {
    if (reduceMotion) return;
    var items = null;
    function refresh() { items = dockInner.querySelectorAll(".dock-app"); }

    dockInner.addEventListener("pointermove", function (e) {
      if (isSmall()) return;
      if (!items || !items.length) refresh();
      items.forEach(function (b) {
        var r = b.getBoundingClientRect();
        var d = Math.abs(e.clientX - (r.left + r.width / 2));
        var s = Math.max(0, 1 - d / 150);
        var scale = 1 + s * s * 0.55;
        b.style.transform = "scale(" + scale.toFixed(3) + ") translateY(" + (-(scale - 1) * 16).toFixed(1) + "px)";
      });
    });
    dockInner.addEventListener("pointerleave", function () {
      if (!items) return;
      items.forEach(function (b) { b.style.transform = ""; });
    });
    dockInner.addEventListener("pointerdown", refresh);
    refresh();
  })();

  /* ============================================================
     WALLPAPER
     ============================================================ */
  var WALL_KEY = "oe-wall-v3";
  var wallLayer = document.querySelector(".wp-1");
  var wallId = localStorage.getItem(WALL_KEY) || "sunset";

  function applyWallpaper(id) {
    var list = window.WALLPAPERS || [];
    var w = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) w = list[i];
    if (!w) w = list[0];
    if (!w) return;
    wallId = w.id;
    if (wallLayer) wallLayer.style.background = w.css;
    try { localStorage.setItem(WALL_KEY, wallId); } catch (e) { /* private mode */ }
  }

  /* ============================================================
     DESKTOP ICONS - draggable, positions persist
     ============================================================ */
  var ICONPOS_KEY = "oe-deskicons-v3";
  var ICON_W = 92, ICON_H = 88, SNAP = 8;
  var iconPos = {};
  try { iconPos = JSON.parse(localStorage.getItem(ICONPOS_KEY) || "{}") || {}; }
  catch (e) { iconPos = {}; }

  function saveIconPos() {
    try { localStorage.setItem(ICONPOS_KEY, JSON.stringify(iconPos)); } catch (e) { /* ignore */ }
  }

  function defaultIconPos(i) {
    var area = layerArea();
    var perCol = Math.max(1, Math.floor((area.height - 24) / ICON_H));
    var col = Math.floor(i / perCol);
    var row = i % perCol;
    return {
      x: Math.max(8, area.width - (col + 1) * (ICON_W + 8) - 8),
      y: 12 + row * ICON_H
    };
  }

  function clampIcon(pos) {
    var area = layerArea();
    return {
      x: Math.max(4, Math.min(pos.x, Math.max(4, area.width - ICON_W - 4))),
      y: Math.max(4, Math.min(pos.y, Math.max(4, area.height - ICON_H - 4)))
    };
  }

  function placeIcon(el, pos) {
    el.style.left = Math.round(pos.x) + "px";
    el.style.top = Math.round(pos.y) + "px";
  }

  function tidyIcons() {
    iconPos = {};
    window.DESK_ICONS.forEach(function (d, i) {
      iconPos[d.app] = defaultIconPos(i);
      var el = deskIcons.querySelector('.dicon[data-app="' + d.app + '"]');
      if (el) placeIcon(el, iconPos[d.app]);
    });
    saveIconPos();
  }

  function buildDeskIcons() {
    deskIcons.innerHTML = window.DESK_ICONS.map(function (d) {
      return '<button class="dicon" type="button" data-app="' + d.app + '">' + d.art +
        "<span>" + t(d.labelKey) + "</span></button>";
    }).join("");

    window.DESK_ICONS.forEach(function (d, i) {
      var b = deskIcons.querySelector('.dicon[data-app="' + d.app + '"]');
      if (!b) return;
      var pos = clampIcon(iconPos[d.app] || defaultIconPos(i));
      iconPos[d.app] = pos;
      placeIcon(b, pos);
      wireIcon(b, d.app);
    });
  }

  function wireIcon(b, app) {
    var drag = null;

    b.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      e.stopPropagation();
      deskIcons.querySelectorAll(".dicon").forEach(function (o) { o.classList.toggle("sel", o === b); });
      var start = iconPos[app] || { x: 0, y: 0 };
      drag = { sx: e.clientX, sy: e.clientY, ox: start.x, oy: start.y, moved: false };
      b.setPointerCapture(e.pointerId);
    });

    b.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      drag.moved = true;
      b.classList.add("dragging");
      placeIcon(b, clampIcon({ x: drag.ox + dx, y: drag.oy + dy }));
    });

    function end(e) {
      if (!drag) return;
      b.releasePointerCapture && b.releasePointerCapture(e.pointerId);
      if (drag.moved) {
        b.classList.remove("dragging");
        var snapped = clampIcon({
          x: Math.round(parseFloat(b.style.left) / SNAP) * SNAP,
          y: Math.round(parseFloat(b.style.top) / SNAP) * SNAP
        });
        iconPos[app] = snapped;
        placeIcon(b, snapped);
        saveIconPos();
      }
      drag = null;
    }
    b.addEventListener("pointerup", end);
    b.addEventListener("pointercancel", end);

    b.addEventListener("dblclick", function () {
      b.classList.remove("sel");
      openApp(app);
    });
  }

  /* ============================================================
     MENUS
     ============================================================ */
  function hideMenus() {
    appleMenu.hidden = true;
    ctxMenu.hidden = true;
    wifiPop.hidden = true;
    battPop.hidden = true;
    appleBtn.classList.remove("on");
    appleBtn.setAttribute("aria-expanded", "false");
    wifiBtn.classList.remove("on");
    battBtn.classList.remove("on");
    wifiBtn.setAttribute("aria-expanded", "false");
    battBtn.setAttribute("aria-expanded", "false");
  }

  function menuHTML(items) {
    return items.map(function (it) {
      if (it === "-") return "<hr>";
      return '<button type="button" data-act="' + it.act + '">' + it.label +
        (it.hint ? "<i>" + it.hint + "</i>" : "") + "</button>";
    }).join("");
  }

  function wireMenu(el, handler) {
    el.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function () {
        hideMenus();
        handler(b.getAttribute("data-act"));
      });
    });
  }

  appleBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (!appleMenu.hidden) { hideMenus(); return; }
    hideMenus();
    appleMenu.innerHTML = menuHTML([
      { act: "aboutmac", label: t("menu.aboutmac") },
      "-",
      { act: "cv", label: t("menu.cv") },
      { act: "wallpaper", label: t("ctx.wallpaper") },
      { act: "contact", label: t("app.contact") },
      "-",
      { act: "lang", label: t("menu.lang"), hint: lang === "en" ? "EN → TR" : "TR → EN" },
      { act: "closeall", label: t("menu.closeall") }
    ]);
    wireMenu(appleMenu, function (act) {
      if (act === "aboutmac") openApp("aboutmac");
      else if (act === "cv") openApp("cv");
      else if (act === "wallpaper") openApp("wallpaper");
      else if (act === "contact") openApp("contact");
      else if (act === "lang") setLang(lang === "en" ? "tr" : "en");
      else if (act === "closeall") closeAll();
    });
    appleMenu.hidden = false;
    appleMenu.style.left = "8px";
    appleMenu.style.top = "30px";
    appleBtn.classList.add("on");
    appleBtn.setAttribute("aria-expanded", "true");
  });

  desktop.addEventListener("contextmenu", function (e) {
    if (e.target.closest(".win") || e.target.closest(".dicon")) return;
    e.preventDefault();
    hideMenus();
    ctxMenu.innerHTML = menuHTML([
      { act: "about", label: t("ctx.about") },
      { act: "projects", label: t("ctx.projects") },
      { act: "game", label: t("ctx.game") },
      { act: "smash", label: t("ctx.smash") },
      "-",
      { act: "wallpaper", label: t("ctx.wallpaper") },
      { act: "tidy", label: t("ctx.tidy") },
      "-",
      { act: "lang", label: t("ctx.lang") }
    ]);
    wireMenu(ctxMenu, function (act) {
      if (act === "lang") setLang(lang === "en" ? "tr" : "en");
      else if (act === "tidy") tidyIcons();
      else openApp(act);
    });
    ctxMenu.hidden = false;
    var maxX = window.innerWidth - 230;
    var maxY = window.innerHeight - 200;
    ctxMenu.style.left = Math.min(e.clientX, maxX) + "px";
    ctxMenu.style.top = Math.min(e.clientY, maxY) + "px";
  });

  document.addEventListener("pointerdown", function (e) {
    // the menu-bar buttons toggle their own popovers, so leave them alone here
    if (!e.target.closest(".menu") && !e.target.closest(".popover") &&
        !e.target.closest("#appleBtn") && !e.target.closest(".mb-glyph")) hideMenus();
    if (!e.target.closest(".dicon")) {
      deskIcons.querySelectorAll(".dicon.sel").forEach(function (o) { o.classList.remove("sel"); });
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") hideMenus();
  });

  /* Decorative menu-bar items open the matching app */
  document.querySelectorAll(".mb-menu").forEach(function (b) {
    b.addEventListener("click", function () {
      var key = b.getAttribute("data-i18n");
      var map = { "menu.file": "projects", "menu.edit": "skills", "menu.view": "graph", "menu.window": "experience", "menu.help": "contact" };
      openApp(map[key] || "about");
    });
  });
  mbApp.addEventListener("click", function () { openApp(focusedId || "about"); });

  /* ============================================================
     DESKTOP WIDGETS
     ============================================================ */
  var clockTimer = null;

  function buildWidgets() {
    if (!widgetsEl) return;
    var ticks = "";
    for (var i = 0; i < 12; i++) ticks += '<u style="transform:rotate(' + (i * 30) + 'deg)"></u>';
    widgetsEl.innerHTML =
      '<div class="widget w-clock">' +
        '<div class="clock-face">' + ticks +
          '<i class="ch" data-h></i><i class="cm" data-m></i><i class="cs" data-s></i><b></b>' +
        "</div>" +
      "</div>" +
      '<div class="widget w-note">' +
        '<div class="w-title">' + t("widget.notes").toUpperCase() + "</div>" +
        "<p>" + t("widget.note") + "</p>" +
      "</div>" +
      '<div class="widget w-up">' +
        '<div class="w-title">' + t("widget.uptime") + "</div>" +
        "<b>8</b><span>" + t("widget.uptimeVal") + "</span>" +
      "</div>";
    tickHands();
    clearInterval(clockTimer);
    clockTimer = setInterval(tickHands, 1000);
  }

  function tickHands() {
    if (!widgetsEl) return;
    var h = widgetsEl.querySelector("[data-h]");
    if (!h) return;
    var now = new Date();
    var sec = now.getSeconds();
    var min = now.getMinutes() + sec / 60;
    var hr = (now.getHours() % 12) + min / 60;
    h.style.transform = "rotate(" + (hr * 30) + "deg)";
    widgetsEl.querySelector("[data-m]").style.transform = "rotate(" + (min * 6) + "deg)";
    widgetsEl.querySelector("[data-s]").style.transform = "rotate(" + (sec * 6) + "deg)";
  }

  /* ============================================================
     MENU BAR POPOVERS - Wi-Fi and Battery
     ============================================================ */
  var wifiOn = true;
  var lowPower = false;
  var NETWORKS = ["Studio_5G", "Guest_Network", "maya_autosave", "Pretty_Fly_for_a_WiFi", "definitely_not_a_router"];

  function bars(strength) {
    var out = '<svg class="bars" viewBox="0 0 14 11" aria-hidden="true">';
    for (var i = 0; i < 4; i++) {
      out += '<rect x="' + (i * 3.6) + '" y="' + (11 - (i + 1) * 2.4) + '" width="2.4" height="' +
        ((i + 1) * 2.4) + '" rx="0.8" fill="currentColor" opacity="' + (i < strength ? 1 : 0.28) + '"/>';
    }
    return out + "</svg>";
  }

  function openPopover(pop, btn, html) {
    var isOpen = !pop.hidden;
    hideMenus();
    if (isOpen) return;
    pop.innerHTML = html;
    pop.hidden = false;
    btn.classList.add("on");
    btn.setAttribute("aria-expanded", "true");
    var r = btn.getBoundingClientRect();
    var w = pop.offsetWidth;
    pop.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw() - w - 8)) + "px";
    pop.style.top = "32px";
  }

  function renderWifi() {
    var html =
      '<div class="pop-head"><h4>' + t("wifi.title") + "</h4>" +
        '<label class="switch" style="margin:0"><input type="checkbox" data-wifi' + (wifiOn ? " checked" : "") + ">" +
        '<span class="sw-track"><span class="sw-thumb"></span></span></label></div>';
    if (wifiOn) {
      html += '<div class="pop-sub">' + t("wifi.known") + "</div>";
      html += NETWORKS.map(function (n, i) {
        return '<button class="pop-net' + (i === 0 ? " on" : "") + '" type="button" data-net="' + i + '">' +
          bars(i === 0 ? 4 : 3 - Math.min(i, 2)) + "<span>" + n + "</span>" +
          (i === 0 ? '<span class="lock">' + t("wifi.connected") + "</span>" : '<span class="lock">⚿</span>') +
          "</button>";
      }).join("");
    } else {
      html += '<p class="pop-note">' + t("wifi.off") + "</p>";
    }
    openPopover(wifiPop, wifiBtn, html);
    var box = wifiPop.querySelector("[data-wifi]");
    if (box) box.addEventListener("change", function () { wifiOn = box.checked; renderWifi(); });
    wifiPop.querySelectorAll("[data-net]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = +b.getAttribute("data-net");
        var picked = NETWORKS.splice(i, 1)[0];
        NETWORKS.unshift(picked);
        renderWifi();
      });
    });
  }

  function renderBattery() {
    var level = lowPower ? 96 : 87;
    var html =
      '<div class="pop-head"><h4>' + t("batt.title") + "</h4><b>" + level + "%</b></div>" +
      '<div class="pop-bar"><span style="width:' + level + '%"></span></div>' +
      '<div class="pop-row"><span>' + t("batt.source") + "</span><b>" + t("batt.sourceVal") + "</b></div>" +
      '<div class="pop-row"><span>' + t("batt.low") + "</span>" +
        '<label class="switch" style="margin:0"><input type="checkbox" data-low' + (lowPower ? " checked" : "") + ">" +
        '<span class="sw-track"><span class="sw-thumb"></span></span></label></div>' +
      '<div class="pop-sub">' + t("batt.using") + "</div>" +
      '<div class="pop-row"><span>' + t("batt.app") + "</span></div>";
    openPopover(battPop, battBtn, html);
    var low = battPop.querySelector("[data-low]");
    if (low) low.addEventListener("change", function () { lowPower = low.checked; renderBattery(); });
  }

  wifiBtn.addEventListener("click", function (e) { e.stopPropagation(); renderWifi(); });
  battBtn.addEventListener("click", function (e) { e.stopPropagation(); renderBattery(); });

  /* ============================================================
     SPOTLIGHT
     ============================================================ */
  var spotItems = [];
  var spotIdx = 0;

  function spotSources() {
    var out = [];
    Object.keys(window.APPS).forEach(function (id) {
      out.push({ group: t("spot.apps"), label: t(window.APPS[id].key), art: window.APPS[id].icon, hint: "", run: function () { openApp(id); } });
    });
    window.SKILLS.forEach(function (sk) {
      out.push({ group: t("spot.skills"), label: sk.title[lang], art: window.APPS.skills.icon, hint: sk.tags[0] || "", run: function () { openApp("skills"); } });
    });
    window.PROJECTS.forEach(function (pr) {
      out.push({ group: t("spot.projects"), label: pr.title, art: window.APPS.projects.icon, hint: pr.year, run: function () { openApp("projects"); } });
    });
    return out;
  }

  function renderSpot(q) {
    var all = spotSources();
    var needle = q.trim().toLowerCase();
    var hits = needle
      ? all.filter(function (x) { return x.label.toLowerCase().indexOf(needle) > -1; })
      : all.slice(0, 8);
    hits = hits.slice(0, 12);
    spotItems = hits;
    spotIdx = 0;

    if (!hits.length) {
      spotResults.innerHTML = '<p class="spot-none">' + t("spot.none") + "</p>";
      return;
    }
    var html = "", lastGroup = null;
    hits.forEach(function (x, i) {
      if (x.group !== lastGroup) {
        html += '<div class="spot-group">' + x.group + "</div>";
        lastGroup = x.group;
      }
      html += '<button class="spot-item' + (i === 0 ? " on" : "") + '" type="button" data-i="' + i + '">' +
        '<span class="si-art">' + x.art + "</span><b>" + x.label + "</b>" +
        (x.hint ? "<i>" + x.hint + "</i>" : "") + "</button>";
    });
    spotResults.innerHTML = html;
    spotResults.querySelectorAll(".spot-item").forEach(function (b) {
      b.addEventListener("click", function () { runSpot(+b.getAttribute("data-i")); });
    });
  }

  function markSpot() {
    spotResults.querySelectorAll(".spot-item").forEach(function (b, i) {
      b.classList.toggle("on", i === spotIdx);
      if (i === spotIdx && b.scrollIntoView) b.scrollIntoView({ block: "nearest" });
    });
  }

  function runSpot(i) {
    var item = spotItems[i];
    if (!item) return;
    closeSpotlight();
    item.run();
  }

  function openSpotlight() {
    hideMenus();
    spotlight.hidden = false;
    spotInput.value = "";
    spotInput.placeholder = t("spot.placeholder");
    renderSpot("");
    spotInput.focus();
  }

  function closeSpotlight() { spotlight.hidden = true; }

  spotBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (spotlight.hidden) openSpotlight(); else closeSpotlight();
  });
  spotInput.addEventListener("input", function () { renderSpot(spotInput.value); });
  spotInput.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); spotIdx = Math.min(spotIdx + 1, spotItems.length - 1); markSpot(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); spotIdx = Math.max(spotIdx - 1, 0); markSpot(); }
    else if (e.key === "Enter") { e.preventDefault(); runSpot(spotIdx); }
  });
  spotlight.addEventListener("pointerdown", function (e) {
    if (!e.target.closest(".spot-box")) closeSpotlight();
  });
  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      if (spotlight.hidden) openSpotlight(); else closeSpotlight();
    } else if (e.key === "Escape" && !spotlight.hidden) {
      closeSpotlight();
    }
  });

  /* ============================================================
     CLOCK
     ============================================================ */
  function tickClock() {
    var now = new Date();
    var loc = lang === "tr" ? "tr-TR" : "en-US";
    var day = now.toLocaleDateString(loc, { weekday: "short" });
    var date = now.toLocaleDateString(loc, { day: "numeric", month: "short" });
    var time = now.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", hour12: lang !== "tr" });
    clockEl.textContent = day + " " + date + "  " + time;
  }
  tickClock();
  setInterval(tickClock, 10000);

  /* ============================================================
     LANGUAGE SWITCHING
     ============================================================ */
  function setLang(next) {
    if (next === lang || !window.I18N[next]) return;
    lang = next;
    localStorage.setItem(LANG_KEY, lang);
    applyLang();
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.title = t("meta.title");
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", t("meta.desc"));

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll(".lang-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lang") === lang);
    });

    buildDock();
    buildDeskIcons();
    buildWidgets();
    tickClock();
    if (!spotlight.hidden) openSpotlight();

    // re-render every open window in the new language
    Object.keys(openWins).forEach(function (id) {
      var rec = openWins[id];
      var app = window.APPS[id];
      if (typeof rec.cleanup === "function") rec.cleanup();
      rec.body.innerHTML = "";
      rec.el.querySelector(".win-title").textContent = app.titleKey ? t(app.titleKey) : t(app.key);
      rec.el.setAttribute("aria-label", t(app.key));
      rec.cleanup = app.render(rec.body, ctx);
    });
    setFocus(focusedId);
  }

  document.querySelectorAll(".lang-btn").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.getAttribute("data-lang")); });
  });

  /* ============================================================
     PIPELINE GRAPH - a self-running dependency graph of the
     pipeline. Nothing here follows the cursor.
     ============================================================ */
  window.startPipelineGraph = function (canvas, out) {
    var ctx2 = canvas.getContext("2d");
    var MONO = '"JetBrains Mono", ui-monospace, monospace';
    var ACC = "255, 106, 43";
    var TEAL = "53, 224, 208";
    var VIO = "154, 166, 255";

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
    NODES.forEach(function (n) { byId[n.id] = n; n.flash = 0; n.seed = Math.random() * Math.PI * 2; });

    var packets = LINKS.map(function (l, i) {
      return {
        from: byId[l[0]], to: byId[l[1]],
        t: -(i * 0.07 + Math.random() * 0.25),
        speed: 0.34 + Math.random() * 0.22
      };
    });

    var W = 0, H = 0, NW = 0, NH = 0, dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      if (!W || !H) return;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
      NW = Math.max(62, Math.min(W * 0.2, 112));
      NH = Math.max(26, Math.min(H * 0.1, 38));
    }

    function nodePos(n, tSec) {
      var dx = Math.sin(tSec * 0.28 + n.seed) * W * 0.008;
      var dy = Math.cos(tSec * 0.23 + n.seed * 1.7) * H * 0.012;
      return { x: n.x * W - NW / 2 + dx, y: n.y * (H - NH - 26) + 8 + dy };
    }

    function bez(p, a, b) {
      var d = Math.max(36, (b.x - a.x) * 0.55);
      var c1x = a.x + d, c1y = a.y, c2x = b.x - d, c2y = b.y;
      var v = 1 - p;
      return {
        x: v * v * v * a.x + 3 * v * v * p * c1x + 3 * v * p * p * c2x + p * p * p * b.x,
        y: v * v * v * a.y + 3 * v * v * p * c1y + 3 * v * p * p * c2y + p * p * p * b.y,
        c1x: c1x, c1y: c1y, c2x: c2x, c2y: c2y
      };
    }

    function drawNode(n, pos) {
      var x = pos.x, y = pos.y, w = NW, h = NH, r = 4, flash = n.flash;
      if (flash > 0.01) {
        ctx2.save();
        ctx2.shadowColor = "rgba(" + n.c + ", " + (0.55 * flash) + ")";
        ctx2.shadowBlur = 22 * flash;
      }
      ctx2.beginPath();
      ctx2.moveTo(x + r, y);
      ctx2.lineTo(x + w - r, y);
      ctx2.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx2.lineTo(x + w, y + h - r);
      ctx2.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx2.lineTo(x + r, y + h);
      ctx2.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx2.lineTo(x, y + r);
      ctx2.quadraticCurveTo(x, y, x + r, y);
      ctx2.closePath();
      ctx2.fillStyle = "rgba(10, 12, 17, 0.94)";
      ctx2.fill();
      ctx2.lineWidth = 1;
      ctx2.strokeStyle = "rgba(" + n.c + ", " + (0.3 + flash * 0.6) + ")";
      ctx2.stroke();
      if (flash > 0.01) ctx2.restore();

      ctx2.fillStyle = "rgba(" + n.c + ", " + (0.5 + flash * 0.5) + ")";
      ctx2.fillRect(x + 1, y + 1, w - 2, 2.5);

      ctx2.textBaseline = "middle";
      ctx2.font = "500 6.5px " + MONO;
      ctx2.fillStyle = "rgba(" + n.c + ", 0.75)";
      ctx2.fillText(n.kind, x + 9, y + h * 0.35);
      ctx2.font = "700 9.5px " + MONO;
      ctx2.fillStyle = "rgba(233, 235, 241, " + (0.72 + flash * 0.28) + ")";
      ctx2.fillText(n.label, x + 9, y + h * 0.68);

      ctx2.fillStyle = "rgba(" + n.c + ", 0.85)";
      ctx2.beginPath(); ctx2.arc(x, y + h / 2, 2.6, 0, Math.PI * 2); ctx2.fill();
      ctx2.beginPath(); ctx2.arc(x + w, y + h / 2, 2.6, 0, Math.PI * 2); ctx2.fill();
    }

    var prev = 0, frames = 0, lastFpsAt = 0, lastEval = "";
    if (out.nodesEl) out.nodesEl.textContent = NODES.length;

    function frame(now) {
      if (!W || !H) { resize(); if (!W || !H) return; }
      var dt = prev ? Math.min((now - prev) / 1000, 0.05) : 0.016;
      prev = now;
      var tSec = now / 1000;

      ctx2.clearRect(0, 0, W, H);

      // backdrop dots
      ctx2.fillStyle = "rgba(233, 235, 241, 0.05)";
      for (var gx = 26; gx < W; gx += 26) {
        for (var gy = 26; gy < H; gy += 26) ctx2.fillRect(gx, gy, 1, 1);
      }

      var pos = {};
      NODES.forEach(function (n) { pos[n.id] = nodePos(n, tSec); });

      packets.forEach(function (pk) {
        var a = pos[pk.from.id], b = pos[pk.to.id];
        var from = { x: a.x + NW, y: a.y + NH / 2 };
        var to = { x: b.x, y: b.y + NH / 2 };
        var g = bez(0, from, to);
        ctx2.beginPath();
        ctx2.moveTo(from.x, from.y);
        ctx2.bezierCurveTo(g.c1x, g.c1y, g.c2x, g.c2y, to.x, to.y);
        ctx2.lineWidth = 1;
        ctx2.strokeStyle = "rgba(233, 235, 241, 0.10)";
        ctx2.stroke();
        pk._from = from;
        pk._to = to;
      });

      packets.forEach(function (pk) {
        pk.t += pk.speed * dt;
        if (pk.t >= 1) {
          pk.t = -Math.random() * 0.45;
          pk.to.flash = 1;
          lastEval = pk.to.label;
        }
        if (pk.t < 0) return;
        var col = pk.from.c;
        for (var i = 0; i < 7; i++) {
          var tt = pk.t - i * 0.028;
          if (tt < 0) break;
          var p = bez(tt, pk._from, pk._to);
          ctx2.fillStyle = "rgba(" + col + ", " + ((1 - i / 7) * 0.5) + ")";
          ctx2.beginPath();
          ctx2.arc(p.x, p.y, 2.4 - i * 0.22, 0, Math.PI * 2);
          ctx2.fill();
        }
        var head = bez(pk.t, pk._from, pk._to);
        var grd = ctx2.createRadialGradient(head.x, head.y, 0, head.x, head.y, 11);
        grd.addColorStop(0, "rgba(" + col + ", 0.4)");
        grd.addColorStop(1, "rgba(" + col + ", 0)");
        ctx2.fillStyle = grd;
        ctx2.beginPath(); ctx2.arc(head.x, head.y, 11, 0, Math.PI * 2); ctx2.fill();
        ctx2.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx2.beginPath(); ctx2.arc(head.x, head.y, 1.9, 0, Math.PI * 2); ctx2.fill();
      });

      NODES.forEach(function (n) {
        n.flash = Math.max(0, n.flash - dt * 1.6);
        drawNode(n, pos[n.id]);
      });

      frames++;
      if (now - lastFpsAt > 500) {
        if (out.fpsEl) out.fpsEl.textContent = Math.round((frames * 1000) / (now - lastFpsAt));
        if (out.evalEl) out.evalEl.textContent = lastEval || "-";
        frames = 0;
        lastFpsAt = now;
      }
    }

    resize();
    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () { resize(); });
      ro.observe(canvas);
    } else {
      window.addEventListener("resize", resize);
    }

    if (reduceMotion) {
      packets.forEach(function (pk, i) { pk.t = 0.2 + (i % 5) * 0.15; });
      frame(performance.now());
      if (out.fpsEl) out.fpsEl.textContent = "static";
      return function () { if (ro) ro.disconnect(); };
    }

    var running = true;
    function loop(now) {
      if (!running) return;
      frame(now);
      requestAnimationFrame(loop);
    }
    frame(performance.now());
    requestAnimationFrame(loop);

    return function stop() {
      running = false;
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", resize);
    };
  };

  /* ============================================================
     BOOT
     ============================================================ */
  applyWallpaper(wallId);
  buildDock();
  buildDeskIcons();
  buildWidgets();
  applyLang();

  window.addEventListener("resize", function () {
    // keep desktop icons on screen
    window.DESK_ICONS.forEach(function (d) {
      var el = deskIcons.querySelector('.dicon[data-app="' + d.app + '"]');
      if (!el || !iconPos[d.app]) return;
      iconPos[d.app] = clampIcon(iconPos[d.app]);
      placeIcon(el, iconPos[d.app]);
    });
    // keep windows inside the screen when it shrinks
    var area = layerArea();
    Object.keys(openWins).forEach(function (id) {
      var el = openWins[id].el;
      if (openWins[id].maxed || isSmall()) return;
      var left = parseFloat(el.style.left) || 0;
      var top = parseFloat(el.style.top) || 0;
      el.style.left = Math.max(8, Math.min(left, area.width - 120)) + "px";
      el.style.top = Math.max(0, Math.min(top, area.height - 44)) + "px";
    });
  });

  function boot() {
    if (isSmall()) {
      openApp("about");
      booting = false;
      return;
    }
    openApp("graph");
    setTimeout(function () {
      openApp("about");
      booting = false;
    }, 180);
  }

  // wait for a settled layout so the first windows get real sizes
  function whenReady(fn) {
    if (document.readyState === "complete") requestAnimationFrame(fn);
    else window.addEventListener("load", function () { requestAnimationFrame(fn); });
  }
  whenReady(boot);
})();
