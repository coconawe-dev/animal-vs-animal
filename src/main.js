// 동물 vs 동물 — ARBS 스타일 샌드박스 배틀 진입점
// 배치(3D 탭) · 전투 시뮬레이션 · 카메라 · 이펙트 · UI 연결
import * as THREE from '../vendor/three.module.js';
import {
  CREATURE_BY_ID, ARENA_BY_ID, PRESETS, PRESET_BY_ID, CHALLENGES, CHALLENGE_BY_ID,
  DEFAULT_PLACEMENTS, TUNING, placementCost, WEAPON_BY_ID,
  PARTY, TEAM_ORDER, teamDef, partyTeams,
} from './config.js';
import {
  createBattle, step, drainEvents, battleSummary, mvpOf,
  possessUnit, releasePossession, setUnitInput, unitByUid, forceEndBattle,
} from './sim.js';
import { placeUnits, removeNearest, mirrorTeam, nearestIndex, sanitizeList, clampSide } from './placement.js';
import { PartySession, PHASE } from './party.js';
import { inviteLink } from './net.js';
import { buildAnimalModel, animateRig, triggerAttack, triggerShoot, triggerSkill, triggerHurt } from './models.js';
import { Stage } from './scene.js';
import { Effects } from './effects.js';
import { UI } from './ui.js';
import { Sfx } from './audio.js';

const FIXED = 1 / 60;
const canvas = document.getElementById('scene');
const nameplateRoot = document.getElementById('nameplates');

const clone = (p) => ({ id: p.id, x: p.x, z: p.z, weapon: p.weapon || 'none' });

const app = {
  teams: {
    blue: DEFAULT_PLACEMENTS.blue.map(clone), red: DEFAULT_PLACEMENTS.red.map(clone),
    green: [], gold: [],
  },
  arenaId: DEFAULT_PLACEMENTS.arena,
  mode: 'sandbox',
  activeTeam: 'blue',
  // ── 파티 멀티 ──
  party: null,          // PartySession
  partyNick: '',
  partyTeamCount: 2,
  partyInRoom: false,
  activeCat: 'all',
  selected: 'trex',
  weapon: 'none',
  count: 1,
  free: false,
  eraser: false,
  speed: 1,
  paused: false,
  follow: true,
  sound: true,
  focusUid: null,
  challenge: null,
  maxCleared: 0,
  showChallenges: false,
  showPresets: false,
  possessing: false,
};

function fatal(message) {
  const el = document.getElementById('loader');
  if (!el) return;
  el.classList.remove('gone', 'hidden');
  el.innerHTML = `<div class="loader-inner"><span>😵</span><b>게임을 시작할 수 없어요</b><small>${message}</small></div>`;
}

/* ───────────────────────────── 저장/복원 ───────────────────────────── */

const SAVE_KEY = 'animal-vs-animal:arbs:v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    const blue = sanitizeList(d.blue);
    const red = sanitizeList(d.red).slice(0, TUNING.MAX_UNITS_PER_TEAM);
    if (blue.length) app.teams.blue = blue;
    if (red.length) app.teams.red = red;
    if (ARENA_BY_ID[d.arena]) app.arenaId = d.arena;
    if (Number.isFinite(d.maxCleared)) app.maxCleared = Math.max(0, Math.min(CHALLENGES.length, d.maxCleared));
  } catch (e) { /* 저장값이 없거나 깨졌으면 기본 배치 */ }
}

