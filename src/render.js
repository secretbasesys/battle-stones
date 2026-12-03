/* ============================================================
   BATTLE STONES - canvas renderer (terrain + stone soldiers)
   ============================================================ */
window.BS = window.BS || {};
(function (BS) {
  'use strict';

  var TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  var SIDE = [
    { ring: '#2d5fb8', ringDark: '#1b3f80', stone: '#edf3ff', stone2: '#cfdcf2', stone3: '#a9bfe0', flag: '#3b74d6', flagDark: '#22488f', text: '#ffffff' },
    { ring: '#bb3a25', ringDark: '#84261a', stone: '#ffefe6', stone2: '#f4d3c3', stone3: '#dcae9a', flag: '#c94a2f', flagDark: '#8c2c1b', text: '#fff4ea' }
  ];

  var CLS_COLOR = { inf: '#c9d3e0', spear: '#c69b62', arch: '#79c98a', cav: '#b892e8', guard: '#f0c34a' };

  function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }

  /* ---------------- soldier sprites ---------------- */
  var spriteCache = new Map();
  function soldierSprite(side, cls, variant, d) {
    var key = side + cls + variant + d;
    var c = spriteCache.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = d;
    var g = c.getContext('2d');
    var S = SIDE[side];
    var cx = d / 2, cy = d / 2, r = d / 2 - Math.max(0.5, d * 0.04);
    // stone body
    g.beginPath(); g.arc(cx, cy, r, 0, TAU);
    g.fillStyle = S.stone3; g.fill();
    g.beginPath(); g.arc(cx - d * 0.03, cy - d * 0.05, r * 0.94, 0, TAU);
    g.fillStyle = S.stone2; g.fill();
    g.beginPath(); g.arc(cx - d * 0.06, cy - d * 0.1, r * 0.82, 0, TAU);
    g.fillStyle = S.stone; g.fill();
    // ring
    g.beginPath(); g.arc(cx, cy, r - Math.max(0.5, d * 0.045), 0, TAU);
    g.lineWidth = Math.max(1, d * 0.11); g.strokeStyle = S.ring; g.stroke();
    // highlight
    if (d >= 12) {
      g.beginPath(); g.arc(cx - d * 0.12, cy - d * 0.18, r * 0.62, Math.PI * 0.95, Math.PI * 1.55);
      g.lineWidth = Math.max(1, d * 0.07); g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke();
    }
    // face
    var ex = d * 0.115, ey = -d * 0.045;
    var eyeW = d >= 13 ? d * 0.075 : Math.max(1, d * 0.1);
    var eyeH = d >= 13 ? d * 0.1 : Math.max(1, d * 0.11);
    var fc = '#2a2a33';
    if (variant === 1) { // angry brows
      px(g, cx - ex - eyeW / 2, cy + ey - eyeH * 1.7, eyeW, eyeH, fc);
      px(g, cx + ex - eyeW / 2, cy + ey - eyeH * 1.7, eyeW, eyeH, fc);
    }
    px(g, cx - ex - eyeW / 2, cy + ey, eyeW, eyeH, fc);
    px(g, cx + ex - eyeW / 2, cy + ey, eyeW, eyeH, fc);
    var my = cy + d * 0.15;
    var mw = d >= 13 ? d * 0.16 : Math.max(1, d * 0.12);
    if (variant === 2) { px(g, cx - mw / 2, my + 1, mw, 1, fc); }
    else if (variant === 3) { px(g, cx - mw / 2, my, mw, Math.max(1, d * 0.06), '#b4544a'); }
    else { px(g, cx - mw / 2, my, mw, 1, fc); px(g, cx - mw / 2, my, 1, 1, fc); }
    // helmet / class marker on top
    var helm = '#8e9bb0', helmDark = '#5c6879';
    if (cls === 'inf') {
      px(g, cx - r * 0.6, cy - r * 0.78, r * 1.2, Math.max(1, d * 0.09), helmDark);
      px(g, cx - r * 0.6, cy - r * 0.78, r * 1.2, Math.max(1, d * 0.045), helm);
      px(g, cx - Math.max(1, d * 0.04), cy - r * 0.78, Math.max(1, d * 0.08), d * 0.12, helmDark);
    } else if (cls === 'spear') {
      px(g, cx - r * 0.55, cy - r * 0.8, r * 1.1, Math.max(1, d * 0.09), S.ringDark);
      px(g, cx - Math.max(1, d * 0.04), cy - r * 1.15, Math.max(1, d * 0.09), d * 0.3, '#d8cfae');
    } else if (cls === 'arch') {
      g.beginPath(); g.arc(cx, cy - r * 0.32, r * 0.72, Math.PI * 1.02, Math.PI * 1.98);
      g.fillStyle = '#4f7a4a'; g.fill();
      px(g, cx - r * 0.72, cy - r * 0.35, r * 1.44, Math.max(1, d * 0.05), '#3d6139');
    } else if (cls === 'cav') {
      px(g, cx - r * 0.5, cy - r * 0.82, r * 1.0, Math.max(1, d * 0.08), helmDark);
      px(g, cx + r * 0.15, cy - r * 1.15, Math.max(1, d * 0.06), d * 0.35, '#e8e2cc');
    } else if (cls === 'guard') {
      px(g, cx - r * 0.5, cy - r * 0.86, r * 1.0, Math.max(1, d * 0.1), '#e7bd55');
      px(g, cx - r * 0.5, cy - r * 1.0, r * 0.18, d * 0.18, '#f3d67a');
      px(g, cx + r * 0.32, cy - r * 1.0, r * 0.18, d * 0.18, '#f3d67a');
    }
    // class emblem bottom right
    var cc = CLS_COLOR[cls] || '#ddd';
    var bx = cx + r * 0.38, by = cy + r * 0.42, bw = Math.max(1, d * 0.12);
    if (cls === 'inf') { px(g, bx, by - bw * 1.4, bw, bw * 2.2, cc); px(g, bx - bw * 0.6, by + bw * 0.8, bw * 2.2, bw * 0.8, '#7a5432'); }
    else if (cls === 'spear') { px(g, bx, by - bw * 2.2, bw * 0.8, bw * 3.2, '#8b6a3f'); px(g, bx - bw * 0.2, by - bw * 3.2, bw * 1.2, bw * 1.1, cc); }
    else if (cls === 'arch') { g.strokeStyle = cc; g.lineWidth = Math.max(1, bw * 0.7); g.beginPath(); g.arc(bx + bw * 0.4, by, bw * 1.3, -1.1, 1.1); g.stroke(); }
    else if (cls === 'cav') { px(g, bx - bw * 0.6, by - bw * 1.2, bw * 1.6, bw * 1.2, cc); px(g, bx + bw * 0.2, by - bw * 2.2, bw * 0.8, bw * 1.4, cc); }
    else if (cls === 'guard') { px(g, bx - bw, by - bw * 0.6, bw * 2.2, bw * 0.8, cc); px(g, bx - bw * 0.4, by - bw * 1.6, bw * 1.0, bw * 1.0, cc); }
    spriteCache.set(key, c);
    return c;
  }

  var arrowCache = new Map();
  function dirArrow(side, dir, d) {
    var key = side + dir + d;
    var c = arrowCache.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = d;
    var g = c.getContext('2d');
    g.translate(d / 2, d / 2);
    g.rotate(dir * Math.PI / 4);
    g.beginPath();
    g.moveTo(0, -d * 0.5); g.lineTo(d * 0.28, d * 0.16); g.lineTo(0, d * 0.02); g.lineTo(-d * 0.28, d * 0.16);
    g.closePath();
    g.fillStyle = SIDE[side].ring;
    g.fill();
    arrowCache.set(key, c);
    return c;
  }

  /* ---------------- renderer ---------------- */
  BS.Renderer = function (canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    this.W = 0; this.H = 0;
    this.ground = null;
    this.trees = [];
    this.time = 0;
    this.unitScreen = null;
  };

  BS.Renderer.prototype.layout = function (cssW, cssH, field) {
    this.W = cssW; this.H = cssH;
    this.cv.width = Math.round(cssW * this.dpr);
    this.cv.height = Math.round(cssH * this.dpr);
    this.cv.style.width = cssW + 'px';
    this.cv.style.height = cssH + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.field = field;
    this.buildGround(field);
    this.buildTrees(field);
  };

  BS.Renderer.prototype.buildGround = function (f) {
    var W = this.W, H = this.H;
    var c = document.createElement('canvas');
    c.width = Math.round(W * this.dpr); c.height = Math.round(H * this.dpr);
    var g = c.getContext('2d');
    g.scale(this.dpr, this.dpr);
    g.imageSmoothingEnabled = false;
    // base
    g.fillStyle = f.base; g.fillRect(0, 0, W, H);
    var rnd = mudRandom(1337);
    // soften mow stripes
    g.fillStyle = 'rgba(255,255,255,.035)';
    for (var i = 0; i < 16; i++) {
      if (i % 2) continue;
      g.fillRect(0, (i / 16) * H, W, (H / 16));
    }
    // grass tufts
    for (var t = 0; t < Math.round(W * H / 2600); t++) {
      var tx = rnd() * W, ty = rnd() * H;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(52,86,32,.22)' : 'rgba(190,224,150,.22)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(tx, ty); g.lineTo(tx + (rnd() - 0.5) * 3, ty - 2 - rnd() * 3);
      g.moveTo(tx + 2, ty); g.lineTo(tx + 3.5 + (rnd() - 0.5) * 2, ty - 1.5 - rnd() * 2);
      g.stroke();
    }
    // small shrubs
    for (var sh = 0; sh < Math.round(W * H / 22000); sh++) {
      var sx0 = rnd() * W, sy0 = rnd() * H, sr = 4 + rnd() * 7;
      g.fillStyle = 'rgba(24,44,18,.18)';
      g.beginPath(); g.ellipse(sx0 + 1, sy0 + 2, sr, sr * 0.5, 0, 0, TAU); g.fill();
      g.fillStyle = '#4d7f3c';
      g.beginPath(); g.arc(sx0, sy0, sr * 0.7, 0, TAU); g.fill();
      g.fillStyle = '#63a04c';
      g.beginPath(); g.arc(sx0 - sr * 0.2, sy0 - sr * 0.2, sr * 0.42, 0, TAU); g.fill();
    }
    // soft texture dots
    for (var d = 0; d < Math.round(W * H / 220); d++) {
      var x = rnd() * W, y = rnd() * H, s = rnd() < 0.8 ? 2 : 3;
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(24,48,20,.05)';
      g.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, s, s);
    }
    // dirt patches
    for (var p = 0; p < 7; p++) {
      var px0 = rnd() * W, py0 = rnd() * H, pr = (0.06 + rnd() * 0.1) * Math.min(W, H);
      var grd = g.createRadialGradient(px0, py0, 0, px0, py0, pr);
      grd.addColorStop(0, hexA(f.patch || '#a9d178', 0.55));
      grd.addColorStop(1, hexA(f.patch || '#a9d178', 0));
      g.fillStyle = grd; g.beginPath(); g.arc(px0, py0, pr, 0, TAU); g.fill();
    }
    // hills
    (f.hills || []).forEach(function (h) {
      var hx = h.x * W, hy = h.y * H, hr = h.r * W;
      for (var k = 0; k < 5; k++) {
        var rr = hr * (1 - k * 0.17);
        g.beginPath(); g.ellipse(hx, hy, rr, rr * 0.72, 0, 0, TAU);
        g.strokeStyle = 'rgba(60,72,38,' + (0.1 + k * 0.035) + ')';
        g.lineWidth = 1.5; g.stroke();
        if (k === 4) { g.fillStyle = 'rgba(255,244,190,.1)'; g.fill(); }
      }
      g.beginPath(); g.ellipse(hx, hy, hr, hr * 0.72, 0, 0, TAU);
      g.strokeStyle = 'rgba(255,255,220,.22)'; g.lineWidth = 2; g.stroke();
    });
    // mud
    (f.mud || []).forEach(function (m) {
      var mx = m.x * W, my = m.y * H, mr = m.r * W;
      var grd = g.createRadialGradient(mx, my, mr * 0.2, mx, my, mr);
      grd.addColorStop(0, 'rgba(74,62,42,.65)');
      grd.addColorStop(0.6, 'rgba(84,72,50,.42)');
      grd.addColorStop(1, 'rgba(84,72,50,0)');
      g.fillStyle = grd; g.beginPath(); g.ellipse(mx, my, mr, mr * 0.68, 0, 0, TAU); g.fill();
      for (var q = 0; q < 10; q++) {
        g.fillStyle = 'rgba(40,34,24,.25)';
        g.beginPath(); g.ellipse(mx + (rnd() - 0.5) * mr * 1.4, my + (rnd() - 0.5) * mr * 1.1, mr * 0.1 * rnd(), mr * 0.05 * rnd(), rnd(), 0, TAU); g.fill();
      }
    });
    // paths
    (f.paths || []).forEach(function (p) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = p.color; g.lineWidth = Math.max(8, p.w * W);
      g.beginPath();
      p.pts.forEach(function (pt, i) {
        var x = pt[0] * W, y = pt[1] * H;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      });
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = Math.max(2, p.w * W * 0.35); g.stroke();
      // pebbles
      for (var s = 0; s < 26; s++) {
        var t = rnd(); var seg = Math.floor(t * (p.pts.length - 1));
        var a0 = p.pts[seg], a1 = p.pts[seg + 1] || a0;
        var tt = t * (p.pts.length - 1) - seg;
        var xx = (a0[0] + (a1[0] - a0[0]) * tt) * W + (rnd() - 0.5) * p.w * W;
        var yy = (a0[1] + (a1[1] - a0[1]) * tt) * H + (rnd() - 0.5) * p.w * H * 0.5;
        g.fillStyle = 'rgba(90,74,52,.22)'; g.fillRect(Math.round(xx), Math.round(yy), 2, 2);
      }
    });
    // water
    if (f.river) {
      var y0 = f.river.y0 * H, y1 = f.river.y1 * H;
      var grd2 = g.createLinearGradient(0, y0, 0, y1);
      grd2.addColorStop(0, f.river.color2); grd2.addColorStop(0.5, f.river.color); grd2.addColorStop(1, f.river.color2);
      g.fillStyle = grd2;
      g.beginPath();
      g.moveTo(0, y0);
      for (var x2 = 0; x2 <= W; x2 += 16) g.lineTo(x2, y0 + Math.sin(x2 * 0.012) * 3);
      for (var x3 = W; x3 >= 0; x3 -= 16) g.lineTo(x3, y1 + Math.sin(x3 * 0.01 + 1.4) * 3);
      g.closePath(); g.fill();
      // banks
      g.strokeStyle = 'rgba(96,74,44,.5)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, y0); for (var x4 = 0; x4 <= W; x4 += 16) g.lineTo(x4, y0 + Math.sin(x4 * 0.012) * 3); g.stroke();
      g.beginPath(); g.moveTo(0, y1); for (var x5 = 0; x5 <= W; x5 += 16) g.lineTo(x5, y1 + Math.sin(x5 * 0.01 + 1.4) * 3); g.stroke();
      // ripples
      for (var rp = 0; rp < 70; rp++) {
        var rx = rnd() * W, ry = y0 + rnd() * (y1 - y0);
        g.fillStyle = 'rgba(255,255,255,' + (0.06 + rnd() * 0.12) + ')';
        g.fillRect(Math.round(rx), Math.round(ry), 6 + rnd() * 16, 1);
      }
    }
    // bridges over the river
    if (f.river) {
      (f.river.bridges || []).forEach(function (b) {
        var bx0 = b.u0 * W, bx1 = b.u1 * W, by0 = f.river.y0 * H, by1 = f.river.y1 * H;
        var bw = bx1 - bx0;
        // shadow on water
        g.fillStyle = 'rgba(0,0,0,.18)';
        g.fillRect(bx0 + 4, by0 + 5, bw, (by1 - by0));
        // deck
        g.fillStyle = '#b98b56';
        g.fillRect(bx0, by0 - 2, bw, (by1 - by0) + 4);
        g.fillStyle = '#c99a62';
        g.fillRect(bx0 + 2, by0 - 2, bw - 4, (by1 - by0) + 4);
        // planks
        for (var py = by0 - 2; py < by1 + 2; py += 5) {
          g.fillStyle = 'rgba(90,58,28,.28)';
          g.fillRect(bx0 + 1, py, bw - 2, 1);
        }
        // side rails
        g.fillStyle = '#8a5f36';
        g.fillRect(bx0, by0 - 3, 3, (by1 - by0) + 6);
        g.fillRect(bx1 - 3, by0 - 3, 3, (by1 - by0) + 6);
        g.fillStyle = 'rgba(255,240,200,.35)';
        g.fillRect(bx0, by0 - 3, 2, (by1 - by0) + 6);
        // posts
        for (var q3 = 0; q3 < 4; q3++) {
          var ppy = by0 + (by1 - by0) * (q3 / 3);
          g.fillStyle = '#6d4526';
          g.fillRect(bx0 - 1, ppy - 2, 4, 4);
          g.fillRect(bx1 - 3, ppy - 2, 4, 4);
        }
        // bank stones
        g.fillStyle = 'rgba(120,110,90,.7)';
        g.fillRect(bx0 - 2, by0 - 5, bw + 4, 4);
        g.fillRect(bx0 - 2, by1 + 1, bw + 4, 4);
      });
    }
    (f.pools || []).forEach(function (p) {
      var mx = p.x * W, my = p.y * H, mr = p.r * W;
      g.beginPath(); g.ellipse(mx, my, mr, mr * 0.66, 0, 0, TAU);
      g.fillStyle = f.river ? f.river.color : '#4f7f8e'; g.fill();
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5; g.stroke();
    });
    // forest floor shadows
    (f.forests || []).forEach(function (fo) {
      var fx0 = fo.x * W, fy0 = fo.y * H, fr = fo.r * W;
      var grd3 = g.createRadialGradient(fx0, fy0, fr * 0.2, fx0, fy0, fr);
      grd3.addColorStop(0, 'rgba(30,48,22,.42)');
      grd3.addColorStop(1, 'rgba(30,48,22,0)');
      g.fillStyle = grd3; g.beginPath(); g.arc(fx0, fy0, fr, 0, TAU); g.fill();
    });
    // rocks
    (f.rocks || []).forEach(function (r) {
      var rx = r.x * W, ry = r.y * H, rs = (r.s || 1) * Math.min(W, H) * 0.028;
      g.fillStyle = 'rgba(0,0,0,.16)';
      g.beginPath(); g.ellipse(rx + 2, ry + rs * 0.5, rs * 1.1, rs * 0.55, 0, 0, TAU); g.fill();
      g.fillStyle = '#8d9099';
      g.beginPath(); g.moveTo(rx - rs, ry + rs * 0.4); g.lineTo(rx - rs * 0.5, ry - rs * 0.8); g.lineTo(rx + rs * 0.4, ry - rs * 0.9); g.lineTo(rx + rs, ry + rs * 0.3); g.closePath(); g.fill();
      g.fillStyle = '#b3b7c0';
      g.beginPath(); g.moveTo(rx - rs * 0.45, ry - rs * 0.7); g.lineTo(rx + rs * 0.3, ry - rs * 0.8); g.lineTo(rx + rs * 0.5, ry - rs * 0.1); g.lineTo(rx - rs * 0.2, ry); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fillRect(Math.round(rx - rs * 0.2), Math.round(ry - rs * 0.7), Math.max(1, rs * 0.3), 1);
    });
    // flowers
    var fl = f.flowers || 0;
    for (var q2 = 0; q2 < fl; q2++) {
      var fx = rnd() * W, fy = rnd() * H;
      g.fillStyle = ['#f7f0a0', '#f2b5cf', '#ffffff', '#f5d27a'][Math.floor(rnd() * 4)];
      g.fillRect(Math.round(fx), Math.round(fy), 2, 2);
    }
    // reeds
    if (f.reeds) {
      for (var rd = 0; rd < f.reeds; rd++) {
        var rx2 = rnd() * W, ry2 = rnd() * H;
        g.strokeStyle = 'rgba(120,132,74,.75)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(rx2, ry2); g.lineTo(rx2 + (rnd() - 0.5) * 3, ry2 - 6 - rnd() * 5); g.stroke();
      }
    }
    // walls
    (f.walls || []).forEach(function (w) {
      var wx = w.x0 * W, wy = w.y0 * H, ww = (w.x1 - w.x0) * W, wh = (w.y1 - w.y0) * H;
      if (w.kind === 'rock') {
        g.fillStyle = '#8a7a5e';
        g.fillRect(wx, wy, ww, wh);
        g.fillStyle = 'rgba(255,255,255,.12)';
        for (var i2 = 0; i2 < 40; i2++) g.fillRect(wx + rnd() * ww, wy + rnd() * wh, 4 + rnd() * 14, 3);
        g.fillStyle = 'rgba(40,30,20,.25)';
        for (var i3 = 0; i3 < 26; i3++) g.fillRect(wx + rnd() * ww, wy + rnd() * wh, 3 + rnd() * 10, 3);
        // cliff edge
        g.fillStyle = 'rgba(50,38,24,.55)';
        if (w.x0 === 0) g.fillRect(wx + ww - 6, wy, 6, wh);
        else g.fillRect(wx, wy, 6, wh);
        return;
      }
      // stone wall: shadow, front face, top walkway
      g.fillStyle = 'rgba(0,0,0,.22)';
      g.fillRect(wx + 3, wy + wh - 2, ww, 7);
      g.fillStyle = w.kind === 'gate' ? '#8a6844' : '#9d9788';
      g.fillRect(wx, wy, ww, wh);
      var bh = Math.max(6, wh * 0.45), bw = 13;
      // front face blocks
      for (var bx = wx; bx < wx + ww; bx += bw) {
        var row = Math.floor((bx - wx) / bw) % 2;
        g.fillStyle = w.kind === 'gate' ? '#a8825a' : (row ? '#c2bcab' : '#cfc9b8');
        g.fillRect(bx, wy, bw - 1, bh);
        g.fillStyle = 'rgba(255,255,255,.3)';
        g.fillRect(bx, wy, bw - 1, 2);
        g.fillStyle = 'rgba(60,54,44,.35)';
        g.fillRect(bx, wy + bh - 2, bw - 1, 2);
      }
      // walkway on top
      g.fillStyle = w.kind === 'gate' ? '#c19a6a' : '#dcd6c4';
      g.fillRect(wx, wy + bh, ww, Math.max(3, wh - bh));
      g.fillStyle = 'rgba(255,255,255,.45)';
      g.fillRect(wx, wy + bh, ww, 2);
      // crenellations
      if (w.kind !== 'gate') {
        g.fillStyle = '#b5af9e';
        for (var bx2 = wx + 2; bx2 < wx + ww - 4; bx2 += 16) g.fillRect(bx2, wy - 5, 9, 6);
        g.fillStyle = 'rgba(255,255,255,.4)';
        for (var bx3 = wx + 2; bx3 < wx + ww - 4; bx3 += 16) g.fillRect(bx3, wy - 5, 9, 2);
      }
      if (w.kind === 'gate') {
        g.fillStyle = 'rgba(70,44,24,.65)';
        g.fillRect(wx, wy + bh * 0.2, ww, 2); g.fillRect(wx, wy + bh * 0.8, ww, 2);
        g.fillStyle = '#6b4a2a'; g.fillRect(wx + ww / 2 - 1, wy, 2, bh);
        // iron studs
        for (var sx = wx + 6; sx < wx + ww; sx += 12) { g.fillStyle = '#5d5d63'; g.fillRect(sx, wy + 3, 3, 3); }
      }
    });
    // towers
    (f.towers || []).forEach(function (t) {
      var tx = t.x * W, ty = t.y * H, ts = Math.min(W, H) * 0.045;
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(tx - ts / 2 + 3, ty - ts / 2 + 4, ts, ts);
      g.fillStyle = '#b0aa9a'; g.fillRect(tx - ts / 2, ty - ts / 2, ts, ts);
      g.fillStyle = '#c8c2b0'; g.fillRect(tx - ts / 2, ty - ts / 2, ts, 4);
      g.fillStyle = '#8d8778';
      for (var c2 = 0; c2 < 4; c2++) g.fillRect(tx - ts / 2 + c2 * (ts / 4) + 1, ty - ts / 2 - 4, ts / 8, 5);
    });
    this.ground = c;
  };

  BS.Renderer.prototype.buildTrees = function (f) {
    this.trees = [];
    var W = this.W, H = this.H, rnd = mudRandom(99 + (f.id ? f.id.length : 1));
    (f.forests || []).forEach(function (fo) {
      var n = fo.n || 8;
      for (var i = 0; i < n; i++) {
        var a = rnd() * TAU, rr = Math.sqrt(rnd()) * fo.r * W * 0.95;
        var x = fo.x * W + Math.cos(a) * rr, y = fo.y * H + Math.sin(a) * rr * 0.8;
        var s = 0.7 + rnd() * 0.7;
        while (this.trees.length && this.trees.some(function (t) { return Math.abs(t.x - x) < 10 * s && Math.abs(t.y - y) < 10 * s; })) {
          x += 8; y += 3;
        }
        this.trees.push({ x: x, y: y, s: s, phase: rnd() * TAU, kind: rnd() < 0.3 ? 'pine' : 'oak' });
      }
    }, this);
    this.trees.sort(function (a, b) { return a.y - b.y; });
  };

  BS.Renderer.prototype.drawTree = function (g, t, alpha) {
    var s = t.s * Math.min(this.W, this.H) * 0.028;
    var sway = Math.sin(this.time * 0.9 + t.phase) * s * 0.05;
    g.globalAlpha = alpha;
    // shadow
    g.fillStyle = 'rgba(20,36,14,.25)';
    g.beginPath(); g.ellipse(t.x + s * 0.3, t.y + s * 0.35, s * 0.9, s * 0.4, 0, 0, TAU); g.fill();
    // trunk
    g.fillStyle = '#6b4a2e'; g.fillRect(Math.round(t.x - s * 0.11), Math.round(t.y - s * 0.5), Math.max(2, s * 0.22), Math.max(3, s * 0.9));
    if (t.kind === 'pine') {
      g.fillStyle = '#315f38';
      for (var i = 0; i < 3; i++) {
        var w = s * (1.15 - i * 0.26);
        g.beginPath();
        g.moveTo(t.x + sway, t.y - s * (0.55 + i * 0.42));
        g.lineTo(t.x - w, t.y - s * (0.15 + i * 0.42));
        g.lineTo(t.x + w, t.y - s * (0.15 + i * 0.42));
        g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(150,210,130,.35)';
      g.beginPath(); g.arc(t.x - s * 0.2, t.y - s * 0.95, s * 0.28, 0, TAU); g.fill();
    } else {
      g.fillStyle = '#3f7a3c';
      g.beginPath(); g.arc(t.x + sway, t.y - s * 0.72, s * 0.62, 0, TAU); g.fill();
      g.fillStyle = '#4f9247';
      g.beginPath(); g.arc(t.x - s * 0.3 + sway, t.y - s * 0.85, s * 0.42, 0, TAU); g.fill();
      g.fillStyle = 'rgba(180,225,150,.5)';
      g.beginPath(); g.arc(t.x - s * 0.42 + sway, t.y - s * 1.0, s * 0.2, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  };

  /* ---------------- main draw ---------------- */
  BS.Renderer.prototype.draw = function (eng, ui, dt) {
    var g = this.ctx, W = this.W, H = this.H;
    this.time += dt;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    this._d = eng.D;
    g.save();
    if (eng.shake > 0.1) g.translate((Math.random() - 0.5) * eng.shake, (Math.random() - 0.5) * eng.shake);
    // ground
    g.drawImage(this.ground, 0, 0, W, H);
    this.drawWaterShimmer(g, eng.field);
    // fallen
    for (var i = 0; i < eng.fallen.length; i++) this.drawFallen(g, eng.fallen[i]);
    // hidden reveal
    var self = this;
    eng.units.forEach(function (u) {
      if (u.side === 1 && u.hidden && !u.hiddenSeen && !u.dead && !eng.deploy) {
        var near = false;
        for (var k = 0; k < eng.units.length; k++) {
          var a = eng.units[k];
          if (a.side !== 0 || a.dead) continue;
          if (Math.abs(a.x - u.x) < 125 && Math.abs(a.y - u.y) < 125) { near = true; break; }
        }
        if (near) {
          u.hiddenSeen = true;
          eng.commentary('숲에서 적이 모습을 드러냈다! ' + u.name, 'warn', u);
        }
      }
    });
    // soldiers sorted by y
    var list = [];
    for (var s = 0; s < eng.soldiers.length; s++) {
      var so = eng.soldiers[s];
      if (so.dead) continue;
      if (so.unit.hidden && so.unit.side === 1 && !so.unit.hiddenSeen) continue;
      list.push(so);
    }
    list.sort(function (a, b) { return a.y - b.y; });
    var baseD = eng.D;
    // unit ground shadows
    g.fillStyle = 'rgba(24,36,16,.075)';
    for (var ui2 = 0; ui2 < eng.units.length; ui2++) {
      var uu = eng.units[ui2];
      if (uu.dead) continue;
      if (uu.hidden && uu.side === 1 && !uu.hiddenSeen) continue;
      g.beginPath(); g.ellipse(uu.x, uu.y + 3, uu.radius * 1.05, uu.radius * 0.8, 0, 0, TAU); g.fill();
    }
    for (var j = 0; j < list.length; j++) this.drawSoldier(g, list[j], baseD, eng);
    // trunks then canopies
    for (var t = 0; t < this.trees.length; t++) this.drawTree(g, this.trees[t], 1);
    // banners
    for (var b = 0; b < eng.units.length; b++) {
      var u = eng.units[b];
      if (u.dead) continue;
      if (u.hidden && u.side === 1 && !u.hiddenSeen) continue;
      this.drawBanner(g, u, eng, ui);
    }
    // projectiles
    this.drawProjectiles(g, eng);
    // effects
    this.drawEffects(g, eng);
    // gate hp bar
    if (eng.gate && !eng.gate.broken) this.drawGateBar(g, eng);
    // order arrows
    eng.units.forEach(function (u) {
      if (u.dead || u.routing) return;
      if (u.order && u.order.kind !== 'hold' && (u.orderFlash > 0 || self.showOrders)) {
        self.drawOrderArrow(g, u, u.order, 0.55 + (u.orderFlash > 0 ? 0.35 : 0));
      }
    });
    if (ui.dragArrow && ui.selected) this.drawOrderArrow(g, ui.selected, ui.dragArrow, 0.95, true);
    // deploy zone
    if (eng.deploy) {
      var zy = eng.H * 0.52;
      g.save();
      g.fillStyle = 'rgba(60,110,200,.07)';
      g.fillRect(0, zy, eng.W, eng.H - zy);
      g.strokeStyle = 'rgba(120,170,255,.55)';
      g.lineWidth = 2; g.setLineDash([10, 8]);
      g.beginPath(); g.moveTo(0, zy); g.lineTo(eng.W, zy); g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.font = '800 10px ui-sans-serif, system-ui, "Malgun Gothic", sans-serif';
      g.textAlign = 'center';
      g.fillText('아군 배치 구역', eng.W / 2, zy + 14);
      g.textAlign = 'left';
      g.restore();
    }
    // selection
    if (ui.selected && !ui.selected.dead) this.drawSelection(g, ui.selected, eng);
    // mist
    if (eng.field.mist) this.drawMist(g, eng.field.mist);
    g.restore();
    // vignette
    var vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(24,20,10,.22)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  };

  BS.Renderer.prototype.drawWaterShimmer = function (g, f) {
    if (!f.river) return;
    var y0 = f.river.y0 * this.H, y1 = f.river.y1 * this.H;
    g.save();
    g.globalAlpha = 0.5;
    for (var i = 0; i < 14; i++) {
      var t = (this.time * 0.25 + i * 0.13) % 1;
      var x = ((i * 0.37 + t) % 1) * this.W;
      var y = y0 + ((i * 0.23 + t * 0.6) % 1) * (y1 - y0);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fillRect(Math.round(x), Math.round(y), 10, 1);
    }
    g.restore();
  };

  BS.Renderer.prototype.drawFallen = function (g, s) {
    var d = this._d || 10;
    var a = 0.55 - (s.fade || 0) * 0.25;
    g.globalAlpha = Math.max(0.15, a);
    g.fillStyle = s.side === 0 ? '#8d97a8' : '#a89486';
    g.beginPath(); g.ellipse(s.x, s.y, d * 0.42, d * 0.3, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.beginPath(); g.ellipse(s.x - d * 0.1, s.y - d * 0.08, d * 0.2, d * 0.12, 0, 0, TAU); g.fill();
    g.globalAlpha = 1;
  };

  BS.Renderer.prototype.drawSoldier = function (g, s, baseD, eng) {
    var d = baseD;
    var cls = s.type.key;
    var sp = soldierSprite(s.side, cls, s.unit.id % 4, Math.max(6, Math.round(d * this.dpr)));
    // shadow
    g.fillStyle = 'rgba(20,28,14,.22)';
    g.beginPath(); g.ellipse(s.x + 1, s.y + d * 0.36, d * 0.42, d * 0.17, 0, 0, TAU); g.fill();
    // facing arrow
    var dirIdx = Math.round((((s.face % TAU) + TAU) % TAU) / (TAU / 8)) % 8;
    var ad = Math.max(5, Math.round(d * 0.52));
    var ar = dirArrow(s.side, dirIdx, ad * this.dpr);
    var ax = s.x + Math.sin(s.face) * d * 0.58, ay = s.y - Math.cos(s.face) * d * 0.58;
    g.globalAlpha = 0.85;
    g.drawImage(ar, ax - ad / 2, ay - ad / 2, ad, ad);
    g.globalAlpha = 1;
    // stone
    g.drawImage(sp, s.x - d / 2, s.y - d * 0.62, d, d);
    // hurt flash
    if (s.sparkT > 0) {
      g.globalAlpha = Math.min(0.8, s.sparkT * 5);
      g.fillStyle = '#fff6d0';
      g.beginPath(); g.arc(s.x, s.y - d * 0.12, d * 0.42, 0, TAU); g.fill();
      g.globalAlpha = 1;
    }
  };

  BS.Renderer.prototype.drawBanner = function (g, u, eng, ui) {
    if (eng.deploy && u.side === 1) { /* still show */ }
    var S = SIDE[u.side];
    var x = u.x, y = u.y - u.radius - 14;
    y = Math.max(30, y);
    var sel = ui && ui.selected === u;
    var w = clamp(this.W * 0.075, 28, 40), h = Math.round(w * 0.44);
    // pole
    g.strokeStyle = '#6d573a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h + 9); g.stroke();
    // flag
    g.fillStyle = u.routing ? '#7d7468' : S.flag;
    g.beginPath();
    g.moveTo(x, y); g.lineTo(x + w, y + 1.5); g.lineTo(x + w - 4, y + h * 0.5); g.lineTo(x + w, y + h - 1); g.lineTo(x, y + h);
    g.closePath(); g.fill();
    g.strokeStyle = u.routing ? '#4d463d' : S.flagDark; g.lineWidth = 1; g.stroke();
    if (sel) { g.strokeStyle = '#ffe27a'; g.lineWidth = 2; g.stroke(); }
    // morale bar
    var bw = w - 8, bx = x + 4, by = y + h - 5;
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(bx, by, bw, 3);
    var mr = clamp(u.morale / u.maxMorale, 0, 1);
    g.fillStyle = mr > 0.6 ? '#8ee08a' : mr > 0.3 ? '#f4cf5c' : '#f0644f';
    g.fillRect(bx, by, bw * mr, 3);
    // count
    g.font = '700 ' + Math.round(clamp(this.W * 0.017, 8, 12)) + 'px ui-sans-serif, system-ui, -apple-system, "Malgun Gothic", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText(String(u.alive), x + w * 0.42, y + h * 0.42);
    // type glyph dot
    g.fillStyle = CLS_COLOR[u.type.key];
    g.fillRect(x + 3, y + 3, 3, 3);
    // wavering / routing marker
    var mr2 = u.morale / u.maxMorale;
    if (u.routing) {
      g.fillStyle = '#ff6b5e';
      g.fillRect(x + w - 7, y - 3, 6, 6);
      g.fillStyle = '#fff';
      g.font = '900 6px ui-sans-serif, system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('!', x + w - 4, y);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    } else if (mr2 < 0.3) {
      var pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
      g.strokeStyle = 'rgba(255,150,60,' + (0.45 + pulse * 0.5) + ')';
      g.lineWidth = 2;
      g.beginPath(); g.arc(u.x, u.y, Math.max(u.radius, 14) * 1.1, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,170,60,.9)';
      g.font = '900 8px ui-sans-serif, system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('동요', u.x, y - 3);
      g.textAlign = 'left';
    }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  };

  BS.Renderer.prototype.drawOrderArrow = function (g, u, order, alpha, live) {
    var x0 = u.x, y0 = u.y;
    var x1 = order.tx, y1 = order.ty;
    var col = order.kind === 'charge' ? '#ff8b5c' : order.kind === 'volley' ? '#ffd166' : order.kind === 'retreat' ? '#c8c8c8' : '#7fd4ff';
    var dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy);
    if (d < 6) return;
    var mx = x0 + dx * 0.55, my = y0 + dy * 0.55;
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = col; g.lineWidth = live ? 2.6 : 1.8;
    g.setLineDash([7, 6]); g.lineDashOffset = -(this.time * 30) % 13;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(mx, my, x1, y1);
    g.stroke();
    g.setLineDash([]);
    // arrowhead
    var ang = Math.atan2(y1 - my, x1 - mx);
    g.translate(x1, y1); g.rotate(ang);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-11, -6); g.lineTo(-7, 0); g.lineTo(-11, 6); g.closePath();
    g.fillStyle = col; g.fill();
    g.restore();
    // label
    if (live || order.kind !== 'move') {
      var label = order.kind === 'charge' ? '돌격' : order.kind === 'volley' ? '사격' : order.kind === 'retreat' ? '후퇴' : '이동';
      g.font = '800 10px ui-sans-serif, system-ui, "Malgun Gothic", sans-serif';
      g.textAlign = 'center';
      var tw = g.measureText(label).width + 10;
      g.fillStyle = 'rgba(18,22,16,.72)';
      g.fillRect(x1 - tw / 2, y1 - 30, tw, 14);
      g.fillStyle = col;
      g.fillText(label, x1, y1 - 20);
      g.textAlign = 'left';
    }
  };

  BS.Renderer.prototype.drawSelection = function (g, u, eng) {
    var r = Math.max(u.radius, 12);
    g.save();
    g.strokeStyle = '#ffe27a'; g.lineWidth = 2;
    g.setLineDash([5, 4]); g.lineDashOffset = -(this.time * 20) % 9;
    g.beginPath(); g.ellipse(u.x, u.y, r * 1.05, r * 0.85, 0, 0, TAU); g.stroke();
    g.setLineDash([]);
    // corner brackets
    g.strokeStyle = '#ffe27a'; g.lineWidth = 2;
    var box = r * 1.12, by = r * 0.92;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      g.beginPath();
      g.moveTo(u.x + c[0] * box, u.y + c[1] * by - c[1] * 7);
      g.lineTo(u.x + c[0] * box, u.y + c[1] * by);
      g.lineTo(u.x + c[0] * box - c[0] * 7, u.y + c[1] * by);
      g.stroke();
    });
    // state text
    var st = u.routing ? '패주' : u.state === 'fight' ? '교전' : u.order ? (u.order.kind === 'charge' ? '돌격' : u.order.kind === 'volley' ? '사격' : u.order.kind === 'hold' ? '정지' : '이동') : '대기';
    g.font = '800 10px ui-sans-serif, system-ui, "Malgun Gothic", sans-serif';
    var tx = u.x, ty = u.y + by + 16;
    var tw = g.measureText(st).width + 12;
    g.fillStyle = 'rgba(18,22,16,.72)'; g.fillRect(tx - tw / 2, ty - 11, tw, 14);
    g.fillStyle = '#ffe27a'; g.textAlign = 'center'; g.fillText(st, tx, ty);
    g.textAlign = 'left';
    g.restore();
  };

  BS.Renderer.prototype.drawProjectiles = function (g, eng) {
    g.save();
    for (var i = 0; i < eng.projectiles.length; i++) {
      var p = eng.projectiles[i];
      var k = Math.min(1, p.t / p.dur);
      // shadow
      g.fillStyle = 'rgba(20,20,10,.2)';
      g.fillRect(Math.round(p.x) - 1, Math.round(p.y), 2, 1);
      // shaft (pointing along its current arc direction)
      var dx = (p.x1 - p.x0), dy = (p.y1 - p.y0);
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / len, uy = dy / len;
      var tail = 9;
      var sy = p.y - p.h;
      var sx = p.x - ux * tail, sy2 = sy - uy * tail * p.h / Math.max(1, len);
      g.strokeStyle = p.side === 0 ? '#fff8e0' : '#ffeede';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(sx, sy2); g.lineTo(p.x, sy); g.stroke();
      g.fillStyle = '#8a7350';
      g.fillRect(Math.round(p.x) - 1, Math.round(sy) - 1, 2, 2);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fillRect(Math.round(p.x) - 1, Math.round(sy) + 1, 1, 1);
    }
    g.restore();
  };

  BS.Renderer.prototype.drawEffects = function (g, eng) {
    g.save();
    g.textAlign = 'center';
    for (var i = 0; i < eng.effects.length; i++) {
      var e = eng.effects[i];
      var k = 1 - e.life / e.max;
      if (e.t === 'spark') {
        g.strokeStyle = 'rgba(255,240,170,' + (1 - k) + ')';
        g.lineWidth = 1.5;
        for (var s = 0; s < 3; s++) {
          var a = e.a + s * 2.1;
          var r1 = 2 + k * 6, r2 = r1 + 3;
          g.beginPath();
          g.moveTo(e.x + Math.cos(a) * r1, e.y + Math.sin(a) * r1);
          g.lineTo(e.x + Math.cos(a) * r2, e.y + Math.sin(a) * r2);
          g.stroke();
        }
      } else if (e.t === 'dust') {
        g.globalAlpha = (1 - k) * 0.5;
        g.fillStyle = '#cbbf9d';
        g.beginPath(); g.arc(e.x + e.vx * k * 2, e.y + e.vy * k * 2 - k * 4, e.s * (1 + k), 0, TAU); g.fill();
        g.globalAlpha = 1;
      } else if (e.t === 'text') {
        var rise = k * 18;
        g.globalAlpha = Math.min(1, (1 - k) * 2.2);
        g.font = '800 12px ui-sans-serif, system-ui, "Malgun Gothic", sans-serif';
        g.fillStyle = 'rgba(16,18,12,.55)';
        g.fillText(e.text, e.x + 1, e.y - rise + 1);
        g.fillStyle = e.color;
        g.fillText(e.text, e.x, e.y - rise);
        g.globalAlpha = 1;
      } else if (e.t === 'ring') {
        g.globalAlpha = 1 - k;
        g.strokeStyle = e.color; g.lineWidth = 3 * (1 - k) + 1;
        g.beginPath(); g.arc(e.x, e.y, e.r * (0.3 + k), 0, TAU); g.stroke();
        g.globalAlpha = 1;
      }
    }
    g.restore();
  };

  BS.Renderer.prototype.drawGateBar = function (g, eng) {
    var gt = eng.gate;
    var x0 = gt.x0 * this.W, x1 = gt.x1 * this.W, y = gt.y0 * this.H - 12;
    var w = Math.min(90, x1 - x0 + 10), cx = (x0 + x1) / 2;
    g.fillStyle = 'rgba(18,20,14,.6)'; g.fillRect(cx - w / 2, y - 2, w, 6);
    g.fillStyle = gt.hp / gt.maxHp > 0.4 ? '#d8b26a' : '#e0684f';
    g.fillRect(cx - w / 2, y - 2, w * Math.max(0, gt.hp / gt.maxHp), 6);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.strokeRect(cx - w / 2, y - 2, w, 6);
  };

  BS.Renderer.prototype.drawMist = function (g, amt) {
    g.save();
    for (var i = 0; i < 5; i++) {
      var x = ((this.time * (6 + i * 3) + i * 320) % (this.W + 400)) - 200;
      var y = (0.2 + i * 0.14) * this.H;
      var r = this.W * 0.3;
      var grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(238,244,236,' + amt * 0.5 + ')');
      grd.addColorStop(1, 'rgba(238,244,236,0)');
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(x, y, r, r * 0.35, 0, 0, TAU); g.fill();
    }
    g.restore();
  };

  /* deterministic pseudo random */
  function mudRandom(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  BS.SIDE_COLORS = SIDE;
  BS.CLS_COLOR = CLS_COLOR;
  BS.soldierSprite = soldierSprite;
})(window.BS);
