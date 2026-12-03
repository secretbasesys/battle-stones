/* ============================================================
   BATTLE STONES - app / screens / input
   ============================================================ */
window.BS = window.BS || {};
(function (BS) {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

  var SAVE_KEY = 'battleStones.v1';

  var App = {
    screen: 'title', save: null, engine: null, renderer: null, audio: null,
    selected: null, dragArrow: null, dragUnit: null, dragStart: null, dragMoved: false,
    screenName: '', mapSel: 0, resultShown: false, lastHud: 0, lastCards: 0,
    custom: { field: 'dawn', ally: 90, enemy: 90, allyPreset: 'balanced', enemyPreset: 'balanced' },
    battleInfo: null, titleT: 0, shake: 0, autoDeploy: true, tipShown: false,
    lastLogId: 0, mute: false, cinema: true
  };
  BS.App = App;

  /* ---------------- save ---------------- */
  function freshSave() {
    return {
      gold: 180, progress: 0, cleared: [], upgrades: { ranks: 1 }, ascension: 0,
      units: [
        { t: 'inf', n: 12, maxN: 12, level: 0, name: '1 보병대' },
        { t: 'inf', n: 12, maxN: 12, level: 0, name: '2 보병대' },
        { t: 'spear', n: 12, maxN: 12, level: 0, name: '3 창병대' },
        { t: 'arch', n: 10, maxN: 10, level: 0, name: '4 궁수대' },
        { t: 'cav', n: 8, maxN: 8, level: 0, name: '5 기병대' },
        { t: 'guard', n: 6, maxN: 6, level: 0, name: '장군', general: true }
      ],
      sound: true
    };
  }

  function loadSave() {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && s.units && s.units.length) {
        s.units.forEach(function (u) { u.maxN = Math.max(u.maxN || u.n, u.n); });
        return s;
      }
    } catch (e) { }
    return null;
  }
  function storeSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(App.save)); } catch (e) { }
  }

  App.slots = function () { return 6 + (App.save.upgrades.ranks || 0); };

  /* ---------------- screen ---------------- */
  function show(name) {
    $$('.screen').forEach(function (s) { s.classList.remove('on'); });
    var el = $('#scr-' + name);
    if (el) el.classList.add('on');
    App.screen = name;
    if (name === 'map') renderMap();
    if (name === 'army') renderArmy();
    if (name === 'custom') renderCustom();
    if (name === 'title') renderTitleBtns();
  }
  App.show = show;

  /* ---------------- title ---------------- */
  function renderTitleBtns() {
    var has = !!loadSave();
    var b = $('#btnContinue');
    if (b) b.style.display = has ? '' : 'none';
    var sb = $('#soundBtn');
    if (sb) sb.textContent = App.mute ? '소리 끔' : '소리 켬';
  }

  var titleCv, tctx, titleStones = null;
  function initTitle() {
    titleCv = $('#titleCv');
    tctx = titleCv.getContext('2d');
    layoutTitle();
    if (!titleStones) {
      var arr = [];
      var rows = [
        { side: 1, y: 0.15, n: 6, cls: ['inf','inf','spear','arch','cav','inf'] },
        { side: 1, y: 0.235, n: 6, cls: ['inf','arch','arch','spear','cav','cav'], off: 0.04 },
        { side: 0, y: 0.70, n: 6, cls: ['inf','inf','spear','cav','arch','guard'] },
        { side: 0, y: 0.785, n: 6, cls: ['inf','spear','arch','arch','cav','inf'], off: 0.04 }
      ];
      rows.forEach(function (r, ri) {
        for (var k = 0; k < r.n; k++) {
          arr.push({
            side: r.side, cls: r.cls[k], variant: (ri + k) % 4,
            x: 0.08 + (k + 0.5) * 0.84 / r.n + (r.off || 0) + (Math.random() - 0.5) * 0.012,
            y: r.y + (Math.random() - 0.5) * 0.012,
            ph: Math.random() * 6
          });
        }
      });
      titleStones = arr;
    }
  }
  function layoutTitle() {
    if (!titleCv) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = titleCv.clientWidth || window.innerWidth, h = titleCv.clientHeight || window.innerHeight;
    titleCv.width = Math.round(w * dpr); titleCv.height = Math.round(h * dpr);
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tctx.imageSmoothingEnabled = false;
    titleCv._w = w; titleCv._h = h;
  }

  function drawTitle(dt) {
    if (!tctx || App.screen !== 'title') return;
    App.titleT += dt;
    var w = titleCv._w, h = titleCv._h;
    var g = tctx;
    g.clearRect(0, 0, w, h);
    var gy = 0, gh = h * 0.46;
    var grd = g.createLinearGradient(0, gy, 0, gy + gh);
    grd.addColorStop(0, '#a6cf72'); grd.addColorStop(0.45, '#93c05e'); grd.addColorStop(1, '#86b152');
    g.fillStyle = grd; g.fillRect(0, gy, w, gh);
    // mow stripes
    g.fillStyle = 'rgba(255,255,255,.05)';
    for (var s = 0; s < 10; s++) if (s % 2 === 0) g.fillRect(0, gy + s * gh / 10, w, gh / 10);
    // enemies (red) on the far side, allies (blue) nearer
    var d = clamp(w * 0.072, 16, 30);
    var spr = BS.soldierSprite;
    // no-man's land line
    g.strokeStyle = 'rgba(80,60,30,.18)';
    g.lineWidth = 2; g.setLineDash([8, 8]);
    g.beginPath(); g.moveTo(w * 0.06, gy + gh * 0.47); g.lineTo(w * 0.94, gy + gh * 0.47); g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(120,60,30,.55)';
    g.beginPath();
    g.moveTo(w / 2, gy + gh * 0.47 - 5); g.lineTo(w / 2 + 5, gy + gh * 0.47); g.lineTo(w / 2, gy + gh * 0.47 + 5); g.lineTo(w / 2 - 5, gy + gh * 0.47);
    g.fill();
    titleStones.forEach(function (t) {
      var bob = Math.sin(App.titleT * 2.2 + t.ph) * d * 0.05;
      var x = t.x * w, y = gy + t.y * gh + bob;
      g.fillStyle = 'rgba(20,30,14,.18)';
      g.beginPath(); g.ellipse(x + 1, y + d * 0.34, d * 0.4, d * 0.15, 0, 0, 6.29); g.fill();
      var sp = spr(t.side, t.cls, t.variant || 0, Math.max(8, Math.round(d * Math.min(2, window.devicePixelRatio || 1))));
      g.drawImage(sp, x - d / 2, y - d * 0.62, d, d);
    });
    // trees at the edges
    [[0.045, 0.56], [0.955, 0.60], [0.02, 0.22], [0.97, 0.30]].forEach(function (tp, i) {
      var tx = tp[0] * w, ty = tp[1] * gh, ts = d * (0.9 + (i % 2) * 0.25);
      g.fillStyle = 'rgba(24,40,16,.18)';
      g.beginPath(); g.ellipse(tx + ts * 0.1, ty + ts * 0.25, ts * 0.5, ts * 0.2, 0, 0, 6.29); g.fill();
      g.fillStyle = '#6b4a2e'; g.fillRect(tx - ts * 0.06, ty - ts * 0.1, Math.max(2, ts * 0.12), ts * 0.5);
      g.fillStyle = '#3f7a3c'; g.beginPath(); g.arc(tx, ty - ts * 0.3, ts * 0.42, 0, 6.29); g.fill();
      g.fillStyle = '#4f9247'; g.beginPath(); g.arc(tx - ts * 0.2, ty - ts * 0.42, ts * 0.28, 0, 6.29); g.fill();
      g.fillStyle = 'rgba(180,225,150,.5)'; g.beginPath(); g.arc(tx - ts * 0.28, ty - ts * 0.5, ts * 0.14, 0, 6.29); g.fill();
    });
    // banners behind each line
    [[0.5, 0.075, 1], [0.5, 0.83, 0]].forEach(function (bp) {
      var bx = bp[0] * w, by = bp[1] * gh, bw = d * 1.9, bh = d * 0.8;
      g.strokeStyle = '#6d573a'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(bx - bw / 2, by + bh + d * 0.4); g.lineTo(bx - bw / 2, by); g.stroke();
      g.fillStyle = bp[2] ? '#c94a2f' : '#3b74d6';
      g.beginPath();
      g.moveTo(bx - bw / 2, by); g.lineTo(bx + bw / 2, by + bh * 0.12);
      g.lineTo(bx + bw / 2 - bw * 0.12, by + bh * 0.5); g.lineTo(bx + bw / 2, by + bh * 0.9);
      g.lineTo(bx - bw / 2, by + bh); g.closePath(); g.fill();
    });
    // paper fade into the title block
    var fg = g.createLinearGradient(0, h * 0.37, 0, h * 0.50);
    fg.addColorStop(0, 'rgba(247,239,221,0)');
    fg.addColorStop(1, 'rgba(247,239,221,1)');
    g.fillStyle = fg; g.fillRect(0, h * 0.37, w, h * 0.13);
  }

  /* ---------------- campaign map ---------------- */
  function renderMap() {
    App.save = App.save || loadSave() || freshSave();
    $('#goldVal').textContent = fmt(App.save.gold);
    var tt = document.querySelector('#scr-map .topbar-t');
    if (tt) tt.textContent = '전역 · 여명 전쟁' + ((App.save.ascension || 0) > 0 ? ' · 승천 ' + App.save.ascension : '');
    var html = '';
    BS.FIELDS.forEach(function (f, i) {
      var done = App.save.cleared.indexOf(f.id) >= 0;
      var locked = i > App.save.progress;
      var cur = i === App.save.progress && !done;
      var en = f.enemies.reduce(function (a, e) { return a + e.n; }, 0);
      var al = f.allies.reduce(function (a, e) { return a + e.n; }, 0);
      html += '<button class="map-node' + (locked ? ' locked' : '') + (done ? ' done' : '') + (cur ? ' cur' : '') + '" data-map="' + i + '">' +
        '<div class="mn-no">' + (done ? '✓' : (i + 1)) + '</div>' +
        '<div class="mn-body"><div class="mn-top"><span class="mn-name">' + f.name + '</span><span class="mn-en">' + f.en + '</span></div>' +
        '<div class="mn-meta"><span>적 <b>' + en + '</b>명</span><span>보상 <b>' + f.gold + '</b>◆</span><span class="mn-state">' + (done ? '돌파 완료' : locked ? '잠김' : cur ? '출전 가능' : '재출전') + '</span></div>' +
        '<div class="mn-brief">' + f.brief + '</div></div></button>';
    });
    var last = App.save.last && App.save.last.mvp ? App.save.last : null;
    if (last) {
      html = '<div class="lastrep' + (last.win ? '' : ' lose') + '">' +
        '<span class="lr-k">직전 전투 ' + (last.win ? '승리' : '패배') + ' · ' + last.name + '</span>' +
        '<div class="lr-body"><b>MVP ' + last.mvp + '</b><span>' + last.ko + ' · 격파 ' + last.kills + ' · 패주 기여 ' + last.routed + ' · 피해 ' + fmt(last.dmg) + '</span></div>' +
        '</div>' + html;
    }
    $('#mapPath').innerHTML = html;
    renderMapSide();
    renderArmySum();
  }

  function openFieldSheet(i) {
    var f = BS.FIELDS[i];
    if (!f) return;
    var locked = i > App.save.progress;
    var en = f.enemies.reduce(function (a, e) { return a + e.n; }, 0);
    var comp = {};
    f.enemies.forEach(function (e) { comp[e.t] = (comp[e.t] || 0) + e.n; });
    var parts = Object.keys(comp).map(function (k) { return BS.TYPES[k].ko + ' ' + comp[k]; }).join(' · ');
    var mine = App.save.units.reduce(function (a, u) { return a + u.n; }, 0);
    var done = App.save.cleared.indexOf(f.id) >= 0;
    openSheet('<div class="sub">' + (i + 1) + ' / 8 · ' + f.en + '</div>' +
      '<h2>' + f.name + '</h2>' +
      '<div class="mn-brief" style="font-size:12.5px;margin:6px 0 10px">' + f.brief + '</div>' +
      '<div class="kv"><span>적군</span><b>' + en + '명</b></div>' +
      '<div class="kv"><span>아군 출전</span><b>' + mine + '명</b></div>' +
      '<div class="kv"><span>적 편성</span><b style="font-size:10.5px">' + parts + '</b></div>' +
      '<div class="kv"><span>보상</span><b>' + f.gold + ' ◆</b></div>' +
      (f.tip ? '<div class="mn-brief" style="margin-top:8px">▪ ' + f.tip + '</div>' : '') +
      '<div class="sheet-btns">' +
      '<button class="btn btn-ghost" data-act="close-ov">닫기</button>' +
      '<button class="btn btn-seal" data-act="deploy-sel" data-i="' + i + '"' + (locked ? ' disabled' : '') + '>' + (locked ? '잠금' : done ? '재출전' : '출전') + '</button>' +
      '</div>');
  }
  App.openFieldSheet = openFieldSheet;

  function renderMapSide() {
    var f = BS.FIELDS[App.mapSel] || BS.FIELDS[0];
    var locked = App.mapSel > App.save.progress;
    var en = f.enemies.reduce(function (a, e) { return a + e.n; }, 0);
    var comp = {};
    f.enemies.forEach(function (e) { comp[e.t] = (comp[e.t] || 0) + e.n; });
    var parts = Object.keys(comp).map(function (k) { return BS.TYPES[k].ko + ' ' + comp[k]; }).join(' · ');
    var mine = App.save.units.reduce(function (a, u) { return a + u.n; }, 0);
    var el = $('#mapSide');
    el.innerHTML = '<div class="sec-label">출전 정보</div>' +
      '<div class="mn-name" style="font-size:17px">' + f.name + '</div>' +
      '<div class="mn-en" style="margin-bottom:8px">' + f.en + '</div>' +
      '<div class="kv"><span>적군</span><b>' + en + '명</b></div>' +
      '<div class="kv"><span>아군</span><b>' + mine + '명</b></div>' +
      '<div class="kv"><span>적 편성</span><b style="font-size:10.5px">' + parts + '</b></div>' +
      '<div class="kv"><span>보상</span><b>' + f.gold + ' ◆</b></div>' +
      '<div class="mn-brief" style="margin:8px 0 0">' + (f.tip ? '▪ ' + f.tip : '') + '</div>' +
      '<button class="btn btn-seal btn-wide" style="margin-top:12px" data-act="deploy" ' + (locked ? 'disabled' : '') + '>' + (locked ? '아직 잠김' : '출전') + '</button>';
  }

  function renderArmySum() {
    var mine = App.save.units.reduce(function (a, u) { return a + u.n; }, 0);
    var el = $('#armySum');
    if (el) el.innerHTML = '<b>' + mine + '</b>명 · 부대 ' + App.save.units.length + '/' + App.slots();
  }

  /* ---------------- army ---------------- */
  function typeColor(t) { return { inf: '#8fa6c4', spear: '#b08a55', arch: '#5f9e6b', cav: '#8f6fc4', guard: '#c99a2e', heavy: '#6f88a8', berserk: '#d9553a' }[t] || '#999'; }

  function renderArmy() {
    App.save = App.save || loadSave() || freshSave();
    $('#goldVal2').textContent = fmt(App.save.gold);
    var html = '';
    App.save.units.forEach(function (u, i) {
      var T = BS.TYPES[u.t];
      var L = BS.LEVELS[clamp(u.level, 0, 3)];
      u.maxN = Math.max(u.maxN || u.n, u.n);
      var miss = Math.max(0, u.maxN - u.n);
      var fill = Math.round(miss * BS.COST.perMan[u.t]);
      var trainCost = BS.COST.train[Math.min(3, u.level + 1)] || 0;
      html += '<div class="ucard' + (u.general ? ' general' : '') + '">' +
        '<div class="ucard-h"><span class="dot" style="background:' + typeColor(u.t) + '"></span>' +
        '<span class="ucard-name">' + u.name + '</span>' +
        '<span class="ucard-lv">' + L.ko + ' ' + (u.level + 1) + '</span>' +
        (u.level >= 2 && BS.TRAITS[u.t] ? '<span class="ucard-lv" style="color:#b2432f;border-color:#b2432f">' + BS.TRAITS[u.t].ko + '</span>' : '') +
        '<span class="ucard-n">' + u.n + '<span>명</span></span></div>' +
        '<div class="ucard-bar"><i style="width:' + Math.round(100 * u.n / Math.max(1, u.maxN)) + '%"></i></div>' +
        '<div class="ucard-acts">' +
        '<button class="btn' + (miss ? '' : '') + '" data-act="fill" data-i="' + i + '"' + (!miss || App.save.gold < fill ? ' disabled' : '') + '>' + (miss ? '증원 ' + fill + '◆' : '정원') + '</button>' +
        '<button class="btn" data-act="train" data-i="' + i + '"' + (u.level >= 3 || App.save.gold < trainCost ? ' disabled' : '') + '>' + (u.level >= 3 ? '최정예' : '훈련 ' + trainCost + '◆') + '</button>' +
        '<button class="btn" data-act="swap" data-i="' + i + '">병종</button>' +
        (u.general || App.save.units.length <= 3 ? '' : '<button class="btn" data-act="dismiss" data-i="' + i + '">해산</button>') +
        '</div>' +
        (u.career && u.career.battles ? '<div class="ucard-career">통산 격파 <b>' + fmt(u.career.kills) + '</b> · 패주 기여 <b>' + u.career.routed + '</b> · 가한 피해 <b>' + fmt(u.career.dmg) + '</b>' + (u.career.mvp ? ' · <span class="mvp-pip">MVP ' + u.career.mvp + '</span>' : '') + '</div>' : '') +
        '<div class="ucard-cost">' + T.ko + ' · ' + T.desc + '</div>' +
        '</div>';
    });
    if (App.save.units.length < App.slots()) {
      html += '<button class="btn btn-ghost" style="width:100%;min-height:52px" data-act="recruit">+ 새 부대 모집 (' + App.save.units.length + '/' + App.slots() + ')</button>';
    }
    $('#armyList').innerHTML = html;

    var uh = '<div class="sec-label">군단 강화</div>';
    BS.UPGRADES.forEach(function (up) {
      var lv = App.save.upgrades[up.key] || 0;
      var cost = up.cost[lv];
      var maxed = lv >= up.max;
      var pips = '';
      for (var i = 0; i < up.max; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      uh += '<div class="upg"><div class="upg-t"><div class="upg-name">' + up.ko + '</div>' +
        '<div class="upg-desc">' + up.desc + '</div><div class="upg-pips">' + pips + '</div></div>' +
        '<button class="btn btn-sm" data-act="upg" data-k="' + up.key + '"' + (maxed || App.save.gold < cost ? ' disabled' : '') + '>' + (maxed ? '완료' : cost + '◆') + '</button></div>';
    });
    $('#armyUpg').innerHTML = uh;
  }

  function unitTypeDialog(i, isNew) {
    var cur = isNew ? 'inf' : App.save.units[i].t;
    var html = '<div class="sec-label">' + (isNew ? '새 부대 병종' : '병종 교체') + '</div>';
    BS.TYPE_ORDER.forEach(function (k) {
      var T = BS.TYPES[k];
      var cost = isNew ? BS.COST.recruit[k] : BS.COST.swap;
      html += '<button class="btn btn-ghost btn-wide" style="margin-bottom:6px;justify-content:space-between;display:flex" data-act="pick-type" data-i="' + i + '" data-t="' + k + '" data-new="' + (isNew ? 1 : 0) + '"' +
        (App.save.gold < cost ? ' disabled' : '') + '><span>' + T.ko + (k === cur ? ' ✓' : '') + ' <small style="opacity:.6;font-weight:600">' + T.desc + '</small></span><b>' + cost + '◆</b></button>';
    });
    html += '<div class="sheet-btns"><button class="btn" data-act="close-ov">취소</button></div>';
    openSheet(html, '');
  }

  /* ---------------- deploy ---------------- */
  function buildArmy() {
    var list = App.save.units.map(function (u) {
      return { t: u.t, n: u.n, level: u.level, name: u.name, general: !!u.general };
    });
    return list;
  }

  function autoArrange(units, W, H, field) {
    var front = [], back = [], flank = [], gen = [];
    units.forEach(function (u) {
      if (u.type.key === 'arch') back.push(u);
      else if (u.type.key === 'cav') flank.push(u);
      else if (u.general) gen.push(u);
      else front.push(u);
    });
    var maxR = function (arr) { return arr.reduce(function (a, u) { return Math.max(a, u.radius || 0); }, 0); };
    var rF = maxR(front), rB = maxR(back), rFl = maxR(flank), rG = maxR(gen);
    var yGen = H * 0.95;
    var yBack = yGen - (rG + rB + 8);
    var yFlank = yBack - (rB + rFl + 8);
    var yFront = yFlank - (rFl + rF + 8);
    var top = H * 0.56;
    if (yFront < top) {
      var need = (rG + rB + 8) + (rB + rFl + 8) + (rFl + rF + 8) || 1;
      var k = (yGen - top) / need;
      yBack = yGen - (rG + rB + 8) * k;
      yFlank = yBack - (rB + rFl + 8) * k;
      yFront = yFlank - (rFl + rF + 8) * k;
    }
    // keep the formation inside the playable corridor (canyon rock walls)
    var left = 0.05, right = 0.95;
    ((field && field.walls) || []).forEach(function (w) {
      if (w.kind !== 'rock') return;
      if (w.x0 <= 0.01) left = Math.max(left, w.x1 + 0.03);
      if (w.x1 >= 0.99) right = Math.min(right, w.x0 - 0.03);
    });
    var span = right - left;
    var place = function (arr, y, x0, x1) {
      var n = arr.length;
      arr.forEach(function (u, i) {
        u.x = (left + span * (x0 + (x1 - x0) * ((i + 1) / (n + 1)))) * W;
        u.y = y;
      });
    };
    place(front, yFront, 0.17, 0.83);
    place(back, yBack, 0.30, 0.70);
    flank.forEach(function (u, i) {
      var side = i % 2 === 0 ? -1 : 1;
      var row = Math.floor(i / 2);
      var fx = 0.5 + side * (0.36 - row * 0.12);
      u.x = (left + span * Math.max(0.04, Math.min(0.96, fx))) * W;
      u.y = yFlank;
    });
    gen.forEach(function (u) { u.x = (left + span * 0.5) * W; u.y = yGen; });
    units.forEach(function (u) {
      u.order = null; u.facing = 0; u.state = 'idle';
    });
  }

  App.deployBattle = function (fieldIdx, customUnits) {
    var field = BS.FIELDS[fieldIdx] || BS.FIELDS[0];
    App.engine = null;
    App.battleInfo = { field: field, idx: fieldIdx, custom: !!customUnits };
    show('battle');
    $('#deployBar').classList.add('on');
    $('#abilities').classList.remove('on');
    $('#cmds').style.display = 'none';
    var stage = $('#stage');
    var W = stage.clientWidth, H = stage.clientHeight;
    if (W < 20 || H < 20) {
      W = window.innerWidth; H = window.innerHeight - 160;
    }
    var allyUnits = customUnits ? customUnits.ally : buildArmy();
    var asc = (App.save && App.save.ascension) || 0;
    var enemyUnits = customUnits ? customUnits.enemy : field.enemies.map(function (e) {
      return {
        t: e.t, n: Math.round(e.n * (1 + asc * 0.12)), name: e.name, hidden: !!e.hidden,
        general: !!e.general, u: e.u, v: e.v, level: Math.min(3, Math.floor(asc / 3))
      };
    });
    if (asc > 0 && App.battleInfo) App.battleInfo.asc = asc;
    var eng = new BS.Engine({
      field: field, allyUnits: allyUnits, enemyUnits: enemyUnits,
      upgrades: App.save ? App.save.upgrades : {}, deploy: true, W: W, H: H,
      timeLimit: field.timeLimit || 300, custom: !!customUnits
    });
    // place per field spec for enemies (uv from data already used), allies auto
    if (!customUnits) autoArrange(eng.units.filter(function (u) { return u.side === 0; }), W, H, field);
    else {
      App.battleInfo.customUnits = customUnits;
      placeCustom(eng.units.filter(function (u) { return u.side === 0; }), W, H, false, field);
      placeCustom(eng.units.filter(function (u) { return u.side === 1; }), W, H, true, field);
    }
    eng.syncSoldiers();
    App.engine = eng;
    App.selected = null;
    App.resultShown = false;
    App.lastLogId = 0;
    if (!App.renderer) App.renderer = new BS.Renderer($('#cv'));
    App.renderer.layout(W, H, field);
    eng.resize(W, H);
    $('#objText').textContent = field.name + ' · ' + objectiveLabel(field);
    $('#objSub').textContent = '아군 배치 단계 · 부대를 끌어 옮기세요';
    buildCards();
    updateHud(true);
    syncDeployButtons();
    setTimeout(resize, 0);
  };

  function placeCustom(units, W, H, enemy, field) {
    var n = units.length;
    var left = 0.05, right = 0.95;
    ((field && field.walls) || []).forEach(function (w) {
      if (w.kind !== 'rock') return;
      if (w.x0 <= 0.01) left = Math.max(left, w.x1 + 0.03);
      if (w.x1 >= 0.99) right = Math.min(right, w.x0 - 0.03);
    });
    var span = right - left;
    units.forEach(function (u, i) {
      var row = i % 2;
      u.x = (left + span * (0.12 + 0.76 * ((Math.floor(i / 2) + 1) / (Math.ceil(n / 2) + 1)))) * W;
      u.y = enemy ? (0.12 + row * 0.08) * H : (0.83 + row * 0.08) * H;
      u.facing = enemy ? Math.PI : 0;
      u.order = null;
    });
  }

  function objectiveLabel(f) {
    if (f.objective.kind === 'breach') return '성문 파괴';
    if (f.objective.kind === 'hold') return '거점 ' + (f.objective.secs || 45) + '초 사수';
    return '적 전멸';
  }

  /* ---------------- battle hud ---------------- */
  function buildCards() {
    var eng = App.engine;
    var el = $('#unitCards');
    var html = '';
    eng.units.forEach(function (u, i) {
      if (u.side !== 0) return;
      html += '<button class="hcard' + (App.selected === u ? ' sel' : '') + '" data-unit="' + u.id + '">' +
        '<div class="hcard-t"><span class="dot" style="background:' + typeColor(u.type.key) + '"></span>' + u.type.ko + (u.general ? '★' : '') + '</div>' +
        '<div class="hcard-n">' + u.alive + '<span>명</span></div>' +
        '<div class="hcard-m"><i style="width:' + Math.round(100 * clamp(u.morale / u.maxMorale, 0, 1)) + '%"></i></div>' +
        '<div class="hcard-s">' + stateLabel(u) + '</div>' +
        '</button>';
    });
    el.innerHTML = html;
  }

  function stateLabel(u) {
    if (u.dead) return '전멸';
    if (u.routing) return '패주';
    if (u.state === 'fight') return '교전';
    if (u.order) return u.order.kind === 'charge' ? '돌격' : u.order.kind === 'volley' ? '사격' : u.order.kind === 'retreat' ? '후퇴' : '이동';
    return u.morale < 30 ? '동요' : '대기';
  }

  function updateCards() {
    var eng = App.engine;
    if (!eng) return;
    var cards = $('#unitCards').children;
    var idx = 0;
    for (var i = 0; i < eng.units.length; i++) {
      var u = eng.units[i];
      if (u.side !== 0) continue;
      var c = cards[idx++];
      if (!c) continue;
      c.className = 'hcard' + (App.selected === u ? ' sel' : '') + (u.routing || u.dead ? ' rout' : '');
      var nn = c.querySelector('.hcard-n');
      var v = u.dead ? 0 : u.alive;
      if (nn.dataset.v !== String(v)) { nn.innerHTML = v + '<span>명</span>'; nn.dataset.v = String(v); }
      var mi = c.querySelector('.hcard-m i');
      mi.style.width = Math.round(100 * clamp(u.morale / u.maxMorale, 0, 1)) + '%';
      mi.style.background = u.morale / u.maxMorale > 0.6 ? '#8ee08a' : u.morale / u.maxMorale > 0.3 ? '#f4cf5c' : '#f0644f';
      var st = c.querySelector('.hcard-s');
      var lab = stateLabel(u);
      if (st.textContent !== lab) st.textContent = lab;
    }
  }

  function buildCmds() {
    var el = $('#cmds');
    var u = App.selected;
    if (!u || u.side !== 0 || u.dead || u.routing) {
      el.innerHTML = '<div class="cmd-empty">' + (App.engine && App.engine.deploy ? '부대를 끌어 배치하세요' : '부대를 탭해 지휘 · 적 부대를 탭해 공격') + '</div>';
      return;
    }
    var arch = u.type.key === 'arch';
    el.innerHTML =
      '<button class="btn primary" data-act="cmd-charge">돌격</button>' +
      (arch ? '<button class="btn" data-act="cmd-volley">사격</button>' : '<button class="btn" data-act="cmd-hold">정지</button>') +
      (arch ? '<button class="btn" data-act="cmd-hold">정지</button>' : '') +
      '<button class="btn" data-act="cmd-retreat">후퇴</button>';
  }

  function updateHud(force) {
    var eng = App.engine;
    if (!eng) return;
    var a = eng.strength(0), e = eng.strength(1);
    var as = eng.startStrength(0), es = eng.startStrength(1);
    var ab = $('#allyBar'), eb = $('#enemyBar');
    if (ab) ab.style.width = Math.round(100 * a.men / Math.max(1, as)) + '%';
    if (eb) eb.style.width = Math.round(100 * e.men / Math.max(1, es)) + '%';
    var clock = $('#objSub');
    if (clock && !eng.deploy) {
      var left = Math.max(0, eng.timeLimit - eng.t);
      var fld = App.battleInfo ? App.battleInfo.field : null;
      var txt;
      if (fld && fld.objective.kind === 'hold') {
        txt = '거점 사수 ' + Math.floor(eng.holdT) + ' / ' + (fld.objective.secs || 45) + '초';
      } else {
        var label = fld ? objectiveLabel(fld) : '';
        txt = label + ' · ' + Math.floor(left / 60) + ':' + ('0' + Math.floor(left % 60)).slice(-2) + ' 남음';
      }
      if (clock.dataset.base !== txt) { clock.dataset.base = txt; clock.textContent = txt; }
    }
    var am = $('#allyMen'), em = $('#enemyMen');
    if (am.textContent !== String(a.men)) am.textContent = a.men;
    if (em.textContent !== String(e.men)) em.textContent = e.men;
    // log
    var logs = eng.comments.slice(-3);
    var el = $('#hudLog');
    var sig = logs.length + ':' + (logs.length ? logs[logs.length - 1].text : '');
    if (el.dataset.sig !== sig) {
      el.dataset.sig = sig;
      el.innerHTML = logs.map(function (c) {
        var ct = Math.max(0, c.t || 0);
        var ts = c.t > 0.5 ? Math.floor(ct / 60) + ':' + ('0' + Math.floor(ct % 60)).slice(-2) + ' ' : '';
        return '<div class="log-line ' + c.kind + '">' + ts + c.text + '</div>';
      }).join('');
    }
    updateCards();
    if (force) buildCards();
  }

  function tickHud(dt) {
    var now = performance.now();
    if (now - App.lastHud > 120) {
      App.lastHud = now;
      updateHud(false);
    }
    var eng2 = App.engine;
    if (eng2 && !eng2.deploy) {
      var hb = $('#hornCd'), fb = $('#focusCd'), bb = $('#bulwarkCd');
      if (hb) hb.style.transform = 'scaleY(' + (eng2.hornCd / eng2.hornMax) + ')';
      if (fb) fb.style.transform = 'scaleY(' + (eng2.focusCd / eng2.focusMax) + ')';
      if (bb) bb.style.transform = 'scaleY(' + (eng2.bulwarkCd / eng2.bulwarkMax) + ')';
    }
    if (App.engine && App.engine.deploy) {
      var u = App.selected;
      $('#objSub').textContent = u ? (u.name + ' · ' + u.alive + '명 배치 중') : '아군 배치 단계 · 부대를 끌어 옮기세요';
    }
  }

  /* ---------------- battle input ---------------- */
  function stagePos(ev) {
    var r = $('#cv').getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  function hitUnit(x, y) {
    var eng = App.engine;
    var best = null, bd = 1e9;
    for (var i = 0; i < eng.units.length; i++) {
      var u = eng.units[i];
      if (u.dead) continue;
      if (u.hidden && u.side === 1 && !u.hiddenSeen) continue;
      var rr = Math.max(u.radius * 1.05, 22);
      var d = Math.sqrt((x - u.x) * (x - u.x) + (y - u.y) * (y - u.y));
      if (d < rr && d < bd) { bd = d; best = u; }
    }
    return best;
  }

  function hitGate(x, y) {
    var g = App.engine && App.engine.gate;
    if (!g || g.broken) return false;
    var W = App.engine.W, H = App.engine.H;
    return x > g.x0 * W - 8 && x < g.x1 * W + 8 && y > g.y0 * H - 14 && y < g.y1 * H + 14;
  }

  function enemySheet(u) {
    var T = u.type;
    var traits = [];
    if (T.heavy) traits.push('판갑 방패벽 — 정면 방어 1.35배, 화살 피해 32% 감소');
    if (T.noRout) traits.push('사기 면역 — 패주하지 않는다. 전멸시켜야 한다');
    if (T.pierce) traits.push('방어 무시 — 상대 갑옷을 ' + Math.round(T.pierce * 100) + '% 무시');
    if (T.ranged) traits.push('사거리 ' + Math.round(u.type.ranged.range * (App.engine ? App.engine.sc : 1)) + ' · 일제 사격');
    if (T.charge) traits.push('돌격 충격 ×' + T.charge.mult + ' — 측면·후방에 치명적');
    if (T.spear) traits.push('기병 상대 2.1배');
    if (u.general) traits.push('장군 — 주변 아군 사기 +, 전사하면 전군 동요');
    var counter = T.heavy ? '측면·후방을 돌거나 창병으로 묶고, 광전사·궁수 화력으로 녹여라.'
      : T.noRout ? '패주하지 않으니 기병 돌격과 집중 사격으로 병력을 깎아라.'
      : T.key === 'arch' ? '기병으로 파고들면 순식간에 무너진다.' : T.key === 'cav' ? '창병으로 받아 넘겨라.' : '측면을 노려 사기를 끊어라.';
    openSheet('<div class="sub">적 부대 · ' + T.en + '</div>' +
      '<h2>' + u.name + '</h2>' +
      '<div class="kv"><span>병종</span><b>' + T.ko + '</b></div>' +
      '<div class="kv"><span>병력</span><b>' + u.alive + ' / ' + u.startN + '명</b></div>' +
      (T.noRout ? '<div class="kv"><span>사기</span><b>면역</b></div>' : '<div class="kv"><span>사기</span><b>' + Math.round(u.morale) + ' / ' + Math.round(u.maxMorale) + '</b></div>') +
      '<div class="kv"><span>방어</span><b>' + Math.round(T.armor * 100) + '%</b></div>' +
      '<div class="kv"><span>공격 · 이동</span><b>' + T.atk + ' · ' + Math.round(T.speed * (App.engine ? App.engine.sc : 1)) + '</b></div>' +
      '<div class="mn-brief" style="font-size:11.5px;margin:8px 0 4px">' + T.desc + '</div>' +
      traits.map(function (t) { return '<div class="en-trait">▪ ' + t + '</div>'; }).join('') +
      '<div class="mn-brief" style="margin-top:8px"><b>대응</b> · ' + counter + '</div>' +
      '<div class="sheet-btns"><button class="btn btn-ghost btn-wide" data-act="close-ov">닫기</button></div>');
  }
  App.enemySheet = enemySheet;

  function selectUnit(u) {
    App.selected = u;
    buildCards();
    buildCmds();
    syncDeployButtons();
    if (App.audio) App.audio.click();
  }

  function issueTap(x, y, target) {
    var eng = App.engine, u = App.selected;
    if (eng.deploy) {
      if (target && target.side === 0) selectUnit(target);
      else if (target && target.side === 1) enemySheet(target);
      return;
    }
    if (!u) {
      if (target && target.side === 0) selectUnit(target);
      else if (target && target.side === 1) enemySheet(target);
      return;
    }
    if (u.dead || u.routing) return;
    if (target && target.side === 1) {
      if (u.type.key === 'arch') {
        eng.order(u, 'volley', target.x, target.y, target);
        App.audio.bow();
      } else {
        if (u.type.key === 'cav' && App.audio) App.audio.charge();
        eng.order(u, 'charge', target.x, target.y, target);
      }
      selectUnit(u);
      return;
    }
    if (target && target.side === 0) { selectUnit(target); return; }
    if (hitGate(x, y)) { eng.attackGate(u); selectUnit(u); return; }
    eng.order(u, 'move', x, y, null);
    selectUnit(u);
  }

  function bindStage() {
    var cv = $('#cv');
    cv.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      if (!App.engine) return;
      App.audio.resume();
      var p = stagePos(ev);
      var target = hitUnit(p.x, p.y);
      App.dragStart = p; App.dragMoved = false;
      cv.setPointerCapture(ev.pointerId);
      if (target && target.side === 0 && !App.engine.deploy) selectUnit(target);
      if (target) App.dragUnit = target;
      if (App.engine.deploy && target && target.side === 1) App.dragUnit = null;
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!App.engine || !App.dragStart) return;
      var p = stagePos(ev);
      var dx = p.x - App.dragStart.x, dy = p.y - App.dragStart.y;
      if (!App.dragMoved && dx * dx + dy * dy > 170) App.dragMoved = true;
      if (!App.dragMoved) return;
      var eng = App.engine;
      if (eng.deploy) {
        var u = App.dragUnit;
        if (u && u.side === 0) {
          u.x = clamp(p.x, 20, eng.W - 20);
          u.y = clamp(p.y, eng.H * 0.55, eng.H - 12);
          u.order = null;
          App.selected = u;
        }
        return;
      }
      var sel = App.selected;
      if (!sel || sel.dead) return;
      var tgt = hitUnit(p.x, p.y);
      var kind = 'move';
      if (tgt && tgt.side === 1) kind = sel.type.key === 'arch' ? 'volley' : 'charge';
      App.dragArrow = { kind: kind, tx: p.x, ty: p.y, target: tgt && tgt.side === 1 ? tgt : null };
    });
    var end = function (ev) {
      if (!App.engine || !App.dragStart) return;
      var p = stagePos(ev);
      var eng = App.engine;
      if (App.dragMoved && eng.deploy) {
        App.audio.click();
      } else if (App.dragMoved && App.dragArrow) {
        var sel = App.selected;
        if (sel && !sel.dead && !sel.routing) {
          var a = App.dragArrow;
          if (a.target) {
            if (a.kind === 'volley') eng.order(sel, 'volley', a.tx, a.ty, a.target);
            else eng.order(sel, 'charge', a.tx, a.ty, a.target);
            if (a.kind === 'charge' && App.audio) App.audio.charge();
          } else if (hitGate(p.x, p.y)) eng.attackGate(sel);
          else eng.order(sel, 'move', p.x, p.y, null);
          buildCmds();
        }
      } else {
        issueTap(p.x, p.y, hitUnit(p.x, p.y));
      }
      App.dragStart = null; App.dragArrow = null; App.dragUnit = null; App.dragMoved = false;
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', function () { App.dragStart = null; App.dragArrow = null; App.dragUnit = null; App.dragMoved = false; });
  }

  /* ---------------- battle control ---------------- */
  App.startBattle = function () {
    var eng = App.engine;
    if (!eng) return;
    eng.deploy = false;
    eng.units.forEach(function (u) {
      u.state = 'idle';
      if (u.side === 0) u.order = null;
    });
    // enemies advance on distinct targets, swinging toward the flanks
    var foes = eng.units.filter(function (u) { return u.side === 0 && !u.dead && !u.routing; });
    var load = {};
    foes.forEach(function (a) { load[a.id] = 0; });
    var mine = eng.units.filter(function (u) { return u.side === 1 && !u.dead; });
    mine.sort(function (a, b) { return a.x - b.x; });
    var gateY = (eng.gate && !eng.gate.broken) ? eng.gate.y1 * eng.H : -1;
    var style = eng.field.ai || 'charge';
    mine.forEach(function (u, idx) {
      if (style === 'ambush' && u.hidden && !u.hiddenSeen) { eng.order(u, 'hold', u.x, u.y, null); return; }
      if (style === 'hold' && u.type.key !== 'arch' && u.type.key !== 'cav') { eng.order(u, 'hold', u.x, u.y, null); return; }
      if (style === 'flank' && u.type.key === 'cav' && idx % 2 === 1) {
        var side = idx % 4 === 1 ? -1 : 1;
        eng.order(u, 'charge', (0.5 + side * 0.35) * eng.W, 0.62 * eng.H, null);
        return;
      }
      if (gateY > 0 && u.y < gateY + 20) {
        // defenders behind the gate hold the wall
        if (u.type.key === 'arch') {
          var t0 = foes[0];
          if (t0) eng.order(u, 'volley', t0.x, t0.y, t0);
        } else eng.order(u, 'hold', u.x, u.y, null);
        return;
      }
      var best = null, bd = 1e9;
      foes.forEach(function (a) {
        var d = Math.sqrt(Math.pow(a.x - u.x, 2) + Math.pow(a.y - u.y, 2)) + load[a.id] * 120;
        if (d < bd) { bd = d; best = a; }
      });
      if (!best) return;
      load[best.id] = (load[best.id] || 0) + 1;
      if (u.type.key === 'arch') {
        eng.order(u, 'volley', best.x, best.y, best);
        return;
      }
      // approach with a lateral offset so the line spreads instead of stacking
      var side = idx % 2 === 0 ? 1 : -1;
      var ox = (u.radius + best.radius) * 0.75 * side * (u.type.key === 'cav' ? 1 : 0.6);
      eng.order(u, u.type.key === 'cav' ? 'charge' : 'move', best.x + ox, best.y + 26, u.type.key === 'cav' ? best : null);
    });
    $('#deployBar').classList.remove('on');
    $('#abilities').classList.add('on');
    $('#cmds').style.display = '';
    setTimeout(resize, 0);
    $('#objSub').textContent = objectiveLabel(App.battleInfo.field) + ' · ' + (App.battleInfo.field.tip || '');
    buildCmds();
    showHint('부대를 탭해 지휘 · 적 부대를 탭하면 돌격', 3200);
    App.audio.resume();
    App.audio.horn();
  };

  var hintT = 0;
  function showHint(text, ms) {
    var el = $('#stageHint');
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(hintT);
    hintT = setTimeout(function () { el.classList.remove('on'); }, ms || 2600);
  }

  function togglePause() {
    var eng = App.engine;
    if (!eng || eng.over) return;
    eng.paused = !eng.paused;
    $('#pauseBtn').textContent = eng.paused ? '▶' : '❚❚';
    if (eng.paused) showHint('일시정지 · 명령을 내릴 수 있다', 2000);
  }

  function toggleSpeed() {
    var eng = App.engine;
    if (!eng) return;
    eng.speed = eng.speed === 1 ? 2 : 1;
    $('#speedBtn').textContent = eng.speed + '×';
  }

  function openSheet(html, cls) {
    var ov = $('#overlay');
    ov.innerHTML = '<div class="sheet ' + (cls || '') + '">' + html + '</div>';
    ov.classList.add('on');
  }
  function closeSheet() { $('#overlay').classList.remove('on'); }

  /* ---------------- results ---------------- */
  function showResult() {
    var eng = App.engine, r = eng.result;
    App.resultShown = true;
    var isCampaign = !App.battleInfo.custom;
    var win = r.win;
    if (isCampaign && App.save) {
      if (win) {
        if (App.save.cleared.indexOf(App.battleInfo.field.id) < 0) {
          App.save.cleared.push(App.battleInfo.field.id);
          if (App.battleInfo.idx === App.save.progress) App.save.progress = Math.min(BS.FIELDS.length, App.save.progress + 1);
        }
        App.save.gold += r.gold;
        // casualties
        var i = 0;
        App.save.units.forEach(function (u) {
          var eu = eng.units.filter(function (x) { return x.side === 0; })[i];
          if (eu) {
            var ratio = eu.alive / Math.max(1, eu.startN);
            var before = u.n;
            var after = Math.max(1, Math.round(u.n * ratio));
            u.maxN = Math.max(u.maxN || u.n, u.n);
            // 부상병 일부 복귀 (승리 보상)
            u.n = Math.min(u.maxN, after + Math.round((before - after) * 0.25));
          }
          i++;
        });
      }
      // 통산 전과 — 승패와 무관하게 싸운 만큼 쌓인다
      if (r.units) {
        App.save.units.forEach(function (u, ui) {
          var rec = r.units[ui];
          if (!rec) return;
          u.career = u.career || { kills: 0, routed: 0, dmg: 0, battles: 0, mvp: 0 };
          u.career.kills += rec.kills;
          u.career.routed += rec.routed;
          u.career.dmg += rec.dmg;
          u.career.battles += 1;
          if (r.mvp && r.mvp.name === rec.name) u.career.mvp += 1;
        });
      }
      if (r.mvp && r.mvp.score > 0) {
        App.save.last = {
          field: App.battleInfo.field.id, name: App.battleInfo.field.name, win: win,
          mvp: r.mvp.name, ko: r.mvp.ko, kills: r.mvp.kills, routed: r.mvp.routed, dmg: r.mvp.dmg,
          t: r.time
        };
      }
      storeSave();
    }
    var allClear = win && isCampaign && App.save && App.save.cleared.length >= BS.FIELDS.length;
    var mvp = r.mvp;
    var rows = (r.units || []).slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
    var mmss = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
    var mvpHtml = '';
    if (mvp) {
      mvpHtml = '<div class="mvp">' +
        '<div class="mvp-badge">오늘의 MVP</div>' +
        '<div class="mvp-body"><div class="mvp-name">' + mvp.name + ' <span>' + mvp.ko + '</span></div>' +
        '<div class="mvp-line">격파 <b>' + mvp.kills + '</b> · 패주 기여 <b>' + mvp.routed + '</b> · 가한 피해 <b>' + fmt(mvp.dmg) + '</b></div></div>' +
        '<div class="mvp-score">' + mvp.score + '</div></div>';
    }
    if (allClear) {
      var asc = App.save.ascension || 0;
      openSheet('<div class="sub">ALL CLEAR · ' + (asc > 0 ? '승천 ' + asc : '전역') + '</div>' +
        '<h2>전역 완료</h2>' +
        '<div class="mn-brief" style="font-size:12.5px;margin:6px 0 10px">여덟 전장을 모두 돌파했다. ' +
        (asc > 0 ? '승천 ' + asc + '의 적은 더 크고 단단하다.' : '이제 더 강한 적과 다시 싸울 수 있다.') + '</div>' +
        '<div class="kv"><span>최종 전투 잔존</span><b>' + r.allyMen + ' / ' + r.allyStart + '명</b></div>' +
        '<div class="kv"><span>적 처치</span><b>' + r.killed + '명</b></div>' +
        (mvp ? '<div class="kv"><span>최종전 MVP</span><b>' + mvp.name + ' · 격파 ' + mvp.kills + '</b></div>' : '') +
        '<div class="reward">◆ ' + r.gold + ' 골드 획득</div>' +
        mvpHtml +
        '<div class="sheet-btns">' +
        '<button class="btn btn-ghost" data-act="to-map">전역 지도</button>' +
        '<button class="btn btn-seal" data-act="ascend">승천 ' + (asc + 1) + ' 시작</button>' +
        '</div>', 'win');
      App.resultShown = true;
      if (App.audio) { App.audio.win(); }
      return;
    }
    var tableHtml = '<table class="bstat"><thead><tr><th>부대</th><th>격파</th><th>패주</th><th>피해</th><th>손실</th></tr></thead><tbody>' +
      rows.map(function (x) {
        return '<tr class="' + (mvp && x.name === mvp.name ? 'mvp' : '') + (x.dead ? ' gone' : '') + '">' +
          '<td><i style="background:' + typeColor(x.key) + '"></i>' + x.name + (x.general ? '★' : '') + '</td>' +
          '<td>' + x.kills + '</td><td>' + x.routed + '</td><td>' + fmt(x.dmg) + '</td><td>' + x.lost + '</td></tr>';
      }).join('') + '</tbody></table>';
    var moments = (r.topMoments || []).slice(0, 4);
    var hlHtml = '';
    if (moments.length) {
      hlHtml = '<div class="sec-label" style="margin-top:12px">전투 하이라이트</div><ol class="hl-list">' +
        moments.map(function (m) {
          return '<li class="' + (m.kind || 'info') + '"><b>' + mmss(m.t) + '</b>' + m.text + '</li>';
        }).join('') + '</ol>';
    }
    var html = '<div class="sub">' + App.battleInfo.field.en + ' · ' + Math.floor(r.time / 60) + '분 ' + (r.time % 60) + '초</div>' +
      '<h2>' + (win ? '승리' : '패배') + '</h2>' +
      '<div class="reason">' + r.reason + '</div>' +
      '<div class="rgrid">' +
      '<div><span>아군 잔존</span><b>' + r.allyMen + ' / ' + r.allyStart + '명</b></div>' +
      '<div><span>적군 잔존</span><b>' + r.enemyMen + ' / ' + r.enemyStart + '명</b></div>' +
      '<div><span>적 처치</span><b>' + r.killed + '명</b></div>' +
      '<div><span>아군 손실</span><b>' + r.lost + '명</b></div>' +
      '<div><span>패주시킨 부대</span><b>' + r.routed + '개</b></div>' +
      '<div><span>사격 · 돌격</span><b>' + r.volleys + '회 · ' + r.charges + '회</b></div>' +
      '</div>' +
      mvpHtml +
      '<div class="sec-label" style="margin-top:12px">부대별 전과</div>' + tableHtml +
      hlHtml +
      '<div class="reward">◆ ' + r.gold + (isCampaign ? ' 골드 획득' : ' (연습 전투)') + '</div>' +
      '<div class="sheet-btns">' +
      (isCampaign ? '<button class="btn btn-ghost" data-act="to-map">전역 지도</button><button class="btn btn-seal" data-act="next">' + (win ? '다음 전장' : '다시 도전') + '</button>'
        : '<button class="btn btn-ghost" data-act="to-title">타이틀</button><button class="btn btn-seal" data-act="retry-custom">다시</button>') +
      '</div>';
    openSheet(html, win ? 'win' : 'lose');
    App.audio.init();
    if (win) App.audio.win(); else App.audio.lose();
  }

  /* ---------------- custom ---------------- */
  function renderCustom() {
    var c = App.custom;
    $('#fieldGrid').innerHTML = BS.FIELDS.map(function (f) {
      return '<button class="fcard' + (c.field === f.id ? ' sel' : '') + '" data-field="' + f.id + '"><div class="fcard-n">' + f.name + '</div><div class="fcard-e">' + f.en + '</div></button>';
    }).join('');
    $('#allyPreset').innerHTML = Object.keys(BS.PRESETS).map(function (k) {
      return '<button data-ap="' + k + '" class="' + (c.allyPreset === k ? 'sel' : '') + '">' + BS.PRESETS[k].ko + '</button>';
    }).join('');
    $('#enemyPreset').innerHTML = Object.keys(BS.PRESETS).map(function (k) {
      return '<button data-ep="' + k + '" class="' + (c.enemyPreset === k ? 'sel' : '') + '">' + BS.PRESETS[k].ko + '</button>';
    }).join('');
    $('#allySize').value = c.ally; $('#enemySize').value = c.enemy;
    $('#allySizeVal').textContent = c.ally; $('#enemySizeVal').textContent = c.enemy;
    $('#customHint').textContent = '전장 · ' + (BS.FIELD_BY_ID[c.field] || BS.FIELDS[0]).name;
  }

  function presetArmy(key, total, side) {
    var mix = BS.PRESETS[key].mix;
    var wsum = mix.reduce(function (a, m) { return a + m[1]; }, 0);
    var counts = mix.map(function (m) { return Math.max(4, Math.round(total * m[1] / wsum)); });
    var cur = counts.reduce(function (a, n) { return a + n; }, 0);
    var i = 0;
    while (cur !== total && i < 500) {
      var idx = i % counts.length;
      var step = total > cur ? 1 : -1;
      if (counts[idx] + step >= 4) { counts[idx] += step; cur += step; }
      i++;
    }
    var list = [];
    counts.forEach(function (n, idx) {
      var t = mix[idx][0];
      var units = Math.max(1, Math.round(n / 16));
      var per = Math.floor(n / units), rem = n - per * units;
      for (var j = 0; j < units; j++) {
        var nn = per + (j < rem ? 1 : 0);
        list.push({ t: t, n: nn, name: BS.TYPES[t].ko + ' ' + (list.length + 1), level: 1 });
      }
    });
    if (total >= 70) {
      list.push({ t: 'guard', n: Math.max(5, Math.round(total * 0.05)), name: '장군', general: true, level: 1 });
    }
    return list;
  }

  function startCustom() {
    var c = App.custom;
    var field = BS.FIELD_BY_ID[c.field] || BS.FIELDS[0];
    var ally = presetArmy(c.allyPreset, c.ally, 0);
    var enemy = presetArmy(c.enemyPreset, c.enemy, 1);
    App.save = App.save || loadSave() || freshSave();
    App.deployBattle(BS.FIELDS.indexOf(field), { ally: ally, enemy: enemy });
    App.battleInfo.custom = true;
  }

  /* ---------------- clicks ---------------- */
  function onAction(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t || t.disabled) return;
    var act = t.getAttribute('data-act');
    var eng = App.engine;
    App.audio && App.audio.resume();
    switch (act) {
      case 'campaign':
        App.save = freshSave(); storeSave();
        App.mapSel = 0; show('map'); App.audio.click(); break;
      case 'continue':
        App.save = loadSave(); if (!App.save) App.save = freshSave();
        App.mapSel = Math.min(App.save.progress, BS.FIELDS.length - 1);
        show('map'); break;
      case 'custom': App.save = App.save || loadSave() || freshSave(); show('custom'); break;
      case 'help': show('help'); break;
      case 'close-help': show('title'); break;
      case 'to-title': show('title'); break;
      case 'to-map': closeSheet(); if (!App.save) App.save = loadSave() || freshSave(); show('map'); break;
      case 'to-army': show('army'); break;
      case 'army': show('army'); break;
      case 'deploy':
        App.deployBattle(App.mapSel, null); break;
      case 'deploy-sel':
        closeSheet(); App.mapSel = +t.dataset.i; App.deployBattle(App.mapSel, null); break;
      case 'sound':
        App.mute = !App.mute; if (App.audio) App.audio.setMuted(App.mute);
        renderTitleBtns(); break;
      case 'pause': togglePause(); break;
      case 'speed': toggleSpeed(); break;
      case 'menu': openMenu(); break;
      case 'close-ov': closeSheet(); break;
      case 'cinema':
        App.cinema = !App.cinema;
        try { localStorage.setItem('bs.cinema', App.cinema ? '1' : '0'); } catch (e) { }
        if (!App.cinema && eng) eng.focus = null;
        openMenu();
        break;
      case 'start-battle': closeSheet(); App.startBattle(); break;
      case 'auto': autoArrange(eng.units.filter(function (u) { return u.side === 0; }), eng.W, eng.H, App.battleInfo.field); eng.syncSoldiers(); break;
      case 'face-left': setFacing(-0.7); break;
      case 'face-up': setFacing(0); break;
      case 'face-right': setFacing(0.7); break;
      case 'face-diag-left': setFacing(-Math.PI / 4); break;
      case 'face-diag-right': setFacing(Math.PI / 4); break;
      case 'form-wide': setWidth(1); break;
      case 'form-normal': setWidth(0); break;
      case 'form-deep': setWidth(2); break;
      case 'cmd-charge': cmdCharge(); break;
      case 'cmd-volley': cmdVolley(); break;
      case 'cmd-hold': cmdHold(); break;
      case 'cmd-retreat': cmdRetreat(); break;
      case 'horn':
        if (eng && eng.horn()) { App.audio.horn(); showHint('나팔! 아군 사기 회복', 1800); }
        else showHint('나팔 쿨다운 ' + Math.ceil((eng ? eng.hornCd : 0)) + '초', 1200);
        break;
      case 'bulwark':
        if (eng && eng.bulwark(App.selected)) { App.audio.horn(); showHint('철벽! 9초간 정면 방어 +45%', 1900); }
        else showHint('철벽 쿨다운 ' + Math.ceil((eng ? eng.bulwarkCd : 0)) + '초', 1200);
        break;
      case 'focus':
        if (eng && eng.focusFire(App.selected)) { App.audio.bow(); showHint('집중 사격 8초', 1600); }
        else showHint('집중 사격 쿨다운 ' + Math.ceil((eng ? eng.focusCd : 0)) + '초', 1200);
        break;
      case 'ascend':
        closeSheet();
        if (App.save) {
          App.save.ascension = (App.save.ascension || 0) + 1;
          App.save.progress = 0;
          App.save.gold += 200;
          storeSave();
          App.mapSel = 0;
          show('map');
          showHint('승천 ' + App.save.ascension + ' 시작 · 적이 12% 강해진다', 2600);
        }
        break;
      case 'next': closeSheet();
        if (eng && eng.result && eng.result.win) {
          App.mapSel = Math.min(BS.FIELDS.length - 1, App.battleInfo.idx + 1);
        }
        show('map'); break;
      case 'retry-custom': closeSheet(); startCustom(); break;
      case 'fill': fillUnit(+t.dataset.i); break;
      case 'train': trainUnit(+t.dataset.i); break;
      case 'swap': unitTypeDialog(+t.dataset.i, false); break;
      case 'recruit': unitTypeDialog(-1, true); break;
      case 'pick-type': pickType(+t.dataset.i, t.dataset.t, t.dataset.new === '1'); break;
      case 'dismiss': dismissUnit(+t.dataset.i); break;
      case 'upg': buyUpgrade(t.dataset.k); break;
      case 'restart': closeSheet(); App.deployBattle(App.battleInfo.idx, App.battleInfo.customUnits || null); break;
      case 'surrender': closeSheet(); if (eng) { eng.finish(false, '항복'); } break;
    }
  }

  function setFacing(a) {
    var eng = App.engine;
    if (!eng) return;
    var list = App.selected && App.selected.side === 0 ? [App.selected] : eng.units.filter(function (u) { return u.side === 0; });
    list.forEach(function (u) { u.facing = a; });
    eng.syncSoldiers();
    syncDeployButtons();
    App.audio.click();
  }

  function setWidth(mode) {
    var eng = App.engine;
    if (!eng) return;
    var list = App.selected && App.selected.side === 0 ? [App.selected] : eng.units.filter(function (u) { return u.side === 0; });
    list.forEach(function (u) { eng.setWidth(u, mode); });
    App.audio.click();
    buildCards();
    syncDeployButtons();
  }

  var FACE_MAP = {
    'face-diag-left': -Math.PI / 4, 'face-left': -0.7, 'face-up': 0,
    'face-right': 0.7, 'face-diag-right': Math.PI / 4
  };
  var WIDTH_MAP = { 'form-wide': 1, 'form-normal': 0, 'form-deep': 2 };
  function syncDeployButtons() {
    if (!App.engine || !App.engine.deploy) return;
    var u = App.selected && App.selected.side === 0 ? App.selected : App.engine.units.filter(function (x) { return x.side === 0 && !x.dead; })[0];
    var facing = u ? u.facing : 0;
    var width = u ? (u.widthMode || 0) : 0;
    Object.keys(FACE_MAP).forEach(function (k) {
      var el = document.querySelector('#deployBar [data-act="' + k + '"]');
      if (el) el.classList.toggle('on', Math.abs(facing - FACE_MAP[k]) < 0.08);
    });
    Object.keys(WIDTH_MAP).forEach(function (k) {
      var el = document.querySelector('#deployBar [data-act="' + k + '"]');
      if (el) el.classList.toggle('on', width === WIDTH_MAP[k]);
    });
  }

  function nearestEnemyTo(u) {
    var eng = App.engine, best = null, bd = 1e9;
    eng.units.forEach(function (o) {
      if (o.side === 1 && !o.dead && !o.routing) {
        var d = Math.sqrt((o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y));
        if (d < bd) { bd = d; best = o; }
      }
    });
    return best;
  }
  function cmdCharge() {
    var u = App.selected, eng = App.engine;
    if (!u) return;
    var t = nearestEnemyTo(u);
    if (t) { eng.order(u, 'charge', t.x, t.y, t); if (u.type.key === 'cav') App.audio.charge(); }
    selectUnit(u);
  }
  function cmdVolley() {
    var u = App.selected, eng = App.engine;
    if (!u) return;
    var t = nearestEnemyTo(u);
    if (t) { eng.order(u, 'volley', t.x, t.y, t); App.audio.bow(); }
    selectUnit(u);
  }
  function cmdHold() {
    var u = App.selected, eng = App.engine;
    if (!u) return;
    eng.order(u, 'hold', u.x, u.y, null);
    selectUnit(u);
  }
  function cmdRetreat() {
    var u = App.selected, eng = App.engine;
    if (!u) return;
    eng.order(u, 'move', u.x, eng.H * 0.97, null);
    eng.commentary(u.name + ', 후퇴.', 'ally', u);
    selectUnit(u);
  }

  function openMenu() {
    var eng = App.engine;
    var sum = '';
    if (eng) {
      var a = eng.strength(0), e = eng.strength(1);
      var ms = (eng.milestones || []).slice(-3).reverse();
      sum = '<div class="rgrid" style="margin-top:6px">' +
        '<div><span>아군 잔존</span><b>' + a.men + ' / ' + eng.startStrength(0) + '명</b></div>' +
        '<div><span>적군 잔존</span><b>' + e.men + ' / ' + eng.startStrength(1) + '명</b></div>' +
        '<div><span>적 처치</span><b>' + eng.stats.enemyLoss + '명</b></div>' +
        '<div><span>아군 손실</span><b>' + eng.stats.allyLoss + '명</b></div>' +
        '<div><span>패주한 적</span><b>' + eng.units.filter(function (u) { return u.side === 1 && (u.routing || u.dead); }).length + '개</b></div>' +
        '<div><span>전투 시간</span><b>' + Math.floor(eng.t / 60) + '분 ' + Math.floor(eng.t % 60) + '초</b></div>' +
        '</div>' +
        (ms.length ? '<div class="sec-label">최근 전황</div><ol class="hl-list">' +
          ms.map(function (m) { return '<li class="' + (m.kind || 'info') + '"><b>' + Math.floor(m.t / 60) + ':' + ('0' + Math.floor(m.t % 60)).slice(-2) + '</b>' + m.text + '</li>'; }).join('') +
          '</ol>' : '');
    }
    openSheet('<div class="sub">BATTLE</div><h2>전투 메뉴</h2>' + sum +
      '<div class="sheet-btns" style="flex-direction:column">' +
      '<button class="btn btn-ghost" data-act="close-ov">계속</button>' +
      '<button class="btn btn-ghost" data-act="cinema">하이라이트 연출 ' + (App.cinema ? '켬' : '끔') + '</button>' +
      '<button class="btn btn-ghost" data-act="restart">전투 다시 시작</button>' +
      '<button class="btn btn-seal" data-act="surrender">항복하고 나가기</button>' +
      '</div>');
  }

  /* ---------------- army ops ---------------- */
  function fillUnit(i) {
    var u = App.save.units[i]; if (!u) return;
    var miss = Math.max(0, (u.maxN || u.n) - u.n);
    var cost = Math.round(miss * BS.COST.perMan[u.t]);
    if (miss <= 0 || App.save.gold < cost) return;
    App.save.gold -= cost; u.n += miss;
    storeSave(); renderArmy(); App.audio.click();
  }
  function trainUnit(i) {
    var u = App.save.units[i]; if (!u) return;
    if (u.level >= 3) return;
    var cost = BS.COST.train[u.level + 1];
    if (App.save.gold < cost) return;
    App.save.gold -= cost; u.level++;
    storeSave(); renderArmy(); App.audio.horn();
  }
  function pickType(i, t, isNew) {
    if (isNew) {
      var cost = BS.COST.recruit[t];
      if (App.save.gold < cost) return;
      App.save.gold -= cost;
      var n = Math.max(8, Math.round(260 / (BS.COST.recruit[t] / 10)));
      App.save.units.push({ t: t, n: 12, maxN: 12, level: 0, name: (App.save.units.length + 1) + ' ' + BS.TYPES[t].ko + '대' });
    } else {
      if (App.save.gold < BS.COST.swap) return;
      App.save.gold -= BS.COST.swap;
      var u = App.save.units[i];
      u.t = t; u.level = 0;
      if (t === 'guard') u.general = true; else u.general = false;
    }
    closeSheet(); storeSave(); renderArmy(); App.audio.click();
  }
  function dismissUnit(i) {
    if (App.save.units.length <= 3) return;
    App.save.units.splice(i, 1);
    storeSave(); renderArmy();
  }
  function buyUpgrade(k) {
    var up = BS.UPGRADES.filter(function (u) { return u.key === k; })[0];
    if (!up) return;
    var lv = App.save.upgrades[k] || 0;
    if (lv >= up.max) return;
    var cost = up.cost[lv];
    if (App.save.gold < cost) return;
    App.save.gold -= cost;
    App.save.upgrades[k] = lv + 1;
    storeSave(); renderArmy(); App.audio.horn();
  }

  /* ---------------- init ---------------- */
  function resize() {
    var vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty('--vh', vh + 'px');
    if (App.screen === 'title') layoutTitle();
    if (App.screen === 'battle' && App.engine) {
      var stage = $('#stage');
      var W = stage.clientWidth, H = stage.clientHeight;
      if (W < 20 || H < 20) return;
      if (Math.abs(W - App.engine.W) > 2 || Math.abs(H - App.engine.H) > 2) {
        App.renderer.layout(W, H, App.battleInfo.field);
        App.engine.resize(W, H);
      }
    }
  }

  function loop(ts) {
    var dt = Math.min(0.05, (ts - (App.lastTs || ts)) / 1000);
    App.lastTs = ts;
    if (App.screen === 'title') drawTitle(dt);
    if (App.screen === 'battle' && App.engine) {
      App.engine.update(dt);
      App.renderer.draw(App.engine, App, dt);
      tickHud(dt);
      // audio tick
      var eng = App.engine;
      if (!eng.paused && !eng.over) {
        var men = eng.soldiers.length;
        App.audio.tick(dt, 0);
        // random clash sounds near combat
        if (Math.random() < dt * 3) App.audio.clang();
      }
      if (eng.over && !App.resultShown) {
        if (!eng._overAt) eng._overAt = performance.now();
        if (performance.now() - eng._overAt > 850) showResult();
      }
    }
    requestAnimationFrame(loop);
  }

  /* ---------------- boot ---------------- */
  function boot() {
    App.audio = new BS.Audio();
    App.mute = localStorage.getItem('bs.mute') === '1';
    App.audio.setMuted(App.mute);
    App.cinema = localStorage.getItem('bs.cinema') !== '0';
    App.save = loadSave();
    // events
    document.addEventListener('click', onAction);
    document.addEventListener('click', function (ev) {
      var node = ev.target.closest ? ev.target.closest('[data-map]') : null;
      if (node) {
        App.mapSel = +node.getAttribute('data-map');
        if (App.mapSel > (App.save ? App.save.progress : 0)) { App.audio.click(); return; }
        App.audio.click();
        openFieldSheet(App.mapSel);
        return;
      }
      var fcard = ev.target.closest ? ev.target.closest('[data-field]') : null;
      if (fcard) { App.custom.field = fcard.getAttribute('data-field'); renderCustom(); return; }
      var ap = ev.target.closest ? ev.target.closest('[data-ap]') : null;
      if (ap) { App.custom.allyPreset = ap.getAttribute('data-ap'); renderCustom(); return; }
      var ep = ev.target.closest ? ev.target.closest('[data-ep]') : null;
      if (ep) { App.custom.enemyPreset = ep.getAttribute('data-ep'); renderCustom(); return; }
      var uc = ev.target.closest ? ev.target.closest('[data-unit]') : null;
      if (uc) {
        var id = +uc.getAttribute('data-unit');
        var u = App.engine.units.filter(function (x) { return x.id === id; })[0];
        if (u) { selectUnit(u); showHint(u.name + ' · 사기 ' + Math.round(u.morale) + ' / ' + Math.round(u.maxMorale), 1800); }
        return;
      }
    });
    $('#allySize').addEventListener('input', function (e) {
      App.custom.ally = +e.target.value; $('#allySizeVal').textContent = App.custom.ally;
    });
    $('#enemySize').addEventListener('input', function (e) {
      App.custom.enemy = +e.target.value; $('#enemySizeVal').textContent = App.custom.enemy;
    });
    document.querySelectorAll('[data-act="start-custom"]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); startCustom(); });
    });
    bindStage();
    window.addEventListener('keydown', function (ev) {
      if (App.screen !== 'battle' || !App.engine) return;
      if (ev.code === 'Space') { ev.preventDefault(); togglePause(); }
      else if (ev.key === '1') { App.engine.speed = 1; $('#speedBtn').textContent = '1×'; }
      else if (ev.key === '2') { App.engine.speed = 2; $('#speedBtn').textContent = '2×'; }
      else if (ev.key === 'Escape') closeSheet();
    });
    window.addEventListener('resize', resize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    initTitle();
    show('title');
    resize();
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})(window.BS);