function saveState() {
  try {
    const prev = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') || {};
    const data = {
      maxCleared: app.maxCleared,
      arena: (app.mode === 'challenge' || app.mode === 'party') ? (prev.arena || DEFAULT_PLACEMENTS.arena) : app.arenaId,
    };
    // 챌린지·파티 중에는 그 배치가 샌드박스 저장을 덮어쓰지 않게 한다
    if (app.mode === 'challenge' || app.mode === 'party') {
      if (Array.isArray(prev.blue)) data.blue = prev.blue;
      if (Array.isArray(prev.red)) data.red = prev.red;
    } else {
      data.blue = app.teams.blue.map(clone);
      data.red = app.teams.red.map(clone);
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { /* 사파리 프라이빗 모드 등 — 무시 */ }
}

/* ───────────────────────────── 무대 · 도구 ───────────────────────────── */

let stage;
try {
  stage = new Stage(canvas);
} catch (err) {
  fatal('이 브라우저에서 3D 그래픽(WebGL)을 사용할 수 없습니다.<br>사파리/크롬 최신 버전으로 다시 열어 주세요.');
  throw err;
}
const effects = new Effects(stage.scene);
const sfx = new Sfx();

let battle = null;
let views = [];
const viewByUid = new Map();
let phase = 'preview';     // preview | battle | ended
let logSeen = 0;
let userZoomed = false;
const history = [];
const sandboxBackup = { teams: null, arena: null, mode: 'sandbox' };

/* ───────────────────────────── UI ───────────────────────────── */

loadSave();

const ui = new UI(app, {
  onStart: () => startBattle(),
  onRematch: () => {
    if (app.mode === 'party' && app.party && app.party.active) {
      if (app.party.isHost) { app.party.rematch(); backToBuilder(); }
      else ui.toast('방장이 다시 시작하기를 기다립니다');
      return;
    }
    startBattle();
  },
  onRebuild: () => {
    if (app.mode === 'party' && app.party && app.party.phase === PHASE.BATTLE) {
      ui.toast('파티 배틀 중에는 방장이 다시 시작할 때까지 기다려 주세요');
      return;
    }
    backToBuilder();
  },
  onPause: () => togglePause(),
  onForceEnd: () => forceEndNow(),
  onSpeed: () => {
    app.speed = app.speed === 2 ? 1 : 2;
    ui.setSpeed(app.speed);
    ui.setPaused(app.paused);
  },
  onSlow: () => {
    app.speed = app.speed === 0.5 ? 1 : 0.5;
    ui.setSpeed(app.speed);
    ui.setPaused(app.paused);
  },
  onFollow: () => {
    app.follow = !app.follow;
    if (!app.follow) app.focusUid = null;
    ui.setFollow(app.follow);
    ui.setFocusTag(null);
    ui.hideUnitAction();
    ui.toast(app.follow ? '🎥 자동 추적 켜짐' : '🎥 자동 추적 꺼짐');
  },
  // ── 유닛 직접 조종 ──
  onPossess: () => {
    if (app.focusUid != null) enterPossession(app.focusUid);
  },
  onReleasePossess: () => exitPossession(),
  // 짧게 톡 누른 입력도 다음 프레임에 반드시 한 번 전달되도록 대기열에 넣는다
  onAttackHold: (on) => { fireHeld = !!on; if (on) { attackQueued = true; sfx.init(); } },
  onSkillHold: (on) => { skillHeld = !!on; if (on) { skillQueued = true; sfx.init(); } },
  onToggleSound: () => {
    app.sound = !app.sound;
    sfx.init();
    sfx.setEnabled(app.sound);
    ui.setSound(app.sound);
  },
  onSelectUnit: () => {},
  onWeapon: (id) => {
    const w = WEAPON_BY_ID[id];
    if (w) ui.toast(`${w.emoji} ${w.name} — ${w.desc}`);
  },
  onTeamChange: () => updateGhostColor(),
  onUndo: () => {
    if (!history.length) { ui.toast('되돌릴 배치가 없습니다'); return; }
    const snap = history.pop();
    for (const k of Object.keys(snap)) app.teams[k] = snap[k];
    if (app.mode === 'party' && app.party && app.party.active) {
      app.party.setPlacements(app.teams[app.party.myTeam] || []);
    }
    afterPlacementChange(false);
    ui.toast('↩️ 되돌림');
  },
  onClear: (team) => {
    if (app.mode === 'challenge' && team !== 'blue') { ui.toast('챌린지에서는 블루 팀만 편집합니다'); return; }
    if (app.mode === 'party' && app.party && app.party.active) {
      if (team !== app.party.myTeam) { ui.toast('파티에서는 내 진영만 비울 수 있습니다'); return; }
    }
    if (!app.teams[team] || !app.teams[team].length) return;
    pushHistory();
    app.teams[team] = [];
    if (app.mode === 'party' && app.party && app.party.active) app.party.setPlacements([]);
    afterPlacementChange(false);
    ui.toast(`${teamDef(team).emoji} ${teamDef(team).name} 팀을 비웠습니다`);
  },
  onMirror: (team) => {
    if (app.mode === 'challenge') { ui.toast('챌린지에서는 대칭 복사를 쓸 수 없습니다'); return; }
    if (app.mode === 'party') { ui.toast('파티에서는 대칭 복사를 쓸 수 없습니다'); return; }
    const target = team === 'blue' ? 'red' : 'blue';
    if (!app.teams[team].length) { ui.toast('복사할 배치가 없습니다'); return; }
    pushHistory();
    app.teams[target] = mirrorTeam(app.teams[team]);
    afterPlacementChange(false);
    ui.toast(`⇄ ${team === 'blue' ? '블루' : '레드'} 배치를 ${target === 'blue' ? '블루' : '레드'}에 대칭 복사`);
  },
  onMode: (mode) => {
    if (mode === 'challenge') {
      app.showChallenges = true;
      ui.openChallenges();
      if (app.party && app.party.active) leaveParty(true);
    } else if (mode === 'party') {
      openPartyMode();
    } else {
      if (app.party && app.party.active) leaveParty(false);
      leaveChallenge();
      restoreSandboxFromParty();
      refreshPreview();
      ui.render();
    }
  },
  // ── 파티 멀티 ──
  onPartyHost: (nick) => hostParty(nick),
  onPartyJoin: (code, nick) => joinParty(code, nick),
  onPartyLeave: () => leaveParty(true),
  onPartyCopy: () => copyInviteLink(),
  onPartyReady: () => {
    const s = app.party;
    if (!s || !s.active) return;
    const on = !s.me?.ready;
    if (on && !(s.me?.placements || []).length) { ui.toast('먼저 유닛을 배치하세요'); return; }
    s.setReady(on);
    ui.toast(on ? '✅ 준비 완료' : '준비를 취소했습니다');
  },
  onPartyStart: () => {
    const s = app.party;
    if (!s || !s.active) return;
    if (!s.requestStart()) ui.toast('모든 참가자가 준비되어야 시작할 수 있습니다');
  },
  onPartyOpen: () => {
    const s = app.party;
    if (s && s.active) {
      app.mode = 'party';
      app.activeTeam = s.myTeam;
      ui.renderParty(s.snapshotState());
      ui.render();
    }
  },
  onChallenge: (stageDef) => enterChallenge(stageDef),
  onLeaveChallenge: () => leaveChallenge(),
  onNextStage: (id) => {
    const next = CHALLENGE_BY_ID[id];
    if (next) enterChallenge(next);
  },
  onRandom: () => {
    // 프리셋 패널 토글은 UI가 담당한다
    ui.el.challengePanel?.classList.add('hidden');
  },
  onPreset: (id) => applyPreset(id),
  onArena: (id) => {
    app.arenaId = id;
    stage.setArena(ARENA_BY_ID[id] || ARENA_BY_ID.savanna);
    if (partyActive()) {
      if (!app.party.isHost) { ui.toast('전장은 방장이 고릅니다'); }
      else { app.party.arenaId = id; app.party.broadcastRoster(); }
    }
    saveState();
    if (phase === 'preview') { refreshPreview(); ui.render(); }
  },
});

/* ───────────────────────────── 뷰 관리 ───────────────────────────── */

function disposeRig(rig) {
  rig.group.traverse((o) => {
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach((m) => m.dispose?.());
    }
  });
}

function clearViews() {
  for (const v of views) {
    stage.scene.remove(v.rig.group);
    disposeRig(v.rig);
    v.el?.el?.remove();
  }
  views = [];
  viewByUid.clear();
  nameplateRoot.innerHTML = '';
}

function createNameplate(u) {
  const el = document.createElement('div');
  el.className = `np ${u.team}`;
  const def = u.def;
  el.innerHTML = `<span class="np-name">${u.emoji} ${def.short || def.name}</span><span class="np-bar"><i></i></span>`;
  nameplateRoot.appendChild(el);
  return { el, bar: el.querySelector('i'), name: el.querySelector('.np-name') };
}

function buildViews(units) {
  clearViews();
  const many = units.length > 18;
  nameplateRoot.classList.toggle('many', many);
  // 마릿수와 상관없이 항상 고퀄리티 정식 모델 + 장착 무기로 그린다.
  // (예전에는 19마리부터 작은 디테일을 숨기고, 45마리부터 블록 모델, 61마리부터
  //  픽셀비·그림자를 낮췄는데, 배치만 해도 동물이 갑자기 저질로 바뀌어 보였다)
  for (const u of units) {
    const rig = buildAnimalModel(u.def, u.team, { weapon: u.weaponId, lowDetail: false, simple: false });
    rig.group.position.set(u.x, 0, u.z);
    rig.group.rotation.y = u.facing;
    stage.scene.add(rig.group);
    const v = {
      u, rig, el: createNameplate(u),
      x: u.x, z: u.z, lastX: u.x, lastZ: u.z, bar: null,
      hover: 0,
    };
    v.bar = v.el.bar;
    views.push(v);
    viewByUid.set(u.uid, v);
  }
}

function partyActive() {
  return !!(app.mode === 'party' && app.party && app.party.active);
}

// 지금 화면에 보여줄 진영 목록 (파티면 2~4팀)
function previewTeams() {
  if (partyActive()) return app.party.teams;
  return ['blue', 'red'];
}

// 지금 화면에 보여줄 진영별 배치
function previewSides() {
  if (partyActive()) return app.party.sidesForBattle();
  return { blue: app.teams.blue, red: app.teams.red };
}

function refreshPreview() {
  if (phase !== 'preview') return;
  const teams = previewTeams();
  stage.setTeams(teams);
  if (partyActive()) stage.setMyTeam(app.party.myTeam);
  else stage.setMyTeam(null);
  battle = createBattle({
    sides: previewSides(), teams, arenaId: app.arenaId, seed: 1, mode: app.mode,
  });
  buildViews(battle.units);
  effects.clear();
  ui.buildBattle?.(battle);
}

function afterPlacementChange(refresh = true) {
  saveState();
  refreshPreview();
  // 카메라는 건드리지 않는다 — 소환/삭제할 때마다 확대·축소되면 조작감이 망가진다.
  // 확대/축소·시점 초기화는 applyPreset·applyChallengeStage·backToBuilder처럼
  // 화면을 통째로 바꾸는 곳에서만 fitPreviewCamera()로 한다.
  ui.render();
}

/* ───────────────────────────── 파티 멀티 ───────────────────────────── */

let partyPreviewDirty = false;
let partyPreviewAt = 0;
// 파티에 들어가기 전 샌드박스 배치 (파티를 나오면 돌려준다)
const partyBackup = { teams: null, arena: null };

function backupSandboxForParty() {
  // 챌린지 중에 파티로 갔다면 돌아올 곳은 챌린지이므로 샌드박스를 건드리지 않는다
  if (partyBackup.teams || app.mode === 'challenge') return;
  partyBackup.teams = { blue: app.teams.blue.map(clone), red: app.teams.red.map(clone) };
  partyBackup.arena = app.arenaId;
}

function restoreSandboxFromParty() {
  if (partyBackup.teams) {
    app.teams.blue = partyBackup.teams.blue.map(clone);
    app.teams.red = partyBackup.teams.red.map(clone);
    partyBackup.teams = null;
  }
  app.teams.green = [];
  app.teams.gold = [];
  app.activeTeam = 'blue';
}

function ensureParty() {
  if (!app.party) {
    app.party = new PartySession({
      arenaId: app.arenaId,
      onChange: onPartyChange,
      onStatus: (text) => ui.setPartyStatus(text),
      onBattle: (b) => enterPartyBattle(b),
      onClosed: (reason) => onPartyClosed(reason),
      onKick: (info) => { if (info && info.message) ui.toast(`🚫 ${info.message}`); },
    });
  }
  return app.party;
}

function openPartyMode() {
  app.mode = 'party';
  ui.openParty();
  const s = app.party;
  if (s && s.active) {
    app.partyTeamCount = s.teams.length;
    app.partyInRoom = true;
    app.activeTeam = s.myTeam;
    ui.renderParty(s.snapshotState());
  } else {
    // 파티 전장은 빈 상태에서 시작한다 (샌드박스 배치는 따로 보관해 두고 나중에 돌려준다)
    app.partyInRoom = false;
    backupSandboxForParty();
    app.teams.blue = [];
    app.teams.red = [];
    app.teams.green = [];
    app.teams.gold = [];
    app.partyTeamCount = 2;
    app.activeTeam = 'blue';
    ui.setPartyStatus('파티를 열면 초대 링크를 복사해 친구에게 보낼 수 있습니다.');
    if (phase === 'preview') refreshPreview();
  }
  ui.render();
}

async function hostParty(nick) {
  const s = ensureParty();
  app.mode = 'party';
  app.partyNick = nick;
  ui.setPartyStatus('파티를 여는 중…');
  try {
    await s.host(nick);
    app.activeTeam = s.myTeam;
    ui.toast(`🌐 파티를 열었습니다 — 방 코드 ${s.roomCode}`);
  } catch (e) {
    ui.setPartyStatus(`⚠️ ${e.message}`);
    ui.toast('파티를 열지 못했습니다');
  }
}

async function joinParty(code, nick) {
  if (!code || !String(code).trim()) { ui.toast('방 코드를 입력하세요'); return; }
  const s = ensureParty();
  app.mode = 'party';
  app.partyNick = nick;
  ui.setPartyStatus('방을 찾는 중…');
  try {
    await s.join(code, nick);
    app.activeTeam = s.myTeam;
    ui.toast(`🌐 ${s.roomCode} 방에 참가했습니다`);
  } catch (e) {
    ui.setPartyStatus(`⚠️ ${e.message}`);
    ui.toast(e.message.slice(0, 40));
  }
}

function leaveParty(backToSandbox = false) {
  const s = app.party;
  if (s) s.leave();
  app.partyInRoom = false;
  app.partyTeamCount = 2;
  restoreSandboxFromParty();
  ui.setPartyStatus('파티에서 나왔습니다');
  if (backToSandbox && app.mode === 'party') {
    app.mode = 'sandbox';
    if (phase !== 'preview') backToBuilder();
    refreshPreview();
  }
  ui.render();
}

async function copyInviteLink() {
  const s = app.party;
  if (!s || !s.roomCode) return;
  const link = inviteLink(s.roomCode);
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(link);
      ok = true;
    }
  } catch (e) { ok = false; }
  if (!ok) {
    try {
      const ta = document.createElement('textarea');
      ta.value = link;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand('copy');
      ta.remove();
    } catch (e) { ok = false; }
  }
  ui.toast(ok ? `🔗 초대 링크 복사됨 — ${link}` : `초대 링크: ${link}`);
}

// 세션 상태가 바뀔 때마다 화면·미리보기를 맞춘다
function onPartyChange(state) {
  if (!state) return;
  app.partyTeamCount = state.teamCount;
  app.partyInRoom = !!state.roomCode;
  if (state.myTeam) app.activeTeam = state.myTeam;
  if (state.arenaId && state.arenaId !== app.arenaId && ARENA_BY_ID[state.arenaId]) {
    app.arenaId = state.arenaId;
    stage.setArena(ARENA_BY_ID[state.arenaId]);
  }

  if (app.party && app.party.active) {
    const teams = app.party.teams;
    const sides = app.party.sidesForBattle();
    for (const t of TEAM_ORDER) {
      app.teams[t] = teams.includes(t) ? (sides[t] || []).map(clone) : [];
    }
  }

  // 전투 중에는 패널을 다시 열지 않는다 (화면을 가리지 않게 · 상태 칩만 갱신)
  if (state.phase === PHASE.BATTLE || state.phase === PHASE.END) {
    ui.updatePartyFab(state);
    if (phase === 'battle' || phase === 'ended') ui.hideParty();
  } else {
    ui.renderParty(state);
  }
  ui.render();

  // 배치 단계로 돌아오면 배치 화면으로
  if (state.phase === PHASE.PLACE && (phase === 'battle' || phase === 'ended')) {
    backToBuilder();
  } else if (state.phase === PHASE.PLACE && phase === 'preview') {
    partyPreviewDirty = true;
  }
}

function onPartyClosed(reason) {
  app.mode = 'sandbox';
  app.partyInRoom = false;
  restoreSandboxFromParty();
  ui.toast(reason === 'host-left' ? '방장이 나가서 파티가 닫혔습니다'
    : reason === 'kicked' ? '20초 동안 응답이 없어 파티에서 나갔습니다'
    : '파티 연결이 끊겼습니다');
  if (phase !== 'preview') backToBuilder();
  refreshPreview();
  ui.render();
}

