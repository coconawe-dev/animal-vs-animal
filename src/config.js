// 동물 vs 동물 — ARBS 스타일 샌드박스 배틀 데이터
// (동물 · 공룡 · 괴수 로스터, 무기, 전장, 프리셋, 챌린지)
// 이 파일은 THREE/DOM 에 의존하지 않는다. tests/smoke.mjs 가 그대로 불러 검증한다.

export const TUNING = {
  ARENA_RADIUS: 198,         // 전장 반경 (기존 49.5의 4배 — 거대한 12× 전장)
  DIVIDER: 0,                // 진영 구분선 (x = 0)
  MAX_UNITS_PER_TEAM: 100,   // 한 팀 최대 배치 수 (팀당 100마리 — 블루 100 vs 레드 100 가능)
  MAX_UNITS: 200,            // 전장 전체 최대 배치 수 (두 팀 × 100)
  MAX_TIME: 240,             // 배틀 제한 시간(초) — 초과 시 HP 비율 판정
  SIM_DT: 1 / 60,            // 고정 스텝
  SEPARATION: 1.85,          // 유닛끼리 겹침 방지 거리
  KNOCK_DECAY: 7.5,          // 넉백 감쇠
  BLEED_TICK: 0.5,           // 출혈 피해 주기
  CRIT_MULT: 1.9,
  LOG_LIMIT: 40,
  CAM_FOVS: { phone: 62, tablet: 54, desktop: 46 },
};

/* ──────────────────────── 파티 멀티플레이 (최대 4인) ────────────────────────
   파티를 열면 2~4명이 함께 싸운다. 인원수에 따라 진영(팀)도 2~4개로 나뉜다.
   2명 → 블루/레드 (서/동 반원) · 3명 → 블루/레드/그린 (120° 3분할)
   4명 → 블루/레드/그린/골드 (90° 4분할)
   각자 1인당 예산 250 안에서 자기 진영에만 유닛을 놓는다.                */

export const PARTY = {
  MAX_PLAYERS: 4,
  MIN_PLAYERS: 2,
  BUDGET: 250,         // 1인당 배치 예산
  MAX_UNITS_PER_PLAYER: 40,
};

// 팀 id · 이름 · 색 (진영 틴트/링/이름표에 그대로 쓴다)
export const TEAM_ORDER = ['blue', 'red', 'green', 'gold'];

export const TEAM_DEFS = {
  blue: { id: 'blue', name: '블루', emoji: '🔵', color: 0x3f86ff, css: '#3f86ff', dark: '#1b3f8f' },
  red: { id: 'red', name: '레드', emoji: '🔴', color: 0xff5040, css: '#ff5040', dark: '#7a2018' },
  green: { id: 'green', name: '그린', emoji: '🟢', color: 0x35d47c, css: '#35d47c', dark: '#146b3d' },
  gold: { id: 'gold', name: '골드', emoji: '🟡', color: 0xffbe3f, css: '#ffbe3f', dark: '#7a5410' },
};

export function teamDef(team) {
  return TEAM_DEFS[team] || TEAM_DEFS.blue;
}

export function teamName(team) {
  return teamDef(team).name;
}

// 인원수 → 진영 목록 (2명이면 2팀, 3명이면 3팀, 4명이면 4팀)
export function partyTeams(count) {
  const n = Math.max(PARTY.MIN_PLAYERS, Math.min(PARTY.MAX_PLAYERS, Math.round(count) || PARTY.MIN_PLAYERS));
  return TEAM_ORDER.slice(0, n);
}

export function isTeamId(id) {
  return TEAM_ORDER.indexOf(id) >= 0;
}

// 진영 부채꼴 경계 (라디안). 각도 a = atan2(x, z) 기준.
// 블루는 언제나 서쪽(x<0)을 중심으로 하고, 시계/반시계 방향으로 360/n 씩 나눈다.
//   n=2 → 블루 [-180°,0°) · 레드 [0°,180°)  (기존 좌/우 반원과 동일)
//   n=3 → 블루 서쪽 · 레드 · 그린 120°씩
//   n=4 → 블루 서쪽 · 레드 앞쪽 · 그린 동쪽 · 골드 뒤쪽 90°씩
export const SECTOR_MARGIN = 0.06;   // 경계선에서 살짝 안쪽 (rad)

export function sectorBounds(teams, team) {
  const list = Array.isArray(teams) && teams.length ? teams : ['blue', 'red'];
  const n = list.length;
  const i = Math.max(0, list.indexOf(team));
  const span = (Math.PI * 2) / n;
  const center = -Math.PI / 2 + i * span;
  return { center, span, lo: center - span / 2, hi: center + span / 2, index: i, count: n };
}

export function wrapAngle(a) {
  let v = a;
  while (v > Math.PI) v -= Math.PI * 2;
  while (v <= -Math.PI) v += Math.PI * 2;
  return v;
}

// 각도가 진영 안인지 (경계 여유 포함)
export function angleInSector(teams, team, a, margin = SECTOR_MARGIN) {
  const b = sectorBounds(teams, team);
  const rel = wrapAngle(a - b.lo);          // 0 ~ 2π (lo 기준)
  const t = rel < 0 ? rel + Math.PI * 2 : rel;
  return t >= margin && t <= b.span - margin;
}

// 좌표를 자기 진영 부채꼴 안으로 밀어 넣는다 (가장 가까운 경계로)
export function clampToSector(teams, team, x, z, margin = SECTOR_MARGIN) {
  const list = Array.isArray(teams) && teams.length ? teams : ['blue', 'red'];
  const at = list.indexOf(team);
  let r = Math.hypot(x, z);
  if (at < 0) return { x, z, angle: r < 1e-6 ? 0 : Math.atan2(x, z) };
  const b = sectorBounds(list, team);
  const a = r < 1e-6 ? b.center : Math.atan2(x, z);
  let rel = wrapAngle(a - b.lo);
  let t = rel < 0 ? rel + Math.PI * 2 : rel;   // 경계 lo 기준 0..2π
  const lo = Math.min(margin, b.span / 2);
  const hi = Math.max(lo, b.span - margin);
  if (t < lo) {
    // 앞쪽 lo 로 가는 거리 vs 뒤로 돌아 hi 로 가는 거리
    t = (lo - t) <= (t + (Math.PI * 2 - hi)) ? lo : hi;
  } else if (t > hi) {
    t = (t - hi) <= ((Math.PI * 2 - t) + lo) ? hi : lo;
  }
  const angle = b.lo + t;
  if (r < 1e-6) r = 1.5;
  return { x: Math.sin(angle) * r, z: Math.cos(angle) * r, angle };
}

// 진영 중심 방향(단위 벡터) — 유닛이 바라볼 기본 방향
export function sectorCenterDir(teams, team) {
  const b = sectorBounds(teams, team);
  return { x: Math.sin(b.center), z: Math.cos(b.center) };
}

// 전장 지형(바닥·안개·장애물)을 몇 배로 늘릴지 — 아레나 반경 198 에 맞춰 12배
export const WORLD_SCALE = 12;
// 프리셋·기본 배치 좌표에 곱하는 배율 — 전장은 4배가 되었지만 유닛이 점처럼 작아지지 않게
// 배치 간격은 8배(기존의 약 2.7배)로 넓힌다. 남는 공간은 기동용으로 남긴다.
export const PLACE_SCALE = 8;
const S = (v) => v * WORLD_SCALE;
const PS = (v) => v * PLACE_SCALE;
const scaleList = (list) => list.map((p) => ({ ...p, x: PS(p.x), z: PS(p.z) }));

export const CATEGORIES = [
  { id: 'all', name: '전체', emoji: '🎯' },
  { id: 'animal', name: '동물', emoji: '🐾' },
  { id: 'dino', name: '공룡', emoji: '🦕' },
  { id: 'monster', name: '괴수', emoji: '👹' },
  { id: 'warrior', name: '전사', emoji: '⚔️' },
  { id: 'item', name: '아이템', emoji: '💣' },
];

/* ──────────────────────────── 동물 로스터 (15종) ────────────────────────────
   hp/atk/spd/range 는 sim 의 실제 값, atkInterval 은 공격 1회 간격(초).
   skill.kind 는 sim.castSkill 이 해석한다.                                   */

