/* ============================================================
   BATTLE STONES - data (types, terrain, campaign, economy)
   ============================================================ */
window.BS = window.BS || {};
(function (BS) {
  'use strict';

  /* ---------- soldier classes ---------- */
  BS.TYPES = {
    inf: {
      key: 'inf', ko: '보병', en: 'INFANTRY', icon: 'sword',
      hp: 46, atk: 7.4, rate: 1.10, speed: 56, mass: 1.0, armor: 0.16,
      morale: 72, desc: '방패와 검. 정면에서 가장 단단하다.'
    },
    spear: {
      key: 'spear', ko: '창병', en: 'SPEARS', icon: 'spear',
      hp: 48, atk: 6.4, rate: 1.20, speed: 52, mass: 1.05, armor: 0.12,
      morale: 74, spear: true, desc: '기병 돌격을 받아 넘긴다. 측면에 약하다.'
    },
    arch: {
      key: 'arch', ko: '궁수', en: 'ARCHERS', icon: 'bow',
      hp: 33, atk: 3.2, rate: 1.5, speed: 60, mass: 0.85, armor: 0.05,
      morale: 58, desc: '멀리서 사기를 깎는다. 근접전에는 약하다.',
      ranged: { range: 258, cd: 4.4, dmg: 4.8, shots: 11 }
    },
    cav: {
      key: 'cav', ko: '기병', en: 'CAVALRY', icon: 'horse',
      hp: 54, atk: 8.2, rate: 1.0, speed: 96, mass: 2.2, armor: 0.18,
      morale: 76, desc: '측면·후방 돌격으로 부대를 무너뜨린다.',
      charge: { mult: 2.75, impact: 10 }
    },
    guard: {
      key: 'guard', ko: '근위대', en: 'GUARD', icon: 'crown',
      hp: 62, atk: 8.6, rate: 1.05, speed: 58, mass: 1.2, armor: 0.26,
      morale: 88, elite: true, desc: '장군의 호위. 사기가 좀처럼 꺾이지 않는다.'
    },
    heavy: {
      key: 'heavy', ko: '중장보병', en: 'HEAVY FOOT', icon: 'shield',
      hp: 58, atk: 7.2, rate: 1.25, speed: 38, mass: 1.55, armor: 0.30,
      morale: 84, heavy: true, desc: '판갑과 큰 방패. 느리지만 정면에서 좀처럼 뚫리지 않는다.'
    },
    berserk: {
      key: 'berserk', ko: '광전사', en: 'BERSERKERS', icon: 'axe',
      hp: 48, atk: 9.2, rate: 0.94, speed: 71, mass: 1.1, armor: 0.02,
      morale: 999, noRout: true, pierce: 0.35,
      desc: '사기 면역. 맨몸으로 파고들어 강하게 베지만 방어가 없다.'
    }
  };
  BS.TYPE_ORDER = ['inf', 'spear', 'arch', 'cav', 'guard'];
  BS.ENEMY_TYPES = ['heavy', 'berserk'];

  /* global balance knobs (tuned by simulation) */
  BS.BAL = {
    dmg: 0.36,
    moraleSide: 1.15,
    moraleRear: 2.1,
    moraleSurround: 0.55,
    moraleCasualty: 0.72,
    moraleRegen: 2.4,
    moraleGeneral: 0.9,
    moraleElev: 1.1,
    moraleRoutPanic: 4.6,
    moraleRoutDrift: 0.75,
    chargeImpact: 0.75,
    volleyMorale: 0.24,
    timeLimit: 300
  };

  /* level (veterancy) modifiers */
  BS.LEVELS = [
    { ko: '신병', hp: 1.00, atk: 1.00, morale: 0 },
    { ko: '숙련', hp: 1.08, atk: 1.10, morale: 4 },
    { ko: '정예', hp: 1.16, atk: 1.22, morale: 8 },
    { ko: '노련', hp: 1.26, atk: 1.34, morale: 13 }
  ];

  /* ---------- economy ---------- */
  BS.COST = {
    recruit: { inf: 80, spear: 85, arch: 95, cav: 130, guard: 170 },
    perMan: { inf: 3, spear: 3, arch: 4, cav: 6, guard: 7 },
    train: [0, 90, 150, 230],
    swap: 55
  };

  BS.UPGRADES = [
    { key: 'ranks', ko: '편제 확장', desc: '부대 편성 슬롯 +1 (최대 4회)', max: 4, cost: [140, 200, 260, 340], icon: 'flag' },
    { key: 'banner', ko: '군기', desc: '모든 부대의 최대 사기 +5', max: 3, cost: [120, 190, 280], icon: 'banner' },
    { key: 'forge', ko: '대장간', desc: '모든 부대의 공격력 +7%', max: 3, cost: [130, 200, 290], icon: 'anvil' },
    { key: 'armor', ko: '갑옷공방', desc: '모든 부대의 체력 +8%', max: 3, cost: [130, 200, 290], icon: 'shield' },
    { key: 'drill', ko: '전술 훈련', desc: '부대 이동·회전 속도 +8%', max: 3, cost: [110, 170, 250], icon: 'drum' }
  ];

  /* ---------- terrain recipes ---------- */
  /* all coordinates are UV (0..1) of the battlefield */
  BS.FIELDS = [
    {
      id: 'dawn', name: '여명의 평원', en: 'DAWN PLAIN', ai: 'charge',
      base: '#96c464', base2: '#8bba58', patch: '#a9d178', dirt: '#c8b183',
      paths: [{ w: 0.05, color: '#cdb789', pts: [[-0.05, 0.36], [0.35, 0.30], [0.66, 0.40], [1.05, 0.31]] }],
      forests: [{ x: 0.10, y: 0.16, r: 0.075, n: 8 }, { x: 0.90, y: 0.10, r: 0.06, n: 6 }, { x: 0.92, y: 0.72, r: 0.05, n: 5 }],
      hills: [{ x: 0.20, y: 0.04, r: 0.22, h: 1 }],
      rocks: [{ x: 0.62, y: 0.66, s: 1 }, { x: 0.35, y: 0.74, s: 0.7 }],
      flowers: 60,
      objective: { kind: 'rout' },
      brief: '적 군단이 평원에 진을 쳤다. 정면을 창병으로 막고 보병으로 밀어붙여라.',
      tip: '부대를 탭해 고르고, 적 부대를 탭하면 돌격한다.',
      gold: 250,
      allies: [
        { t: 'inf', n: 12, name: '보병 1', u: 0.34, v: 0.84 },
        { t: 'inf', n: 12, name: '보병 2', u: 0.50, v: 0.86 },
        { t: 'spear', n: 12, name: '창병 1', u: 0.66, v: 0.84 },
        { t: 'arch', n: 10, name: '궁수 1', u: 0.42, v: 0.93 },
        { t: 'cav', n: 10, name: '기병 1', u: 0.80, v: 0.92 },
        { t: 'guard', n: 6, name: '장군', u: 0.50, v: 0.95, general: true }
      ],
      enemies: [
        { t: 'inf', n: 12, name: '약탈 보병', u: 0.34, v: 0.17 },
        { t: 'inf', n: 12, name: '약탈 보병', u: 0.52, v: 0.19 },
        { t: 'arch', n: 10, name: '사냥꾼', u: 0.66, v: 0.13 },
        { t: 'spear', n: 12, name: '밀지기 창병', u: 0.44, v: 0.26 },
        { t: 'cav', n: 8, name: '습격 기병', u: 0.80, v: 0.22 }
      ]
    },
    {
      id: 'bridge', name: '붉은 다리 도하', en: 'CRIMSON FORD', ai: 'hold',
      base: '#8fbe62', base2: '#84b455', patch: '#a3cc72', dirt: '#c3ab7d',
      river: { y0: 0.40, y1: 0.585, color: '#4d93b8', color2: '#77bcd6', bridges: [{ u0: 0.30, u1: 0.40 }, { u0: 0.62, u1: 0.72 }] },
      paths: [{ w: 0.035, color: '#b8a274', pts: [[0.35, 0.02], [0.35, 0.40]] }, { w: 0.035, color: '#b8a274', pts: [[0.35, 0.585], [0.37, 1.02]] },
      { w: 0.035, color: '#b8a274', pts: [[0.67, 0.02], [0.67, 0.40]] }, { w: 0.035, color: '#b8a274', pts: [[0.67, 0.585], [0.65, 1.02]] }],
      forests: [{ x: 0.10, y: 0.20, r: 0.07, n: 7 }, { x: 0.88, y: 0.24, r: 0.08, n: 8 }, { x: 0.12, y: 0.78, r: 0.06, n: 6 }],
      hills: [],
      rocks: [{ x: 0.50, y: 0.47, s: 1.1 }, { x: 0.18, y: 0.50, s: 0.8 }],
      flowers: 34,
      objective: { kind: 'rout' },
      brief: '붉은 강을 사이에 두고 두 개의 다리만 남았다. 다리를 지키는 적 궁수를 먼저 흔들어라.',
      tip: '강물은 건널 수 없다. 다리를 통해야 한다.',
      gold: 215,
      allies: [
        { t: 'inf', n: 12, name: '보병 1', u: 0.22, v: 0.82 },
        { t: 'inf', n: 12, name: '보병 2', u: 0.50, v: 0.86 },
        { t: 'spear', n: 12, name: '창병 1', u: 0.74, v: 0.82 },
        { t: 'arch', n: 10, name: '궁수 1', u: 0.35, v: 0.93 },
        { t: 'cav', n: 10, name: '기병 1', u: 0.72, v: 0.93 },
        { t: 'guard', n: 6, name: '장군', u: 0.50, v: 0.95, general: true }
      ],
      enemies: [
        { t: 'arch', n: 12, name: '강변 궁수', u: 0.33, v: 0.30 },
        { t: 'arch', n: 12, name: '강변 궁수', u: 0.68, v: 0.30 },
        { t: 'inf', n: 12, name: '다리 수비대', u: 0.35, v: 0.24 },
        { t: 'inf', n: 12, name: '다리 수비대', u: 0.67, v: 0.24 },
        { t: 'spear', n: 12, name: '강기슭 창병', u: 0.50, v: 0.18 },
        { t: 'cav', n: 8, name: '붉은 기병', u: 0.86, v: 0.14 }
      ]
    },
    {
      id: 'forest', name: '안개 숲의 매복', en: 'MISTWOOD AMBUSH', ai: 'ambush',
      base: '#7aa856', base2: '#6f9c4c', patch: '#8cb863', dirt: '#8e8a62',
      mist: 0.28, dark: 0.1,
      paths: [{ w: 0.06, color: '#a49a72', pts: [[0.30, 1.03], [0.42, 0.72], [0.38, 0.42], [0.55, 0.12], [0.60, -0.03]] }],
      forests: [{ x: 0.16, y: 0.30, r: 0.14, n: 13 }, { x: 0.72, y: 0.20, r: 0.16, n: 15 },
      { x: 0.10, y: 0.62, r: 0.12, n: 11 }, { x: 0.78, y: 0.56, r: 0.13, n: 12 },
      { x: 0.86, y: 0.82, r: 0.10, n: 9 }, { x: 0.20, y: 0.90, r: 0.09, n: 8 }],
      hills: [],
      rocks: [{ x: 0.48, y: 0.50, s: 0.9 }],
      flowers: 20,
      objective: { kind: 'rout' },
      brief: '안개가 낀 숲. 숲에 숨은 적이 가까이 와야 보인다. 척후 없이 들어가면 측면을 얻어맞는다.',
      tip: '숲 속 부대는 가까이 가야 모습이 드러난다.',
      gold: 250,
      allies: [
        { t: 'inf', n: 12, name: '보병 1', u: 0.28, v: 0.86 },
        { t: 'inf', n: 12, name: '보병 2', u: 0.44, v: 0.88 },
        { t: 'spear', n: 12, name: '창병 1', u: 0.60, v: 0.86 },
        { t: 'arch', n: 12, name: '궁수 1', u: 0.40, v: 0.94 },
        { t: 'cav', n: 10, name: '기병 1', u: 0.72, v: 0.93 },
        { t: 'guard', n: 6, name: '장군', u: 0.30, v: 0.95, general: true }
      ],
      enemies: [
        { t: 'inf', n: 12, name: '숲 매복병', u: 0.20, v: 0.52, hidden: true },
        { t: 'inf', n: 12, name: '숲 매복병', u: 0.58, v: 0.46, hidden: true },
        { t: 'arch', n: 12, name: '나무 위 궁수', u: 0.42, v: 0.34 },
        { t: 'arch', n: 12, name: '나무 위 궁수', u: 0.74, v: 0.34 },
        { t: 'inf', n: 12, name: '숲지기', u: 0.35, v: 0.22 },
        { t: 'cav', n: 10, name: '그림자 기병', u: 0.80, v: 0.24, hidden: true }
      ]
    },
    {
      id: 'gate', name: '철벽 성문 돌파', en: 'IRON GATE', ai: 'hold',
      base: '#94b96a', base2: '#88ad5e', patch: '#a6c97c', dirt: '#b9a67e',
      paths: [{ w: 0.07, color: '#b3a077', pts: [[0.5, 1.03], [0.5, 0.55], [0.5, 0.33]] }],
      walls: [{ x0: 0.02, x1: 0.40, y0: 0.255, y1: 0.305, kind: 'wall' },
      { x0: 0.60, x1: 0.98, y0: 0.255, y1: 0.305, kind: 'wall' },
      { x0: 0.40, x1: 0.60, y0: 0.255, y1: 0.305, kind: 'gate', hp: 480 }],
      towers: [{ x: 0.33, y: 0.24 }, { x: 0.67, y: 0.24 }],
      forests: [{ x: 0.08, y: 0.16, r: 0.06, n: 6 }, { x: 0.90, y: 0.66, r: 0.07, n: 7 }, { x: 0.10, y: 0.72, r: 0.06, n: 6 }],
      hills: [],
      rocks: [{ x: 0.20, y: 0.56, s: 0.9 }],
      flowers: 26,
      objective: { kind: 'breach', text: '성문을 부수고 수비대를 무너뜨려라' },
      brief: '철벽 성문이 길을 막는다. 성문을 부수지 않으면 성 안의 적을 건드릴 수 없다.',
      tip: '성문 앞에서 부대를 탭하면 성문을 공격한다.',
      gold: 290,
      allies: [
        { t: 'inf', n: 14, name: '보병 1', u: 0.30, v: 0.82 },
        { t: 'inf', n: 14, name: '보병 2', u: 0.46, v: 0.86 },
        { t: 'spear', n: 14, name: '창병 1', u: 0.62, v: 0.82 },
        { t: 'arch', n: 12, name: '궁수 1', u: 0.40, v: 0.94 },
        { t: 'cav', n: 10, name: '기병 1', u: 0.80, v: 0.90 },
        { t: 'guard', n: 8, name: '장군', u: 0.40, v: 0.97, general: true }
      ],
      enemies: [
        { t: 'arch', n: 10, name: '성벽 궁수', u: 0.30, v: 0.225 },
        { t: 'arch', n: 10, name: '성벽 궁수', u: 0.70, v: 0.225 },
        { t: 'inf', n: 12, name: '문지기', u: 0.50, v: 0.195 },
        { t: 'spear', n: 12, name: '성문 창병', u: 0.36, v: 0.175 },
        { t: 'spear', n: 12, name: '성문 창병', u: 0.64, v: 0.175 },
        { t: 'guard', n: 8, name: '성주', u: 0.50, v: 0.075, general: true }
      ]
    },
    {
      id: 'hill', name: '잿빛 고지', en: 'ASHEN HEIGHT', ai: 'hold',
      base: '#8c9a6a', base2: '#82905f', patch: '#9aa878', dirt: '#a19477',
      hills: [{ x: 0.50, y: 0.30, r: 0.20, h: 1 }, { x: 0.19, y: 0.20, r: 0.10, h: 1 }, { x: 0.82, y: 0.62, r: 0.09, h: 1 }],
      paths: [{ w: 0.05, color: '#a8997a', pts: [[0.20, 1.03], [0.44, 0.70], [0.50, 0.50], [0.52, 0.30]] }],
      forests: [{ x: 0.12, y: 0.52, r: 0.07, n: 7 }, { x: 0.90, y: 0.26, r: 0.07, n: 6 }],
      rocks: [{ x: 0.35, y: 0.42, s: 1.1 }, { x: 0.66, y: 0.36, s: 0.9 }, { x: 0.74, y: 0.78, s: 0.8 }],
      flowers: 22,
      objective: { kind: 'hold', secs: 45, x: 0.50, y: 0.30, r: 0.17, text: '고지를 45초간 사수하라' },
      brief: '잿빛 언덕을 적이 차지했다. 중장보병이 방패를 세우고 고지를 지킨다. 높은 자리의 적은 사기가 단단하고 화살이 더 멀리 날아간다.',
      tip: '고지 중앙을 45초 지켜라. 중장보병은 정면이 단단하니 측면을 노려라.',
      gold: 330,
      allies: [
        { t: 'inf', n: 14, name: '보병 1', u: 0.26, v: 0.84 },
        { t: 'inf', n: 14, name: '보병 2', u: 0.42, v: 0.88 },
        { t: 'spear', n: 14, name: '창병 1', u: 0.58, v: 0.84 },
        { t: 'spear', n: 14, name: '창병 2', u: 0.74, v: 0.88 },
        { t: 'arch', n: 12, name: '궁수 1', u: 0.36, v: 0.95 },
        { t: 'cav', n: 10, name: '기병 1', u: 0.86, v: 0.94 },
        { t: 'guard', n: 8, name: '장군', u: 0.50, v: 0.97, general: true }
      ],
      enemies: [
        { t: 'inf', n: 12, name: '언덕 수비병', u: 0.38, v: 0.34 },
        { t: 'heavy', n: 12, name: '잿빛 중장병', u: 0.58, v: 0.34 },
        { t: 'arch', n: 10, name: '고지 궁수', u: 0.48, v: 0.22 },
        { t: 'spear', n: 12, name: '잿빛 창병', u: 0.30, v: 0.24 },
        { t: 'cav', n: 12, name: '재 기병', u: 0.80, v: 0.18 },
        { t: 'cav', n: 12, name: '재 기병', u: 0.16, v: 0.44 },
        { t: 'guard', n: 8, name: '고지 장군', u: 0.50, v: 0.12, general: true }
      ]
    },
    {
      id: 'swamp', name: '수렁의 추격', en: 'MIRE CHASE',
      base: '#7e8a5c', base2: '#748051', patch: '#8b9767', dirt: '#6f6a4f',
      mud: [{ x: 0.30, y: 0.55, r: 0.16 }, { x: 0.68, y: 0.42, r: 0.14 }, { x: 0.52, y: 0.72, r: 0.12 }],
      pools: [{ x: 0.20, y: 0.34, r: 0.07 }, { x: 0.82, y: 0.66, r: 0.06 }, { x: 0.46, y: 0.24, r: 0.05 }],
      forests: [{ x: 0.10, y: 0.14, r: 0.07, n: 6 }, { x: 0.88, y: 0.16, r: 0.07, n: 6 }],
      reeds: 90,
      objective: { kind: 'rout' },
      brief: '패주하는 적을 수렁에서 끝내라. 진창은 모두를 느리게 하고 기병의 돌격을 죽인다. 사기 면역인 광전사는 도망치지 않으니 베어 넘겨야 한다.',
      tip: '수렁에서는 이동이 느려지고 기병 돌격이 약해진다. 광전사는 패주하지 않는다.',
      gold: 375,
      allies: [
        { t: 'inf', n: 16, name: '보병 1', u: 0.24, v: 0.86 },
        { t: 'inf', n: 16, name: '보병 2', u: 0.42, v: 0.90 },
        { t: 'spear', n: 16, name: '창병 1', u: 0.60, v: 0.86 },
        { t: 'arch', n: 14, name: '궁수 1', u: 0.36, v: 0.96 },
        { t: 'cav', n: 12, name: '기병 1', u: 0.80, v: 0.93 },
        { t: 'guard', n: 8, name: '장군', u: 0.50, v: 0.97, general: true }
      ],
      enemies: [
        { t: 'inf', n: 16, name: '도망병', u: 0.30, v: 0.42 },
        { t: 'inf', n: 16, name: '도망병', u: 0.56, v: 0.38 },
        { t: 'berserk', n: 10, name: '진창 광전사', u: 0.64, v: 0.32 },
        { t: 'arch', n: 12, name: '뒷걸음 궁수', u: 0.70, v: 0.24 },
        { t: 'spear', n: 14, name: '수렁 창병', u: 0.44, v: 0.24 },
        { t: 'cav', n: 12, name: '진창 기병', u: 0.18, v: 0.28 }
      ]
    },
    {
      id: 'canyon', name: '협곡의 함정', en: 'CANYON TRAP', ai: 'hold',
      base: '#b09a76', base2: '#a48e6b', patch: '#bfa982', dirt: '#9c8866',
      walls: [{ x0: 0.0, x1: 0.26, y0: 0.0, y1: 1.0, kind: 'rock' },
      { x0: 0.74, x1: 1.0, y0: 0.0, y1: 1.0, kind: 'rock' }],
      cliffs: true,
      rocks: [{ x: 0.30, y: 0.30, s: 1.2 }, { x: 0.70, y: 0.62, s: 1.1 }, { x: 0.62, y: 0.24, s: 0.8 }],
      forests: [{ x: 0.34, y: 0.12, r: 0.05, n: 5 }, { x: 0.66, y: 0.86, r: 0.05, n: 5 }],
      objective: { kind: 'rout' },
      brief: '좁은 협곡에 적이 길을 막았다. 중장보병이 앞을 버티고 광전사가 뒤에서 몰아친다. 측면으로 돌 수 없으니 정면을 뚫는 수밖에 없다.',
      tip: '협곡에서는 기병의 측면 기동이 막힌다. 철벽으로 중장보병을 묶고 광전사를 먼저 베어라.',
      gold: 580,
      allies: [
        { t: 'inf', n: 16, name: '보병 1', u: 0.40, v: 0.86 },
        { t: 'inf', n: 16, name: '보병 2', u: 0.50, v: 0.90 },
        { t: 'spear', n: 16, name: '창병 1', u: 0.60, v: 0.86 },
        { t: 'arch', n: 14, name: '궁수 1', u: 0.36, v: 0.96 },
        { t: 'cav', n: 12, name: '기병 1', u: 0.66, v: 0.95 },
        { t: 'guard', n: 10, name: '장군', u: 0.50, v: 0.97, general: true }
      ],
      enemies: [
        { t: 'heavy', n: 14, name: '철갑 협곡병', u: 0.42, v: 0.40 },
        { t: 'inf', n: 18, name: '협곡 보병', u: 0.56, v: 0.40 },
        { t: 'berserk', n: 10, name: '협곡 광전사', u: 0.62, v: 0.32 },
        { t: 'spear', n: 16, name: '절벽 창병', u: 0.50, v: 0.26 },
        { t: 'arch', n: 14, name: '절벽 궁수', u: 0.34, v: 0.20 },
        { t: 'arch', n: 14, name: '절벽 궁수', u: 0.66, v: 0.20 },
        { t: 'cav', n: 12, name: '협곡 기병', u: 0.62, v: 0.12 }
      ]
    },
    {
      id: 'final', name: '최후의 결전', en: 'LAST STAND', ai: 'flank', timeLimit: 360,
      base: '#93bd64', base2: '#88b25a', patch: '#a4cd74', dirt: '#c4ae80',
      paths: [{ w: 0.07, color: '#c6b084', pts: [[-0.05, 0.62], [0.5, 0.52], [1.05, 0.58]] }],
      hills: [{ x: 0.14, y: 0.10, r: 0.14, h: 1 }, { x: 0.88, y: 0.12, r: 0.12, h: 1 }],
      forests: [{ x: 0.08, y: 0.42, r: 0.06, n: 6 }, { x: 0.94, y: 0.44, r: 0.06, n: 6 }],
      walls: [{ x0: 0.16, x1: 0.30, y0: 0.30, y1: 0.335, kind: 'wall' }, { x0: 0.70, x1: 0.84, y0: 0.30, y1: 0.335, kind: 'wall' }],
      rocks: [{ x: 0.50, y: 0.60, s: 1.2 }, { x: 0.36, y: 0.72, s: 0.8 }, { x: 0.66, y: 0.68, s: 0.9 }],
      flowers: 40,
      objective: { kind: 'rout' },
      brief: '적의 본대가 전장에 나섰다. 흑철 중장병의 방패벽, 사기 면역 광전사, 기병까지 아홉 부대. 모두를 무너뜨리면 전쟁이 끝난다.',
      tip: '사기가 가장 약한 적 궁수부터 무너뜨려 연쇄 붕괴를 만들어라. 광전사는 패주하지 않는다.',
      gold: 580,
      allies: [
        { t: 'inf', n: 22, name: '보병 1', u: 0.28, v: 0.84 },
        { t: 'inf', n: 22, name: '보병 2', u: 0.42, v: 0.88 },
        { t: 'spear', n: 20, name: '창병 1', u: 0.56, v: 0.84 },
        { t: 'spear', n: 20, name: '창병 2', u: 0.70, v: 0.88 },
        { t: 'arch', n: 16, name: '궁수 1', u: 0.34, v: 0.95 },
        { t: 'arch', n: 16, name: '궁수 2', u: 0.58, v: 0.95 },
        { t: 'cav', n: 18, name: '기병 1', u: 0.84, v: 0.93 },
        { t: 'guard', n: 14, name: '장군', u: 0.48, v: 0.98, general: true }
      ],
      enemies: [
        { t: 'heavy', n: 16, name: '흑철 중장병', u: 0.24, v: 0.30 },
        { t: 'inf', n: 22, name: '흑철 보병', u: 0.40, v: 0.32 },
        { t: 'spear', n: 20, name: '흑철 창병', u: 0.56, v: 0.30 },
        { t: 'spear', n: 20, name: '흑철 창병', u: 0.72, v: 0.32 },
        { t: 'berserk', n: 12, name: '흑철 광전사', u: 0.30, v: 0.22 },
        { t: 'arch', n: 16, name: '흑철 궁수', u: 0.34, v: 0.20 },
        { t: 'arch', n: 16, name: '흑철 궁수', u: 0.62, v: 0.20 },
        { t: 'cav', n: 20, name: '흑철 기병', u: 0.86, v: 0.22 },
        { t: 'guard', n: 14, name: '흑철 장군', u: 0.50, v: 0.10, general: true }
      ]
    }
  ];

  BS.FIELD_BY_ID = {};
  BS.FIELDS.forEach(function (f) { BS.FIELD_BY_ID[f.id] = f; });

  /* ---------- custom battle presets ---------- */
  BS.PRESETS = {
    balanced: { ko: '균형 편성', mix: [['inf', 3], ['spear', 2], ['arch', 2], ['cav', 1]] },
    foot: { ko: '보병 중심', mix: [['inf', 4], ['spear', 3], ['arch', 2]] },
    horse: { ko: '기병 중심', mix: [['cav', 4], ['inf', 2], ['arch', 1]] },
    arrow: { ko: '궁수 중심', mix: [['arch', 4], ['spear', 2], ['inf', 2]] },
    guard: { ko: '근위 혼성', mix: [['guard', 2], ['inf', 3], ['spear', 2], ['cav', 2]] },
    wall: { ko: '중장 방패벽', mix: [['heavy', 4], ['spear', 3], ['arch', 2]] },
    frenzy: { ko: '광전사 무리', mix: [['berserk', 5], ['inf', 2], ['cav', 1]] }
  };

  /* veteran traits (level 2+) */
  BS.TRAITS = {
    inf: { ko: '철벽', desc: '방어 +0.05' },
    spear: { ko: '기병 사냥꾼', desc: '기병 상대 +25%' },
    arch: { ko: '명사수', desc: '사거리 +12% · 피해 +10%' },
    cav: { ko: '충격대장', desc: '돌격 충격 +25%' },
    guard: { ko: '불굴', desc: '사기 +8' },
    heavy: { ko: '철갑', desc: '방어 +0.06' },
    berserk: { ko: '투광', desc: '공격 +10%' }
  };

  BS.SIDE_NAMES = { ally: '청군', enemy: '적군' };

  BS.NAMES_ALLY = ['보병', '창병', '궁수', '기병', '근위'];
})(window.BS);