// 방장이 배틀을 시작했거나(start 메시지) 손님이 시작 신호를 받았을 때
function enterPartyBattle(b) {
  if (possessUid != null) exitPossession(true);
  ui.hideUnitAction();
  sfx.init();
  battle = b;
  stage.setTeams(battle.teams);
  stage.setMyTeam(app.party ? app.party.myTeam : null);
  buildViews(battle.units);
  effects.clear();
  logSeen = 0;
  phase = 'battle';
  app.paused = false;
  app.focusUid = null;
  userZoomed = false;
  app.speed = 1;
  ui.hideBanner();
  ui.hideBuilder();
  ui.hideParty();
  stage.setFocusShift(0, 0);
  ui.showBattleUI();
  ui.setPaused(false);
  ui.setSpeed(1);
  ui.setFollow(app.follow);
  ui.setFocusTag(null);
  ui.buildBattle(battle);
  stage.camGoal.dist = fitDistance();
  stage.camGoal.phi = 0.7;
  stage.camGoal.target.set(0, 1.1, 0);
  syncLog();
  const names = battle.teams.map((t) => teamDef(t).name).join(' · ');
  ui.toast(`🌐 ${battle.teams.length}팀 배틀 시작! (${names})`);
}

/* ───────────────────────────── 배치 ───────────────────────────── */

function pushHistory() {
  const snap = {
    blue: app.teams.blue.map(clone),
    red: app.teams.red.map(clone),
  };
  if (partyActive()) {
    for (const t of app.party.teams) snap[t] = (app.teams[t] || []).map(clone);
  }
  history.push(snap);
  if (history.length > 40) history.shift();
}

function teamColor(team) { return teamDef(team).color; }

function updateGhostColor() {
  const color = app.eraser ? 0xff8a3a : teamColor(app.activeTeam);
  if (stage.ghost && stage.ghost.visible) {
    stage.ghostMat.color.setHex(color);
    stage.ghostDiscMat.color.setHex(color);
  }
}

function ndcFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
  };
}

function groundFromEvent(e) {
  const n = ndcFromEvent(e);
  return stage.rayGround(n.x, n.y);
}

function challengeLeft() {
  if (app.mode !== 'challenge' || !app.challenge) return Infinity;
  return app.challenge.budget - placementCost(app.teams.blue);
}

function limitToastText(teamList) {
  return (teamList || []).length >= TUNING.MAX_UNITS_PER_TEAM
    ? `팀당 한도는 ${TUNING.MAX_UNITS_PER_TEAM}마리입니다`
    : `전장 한도는 ${TUNING.MAX_UNITS}마리입니다`;
}

function placeAt(x, z) {
  const def = CREATURE_BY_ID[app.selected];
  if (!def) return;
  const party = partyActive();
  if (party && app.party.phase !== PHASE.PLACE) { ui.toast('지금은 배치 단계가 아닙니다'); return; }
  const team = party ? app.party.myTeam : app.activeTeam;
  if (app.mode === 'challenge' && team !== 'blue') { ui.toast('챌린지에서는 블루 팀만 배치합니다'); return; }
  const teams = party ? app.party.teams : null;
  const list = app.teams[team] || (app.teams[team] = []);
  let count = app.count;

  if (app.mode === 'challenge' && team === 'blue') {
    const left = challengeLeft();
    const affordable = Math.floor(left / def.cost);
    if (affordable <= 0) { ui.toast(`💸 예산이 부족합니다 (남은 ${Math.max(0, left)})`); return; }
    if (count > affordable) {
      count = affordable;
      ui.toast(`예산상 ${count}마리만 배치합니다`);
    }
  }
  if (party) {
    // 1인당 예산 60 — 넘으면 토스트로 막는다
    const left = PARTY.BUDGET - placementCost(list);
    const affordable = Math.floor(left / def.cost);
    if (affordable <= 0) {
      ui.toast(`💸 예산이 부족합니다 (남은 ${Math.max(0, left)} / ${PARTY.BUDGET})`);
      return;
    }
    if (count > affordable) {
      count = affordable;
      ui.toast(`예산 ${PARTY.BUDGET} 안에서 ${count}마리만 배치합니다`);
    }
  }

  pushHistory();
  const total = (party ? partyTeams(app.partyTeamCount) : ['blue', 'red'])
    .reduce((s, t) => s + (app.teams[t] || []).length, 0);
  const room = Math.max(0, TUNING.MAX_UNITS - total);
  const limit = Math.min(TUNING.MAX_UNITS_PER_TEAM, list.length + room);
  const res = placeUnits(list, {
    id: app.selected, team, x, z, weapon: def.isStructure ? 'none' : app.weapon,
    count, free: party ? false : app.free, limit, teams,
    budget: party ? PARTY.BUDGET : null,
  });
  if (!res.added.length) {
    history.pop();
    if (res.skipped === 'budget') ui.toast(`💸 예산 ${PARTY.BUDGET}을 넘을 수 없습니다 (남은 ${Math.max(0, res.left || 0)})`);
    else ui.toast(res.skipped === 'limit' ? limitToastText(list) : '여기에 놓을 수 없습니다');
    return;
  }
  if (res.skipped === 'limit') ui.toast(limitToastText(list).replace('입니다', '') + ' — 추가하지 못했습니다');
  if (party) app.party.setPlacements(list);
  afterPlacementChange();
  sfx.ui();
  for (const p of res.added) effects.ring(p.x, p.z, 0.4, def.size > 1.3 ? 2.8 : 1.8, teamColor(team), 0.35);
}

function eraseAt(x, z) {
  const challenge = app.mode === 'challenge';
  if (partyActive()) { eraseOwnAt(x, z); return; }
  const bi = nearestIndex(app.teams.blue, x, z, 2.0);
  const ri = challenge ? -1 : nearestIndex(app.teams.red, x, z, 2.0);
  let removed = null;
  pushHistory();
  if (bi >= 0 && (ri < 0 || Math.hypot(app.teams.blue[bi].x - x, app.teams.blue[bi].z - z)
    <= Math.hypot(app.teams.red[ri].x - x, app.teams.red[ri].z - z))) {
    removed = app.teams.blue.splice(bi, 1)[0];
  } else if (ri >= 0) {
    removed = app.teams.red.splice(ri, 1)[0];
  }
  if (!removed) { history.pop(); return; }
  afterPlacementChange();
  effects.dust(x, z, 8);
  ui.toast('🧽 지움');
}

// 파티: 내 진영의 유닛만 지운다
function eraseOwnAt(x, z) {
  const my = app.party.myTeam;
  const list = app.teams[my] || [];
  const i = nearestIndex(list, x, z, 2.2);
  if (i < 0) { ui.toast('내 진영에 지울 유닛이 없습니다'); return; }
  pushHistory();
  const removed = list.splice(i, 1)[0];
  app.party.setPlacements(list);
  afterPlacementChange();
  effects.dust(removed.x, removed.z, 8);
  ui.toast('🧽 지움');
}

function applyPreset(id) {
  const p = PRESET_BY_ID[id];
  if (!p) return;
  pushHistory();
  app.mode = 'sandbox';
  app.challenge = null;
  app.teams.blue = p.blue.map(clone);
  app.teams.red = p.red.map(clone);
  app.arenaId = p.arena;
  app.showPresets = false;
  ui.el.presetPanel?.classList.add('hidden');
  ui.setMode('sandbox', null);
  stage.setArena(ARENA_BY_ID[p.arena]);
  if (phase !== 'preview') backToBuilder();
  refreshPreview();
  fitPreviewCamera();
  ui.render();
  saveState();
  ui.toast(`${p.emoji} ${p.name}`);
}

/* ───────────────────────────── 프리셋 · 챌린지 ───────────────────────────── */

function applyChallengeStage(stageDef) {
  app.mode = 'challenge';
  app.challenge = stageDef;
  app.activeTeam = 'blue';
  app.teams.blue = [];
  app.teams.red = stageDef.red.map(clone);
  app.arenaId = stageDef.arena;
  stage.setArena(ARENA_BY_ID[stageDef.arena]);
  app.showChallenges = false;
  history.length = 0;
  ui.setMode('challenge', stageDef);
  if (phase !== 'preview') backToBuilder();
  refreshPreview();
  fitPreviewCamera();
  ui.render();
  ui.toast(`⚔️ ${stageDef.id}단계 · 예산 ${stageDef.budget}${stageDef.desc ? ' — ' + stageDef.desc : ''}`);
}

function enterChallenge(stageDef) {
  if (!stageDef) return;
  if (stageDef.id > app.maxCleared + 1) { ui.toast('🔒 이전 단계를 먼저 클리어하세요'); return; }
  // 샌드박스로 돌아올 때 복원할 배치 백업 (첫 단계 진입 때 한 번만)
  if (!app.challenge) {
    sandboxBackup.teams = { blue: app.teams.blue.map(clone), red: app.teams.red.map(clone) };
    sandboxBackup.arena = app.arenaId;
  }
  applyChallengeStage(stageDef);
}

function leaveChallenge() {
  app.mode = 'sandbox';
  app.challenge = null;
  app.showChallenges = false;
  if (sandboxBackup.teams) {
    app.teams.blue = sandboxBackup.teams.blue.map(clone);
    app.teams.red = sandboxBackup.teams.red.map(clone);
  }
  if (sandboxBackup.arena) app.arenaId = sandboxBackup.arena;
  stage.setArena(ARENA_BY_ID[app.arenaId]);
  ui.setMode('sandbox', null);
  if (phase !== 'preview') backToBuilder();
  refreshPreview();
  fitPreviewCamera();
  ui.render();
  saveState();
}

/* ───────────────────────────── 배틀 진행 ───────────────────────────── */

function fitDistance() {
  const alive = (battle?.units || []).filter((u) => !u.dead);
  if (alive.length < 2) return 20;
  let maxD = 0;
  for (const a of alive) {
    for (const b of alive) {
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > maxD) maxD = d;
    }
  }
  const aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
  let narrow = 1;
  if (aspect < 0.52) narrow = 2.45;
  else if (aspect < 0.68) narrow = 2.2;
  else if (aspect < 0.85) narrow = 1.6;
  else if (aspect < 0.98) narrow = 1.15;
  return Math.max(11, Math.min(320, (maxD * 0.62 + 8.4) * narrow));
}