const ANIMAL_LIST = [
  {
    id: 'lion', name: '사자', emoji: '🦁', cat: 'animal', tier: 3, cost: 4, role: '근접 딜러',
    hp: 172, atk: 20, spd: 3.6, range: 2.7, atkInterval: 0.95,
    colors: { main: 0xd9a44e, dark: 0x8a5a22, accent: 0x5a3416, belly: 0xf0d9a8 },
    scale: 1.0, size: 1.0,
    desc: '포효 한 번으로 전장을 뒤흔드는 백수의 왕.',
    skill: { kind: 'roar', name: '포효 충격파', icon: '📣', cd: 6.6, range: 6.6, radius: 6.6, power: 1.05, stun: 0.85, knock: 6.5,
      desc: '주변 적 전원에게 피해와 기절, 강한 넉백' },
    passive: '기절에 강하다',
  },
  {
    id: 'tiger', name: '호랑이', emoji: '🐯', cat: 'animal', tier: 3, cost: 4, role: '암살자',
    hp: 132, atk: 19, spd: 4.3, range: 2.5, atkInterval: 0.95,
    colors: { main: 0xe08a2a, dark: 0x1c1410, accent: 0x8a4a12, belly: 0xf7ead2 },
    scale: 1.0, size: 1.0,
    desc: '거리를 벌렸다가 단숨에 파고드는 사냥꾼.',
    skill: { kind: 'pounce', name: '급습 도약', icon: '💨', cd: 6.5, range: 9.5, minRange: 0.8, power: 1.95, bleed: 3, bleedTime: 4,
      desc: '멀리서 도약해 2.1배 피해 + 출혈' },
    passive: '도약 직후 잠깐 회피',
  },
  {
    id: 'elephant', name: '코끼리', emoji: '🐘', cat: 'animal', tier: 4, cost: 5, role: '탱커',
    hp: 268, atk: 16, spd: 2.35, range: 3.2, atkInterval: 1.3,
    colors: { main: 0x848b95, dark: 0x5e646c, accent: 0xe8e2d4, belly: 0xa0a7af },
    scale: 1.18, size: 1.25,
    desc: '가장 단단한 몸. 돌진 한 번에 진형이 무너진다.',
    skill: { kind: 'charge', name: '돌진 밀치기', icon: '🌊', cd: 7.4, range: 10, power: 1.75, stun: 0.8, knock: 15, width: 2.6, dash: 9,
      desc: '전방으로 돌진해 밟은 적을 밀쳐내고 기절' },
    passive: '넉백 저항 80%',
    armor: 0.1, kbResist: 0.8,
  },
  {
    id: 'bear', name: '곰', emoji: '🐻', cat: 'animal', tier: 3, cost: 4, role: '브루저',
    hp: 200, atk: 18, spd: 2.8, range: 2.8, atkInterval: 1.15,
    colors: { main: 0x7a4b28, dark: 0x402612, accent: 0xd8b98a, belly: 0xa87a4e },
    scale: 1.06, size: 1.05,
    desc: '묵직한 앞발. 한 대 맞으면 발이 묶인다.',
    skill: { kind: 'slam', name: '강타', icon: '🪵', cd: 5.9, range: 3.2, radius: 4.8, power: 1.4, slow: 0.55, slowTime: 3, knock: 5,
      desc: '앞발 강타로 광역 피해 + 55% 둔화' },
    passive: '피해를 버틴다',
  },
  {
    id: 'wolf', name: '늑대', emoji: '🐺', cat: 'animal', tier: 2, cost: 3, role: '연타',
    hp: 132, atk: 14, spd: 4.6, range: 2.2, atkInterval: 0.85,
    colors: { main: 0x8a8f99, dark: 0x4a4f58, accent: 0x2b2f36, belly: 0xcfd4da },
    scale: 0.92, size: 0.95,
    desc: '물어뜯어 출혈을 쌓고 무리를 몰아붙인다.',
    skill: { kind: 'pack', name: '무리 사냥', icon: '🐾', cd: 5.5, range: 2.9, power: 1.35, bleed: 3.2, bleedTime: 3.5, haste: 0.3, hasteTime: 5,
      desc: '출혈 물기 + 아군 전체 공격속도 +30%' },
    passive: '아군이 붙으면 빨라진다',
    onHitBleed: { dps: 1.6, time: 3 },
  },
  {
    id: 'eagle', name: '독수리', emoji: '🦅', cat: 'animal', tier: 2, cost: 3, role: '원거리',
    hp: 76, atk: 16, spd: 4.6, range: 7.4, atkInterval: 1.28, ranged: true,
    colors: { main: 0x5a3a22, dark: 0x2a1a0e, accent: 0xf2f2f2, belly: 0x8a6a44 },
    scale: 0.95, size: 0.9,
    desc: '하늘에서 깃털을 꽂고, 다가오면 다시 솟아오른다.',
    skill: { kind: 'dive', name: '급강하', icon: '🪶', cd: 5.9, range: 11, power: 2.0, radius: 2.2, knock: 6,
      desc: '하늘로 솟아올라 대상에게 급강하 (2배 피해)' },
    passive: '거리를 유지한다',
  },
  {
    id: 'crocodile', name: '악어', emoji: '🐊', cat: 'animal', tier: 3, cost: 4, role: '방어형',
    hp: 168, atk: 16.5, spd: 2.4, range: 2.7, atkInterval: 1.15,
    colors: { main: 0x4a6b3a, dark: 0x2a3f20, accent: 0xe8e0b0, belly: 0x9aa87a },
    scale: 1.0, size: 1.0,
    desc: '단단한 비늘. 턱에 걸리면 방어구가 무의미하다.',
    skill: { kind: 'chomp', name: '죽음의 악어턱', icon: '🦷', cd: 6.2, range: 3.0, power: 1.85, pierce: true, armorUp: 0.25, armorTime: 4, bleed: 3,
      desc: '방어 무시 2배 피해 + 비늘 방어 강화' },
    passive: '방어력 10%',
    armor: 0.1, kbResist: 0.4,
  },
  {
    id: 'rhino', name: '코뿔소', emoji: '🦏', cat: 'animal', tier: 3, cost: 4, role: '돌격',
    hp: 236, atk: 18.5, spd: 3.1, range: 2.7, atkInterval: 1.15,
    colors: { main: 0x8d939c, dark: 0x5c626b, accent: 0xe6dcc8, belly: 0xa8aeb6 },
    scale: 1.1, size: 1.15,
    desc: '멈출 수 없는 돌파. 기절도 둔화도 통하지 않는다.',
    skill: { kind: 'gore', name: '돌파', icon: '⚡', cd: 7.0, range: 10, power: 2.15, stun: 1.2, knock: 13, dash: 10, width: 2.4,
      desc: '돌진 중 무적의 돌파 — 닿은 적 기절' },
    passive: '돌진 중 상태이상 무시',
    armor: 0.1, kbResist: 0.7,
  },
  {
    id: 'fox', name: '여우', emoji: '🦊', cat: 'animal', tier: 1, cost: 2, role: '회피',
    hp: 94, atk: 14, spd: 5.0, range: 2.0, atkInterval: 0.72,
    colors: { main: 0xd96a28, dark: 0x7a3210, accent: 0xfdf3e4, belly: 0xfdf3e4 },
    scale: 0.9, size: 0.85,
    desc: '작지만 잡히지 않는다. 결정타는 크게.',
    skill: { kind: 'evade', name: '교묘한 회피', icon: '🌀', cd: 6.2, range: 3.4, dodge: 0.6, dodgeTime: 2.6, haste: 0.45, hasteTime: 2.6,
      desc: '2.6초 회피 70% + 공격속도 폭증' },
    passive: '기본 회피 14%',
    evasion: 0.14,
  },
  {
    id: 'gorilla', name: '고릴라', emoji: '🦍', cat: 'animal', tier: 3, cost: 4, role: '광역',
    hp: 188, atk: 20, spd: 2.9, range: 2.8, atkInterval: 1.25,
    colors: { main: 0x2e2a2b, dark: 0x141112, accent: 0x9aa0a6, belly: 0x453f40 },
    scale: 1.06, size: 1.1,
    desc: '지면을 내리쳐 상대 진영을 띄워 버린다.',
    skill: { kind: 'smash', name: '지면 강타', icon: '💥', cd: 7.0, range: 3.4, radius: 5.6, power: 1.8, stun: 1.35, knock: 7,
      desc: '땅을 내리쳐 광역 피해 + 1.35초 기절' },
    passive: '높은 공격력',
  },
  {
    id: 'cheetah', name: '치타', emoji: '🐆', cat: 'animal', tier: 1, cost: 2, role: '속도',
    hp: 96, atk: 15, spd: 5.8, range: 2.1, atkInterval: 0.55, evasion: 0.16,
    colors: { main: 0xe0b25a, dark: 0x2a2018, accent: 0x1a1410, belly: 0xf7ecd2 },
    scale: 0.92, size: 0.9,
    desc: '전장에서 가장 빠른 발. 순간 폭발력이 강하다.',
    skill: { kind: 'sprint', name: '질주', icon: '💫', cd: 4.3, range: 30, speed: 1.85, speedTime: 3.2, haste: 0.55, hasteTime: 4,
      desc: '3.2초 이동속도 1.85배 + 공격속도 +50%' },
    passive: '최고 이동속도',
  },
  {
    id: 'boar', name: '멧돼지', emoji: '🐗', cat: 'animal', tier: 2, cost: 3, role: '근접',
    hp: 150, atk: 16, spd: 3.7, range: 2.3, atkInterval: 1.0,
    colors: { main: 0x554438, dark: 0x2a2018, accent: 0xe9e0cc, belly: 0x6e5a48 },
    scale: 0.96, size: 1.0,
    desc: '엄니로 파고들어 출혈을 남긴다.',
    skill: { kind: 'gore2', name: '엄니 돌진', icon: '🦴', cd: 7.4, range: 7.5, minRange: 1.2, power: 1.15, bleed: 3, bleedTime: 3.5, knock: 7, dash: 6,
      desc: '짧게 돌진해 출혈을 남긴다' },
    passive: '단단한 체력',
    kbResist: 0.3,
    onHitBleed: { dps: 2, time: 3 },
  },
  {
    id: 'hyena', name: '하이에나', emoji: '🐕', cat: 'animal', tier: 2, cost: 3, role: '무리 사냥꾼',
    hp: 140, atk: 16, spd: 4.8, range: 2.2, atkInterval: 0.8,
    colors: { main: 0xb8a878, dark: 0x4a3a24, accent: 0x2a2018, belly: 0xe0d4b0 },
    scale: 0.95, size: 0.95,
    desc: '등이 기울어진 하이에나. 무리로 몰려 물어뜯는다.',
    skill: { kind: 'frenzy', name: '광란의 물기', icon: '🩸', cd: 5.0, range: 2.9, power: 1.25, bleed: 3.2, bleedTime: 3.5, haste: 0.35, hasteTime: 4,
      desc: '출혈 물기 + 무리 전체 공격속도 +35%' },
    passive: '무리와 함께면 빨라진다',
    evasion: 0.06,
  },
  {
    id: 'snake', name: '거대 뱀', emoji: '🐍', cat: 'animal', tier: 3, cost: 5, role: '독사',
    hp: 210, atk: 18, spd: 4.0, range: 3.2, atkInterval: 0.95,
    colors: { main: 0x5a7a3a, dark: 0x2a3a18, accent: 0xe8d86a, belly: 0xa8b87a },
    scale: 1.1, size: 1.05,
    desc: '길게 몸을 늘어뜨리고 독니와 조이기로 옥죈다.',
    skill: { kind: 'coil', name: '독니 조이기', icon: '🌀', cd: 6.2, range: 3.6, power: 1.15, bleed: 3.5, bleedTime: 4, stun: 1.2,
      desc: '독니로 물고 몸을 조여 기절·중독시킨다' },
    passive: '기본 회피 8%',
    evasion: 0.08,
  },
  {
    id: 'mammoth', name: '매머드', emoji: '🦣', cat: 'animal', tier: 4, cost: 9, role: '돌격 탱커',
    hp: 520, atk: 36, spd: 2.7, range: 3.5, atkInterval: 1.3,
    colors: { main: 0x6b4a2f, dark: 0x3a2415, accent: 0xf2e8d4, belly: 0x8f6a44 },
    scale: 1.26, size: 1.5,
    desc: '빙하기의 거대한 털복숭이. 길게 휘어진 엄니로 상대를 들이받아 하늘로 띄운다.',
    skill: { kind: 'tuskQuake', name: '엄니 대지진', icon: '🦣', cd: 8.4, range: 10.5, radius: 4.8, power: 1.75, stun: 1.3, knock: 19, dash: 9.5, width: 2.7,
      desc: '엄니로 전방을 들이받아 띄우고, 착지 지점에 지진을 일으켜 기절시킨다' },
    passive: '넉백 저항 75% · 두꺼운 털',
    armor: 0.12, kbResist: 0.75,
  },
  {
    id: 'king_kong', name: '킹콩', emoji: '🦍', cat: 'animal', tier: 4, cost: 11, role: '거대 영장류',
    hp: 700, atk: 48, spd: 3.2, range: 3.8, atkInterval: 1.3,
    colors: { main: 0x3a2a24, dark: 0x1a1210, accent: 0xc8b8a0, belly: 0x5d4536 },
    scale: 1.4, size: 1.7,
    desc: '고릴라를 아득히 넘어선 거대 영장류. 가슴을 두드려 포효한 뒤 양 주먹으로 땅을 내리찍는다.',
    skill: { kind: 'kongQuake', name: '가슴 두드리기 대지 강타', icon: '🦍', cd: 9.0, range: 5.2, radius: 8.2, power: 2.15, stun: 1.6, knock: 21,
      desc: '가슴을 두드려 포효한 뒤 양 주먹으로 땅을 찍어 광역 넉백·기절' },
    passive: '거대 체력 · 넉백 저항 85%',
    armor: 0.14, kbResist: 0.85,
  },
  {
    id: 'shark', name: '상어', emoji: '🦈', cat: 'animal', tier: 2, cost: 4, role: '출혈 추격자',
    hp: 156, atk: 18, spd: 4.5, range: 2.7, atkInterval: 0.85, evasion: 0.06,
    colors: { main: 0x6f8ea8, dark: 0x2f4356, accent: 0xe8f2f8, belly: 0xcfdde6 },
    scale: 1.02, size: 1.05,
    desc: '등지느러미를 세우고 냄새를 따라 끝까지 물고 늘어진다.',
    skill: { kind: 'bloodFrenzy', name: '혈액 광란', icon: '🩸', cd: 6.4, range: 9, minRange: 0.8, power: 1.55, bleed: 3.6, bleedTime: 4, dash: 7.5, haste: 0.3, hasteTime: 4,
      desc: '피 냄새를 쫓아 돌진해 출혈을 남기고 흥분해 빨라진다' },
    passive: '물린 적을 계속 출혈시킨다',
    onHitBleed: { dps: 1.8, time: 3 },
  },
  /* ── 👑 킹돼지 — 코스트 20 돼지 군주 (묵직한 탱커 보스) ──
     대왕 배치기 · 왕실 돌진 · 왕관의 위엄을 쿨타임마다 번갈아 쓴다. */
  {
    id: 'king_pig', name: '킹돼지', short: '킹돼지', emoji: '🐷', cat: 'animal', tier: 4, cost: 20, role: '돼지 군주',
    hp: 2380, atk: 78, spd: 3.0, range: 4.0, atkInterval: 1.4,
    colors: { main: 0xe98aa8, dark: 0x8a4458, accent: 0xffd76a, belly: 0xf9cdd9 },
    scale: 1.66, size: 1.9,
    desc: '돼지들의 왕. 황금 왕관과 보랏빛 왕실 망토를 두르고, 거대한 엄니와 몸통으로 전장을 짓밟는다.',
    skill: {
      kind: 'kingPig', name: '대왕 배치기', icon: '🐷', cd: 5.8, range: 15, radius: 7.6, power: 1.0,
      desc: '대왕 배치기 · 왕실 돌진 · 왕관의 위엄을 번갈아 퍼붓는다',
      kit: [
        { id: 'pigQuake', name: '대왕 배치기', icon: '💥', radius: 7.6, range: 6.2, power: 0.73, stun: 1.1, knock: 24, pierce: true },
        { id: 'royalCharge', name: '왕실 돌진', icon: '🐗', range: 11, dash: 9, width: 3.0, power: 1.13, stun: 0.9, knock: 22 },
        { id: 'kingRoar', name: '왕관의 위엄', icon: '👑', radius: 8.2, range: 8.2, power: 0.45, slow: 0.45, slowTime: 3, knock: 8, armorUp: 0.13, armorTime: 5 },
      ],
    },
    passive: '방어력 26% · 넉백 저항 88% · 왕관의 위엄',
    armor: 0.26, kbResist: 0.88,
  },
];

/* ──────────────────────────── 공룡 · 괴수 · 해양 (9종) ──────────────────────────── */

