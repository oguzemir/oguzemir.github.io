/* ============================================================
   R3D - a very small software 3D renderer on canvas 2D.
   No dependencies: perspective camera, quad soup, painter sort,
   flat shading, and LEGO studs drawn on top faces.

   Everything in this desktop is boxes, so a quad renderer is
   enough and it keeps the site dependency free.
   ============================================================ */
(function () {
  "use strict";

  function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
  function add(a, b) { return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }; }
  function mul(a, s) { return { x: a.x * s, y: a.y * s, z: a.z * s }; }
  function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function cross(a, b) {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x
    };
  }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) {
    var l = len(a) || 1;
    return { x: a.x / l, y: a.y / l, z: a.z / l };
  }

  var LIGHT = norm({ x: -0.45, y: 0.82, z: 0.36 });

  function shade(rgb, k, alpha) {
    var r = Math.max(0, Math.min(255, Math.round(rgb[0] * k)));
    var g = Math.max(0, Math.min(255, Math.round(rgb[1] * k)));
    var b = Math.max(0, Math.min(255, Math.round(rgb[2] * k)));
    if (alpha === undefined || alpha >= 1) return "rgb(" + r + "," + g + "," + b + ")";
    return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
  }

  /* ---------------- renderer ---------------- */
  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.quads = [];
    this.W = 0;
    this.H = 0;
    this.dpr = 1;
    this.eye = { x: 0, y: 8, z: 14 };
    this.target = { x: 0, y: 0, z: 0 };
    this.up = { x: 0, y: 1, z: 0 };
    this.fov = 46;
    this.shakeX = 0;
    this.shakeY = 0;
    this._basis();
  }

  Renderer.prototype.resize = function () {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = this.canvas.clientWidth;
    this.H = this.canvas.clientHeight;
    if (!this.W || !this.H) return false;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    return true;
  };

  Renderer.prototype.look = function (eye, target) {
    this.eye = eye;
    if (target) this.target = target;
    this._basis();
  };

  Renderer.prototype._basis = function () {
    this.fwd = norm(sub(this.target, this.eye));
    this.right = norm(cross(this.fwd, this.up));
    this.upv = cross(this.right, this.fwd);
    this.tan = Math.tan(this.fov * Math.PI / 360);
  };

  // world point -> screen; z is the view-space depth
  Renderer.prototype.project = function (p) {
    var v = sub(p, this.eye);
    var z = dot(v, this.fwd);
    if (z < 0.25) return null;
    var x = dot(v, this.right);
    var y = dot(v, this.upv);
    var f = Math.min(this.W, this.H) / 2 / this.tan;
    return {
      x: this.W / 2 + (x / z) * f + this.shakeX,
      y: this.H / 2 - (y / z) * f + this.shakeY,
      z: z,
      scale: f / z
    };
  };

  Renderer.prototype.begin = function () {
    this.quads.length = 0;
    this.ctx.clearRect(0, 0, this.W, this.H);
  };

  /* Add one quad. pts = 4 world points, normal optional (computed if absent). */
  Renderer.prototype.quad = function (pts, rgb, opts) {
    opts = opts || {};
    var n = opts.normal;
    if (!n) {
      n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
      if (opts.inside) n = mul(n, -1);
    }
    var c = {
      x: (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4,
      y: (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4,
      z: (pts[0].z + pts[1].z + pts[2].z + pts[3].z) / 4
    };
    if (!opts.twoSided && dot(n, sub(c, this.eye)) > 0) return;   // backface

    var sp = [];
    for (var i = 0; i < 4; i++) {
      var s = this.project(pts[i]);
      if (!s) return;                                             // behind the camera
      sp.push(s);
    }
    var depth = (sp[0].z + sp[1].z + sp[2].z + sp[3].z) / 4;
    var k = 0.42 + 0.58 * Math.max(0, dot(n, LIGHT));
    this.quads.push({
      sp: sp,
      depth: depth,
      fill: shade(rgb, k, opts.alpha),
      edge: opts.edge === false ? null : shade(rgb, k * 0.62, opts.alpha),
      studs: opts.studs || null,
      rgb: rgb,
      k: k,
      alpha: opts.alpha
    });
  };

  /* Axis-aligned box. size = full extents. */
  Renderer.prototype.box = function (c, size, rgb, opts) {
    opts = opts || {};
    var hx = size.x / 2, hy = size.y / 2, hz = size.z / 2;
    var p = [
      { x: c.x - hx, y: c.y - hy, z: c.z - hz },
      { x: c.x + hx, y: c.y - hy, z: c.z - hz },
      { x: c.x + hx, y: c.y - hy, z: c.z + hz },
      { x: c.x - hx, y: c.y - hy, z: c.z + hz },
      { x: c.x - hx, y: c.y + hy, z: c.z - hz },
      { x: c.x + hx, y: c.y + hy, z: c.z - hz },
      { x: c.x + hx, y: c.y + hy, z: c.z + hz },
      { x: c.x - hx, y: c.y + hy, z: c.z + hz }
    ];
    this.boxFromPoints(p, rgb, opts);
  };

  /* Box from 8 corners in the order used above (bottom 0-3, top 4-7). */
  Renderer.prototype.boxFromPoints = function (p, rgb, opts) {
    opts = opts || {};
    var studs = null;
    if (opts.studs) {
      studs = this._studPoints(p, opts.studs, opts.studR || 0.17);
    }
    var base = { alpha: opts.alpha, edge: opts.edge };
    this.quad([p[7], p[6], p[5], p[4]], rgb, { alpha: opts.alpha, edge: opts.edge, studs: studs });  // top
    this.quad([p[0], p[1], p[2], p[3]], rgb, base);                                                  // bottom
    this.quad([p[3], p[2], p[6], p[7]], rgb, base);                                                  // +z
    this.quad([p[1], p[0], p[4], p[5]], rgb, base);                                                  // -z
    this.quad([p[2], p[1], p[5], p[6]], rgb, base);                                                  // +x
    this.quad([p[0], p[3], p[7], p[4]], rgb, base);                                                  // -x
  };

  /* Stud centres sit on the top face, laid out nx by nz. */
  Renderer.prototype._studPoints = function (p, grid, radius) {
    var out = [];
    var a = p[4], b = p[5], c = p[6], d = p[7];      // top face corners
    var nx = grid[0], nz = grid[1];
    for (var i = 0; i < nx; i++) {
      for (var j = 0; j < nz; j++) {
        var u = (i + 0.5) / nx, v = (j + 0.5) / nz;
        var e1 = add(mul(a, 1 - u), mul(b, u));
        var e2 = add(mul(d, 1 - u), mul(c, u));
        out.push({ p: add(mul(e1, 1 - v), mul(e2, v)), r: radius });
      }
    }
    return out;
  };

  Renderer.prototype.flush = function () {
    var ctx = this.ctx;
    this.quads.sort(function (a, b) { return b.depth - a.depth; });
    for (var i = 0; i < this.quads.length; i++) {
      var q = this.quads[i];
      ctx.beginPath();
      ctx.moveTo(q.sp[0].x, q.sp[0].y);
      ctx.lineTo(q.sp[1].x, q.sp[1].y);
      ctx.lineTo(q.sp[2].x, q.sp[2].y);
      ctx.lineTo(q.sp[3].x, q.sp[3].y);
      ctx.closePath();
      ctx.fillStyle = q.fill;
      ctx.fill();
      if (q.edge) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = q.edge;
        ctx.stroke();
      }
      if (q.studs) {
        for (var s = 0; s < q.studs.length; s++) {
          var st = q.studs[s];
          var sp = this.project(st.p);
          if (!sp) continue;
          var r = st.r * sp.scale;
          if (r < 1.1) continue;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, r, r * 0.52, 0, 0, Math.PI * 2);
          ctx.fillStyle = shade(q.rgb, q.k * 1.18, q.alpha);
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = shade(q.rgb, q.k * 0.6, q.alpha);
          ctx.stroke();
        }
      }
    }
  };

  /* A flat line in world space, useful for grids and guides. */
  Renderer.prototype.line = function (a, b, color, width) {
    var pa = this.project(a), pb = this.project(b);
    if (!pa || !pb) return;
    var ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1;
    ctx.stroke();
  };

  window.R3D = {
    Renderer: Renderer,
    sub: sub, add: add, mul: mul, dot: dot, cross: cross, norm: norm, len: len,
    shade: shade
  };
})();