function fitPreviewCamera() {
  stage.camGoal.dist = previewFit();
  stage.camGoal.phi = 0.86;
  stage.camGoal.theta = 0.32;
  stage.camGoal.target.set(0, 1.0, 0);
}

function previewFit() {
  const aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
  // 배치된 유닛들이 화면에 알맞게 차도록 — 넓어진 전장(반경 198)에서도 유닛이 점처럼 작아지지 않게
  // 너무 멀리 잡지 않고 상한을 둔다. 전장 전체 조망은 줌 아웃(maxDist 720)으로.
  const fit = fitDistance() * (aspect < 1 ? 1.12 : 1.3);
  const cap = aspect < 0.62 ? 230 : aspect < 0.85 ? 215 : aspect < 1.05 ? 200 : 190;
  return Math.max(40, Math.min(cap, fit));
}

function startBattle() {
  // 파티: 방장만 시작할 수 있고, 모두 준비해야 한다
  if (app.mode === 'party' && app.party && app.party.active) {
    if (!app.party.isHost) { ui.toast('방장이 배틀을 시작합니다'); return; }
    if (!app.party.requestStart()) ui.toast('모든 참가자가 준비되어야 시작할 수 있습니다');
    return;
  }
  if (!app.teams.blue.length || !app.teams.red.length) return;
  if (possessUid != null) exitPossession(true);
  ui.hideUnitAction();
  if (app.mode === 'challenge' && app.challenge) {
    const left = challengeLeft();
    if (left < 0) { ui.toast('예산을 초과했습니다'); return; }
  }
  sfx.init();
  battle = createBattle({
    blue: app.teams.blue, red: app.teams.red, arenaId: app.arenaId,
    seed: (Math.random() * 1e9) | 0,
    mode: app.mode, challengeId: app.challenge?.id || null,
  });
  buildViews(battle.units);
  effects.clear();
  logSeen = 0;
  phase = 'battle';
  app.paused = false;
  app.focusUid = null;
  userZoomed = false;
  app.speed = 1;
  ui.hideBanner();
  ui.hideBuilder();
  stage.setFocusShift(0, 0);
  ui.showBattleUI();
  ui.setPaused(false);
  ui.setSpeed(1);
  ui.setFollow(app.follow);
  ui.setFocusTag(null);
  ui.buildBattle(battle);
  stage.camGoal.dist = fitDistance();
  stage.camGoal.phi = 0.7;
  stage.camGoal.target.set(0, 1.1, 0);
  syncLog();
  saveState();
  ui.toast(`⚔️ ${app.teams.blue.length} vs ${app.teams.red.length} 배틀 시작!`);
}

function backToBuilder() {
  if (possessUid != null) exitPossession(true);
  ui.hideUnitAction();
  phase = 'preview';
  ui.hideBanner();
  ui.hideBattleUI();
  ui.showBuilder();
  if (app.mode === 'party' && app.party && app.party.active) ui.renderParty(app.party.snapshotState());
  refreshPreview();
  fitPreviewCamera();
  updateFraming();
}

function togglePause() {
  if (phase !== 'battle') return;
  app.paused = !app.paused;
  ui.setPaused(app.paused);
}

// ⏹ 강제 종료 — 기다리지 않고 지금 전투를 끝내고 결과 배너를 띄운다.
//  · 조종 중 → 조종 해제, 일시정지 → 해제 (전투 시뮬레이션이 멈춰 있어도 판정은 그대로)
//  · 파티 방장 → 끝낸 전투를 모든 참가자에게 동기화 (전원 화면이 함께 종료)
//  · 파티 손님 → 방장 신호를 못 받아도 내 화면은 즉시 끝낸다 (방에는 그대로 남음)
function forceEndNow() {
  if (phase !== 'battle' || !battle) return;
  if (possessUid != null) exitPossession(true);
  if (app.paused) {
    app.paused = false;
    ui.setPaused(false);
  }
  ui.hideUnitAction();

  const s = partyActive() ? app.party : null;
  if (s && !s.isHost) {
    s.forceEndLocal();
    endBattle();
    ui.toast('⏹ 강제 종료 — 내 화면에서 끝냈습니다 (방에는 그대로 있음)');
    return;
  }

  forceEndBattle(battle);
  if (s) s.forceEnd();   // 방장: 손님에게 종료(end) + 종료 스냅샷을 즉시 전송
  endBattle();
  ui.toast(s ? '⏹ 강제 종료 — 모든 참가자 화면을 함께 끝냈습니다' : '⏹ 강제 종료 — 남은 전력으로 판정했습니다');
}

function endBattle() {
  if (phase !== 'battle') return;
  if (possessUid != null) exitPossession(true);
  ui.hideUnitAction();
  ui.setFocusTag(null);
  ui.setForceEnd(false);
  phase = 'ended';
  const summary = battleSummary(battle);
  const mvp = mvpOf(battle);
  sfx.victory();

  let opts = {};
  if (app.mode === 'party') {
    opts = { party: true };
  } else if (app.mode === 'challenge' && app.challenge) {
    const won = summary.winner === 'blue';
    const id = app.challenge.id;
    if (won && id > app.maxCleared) {
      app.maxCleared = Math.min(CHALLENGES.length, id);
      saveState();
      ui.buildChallenges();
    }
    opts = {
      challenge: { ...app.challenge, id },
      hasNext: won ? CHALLENGES.some((c) => c.id === id + 1) : false,
    };
  }

  ui.showBanner(summary, mvp, opts);
  ui.el.state.textContent = '전투 종료';
  if (mvp) {
    const v = viewByUid.get(mvp.uid);
    if (v) {
      effects.ring(mvp.x, mvp.z, 1, 4.5, 0xffd166, 1.1);
      effects.burst(mvp.x, 1.4, mvp.z, 0xffd166, 26, 5);
    }
  }
}

function syncLog() {
  if (!battle) return;
  const total = battle.logTotal || battle.log.length;
  if (total <= logSeen) return;
  const fresh = battle.log.slice(Math.max(0, battle.log.length - (total - logSeen)));
  logSeen = total;
  for (const entry of fresh) ui.pushLog(entry);
}

/* ───────────────────────────── 이벤트 처리 ───────────────────────────── */

const SK_COLORS = {
  roar: 0xffd166, pounce: 0x7ee8ff, charge: 0xffb066, slam: 0xc98a52,
  smash: 0xff9a3c, pack: 0x8fe36a, dive: 0xbfe8ff, chomp: 0x9ee06a,
  gore: 0xc08bff, evade: 0x6fe8d8, sprint: 0xffe066, gore2: 0xffb0a0,
  crunch: 0xffc247, sailSlash: 0x6fd8ff, hornCharge: 0xffa03c,
  packPounce: 0x9fe86a, flame: 0xff7a3a, titanSlam: 0xff5a3a,
  bloodFrenzy: 0xff5a8a, deepBite: 0xd8e8ff, tidalJaw: 0x6fd8ff,
  abyssVortex: 0x4a8aff, rockCrush: 0xc0a878, dragonBreath: 0xff6a2a,
  sneakStrike: 0xa8ff6a,
  featherStorm: 0xffe9a8, gasterBlast: 0x9ff4ff, divineWing: 0xffe9a8, kingPig: 0xffd76a,
  tuskQuake: 0xffd9a0, tripleVenom: 0x9bf06a, kongQuake: 0xffb066, heroPunch: 0xffd166,
  fireNova: 0xff7a2a, tidalCrush: 0x4fd3ff, vineGrasp: 0x8dff7a, chainStorm: 0xffe85a, frostStorm: 0xbdf2ff,
  shieldCharge: 0xc8d8ff, lastGreatsword: 0xffc23a, arrowVolley: 0xd8e8a0, shadowSlash: 0xc8a0ff,
  iaiSlash: 0xdff2ff, sixShooter: 0xffd98a, grenadeToss: 0x9ecf7a, dualFanFire: 0xffe08a,
  healWave: 0x9bff9a, crabCrush: 0xffb04a, mutantFlurry: 0xc6ff9a,
  adminCmd: 0xffd24a, systemHack: 0x6bff9a, armorShell: 0xffa040,
  gatlingStorm: 0xfff0b0, precisionShot: 0xdfefff,
};