const DINO_LIST = [
  {
    id: 'trex', name: '티라노사우루스', short: '티라노', emoji: '🦖', cat: 'dino', tier: 4, cost: 8, role: '포식자',
    hp: 430, atk: 36, spd: 3.3, range: 3.4, atkInterval: 1.25,
    colors: { main: 0x6d7d45, dark: 0x33401f, accent: 0xe4d7a8, belly: 0xa8b06a },
    scale: 1.3, size: 1.5,
    desc: '거대한 턱과 꼬리 한 방. 무리도 한 번에 쓸어버린다.',
    skill: { kind: 'crunch', name: '죽음의 턱', icon: '🦷', cd: 7.4, range: 5.0, radius: 4.2, power: 1.95, stun: 0.9, knock: 12,
      desc: '앞쪽 적을 물어뜯고 꼬리로 후려쳐 밀어낸다' },
    passive: '거대 체력 · 넉백 저항',
    armor: 0.08, kbResist: 0.5,
  },
  {
    id: 'spino', name: '스피노사우루스', short: '스피노', emoji: '🦕', cat: 'dino', tier: 4, cost: 7, role: '학살자',
    hp: 380, atk: 31, spd: 3.5, range: 3.2, atkInterval: 1.1,
    colors: { main: 0x4a6f8a, dark: 0x22384a, accent: 0xe86a3a, belly: 0xb9cfd8 },
    scale: 1.34, size: 1.4,
    desc: '등의 돛을 세우고 거대한 발톱으로 갈아버린다.',
    skill: { kind: 'sailSlash', name: '돛 베기', icon: '🌊', cd: 6.8, range: 7.2, minRange: 1.0, power: 2.05, bleed: 4.5, bleedTime: 4.5, armorUp: 0.18, armorTime: 5,
      desc: '전방을 갈라 출혈을 남기고 비늘을 세운다' },
    passive: '등돛 방어',
    armor: 0.06, kbResist: 0.45,
  },
  {
    id: 'triceratops', name: '트리케라톱스', short: '트리케', emoji: '🦖', cat: 'dino', tier: 3, cost: 6, role: '돌격 탱커',
    hp: 400, atk: 26, spd: 2.9, range: 3.0, atkInterval: 1.3,
    colors: { main: 0x8a7a4a, dark: 0x4a3f1e, accent: 0xe8dcc0, belly: 0xb8a878 },
    scale: 1.26, size: 1.3,
    desc: '세 개의 뿔과 정면의 골판. 정면에서는 뚫리지 않는다.',
    skill: { kind: 'hornCharge', name: '삼중 뿔 돌격', icon: '🔺', cd: 7.2, range: 9, power: 2.2, stun: 1.1, knock: 16, dash: 10, width: 2.7, armorUp: 0.2, armorTime: 4,
      desc: '뿔로 정면 돌격 — 닿은 적 기절·강한 넉백' },
    passive: '정면 방어 20%',
    armor: 0.2, kbResist: 0.7,
  },
  {
    id: 'raptor', name: '벨로시랩터', short: '랩터', emoji: '🦎', cat: 'dino', tier: 1, cost: 2, role: '무리 사냥',
    hp: 92, atk: 14, spd: 6.2, range: 2.1, atkInterval: 0.55, evasion: 0.1,
    colors: { main: 0x9a7a3a, dark: 0x3a2a14, accent: 0xe8d8a0, belly: 0xd0bc82 },
    scale: 0.96, size: 0.95,
    desc: '혼자서는 약하지만, 열두 마리가 모이면 티라노도 쓰러진다.',
    skill: { kind: 'packPounce', name: '무리 도약', icon: '🐾', cd: 4.6, range: 8, minRange: 1.0, power: 1.5, bleed: 3, bleedTime: 3, haste: 0.25, hasteTime: 3.2,
      desc: '도약해 출혈을 남기고 무리 전체가 빨라진다' },
    passive: '무리와 함께면 더 빠르다',
    evasion: 0.1,
  },
  {
    id: 'wyvern', name: '와이번', short: '와이번', emoji: '🐉', cat: 'dino', tier: 3, cost: 6, role: '비행',
    hp: 210, atk: 24, spd: 4.4, range: 4.2, atkInterval: 1.2, airborne: true,
    colors: { main: 0x7a3a6a, dark: 0x3a1530, accent: 0xff8a4a, belly: 0xc08aa8 },
    scale: 1.28, size: 1.35,
    desc: '낮게 떠서 화염을 뿜고 다시 솟아오른다.',
    skill: { kind: 'flame', name: '화염 브레스', icon: '🔥', cd: 6.0, range: 8.5, radius: 3.2, power: 1.8, burn: 3.2, burnTime: 4, knock: 4,
      desc: '전방에 화염을 뿜어 불태운다' },
    passive: '낮게 난다 · 넉백 저항',
    kbResist: 0.35,
  },
  {
    id: 'titan', name: '거대 타이탄', short: '타이탄', emoji: '🦍', cat: 'monster', tier: 4, cost: 9, role: '보스',
    hp: 600, atk: 40, spd: 2.5, range: 3.6, atkInterval: 1.35,
    colors: { main: 0x4a5a3a, dark: 0x1c2416, accent: 0xc8ff6a, belly: 0x7a8a5a },
    scale: 1.62, size: 1.7,
    desc: '돌연변이로 거대해진 유인원. 지면 강타 한 번에 전장이 뒤집힌다.',
    skill: { kind: 'titanSlam', name: '대지 붕괴', icon: '💥', cd: 9.0, range: 4.6, radius: 7.2, power: 2.1, stun: 1.6, knock: 16,
      desc: '지면을 내리쳐 광역 피해 + 1.6초 기절 + 강한 넉백' },
    passive: '거대 체력 · 최강의 힘',
    armor: 0.16, kbResist: 0.85,
  },
  {
    id: 'drex', name: '디-렉스', short: '디-렉스', emoji: '🦖', cat: 'dino', tier: 4, cost: 10, role: '보스',
    hp: 700, atk: 46, spd: 2.9, range: 3.8, atkInterval: 1.3,
    colors: { main: 0x7a3a3a, dark: 0x2a1414, accent: 0xe8d8b0, belly: 0xb08a6a },
    scale: 1.5, size: 1.65,
    desc: '거대한 머리와 근육질 팔을 가진 돌연변이 렉스. 물어뜯고, 주먹으로 내리친다.',
    skill: { kind: 'drexCombo', name: '포식 콤보', icon: '💥', cd: 8.0, range: 4.6, radius: 5.6, power: 1.7, power2: 1.35, stun: 1.1, knock: 15,
      desc: '거대한 턱으로 물어뜯고 이어서 주먹으로 내리치는 연계기' },
    passive: '거대 체력 · 넉백 저항',
    armor: 0.14, kbResist: 0.8,
  },
  {
    id: 'megalodon', name: '메갈로돈', short: '메갈로돈', emoji: '🦈', cat: 'dino', tier: 4, cost: 9, role: '심해 포식자',
    hp: 520, atk: 42, spd: 3.1, range: 3.6, atkInterval: 1.35,
    colors: { main: 0x4a5f74, dark: 0x1e2b38, accent: 0xf2f7fa, belly: 0x9fb2bf },
    scale: 1.22, size: 1.55,
    desc: '선사시대의 거대 상어. 한 번 물면 살점을 뜯어 삼키고 다시 달려든다.',
    skill: { kind: 'deepBite', name: '심해 포식', icon: '🦷', cd: 8.2, range: 4.4, radius: 3.6, power: 2.1, stun: 0.5, knock: 14, lifesteal: 0.3,
      desc: '거대한 턱으로 뜯어내고, 그 피로 체력을 회복한다' },
    passive: '거대 체력 · 피를 빨아 회복',
    armor: 0.1, kbResist: 0.6,
  },
  {
    id: 'mosasaurus', name: '모사사우르스', short: '모사사', emoji: '🦕', cat: 'dino', tier: 4, cost: 8, role: '해양 포식자',
    hp: 460, atk: 34, spd: 3.7, range: 3.3, atkInterval: 1.15,
    colors: { main: 0x3f7a72, dark: 0x1c3b38, accent: 0xe8d86a, belly: 0x8fc0b4 },
    scale: 1.2, size: 1.5,
    desc: '네 개의 노 젓는 지느러미와 긴 악어 턱. 물결처럼 미끄러져 덮친다.',
    skill: { kind: 'tidalJaw', name: '해일 턱', icon: '🌊', cd: 7.6, range: 9, minRange: 1.5, power: 1.9, stun: 1.2, width: 2.9, dash: 8, knock: 9,
      desc: '거대한 해일처럼 넓게 돌진해 닿은 적을 물고 기절시킨다' },
    passive: '넉백 저항',
    kbResist: 0.45,
  },
];

/* ──────────────────────────── 괴수 / 언데드 / 신화 (8종) ──────────────────────────── */

