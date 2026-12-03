/* ============================================================
   BATTLE STONES - realtime large-scale battle engine
   ============================================================ */
window.BS = window.BS || {};
(function (BS) {
  'use strict';

  var STEP = 1 / 60;
  var TAU = Math.PI * 2;
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var dist2 = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };

  function hashKey(cx, cy) { return cx * 8192 + cy; }

  BS.Engine = function (cfg) {
    this.cfg = cfg;
    this.W = cfg.W || 390;
    this.H = cfg.H || 700;
    this.D = clamp(this.W * 0.0232, 7, 22);
    this.t = 0;
    this.timeLimit = cfg.timeLimit || 300;
    this.speed = 1;
    this.paused = false;
    this.deploy = cfg.deploy !== false;
    this.over = false;
    this.result = null;
    this.units = [];
    this.soldiers = [];
    this.fallen = [];
    this.projectiles = [];
    this.effects = [];
    this.comments = [];
    this.gate = null;
    this.shake = 0;
    this.hash = new Map();
    this.acc = 0;
    this.frame = 0;
    this.stats = { allyKills: 0, allyLoss: 0, enemyKills: 0, enemyLoss: 0, volleys: 0, charges: 0, routs: 0, arrows: 0 };
    this.holdT = 0;
    this.hornCd = 0; this.hornMax = 48;
    this.focusCd = 0; this.focusMax = 34;
    this.upgrades = cfg.upgrades || {};
    this.families = cfg.families || null;
    this.field = cfg.field;
    this.custom = !!cfg.custom;
    this.terrain = this.buildTerrain(cfg.field);
    this.spawn(cfg.allyUnits || [], 0, cfg.field.allies || []);
    this.spawn(cfg.enemyUnits || [], 1, cfg.field.enemies || []);
    this.units.forEach(function (u) { u.morale = u.maxMorale; });
    this.syncSoldiers();
    this.commentary('전장에 도착했다. ' + (cfg.field.brief || ''), 'sys');
  };

  BS.Engine.prototype.buildTerrain = function (f) {
    var T = { water: null, bridges: [], walls: [], forests: [], hills: [], mud: [], pools: [], gate: null };
    if (f.river) {
      T.water = { y0: f.river.y0, y1: f.river.y1 };
      (f.river.bridges || []).forEach(function (b) { T.bridges.push({ u0: b.u0, u1: b.u1 }); });
    }
    (f.walls || []).forEach(function (w) {
      if (w.kind === 'gate') {
        T.gate = { x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, hp: w.hp || 600, maxHp: w.hp || 600, broken: false };
        T.walls.push({ x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, gate: true });
      } else T.walls.push({ x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, kind: w.kind });
    });
    (f.forests || []).forEach(function (o) { T.forests.push({ x: o.x, y: o.y, r: o.r }); });
    (f.hills || []).forEach(function (o) { T.hills.push({ x: o.x, y: o.y, r: o.r }); });
    (f.mud || []).forEach(function (o) { T.mud.push({ x: o.x, y: o.y, r: o.r }); });
    (f.pools || []).forEach(function (o) { T.pools.push({ x: o.x, y: o.y, r: o.r }); });
    this.gate = T.gate;
    return T;
  };

  BS.Engine.prototype.resize = function (W, H) {
    var sx = W / this.W, sy = H / this.H;
    this.W = W; this.H = H;
    this.D = clamp(W * 0.0232, 7, 22);
    if (sx !== 1 || sy !== 1) {
      this.soldiers.forEach(function (s) { s.x *= sx; s.y *= sy; });
      this.units.forEach(function (u) { u.x *= sx; u.y *= sy; if (u.order) { u.order.tx *= sx; u.order.ty *= sy; } });
      this.fallen.forEach(function (s) { s.x *= sx; s.y *= sy; });
    }
    var self = this;
    this.units.forEach(function (u) { self.computeFormation(u, u.startN); });
  };

  /* ---------------- spawning ---------------- */
  BS.Engine.prototype.spawn = function (list, side, defaultList) {
    var self = this;
    var src = list.length ? list : defaultList;
    src.forEach(function (d, i) {
      var type = BS.TYPES[d.t || d.type] || BS.TYPES.inf;
      var n = d.n || d.size || 12;
      var lvl = d.level || 0;
      var L = BS.LEVELS[clamp(lvl, 0, 3)];
      var up = self.upgrades;
      var hpMul = (1 + (up.armor || 0) * 0.08) * L.hp;
      var atkMul = (1 + (up.forge || 0) * 0.07) * L.atk;
      var trait = lvl >= 2 ? BS.TRAITS[type.key] : null;
      var moraleMax = type.morale + L.morale + (up.banner || 0) * 5 + (d.vet || 0) + (trait && type.key === 'guard' ? 8 : 0);
      var u = {
        id: self.units.length, side: side, type: type, level: lvl, name: d.name || (type.ko + ' ' + (i + 1)),
        general: !!d.general, hidden: !!d.hidden, men: [], startN: n, alive: n,
        x: (d.u != null ? d.u : 0.5) * self.W, y: (d.v != null ? d.v : 0.5) * self.H,
        facing: side === 0 ? 0 : Math.PI,
        state: 'idle', order: null, morale: moraleMax, maxMorale: moraleMax,
        cols: 1, rows: 1, spacing: 10, radius: 20,
        contact: null, lossAcc: 0, killAcc: 0, moraleTimer: 0,
        volleyCd: rand(0.5, 2), chargeT: 0, chargeHit: false, flankT: 0, rearT: 0,
        auraCd: 0, history: [], routing: false, dead: false, hurtT: 0, hiddenSeen: false,
        hpMul: hpMul, atkMul: atkMul, arrows: 0, kills: 0, losses: 0, routeT: 0,
        orderFlash: 0, trait: trait, armorBonus: (trait && type.key === 'inf') ? 0.05 : 0,
        focusT: 0
      };
      self.computeFormation(u, n);
      for (var k = 0; k < n; k++) {
        var sd = self.makeSoldier(u, k);
        u.men.push(sd);
        self.soldiers.push(sd);
      }
      u.maxHpSum = u.men.reduce(function (a, s) { return a + s.hpMax; }, 0);
      self.units.push(u);
    });
  };

  BS.Engine.prototype.computeFormation = function (u, n) {
    var widthMul = u.widthMode === 1 ? 1.55 : u.widthMode === 2 ? 0.68 : 1;
    var cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * 1.7 * widthMul))));
    if (u.type.key === 'arch') cols = Math.max(1, Math.ceil(n / 2.35 * (widthMul)));
    if (u.type.key === 'cav') cols = Math.max(1, Math.min(n, Math.ceil(n / 2 * widthMul)));
    var rows = Math.ceil(n / cols);
    u.cols = cols; u.rows = rows;
    var base = this.D * 1.34;
    u.spacing = u.type.key === 'cav' ? base * 1.18 : base;
    u.rowGap = u.type.key === 'cav' ? base * 1.4 : base * 1.1;
    u.radius = Math.max(u.cols * u.spacing, u.rows * u.rowGap) * 0.5;
  };

  BS.Engine.prototype.makeSoldier = function (u, idx) {
    var t = u.type;
    var n = u.startN;
    var slot = this.slotPos(u, idx);
    var hp = t.hp * u.hpMul * rand(0.94, 1.06);
    return {
      id: this.soldiers.length, unit: u, side: u.side, type: t,
      x: slot.x + rand(-3, 3), y: slot.y + rand(-3, 3),
      vx: 0, vy: 0, face: u.facing, hp: hp, hpMax: hp,
      atk: t.atk * u.atkMul * rand(0.95, 1.05), cd: rand(0, 0.6), dead: false,
      slot: idx, speed: t.speed * rand(0.94, 1.06), reach: (t.key === 'cav' ? 9.5 : 7.6) * this.D / 9,
      jitter: rand(0, TAU), mass: t.mass, sparkT: 0, vis: 1, fear: 0
    };
  };

  BS.Engine.prototype.slotPos = function (u, idx) {
    var c = idx % u.cols, r = Math.floor(idx / u.cols);
    var ox = (c - (u.cols - 1) / 2) * u.spacing;
    var oy = (r - (u.rows - 1) / 2) * u.rowGap;
    var ca = Math.cos(u.facing), sa = Math.sin(u.facing);
    return { x: u.x + ca * ox - sa * oy, y: u.y + sa * ox + ca * oy };
  };

  BS.Engine.prototype.syncSoldiers = function () {
    var self = this;
    this.soldiers.forEach(function (s) { if (!s.dead) s.x = self.slotPos(s.unit, s.slot).x; });
    this.soldiers.forEach(function (s) { if (!s.dead) s.y = self.slotPos(s.unit, s.slot).y; });
  };

  /* ---------------- helpers ---------------- */
  BS.Engine.prototype.uv = function (u, v) { return { x: u * this.W, y: v * this.H }; };

  BS.Engine.prototype.inWater = function (x, y) {
    var T = this.terrain;
    if (T.water) {
      var v = y / this.H, u = x / this.W;
      if (v > T.water.y0 && v < T.water.y1) {
        for (var i = 0; i < T.bridges.length; i++) {
          if (u > T.bridges[i].u0 && u < T.bridges[i].u1) return false;
        }
        return true;
      }
    }
    for (var j = 0; j < T.pools.length; j++) {
      var p = T.pools[j];
      if (dist2(x, y, p.x * this.W, p.y * this.H) < Math.pow(p.r * this.W, 2)) return true;
    }
    return false;
  };

  BS.Engine.prototype.inRect = function (x, y, w, pad) {
    pad = pad || 0;
    return x > (w.x0 * this.W - pad) && x < (w.x1 * this.W + pad) && y > (w.y0 * this.H - pad) && y < (w.y1 * this.H + pad);
  };

  BS.Engine.prototype.solidAt = function (x, y) {
    var T = this.terrain;
    for (var i = 0; i < T.walls.length; i++) {
      var w = T.walls[i];
      if (w.gate && T.gate && T.gate.broken) continue;
      if (this.inRect(x, y, w, 3)) return w;
    }
    return null;
  };

  BS.Engine.prototype.solidBetween = function (x1, y1, x2, y2) {
    var steps = 5;
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      if (this.solidAt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return true;
    }
    return false;
  };

  BS.Engine.prototype.terrainSpeed = function (x, y) {
    var T = this.terrain, m = 1, u = x / this.W, v = y / this.H;
    for (var i = 0; i < T.forests.length; i++) {
      var f = T.forests[i];
      if (dist2(u, v, f.x, f.y) < f.r * f.r) { m *= 0.74; break; }
    }
    for (var j = 0; j < T.mud.length; j++) {
      var d = T.mud[j];
      if (dist2(u, v, d.x, d.y) < d.r * d.r) { m *= 0.58; break; }
    }
    if (T.water) {
      for (var b = 0; b < T.bridges.length; b++) {
        if (u > T.bridges[b].u0 && u < T.bridges[b].u1 && v > T.water.y0 && v < T.water.y1) { m *= 0.9; break; }
      }
    }
    return m;
  };

  BS.Engine.prototype.elevation = function (x, y) {
    var T = this.terrain, u = x / this.W, v = y / this.H, e = 0;
    for (var i = 0; i < T.hills.length; i++) {
      var h = T.hills[i];
      var d = Math.sqrt(dist2(u, v, h.x, h.y));
      if (d < h.r) e = Math.max(e, d < h.r * 0.6 ? 1 : 0.5);
    }
    return e;
  };

  BS.Engine.prototype.inForest = function (x, y) {
    var T = this.terrain, u = x / this.W, v = y / this.H;
    for (var i = 0; i < T.forests.length; i++) {
      var f = T.forests[i];
      if (dist2(u, v, f.x, f.y) < f.r * f.r) return true;
    }
    return false;
  };

  /* ---------------- spatial hash ---------------- */
  BS.Engine.prototype.buildHash = function (cell) {
    cell = cell || 32;
    this.cell = cell;
    var h = this.hash; h.clear();
    for (var i = 0; i < this.soldiers.length; i++) {
      var s = this.soldiers[i];
      if (s.dead) continue;
      var k = hashKey(Math.floor(s.x / cell), Math.floor(s.y / cell));
      var a = h.get(k); if (a) a.push(s); else h.set(k, [s]);
    }
  };

  BS.Engine.prototype.near = function (x, y, r, cb) {
    var c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    var y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (var cx = x0; cx <= x1; cx++) {
      for (var cy = y0; cy <= y1; cy++) {
        var a = this.hash.get(hashKey(cx, cy));
        if (!a) continue;
        for (var i = 0; i < a.length; i++) cb(a[i]);
      }
    }
  };

  /* ---------------- orders ---------------- */
  BS.Engine.prototype.order = function (u, kind, tx, ty, target) {
    if (!u || u.dead || u.routing) return false;
    if (kind === 'volley' && u.type.key !== 'arch') kind = 'move';
    if (kind === 'charge' && u.type.key === 'arch') kind = 'volley';
    u.order = { kind: kind, tx: tx, ty: ty, target: target || null, t: 0 };
    u.state = kind === 'hold' ? 'hold' : 'move';
    u.orderFlash = 0.6;
    if (kind === 'charge') this.commentary(u.name + ', 돌격 준비!', u.side === 0 ? 'ally' : 'enemy', u);
    if (kind === 'volley') this.commentary(u.name + ', 사격 준비.', u.side === 0 ? 'ally' : 'enemy', u);
    return true;
  };

  BS.Engine.prototype.nearestEnemyUnit = function (u, maxD) {
    var best = null, bd = maxD || 1e9;
    for (var i = 0; i < this.units.length; i++) {
      var o = this.units[i];
      if (o.side === u.side || o.dead || o.routing) continue;
      var d = Math.sqrt(dist2(u.x, u.y, o.x, o.y)) - o.radius - u.radius;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  };

  BS.Engine.prototype.unitAt = function (x, y) {
    var best = null, bd = 1e9;
    for (var i = 0; i < this.units.length; i++) {
      var u = this.units[i];
      if (u.dead) continue;
      var rr = Math.max(u.radius, 16);
      var d = Math.sqrt(dist2(x, y, u.x, u.y));
      if (d < rr && d < bd) { bd = d; best = u; }
    }
    return best;
  };

  /* ---------------- main loop ---------------- */
  BS.Engine.prototype.update = function (realDt) {
    if (this.over || this.paused) return;
    var sp = this.deploy ? 1 : this.speed;
    this.acc += Math.min(realDt, 0.1) * sp;
    var n = 0;
    while (this.acc >= STEP && n < 5) { this.step(STEP); this.acc -= STEP; n++; }
    if (n === 5) this.acc = 0;
    this.shake *= 0.9;
    if (this.shake < 0.1) this.shake = 0;
  };

  BS.Engine.prototype.step = function (dt) {
    this.frame++;
    this.buildHash(32);
    if (!this.deploy) this.t += dt;
    var self = this;
    for (var i = 0; i < this.units.length; i++) this.updateUnit(this.units[i], dt);
    this.separateUnits(dt);
    if (!this.deploy) {
      for (var gi = 0; gi < this.units.length; gi++) {
        var gu = this.units[gi];
        if (gu.targetGate && !gu.dead && !gu.routing) this.damageGate(gu, dt);
      }
    }
    if (!this.deploy && this.field.objective && this.field.objective.kind === 'hold') {
      var oz = this.field.objective;
      var held = false;
      for (var hi = 0; hi < this.units.length; hi++) {
        var hu = this.units[hi];
        if (hu.side !== 0 || hu.dead || hu.routing) continue;
        var hx = hu.x / this.W - oz.x, hy = hu.y / this.H - oz.y;
        if (Math.sqrt(hx * hx + hy * hy) < oz.r) { held = true; break; }
      }
      for (var ei2 = 0; ei2 < this.units.length; ei2++) {
        var eu2 = this.units[ei2];
        if (eu2.side !== 1 || eu2.dead || eu2.routing) continue;
        var ex2 = eu2.x / this.W - oz.x, ey2 = eu2.y / this.H - oz.y;
        if (Math.sqrt(ex2 * ex2 + ey2 * ey2) < oz.r) { held = false; break; }
      }
      if (held) this.holdT += dt;
    }
    this.hornCd = Math.max(0, this.hornCd - dt);
    this.focusCd = Math.max(0, this.focusCd - dt);
    for (var fi2 = 0; fi2 < this.units.length; fi2++) {
      var fu = this.units[fi2];
      if (fu.focusT > 0) fu.focusT = Math.max(0, fu.focusT - dt);
    }
    this.updateSoldiers(dt);
    this.updateProjectiles(dt);
    for (var e = this.effects.length - 1; e >= 0; e--) {
      var fx = this.effects[e]; fx.life -= dt;
      if (fx.life <= 0) this.effects.splice(e, 1);
    }
    for (var f = this.fallen.length - 1; f >= 0; f--) this.fallen[f].fade = Math.min(1, (this.fallen[f].fade || 0) + dt * 0.4);
    if (!this.deploy && this.frame % 12 === 0) this.checkEnd();
    // morale tick
    if (!this.deploy && this.frame % 15 === 0) {
      for (var m = 0; m < this.units.length; m++) this.updateMorale(this.units[m], 0.25);
    }
  };

  BS.Engine.prototype.updateUnit = function (u, dt) {
    if (u.dead) return;
    u.chargeCd = Math.max(0, (u.chargeCd || 0) - dt);
    u.orderFlash = Math.max(0, u.orderFlash - dt);
    // contact detection
    var near = this.nearestEnemyUnit(u, 0);
    u.contact = (near && (Math.sqrt(dist2(u.x, u.y, near.x, near.y)) - near.radius - u.radius < 10)
      && !this.solidBetween(u.x, u.y, near.x, near.y)) ? near : null;

    if (u.routing) {
      u.routeT += dt;
      return;
    }

    var o = u.order;
    var speedMul = (1 + (this.upgrades.drill || 0) * 0.08) * (this.elevation(u.x, u.y) ? 0.95 : 1) * this.terrainSpeed(u.x, u.y);

    if (o) {
      var tx = o.tx, ty = o.ty;
      if (o.target && !o.target.dead && !o.target.routing) { tx = o.target.x; ty = o.target.y; o.tx = tx; o.ty = ty; }
      var dx = tx - u.x, dy = ty - u.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var stopD = (o.kind === 'charge') ? (u.radius + (o.target ? o.target.radius : 0) - 14) : Math.max(4, u.radius * 0.35);

      if (o.kind === 'volley') {
        var target = o.target;
        if (!target || target.dead || target.routing) {
          target = this.nearestEnemyUnit(u, 400);
          o.target = target;
        }
        if (target) {
          var ang = Math.atan2(target.x - u.x, -(target.y - u.y));
          u.facing = this.turn(u.facing, ang, dt * 2.2);
          var td = Math.sqrt(dist2(u.x, u.y, target.x, target.y));
          var want = u.type.ranged.range * ((u.trait && u.trait.ko === '명사수') ? 0.84 : 0.78);
          if (td > want) { this.moveUnit(u, target.x, target.y, dt, speedMul * 0.9, 24); }
          u.volleyCd -= dt;
          var rng = u.type.ranged.range * ((u.trait && u.trait.ko === '명사수') ? 1.12 : 1);
          if (u.volleyCd <= 0 && td < rng + target.radius && !this.lineBlocked(u, target)) {
            this.fireVolley(u, target);
            u.volleyCd = u.type.ranged.cd * (0.9 + Math.random() * 0.2) * (u.focusT > 0 ? 0.5 : 1);
          }
        }
        return;
      }

      if (u.contact && o.kind !== 'charge') {
        // hold the line, face the enemy
        var ea = Math.atan2(u.contact.x - u.x, -(u.contact.y - u.y));
        u.facing = this.turn(u.facing, ea, dt * 1.1);
        u.state = 'fight';
      } else if (u.contact && o.kind === 'charge') {
        var ea2 = Math.atan2(u.contact.x - u.x, -(u.contact.y - u.y));
        u.facing = this.turn(u.facing, ea2, dt * 2.2);
        u.state = 'fight';
        if (u.chargeT > 0.12 && (u.chargeCd || 0) <= 0) this.applyChargeImpact(u, u.contact);
        u.chargeT = 0;
      } else {
        if (d > stopD) {
          this.moveUnit(u, tx, ty, dt, speedMul * (o.kind === 'charge' ? 1.62 : 1), o.kind === 'charge' ? 2 : 5);
          u.state = o.kind === 'charge' ? 'charge' : 'move';
          u.chargeT += dt;
        } else {
          u.state = o.kind === 'hold' ? 'hold' : 'idle';
          u.chargeT = Math.max(0, u.chargeT - dt);
        }
        if (o.kind !== 'hold') { o.tx = tx; o.ty = ty; }
      }
    } else {
      u.state = u.state === 'fight' ? 'fight' : 'idle';
      if (u.contact) {
        var ea3 = Math.atan2(u.contact.x - u.x, -(u.contact.y - u.y));
        u.facing = this.turn(u.facing, ea3, dt * 0.8);
      }
      u.chargeT = 0;
      // a unit with no orders steps into a nearby enemy on its own
      if (!this.deploy && u.type.key !== 'arch' && this.frame % 30 === 0) {
        var reach = (u.order && u.order.kind === 'hold') ? 150 : 78;
        var close = this.nearestEnemyUnit(u, reach);
        if (close && Math.sqrt(dist2(u.x, u.y, close.x, close.y)) < u.radius + close.radius + reach) {
          this.order(u, 'move', close.x, close.y, null);
        }
      }
      // archers fire on their own when idle
      if (u.type.key === 'arch' && !this.deploy) {
        u.volleyCd -= dt;
        if (u.volleyCd <= 0 && u.order == null) {
          var tgt = this.nearestEnemyUnit(u, u.type.ranged.range + u.radius);
          if (tgt && Math.sqrt(dist2(u.x, u.y, tgt.x, tgt.y)) < u.type.ranged.range + tgt.radius) {
            this.fireVolley(u, tgt);
            u.volleyCd = u.type.ranged.cd * (0.95 + Math.random() * 0.2);
          } else u.volleyCd = 0.8;
        }
      }
    }
  };

  BS.Engine.prototype.separateUnits = function (dt) {
    var us = this.units;
    for (var i = 0; i < us.length; i++) {
      var a = us[i];
      if (a.dead) continue;
      for (var j = i + 1; j < us.length; j++) {
        var b = us[j];
        if (b.dead || b.side !== a.side) continue;
        var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var minD = (a.radius + b.radius) * (b.side === a.side ? 0.92 : 0.97);
        if (d < minD) {
          var push = (minD - d) * 0.5 * Math.min(1, dt * 10);
          a.x -= dx / d * push; a.y -= dy / d * push;
          b.x += dx / d * push; b.y += dy / d * push;
        }
      }
    }
  };

  BS.Engine.prototype.turn = function (cur, target, maxStep) {
    var d = target - cur;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return cur + clamp(d, -maxStep, maxStep);
  };

  BS.Engine.prototype.moveUnit = function (u, tx, ty, dt, mul, turnSlow) {
    var dx = tx - u.x, dy = ty - u.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var want = Math.atan2(dx, -dy);
    u.facing = this.turn(u.facing, want, dt * (turnSlow || 2.4));
    var v = u.type.speed * mul * dt;
    if (d < v) v = d;
    u.x += dx / d * v; u.y += dy / d * v;
    u.x = clamp(u.x, 10, this.W - 10); u.y = clamp(u.y, 8, this.H - 8);
  };

  BS.Engine.prototype.lineBlocked = function (u, target) {
    var steps = 8;
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      var x = u.x + (target.x - u.x) * t, y = u.y + (target.y - u.y) * t;
      if (this.inForest(x, y) && Math.random() < 0.55) return true;
    }
    return false;
  };

  BS.Engine.prototype.applyChargeImpact = function (u, enemy) {
    if (u.chargeHit) return;
    u.chargeHit = true;
    u.chargeCd = 2.2;
    var self = this;
    var impact = u.type.charge ? u.type.charge.impact : 5;
    var mud = false;
    var T = this.terrain;
    for (var j = 0; j < T.mud.length; j++) {
      var dd = T.mud[j];
      if (dist2(enemy.x / this.W, enemy.y / this.H, dd.x, dd.y) < dd.r * dd.r) mud = true;
    }
    if (mud) impact *= 0.55;
    var hits = 0;
    for (var i = 0; i < enemy.men.length; i++) {
      var s = enemy.men[i];
      if (s.dead) continue;
      if (dist2(s.x, s.y, u.x, u.y) < Math.pow(enemy.radius * 0.8 + 30, 2)) {
        s.hp -= impact * (u.type.charge ? u.type.charge.mult : 1.4) * rand(0.8, 1.2) * BS.BAL.chargeImpact * (u.trait && u.trait.ko === '충격대장' ? 1.25 : 1);
        s.x -= Math.sin(u.facing) * 18; s.y += Math.cos(u.facing) * 18;
        s.sparkT = 0.2;
        hits++;
        if (s.hp <= 0) this.kill(s);
      }
    }
    if (hits) {
      enemy.morale -= 7 + Math.min(6, hits) * 0.6;
      this.stats.charges++;
      this.shake = Math.min(9, 4 + hits * 0.4);
      this.dust(u.x, u.y, 14);
      this.commentary(u.name + '의 돌격! 적 ' + enemy.name + '의 대형이 흔들린다.', u.side === 0 ? 'ally' : 'enemy', u);
      this.floater(enemy.x, enemy.y - enemy.radius - 6, '돌격 충격!', u.side === 0 ? '#8fd0ff' : '#ff9f7a');
    }
    u.chargeHit = false;
  };

  /* ---------------- soldiers ---------------- */
  BS.Engine.prototype.updateSoldiers = function (dt) {
    var self = this;
    var arr = this.soldiers;
    for (var i = 0; i < arr.length; i++) {
      var s = arr[i];
      if (s.dead) continue;
      var u = s.unit;
      if (s.sparkT > 0) s.sparkT -= dt;
      if (this.deploy) {
        var sp = this.slotPos(u, s.slot);
        s.x += (sp.x - s.x) * Math.min(1, dt * 12);
        s.y += (sp.y - s.y) * Math.min(1, dt * 12);
        s.face = u.facing;
        continue;
      }
      if (u.routing) { this.fleeStep(s, dt); continue; }

      var spd = s.speed * this.terrainSpeed(s.x, s.y) * (u.morale < 25 ? 0.9 : 1);
      var engaged = false;

      // leash: a soldier never wanders far from his place in the formation
      var mySlot = this.slotPos(u, s.slot);
      var leash = Math.max(u.spacing * 0.95, 11);
      var offSlot = Math.sqrt((s.x - mySlot.x) * (s.x - mySlot.x) + (s.y - mySlot.y) * (s.y - mySlot.y));
      // one neighbour scan: target search + separation
      var best = null, bd = 26 * 26, sepX = 0, sepY = 0;
      self.near(s.x, s.y, 30, function (o) {
        if (o === s) return;
        var dx = s.x - o.x, dy = s.y - o.y, dd = dx * dx + dy * dy;
        if (dd < 40 && dd > 0.01) {
          var dl = Math.sqrt(dd), push = (6.2 - dl) * 0.24;
          sepX += dx / dl * push; sepY += dy / dl * push;
        }
        if (o.dead || o.side === s.side) return;
        if (dd < bd && !self.solidBetween(s.x, s.y, o.x, o.y)) { bd = dd; best = o; }
      });
      if (best && offSlot < leash) {
        engaged = true;
        var dx = best.x - s.x, dy = best.y - s.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        s.face = Math.atan2(dx, -dy);
        if (d > s.reach - 1.5) {
          var mv = spd * dt * 1.05;
          s.x += dx / d * Math.min(mv, d - (s.reach - 3));
          s.y += dy / d * Math.min(mv, d - (s.reach - 3));
        }
        s.cd -= dt;
        if (d < s.reach + 1.5 && s.cd <= 0) {
          s.cd = (1 / u.type.rate) * rand(0.8, 1.25);
          this.melee(s, best);
        }
      }

      if (!engaged) {
        // archers: don't wander into melee, keep slot
        var slot = this.slotPos(u, s.slot);
        var sdx = slot.x - s.x, sdy = slot.y - s.y, sd = Math.sqrt(sdx * sdx + sdy * sdy);
        var slotGap = 5 + (u.rows * u.rowGap) * 0.05;
        if (sd > slotGap) {
          var step = spd * dt;
          if (step > sd) step = sd;
          s.x += sdx / sd * step; s.y += sdy / sd * step;
          s.face = Math.atan2(sdx, -sdy);
        } else {
          // idle breathing drift toward facing
          s.face = u.facing;
        }
      }

      // separation (accumulated in the scan above)
      s.x += sepX; s.y += sepY;

      // terrain collision
      if (this.inWater(s.x, s.y)) {
        var sp2 = this.slotPos(u, s.slot);
        s.x += (sp2.x - s.x) * dt * 3;
        s.y += (sp2.y - s.y) * dt * 3;
      }
      var wall = this.solidAt(s.x, s.y);
      if (wall) {
        var wx0 = wall.x0 * this.W, wx1 = wall.x1 * this.W, wy0 = wall.y0 * this.H, wy1 = wall.y1 * this.H;
        var dl = Math.abs(s.x - wx0), dr = Math.abs(wx1 - s.x), dt2 = Math.abs(s.y - wy0), db = Math.abs(wy1 - s.y);
        var mn = Math.min(dl, dr, dt2, db);
        if (mn === dl) s.x = wx0 - 3; else if (mn === dr) s.x = wx1 + 3;
        else if (mn === dt2) s.y = wy0 - 3; else s.y = wy1 + 3;
      }
      s.x = clamp(s.x, 3, this.W - 3); s.y = clamp(s.y, 3, this.H - 3);
    }
  };

  BS.Engine.prototype.fleeStep = function (s, dt) {
    var u = s.unit;
    var homeY = u.side === 0 ? this.H + 30 : -30;
    var dx = Math.sin(s.jitter) * 12, dy = homeY - s.y;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    var spd = s.speed * 1.15;
    s.x += dx / d * spd * dt; s.y += dy / d * spd * dt;
    s.face = Math.atan2(dx, -dy);
    if (s.y > this.H + 16 || s.y < -16 || s.x < -16 || s.x > this.W + 16) {
      s.dead = true; s.escaped = true;
      u.men = u.men.filter(function (m) { return m !== s; });
      if (u.men.length === 0) { u.dead = true; }
    }
  };

  BS.Engine.prototype.melee = function (s, target) {
    var u = s.unit, eu = target.unit;
    var mult = 1;
    // positional: judged from the DEFENDER's facing
    var fdx = Math.sin(eu.facing), fdy = -Math.cos(eu.facing);
    var dx = s.x - target.x, dy = s.y - target.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var dot = (dx * fdx + dy * fdy) / d;
    var pos = 'front';
    if (dot < -0.35) { mult *= 1.45; pos = 'rear'; }
    else if (dot < 0.45) { mult *= 1.2; pos = 'flank'; }
    // matchup
    if (u.type.spear && eu.type.key === 'cav') mult *= (u.trait && u.trait.ko === '기병 사냥꾼' ? 2.65 : 2.1);
    if (u.type.key === 'cav' && eu.type.spear) mult *= 0.72;
    if (u.type.key === 'cav' && !u.contact) mult *= 1.15;
    // shield wall
    var guard = (eu.type.key === 'inf' || eu.type.key === 'spear') && (eu.state === 'hold' || (eu.order && eu.order.kind === 'move' && !eu.contact));
    var armor = (eu.type.armor + (eu.armorBonus || 0)) * (guard ? 1.35 : 1);
    if (pos !== 'front') armor *= 0.55;
    // elevation
    if (this.elevation(s.x, s.y) > this.elevation(target.x, target.y)) mult *= 1.1;
    var dmg = s.atk * mult * rand(0.82, 1.18) * (1 - armor) * BS.BAL.dmg;
    target.hp -= dmg;
    target.sparkT = 0.12;
    u.killAcc += dmg; eu.lossAcc += dmg;
    if (Math.random() < 0.25) this.spark((s.x + target.x) / 2, (s.y + target.y) / 2);
    if (pos === 'flank') eu.flankT += 0.12;
    if (pos === 'rear') eu.rearT += 0.12;
    if (target.hp <= 0) this.kill(target);
  };

  BS.Engine.prototype.kill = function (s) {
    if (s.dead) return;
    s.dead = true;
    var u = s.unit;
    u.alive--;
    u.men = u.men.filter(function (m) { return m !== s; });
    u.losses++;
    u.morale -= BS.BAL.moraleCasualty;
    if (u.side === 0) this.stats.allyLoss++; else this.stats.enemyLoss++;
    if (u.side === 0) this.stats.enemyKills++; else this.stats.allyKills++;
    this.fallen.push({ x: s.x, y: s.y, face: s.face, side: s.side, type: s.type.key, fade: 0 });
    if (this.fallen.length > 260) this.fallen.shift();
    if (u.men.length === 0) {
      u.dead = true;
      this.commentary(u.name + (u.side === 0 ? ' 전멸.' : ' 부대가 무너졌다.'), u.side === 0 ? 'bad' : 'good', u);
      if (u.general) this.generalDown(u);
    } else if (u.men.length < u.startN * 0.45 && !u._halfWarn) {
      u._halfWarn = true;
      this.commentary(u.name + ' 병력이 절반 이하로 줄었다.', u.side === 0 ? 'bad' : 'good', u);
    }
  };

  BS.Engine.prototype.generalDown = function (u) {
    var self = this;
    this.units.forEach(function (o) {
      if (o.side === u.side && !o.dead && !o.routing) {
        o.morale -= 14;
        o.generalLost = true;
      }
    });
    this.floater(u.x, u.y - 20, u.side === 0 ? '장군 전사!' : '적 장군 전사!', u.side === 0 ? '#ff7b6b' : '#ffd166');
    this.commentary(u.side === 0 ? '아군 장군이 쓰러졌다! 전군의 사기가 흔들린다.' : '적 장군이 쓰러졌다! 적군이 동요한다.', u.side === 0 ? 'bad' : 'good', u);
    this.shake = 8;
  };

  /* ---------------- morale ---------------- */
  BS.Engine.prototype.updateMorale = function (u, dt) {
    if (u.dead || u.routing) return;
    var self = this;
    var m = 0;
    var engaged = false;

    // survey attackers around the unit
    var r = u.radius + 34;
    var front = 0, side = 0, back = 0, enemies = 0;
    var fx = Math.sin(u.facing), fy = -Math.cos(u.facing);
    this.near(u.x, u.y, r, function (s) {
      if (s.side === u.side || s.dead) return;
      enemies++;
      var dx = s.x - u.x, dy = s.y - u.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var dot = (dx * fx + dy * fy) / d;
      if (dot > 0.45) front++; else if (dot > -0.35) side++; else back++;
    });
    if (enemies > 0) {
      engaged = true;
      var tot = front + side + back;
      if (back >= Math.max(2, tot * 0.12)) {
        m -= BS.BAL.moraleRear;
        if (u.rearT <= 0 && Math.random() < 0.5) {
          this.floater(u.x, u.y - u.radius - 8, '후방 피격!', '#ff8a5c');
          u.rearT = 5;
          this.commentary(u.name + ' 후방이 뚫렸다!', u.side === 0 ? 'bad' : 'good', u);
        }
      } else if (side >= Math.max(3, tot * 0.22)) {
        m -= BS.BAL.moraleSide;
        if (u.flankT <= 0 && Math.random() < 0.4) {
          this.floater(u.x, u.y - u.radius - 8, '측면 포위!', '#ffc65c');
          u.flankT = 5;
          this.commentary(u.name + ' 측면이 노출됐다!', u.side === 0 ? 'bad' : 'good', u);
        }
      }
      if (front > 0 && side > 0 && back > 0) m -= BS.BAL.moraleSurround;
      if (enemies > u.men.length * 1.4) m -= 1.2;
      u.flankT = Math.max(0, u.flankT - dt);
      u.rearT = Math.max(0, u.rearT - dt);
    } else {
      m += BS.BAL.moraleRegen;
    }

    // combat momentum
    if (u.killAcc > u.lossAcc * 1.15 && u.killAcc > 8) m += 1.3;
    else if (u.lossAcc > u.killAcc * 1.3 && u.lossAcc > 8) m -= 0.7;
    u.killAcc *= 0.6; u.lossAcc *= 0.6;

    // terrain / support
    if (this.elevation(u.x, u.y) > 0 && !engaged) m += BS.BAL.moraleElev;
    var genNear = false, routFriend = 0, routEnemy = 0;
    for (var i = 0; i < this.units.length; i++) {
      var o = this.units[i];
      if (o.dead) continue;
      var d = Math.sqrt(dist2(u.x, u.y, o.x, o.y));
      if (o.side === u.side) {
        if (o.general && d < 260) genNear = true;
        if (o.routing && d < 250) routFriend++;
      } else if (o.routing && d < 260) routEnemy++;
    }
    if (genNear) m += BS.BAL.moraleGeneral; else if (u.generalLost) m -= 1.4;
    m -= Math.min(3, routFriend) * BS.BAL.moraleRoutDrift;
    m += Math.min(2, routEnemy) * 0.8;
    if (u.type.elite) m += 0.3;

    u.morale = clamp(u.morale + m * dt, 0, u.maxMorale);
    if (u.morale <= 0.2) this.rout(u);
    else if (u.morale < 22 && !u._waver) { u._waver = true; this.commentary(u.name + '의 사기가 흔들린다.', u.side === 0 ? 'warn' : 'good', u); }
    else if (u.morale > 40) u._waver = false;
  };

  BS.Engine.prototype.rout = function (u) {
    if (u.routing || u.dead) return;
    u.routing = true;
    u.state = 'rout';
    u.order = null;
    u.men.forEach(function (s) { s.jitter = Math.random() * TAU; });
    this.stats.routs++;
    this.commentary(u.name + ' 패주! ' + (u.side === 0 ? '전선이 무너진다!' : '적 부대가 도망친다!'), u.side === 0 ? 'bad' : 'good', u);
    this.floater(u.x, u.y - u.radius - 10, '패주!', u.side === 0 ? '#ff6b5e' : '#ffe08a');
    // panic nearby friends
    var self = this;
    this.units.forEach(function (o) {
      if (o.side === u.side && !o.dead && !o.routing && o !== u) {
        var d = Math.sqrt(dist2(u.x, u.y, o.x, o.y));
        if (d < 240) o.morale -= BS.BAL.moraleRoutPanic * (1 - d / 300);
      }
    });
    this.shake = Math.max(this.shake, u.side === 1 ? 3 : 5);
  };

  /* ---------------- ranged ---------------- */
  BS.Engine.prototype.fireVolley = function (u, target) {
    var n = Math.min(u.men.length, u.type.ranged.shots);
    if (n <= 0) return;
    var self = this;
    var shots = Math.min(n, 14);
    var aMul = (u.trait && u.trait.ko === '명사수') ? 1.1 : 1;
    for (var i = 0; i < shots; i++) {
      var src = u.men[Math.floor(Math.random() * u.men.length)];
      if (!src || src.dead) continue;
      var ang = Math.random() * TAU, rr = Math.sqrt(Math.random()) * target.radius * 0.9;
      var tx = target.x + Math.cos(ang) * rr, ty = target.y + Math.sin(ang) * rr;
      this.projectiles.push({
        x0: src.x, y0: src.y, x1: tx, y1: ty, x: src.x, y: src.y,
        t: 0, dur: 0.75 + Math.random() * 0.45, side: u.side, target: target,
        dmg: u.type.ranged.dmg * u.atkMul * aMul * rand(0.85, 1.15)
      });
    }
    this.stats.volleys++; this.stats.arrows += shots;
    u.morale += 0.4;
    this.dust(u.x, u.y, 3);
  };

  BS.Engine.prototype.updateProjectiles = function (dt) {
    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var p = this.projectiles[i];
      p.t += dt;
      var k = Math.min(1, p.t / p.dur);
      p.x = p.x0 + (p.x1 - p.x0) * k;
      p.y = p.y0 + (p.y1 - p.y0) * k;
      p.h = Math.sin(Math.PI * k) * 34;
      if (k >= 1) {
        this.arrowHit(p);
        this.projectiles.splice(i, 1);
      }
    }
  };

  BS.Engine.prototype.arrowHit = function (p) {
    var self = this;
    var best = null, bd = 20 * 20;
    this.near(p.x1, p.y1, 20, function (s) {
      if (s.side === p.side || s.dead) return;
      var d = dist2(s.x, s.y, p.x1, p.y1);
      if (d < bd) { bd = d; best = s; }
    });
    if (!best) { this.dust(p.x1, p.y1, 1); return; }
    var eu = best.unit;
    var cover = this.inForest(best.x, best.y) ? 0.62 : 1;
    var shield = (eu.type.key === 'inf' || eu.type.key === 'spear') && eu.order && eu.order.kind === 'hold' ? 0.8 : 1;
    best.hp -= p.dmg * cover * shield;
    best.sparkT = 0.1;
    eu.morale -= BS.BAL.volleyMorale * cover;
    if (best.hp <= 0) this.kill(best);
  };

  /* ---------------- effects ---------------- */
  BS.Engine.prototype.spark = function (x, y) {
    this.effects.push({ t: 'spark', x: x, y: y, life: 0.22, max: 0.22, a: Math.random() * TAU });
  };
  BS.Engine.prototype.dust = function (x, y, n) {
    for (var i = 0; i < n; i++) {
      this.effects.push({
        t: 'dust', x: x + rand(-12, 12), y: y + rand(-8, 8), life: rand(0.35, 0.7), max: 0.7,
        vx: rand(-14, 14), vy: rand(-10, 4), s: rand(1.5, 3.4)
      });
    }
  };
  BS.Engine.prototype.floater = function (x, y, text, color) {
    var off = 0;
    for (var i = 0; i < this.effects.length; i++) {
      var e = this.effects[i];
      if (e.t === 'text' && Math.abs(e.x - x) < 70 && Math.abs(e.y - y) < 26) off += 15;
    }
    this.effects.push({ t: 'text', x: x, y: y - off, text: text, color: color || '#fff', life: 1.4, max: 1.4 });
  };
  BS.Engine.prototype.ring = function (x, y, color, r) {
    this.effects.push({ t: 'ring', x: x, y: y, color: color, life: 0.6, max: 0.6, r: r || 26 });
  };

  BS.Engine.prototype.commentary = function (text, kind, unit) {
    var last = this.comments[this.comments.length - 1];
    if (last && last.text === text && this.t - last.t < 4) return;
    this.comments.push({ text: text, kind: kind || 'sys', t: this.t, unit: unit ? unit.id : -1 });
    if (this.comments.length > 30) this.comments.shift();
  };

  /* ---------------- end conditions ---------------- */
  BS.Engine.prototype.strength = function (side) {
    var a = 0, n = 0, units = 0;
    for (var i = 0; i < this.units.length; i++) {
      var u = this.units[i];
      if (u.side !== side) continue;
      n += u.alive;
      if (!u.dead && !u.routing) units++;
    }
    return { men: n, units: units };
  };

  BS.Engine.prototype.startStrength = function (side) {
    var s = 0;
    for (var i = 0; i < this.units.length; i++) if (this.units[i].side === side) s += this.units[i].startN;
    return s;
  };

  BS.Engine.prototype.checkEnd = function () {
    if (this.over) return;
    var a = this.strength(0), e = this.strength(1);
    var obj = this.field.objective || { kind: 'rout' };
    if (obj.kind === 'breach' && this.gate && !this.gate.broken) {
      if (e.units === 0 || e.men === 0) { /* still need gate */ }
    }
    if (obj.kind === 'hold' && this.holdT >= (obj.secs || 45)) return this.finish(true, '고지 사수 성공');
    var gateLock = obj.kind === 'breach' && this.gate && !this.gate.broken;
    if (e.units === 0 || e.men === 0) return this.finish(true, e.men === 0 ? '적군 전멸' : '적군 붕괴');
    if (a.units === 0 || a.men === 0) return this.finish(false, a.men === 0 ? '아군 전멸' : '아군 붕괴');
    if (!gateLock && e.men < this.startStrength(1) * 0.12 && e.men <= a.men) return this.finish(true, '적군 붕괴');
    if (this.t >= this.timeLimit) {
      var ar = a.men / Math.max(1, this.startStrength(0));
      var er = e.men / Math.max(1, this.startStrength(1));
      return this.finish(ar > er + 0.02, '시간 종료');
    }
  };

  BS.Engine.prototype.finish = function (win, reason) {
    this.over = true;
    var a = this.strength(0), e = this.strength(1);
    this.result = {
      win: win, reason: reason, time: Math.round(this.t),
      allyMen: a.men, enemyMen: e.men,
      allyStart: this.startStrength(0), enemyStart: this.startStrength(1),
      killed: this.stats.enemyLoss, lost: this.stats.allyLoss,
      routed: this.units.filter(function (u) { return u.side === 1 && (u.routing || u.dead); }).length,
      allyRouted: this.units.filter(function (u) { return u.side === 0 && (u.routing || u.dead); }).length,
      volleys: this.stats.volleys, charges: this.stats.charges, arrows: this.stats.arrows,
      gold: win ? (this.field.gold || 150) : Math.round((this.field.gold || 150) * 0.25)
    };
    this.commentary(win ? '승리! ' + reason : '패배. ' + reason, win ? 'good' : 'bad');
  };

  /* ---------------- commander abilities ---------------- */
  BS.Engine.prototype.horn = function () {
    if (this.hornCd > 0 || this.over) return false;
    this.hornCd = this.hornMax;
    var n = 0;
    this.units.forEach(function (u) {
      if (u.side === 0 && !u.dead && !u.routing) {
        u.morale = Math.min(u.maxMorale, u.morale + 16);
        n++;
      }
    });
    this.ring(this.W / 2, this.H / 2, '#ffe27a', Math.max(this.W, this.H) * 0.6);
    this.commentary('나팔이 울린다! 아군 ' + n + '개 부대의 사기가 회복됐다.', 'good');
    return true;
  };

  BS.Engine.prototype.focusFire = function (unit) {
    if (this.focusCd > 0 || this.over) return false;
    var self = this;
    var u = unit && unit.type.key === 'arch' ? unit : null;
    if (!u) {
      var best = null;
      this.units.forEach(function (o) {
        if (o.side !== 0 || o.dead || o.routing || o.type.key !== 'arch') return;
        if (!best || o.alive > best.alive) best = o;
      });
      u = best;
    }
    if (!u) {
      this.commentary('집중 사격: 지시할 궁수가 없다.', 'warn');
      return false;
    }
    this.focusCd = this.focusMax;
    u.focusT = 8;
    u.volleyCd = 0;
    var t = this.nearestEnemyUnit(u, 400);
    if (t) { u.order = { kind: 'volley', tx: t.x, ty: t.y, target: t, t: 0 }; u.state = 'move'; }
    this.floater(u.x, u.y - u.radius - 10, '집중 사격!', '#ffd166');
    this.commentary(u.name + ', 집중 사격 준비.', 'ally', u);
    return true;
  };

  /* gate attack helper used by UI */
  BS.Engine.prototype.setWidth = function (u, mode) {
    if (!u || u.dead) return;
    u.widthMode = mode;
    this.computeFormation(u, u.startN);
  };

  BS.Engine.prototype.attackGate = function (u) {
    if (!this.gate || this.gate.broken) return;
    this.order(u, 'move', this.gate.x0 * this.W + (this.gate.x1 - this.gate.x0) * this.W * 0.5,
      this.gate.y1 * this.H + 22);
    u.targetGate = true;
    this.commentary(u.name + ', 성문을 공격한다.', u.side === 0 ? 'ally' : 'enemy', u);
  };

  BS.Engine.prototype.damageGate = function (u, dt) {
    if (!this.gate || this.gate.broken) return;
    var gx = (this.gate.x0 + this.gate.x1) * 0.5 * this.W;
    var gy = (this.gate.y0 + this.gate.y1) * 0.5 * this.H;
    var n = 0;
    for (var i = 0; i < u.men.length; i++) {
      var s = u.men[i];
      if (s.dead) continue;
      if (Math.abs(s.x - gx) < (this.gate.x1 - this.gate.x0) * this.W * 0.6 && Math.abs(s.y - gy) < 40) n++;
    }
    if (n > 0) {
      this.gate.hp -= n * 5.5 * dt;
      if (Math.random() < 0.3) this.spark(gx + rand(-20, 20), gy + rand(-8, 8));
      if (this.gate.hp <= 0) {
        this.gate.broken = true;
        this.gate.hp = 0;
        this.shake = 12;
        this.dust(gx, gy, 26);
        this.ring(gx, gy, '#ffd166', 70);
        this.floater(gx, gy - 20, '성문 파괴!', '#ffd166');
        this.commentary('성문이 무너졌다! 길이 열렸다.', 'good');
      }
    }
  };

})(window.BS);