function handleEvent(ev) {
  const target = viewByUid.get(ev.uid);
  switch (ev.type) {
    case 'attack': {
      if (target) triggerAttack(target.rig);
      if (ev.ranged) sfx.whoosh();
      break;
    }
    case 'shot': {
      if (target) { triggerShoot(target.rig); sfx.gun(ev.kind); }
      effects.flash(ev.x, ev.y, ev.z, 0.5, ev.color || 0xffe08a, 0.12);
      break;
    }
    case 'beam': {
      if (target) { triggerShoot(target.rig); sfx.laser(); }
      effects.beam(ev.x, ev.y, ev.z, ev.x2, ev.y - 0.2, ev.z2, ev.color || 0x6fe8ff, 0.24);
      effects.flash(ev.x, ev.y, ev.z, 0.8, ev.color || 0x6fe8ff, 0.18);
      stage.shake = Math.max(stage.shake, 0.08);
      break;
    }
    case 'bulletHit': {
      effects.burst(ev.x, ev.y, ev.z, ev.color || 0xffe08a, 6, 3.4);
      break;
    }
    case 'explosion': {
      effects.explosion(ev.x, ev.y, ev.z, ev.r || 3, ev.color || 0xff8a4a);
      sfx.boom();
      stage.shake = Math.max(stage.shake, 0.3);
      break;
    }
    case 'flame': {
      effects.flame(ev.tx, 1.2, ev.tz, ev.r || 3, 0xff7a3a);
      effects.beam(ev.x, 1.6, ev.z, ev.tx, 1.0, ev.tz, 0xff7a3a, 0.3);
      sfx.flame();
      break;
    }
    case 'hit': {
      const crit = !!ev.crit;
      effects.damage(ev.x, ev.y, ev.z, ev.dmg, { crit, dot: ev.dot });
      if (!ev.dot) {
        effects.burst(ev.x, ev.y - 0.5, ev.z, crit ? 0xffd54a : 0xffbb7a, crit ? 15 : 7, crit ? 5.5 : 3.6);
        if (target) {
          triggerHurt(target.rig);
          effects.slash(ev.x, ev.y - 0.15, ev.z, Math.random() * 6, crit ? 2 : 1.4, crit ? 0xfff0c0 : 0xffe8d0);
        }
        if (crit) { sfx.crit(); stage.shake = Math.max(stage.shake, 0.13); }
        else if (ev.dmg > 28) { sfx.hit(true); stage.shake = Math.max(stage.shake, 0.06); }
        else sfx.hit(false);
      }
      break;
    }
    case 'evade': {
      effects.evade(ev.x, 1.9, ev.z);
      if (target) effects.ring(ev.x, ev.z, 0.6, 1.5, 0x8fe3ff, 0.32);
      break;
    }
    case 'block': {
      effects.text(ev.x, 1.9, ev.z, '막음', { color: '#9fd0ff', size: 0.7, life: 0.6 });
      effects.ring(ev.x, ev.z, 0.5, 1.3, 0x9fd0ff, 0.3);
      sfx.clang();
      break;
    }
    case 'bash': {
      if (target) effects.burst(target.u.x, 1.2, target.u.z, 0xc8d0e0, 8, 4);
      break;
    }
    case 'skill': {
      if (target) triggerSkill(target.rig);
      const color = SK_COLORS[ev.kind] || 0xffd166;
      const def = ev.uid ? battle.units.find((u) => u.uid === ev.uid)?.def : null;
      effects.ring(ev.x, ev.z, 0.7, def ? (def.skill.radius || 3) * 1.15 : 3.4, color, 0.5);
      effects.flash(ev.x, 1.5, ev.z, 1.2, color, 0.26);
      effects.burst(ev.x, 1.3, ev.z, color, 8, 3.6);
      effects.text(ev.x, 3.4, ev.z, ev.name || '', { color: '#ffe3a0', size: 0.72, life: 1.1 });
      sfx.skill(ev.kind);
      if (target) {
        target.el.el.classList.add('skill');
        setTimeout(() => target.el?.el.classList.remove('skill'), 900);
      }
      break;
    }
    case 'burst':
    case 'quake': {
      const color = SK_COLORS[ev.kind] || 0xffd166;
      const rr = ev.r || 4;
      effects.ring(ev.x, ev.z, Math.max(1, rr * 0.25), rr * 1.1, color, 0.42);
      effects.dust(ev.x, ev.z, ev.type === 'quake' ? 22 : 12, 0xcfc0a0);
      stage.shake = Math.max(stage.shake, ev.big ? 0.55 : ev.type === 'quake' ? 0.4 : 0.2);
      break;
    }
    case 'tail': {
      effects.ring(ev.x, ev.z, 1.2, 5.2, 0xffc247, 0.44);
      break;
    }
    case 'featherRain': {
      effects.featherRain(ev.x, ev.z, ev.r || 5.8);
      sfx.feather();
      break;
    }
    case 'beakSlam': {
      effects.ring(ev.x, ev.z, 0.9, (ev.r || 6.4) * 1.15, 0xffc247, 0.5);
      effects.dust(ev.x, ev.z, 24, 0xe8d9b0);
      effects.burst(ev.x, 1.2, ev.z, 0xffd24a, 26, 7);
      sfx.slam();
      stage.shake = Math.max(stage.shake, 0.5);
      break;
    }
    case 'eggLaunch': {
      effects.flash(ev.tx, 1.0, ev.tz, 1.4, 0xffd24a, 0.2);
      effects.ring(ev.tx, ev.tz, 0.6, 3.0, 0xffd24a, 0.4);
      break;
    }
    case 'gasterBlast': {
      effects.gasterBlast(ev.x, ev.z, ev.ang || 0, ev.len || 26);
      sfx.gaster();
      stage.shake = Math.max(stage.shake, 0.36);
      break;
    }
    case 'divineWing': {
      effects.divineWing(ev.x, ev.z, ev.r || 7.4, ev.ang || 0);
      sfx.feather();
      sfx.slam();
      stage.shake = Math.max(stage.shake, 0.55);
      break;
    }
    case 'featherBombard': {
      effects.featherBombard(ev.tx, ev.tz, ev.r || 2.4);
      sfx.feather();
      break;
    }
    case 'lightJudgment': {
      effects.lightJudgment(ev.x, ev.z, ev.ang || 0, ev.len || 24);
      sfx.gaster();
      stage.shake = Math.max(stage.shake, 0.3);
      break;
    }
    case 'pigQuake': {
      effects.pigQuake(ev.x, ev.z, ev.r || 7.6);
      sfx.slam();
      sfx.roar();
      stage.shake = Math.max(stage.shake, 0.6);
      break;
    }
    case 'royalCharge': {
      effects.royalCharge(ev.x, ev.z, ev.ang || 0, ev.len || 9);
      sfx.whoosh();
      stage.shake = Math.max(stage.shake, 0.3);
      break;
    }
    case 'kingRoar': {
      effects.kingRoar(ev.x, ev.z, ev.r || 8.2);
      sfx.roar();
      stage.shake = Math.max(stage.shake, 0.28);
      break;
    }
    case 'boneBarrage': {
      effects.boneBarrage(ev.x, ev.z, ev.ang || 0);
      sfx.bones();
      break;
    }
    case 'boneSpikes': {
      effects.boneSpikes(ev.x, ev.z, ev.r || 6.4);
      sfx.bones();
      stage.shake = Math.max(stage.shake, 0.26);
      break;
    }
    case 'blink': {
      effects.blink(ev.x, ev.z, ev.x2 == null ? ev.x : ev.x2, ev.z2 == null ? ev.z : ev.z2);
      sfx.blink();
      break;
    }
    case 'gasterHand': {
      effects.gasterHand(ev.x, ev.z, ev.side || 1, ev.r || 4.4);
      sfx.gasterHand();
      stage.shake = Math.max(stage.shake, 0.5);
      break;
    }
    case 'rudeAttack': {
      effects.rudeHand(ev.x, ev.z, ev.i || 0);
      sfx.rude();
      break;
    }
    case 'rudeText': {
      effects.rudeText(ev.x, ev.z, ev.text || '🖕 불미스러운 공격!');
      break;
    }
    case 'tripleVenom': {
      effects.venomBreath(ev.x, ev.z, ev.ang || 0, ev.r || 12);
      sfx.venom();
      break;
    }
    case 'chestBeat': {
      effects.chestBeat(ev.x, 2.2, ev.z);
      sfx.chest();
      stage.shake = Math.max(stage.shake, 0.22);
      break;
    }
    case 'tuskQuakeLand': {
      effects.tuskQuakeGround(ev.x, ev.z, ev.r || 4.8);
      sfx.slam();
      stage.shake = Math.max(stage.shake, 0.52);
      break;
    }
    case 'heroStrike': {
      const style = ev.style || 'power';
      if (style === 'rapid') {
        effects.burst(ev.x, 1.3 + ((ev.i || 0) % 3) * 0.28, ev.z, 0xffe066, 6, 3.6);
        effects.slash(ev.x, 1.2 + ((ev.i || 0) % 3) * 0.3, ev.z, Math.random() * 6, 1.2, 0xfff0c0);
        sfx.hero('rapid');
      } else if (style === 'uppercut') {
        effects.ring(ev.x, ev.z, 0.5, 4.2, 0xffd166, 0.5);
        effects.flash(ev.x, 1.4, ev.z, 1.8, 0xffe9a8, 0.28);
        effects.burst(ev.x, 1.2, ev.z, 0xfff2b0, 20, 6.5, { grav: -2 });
        effects.text(ev.x, 3.2, ev.z, '어퍼컷!', { color: '#ffe066', size: 0.9, crit: true, life: 1.0 });
        sfx.hero('uppercut');
        stage.shake = Math.max(stage.shake, 0.36);
      } else {
        effects.flash(ev.x, 1.4, ev.z, 2.2, 0xffe9a8, 0.3);
        effects.ring(ev.x, ev.z, 0.6, 4.6, 0xffd166, 0.45);
        effects.slash(ev.x, 1.3, ev.z, Math.random() * 6, 2.4, 0xfff0c0);
        effects.burst(ev.x, 1.3, ev.z, 0xffd166, 22, 7);
        effects.text(ev.x, 3.2, ev.z, '강력펀치!', { color: '#ffe066', size: 0.9, crit: true, life: 1.0 });
        sfx.hero('power');
        stage.shake = Math.max(stage.shake, 0.46);
      }
      break;
    }
    case 'heroCombo': {
      effects.text(ev.x, 4.0, ev.z, `연속펀치! ×${ev.count || 0}`, { color: '#ffe066', size: 0.95, life: 1.2 });
      effects.ring(ev.x, ev.z, 0.6, 3.4, 0xffd166, 0.42);
      break;
    }
    case 'chainLightning': {
      effects.chainLightning(
        ev.x, ev.z,
        ev.x2 == null ? ev.x : ev.x2, ev.z2 == null ? ev.z : ev.z2,
        ev.y == null ? 1.5 : ev.y, ev.y2 == null ? 1.0 : ev.y2,
      );
      sfx.tesla();
      if (target) triggerSkill(target.rig);
      break;
    }
    case 'golemFire': {
      effects.golemFire(ev.x, ev.z, ev.r || 6.8);
      sfx.golemFire();
      stage.shake = Math.max(stage.shake, 0.42);
      break;
    }
    case 'golemWave': {
      effects.golemWave(ev.x, ev.z, ev.r || 7.2);
      sfx.golemWave();
      stage.shake = Math.max(stage.shake, 0.4);
      break;
    }
    case 'golemVine': {
      effects.golemVine(ev.x, ev.z, ev.r || 6.6);
      sfx.golemVine();
      stage.shake = Math.max(stage.shake, 0.2);
      break;
    }
    case 'golemBolt': {
      effects.golemBolt(ev.x, ev.z, ev.x2 == null ? ev.x : ev.x2, ev.z2 == null ? ev.z : ev.z2);
      sfx.golemBolt();
      stage.shake = Math.max(stage.shake, 0.16);
      break;
    }
    case 'golemFrost': {
      effects.golemFrost(ev.x, ev.z, ev.r || 7);
      sfx.golemFrost();
      stage.shake = Math.max(stage.shake, 0.34);
      break;
    }
    case 'heal': {
      effects.text(ev.x, 2.2, ev.z, `+${ev.amount || 0}`, { color: '#8dff9a', size: 0.8, life: 0.85 });
      if (target) effects.ring(ev.x, ev.z, 0.5, 1.6, 0x8dff9a, 0.4);
      break;
    }
    case 'healPulse': {
      effects.healPulse(ev.x, ev.z, ev.r || 9);
      sfx.heal();
      if (target) triggerSkill(target.rig);
      break;
    }
    case 'spikeHit': {
      effects.spikeHit(ev.x, ev.z);
      break;
    }
    /* ── 전사 8종 ── */
    case 'volley': {
      if (target) { triggerShoot(target.rig); sfx.gun(ev.kind); }
      effects.volley(ev.x, ev.y == null ? 1.5 : ev.y, ev.z, ev.color || 0xffe08a, ev.count || 6);
      break;
    }
    case 'arrowVolley': {
      effects.arrowVolley(ev.x, ev.z, ev.ang || 0);
      sfx.bow();
      break;
    }
    case 'shadowSlash': {
      effects.shadowSlash(ev.x, ev.z, ev.ang || 0);
      sfx.ninja();
      break;
    }
    case 'iaiSlash': {
      effects.iaiSlash(ev.x, ev.z, ev.ang || 0, ev.len || 6.4);
      sfx.blade();
      stage.shake = Math.max(stage.shake, 0.26);
      break;
    }
    case 'goldWave': {
      effects.goldWave(ev.x, ev.z, ev.x2, ev.z2, ev.r || 6.8);
      sfx.shockwave();
      stage.shake = Math.max(stage.shake, 0.62);
      break;
    }
    case 'shieldCharge': {
      effects.shieldCharge(ev.x, ev.z, ev.ang || 0);
      sfx.shieldBash();
      break;
    }
    case 'grenadeThrow': {
      effects.grenadeThrow(ev.x, ev.z, ev.tx == null ? ev.x : ev.tx, ev.tz == null ? ev.z : ev.tz);
      sfx.grenade();
      break;
    }
    /* ── 신규 8종 (힐러·크랩·사마귀·운영자·해커·탱크·전차·스나이퍼) ── */
    case 'healWave': {
      effects.healWave(ev.x, ev.z, ev.r || 6.6);
      sfx.healWave();
      if (target) triggerSkill(target.rig);
      break;
    }
    case 'holyNova': {
      effects.holyNova(ev.x, ev.z, ev.r || 6.6);
      sfx.healWave();
      stage.shake = Math.max(stage.shake, 0.26);
      break;
    }
    case 'crabCrush': {
      effects.crabCrush(ev.x, ev.z, ev.ang || 0, ev.r || 5);
      sfx.crabCrush();
      stage.shake = Math.max(stage.shake, 0.5);
      break;
    }
    case 'armorBreak': {
      effects.armorBreak(ev.x, ev.z);
      break;
    }
    case 'mantisFlurry': {
      effects.mantisFlurry(ev.x, ev.z, ev.ang || 0, ev.count || 4);
      sfx.mantis();
      stage.shake = Math.max(stage.shake, 0.22);
      break;
    }
    case 'adminBan': {
      effects.adminBan(ev.x, ev.z, ev.r || 6.4);
      sfx.adminBan();
      stage.shake = Math.max(stage.shake, 0.55);
      break;
    }
    case 'adminBuff': {
      effects.adminBuff(ev.x, ev.z, ev.r || 8);
      sfx.adminBuff();
      break;
    }
    case 'adminDelete': {
      effects.adminDelete(ev.x, ev.z, ev.ang || 0, ev.len || 22);
      sfx.adminDelete();
      stage.shake = Math.max(stage.shake, 0.3);
      break;
    }
    case 'systemHack': {
      effects.systemHack(ev.x, ev.z, ev.ang || 0, ev.count || 10);
      sfx.hack();
      stage.shake = Math.max(stage.shake, 0.18);
      break;
    }
    case 'tankFire': {
      effects.tankFire(ev.x, ev.z, ev.ang || 0);
      sfx.tankCannon();
      if (target) triggerShoot(target.rig);
      stage.shake = Math.max(stage.shake, 0.42);
      break;
    }
    case 'gatlingStorm': {
      effects.gatlingStorm(ev.x, ev.z, ev.ang || 0, ev.count || 14);
      sfx.gatling();
      if (target) triggerShoot(target.rig);
      break;
    }
    case 'sniperShot': {
      effects.sniperShot(ev.x, ev.z, ev.x2 == null ? ev.x : ev.x2, ev.z2 == null ? ev.z : ev.z2);
      sfx.sniper();
      if (target) triggerShoot(target.rig);
      stage.shake = Math.max(stage.shake, 0.2);
      break;
    }
    case 'dashStart': sfx.whoosh(); break;    case 'dashHit': effects.burst(ev.x, 1.0, ev.z, 0xffe0a0, 10, 4); break;
    case 'takeoff': effects.ring(ev.x, ev.z, 0.6, 3, 0xcfeaff, 0.4); break;
    case 'diveLand': {
      effects.ring(ev.x, ev.z, 0.8, 4.2, 0xcfeaff, 0.5);
      effects.dust(ev.x, ev.z, 14, 0xe8f2ff);
      stage.shake = Math.max(stage.shake, 0.2);
      break;
    }
    case 'chomp': effects.flash(ev.x, 1.2, ev.z, 1.2, 0x9ee06a, 0.25); break;
    case 'vortex': {
      const c = SK_COLORS.abyssVortex;
      effects.ring(ev.x, ev.z, 0.8, (ev.r || 6) * 1.1, c, 0.7);
      effects.ring(ev.x, ev.z, (ev.r || 6) * 0.4, (ev.r || 6) * 0.95, 0x9fd8ff, 0.55);
      effects.burst(ev.x, 1.2, ev.z, c, 26, 5.5);
      stage.shake = Math.max(stage.shake, 0.45);
      break;
    }
    case 'rockCrush': {
      effects.ring(ev.x, ev.z, 0.8, (ev.r || 5) * 1.05, SK_COLORS.rockCrush, 0.55);
      effects.dust(ev.x, ev.z, 26, 0xb8a88c);
      break;
    }
    case 'tidalWave': {
      effects.ring(ev.x, ev.z, 0.6, 3.4, SK_COLORS.tidalJaw, 0.4);
      effects.dust(ev.x, ev.z, 10, 0xbfe0f0);
      break;
    }
    case 'buff': {
      if (target) effects.ring(target.u.x, target.u.z, 0.5, 1.8, 0x8fe36a, 0.45);
      break;
    }
    case 'stun': {
      if (target) effects.flash(target.u.x, 2.0, target.u.z, 0.8, 0xffe066, 0.25);
      break;
    }
    case 'launch': {
      if (target) effects.ring(target.u.x, target.u.z, 0.4, 1.6, 0xffd0a0, 0.3);
      break;
    }
    case 'land': {
      effects.dust(ev.x, ev.z, Math.min(14, 4 + Math.round((ev.force || 3) * 1.4)));
      break;
    }
    case 'death': {
      effects.burst(ev.x, 1.0, ev.z, 0xff8a5c, ev.heavy > 12 ? 30 : 20, 6);
      effects.dust(ev.x, ev.z, 12);
      effects.ring(ev.x, ev.z, 0.5, 3.2, 0xff6a4a, 0.6);
      sfx.death();
      stage.shake = Math.max(stage.shake, 0.28);
      break;
    }
    case 'end': endBattle(); break;
    default: break;
  }
}