const MONSTER_LIST = [
  {
    id: 'zombie', name: '좀비', emoji: '🧟', cat: 'monster', tier: 2, cost: 3, role: '언데드',
    hp: 200, atk: 15, spd: 2.2, range: 2.4, atkInterval: 1.2,
    colors: { main: 0x6d7a4a, dark: 0x38402a, accent: 0xa8b080, belly: 0x8a9466 },
    scale: 1.0, size: 1.0,
    desc: '느리지만 끈질긴 언데드. 뻗은 두 팔로 할퀴고 감염시킨다.',
    skill: { kind: 'infect', name: '감염 물기', icon: '🦠', cd: 5.6, range: 3.0, power: 1.45, bleed: 4, bleedTime: 5, slow: 0.35, slowTime: 3, heal: 18,
      desc: '감염된 물기 — 지속 피해·둔화, 자신의 체력 회복' },
    passive: '넉백 저항',
    kbResist: 0.25,
  },
  {
    id: 'skeleton', name: '스켈레톤', emoji: '💀', cat: 'monster', tier: 2, cost: 3, role: '해골 검사',
    hp: 120, atk: 17, spd: 3.6, range: 2.5, atkInterval: 0.8,
    colors: { main: 0xe8e2d0, dark: 0x8a8474, accent: 0xb8b09a, belly: 0xf2eee0 },
    scale: 1.0, size: 1.0,
    desc: '뼈칼을 든 해골 검사. 빠르게 베고, 뼈는 잘 부러진다.',
    skill: { kind: 'boneSlash', name: '뼈칼 3연격', icon: '🗡️', cd: 4.8, range: 3.2, power: 0.75, strikes: 3, pierce: true,
      desc: '방어를 무시하는 빠른 3연격' },
    passive: '기본 회피 12%',
    evasion: 0.12,
  },
  {
    id: 'leviathan', name: '레비아탄', emoji: '🐉', cat: 'monster', tier: 4, cost: 10, role: '심연의 군주',
    hp: 660, atk: 44, spd: 2.9, range: 3.8, atkInterval: 1.4,
    colors: { main: 0x2a4a6e, dark: 0x0e1a2a, accent: 0x6fe8ff, belly: 0x4a7a9a },
    scale: 1.35, size: 1.75,
    desc: '심해에서 올라온 거대한 바다뱀. 몸부림 한 번에 전장이 휘청인다.',
    skill: { kind: 'abyssVortex', name: '심연의 소용돌이', icon: '🌊', cd: 9.0, range: 5.0, radius: 7.4, power: 1.9, knock: 13, slow: 0.45, slowTime: 3.5,
      desc: '심연의 물길을 일으켜 광역 피해 · 강한 넉백 · 둔화' },
    passive: '거대 체력 · 넉백 저항',
    armor: 0.14, kbResist: 0.8,
  },
  {
    id: 'stone_golem', name: '스톤골렘', short: '골렘', emoji: '🗿', cat: 'monster', tier: 3, cost: 7, role: '바위 수호자',
    hp: 430, atk: 29, spd: 2.1, range: 3.1, atkInterval: 1.5,
    colors: { main: 0x7a7468, dark: 0x3f3a32, accent: 0x9ef07a, belly: 0x9a9488 },
    scale: 1.25, size: 1.42,
    desc: '고대 룬이 새겨진 바위 거인. 주먹을 내리치면 땅이 갈라진다.',
    skill: { kind: 'rockCrush', name: '암석 분쇄', icon: '🪨', cd: 7.8, range: 4.2, radius: 6.4, power: 1.85, stun: 1.5, knock: 9,
      desc: '거대한 바위 주먹을 내리쳐 광역 피해 + 1.5초 기절' },
    passive: '단단한 바위 몸 · 넉백 저항',
    armor: 0.26, kbResist: 0.85,
  },
  /* ── 원소 골렘 5종 (코스트 5) ──
     카드 하나("원소 골렘")를 고르면 불·물·풀·전기·얼음 다섯 원소 버튼이 열린다.
     모두 같은 바위 몸체에 원소 코어·장식만 바뀌고, 스킬은 원소마다 다르다. */
  {
    id: 'golem_fire', name: '불 골렘', short: '불골렘', emoji: '🔥', cat: 'monster', tier: 3, cost: 5, role: '화염 수호자',
    hp: 420, atk: 34, spd: 2.1, range: 3.2, atkInterval: 1.5,
    colors: { main: 0x8a4a38, dark: 0x45221a, accent: 0xff8a3a, belly: 0xb06a4a },
    scale: 1.22, size: 1.42, variantOf: 'golem_elemental', element: 'fire',
    desc: '붉은 용암 바위로 빚은 원소 골렘. 가슴의 용암 코어가 타오르고, 어깨에서 불꽃 뿔이 솟는다.',
    skill: { kind: 'fireNova', name: '화염 폭발', icon: '🔥', cd: 7.4, range: 5.2, radius: 6.8, power: 1.85,
      burn: 4.5, burnTime: 4, knock: 11,
      desc: '주먹을 내리쳐 광역 화염 폭발 + 넉백 + 4초 지속 화상' },
    passive: '바위 몸 · 넉백 저항 75% · 화염 코어',
    armor: 0.24, kbResist: 0.75,
  },
  {
    id: 'golem_water', name: '물 골렘', short: '물골렘', emoji: '💧', cat: 'monster', tier: 3, cost: 5, role: '해일 수호자',
    hp: 420, atk: 34, spd: 2.2, range: 3.2, atkInterval: 1.5,
    colors: { main: 0x4a7aa0, dark: 0x214060, accent: 0x5fd8ff, belly: 0x6fa0bc },
    scale: 1.22, size: 1.42, variantOf: 'golem_elemental', element: 'water',
    desc: '깊은 바다빛 산호 바위로 된 원소 골렘. 맑은 물빛 코어가 출렁이고 어깨에 물결 크리스탈이 돋는다.',
    skill: { kind: 'tidalCrush', name: '해일 강타', icon: '🌊', cd: 7.8, range: 5.4, radius: 7.2, power: 1.7,
      knock: 24, slow: 0.5, slowTime: 3.6,
      desc: '거대한 물결 충격파로 광역 피해 + 강한 밀치기 + 3.6초 둔화' },
    passive: '바위 몸 · 넉백 저항 75% · 물빛 코어',
    armor: 0.22, kbResist: 0.75,
  },
  {
    id: 'golem_grass', name: '풀 골렘', short: '풀골렘', emoji: '🌿', cat: 'monster', tier: 3, cost: 5, role: '숲 수호자',
    hp: 430, atk: 32, spd: 2.0, range: 3.2, atkInterval: 1.5,
    colors: { main: 0x62845a, dark: 0x32482b, accent: 0x9dff7a, belly: 0x8aa878 },
    scale: 1.22, size: 1.42, variantOf: 'golem_elemental', element: 'grass',
    desc: '이끼와 나무뿌리가 감긴 숲 바위 골렘. 연두빛 생명의 코어가 박동하고 등에 잎이 무성하다.',
    skill: { kind: 'vineGrasp', name: '덩굴 속박', icon: '🌿', cd: 8.2, range: 5.2, radius: 6.6, power: 1.3,
      stun: 1.3, slow: 0.45, slowTime: 3, heal: 70, healRadius: 7.5,
      desc: '덩굴로 적을 속박해 광역 피해 + 기절·둔화, 자기와 주변 아군 HP 회복' },
    passive: '바위 몸 · 넉백 저항 75% · 자연 재생',
    armor: 0.26, kbResist: 0.75,
  },
  {
    id: 'golem_electric', name: '전기 골렘', short: '전기골렘', emoji: '⚡', cat: 'monster', tier: 3, cost: 5, role: '번개 수호자',
    hp: 410, atk: 36, spd: 2.2, range: 3.2, atkInterval: 1.45,
    colors: { main: 0x4f4f5e, dark: 0x26262e, accent: 0xffe85a, belly: 0x74748a },
    scale: 1.22, size: 1.42, variantOf: 'golem_elemental', element: 'electric',
    desc: '검은 현무암 몸체에 노란 전기가 지글거리는 원소 골렘. 어깨의 코일이 번쩍인다.',
    skill: { kind: 'chainStorm', name: '연쇄 감전', icon: '⚡', cd: 7.0, range: 11.5, radius: 7, power: 1.65,
      chain: 4, stun: 0.9,
      desc: '최대 4명의 적에게 연쇄 번개 피해 + 짧은 기절' },
    passive: '바위 몸 · 넉백 저항 75% · 전격 코어',
    armor: 0.2, kbResist: 0.75,
  },
  {
    id: 'golem_ice', name: '얼음 골렘', short: '얼음골렘', emoji: '❄️', cat: 'monster', tier: 3, cost: 5, role: '서리 수호자',
    hp: 440, atk: 33, spd: 1.95, range: 3.2, atkInterval: 1.55,
    colors: { main: 0x8fb4c8, dark: 0x466578, accent: 0xc4f4ff, belly: 0xb8d8e6 },
    scale: 1.22, size: 1.42, variantOf: 'golem_elemental', element: 'ice',
    desc: '서리 낀 빙하 바위로 된 원소 골렘. 머리에 얼음 결정 뿔이 자라고 하늘색 코어가 차갑게 빛난다.',
    skill: { kind: 'frostStorm', name: '서리 폭풍', icon: '❄️', cd: 8.0, range: 5.4, radius: 7.0, power: 1.5,
      stun: 1.4, slow: 0.6, slowTime: 4,
      desc: '광역 빙결 피해 + 강한 둔화 + 1.4초 빙결(기절)' },
    passive: '바위 몸 · 넉백 저항 75% · 냉기 코어',
    armor: 0.25, kbResist: 0.75,
  },
  {
    id: 'dragon', name: '드래곤', emoji: '🐲', cat: 'monster', tier: 4, cost: 10, role: '하늘의 군주',
    hp: 400, atk: 40, spd: 4.0, range: 4.6, atkInterval: 1.2, airborne: true,
    colors: { main: 0x8a2a2a, dark: 0x3a0f12, accent: 0xffb347, belly: 0xe0a060 },
    scale: 1.35, size: 1.5,
    desc: '네 발과 거대한 날개, 뾰족한 뿔과 꼬리를 가진 진짜 용. 숨결이 전장을 태운다.',
    skill: { kind: 'dragonBreath', name: '용의 브레스', icon: '🔥', cd: 7.2, range: 10, power: 1.9, burn: 3.6, burnTime: 4.5, knock: 5, spread: 0.62,
      desc: '넓은 전방에 불길을 뿜어 태우고 밀어낸다' },
    passive: '높이 난다 · 넉백 저항',
    kbResist: 0.45,
  },
  {
    id: 'hydra', name: '히드라', emoji: '🐍', cat: 'monster', tier: 4, cost: 12, role: '다두룡',
    hp: 600, atk: 40, spd: 3.0, range: 4.6, atkInterval: 1.25,
    colors: { main: 0x2f6b52, dark: 0x14322a, accent: 0x9bf06a, belly: 0x6fa87a },
    scale: 1.3, size: 1.6,
    desc: '목이 셋으로 갈라진 거대한 다두룡. 세 머리가 동시에 맹독을 뿜어 적을 녹인다.',
    skill: { kind: 'tripleVenom', name: '삼두 맹독 브레스', icon: '🐍', cd: 7.6, range: 12, radius: 3.4, spread: 0.34, power: 1.5, bleed: 5, bleedTime: 5, slow: 0.5, slowTime: 3.4,
      desc: '세 머리가 초록·보라 맹독을 뿜어 광역 지속 피해 + 강한 둔화' },
    passive: '거대 체력 · 독에 강하다',
    armor: 0.1, kbResist: 0.6,
  },
  {
    id: 'hero', name: '영웅', emoji: '🦸', cat: 'monster', tier: 4, cost: 13, role: '히어로',
    hp: 560, atk: 44, spd: 4.2, range: 3.0, atkInterval: 0.95,
    colors: { main: 0x2f57c8, dark: 0x17306e, accent: 0xffd24a, belly: 0xe8eefc },
    scale: 1.18, size: 1.12,
    desc: '망토를 휘날리며 빛나는 주먹으로 싸우는 히어로. 강력펀치·연속펀치·어퍼컷을 번갈아 날린다.',
    skill: {
      kind: 'heroPunch', name: '강력펀치', icon: '🦸', cd: 5.2, range: 8.0, radius: 4.2, power: 1.9,
      desc: '강력펀치 · 연속펀치 · 어퍼컷을 전투 중 번갈아 사용한다',
      kit: [
        { id: 'powerPunch', name: '강력펀치', icon: '👊', range: 4.4, radius: 3.4, power: 2.05, knock: 22, stun: 0.4 },
        { id: 'rapidPunch', name: '연속펀치', icon: '🥊', range: 4.0, radius: 2.8, power: 0.46, strikes: 7 },
        { id: 'uppercut', name: '어퍼컷', icon: '☝️', range: 4.0, radius: 3.0, power: 1.7, stun: 1.3, knock: 12 },
      ],
    },
    passive: '방어 12% · 넉백 저항 50%',
    armor: 0.12, kbResist: 0.5,
  },
  {
    id: 'goblin', name: '고블린', emoji: '👺', cat: 'monster', tier: 1, cost: 2, role: '비열한 습격자',
    hp: 84, atk: 13, spd: 5.6, range: 2.0, atkInterval: 0.62, evasion: 0.14, crit: 0.15,
    colors: { main: 0x6fa03a, dark: 0x2e4a18, accent: 0xc8a040, belly: 0xa8c870 },
    scale: 0.92, size: 0.9,
    desc: '작고 빠른 초록 고블린. 몽둥이를 들고 뒤에서 슬쩍 찌른다.',
    skill: { kind: 'sneakStrike', name: '비열한 급습', icon: '🗡️', cd: 4.6, range: 8, minRange: 0.7, power: 1.5, bleed: 3, bleedTime: 3, dash: 6.5, crit: true,
      desc: '달려들어 급소를 찔러 확정 치명타와 출혈을 남긴다' },
    passive: '기본 회피 14% · 치명타 15%',
    evasion: 0.14,
  },
  /* ── 우리가 만든 RPG 게임의 최종 보스 — 강하닭 ──
     깃털 폭풍 · 거대 부리 강타 · 황금 알 폭격을 쿨타임마다 번갈아 쓴다. */
  {
    id: 'strong_chicken', name: '강하닭', short: '강하닭', emoji: '🐔', cat: 'monster', tier: 4, cost: 20, role: '최종 보스',
    hp: 2100, atk: 88, spd: 2.9, range: 4.4, atkInterval: 1.35,
    colors: { main: 0xf2e4c4, dark: 0xe8a24a, accent: 0xffc23a, belly: 0xfaeecf },
    scale: 1.72, size: 1.85,
    desc: '우리가 만든 RPG 게임의 마지막 보스. 황금 왕관을 쓴 거대한 닭으로, 깃털과 부리와 황금 알로 전장을 쓸어버린다.',
    skill: {
      kind: 'featherStorm', name: '깃털 폭풍', icon: '🪶', cd: 5.2, range: 13, radius: 5.8, power: 1.0,
      desc: '깃털 폭풍 · 거대 부리 강타 · 황금 알 폭격을 번갈아 퍼붓는다',
      kit: [
        { id: 'featherStorm', name: '깃털 폭풍', icon: '🪶', radius: 5.8, range: 13, power: 0.95, slow: 0.32, slowTime: 2.6 },
        { id: 'beakSmash', name: '거대 부리 강타', icon: '💥', radius: 6.4, range: 7.6, power: 1.6, stun: 1.2, knock: 16 },
        { id: 'eggBarrage', name: '황금 알 폭격', icon: '🥚', radius: 2.5, range: 17, power: 0.72, count: 4, knock: 9 },
      ],
    },
    passive: '최종 보스의 체력 · 넉백 저항 90%',
    armor: 0.22, kbResist: 0.9,
  },
  /* ── 비둘기의 신 — 코스트 20 신성 보스 ──
     신의 날개짓 · 성스러운 깃털 폭격 · 빛의 심판을 쿨타임마다 번갈아 내린다. */
  {
    id: 'pigeon_god', name: '비둘기의 신', short: '비둘기신', emoji: '🕊️', cat: 'monster', tier: 4, cost: 20, role: '신성 보스',
    hp: 2045, atk: 86, spd: 3.0, range: 4.6, atkInterval: 1.35,
    colors: { main: 0xfbf8f0, dark: 0xd9d2e8, accent: 0xffcf4a, belly: 0xffffff },
    scale: 1.55, size: 1.72,
    desc: '하늘의 신으로 군림하는 거대한 흰 비둘기. 황금 왕관과 머리 위 후광을 두르고, 크게 펼친 날개와 성스러운 깃털로 전장을 심판한다.',
    skill: {
      kind: 'divineWing', name: '신의 날개짓', icon: '🕊️', cd: 5.2, range: 15, radius: 7.4, power: 1.5,
      desc: '신의 날개짓 · 성스러운 깃털 폭격 · 빛의 심판을 번갈아 내린다',
      kit: [
        { id: 'wingBuffet', name: '신의 날개짓', icon: '🕊️', radius: 7.4, range: 8.4, power: 1.15, stun: 0.9, knock: 24 },
        { id: 'featherBombard', name: '성스러운 깃털 폭격', icon: '🪶', radius: 2.4, range: 15, power: 0.5, count: 5, knock: 8 },
        { id: 'lightJudgment', name: '빛의 심판', icon: '✨', radius: 1.9, range: 14, power: 1.8, stun: 0.5, len: 24, pierce: false },
      ],
    },
    passive: '신성한 체력 · 넉백 저항 90% · 황금 후광',
    armor: 0.22, kbResist: 0.9,
  },
  /* ── 🦀 괴물크랩 — 거대 붉은 갑각 · 비대칭 집게발 · 눈자루 · 여덟 다리 (코스트 9 갑각 탱커) ── */
  {
    id: 'monster_crab', name: '괴물크랩', short: '괴물크랩', emoji: '🦀', cat: 'monster', tier: 4, cost: 9, role: '갑각 탱커',
    hp: 560, atk: 34, spd: 2.5, range: 3.4, atkInterval: 1.4,
    colors: { main: 0xc0392b, dark: 0x5c1a12, accent: 0xffb04a, belly: 0xe8836a },
    scale: 1.2, size: 1.5,
    desc: '거대한 붉은 갑각과 비대칭으로 발달한 집게발, 솟은 눈자루 두 개와 여덟 개의 다관절 다리를 가진 괴물 게. 집게로 전방을 내리찍어 갑옷째 부순다.',
    skill: { kind: 'crabCrush', name: '거대 집게 분쇄', icon: '🦀', cd: 7.0, range: 4.8, radius: 5.0, spread: 0.62, power: 1.8, stun: 0.8, knock: 22, armorDown: 0.2, armorDownTime: 5,
      desc: '거대 집게를 내리쳐 전방 광역 피해 + 강한 넉백 + 방어 파쇄(방어력 감소)' },
    passive: '방어력 30% · 넉백 저항 75% · 단단한 갑각',
    armor: 0.3, kbResist: 0.75,
  },
  /* ── 🦗 돌연변이 사마귀 — 형광초록+보라 외골격 · 거대 낫 앞다리 · 반투명 날개 (코스트 8) ── */
  {
    id: 'mutant_mantis', name: '돌연변이 사마귀', short: '사마귀', emoji: '🦗', cat: 'monster', tier: 3, cost: 8, role: '암살 곤충',
    hp: 330, atk: 30, spd: 5.2, range: 2.9, atkInterval: 0.66, evasion: 0.12,
    colors: { main: 0x64ff5a, dark: 0x2b1a4a, accent: 0xc06bff, belly: 0x9bffb0 },
    scale: 1.12, size: 1.15,
    desc: '형광초록 외골격에 보랏빛 무늬가 번진 돌연변이 사마귀. 거대한 낫 앞다리와 반투명 날개로 순식간에 파고들어 베어댄다.',
    skill: { kind: 'mutantFlurry', name: '돌연변이 난무', icon: '🦗', cd: 5.2, range: 9.0, minRange: 1.0, power: 1.5, strikes: 4, strikePower: 0.55, bleed: 4.0, bleedTime: 4, slow: 0.35, slowTime: 2.5, dash: 8,
      desc: '도약 돌진 뒤 연속 낫 베기 — 출혈·중독과 둔화를 남긴다' },
    passive: '빠른 공속·이속 · 회피 12%',
    evasion: 0.12,
  },
  /* ── 💻 해커 — 검은 후드 · 네온 초록 바이저 · 떠다니는 코드 큐브 (코스트 15) ── */
  {
    id: 'hacker', name: '해커', short: '해커', emoji: '💻', cat: 'monster', tier: 4, cost: 15, role: '코드 폭격수',
    hp: 470, atk: 43, spd: 4.2, range: 8.6, atkInterval: 0.82, ranged: true, evasion: 0.1,
    attackProj: { kind: 'code', speed: 46, dmgMul: 0.8, knock: 0.8, color: 0x6bff9a },
    colors: { main: 0x14161c, dark: 0x080a0e, accent: 0x4dff88, belly: 0x2a3040 },
    scale: 1.08, size: 1.05,
    desc: '검은 후드와 네온 초록 LED 바이저, 주변을 떠도는 코드 큐브를 거느린 해커. 코드탄과 디도스 폭격으로 적 시스템을 마비시킨다.',
    skill: { kind: 'systemHack', name: '시스템 해킹', icon: '💻', cd: 5.0, range: 14, radius: 5.6, power: 0.5, count: 10, spread: 0.42, slow: 0.45, slowTime: 2.8, armorDown: 0.12, armorDownTime: 3,
      desc: '다발 코드 투사체 폭격 + 감전 둔화·방어 약화(디버프)' },
    passive: '회피 8% · 코드 폭격',
    evasion: 0.08,
  },
  /* ── 👑 운영자 — 금색 왕관 · ADMIN 홀로그램 링 · 검정+금빛 코트 (코스트 15) ── */
  {
    id: 'admin', name: '운영자', short: '운영자', emoji: '👑', cat: 'monster', tier: 4, cost: 15, role: '시스템 관리자',
    hp: 470, atk: 40, spd: 3.6, range: 5.6, atkInterval: 0.95, ranged: true, evasion: 0.06,
    attackProj: { kind: 'holo', speed: 42, dmgMul: 0.95, knock: 1.4, color: 0xffd24a },
    colors: { main: 0x1a1c24, dark: 0x0a0b10, accent: 0xffc23a, belly: 0x3a3d4a },
    scale: 1.15, size: 1.2,
    desc: '금빛 왕관과 머리 위 ADMIN 홀로그램 링, 검정에 금빛을 두른 코트를 갖춘 운영자. 관리자 권한 지팡이로 서버를 직접 건드린다.',
    skill: { kind: 'adminCmd', name: '관리자 명령', icon: '👑', cd: 5.0, range: 14, radius: 6.4, power: 1.5,
      desc: '강제 제재 · 시스템 버프 · 데이터 삭제를 순서대로 내린다',
      kit: [
        { id: 'adminBan', name: '강제 제재', icon: '⚡', radius: 6.4, range: 13, power: 1.25, stun: 1.0, knock: 12 },
        { id: 'adminBuff', name: '시스템 버프', icon: '🔧', radius: 8.0, range: 13, haste: 0.35, hasteTime: 5, armorUp: 0.1, armorTime: 5, heal: 26 },
        { id: 'adminDelete', name: '데이터 삭제', icon: '🗑️', range: 15, power: 1.75, pierce: true },
      ],
    },
    passive: '시스템 명령 3종 · 방어 18%',
    armor: 0.18, kbResist: 0.5,
  },
  /* ── 언더테일의 그 샌즈 ──
     가스터 블래스터 · 뼈 발사 · 뼈 가시를 번갈아 쓰고, 근접 위협에는 잔상을 남기며 순간이동한다. */
  {
    id: 'sans', name: '샌즈', short: '샌즈', emoji: '💀', cat: 'monster', tier: 4, cost: 15, role: '원거리 스킬형',
    hp: 430, atk: 46, spd: 5.0, range: 6.4, atkInterval: 1.0, ranged: true,
    colors: { main: 0x3b6fd4, dark: 0x1b2a4a, accent: 0xffffff, belly: 0xf2f4fa },
    scale: 1.08, size: 1.0,
    desc: '파란 후드에 분홍 슬리퍼를 신은 해골. 왼쪽 눈이 하늘색으로 빛나고, 가스터 블래스터와 뼈로 상대를 몰아간다.',
    skill: {
      kind: 'gasterBlast', name: '가스터 블래스터', icon: '💀', cd: 4.4, range: 15, radius: 5.6, power: 1.55,
      desc: '가스터 블래스터 · 뼈 발사 · 뼈 가시를 번갈아 쓰고, 다가오면 순간이동한다',
      kit: [
        { id: 'gasterBlast', name: '가스터 블래스터', icon: '💀', radius: 1.5, range: 15, power: 1.55 },
        { id: 'boneBarrage', name: '뼈 발사', icon: '🦴', radius: 1.0, range: 15, power: 0.3, count: 8 },
        { id: 'boneSpikes', name: '뼈 가시', icon: '⛏️', radius: 6.4, range: 7.6, power: 1.15, stun: 0.6, slow: 0.42, slowTime: 2 },
      ],
    },
    passive: '기본 회피 24% · 순간이동',
    evasion: 0.24,
    blink: true,
    phase: 1,
  },
  /* ── 샌즈 2페이즈 · 3페이즈 (라스트 브레스) ──
     1페이즈와 같은 가스터/뼈 기술을 쓰되, 페이즈가 올라갈수록 공격력과 체력이 치솟는다.
     3페이즈는 가스터손 펀치 · 불미스러운 공격을 추가로 익힌다. */
  {
    id: 'sans_p2', name: '샌즈 2페이즈', short: '샌즈 P2', emoji: '💀', cat: 'monster', tier: 4, cost: 25, role: '라스트 브레스',
    hp: 680, atk: 82, spd: 5.2, range: 6.6, atkInterval: 0.92, ranged: true,
    colors: { main: 0x3b6fd4, dark: 0x1b2a4a, accent: 0xffffff, belly: 0xf2f4fa },
    scale: 1.1, size: 1.02,
    variantOf: 'sans', phase: 2, blink: true,
    desc: '가슴이 날카롭게 베이고 입가에 피가 번진 샌즈. 왼손에 뼈다귀를 쥐고, 1페이즈와 같은 기술을 훨씬 무겁게 내리친다.',
    skill: {
      kind: 'gasterBlast', name: '가스터 블래스터', icon: '💀', cd: 4.0, range: 15, radius: 5.8, power: 2.1,
      desc: '가스터 블래스터 · 뼈 발사 · 뼈 가시를 1페이즈와 같게 쓰되 위력이 크게 강화됐다',
      kit: [
        { id: 'gasterBlast', name: '가스터 블래스터', icon: '💀', radius: 1.8, range: 15, power: 2.1 },
        { id: 'boneBarrage', name: '뼈 발사', icon: '🦴', radius: 1.0, range: 15, power: 0.46, count: 10 },
        { id: 'boneSpikes', name: '뼈 가시', icon: '⛏️', radius: 6.8, range: 8.0, power: 1.55, stun: 0.7, slow: 0.45, slowTime: 2.2 },
      ],
    },
    passive: '기본 회피 26% · 순간이동 · 강화된 공격력',
    evasion: 0.26,
  },
  {
    id: 'sans_p3', name: '샌즈 3페이즈', short: '샌즈 P3', emoji: '💀', cat: 'monster', tier: 4, cost: 50, role: '최종 보스',
    hp: 2100, atk: 95, spd: 5.4, range: 7.0, atkInterval: 0.86, ranged: true,
    colors: { main: 0x3b6fd4, dark: 0x1b2a4a, accent: 0xffffff, belly: 0xf2f4fa },
    scale: 1.12, size: 1.04,
    variantOf: 'sans', phase: 3, blink: true,
    desc: '두개골이 깨지고 눈이 새까맣게 변 샌즈. 등 뒤로 가스터의 그림자가 드리우고, 가스터손 펀치와 불미스러운 공격까지 퍼붓는다.',
    skill: {
      kind: 'gasterBlast', name: '가스터 블래스터', icon: '💀', cd: 3.4, range: 16, radius: 6.2, power: 1.95,
      desc: '가스터 블래스터·뼈 발사·뼈 가시에 가스터손 펀치·불미스러운 공격까지 다섯 기술을 돌려 쓴다',
      kit: [
        { id: 'gasterBlast', name: '가스터 블래스터', icon: '💀', radius: 2.0, range: 16, power: 1.95 },
        { id: 'boneBarrage', name: '뼈 발사', icon: '🦴', radius: 1.0, range: 16, power: 0.42, count: 12 },
        { id: 'boneSpikes', name: '뼈 가시', icon: '⛏️', radius: 7.0, range: 8.4, power: 1.45, stun: 0.8, slow: 0.5, slowTime: 2.4 },
        { id: 'gasterHandPunch', name: '가스터손 펀치', icon: '🖐️', radius: 4.4, range: 12, power: 1.57, stun: 1.5, knock: 24 },
        { id: 'rudeAttack', name: '불미스러운 공격', icon: '🖕', radius: 3.0, range: 16, power: 0.98, count: 5, slow: 0.5, slowTime: 2.4 },
      ],
    },
    passive: '체력 2100 (강하닭과 동급) · 회피 30% · 순간이동 · 5가지 기술',
    evasion: 0.3, armor: 0.12, kbResist: 0.6,
  },
];

/* ──────────────────────── 전사 · 인간형 로스터 (8종) ────────────────────────
   기사(knight) · 마지막 전투기사(last_knight) 는 🛡️ 기사 카드 하나에서 고르는 변종이고,
   궁수 · 닌자 · 사무라이 · 카우보이 · 군인 · 총잡이는 각자 카드를 가진다.
   원거리 병사는 def.attackProj 로 기본 사격 투사체를 쏜다 (화살 · 총알).        */

const WARRIOR_LIST = [
  {
    id: 'knight', name: '기사', short: '기사', emoji: '🛡️', cat: 'warrior', tier: 3, cost: 3, role: '근접 방어형',
    hp: 180, atk: 17, spd: 3.4, range: 2.7, atkInterval: 1.0,
    colors: { main: 0xb9c4d6, dark: 0x5d6675, accent: 0xd7b25a, belly: 0xe8eef8 },
    scale: 1.0, size: 1.02, variantOf: 'knight_card',
    desc: '은빛 투구와 판금 갑옷, 장검과 방패를 갖춘 기사. 방패로 정면을 막고 어깨로 밀어붙인다.',
    skill: { kind: 'shieldCharge', name: '방패 돌격', icon: '🛡️', cd: 6.8, range: 9, power: 1.5, stun: 1.0, knock: 16, dash: 8.5, width: 2.4, armorUp: 0.2, armorTime: 4,
      desc: '방패를 세우고 전방으로 돌진 — 닿은 적을 기절시키고 강하게 밀어낸다' },
    passive: '방어력 22% · 넉백 저항',
    armor: 0.22, kbResist: 0.4,
  },
  {
    id: 'last_knight', name: '마지막 전투기사', short: '마지막 기사', emoji: '⚔️', cat: 'warrior', tier: 4, cost: 17, role: '보스 기사',
    hp: 1700, atk: 76, spd: 3.0, range: 3.6, atkInterval: 1.25,
    colors: { main: 0x33363d, dark: 0x16181c, accent: 0xffc23a, belly: 0x565b66 },
    scale: 1.55, size: 1.75, variantOf: 'knight_card',
    desc: '흑철에 황금을 두른 대갑옷, 뿔과 날개를 세운 투구, 몸집만 한 대검을 든 마지막 기사. 황금빛 망토가 발밑까지 흐른다.',
    skill: { kind: 'lastGreatsword', name: '최후의 대검', icon: '⚔️', cd: 8.6, range: 8.2, radius: 6.8, power: 2.2, stun: 0.6, knock: 26, pierce: true,
      desc: '대검을 내려쳐 광역 충격파 — 방어를 무시하고 강하게 밀어낸다' },
    passive: '방어력 34% · 넉백 저항 88% · 황금 오라',
    armor: 0.34, kbResist: 0.88,
  },
  {
    id: 'archer', name: '궁수', emoji: '🏹', cat: 'warrior', tier: 2, cost: 3, role: '원거리 사수',
    hp: 108, atk: 17, spd: 3.9, range: 8.2, atkInterval: 1.15, ranged: true,
    attackProj: { kind: 'arrow', speed: 42, dmgMul: 1.0, knock: 1.4, color: 0xd8e8a0 },
    colors: { main: 0x3f6b3a, dark: 0x1f3a1c, accent: 0x9a7a4a, belly: 0x6b9a5a },
    scale: 1.0, size: 0.98,
    desc: '초록 후드와 망토를 두르고 활을 든 사수. 등 뒤 화살통에서 화살을 뽑아 멀리서 꽂아 넣는다.',
    skill: { kind: 'arrowVolley', name: '다발 사격', icon: '🏹', cd: 5.4, range: 11, power: 0.72, count: 5, spread: 0.16,
      desc: '부채꼴로 화살 5발을 동시에 쏘아 뿌린다' },
    passive: '거리를 유지하며 쏜다',
    evasion: 0.06,
  },
  {
    id: 'ninja', name: '닌자', emoji: '🥷', cat: 'warrior', tier: 3, cost: 5, role: '암살자',
    hp: 168, atk: 24, spd: 5.6, range: 2.4, atkInterval: 0.62,
    colors: { main: 0x2a2c36, dark: 0x12131a, accent: 0xb43a3a, belly: 0x4a4d5a },
    scale: 1.0, size: 0.98,
    desc: '검은 복면과 두건으로 얼굴을 가린 닌자. 수리검과 단검을 쥐고 그림처럼 미끄러진다.',
    skill: { kind: 'shadowSlash', name: '그림자 일섬', icon: '🥷', cd: 4.8, range: 7.5, minRange: 0.7, power: 1.85, bleed: 3.6, bleedTime: 4, dash: 7, knock: 3,
      desc: '그림자처럼 파고들어 베고 — 출혈을 남기며 빠져나온다' },
    passive: '기본 회피 25%',
    evasion: 0.25,
  },
  {
    id: 'samurai', name: '사무라이', emoji: '⚔️', cat: 'warrior', tier: 3, cost: 6, role: '근접 딜러',
    hp: 250, atk: 33, spd: 3.6, range: 2.9, atkInterval: 0.95,
    colors: { main: 0x9a3a34, dark: 0x3a1512, accent: 0xe0c060, belly: 0xc9a86a },
    scale: 1.05, size: 1.05,
    desc: '뿔 장식 카부토와 붉은 갑옷, 카타나를 든 사무라이. 한 걸음에 베고 물러선다.',
    skill: { kind: 'iaiSlash', name: '발도 일섬', icon: '🗡️', cd: 6.2, range: 8, power: 2.15, bleed: 4, bleedTime: 4, knock: 9, dash: 6.4, width: 2.6, pierce: true,
      desc: '발도하듯 내달려 전방을 관통하는 검기를 남긴다' },
    passive: '방어력 10%',
    armor: 0.1, kbResist: 0.25,
  },
  {
    id: 'cowboy', name: '카우보이', emoji: '🤠', cat: 'warrior', tier: 2, cost: 4, role: '원거리 총잡이',
    hp: 150, atk: 20, spd: 3.7, range: 8.0, atkInterval: 0.85, ranged: true,
    attackProj: { kind: 'bullet', speed: 46, dmgMul: 0.95, knock: 2.0, color: 0xffd98a },
    colors: { main: 0x8a6a44, dark: 0x4a3218, accent: 0xd8c8a0, belly: 0xbfa882 },
    scale: 1.0, size: 1.0,
    desc: '챙 넓은 카우보이 모자에 조끼, 허리엔 리볼버. 툭툭 쏘고는 다시 장전한다.',
    skill: { kind: 'sixShooter', name: '6연발 속사', icon: '🔫', cd: 5.0, range: 9.5, power: 0.62, count: 6, spread: 0.06,
      desc: '리볼버 6연발을 순식간에 퍼붓는다' },
    passive: '빠른 연사',
    evasion: 0.05,
  },
  {
    id: 'soldier', name: '군인', emoji: '🪖', cat: 'warrior', tier: 3, cost: 5, role: '원거리 제압',
    hp: 220, atk: 21, spd: 3.2, range: 9.5, atkInterval: 0.7, ranged: true,
    attackProj: { kind: 'bullet', speed: 52, dmgMul: 0.85, knock: 1.2, color: 0xfff0b0 },
    colors: { main: 0x556b3a, dark: 0x2f3a20, accent: 0x7f8a5a, belly: 0x9aa878 },
    scale: 1.02, size: 1.02,
    desc: '철모를 쓰고 군복을 입은 보병. 돌격소총을 연사하고, 뭉친 적에게 수류탄을 던진다.',
    skill: { kind: 'grenadeToss', name: '수류탄 투척', icon: '💣', cd: 5.6, range: 11, power: 1.75, radius: 3.4, knock: 18, stun: 0.5,
      desc: '수류탄을 던져 착탄 지점에서 광역 폭발 — 넉백과 짧은 기절' },
    passive: '단단한 군복 · 넉백 저항',
    kbResist: 0.3,
  },
  {
    id: 'gunslinger', name: '총잡이', emoji: '🔫', cat: 'warrior', tier: 3, cost: 6, role: '쌍권총 사수',
    hp: 240, atk: 26, spd: 3.8, range: 8.5, atkInterval: 0.6, ranged: true, evasion: 0.1,
    attackProj: { kind: 'bullet', speed: 50, dmgMul: 0.8, knock: 1.0, color: 0xffe08a },
    colors: { main: 0x2a2a30, dark: 0x131318, accent: 0x8fa8b8, belly: 0x4a4a56 },
    scale: 1.02, size: 1.02,
    desc: '검은 코트를 휘날리며 고글과 모자를 쓴 총잡이. 양손의 권총을 번갈아 난사한다.',
    skill: { kind: 'dualFanFire', name: '쌍권총 난사', icon: '🔫', cd: 5.6, range: 10, power: 0.55, count: 10, spread: 0.3,
      desc: '양손 권총으로 부채꼴 다연발 사격을 퍼붓는다' },
    passive: '기본 회피 10% · 빠른 연사',
    evasion: 0.1,
  },
  /* ── 💚 힐러 — 흰 로브 · 금빛 두건 · 빛나는 치유 지팡이 (코스트 4 원거리 지원가) ──
     기본은 빛탄 사격, 스킬 「치유의 파동」은 주변 아군(자신 포함)을 회복시키고 재생·방어 버프를 준다.
     혼자 남았거나 모두 풀피라 회복할 대상이 없으면 그 빛이 적에게 터져 피해를 준다.        */
  {
    id: 'healer', name: '힐러', short: '힐러', emoji: '💚', cat: 'warrior', tier: 2, cost: 4, role: '치유 지원가',
    hp: 150, atk: 16, spd: 3.4, range: 7.6, atkInterval: 1.12, ranged: true,
    attackProj: { kind: 'light', speed: 38, dmgMul: 0.95, knock: 1.0, color: 0xfff2a8 },
    colors: { main: 0xf4f6fa, dark: 0xd8b25a, accent: 0x9bff9a, belly: 0xffffff },
    scale: 1.0, size: 1.0,
    desc: '흰 성직자 로브에 금빛 두건, 빛나는 치유 지팡이를 든 힐러. 빛탄으로 싸우고 치유의 파동으로 아군을 되살린다.',
    skill: { kind: 'healWave', name: '치유의 파동', icon: '💚', cd: 5.4, range: 8.2, radius: 6.6, heal: 78, regen: 6, regenTime: 4, armorUp: 0.12, armorTime: 4, power: 0.95,
      desc: '주변 아군(자신 포함) HP 회복 + 짧은 재생·방어 버프, 회복할 대상이 없으면 적에게 빛의 파동 피해' },
    passive: '원거리 빛탄 · 아군 치유',
    evasion: 0.04,
  },
  /* ── 🎯 스나이퍼 — 위장 망토 · 길리 후드 · 스코프 저격소총 (코스트 6 초장거리) ── */
  {
    id: 'sniper', name: '스나이퍼', short: '스나이퍼', emoji: '🎯', cat: 'warrior', tier: 3, cost: 6, role: '초장거리 저격수',
    hp: 175, atk: 36, spd: 3.4, range: 15, atkInterval: 2.0, ranged: true,
    attackProj: { kind: 'bullet', speed: 90, dmgMul: 1.1, knock: 1.2, color: 0xdfefff },
    colors: { main: 0x4a5a3a, dark: 0x22301c, accent: 0x8a9a6a, belly: 0x6b7a52 },
    scale: 1.02, size: 1.0,
    desc: '위장 망토와 길리 후드, 스코프가 달린 긴 저격소총을 든 저격수. 사거리 15에서 급소만 정확히 꿰뚫는다.',
    skill: { kind: 'precisionShot', name: '정밀 저격', icon: '🎯', cd: 6.4, range: 16, power: 2.2, crit: true, stun: 0.9, pierce: true,
      desc: '초장거리 단일 저격 — 확정 치명타에 가까운 극딜, 방어 관통과 짧은 기절' },
    passive: '사거리 15 · 긴 재장전',
    evasion: 0.05,
  },
  /* ── 🚙 전차 — 바퀴 4개 군용 전술 차량 + 지붕 기관총 포탑 (코스트 7) ── */
  {
    id: 'gun_truck', name: '전차', short: '전차', emoji: '🚙', cat: 'warrior', tier: 3, cost: 7, role: '기관총 차량',
    hp: 340, atk: 22, spd: 4.6, range: 8.4, atkInterval: 0.5, ranged: true,
    attackProj: { kind: 'bullet', speed: 54, dmgMul: 0.55, knock: 0.5, color: 0xfff0b0 },
    colors: { main: 0x5f6b3f, dark: 0x2b3320, accent: 0x9aa878, belly: 0x7a8658 },
    scale: 1.1, size: 1.25,
    desc: '바퀴 네 개 달린 군용 전술 차량. 지붕에 얹힌 기관총 포탑이 목표를 따라 돌며 탄을 뿌린다.',
    skill: { kind: 'gatlingStorm', name: '따발총 난사', icon: '🔫', cd: 5.6, range: 11, power: 0.4, count: 14, spread: 0.09,
      desc: '전방에 기관총 14발을 연달아 퍼붓는다 (총구 화염)' },
    passive: '빠른 이동 · 빠른 연사',
    evasion: 0.03,
  },
  /* ── 🛡️ 탱크 — 무한궤도 · 회전 포탑 · 긴 주포 (코스트 12 장갑 차량) ── */
  {
    id: 'tank', name: '탱크', short: '탱크', emoji: '🛡️', cat: 'warrior', tier: 4, cost: 12, role: '장갑 차량',
    hp: 660, atk: 38, spd: 2.3, range: 10.5, atkInterval: 2.0, ranged: true,
    attackProj: { kind: 'shell', speed: 26, dmgMul: 1.0, knock: 4, aoe: 2.6, stun: 0.12, color: 0xffa040 },
    colors: { main: 0x4a5340, dark: 0x22281c, accent: 0x8f9a7a, belly: 0x5f6b4f },
    scale: 1.25, size: 1.45,
    desc: '묵직한 국방색 장갑 차체에 양옆 무한궤도, 회전 포탑과 긴 주포를 갖춘 탱크. 포탄이 떨어지는 자리마다 땅이 갈라진다.',
    skill: { kind: 'armorShell', name: '철갑 고폭탄', icon: '💥', cd: 6.8, range: 15, radius: 4.4, power: 2.0, stun: 0.4, knock: 18,
      desc: '장거리 강폭발 철갑 고폭탄 — 광역 피해 · 강한 넉백, 발사할 때 포탑이 크게 반동한다' },
    passive: '방어력 35% · 넉백 저항 90% · 두꺼운 장갑',
    armor: 0.35, kbResist: 0.9,
  },
];