/* ───────────────────────────── 프레임 갱신 ───────────────────────────── */

const tmpVec = new THREE.Vector3();
const tmpFocus = new THREE.Vector3();

function shortestAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function updateViews(dt, adt) {
  const w = canvas.clientWidth || 1;
  const h = canvas.clientHeight || 1;
  const cam = stage.camera;
  const many = views.length > 42;
  const focusUid = app.focusUid;
  for (const v of views) {
    const u = v.u;
    const k = 1 - Math.exp(-dt * 24);
    v.x += (u.x - v.x) * k;
    v.z += (u.z - v.z) * k;
    const rig = v.rig;
    const hover = u.def.airborne && !u.dead ? 0.62 + Math.sin(performance.now() * 0.003 + u.uid) * 0.1 : 0;
    rig.group.position.set(v.x, u.y + hover, v.z);
    rig.group.rotation.y += shortestAngle(u.facing - rig.group.rotation.y) * Math.min(1, dt * 14);
    rig.group.rotation.x = u.dead ? 0 : (u.spin || 0);
    // 자동 포탑 — 포신만 목표를 향해 돌아간다
    if (rig.barrel) {
      const aim = u.aimYaw == null ? u.facing : u.aimYaw;
      const want = shortestAngle(aim - rig.group.rotation.y);
      rig.barrel.rotation.y += shortestAngle(want - rig.barrel.rotation.y) * Math.min(1, dt * 9);
    }
    // 터진 지뢰는 화면에서 사라진다
    if (u.dead && u.def.id === 'landmine' && rig.group.visible) rig.group.visible = false;

    const moved = Math.hypot(u.x - v.lastX, u.z - v.lastZ) / Math.max(dt, 0.0001);
    v.lastX = u.x; v.lastZ = u.z;

    animateRig(rig, {
      dt: adt,
      moving: u.moving && !u.dead,
      speed: moved,
      attack: rig.attack,
      skill: rig.skill,
      hurt: rig.hurt,
      dead: u.dead,
      air: u.y > 0.35 || !!u.def.airborne,
    });
    // 사망 연출(animateRig)이 y 를 덮어쓰므로 공중에 뜬 높이를 다시 더한다
    if (u.y > 0) rig.group.position.y += u.y;

    const el = v.el.el;
    const hidePlate = many && app.focusUid !== u.uid;
    el.classList.toggle('hide', hidePlate);
    if (u.dead) {
      el.classList.add('dead');
    } else if (hidePlate) {
      el.classList.remove('dead');
      continue;
    } else {
      el.classList.remove('dead');
      const tmp = tmpVec.set(u.x, u.y + hover + rig.height * 0.92 + 0.42, u.z).project(cam);
      if (tmp.z > 1 || tmp.z < -1) {
        el.style.visibility = 'hidden';
      } else {
        el.style.visibility = 'visible';
        el.style.left = `${(tmp.x * 0.5 + 0.5) * w}px`;
        el.style.top = `${(-tmp.y * 0.5 + 0.5) * h}px`;
        const ratio = Math.max(0, u.hp / u.maxHp);
        v.bar.style.width = `${(ratio * 100).toFixed(1)}%`;
      }
    }
  }
}