/* 기사 선택 (🛡️ 기사 카드 하나 → 그냥 기사 · 마지막 전투기사 버튼) */
export const KNIGHT_OPTIONS = [
  { id: 'knight', label: '기사', emoji: '🛡️', cost: 3, note: '방패 돌격', color: '#b9c4d6' },
  { id: 'last_knight', label: '마지막 전투기사', emoji: '⚔️', cost: 17, note: '최후의 대검', color: '#ffc23a' },
];
export const KNIGHT_IDS = KNIGHT_OPTIONS.map((k) => k.id);

// 🛡️ 기사 카드 (스스로는 배치되지 않고, 그냥 기사 / 마지막 전투기사 중 하나를 골라 배치한다)
export const KNIGHT_CARD = {
  id: 'knight_card', name: '기사', short: '기사', emoji: '🛡️', cat: 'warrior', tier: 3, cost: 3,
  role: '기사단', cardOnly: true, variants: KNIGHT_IDS, badge: '2종',
  hp: 180, atk: 17, spd: 3.4, range: 2.7, atkInterval: 1.0, armor: 0.22, kbResist: 0.4,
  colors: { main: 0xb9c4d6, dark: 0x5d6675, accent: 0xd7b25a, belly: 0xe8eef8 },
  scale: 1.0, size: 1.02,
  desc: '은빛 갑옷의 기사. 아래에서 그냥 기사(3) 또는 마지막 전투기사(17)를 골라 배치한다.',
  skill: { kind: 'shieldCharge', name: '기사 선택', icon: '🎨', cd: 6.8, range: 9, power: 1.5,
    desc: '기사를 고르면 그 기사로 배치됩니다' },
  passive: '방어력 22% · 넉백 저항',
};

/* 샌즈 페이즈 선택 (유닛 카드 하나 → 1·2·3페이즈 버튼) */
export const SANS_PHASES = [
  { id: 'sans', phase: 1, label: '1페이즈', cost: 15, note: '기본 샌즈' },
  { id: 'sans_p2', phase: 2, label: '2페이즈', cost: 25, note: '공격력 강화' },
  { id: 'sans_p3', phase: 3, label: '3페이즈', cost: 50, note: '체력 2100 · 5기술' },
];
export const SANS_PHASE_IDS = SANS_PHASES.map((p) => p.id);

/* ── 원소 골렘 선택 (유닛 카드 하나 → 불·물·풀·전기·얼음 버튼) ──
   카드(id: golem_elemental)는 선택용 껍데기이고, 실제 배치되는 유닛은 5원소 골렘이다. */
export const ELEMENT_GOLEMS = [
  { id: 'golem_fire', element: 'fire', label: '불', emoji: '🔥', cost: 5, note: '화염 폭발', color: '#ff7a2a' },
  { id: 'golem_water', element: 'water', label: '물', emoji: '💧', cost: 5, note: '해일 강타', color: '#4fd3ff' },
  { id: 'golem_grass', element: 'grass', label: '풀', emoji: '🌿', cost: 5, note: '덩굴 속박', color: '#8dff7a' },
  { id: 'golem_electric', element: 'electric', label: '전기', emoji: '⚡', cost: 5, note: '연쇄 감전', color: '#ffe14a' },
  { id: 'golem_ice', element: 'ice', label: '얼음', emoji: '❄️', cost: 5, note: '서리 폭풍', color: '#bdf2ff' },
];
export const ELEMENT_GOLEM_IDS = ELEMENT_GOLEMS.map((g) => g.id);

// 원소 골렘 카드 (스스로는 배치되지 않고, 5원소 중 하나를 골라 배치한다)
export const GOLEM_CARD = {
  id: 'golem_elemental', name: '원소 골렘', short: '원소골렘', emoji: '🪨', cat: 'monster', tier: 3, cost: 5,
  role: '5원소 수호자', cardOnly: true, variants: ELEMENT_GOLEM_IDS, badge: '5원소',
  hp: 420, atk: 34, spd: 2.1, range: 3.2, atkInterval: 1.5, armor: 0.24, kbResist: 0.75,
  colors: { main: 0x6f6a5e, dark: 0x33302a, accent: 0xbfe8ff, belly: 0x8d887a },
  scale: 1.22, size: 1.42,
  desc: '바위 몸에 원소 코어를 품은 골렘. 아래에서 불·물·풀·전기·얼음 중 하나를 골라 배치한다.',
  skill: { kind: 'fireNova', name: '원소 선택', icon: '🎨', cd: 7.5, range: 5.2, radius: 6.8, power: 1.7,
    desc: '원소를 고르면 그 원소의 골렘으로 배치됩니다' },
  passive: '바위 몸 · 넉백 저항 75%',
};
export const VARIANT_CARDS = [GOLEM_CARD, KNIGHT_CARD];

// 유닛 카드에 하나로 묶어 보여줄 변종 (샌즈 1·2·3페이즈 · 원소 골렘 5원소)
export function isVariant(def) {
  return !!(def && def.variantOf);
}

// 변종 카드(스스로 배치되지 않는 껍데기)
export function isVariantCard(def) {
  return !!(def && def.cardOnly);
}

// 카드 → 선택 가능한 변종 목록
export function variantOptionsOf(def) {
  if (!def) return null;
  const root = def.variantOf || def.id;
  if (root === 'sans') return SANS_PHASES;
  if (root === 'golem_elemental') return ELEMENT_GOLEMS;
  if (root === 'knight_card') return KNIGHT_OPTIONS;
  return null;
}

export function variantIdsOf(def) {
  const opts = variantOptionsOf(def);
  return opts ? opts.map((o) => o.id) : null;
}

export function phaseIdsOf(def) {
  return variantIdsOf(def);
}

/* ──────────────────────── 전장 아이템 · 장치 (5종) ────────────────────────
   걸어 다니지 않고 제자리에 고정된 구조물(isStructure). spd 0 · knockResist 1.0.
   sim.js 가 아이템별로 지뢰 기폭 · 포탑 연사/포격 · 연쇄 번개 · 치유 파동 · 가시 반격을 처리한다.
   배치·예산·파티 동기화는 기존 유닛과 똑같은 경로를 쓴다.            */

const ITEM_LIST = [
  {
    id: 'landmine', name: '지뢰', emoji: '💣', cat: 'item', tier: 1, cost: 3, role: '매설 폭탄',
    hp: 80, atk: 34, spd: 0, range: 4.8, atkInterval: 1.0,
    isStructure: true, knockResist: 1.0, armor: 0.05,
    colors: { main: 0x4a5636, dark: 0x242b1a, accent: 0xff4a3a, belly: 0x6b7a4c },
    scale: 1.0, size: 0.85,
    desc: '바닥에 매설된 압력 지뢰. 빨간 점멸등이 깜박이고, 적이 반경 안을 밟으면 크게 폭발한다.',
    skill: {
      kind: 'mine', name: '압력 기폭', icon: '💥', cd: 1, range: 4.8, radius: 5.2,
      power: 2.0, stun: 1.25, knock: 20,
      desc: '적이 밟는 순간 광역 폭발 + 강한 넉백 + 기절 (1회용)',
    },
    passive: '1회용 · 적이 밟아야 터진다',
  },
  {
    id: 'turret', name: '자동 포탑', emoji: '🗼', cat: 'item', tier: 3, cost: 6, role: '고정 화력',
    hp: 270, atk: 10, spd: 0, range: 15, atkInterval: 0.22,
    isStructure: true, knockResist: 1.0,
    colors: { main: 0x6b7280, dark: 0x363c46, accent: 0xffc247, belly: 0x9aa2ad },
    scale: 1.0, size: 1.05,
    desc: '360도 회전하는 포신이 사거리 안의 적을 자동으로 조준해 기관총을 연사하고, 주기적으로 폭발 포격을 퍼붓는다.',
    skill: {
      kind: 'turret', name: '폭발 포격', icon: '💣', cd: 4.2, range: 17, radius: 3.0,
      power: 1.9, stun: 0.35, knock: 11,
      desc: '기관총 연사 + 4초마다 폭발 포탄을 발사',
    },
    passive: '고정 · 포신 360° 회전',
  },
  {
    id: 'tesla_coil', name: '테슬라 코일', emoji: '⚡', cat: 'item', tier: 3, cost: 7, role: '광역 마법',
    hp: 240, atk: 24, spd: 0, range: 9.5, atkInterval: 2.6,
    isStructure: true, knockResist: 1.0,
    colors: { main: 0x4a5f8a, dark: 0x1e2a44, accent: 0x6fe8ff, belly: 0x8fb0d8 },
    scale: 0.82, size: 1.0,
    desc: '전기를 띠고 지글거리는 코일 타워. 주변의 여러 적에게 연쇄 번개를 뿌려 둔화시킨다.',
    skill: {
      kind: 'tesla', name: '연쇄 번개', icon: '⚡', cd: 2.6, range: 9.5, radius: 9.5,
      power: 1.0, chain: 4, slow: 0.45, slowTime: 2.2,
      desc: '최대 4명의 적에게 연쇄 번개 피해 + 둔화',
    },
    passive: '고정 · 연쇄 번개',
  },
  {
    id: 'healing_totem', name: '치유 토템', emoji: '💚', cat: 'item', tier: 2, cost: 5, role: '아군 지원',
    hp: 210, atk: 0, spd: 0, range: 9, atkInterval: 3.0,
    isStructure: true, knockResist: 1.0,
    colors: { main: 0x3f7a4a, dark: 0x1a3a22, accent: 0x8dff9a, belly: 0x6fbf7a },
    scale: 1.0, size: 0.95,
    desc: '빛나는 녹색 크리스탈 토템. 주기적으로 치유 파동을 내보내 주변 아군 전체의 체력을 회복시킨다.',
    skill: {
      kind: 'totem', name: '치유 파동', icon: '💚', cd: 3.0, range: 9, radius: 9,
      power: 0, heal: 26,
      desc: '3초마다 반경 9 안의 아군 전체 HP 회복',
    },
    passive: '고정 · 아군 치유',
  },
  {
    id: 'spike_barricade', name: '가시 바리케이드', emoji: '🧱', cat: 'item', tier: 2, cost: 4, role: '방벽',
    hp: 640, atk: 15, spd: 0, range: 2.3, atkInterval: 0.55,
    isStructure: true, knockResist: 1.0, armor: 0.12,
    colors: { main: 0x7a5a3a, dark: 0x3a2814, accent: 0xc8b090, belly: 0x9a7a52 },
    scale: 1.0, size: 1.1,
    desc: '높은 체력으로 전선을 막는 가시 방벽. 가까이 붙은 근접 적에게 가시 피해를 입힌다.',
    skill: {
      kind: 'barricade', name: '가시 반격', icon: '🧱', cd: 0.55, range: 2.3, radius: 2.3,
      power: 1.0, knock: 3,
      desc: '붙은 근접 적에게 0.55초마다 가시 피해',
    },
    passive: '고정 · 높은 체력',
  },
];

export const ANIMALS = ANIMAL_LIST;
export const DINOS = DINO_LIST;
export const MONSTERS = MONSTER_LIST;
export const WARRIORS = WARRIOR_LIST;
export const CREATURES = [...ANIMAL_LIST, ...DINO_LIST, ...MONSTER_LIST, ...WARRIOR_LIST];
export const ITEMS = ITEM_LIST;
export const ITEM_BY_ID = Object.fromEntries(ITEM_LIST.map((a) => [a.id, a]));
export const ITEM_IDS = ITEM_LIST.map((a) => a.id);
// 배치 가능한 전체 목록 (동물·공룡·괴수 + 전장 아이템 + 변종 카드)
export const PLACEABLES = [...CREATURES, ...ITEM_LIST, ...VARIANT_CARDS];
export const CREATURE_BY_ID = Object.fromEntries(PLACEABLES.map((a) => [a.id, a]));
export const CREATURE_IDS = CREATURES.map((a) => a.id);
export const ANIMAL_BY_ID = Object.fromEntries(ANIMAL_LIST.map((a) => [a.id, a]));
export const ANIMAL_IDS = ANIMAL_LIST.map((a) => a.id);

export function creaturesOf(cat) {
  if (!cat || cat === 'all') return PLACEABLES;
  if (cat === 'item') return ITEM_LIST;
  return CREATURES.filter((a) => a.cat === cat);
}

export function isStructureId(id) {
  return !!(ITEM_BY_ID[id] && ITEM_BY_ID[id].isStructure);
}

/* ──────────────────────────────── 무기 ──────────────────────────────── */

export const WEAPONS = [
  { id: 'none', name: '맨몸', emoji: '✊', desc: '무기 없이 본연의 힘으로 싸운다', },
  { id: 'gatling', name: '개틀링건', emoji: '🔫', desc: '초당 7발 연사 · 사거리 7.6',
    range: 7.6, interval: 0.14, dmgMul: 0.2, proj: 'bullet', pspd: 36, color: 0xffe08a },
  { id: 'rocket', name: '로켓 런처', emoji: '🚀', desc: '광역 폭발 + 강한 넉백 · 사거리 11.5',
    range: 11.5, interval: 2.0, dmgMul: 1.55, proj: 'rocket', pspd: 15, aoe: 3.0, knock: 13, color: 0xff8a4a },
  { id: 'laser', name: '레이저 캐논', emoji: '⚡', desc: '관통하는 고위력 광선 · 사거리 9.6',
    range: 9.6, interval: 1.5, dmgMul: 1.1, proj: 'laser', pspd: 60, pierce: true, color: 0x6fe8ff },
  { id: 'shield', name: '스파이크 방패', emoji: '🛡️', desc: '체력 +40% · 정면 피해 40% 감소 · 밀치기',
    hpMul: 1.4, block: 0.4, bash: 8, color: 0xc8d0e0 },
];

export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

// 배치된 유닛의 실효 능력치 (UI 표시에 사용)
export function statsWithWeapon(def, weaponId) {
  const w = WEAPON_BY_ID[weaponId] || WEAPON_BY_ID.none;
  const hp = Math.round(def.hp * (w.hpMul || 1));
  const range = Math.max(def.range, w.range || 0);
  return { hp, atk: def.atk, range, weapon: w };
}

/* ──────────────────────────────── 전장 ──────────────────────────────── */

const ARENA_DATA = [
  {
    id: 'savanna', name: '초원 아레나', emoji: '🌾', tag: '황금빛 초원',
    sky: { top: 0x1d3f6e, mid: 0xf0a860, bottom: 0xf7d9a0 },
    fog: 0xdfc292, fogNear: 42, fogFar: 105,
    ground: 0xb3a15c, ground2: 0x8d7c42, rim: 0xc9b878,
    lineBlue: 0x3f86ff, lineRed: 0xff5040,
    sun: 0xfff0cf, sunPos: [26, 34, 18], sunI: 2.5, ambient: 0.55,
    decor: 'savanna',
    obstacles: [
      { x: -6.8, z: -6.2, r: 1.15, h: 2.2, kind: 'rock' },
      { x: 6.8, z: 6.2, r: 1.15, h: 2.2, kind: 'rock' },
      { x: -6.2, z: 6.8, r: 0.9, h: 1.5, kind: 'rock' },
      { x: 6.2, z: -6.8, r: 0.9, h: 1.5, kind: 'rock' },
      { x: 0, z: -10.0, r: 1.5, h: 3.2, kind: 'tree' },
      { x: 0, z: 10.0, r: 1.5, h: 3.2, kind: 'tree' },
      { x: -10.6, z: 0, r: 1.0, h: 1.9, kind: 'rock' },
      { x: 10.6, z: 0, r: 1.0, h: 1.9, kind: 'rock' },
    ],
  },
  {
    id: 'canyon', name: '사막 협곡', emoji: '🏜️', tag: '붉은 바위 협곡',
    sky: { top: 0x2a1b3a, mid: 0xd0642a, bottom: 0xf0a868 },
    fog: 0xd08a58, fogNear: 42, fogFar: 110,
    ground: 0xb07848, ground2: 0x8d5a34, rim: 0xd9a06a,
    lineBlue: 0x4f9bff, lineRed: 0xff5a3a,
    sun: 0xffd2a0, sunPos: [-22, 30, -14], sunI: 2.6, ambient: 0.5,
    decor: 'canyon',
    obstacles: [
      { x: -7.4, z: -4.6, r: 1.4, h: 5.2, kind: 'pillar' },
      { x: 7.4, z: 4.6, r: 1.4, h: 5.2, kind: 'pillar' },
      { x: -6.8, z: 6.2, r: 1.1, h: 3.8, kind: 'pillar' },
      { x: 6.8, z: -6.2, r: 1.1, h: 3.8, kind: 'pillar' },
      { x: 0, z: -10.2, r: 1.2, h: 3.4, kind: 'pillar' },
      { x: 0, z: 10.2, r: 1.2, h: 3.4, kind: 'pillar' },
    ],
  },
  {
    id: 'tundra', name: '설원 경기장', emoji: '❄️', tag: '푸른 얼음 벌판',
    sky: { top: 0x122a4d, mid: 0x6fa8d8, bottom: 0xdceaf6 },
    fog: 0xcfe2f2, fogNear: 44, fogFar: 110,
    ground: 0xd6e6f2, ground2: 0xb8cfe0, rim: 0xf2f9ff,
    lineBlue: 0x2f7fff, lineRed: 0xff4a3a,
    sun: 0xe8f4ff, sunPos: [16, 38, -20], sunI: 2.3, ambient: 0.62,
    decor: 'tundra',
    obstacles: [
      { x: -7.0, z: -5.0, r: 1.0, h: 3.2, kind: 'ice' },
      { x: 7.0, z: 5.0, r: 1.0, h: 3.2, kind: 'ice' },
      { x: -6.6, z: 5.8, r: 0.85, h: 2.2, kind: 'ice' },
      { x: 6.6, z: -5.8, r: 0.85, h: 2.2, kind: 'ice' },
      { x: 0, z: -9.8, r: 1.5, h: 3.0, kind: 'rock' },
      { x: 0, z: 9.8, r: 1.5, h: 3.0, kind: 'rock' },
    ],
  },
];

export const ARENAS = ARENA_DATA.map((a) => ({
  ...a,
  fogNear: S(a.fogNear),
  fogFar: S(a.fogFar),
  obstacles: a.obstacles.map((o) => ({ ...o, x: S(o.x), z: S(o.z) })),
}));

export const ARENA_BY_ID = Object.fromEntries(ARENAS.map((a) => [a.id, a]));

/* ─────────────────────── 배치 도우미 (프리셋용) ─────────────────────── */

const P = (id, x, z, weapon = 'none') => ({ id, x, z, weapon });

// 한 팀 진영에 n마리를 2~3열 종대로 배치
function cluster(id, n, side, weapon = 'none', opts = {}) {
  const sx = side === 'blue' ? -1 : 1;
  const x0 = opts.x0 || 5.0;
  const dx = opts.dx || 2.7;
  const dz = opts.dz || 2.3;
  const per = opts.per || 6;
  const out = [];
  for (let i = 0; i < n; i++) {
    const col = Math.floor(i / per);
    const row = i % per;
    const count = Math.min(per, n - col * per);
    out.push(P(id, sx * (x0 + col * dx), (row - (count - 1) / 2) * dz, weapon));
  }
  return out;
}

// 여러 종을 한 진영에 줄 맞춰 배치
function lineup(side, list, opts = {}) {
  const sx = side === 'blue' ? -1 : 1;
  const x0 = opts.x0 || 5.5;
  return list.map((it, i) => {
    const id = typeof it === 'string' ? it : it.id;
    const weapon = typeof it === 'string' ? 'none' : (it.weapon || 'none');
    const z = (i - (list.length - 1) / 2) * (opts.dz || 2.9);
    return P(id, sx * (x0 + (i % 2) * (opts.dx || 2.4)), z, weapon);
  });
}

/* ─────────────────────────────── 프리셋 ─────────────────────────────── */

// 100마리 난전용 편성 (한쪽 50마리)
function swarmSide(side) {
  const sx = side === 'blue' ? -1 : 1;
  const ids = side === 'blue'
    ? ['raptor', 'raptor', 'lion', 'wolf', 'raptor', 'bear', 'fox', 'raptor', 'lion', 'cheetah']
    : ['raptor', 'raptor', 'tiger', 'boar', 'raptor', 'crocodile', 'raptor', 'wolf', 'rhino', 'raptor'];
  const guns = ['gatling', 'rocket', 'laser', 'shield'];
  const out = [];
  for (let i = 0; i < 50; i++) {
    const col = Math.floor(i / 13);
    const row = i % 13;
    const count = Math.min(13, 50 - col * 13);
    out.push(P(ids[i % ids.length], sx * (4.4 + col * 2.5), (row - (count - 1) / 2) * 1.65,
      i % 6 === 0 ? guns[i % guns.length] : 'none'));
  }
  return out;
}