function focusPoint() {
  let x = 0, z = 0, n = 0;
  for (const u of battle?.units || []) {
    if (u.dead) continue;
    x += u.x; z += u.z; n++;
  }
  if (!n) return tmpFocus.set(0, 1.2, 0);
  return tmpFocus.set(x / n, 1.3, z / n);
}

let last = performance.now();
let acc = 0;

/* ───────────────────────── 유닛 직접 조종 상태 ───────────────────────── */
let possessUid = null;
// 카메라가 보는 방향(라디안). 조종 중 이동·공격 기준이 된다.
let aimYaw = 0;
let fireHeld = false;
let skillHeld = false;
let attackQueued = false;
let skillQueued = false;
const keys = new Set();
const joy = { x: 0, y: 0 };
let joyPid = null;
// PC 마우스 클릭 공격 — 공격 버튼(터치)과 입력원을 따로 둬서 서로 끊지 않게 한다
let mouseFire = false;
let mouseFirePid = null;
let lastCtlAt = 0;
const POSSESS_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'KeyE', 'ShiftLeft', 'ShiftRight',
]);

function partyGuest() {
  return !!(app.mode === 'party' && app.party && app.party.active && !app.party.isHost);
}

function canPossess(u) {
  if (!u || u.dead || u.isStructure) return false;
  // 파티에서는 각자 자기 진영 유닛만 조종한다 (방장·손님 동일 규칙)
  if (app.mode === 'party' && app.party && app.party.active && u.team !== app.party.myTeam) return false;
  return true;
}

// 조종 입력 (키보드 + 조이스틱) → 시뮬레이션 입력
function possessionInput() {
  let mx = 0, mz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  mx += joy.x;
  mz -= joy.y;
  const l = Math.hypot(mx, mz);
  if (l > 1) { mx /= l; mz /= l; }
  return {
    mx, mz,
    atk: fireHeld || mouseFire || keys.has('Space'),
    sk: skillHeld || keys.has('KeyE') || keys.has('ShiftLeft') || keys.has('ShiftRight'),
    yaw: stage.cam.theta + Math.PI,
  };
}

// 조이스틱을 완전히 놓는다 — 추적 중인 손가락(joyPid)까지 지운다
function endJoy() {
  joyPid = null;
  resetJoyKnob();
}

function resetJoyKnob() {
  joy.x = 0; joy.y = 0;
  const zone = document.getElementById('joy-zone');
  const knob = document.getElementById('joy-knob');
  zone?.classList.remove('active');
  if (knob) knob.style.transform = 'translate(0px, 0px)';
}

function enterPossession(uid) {
  if (phase !== 'battle' || !battle) return;
  const u = unitByUid(battle, uid);
  if (!u) { ui.toast('조종할 유닛을 찾을 수 없습니다'); return; }
  if (!canPossess(u)) {
    ui.toast(u.isStructure ? '💣 아이템은 조종할 수 없습니다' : '내 진영 유닛만 조종할 수 있습니다');
    return;
  }
  sfx.init();
  possessUid = uid;
  app.focusUid = uid;
  app.follow = true;
  app.possessing = true;
  aimYaw = u.facing + Math.PI;
  stage.camGoal.theta = aimYaw;
  stage.camGoal.phi = 0.3;
  stage.camGoal.dist = 4.2 + (u.def.size || 1) * 2.6;
  stage.camGoal.target.set(u.x, u.y + 1.1, u.z);
  userZoomed = true;
  if (!partyGuest()) possessUnit(battle, uid, app.party && app.party.active ? app.party.myPid : null);
  else app.party?.control(uid, { mx: 0, mz: 0, atk: false, sk: false, yaw: aimYaw });
  ui.setFollow(true);
  ui.setFocusTag(null);
  ui.setPossess(true, u);
  ui.toast(`🎮 ${u.emoji} ${u.def.short || u.name} 직접 조종 — Esc 로 해제`);
}

function exitPossession(quiet = false) {
  if (possessUid == null) return;
  const uid = possessUid;
  possessUid = null;
  app.possessing = false;
  fireHeld = false;
  skillHeld = false;
  attackQueued = false;
  skillQueued = false;
  keys.clear();
  mouseFire = false;
  mouseFirePid = null;
  endJoy();
  if (battle) {
    if (partyGuest()) app.party?.control(uid, { release: true });
    else releasePossession(battle, uid);
  }
  ui.setPossess(false);
  ui.hideUnitAction();
  ui.setFocusTag(null);
  app.focusUid = null;
  userZoomed = false;
  if (phase === 'battle') {
    stage.camGoal.dist = fitDistance();
    stage.camGoal.phi = 0.7;
  }
  if (!quiet) ui.toast('❌ 조종 해제 — AI 자동 전투로 복귀');
}

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.05, Math.max(0.0005, rawDt));

  if (battle && (phase === 'battle' || phase === 'ended')) {
    const partySession = (app.mode === 'party' && app.party && app.party.active) ? app.party : null;
    const guestBattle = !!(partySession && !partySession.isHost);
    // 파티 손님은 시뮬레이션을 돌리지 않고 방장 스냅샷만 그린다
    if (phase === 'battle' && !app.paused && !battle.over && !guestBattle) {
      acc += dt * app.speed;
      let guard = 0;
      while (acc >= FIXED && guard < 20) {
        step(battle, FIXED);
        acc -= FIXED;
        guard++;
      }
    }
    if (partySession) partySession.tick(dt);
    const evs = drainEvents(battle);
    for (const ev of evs) handleEvent(ev);
    effects.syncProjectiles(battle.projectiles || []);
    syncLog();
    ui.updateBattle(battle);
  }

  const adt = app.paused ? 0 : dt * (phase === 'battle' ? app.speed : 1);
  updateViews(dt, adt);
  effects.update(app.paused ? 0 : dt * (phase === 'battle' ? app.speed : 1));

  // 파티 로비·배치 단계에서도 연결을 유지한다
  if (phase === 'preview' && app.mode === 'party' && app.party && app.party.active) {
    app.party.tick(dt);
    if (partyPreviewDirty && performance.now() - partyPreviewAt > 110) {
      partyPreviewDirty = false;
      partyPreviewAt = performance.now();
      refreshPreview();
      ui.render();
    }
  }

  // ── 직접 조종: 입력 전달 · 3인칭 카메라 ──
  let possessFocus = null;
  if (possessUid != null) {
    const pv = viewByUid.get(possessUid);
    const pu = pv ? pv.u : null;
    if (!pu || pu.dead) {
      const wasName = pu ? `${pu.emoji} ${pu.def.short || pu.name}` : '유닛';
      exitPossession(true);
      ui.toast(`💀 ${wasName}이(가) 쓰러져 조종이 해제됐습니다`);
    } else {
      const input = possessionInput();
      const canAtk = (pu.attackTimer || 0) <= 0.02;
      const canSkill = (pu.skillTimer || 0) <= 0.02;
      if (attackQueued) input.atk = true;
      if (skillQueued) input.sk = true;
      aimYaw = input.yaw;
      if (!partyGuest()) setUnitInput(pu, input);
      else if (app.party && performance.now() - lastCtlAt > 55) {
        lastCtlAt = performance.now();
        app.party.control(possessUid, input);
      }
      if (attackQueued && canAtk) attackQueued = false;
      if (skillQueued && canSkill) skillQueued = false;
      possessFocus = tmpFocus2.set(pu.x, pu.y + 1.05, pu.z);
      stage.camGoal.dist = 4.2 + (pu.def.size || 1) * 2.6;
      stage.camGoal.phi = Math.max(0.1, Math.min(0.95, stage.camGoal.phi));
      ui.updatePossess({
        skillCd: pu.skillTimer || 0,
        attackCd: pu.attackTimer || 0,
      });
    }
  }

  let follow = null;
  if (app.focusUid) {
    const fv = viewByUid.get(app.focusUid);
    if (!fv || fv.u.dead) {
      app.focusUid = null;
      ui.setFocusTag(null);
      ui.hideUnitAction();
    }
  }
  if (possessFocus) {
    // 3인칭: 유닛 등 뒤·약간 위에서 부드럽게 따라간다
    stage.camGoal.target.copy(possessFocus);
  } else if (phase === 'battle' && app.follow) {
    const fv = app.focusUid ? viewByUid.get(app.focusUid) : null;
    follow = fv && !fv.u.dead ? tmpFocus2.set(fv.x, 1.4, fv.z) : focusPoint();
  }
  if (phase === 'battle' && !userZoomed && !possessFocus && battle) {
    const want = app.focusUid ? 14 : fitDistance();
    stage.camGoal.dist += (want - stage.camGoal.dist) * Math.min(1, dt * 0.9);
  }
  stage.update(dt, { follow, autoRotate: false });
}
const tmpFocus2 = new THREE.Vector3();

/* ───────────────────────────── 입력 ───────────────────────────── */

const pointers = new Map();
let pinchDist = 0;
let tapInfo = null;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture?.(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) pinchDist = twoFingerDist();
  if (pointers.size === 1) tapInfo = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
}, { passive: true });

canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (p) {
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (tapInfo) tapInfo.moved += Math.hypot(dx, dy);
    if (pointers.size === 1) {
      if (tapInfo && tapInfo.moved > 8) stage.orbit(dx, dy);
    } else if (pointers.size === 2) {
      const d = twoFingerDist();
      if (pinchDist > 0 && d > 0) { stage.zoom(pinchDist / d); userZoomed = true; }
      pinchDist = d;
    }
  }
  // 배치 고스트
  if (phase === 'preview' && pointers.size <= 1) {
    const g = groundFromEvent(e);
    if (g) {
      const def = CREATURE_BY_ID[app.selected];
      let x = g.x, z = g.z;
      if (partyActive() && !app.eraser) {
        const c = clampSide(app.party.myTeam, x, z, false, app.party.teams);
        x = c.x; z = c.z;
      } else if (!app.free && !app.eraser) {
        if (app.activeTeam === 'blue' && x > -1) x = -1;
        if (app.activeTeam === 'red' && x < 1) x = 1;
      }
      const rad = Math.hypot(x, z);
      const max = TUNING.ARENA_RADIUS - 0.8;
      if (rad > max) { x = (x / rad) * max; z = (z / rad) * max; }
      stage.setGhost(x, z, app.eraser ? 0xff8a3a : teamColor(app.activeTeam), def ? Math.max(0.7, def.size * 0.85) : 1);
    }
  }
}, { passive: true });