const PRESET_DATA = [
  {
    id: 'trex-raptors', name: '티라노 vs 랩터 12마리', emoji: '🦖⚔️🦎',
    desc: '거대한 포식자 한 마리 vs 열두 마리 무리',
    blue: [P('trex', -5.4, 0)],
    red: cluster('raptor', 12, 'red', 'none', { x0: 4.2, dx: 2.3, dz: 2.2 }),
    arena: 'savanna',
  },
  {
    id: 'rocket-elephants', name: '로켓 코끼리 vs 사자 무리', emoji: '🐘🚀⚔️🦁',
    desc: '로켓을 단 코끼리 2마리 vs 사자 8마리',
    blue: [P('elephant', -6.2, -2.4, 'rocket'), P('elephant', -6.2, 2.4, 'rocket')],
    red: cluster('lion', 8, 'red', 'none', { x0: 4.6, dx: 2.4, dz: 2.4 }),
    arena: 'canyon',
  },
  {
    id: 'dino-war', name: '공룡 대전', emoji: '🦖⚔️🦕',
    desc: '티라노·스피노·트리케 vs 티라노·트리케 무리',
    blue: [
      P('trex', -7.4, 0), P('spino', -6.6, -4.4), P('triceratops', -6.6, 4.4),
      ...cluster('raptor', 4, 'blue', 'none', { x0: 2.6, per: 2, dz: 2.4 }),
    ],
    red: [
      P('trex', 7.4, 0), P('triceratops', 6.6, -4.4), P('triceratops', 6.6, 4.4),
      ...cluster('raptor', 6, 'red', 'none', { x0: 2.6, per: 2, dz: 2.4 }),
    ],
    arena: 'savanna',
  },
  {
    id: 'boss-raid', name: '거대 보스 레이드', emoji: '👹⚔️🐉',
    desc: '무장한 동물 12마리 vs 거대 타이탄 2기와 와이번 2마리',
    blue: [
      ...lineup('blue', [
        { id: 'lion', weapon: 'gatling' }, { id: 'lion', weapon: 'gatling' },
        { id: 'bear', weapon: 'shield' }, { id: 'bear', weapon: 'shield' },
        { id: 'elephant', weapon: 'rocket' }, { id: 'rhino', weapon: 'shield' },
        { id: 'eagle', weapon: 'laser' }, { id: 'eagle', weapon: 'laser' },
        { id: 'wolf', weapon: 'gatling' }, { id: 'wolf', weapon: 'gatling' },
        { id: 'crocodile', weapon: 'laser' }, { id: 'gorilla', weapon: 'rocket' },
      ], { x0: 4.2, dx: 2.4, dz: 2.35 }),
    ],
    red: [
      P('titan', 7.2, -2.4), P('titan', 8.7, 2.4),
      P('wyvern', 5.4, -5.4), P('wyvern', 5.4, 5.4), P('triceratops', 6.4, 0),
    ],
    arena: 'tundra',
  },
  {
    id: 'new-blood', name: '신규 유닛 쇼케이스', emoji: '🧟💀🐍',
    desc: '좀비·스켈레톤·거대 뱀·하이에나·디-렉스 vs 사자·트리케 무리',
    blue: [
      P('zombie', -6.0, -4.2), P('skeleton', -7.2, -1.6), P('snake', -4.8, 1.6),
      P('hyena', -8.0, 0.2), P('drex', -9.2, -3.2),
    ],
    red: [...cluster('lion', 6, 'red', 'none', { x0: 4.8, dz: 2.4 }), P('triceratops', 8.2, 0)],
    arena: 'savanna',
  },
  {
    id: 'mega-swarm', name: '100마리 대난전', emoji: '💥',
    desc: '블루 50 vs 레드 50 — 전장 한도 100마리',
    blue: swarmSide('blue'), red: swarmSide('red'), arena: 'savanna',
  },
  {
    id: 'duel', name: '1:1 라이벌', emoji: '🦁⚔️🐯',
    desc: '한 마리씩 맞붙는 단판 승부',
    blue: [P('lion', -5.2, 0)], red: [P('tiger', 5.2, 0)], arena: 'canyon',
  },
  {
    id: 'balance', name: '3v3 밸런스', emoji: '⚖️',
    desc: '정석 3 대 3',
    blue: lineup('blue', ['lion', 'wolf', 'crocodile'], { x0: 5.6, dz: 3.0 }),
    red: lineup('red', ['bear', 'tiger', 'eagle'], { x0: 5.6, dz: 3.0 }),
    arena: 'tundra',
  },
  {
    id: 'jungle-savanna', name: '정글 vs 사바나', emoji: '🌿⚔️🌾',
    desc: '호랑이·악어·멧돼지 vs 사자·코끼리·치타',
    blue: lineup('blue', ['tiger', 'crocodile', 'boar', 'fox'], { x0: 5.8, dz: 2.7 }),
    red: lineup('red', ['lion', 'elephant', 'cheetah'], { x0: 5.8, dz: 2.9 }),
    arena: 'savanna',
  },
  {
    id: 'chicken-sans', name: '강하닭 vs 샌즈', emoji: '🐔⚔️💀',
    desc: '코스트 20 최종 보스 강하닭 vs 코스트 15 가스터 샌즈 — 깃털·부리·황금 알 대 가스터 블래스터·뼈',
    blue: [P('strong_chicken', -6.4, 0)],
    red: [P('sans', 6.4, 0)],
    arena: 'tundra',
  },
  {
    id: 'chicken-vs-pigeon', name: '강하닭 vs 비둘기의 신', emoji: '🐔⚔️🕊️',
    desc: '코스트 20 최종 보스 강하닭 vs 코스트 20 신성 보스 비둘기의 신 — 깃털 폭풍 대 신의 날개짓',
    blue: [P('strong_chicken', -6.4, 0)],
    red: [P('pigeon_god', 6.4, 0)],
    arena: 'tundra',
  },
  {
    id: 'lastbreath-p3', name: '라스트 브레스 3페이즈 vs 강하닭', emoji: '💀⚔️🐔',
    desc: '코스트 50 샌즈 3페이즈(가스터손 펀치·불미스러운 공격) vs 코스트 20 강하닭 — 체력 2100 대결',
    blue: [P('sans_p3', -6.4, 0)],
    red: [P('strong_chicken', 6.4, 0)],
    arena: 'tundra',
  },
  {
    id: 'new-units-2026', name: '신규 4종 쇼케이스', emoji: '🦣🐍🦍🦸',
    desc: '매머드·히드라·킹콩·영웅 vs 티라노·트리케·사자·곰',
    blue: lineup('blue', ['mammoth', 'hydra', 'king_kong', 'hero'], { x0: 5.6, dz: 3.4 }),
    red: lineup('red', ['trex', 'triceratops', 'lion', 'bear'], { x0: 5.6, dz: 3.4 }),
    arena: 'savanna',
  },
  {
    id: 'elemental-golems', name: '원소 골렘 5종', emoji: '🪨',
    desc: '불·물·풀·전기·얼음 골렘 5마리 vs 스톤골렘·드래곤·히드라',
    blue: [
      P('golem_fire', -6.2, 0), P('golem_water', -7.0, 2.8), P('golem_grass', -7.0, -2.8),
      P('golem_electric', -8.6, 1.4), P('golem_ice', -8.6, -1.4),
    ],
    red: [P('stone_golem', 6.4, 0), P('dragon', 8.0, 2.6), P('hydra', 8.0, -2.6)],
    arena: 'tundra',
  },
  {
    id: 'battle-items', name: '전장 아이템 쇼케이스', emoji: '💣🗼⚡',
    desc: '포탑·테슬라·치유 토템·바리케이드·지뢰 vs 사자·늑대·곰 무리',
    blue: [
      P('turret', -5.0, -3.2), P('tesla_coil', -6.4, 0), P('healing_totem', -7.6, 3.0),
      P('spike_barricade', -3.4, 0), P('landmine', -1.8, -2.4), P('landmine', -1.8, 2.4),
      P('lion', -8.2, -1.6),
    ],
    red: [...cluster('lion', 3, 'red', 'none', { x0: 5.0, dz: 2.6 }), ...cluster('wolf', 4, 'red', 'none', { x0: 7.6, dz: 2.3 }), P('bear', 8.8, 0)],
    arena: 'canyon',
  },
  {
    id: 'seven-new', name: '신규 7종 쇼케이스', emoji: '🦈🐉🗿',
    desc: '상어·메갈로돈·모사사우르스·레비아탄·스톤골렘·드래곤·고블린 vs 사자 무리',
    blue: lineup('blue', ['shark', 'megalodon', 'mosasaurus', 'leviathan', 'stone_golem', 'dragon', 'goblin'], { x0: 5.4, dx: 2.8, dz: 3.1 }),
    red: lineup('red', ['lion', 'bear', 'tiger', 'triceratops', 'lion'], { x0: 5.4, dz: 3.0 }),
    arena: 'tundra',
  },
  {
    id: 'admin-vs-hacker', name: '운영자 vs 해커', emoji: '👑⚔️💻',
    desc: '코스트 15 운영자(강제 제재·시스템 버프·데이터 삭제) vs 코스트 15 해커(코드탄·디도스 폭격)',
    blue: [P('admin', -6.4, 0)],
    red: [P('hacker', 6.4, 0)],
    arena: 'tundra',
  },
  {
    id: 'armor-column', name: '탱크·전차 부대', emoji: '🛡️🚙',
    desc: '탱크·전차 2·스나이퍼·힐러 vs 괴물크랩·돌연변이 사마귀·사자 무리',
    blue: [
      ...lineup('blue', ['tank', 'gun_truck', 'gun_truck', 'sniper', 'healer'], { x0: 5.2, dx: 2.6, dz: 3.2 }),
    ],
    red: [
      P('monster_crab', 6.4, 0), P('mutant_mantis', 8.4, 3.0),
      ...cluster('lion', 3, 'red', 'none', { x0: 5.0, dz: 2.8 }),
    ],
    arena: 'canyon',
  },
  {
    id: 'knights-vs-gunners', name: '기사단 vs 총잡이 군단', emoji: '🛡️⚔️🔫',
    desc: '기사 3·궁수 2·사무라이·마지막 전투기사 vs 총잡이 2·카우보이 2·군인 2·닌자 2',
    blue: [
      ...lineup('blue', ['knight', 'knight', 'knight', 'archer', 'archer', 'samurai'], { x0: 5.0, dx: 2.6, dz: 3.0 }),
      P('last_knight', -9.6, 0),
    ],
    red: [
      ...lineup('red', ['gunslinger', 'gunslinger', 'cowboy', 'cowboy', 'soldier', 'soldier'], { x0: 5.0, dx: 2.6, dz: 3.0 }),
      ...cluster('ninja', 2, 'red', 'none', { x0: 8.4, per: 2, dz: 2.6 }),
    ],
    arena: 'canyon',
  },
];

export const PRESETS = PRESET_DATA.map((p) => ({
  ...p,
  blue: scaleList(p.blue),
  red: scaleList(p.red),
}));

export const PRESET_BY_ID = Object.fromEntries(PRESETS.map((p) => [p.id, p]));

/* ──────────────────────────── 기본 배치 (첫 화면) ──────────────────────────── */

export const DEFAULT_PLACEMENTS = {
  blue: scaleList([
    P('trex', -6.4, 0),
    P('raptor', -3.4, -3.4), P('raptor', -3.4, 0), P('raptor', -3.4, 3.4),
    P('lion', -9.0, 2.4),
  ]),
  red: scaleList([
    P('triceratops', 6.4, 0),
    P('raptor', 3.4, -3.4), P('raptor', 3.4, 0), P('raptor', 3.4, 3.4),
    P('rhino', 9.0, -2.4),
  ]),
  arena: 'savanna',
};

/* ─────────────────────────────── 챌린지 (6단계) ─────────────────────────────── */

const CHALLENGE_DATA = [
  {
    id: 1, name: '랩터의 습격', emoji: '🦎', budget: 10,
    desc: '랩터 다섯 마리가 진형을 노린다. 예산 10으로 막아내라.',
    arena: 'savanna',
    red: cluster('raptor', 5, 'red', 'none', { x0: 5.0, dz: 2.4 }),
    hint: '랩터는 약하지만 빠르다. 단단한 한 마리로 받아쳐 보자.',
  },
  {
    id: 2, name: '늑대 무리', emoji: '🐺', budget: 14,
    desc: '늑대 6마리와 멧돼지 2마리. 무리 사냥에 대비하라.',
    arena: 'savanna',
    red: [...cluster('wolf', 6, 'red', 'none', { x0: 5.2, dz: 2.2 }), P('boar', 8.2, -3.0), P('boar', 8.2, 3.0)],
    hint: '광역 스킬이 있는 유닛이 무리에 강하다.',
  },
  {
    id: 3, name: '티라노 사냥', emoji: '🦖', budget: 20,
    desc: '티라노와 트리케라톱스, 랩터 3마리. 거인을 쓰러뜨려라.',
    arena: 'canyon',
    red: [P('trex', 6.6, 0), P('triceratops', 6.2, 0.2), ...cluster('raptor', 3, 'red', 'none', { x0: 3.6, dz: 2.6 })],
    hint: '티라노는 느리다. 원거리 무기로 거리를 벌려라.',
  },
  {
    id: 4, name: '무장한 맹수', emoji: '🔫', budget: 24,
    desc: '개틀링 곰 2마리, 로켓 사자 2마리, 방패 트리케라톱스.',
    arena: 'tundra',
    red: [
      P('bear', 5.4, -3.0, 'gatling'), P('bear', 5.4, 3.0, 'gatling'),
      P('lion', 8.0, -2.2, 'rocket'), P('lion', 8.0, 2.2, 'rocket'),
      P('triceratops', 6.6, 0, 'shield'),
    ],
    hint: '방패로 정면 피해를 줄이고, 로켓으로 뭉친 적을 노려라.',
  },
  {
    id: 5, name: '뿔의 방벽', emoji: '🦖', budget: 28,
    desc: '트리케라톱스 2마리와 멧돼지 4마리가 정면을 지킨다.',
    arena: 'savanna',
    red: [
      P('triceratops', 6.2, -2.6), P('triceratops', 6.2, 2.6),
      ...cluster('boar', 4, 'red', 'none', { x0: 3.4, dz: 2.6 }),
    ],
    hint: '정면 방어가 강하다. 측면으로 돌거나 레이저로 뚫어라.',
  },
  {
    id: 6, name: '타이탄 최종전', emoji: '👹', budget: 30,
    desc: '거대 타이탄과 와이번 2마리, 트리케라톱스, 레이저 사자.',
    arena: 'tundra',
    red: [
      P('titan', 7.0, 0), P('wyvern', 5.4, -4.8), P('wyvern', 5.4, 4.8),
      P('triceratops', 6.4, 0.2), P('lion', 9.4, 2.6, 'laser'),
    ],
    hint: '타이탄은 넉백이 거의 통하지 않는다. 화력에 화력으로.',
  },
];

export const CHALLENGES = CHALLENGE_DATA.map((c) => ({ ...c, red: scaleList(c.red) }));

export const CHALLENGE_BY_ID = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));

/* ───────────────────────────────── 유틸 ───────────────────────────────── */

export function animalTierStars(tier) {
  return '★'.repeat(tier) + '☆'.repeat(Math.max(0, 4 - tier));
}

// 유닛의 대략적인 전투력 (UI 표시 · 밸런스 참고)
export function powerOf(a) {
  const dps = (a.atk / a.atkInterval) * (1 + (a.skill.power || 0) * 0.25);
  return Math.round(a.hp * 0.5 + dps * 2.2 + a.spd * 2 + (a.armor || 0) * 160 + (a.evasion || 0) * 120);
}

export function placementCost(list) {
  return (list || []).reduce((s, p) => s + (CREATURE_BY_ID[p.id]?.cost || 0), 0);
}