function twoFingerDist() {
  const arr = [...pointers.values()];
  if (arr.length < 2) return 0;
  return Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
}

function endPointer(e) {
  const wasTap = tapInfo && tapInfo.moved < 10 && performance.now() - tapInfo.t < 700;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinchDist = 0;
  if (pointers.size === 0) {
    stage.hideGhost();
    tapInfo = null;
  }
  if (!wasTap) { tapInfo = null; return; }
  tapInfo = null;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  handleTap(e);
}

function handleTap(e) {
  // 조종 중에는 탭으로 추적 대상이 바뀌지 않는다
  if (possessUid != null) return;
  if (phase === 'battle' || phase === 'ended') {
    // 유닛 탭 → 그 유닛 따라가기
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    let best = null, bestD = 78;
    for (const v of views) {
      if (v.u.dead) continue;
      const p = tmpVec.set(v.x, v.u.y + 0.9, v.z).project(stage.camera);
      if (p.z > 1 || p.z < -1) continue;
      const sx = (p.x * 0.5 + 0.5) * rect.width;
      const sy = (-p.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestD) { bestD = d; best = v; }
    }
    if (best) {
      app.focusUid = best.u.uid;
      app.follow = true;
      ui.setFollow(true);
      ui.setFocusTag(`${best.u.emoji} ${best.u.def.short || best.u.name} 추적 중 · 빈 곳을 탭하면 해제`);
      ui.showUnitAction(best.u);
      ui.toast(`🎯 ${best.u.name} 시점`);
      userZoomed = false;
    } else {
      app.focusUid = null;
      ui.setFocusTag(null);
      ui.hideUnitAction();
    }
    return;
  }

  if (phase !== 'preview') return;
  const g = groundFromEvent(e);
  if (!g) return;
  if (app.eraser) eraseAt(g.x, g.z);
  else placeAt(g.x, g.z);
}

canvas.addEventListener('pointerup', endPointer, { passive: true });
canvas.addEventListener('pointercancel', (e) => {
  pointers.delete(e.pointerId);
  tapInfo = null;
  stage.hideGhost();
}, { passive: true });
canvas.addEventListener('pointerleave', () => { stage.hideGhost(); }, { passive: true });

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  stage.zoom(e.deltaY > 0 ? 1.08 : 0.93);
  userZoomed = true;
}, { passive: false });

// iOS/iPadOS Safari: 핀치(제스처)·멀티터치·더블탭 확대/축소와 dblclick 차단
['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => {
  document.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
});
// 두 손가락 터치 중 브라우저 페이지 자체의 핀치 줌 방지.
// 전장 카메라 확대·축소는 캔버스 pointer 이벤트로 처리하므로 그대로 동작한다.
document.addEventListener('touchmove', (e) => {
  if (e.touches && e.touches.length > 1 && e.cancelable) e.preventDefault();
}, { passive: false });
document.addEventListener('dblclick', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
// 더블탭(330ms 이내 같은 자리 두 번째 탭) 확대 방지.
// 버튼·유닛 카드·목록·패널처럼 빠르게 연속으로 누르는 컨트롤은 그대로 두고 게임 화면(캔버스·빈 배경)만 막는다.
// 유닛 배치·선택은 pointerup 에서 처리하므로 touchend preventDefault 와 무관하게 동작한다.
let lastTapAt = 0;
let lastTapPos = null;
const TAP_CONTROL = 'button, input, textarea, select, a, label, [role="button"], #dock, .place-bar, .challenge-panel, .battle-hud, .possess-hud, .battle-log, .banner, .modal, .party-fab';
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  const t = e.target;
  const onControl = !!(t && t.closest && t.closest(TAP_CONTROL));
  const touch = (e.changedTouches && e.changedTouches[0]) || null;
  const near = !lastTapPos || !touch || (Math.abs(touch.clientX - lastTapPos.x) < 46 && Math.abs(touch.clientY - lastTapPos.y) < 46);
  if (!onControl && near && now - lastTapAt < 330 && e.cancelable) e.preventDefault();
  lastTapAt = now;
  lastTapPos = touch ? { x: touch.clientX, y: touch.clientY } : null;
}, { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

/* ───────────────────────── 유닛 직접 조종 입력 ───────────────────────── */

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.key === 'Escape') {
    if (possessUid != null) { e.preventDefault(); exitPossession(); }
    return;
  }
  if (possessUid == null || !POSSESS_KEYS.has(e.code)) return;
  e.preventDefault();
  keys.add(e.code);
  if (e.code === 'Space') attackQueued = true;
  if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') skillQueued = true;
  sfx.init();
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => {
  keys.clear(); fireHeld = false; skillHeld = false;
  mouseFire = false; mouseFirePid = null;
});

// PC: 왼쪽 클릭 = 공격 (조종 중)
//  · 마우스 클릭만 mouseFire 로 따로 기억한다. 다른 손가락이 떼졌다고(window pointerup) 끊기지 않게
//    해당 클릭 포인터가 떨어질 때만 해제한다.
canvas.addEventListener('pointerdown', (e) => {
  if (possessUid != null && e.pointerType === 'mouse' && e.button === 0) {
    mouseFire = true;
    mouseFirePid = e.pointerId;
    sfx.init();
  }
}, { passive: true });
const endMouseFire = (e) => {
  if (mouseFirePid != null && e.pointerId !== mouseFirePid) return;
  mouseFire = false;
  mouseFirePid = null;
};
window.addEventListener('pointerup', endMouseFire);
window.addEventListener('pointercancel', endMouseFire);

// 터치: 왼쪽 아래 가상 조이스틱
{
  const zone = document.getElementById('joy-zone');
  const knob = document.getElementById('joy-knob');
  const apply = (e) => {
    const r = zone.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const max = r.width * 0.36;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const l = Math.hypot(dx, dy);
    if (l > max) { dx = (dx / l) * max; dy = (dy / l) * max; }
    joy.x = dx / max;
    joy.y = dy / max;
    zone.classList.toggle('active', Math.hypot(joy.x, joy.y) > 0.08);
    if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  if (zone) {
    zone.addEventListener('pointerdown', (e) => {
      if (possessUid == null) return;
      e.preventDefault();
      e.stopPropagation();
      joyPid = e.pointerId;
      try { zone.setPointerCapture?.(e.pointerId); } catch (err) { /* 캐처를 못 해도 window 리스너가 추적한다 */ }
      apply(e);
    }, { passive: false });
    // 조이스틱을 잡은 손가락은 다른 손가락이 공격/스킬 버튼을 눌러도 계속 추적한다.
    // (존 밖으로 손가락이 미끄러져도 · 브라우저가 존 포인터를 놓아도 이동이 끊기지 않게 window에서도 받는다)
    const steer = (e) => {
      if (joyPid == null || joyPid !== e.pointerId) return;
      e.preventDefault();
      apply(e);
    };
    const end = (e) => {
      if (joyPid == null || joyPid !== e.pointerId) return;
      endJoy();
    };
    zone.addEventListener('pointermove', steer, { passive: false });
    // ⚠️ lostpointercapture 로는 절대 놓지 않는다.
    //    iPadOS Safari 는 두 번째 손가락(공격/스킬 버튼)이 포인터 캡처를 잡으면 첫 손가락의 캡처를 풀어버리는데,
    //    그때 end 를 부르면 조종이 그 자리에서 멈춰 '조종이 말을 안 듣는' 현상이 됐다.
    //    조이스틱은 조이스틱을 잡은 손가락이 실제로 떼질 때(pointerup/pointercancel)만 놓는다.
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    window.addEventListener('pointermove', steer, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }
}

function updateFraming() {
  const w = canvas.clientWidth || 1;
  const h = canvas.clientHeight || 1;
  if (phase !== 'preview') { stage.setFocusShift(0, 0); return; }
  // 하단 독에 가리지 않도록, 남은 영역의 중앙에 전장이 오게 화면 중심을 올린다
  const dock = document.getElementById('dock');
  const dockH = dock && !dock.classList.contains('closed') ? dock.getBoundingClientRect().height : 0;
  const shift = Math.max(0, Math.min(0.2, (dockH / h) * 0.5));
  stage.setFocusShift(shift, 0);
}

window.addEventListener('resize', () => { stage.resize(); updateFraming(); });

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  fatal('그래픽 장치가 잠시 끊겼어요. 페이지를 새로고침 해 주세요.');
});
window.addEventListener('orientationchange', () => setTimeout(() => stage.resize(), 250));

document.addEventListener('visibilitychange', () => {
  // 파티에서는 방장이 전투를 계산하므로 화면을 벗어나도 멈추지 않는다 (손님은 그리기만 하니까 그대로)
  if (document.hidden && phase === 'battle' && !app.paused && app.mode !== 'party') {
    app.paused = true;
    ui.setPaused(true);
  }
});

/* ───────────────────────────── 시작 ───────────────────────────── */

// ?room=XXXX 초대 링크로 들어온 경우 — 방 코드를 채우고 참가만 누르면 된다
try {
  const params = new URLSearchParams(location.search);
  const room = params.get('room');
  if (room) {
    app.mode = 'party';
    backupSandboxForParty();
    app.teams.blue = [];
    app.teams.red = [];
    app.partyTeamCount = 2;
    app.activeTeam = 'blue';
    ui.openParty();
    if (ui.el.partyCodeInput) ui.el.partyCodeInput.value = String(room).toUpperCase();
    ui.setPartyStatus(`초대 링크로 들어왔어요 · 방 <b>${String(room).toUpperCase()}</b> — 닉네임을 정하고 <b>참가하기</b>를 누르세요`);
    ui.render();
  }
} catch (e) { /* 주소 분석 실패는 무시 */ }

stage.setArena(ARENA_BY_ID[app.arenaId]);
stage.setTeams(previewTeams());
refreshPreview();
fitPreviewCamera();
updateFraming();
ui.setSound(true);
ui.setSpeed(1);
ui.setFollow(app.follow);
ui.render();
requestAnimationFrame((t) => {
  last = t;
  frame(t);
});
setTimeout(() => ui.hideLoader(), 350);

// 디버그용 (콘솔에서 확인)
window.__game = {
  app, stage, ui, effects,
  get party() { return app.party; },
  get battle() { return battle; },
  get phase() { return phase; },
  placeAt, eraseAt,
  hostParty, joinParty, leaveParty, copyInviteLink,
  enterPossession, exitPossession,
  get possessedUid() { return possessUid; },
};
