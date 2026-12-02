// 동물 vs 동물 — 절차적 3D 동물 모델 & 애니메이션 리그
// 외부 모델 파일 없이 Three.js 기본 도형만으로 12종의 실루엣을 만든다.

import * as THREE from '../vendor/three.module.js';

const G = {
  sphere: new THREE.SphereGeometry(1, 14, 10),
  sphereLow: new THREE.SphereGeometry(1, 10, 7),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  cylLow: new THREE.CylinderGeometry(1, 1, 1, 8),
  // 검신 — 4각 단면(마름모) 검날. 위로 좁아지고 끝은 뽀족한 삼각 날
  blade4: new THREE.CylinderGeometry(0.72, 1, 1, 4, 1),
  tip4: new THREE.ConeGeometry(1, 1, 4),
  leg: new THREE.CylinderGeometry(0.72, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
  coneLow: new THREE.ConeGeometry(1, 1, 7),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 4, 10),
  torus: new THREE.TorusGeometry(1, 0.22, 6, 16),
  plane: new THREE.PlaneGeometry(1, 1),
};

// 상어 주둥이 — 끝이 바늘처럼 뾰족하지 않고 둥글게 마무리되는 방추형 (밑면 반지름 1 · 길이 1)
const SNOUT_GEO = (() => {
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const r = Math.pow(Math.max(0, 1 - Math.pow(t, 1.8)), 0.62);
    pts.push(new THREE.Vector2(Math.max(0.0001, r), t));
  }
  return new THREE.LatheGeometry(pts, 12);
})();

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, flatShading: true, roughness: 0.78, metalness: 0.02, ...opts,
  });
}

function add(parent, geo, material, pos, scale, rot, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (scale) {
    if (typeof scale === 'number') m.scale.setScalar(scale);
    else m.scale.set(scale[0], scale[1], scale[2]);
  }
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = shadow;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

// 네 발 다리: 엉덩이/어깨에 피벗을 두고 아래로 뻗는다
function quadLegs(body, material, opts = {}) {
  const { x = 0.32, zf = 0.45, zb = -0.45, len = 0.62, r = 0.11, hoof = null, y = 0 } = opts;
  const legs = [];
  const spots = [
    [x, y, zf, 0], [-x, y, zf, Math.PI], [x, y, zb, Math.PI], [-x, y, zb, 0],
  ];
  spots.forEach(([px, py, pz, phase], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(px, py, pz);
    pivot.rotation.order = 'YXZ';
    body.add(pivot);
    add(pivot, G.leg, material, [0, -len / 2, 0], [r, len, r]);
    if (hoof) add(pivot, G.sphereLow, hoof, [0, -len + r * 0.3, 0.02], [r * 1.25, r * 0.7, r * 1.5]);
    legs.push({ pivot, phase, front: i < 2, left: px > 0 });
  });
  return legs;
}

/* ───────────────────────────── 사자 ───────────────────────────── */
function buildLion(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.94;
  g.add(body); rig.body = body; rig.bodyY = 0.94;

  add(body, G.sphere, m.main, [0, 0.02, -0.02], [0.5, 0.46, 0.88]);
  add(body, G.sphere, m.main, [0, 0.14, 0.46], [0.46, 0.48, 0.4]);
  add(body, G.sphereLow, m.belly, [0, -0.16, 0.12], [0.4, 0.26, 0.62], null, false);

  rig.legs = quadLegs(body, m.main, { x: 0.33, zf: 0.52, zb: -0.46, len: 0.9, r: 0.12 });
  rig.legs.forEach((l) => { if (l.front) l.pivot.position.y = 0.06; });

  const head = new THREE.Group();
  head.position.set(0, 0.48, 0.8);
  body.add(head); rig.head = head;

  add(head, G.sphereLow, m.dark, [0, 0.0, -0.08], [0.46, 0.44, 0.34]);   // 갈기
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    add(head, G.coneLow, m.dark, [Math.cos(a) * 0.4, Math.sin(a) * 0.38, -0.08], [0.14, 0.22, 0.14],
      [Math.PI / 2 + Math.sin(a) * 0.4, 0, -a], false);
  }
  add(head, G.sphere, m.main, [0, 0.02, 0.2], [0.3, 0.29, 0.3]);
  add(head, G.sphere, m.accent, [0, -0.06, 0.42], [0.17, 0.15, 0.2]);   // 주둥이
  const lionJaw = new THREE.Group();
  lionJaw.position.set(0, -0.13, 0.3);
  head.add(lionJaw); rig.jaw = lionJaw;
  add(lionJaw, G.sphereLow, m.belly, [0, 0, 0.12], [0.14, 0.06, 0.18], null, false);
  add(lionJaw, G.box, m.accent, [0, 0.05, 0.22], [0.13, 0.03, 0.07], null, false);
  add(head, G.sphereLow, m.dark, [0, -0.02, 0.58], [0.07, 0.06, 0.06], null, false);
  add(head, G.sphereLow, m.eye, [0.14, 0.1, 0.36], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.14, 0.1, 0.36], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.main, [0.2, 0.28, 0.02], [0.09, 0.1, 0.06], null, false);
  add(head, G.sphereLow, m.main, [-0.2, 0.28, 0.02], [0.09, 0.1, 0.06], null, false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.18, -0.82);
  body.add(tail); rig.tail = tail;
  add(tail, G.cyl, m.main, [0, 0.12, -0.18], [0.06, 0.55, 0.06], [0.5, 0, 0]);
  const tuft = new THREE.Group(); tuft.position.set(0, 0.34, -0.34); tail.add(tuft); rig.tailTip = tuft;
  add(tuft, G.sphereLow, m.dark, [0, 0.04, -0.02], [0.11, 0.16, 0.11]);
  rig.height = 1.5;
}

/* ───────────────────────────── 호랑이 ───────────────────────────── */
function buildTiger(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.9;
  g.add(body); rig.body = body; rig.bodyY = 0.9;

  add(body, G.sphere, m.main, [0, 0, -0.02], [0.45, 0.44, 0.95]);
  add(body, G.sphere, m.main, [0, 0.1, 0.44], [0.42, 0.44, 0.4]);
  add(body, G.sphereLow, m.belly, [0, -0.2, 0.1], [0.34, 0.2, 0.64], null, false);
  // 검은 줄무늬 (옆면 + 등)
  for (let i = 0; i < 5; i++) {
    const z = 0.52 - i * 0.24;
    const h = 0.26 - Math.abs(z) * 0.06;
    add(body, G.box, m.dark, [0.4, 0.12, z], [0.03, h, 0.07], [0, 0, 0.25], false);
    add(body, G.box, m.dark, [-0.4, 0.12, z], [0.03, h, 0.07], [0, 0, -0.25], false);
    add(body, G.box, m.dark, [0, 0.38, z], [0.5, 0.035, 0.08], [0, 0, 0], false);
  }

  rig.legs = quadLegs(body, m.main, { x: 0.3, zf: 0.52, zb: -0.5, len: 0.88, r: 0.11 });
  rig.legs.forEach((l) => add(l.pivot, G.box, m.dark, [0, -0.4, 0], [0.19, 0.06, 0.19], null, false));

  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.86);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.31, 0.29, 0.3]);
  add(head, G.sphere, m.accent, [0, -0.08, 0.24], [0.2, 0.16, 0.2]);
  const tigerJaw = new THREE.Group();
  tigerJaw.position.set(0, -0.11, 0.14);
  head.add(tigerJaw); rig.jaw = tigerJaw;
  add(tigerJaw, G.sphereLow, m.belly, [0, 0, 0.1], [0.13, 0.06, 0.15], null, false);
  add(tigerJaw, G.box, m.accent, [0, 0.04, 0.18], [0.12, 0.03, 0.06], null, false);
  add(head, G.sphereLow, m.belly, [0, -0.14, 0.34], [0.13, 0.1, 0.1], null, false);
  add(head, G.sphereLow, m.eye, [0.15, 0.08, 0.2], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.15, 0.08, 0.2], [0.045, 0.05, 0.04], null, false);
  add(head, G.coneLow, m.main, [0.2, 0.26, -0.02], [0.1, 0.14, 0.08], [0, 0, -0.3]);
  add(head, G.coneLow, m.main, [-0.2, 0.26, -0.02], [0.1, 0.14, 0.08], [0, 0, 0.3]);
  // 얼굴 줄무늬
  add(head, G.box, m.dark, [0.06, 0.06, 0.29], [0.03, 0.2, 0.03], [0.4, 0, 0.2], false);
  add(head, G.box, m.dark, [-0.06, 0.06, 0.29], [0.03, 0.2, 0.03], [0.4, 0, -0.2], false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.2, -0.85);
  body.add(tail); rig.tail = tail;
  add(tail, G.cyl, m.main, [0, 0.04, -0.24], [0.07, 0.62, 0.07], [1.15, 0, 0]);
  add(tail, G.sphereLow, m.dark, [0, 0.16, -0.5], [0.09, 0.09, 0.12]);
  rig.height = 1.42;
}

/* ───────────────────────────── 코끼리 ───────────────────────────── */
function buildElephant(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.02;
  g.add(body); rig.body = body; rig.bodyY = 1.02;

  add(body, G.sphere, m.main, [0, 0.04, -0.05], [0.72, 0.68, 0.95]);
  add(body, G.sphere, m.main, [0, 0.2, 0.5], [0.62, 0.6, 0.5]);
  add(body, G.sphereLow, m.dark, [0, 0.46, -0.15], [0.62, 0.3, 0.7], null, false);

  rig.legs = quadLegs(body, m.dark, { x: 0.44, zf: 0.55, zb: -0.55, len: 0.86, r: 0.19, hoof: m.accent });
  rig.legs.forEach((l) => { l.pivot.position.y = -0.18; });

  const head = new THREE.Group();
  head.position.set(0, 0.34, 1.0);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.4, 0.4, 0.36]);
  // 큰 귀
  const earL = add(head, G.sphereLow, m.dark, [0.4, 0.04, -0.08], [0.07, 0.42, 0.34], [0, 0.4, 0.15]);
  const earR = add(head, G.sphereLow, m.dark, [-0.4, 0.04, -0.08], [0.07, 0.42, 0.34], [0, -0.4, -0.15]);
  rig.ears = [earL, earR];
  // 상아
  add(head, G.cone, m.accent, [0.16, -0.24, 0.3], [0.05, 0.36, 0.05], [0.9, 0, 0.1]);
  add(head, G.cone, m.accent, [-0.16, -0.24, 0.3], [0.05, 0.36, 0.05], [0.9, 0, -0.1]);
  add(head, G.sphereLow, m.eye, [0.2, 0.1, 0.26], [0.05, 0.055, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.2, 0.1, 0.26], [0.05, 0.055, 0.04], null, false);
  // 코 (3마디)
  const trunk = new THREE.Group();
  trunk.position.set(0, -0.1, 0.3);
  head.add(trunk); rig.trunk = trunk;
  const t1 = add(trunk, G.cyl, m.main, [0, -0.2, 0.03], [0.13, 0.42, 0.13], [0.2, 0, 0]);
  const t2 = new THREE.Group(); t2.position.set(0, -0.38, 0.1); trunk.add(t2);
  add(t2, G.cyl, m.main, [0, -0.16, 0], [0.1, 0.34, 0.1], [-0.2, 0, 0]);
  rig.trunkTip = t2;
  add(t2, G.sphereLow, m.dark, [0, -0.32, 0.02], [0.09, 0.08, 0.09], null, false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.24, -0.92);
  body.add(tail); rig.tail = tail;
  add(tail, G.cyl, m.dark, [0, -0.14, -0.04], [0.045, 0.5, 0.045], [0.1, 0, 0]);
  rig.height = 1.75;
}

/* ───────────────────────────── 곰 ───────────────────────────── */
function buildBear(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.88;
  g.add(body); rig.body = body; rig.bodyY = 0.88;

  add(body, G.sphere, m.main, [0, 0, -0.04], [0.56, 0.52, 0.88]);
  add(body, G.sphere, m.main, [0, 0.28, 0.3], [0.5, 0.4, 0.42]);   // 어깨 혹
  add(body, G.sphereLow, m.belly, [0, -0.22, 0.1], [0.4, 0.24, 0.6], null, false);

  rig.legs = quadLegs(body, m.main, { x: 0.38, zf: 0.5, zb: -0.46, len: 0.78, r: 0.16, hoof: m.dark });

  const head = new THREE.Group();
  head.position.set(0, 0.44, 0.72);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.34, 0.32, 0.32]);
  add(head, G.sphere, m.accent, [0, -0.1, 0.26], [0.2, 0.16, 0.2]);
  add(head, G.sphereLow, m.dark, [0, -0.06, 0.4], [0.08, 0.06, 0.06], null, false);
  add(head, G.sphereLow, m.eye, [0.15, 0.08, 0.22], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.15, 0.08, 0.22], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.dark, [0.22, 0.28, -0.02], [0.11, 0.11, 0.07], null, false);
  add(head, G.sphereLow, m.dark, [-0.22, 0.28, -0.02], [0.11, 0.11, 0.07], null, false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.8);
  body.add(tail); rig.tail = tail;
  add(tail, G.sphereLow, m.main, [0, 0, -0.06], [0.1, 0.1, 0.1]);
  rig.height = 1.45;
}

/* ───────────────────────────── 늑대 ───────────────────────────── */
function buildWolf(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.82;
  g.add(body); rig.body = body; rig.bodyY = 0.82;

  add(body, G.sphere, m.main, [0, 0, -0.02], [0.38, 0.38, 0.88]);
  add(body, G.sphere, m.main, [0, 0.1, 0.42], [0.36, 0.38, 0.36]);
  add(body, G.sphereLow, m.belly, [0, -0.18, 0.1], [0.3, 0.18, 0.58], null, false);
  add(body, G.sphereLow, m.dark, [0, 0.3, -0.1], [0.28, 0.14, 0.5], null, false);  // 등 털

  rig.legs = quadLegs(body, m.main, { x: 0.26, zf: 0.5, zb: -0.48, len: 0.84, r: 0.09 });

  const head = new THREE.Group();
  head.position.set(0, 0.38, 0.78);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.26, 0.25, 0.27]);
  add(head, G.cone, m.accent, [0, -0.06, 0.28], [0.16, 0.34, 0.13], [Math.PI / 2, 0, 0]);  // 주둥이
  const wolfJaw = new THREE.Group();
  wolfJaw.position.set(0, -0.1, 0.16);
  head.add(wolfJaw); rig.jaw = wolfJaw;
  add(wolfJaw, G.box, m.belly, [0, 0, 0.12], [0.11, 0.05, 0.2], null, false);
  add(head, G.sphereLow, m.eye, [0.13, 0.07, 0.16], [0.04, 0.045, 0.035], null, false);
  add(head, G.sphereLow, m.eye, [-0.13, 0.07, 0.16], [0.04, 0.045, 0.035], null, false);
  add(head, G.coneLow, m.main, [0.15, 0.26, -0.04], [0.09, 0.2, 0.07], [-0.1, 0, -0.25]);
  add(head, G.coneLow, m.main, [-0.15, 0.26, -0.04], [0.09, 0.2, 0.07], [-0.1, 0, 0.25]);

  const tail = new THREE.Group();
  tail.position.set(0, 0.14, -0.82);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0.06, -0.28], [0.12, 0.6, 0.12], [1.35, 0, 0]);
  rig.height = 1.28;
}

/* ───────────────────────────── 독수리 ───────────────────────────── */
function buildEagle(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.62;
  g.add(body); rig.body = body; rig.bodyY = 0.62;

  add(body, G.sphere, m.main, [0, 0, 0], [0.3, 0.34, 0.5], [0.25, 0, 0]);
  add(body, G.sphereLow, m.belly, [0, -0.14, 0.05], [0.24, 0.18, 0.34], null, false);

  rig.legs = quadLegs(body, m.accent, { x: 0.13, zf: 0.16, zb: 0.02, len: 0.44, r: 0.05 });

  // 날개 (접힌 상태 / 펼친 상태)
  const wings = [];
  [1, -1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.26, 0.1, 0);
    body.add(pivot);
    const featherMat = m.dark;
    add(pivot, G.sphereLow, m.main, [side * 0.22, 0.02, -0.02], [0.34, 0.1, 0.3], [0, side * 0.1, 0], true);
    for (let i = 0; i < 3; i++) {
      add(pivot, G.sphereLow, featherMat, [side * (0.24 + i * 0.02), -0.01, -0.26 - i * 0.12],
        [0.13, 0.05, 0.2], [0, side * (0.12 + i * 0.1), 0], false);
    }
    wings.push({ pivot, side });
  });
  rig.wings = wings;

  const head = new THREE.Group();
  head.position.set(0, 0.26, 0.4);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.accent, [0, 0, 0], [0.19, 0.19, 0.19]);          // 흰 머리
  add(head, G.cone, m.belly, [0, -0.02, 0.26], [0.09, 0.26, 0.09], [Math.PI / 2, 0, 0]);
  const eagleBeak = new THREE.Group();
  eagleBeak.position.set(0, -0.05, 0.12);
  head.add(eagleBeak); rig.jaw = eagleBeak;
  add(eagleBeak, G.coneLow, m.accent, [0, 0, 0.14], [0.07, 0.2, 0.07], [Math.PI / 2, 0, 0], false);
  add(head, G.sphereLow, m.eye, [0.1, 0.06, 0.12], [0.035, 0.04, 0.03], null, false);
  add(head, G.sphereLow, m.eye, [-0.1, 0.06, 0.12], [0.035, 0.04, 0.03], null, false);

  // 꼬리깃
  const tail = new THREE.Group();
  tail.position.set(0, -0.06, -0.4);
  body.add(tail); rig.tail = tail;
  add(tail, G.box, m.accent, [0, 0, -0.22], [0.24, 0.05, 0.44], [0.1, 0, 0], false);
  rig.height = 1.05;
  rig.air = true;
}

/* ───────────────────────────── 악어 ───────────────────────────── */
function buildCrocodile(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.42;
  g.add(body); rig.body = body; rig.bodyY = 0.42;

  add(body, G.sphere, m.main, [0, 0, -0.1], [0.42, 0.3, 1.0]);
  add(body, G.sphereLow, m.belly, [0, -0.12, -0.05], [0.34, 0.14, 0.86], null, false);
  // 등 돌기
  for (let i = 0; i < 6; i++) {
    add(body, G.coneLow, m.dark, [0, 0.24, 0.45 - i * 0.22], [0.11, 0.16, 0.1], [-0.2, 0, 0], false);
  }

  rig.legs = quadLegs(body, m.dark, { x: 0.36, zf: 0.42, zb: -0.46, len: 0.42, r: 0.11 });
  rig.legs.forEach((l) => { l.pivot.rotation.z = l.left ? 0.5 : -0.5; });

  const head = new THREE.Group();
  head.position.set(0, 0.06, 0.9);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0.02, 0.06], [0.28, 0.2, 0.3]);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.02, 0.2);
  head.add(jaw); rig.jaw = jaw;
  add(head, G.box, m.main, [0, 0.04, 0.42], [0.34, 0.14, 0.62]);          // 위턱
  add(jaw, G.box, m.belly, [0, -0.06, 0.4], [0.3, 0.1, 0.58]);            // 아래턱
  for (let i = 0; i < 4; i++) {
    add(head, G.coneLow, m.accent, [0.14, -0.03, 0.22 + i * 0.14], [0.035, 0.1, 0.035], [Math.PI, 0, 0], false);
    add(head, G.coneLow, m.accent, [-0.14, -0.03, 0.22 + i * 0.14], [0.035, 0.1, 0.035], [Math.PI, 0, 0], false);
  }
  add(head, G.sphereLow, m.eye, [0.16, 0.16, 0.12], [0.055, 0.06, 0.05], null, false);
  add(head, G.sphereLow, m.eye, [-0.16, 0.16, 0.12], [0.055, 0.06, 0.05], null, false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.02, -1.0);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.36], [0.26, 0.86, 0.2], [-Math.PI / 2, 0, 0]);
  add(tail, G.coneLow, m.dark, [0, 0.14, -0.2], [0.08, 0.18, 0.08], [-Math.PI / 2, 0, 0], false);
  rig.height = 0.9;
  rig.low = true;
}

/* ───────────────────────────── 코뿔소 ───────────────────────────── */
function buildRhino(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.94;
  g.add(body); rig.body = body; rig.bodyY = 0.94;

  add(body, G.sphere, m.main, [0, 0, -0.04], [0.6, 0.55, 0.94]);
  add(body, G.sphereLow, m.dark, [0, 0.34, -0.1], [0.5, 0.24, 0.7], null, false);   // 등 판
  add(body, G.sphereLow, m.belly, [0, -0.26, 0.05], [0.42, 0.2, 0.6], null, false);

  rig.legs = quadLegs(body, m.dark, { x: 0.4, zf: 0.54, zb: -0.5, len: 0.74, r: 0.17, hoof: m.accent });

  const head = new THREE.Group();
  head.position.set(0, 0.16, 0.9);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0.02, 0], [0.34, 0.3, 0.3]);
  add(head, G.sphere, m.main, [0, -0.08, 0.24], [0.24, 0.18, 0.24]);
  add(head, G.cone, m.accent, [0, 0.16, 0.3], [0.11, 0.5, 0.11], [0.5, 0, 0]);     // 큰 뿔
  add(head, G.cone, m.accent, [0, 0.0, 0.16], [0.07, 0.2, 0.07], [0.5, 0, 0], false);
  add(head, G.sphereLow, m.eye, [0.16, 0.06, 0.16], [0.04, 0.045, 0.035], null, false);
  add(head, G.sphereLow, m.eye, [-0.16, 0.06, 0.16], [0.04, 0.045, 0.035], null, false);
  add(head, G.coneLow, m.dark, [0.22, 0.26, -0.08], [0.08, 0.16, 0.06], [0, 0, -0.3]);
  add(head, G.coneLow, m.dark, [-0.22, 0.26, -0.08], [0.08, 0.16, 0.06], [0, 0, 0.3]);

  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.9);
  body.add(tail); rig.tail = tail;
  add(tail, G.cyl, m.dark, [0, -0.1, -0.06], [0.05, 0.44, 0.05], [0.2, 0, 0]);
  rig.height = 1.6;
}

/* ───────────────────────────── 여우 ───────────────────────────── */
function buildFox(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.68;
  g.add(body); rig.body = body; rig.bodyY = 0.68;

  add(body, G.sphere, m.main, [0, 0, 0], [0.32, 0.33, 0.7]);
  add(body, G.sphereLow, m.belly, [0, -0.14, 0.1], [0.26, 0.16, 0.46], null, false);
  add(body, G.sphere, m.main, [0, 0.08, 0.32], [0.3, 0.3, 0.3]);

  rig.legs = quadLegs(body, m.dark, { x: 0.2, zf: 0.42, zb: -0.4, len: 0.6, r: 0.075 });

  const head = new THREE.Group();
  head.position.set(0, 0.32, 0.62);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.24, 0.22, 0.24]);
  add(head, G.cone, m.accent, [0, -0.06, 0.24], [0.14, 0.34, 0.12], [Math.PI / 2, 0, 0]);
  const foxJaw = new THREE.Group();
  foxJaw.position.set(0, -0.09, 0.12);
  head.add(foxJaw); rig.jaw = foxJaw;
  add(foxJaw, G.box, m.belly, [0, 0, 0.1], [0.09, 0.045, 0.17], null, false);
  add(head, G.sphereLow, m.eye, [0.11, 0.06, 0.15], [0.038, 0.045, 0.032], null, false);
  add(head, G.sphereLow, m.eye, [-0.11, 0.06, 0.15], [0.038, 0.045, 0.032], null, false);
  add(head, G.coneLow, m.main, [0.14, 0.26, -0.02], [0.1, 0.26, 0.07], [-0.15, 0, -0.2]);
  add(head, G.coneLow, m.main, [-0.14, 0.26, -0.02], [0.1, 0.26, 0.07], [-0.15, 0, 0.2]);
  add(head, G.sphereLow, m.accent, [0.14, 0.24, 0.02], [0.055, 0.15, 0.04], null, false);
  add(head, G.sphereLow, m.accent, [-0.14, 0.24, 0.02], [0.055, 0.15, 0.04], null, false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.06, -0.68);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, -0.06, -0.34], [0.22, 0.78, 0.22], [1.45, 0, 0]);
  add(tail, G.sphereLow, m.accent, [0, 0.0, -0.66], [0.15, 0.16, 0.14], null, false);
  rig.height = 1.1;
}

/* ───────────────────────────── 고릴라 ───────────────────────────── */
function buildGorilla(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.9;
  g.add(body); rig.body = body; rig.bodyY = 0.9;

  add(body, G.capsule, m.main, [0, 0.06, 0], [0.92, 0.7, 0.78], [0.12, 0, 0]);
  add(body, G.sphere, m.main, [0, 0.34, 0.16], [0.6, 0.4, 0.44]);        // 큰 어깨
  add(body, G.sphereLow, m.accent, [0, 0.3, -0.34], [0.34, 0.34, 0.12], null, false);  // 은빛 등

  rig.legs = quadLegs(body, m.main, { x: 0.26, zf: 0.06, zb: -0.34, len: 0.62, r: 0.13 });
  rig.legs.forEach((l) => { l.pivot.position.z += l.front ? 0.2 : 0; });

  // 긴 팔 (너클 워크)
  const arms = [];
  [1, -1].forEach((side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.42, 0.3, 0.2);
    body.add(shoulder);
    add(shoulder, G.cyl, m.dark, [0, -0.34, 0], [0.13, 0.7, 0.13]);
    add(shoulder, G.sphereLow, m.dark, [0, -0.68, 0.02], [0.15, 0.13, 0.16]);
    add(shoulder, G.sphere, m.main, [0, 0.02, 0], [0.19, 0.19, 0.19]);
    arms.push({ pivot: shoulder, side });
  });
  rig.arms = arms;

  const head = new THREE.Group();
  head.position.set(0, 0.5, 0.36);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.28, 0.27, 0.26]);
  add(head, G.sphere, m.dark, [0, -0.1, 0.16], [0.2, 0.14, 0.16]);
  add(head, G.sphereLow, m.eye, [0.1, 0.06, 0.2], [0.035, 0.04, 0.03], null, false);
  add(head, G.sphereLow, m.eye, [-0.1, 0.06, 0.2], [0.035, 0.04, 0.03], null, false);
  add(head, G.sphereLow, m.main, [0, 0.16, -0.1], [0.26, 0.18, 0.2], null, false);  // 정수리

  rig.height = 1.55;
  rig.upright = true;
}

/* ───────────────────────────── 치타 ───────────────────────────── */
function buildCheetah(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.8;
  g.add(body); rig.body = body; rig.bodyY = 0.8;

  add(body, G.sphere, m.main, [0, 0, -0.02], [0.33, 0.34, 0.86]);
  add(body, G.sphereLow, m.belly, [0, -0.16, 0.05], [0.26, 0.16, 0.6], null, false);
  // 점박이
  for (let i = 0; i < 16; i++) {
    const z = 0.55 - (i % 8) * 0.16;
    const side = i < 8 ? 1 : -1;
    const y = 0.16 + ((i * 7) % 5) * 0.05;
    add(body, G.sphereLow, m.dark, [side * 0.33, y, z], [0.028, 0.028, 0.04], null, false);
  }

  rig.legs = quadLegs(body, m.main, { x: 0.24, zf: 0.5, zb: -0.48, len: 0.8, r: 0.08 });

  const head = new THREE.Group();
  head.position.set(0, 0.34, 0.7);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.23, 0.22, 0.24]);
  add(head, G.sphere, m.accent, [0, -0.08, 0.2], [0.16, 0.13, 0.16]);
  const cheetahJaw = new THREE.Group();
  cheetahJaw.position.set(0, -0.1, 0.1);
  head.add(cheetahJaw); rig.jaw = cheetahJaw;
  add(cheetahJaw, G.box, m.belly, [0, 0, 0.1], [0.1, 0.04, 0.15], null, false);
  add(head, G.sphereLow, m.eye, [0.11, 0.06, 0.16], [0.038, 0.045, 0.03], null, false);
  add(head, G.sphereLow, m.eye, [-0.11, 0.06, 0.16], [0.038, 0.045, 0.03], null, false);
  add(head, G.box, m.dark, [0.12, 0.02, 0.19], [0.025, 0.16, 0.02], [0.3, 0, 0.15], false);   // 눈물 자국
  add(head, G.box, m.dark, [-0.12, 0.02, 0.19], [0.025, 0.16, 0.02], [0.3, 0, -0.15], false);
  add(head, G.coneLow, m.main, [0.15, 0.2, -0.02], [0.075, 0.16, 0.055], [0, 0, -0.2]);
  add(head, G.coneLow, m.main, [-0.15, 0.2, -0.02], [0.075, 0.16, 0.055], [0, 0, 0.2]);

  const tail = new THREE.Group();
  tail.position.set(0, 0.16, -0.8);
  body.add(tail); rig.tail = tail;
  add(tail, G.cyl, m.main, [0, 0.06, -0.32], [0.05, 0.7, 0.05], [1.2, 0, 0]);
  add(tail, G.sphereLow, m.accent, [0, 0.22, -0.66], [0.07, 0.07, 0.07], null, true);
  rig.height = 1.24;
}

/* ───────────────────────────── 멧돼지 ───────────────────────────── */
function buildBoar(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.7;
  g.add(body); rig.body = body; rig.bodyY = 0.7;

  add(body, G.sphere, m.main, [0, 0, -0.02], [0.5, 0.48, 0.76]);
  add(body, G.sphere, m.main, [0, 0.16, 0.36], [0.44, 0.42, 0.36]);
  add(body, G.sphereLow, m.belly, [0, -0.22, 0.02], [0.38, 0.2, 0.54], null, false);
  // 등 강모
  for (let i = 0; i < 7; i++) {
    add(body, G.coneLow, m.dark, [0, 0.44 - i * 0.01, 0.4 - i * 0.13], [0.06, 0.24, 0.06], [0.25, 0, 0], false);
  }

  rig.legs = quadLegs(body, m.dark, { x: 0.3, zf: 0.38, zb: -0.36, len: 0.52, r: 0.1 });

  const head = new THREE.Group();
  head.position.set(0, 0.18, 0.62);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.3, 0.28, 0.28]);
  add(head, G.cyl, m.accent, [0, -0.08, 0.28], [0.13, 0.26, 0.13], [Math.PI / 2, 0, 0]);
  add(head, G.sphereLow, m.dark, [0, -0.08, 0.42], [0.11, 0.09, 0.06], null, false);
  add(head, G.cone, m.accent, [0.16, -0.02, 0.24], [0.05, 0.24, 0.05], [0.4, 0, -0.5]);
  add(head, G.cone, m.accent, [-0.16, -0.02, 0.24], [0.05, 0.24, 0.05], [0.4, 0, 0.5]);
  add(head, G.sphereLow, m.eye, [0.14, 0.1, 0.14], [0.038, 0.042, 0.03], null, false);
  add(head, G.sphereLow, m.eye, [-0.14, 0.1, 0.14], [0.038, 0.042, 0.03], null, false);
  add(head, G.coneLow, m.dark, [0.16, 0.24, -0.04], [0.09, 0.16, 0.07], [0, 0, -0.25]);
  add(head, G.coneLow, m.dark, [-0.16, 0.24, -0.04], [0.09, 0.16, 0.07], [0, 0, 0.25]);

  const tail = new THREE.Group();
  tail.position.set(0, 0.12, -0.72);
  body.add(tail); rig.tail = tail;
  add(tail, G.cyl, m.dark, [0, 0.02, -0.08], [0.04, 0.2, 0.04], [1.2, 0, 0]);
  rig.height = 1.1;
}

/* ───────────────────────────── 티라노사우루스 ───────────────────────────── */
function buildTRex(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.72;
  g.add(body); rig.body = body; rig.bodyY = 1.72;

  add(body, G.sphere, m.main, [0, 0, 0], [0.5, 0.56, 0.86]);
  add(body, G.sphere, m.main, [0, 0.08, 0.52], [0.44, 0.42, 0.42]);
  add(body, G.sphereLow, m.belly, [0, -0.24, 0.06], [0.36, 0.24, 0.66], null, false);
  // 등 능선
  for (let i = 0; i < 4; i++) {
    add(body, G.coneLow, m.dark, [0, 0.46, 0.3 - i * 0.22], [0.1, 0.2, 0.08], [0.2, 0, 0], false);
  }

  // 두 발
  const legs = [];
  [1, -1].forEach((side, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.36, -0.16, -0.06);
    pivot.rotation.order = 'YXZ';
    body.add(pivot);
    add(pivot, G.leg, m.main, [0, -0.36, 0], [0.17, 0.76, 0.2]);
    add(pivot, G.leg, m.dark, [0, -0.88, 0.06], [0.085, 0.42, 0.09]);
    add(pivot, G.box, m.dark, [0, -1.1, 0.16], [0.22, 0.11, 0.42]);
    legs.push({ pivot, phase: i * Math.PI, front: false, left: side > 0 });
  });
  rig.legs = legs;

  // 꼬리
  const tail = new THREE.Group();
  tail.position.set(0, 0.14, -0.82);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.34], [0.32, 1.0, 0.28], [-Math.PI / 2, 0, 0]);
  const tip = new THREE.Group(); tip.position.set(0, 0, -0.8); tail.add(tip); rig.tailTip = tip;
  add(tip, G.cone, m.dark, [0, 0, -0.34], [0.18, 0.88, 0.15], [-Math.PI / 2, 0, 0]);

  // 머리 · 턱
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.76);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0.02, 0.08], [0.31, 0.3, 0.34]);
  add(head, G.box, m.main, [0, 0.04, 0.48], [0.42, 0.34, 0.68]);
  add(head, G.sphereLow, m.accent, [0, 0.12, 0.2], [0.24, 0.16, 0.3], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.14, 0.18);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, -0.02, 0.34], [0.38, 0.14, 0.66]);
  for (let i = 0; i < 5; i++) {
    add(head, G.coneLow, m.accent, [0.19, -0.12, 0.26 + i * 0.11], [0.04, 0.13, 0.04], [Math.PI, 0, 0], false);
    add(head, G.coneLow, m.accent, [-0.19, -0.12, 0.26 + i * 0.11], [0.04, 0.13, 0.04], [Math.PI, 0, 0], false);
  }
  add(head, G.sphereLow, m.eye, [0.2, 0.14, 0.16], [0.05, 0.055, 0.045], null, false);
  add(head, G.sphereLow, m.eye, [-0.2, 0.14, 0.16], [0.05, 0.055, 0.045], null, false);
  add(head, G.coneLow, m.dark, [0.16, 0.3, -0.02], [0.06, 0.18, 0.05], [0, 0, -0.3], false);
  add(head, G.coneLow, m.dark, [-0.16, 0.3, -0.02], [0.06, 0.18, 0.05], [0, 0, 0.3], false);

  // 작은 팔
  const arms = [];
  [1, -1].forEach((side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.4, -0.08, 0.5);
    body.add(sh);
    add(sh, G.cyl, m.main, [0, -0.12, 0.04], [0.07, 0.28, 0.07], [0.9, 0, 0]);
    add(sh, G.coneLow, m.dark, [0, -0.24, 0.16], [0.05, 0.14, 0.05], [1.6, 0, 0], false);
    arms.push({ pivot: sh, side });
  });
  rig.arms = arms;
  rig.height = 2.55;
}

/* ───────────────────────────── 스피노사우루스 ───────────────────────────── */
function buildSpino(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.62;
  g.add(body); rig.body = body; rig.bodyY = 1.62;

  add(body, G.sphere, m.main, [0, 0, 0], [0.48, 0.52, 0.92]);
  add(body, G.sphere, m.main, [0, 0.06, 0.55], [0.42, 0.4, 0.4]);
  add(body, G.sphereLow, m.belly, [0, -0.22, 0.05], [0.34, 0.22, 0.7], null, false);
  // 등돛
  for (let i = 0; i < 8; i++) {
    const z = 0.55 - i * 0.24;
    const h = 0.55 + Math.sin((i / 7) * Math.PI) * 0.5;
    add(body, G.coneLow, m.accent, [0, 0.42 + h * 0.2, z], [0.26, h, 0.075], [0.05, 0, 0], false);
  }

  const legs = [];
  [1, -1].forEach((side, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, -0.14, -0.04);
    pivot.rotation.order = 'YXZ';
    body.add(pivot);
    add(pivot, G.leg, m.main, [0, -0.36, 0], [0.16, 0.72, 0.18]);
    add(pivot, G.leg, m.dark, [0, -0.84, 0.06], [0.08, 0.4, 0.09]);
    add(pivot, G.box, m.dark, [0, -1.04, 0.16], [0.21, 0.1, 0.4]);
    legs.push({ pivot, phase: i * Math.PI, front: false, left: side > 0 });
  });
  rig.legs = legs;

  const tail = new THREE.Group();
  tail.position.set(0, 0.12, -0.88);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.4], [0.3, 1.1, 0.26], [-Math.PI / 2, 0, 0]);
  add(tail, G.coneLow, m.accent, [0, 0.14, -0.5], [0.14, 0.5, 0.08], [-Math.PI / 2, 0, 0], false);

  const head = new THREE.Group();
  head.position.set(0, 0.36, 0.82);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0.02, 0.06], [0.28, 0.27, 0.32]);
  add(head, G.box, m.main, [0, 0.02, 0.5], [0.34, 0.26, 0.72]);   // 긴 주둥이
  add(head, G.sphereLow, m.accent, [0, 0.18, 0.1], [0.2, 0.12, 0.26], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 0.16);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, -0.02, 0.36], [0.3, 0.12, 0.7]);
  for (let i = 0; i < 6; i++) {
    add(head, G.coneLow, m.accent, [0.15, -0.1, 0.28 + i * 0.1], [0.03, 0.1, 0.03], [Math.PI, 0, 0], false);
    add(head, G.coneLow, m.accent, [-0.15, -0.1, 0.28 + i * 0.1], [0.03, 0.1, 0.03], [Math.PI, 0, 0], false);
  }
  add(head, G.sphereLow, m.eye, [0.18, 0.16, 0.16], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.18, 0.16, 0.16], [0.045, 0.05, 0.04], null, false);

  const arms = [];
  [1, -1].forEach((side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.42, -0.04, 0.52);
    body.add(sh);
    add(sh, G.cyl, m.main, [0, -0.16, 0.06], [0.075, 0.34, 0.075], [0.8, 0, 0]);
    add(sh, G.cone, m.accent, [0, -0.3, 0.2], [0.05, 0.26, 0.05], [1.5, 0, 0], false);
    arms.push({ pivot: sh, side });
  });
  rig.arms = arms;
  rig.height = 2.4;
}

/* ───────────────────────────── 트리케라톱스 ───────────────────────────── */
function buildTriceratops(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.0;
  g.add(body); rig.body = body; rig.bodyY = 1.0;

  add(body, G.sphere, m.main, [0, 0, -0.06], [0.66, 0.56, 1.0]);
  add(body, G.sphereLow, m.belly, [0, -0.26, 0.05], [0.5, 0.22, 0.72], null, false);
  add(body, G.sphereLow, m.dark, [0, 0.34, -0.1], [0.5, 0.2, 0.66], null, false);

  rig.legs = quadLegs(body, m.dark, { x: 0.44, zf: 0.54, zb: -0.56, len: 0.76, r: 0.18, hoof: m.accent });

  const head = new THREE.Group();
  head.position.set(0, 0.12, 0.86);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0.06], [0.34, 0.28, 0.34]);
  add(head, G.sphere, m.accent, [0, -0.08, 0.3], [0.24, 0.18, 0.24]);
  // 프릴
  const frill = add(head, G.cyl, m.accent, [0, 0.16, -0.16], [0.72, 0.08, 0.72], [Math.PI / 2.35, 0, 0]);
  frill.scale.set(0.74, 0.09, 0.74);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 1.2 - Math.PI * 0.6;
    add(head, G.coneLow, m.dark, [Math.sin(a) * 0.66, 0.3 + Math.cos(a) * 0.3, -0.14], [0.075, 0.24, 0.06], [0, 0, -a], false);
  }
  // 세 개의 뿔
  add(head, G.cone, m.accent, [0.22, 0.12, 0.42], [0.065, 0.62, 0.065], [1.15, 0, -0.18]);
  add(head, G.cone, m.accent, [-0.22, 0.12, 0.42], [0.065, 0.62, 0.065], [1.15, 0, 0.18]);
  add(head, G.cone, m.accent, [0, -0.06, 0.5], [0.05, 0.28, 0.05], [1.4, 0, 0]);
  add(head, G.sphereLow, m.eye, [0.24, 0.06, 0.26], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.24, 0.06, 0.26], [0.045, 0.05, 0.04], null, false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.06, -1.0);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, -0.04, -0.3], [0.24, 0.72, 0.22], [-Math.PI / 2, 0, 0]);
  rig.height = 1.85;
}

/* ───────────────────────────── 벨로시랩터 ───────────────────────────── */
function buildRaptor(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.92;
  g.add(body); rig.body = body; rig.bodyY = 0.92;

  add(body, G.sphere, m.main, [0, 0, 0], [0.3, 0.32, 0.62]);
  add(body, G.sphere, m.main, [0, 0.06, 0.36], [0.26, 0.26, 0.28]);
  add(body, G.sphereLow, m.belly, [0, -0.14, 0.04], [0.22, 0.14, 0.46], null, false);
  for (let i = 0; i < 4; i++) {
    add(body, G.coneLow, m.accent, [0, 0.26, 0.28 - i * 0.18], [0.07, 0.14, 0.05], [0.15, 0, 0], false);
  }

  const legs = [];
  [1, -1].forEach((side, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, -0.06, 0.0);
    pivot.rotation.order = 'YXZ';
    body.add(pivot);
    add(pivot, G.leg, m.main, [0, -0.22, 0], [0.09, 0.46, 0.1]);
    add(pivot, G.leg, m.dark, [0, -0.52, 0.04], [0.05, 0.28, 0.05]);
    add(pivot, G.box, m.dark, [0, -0.67, 0.1], [0.13, 0.07, 0.26]);
    // 낫 발톱
    add(pivot, G.coneLow, m.accent, [0, -0.66, 0.22], [0.03, 0.16, 0.03], [1.9, 0, 0], false);
    legs.push({ pivot, phase: i * Math.PI, front: false, left: side > 0 });
  });
  rig.legs = legs;

  const tail = new THREE.Group();
  tail.position.set(0, 0.06, -0.6);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.32], [0.17, 0.78, 0.15], [-Math.PI / 2, 0, 0]);
  add(tail, G.coneLow, m.accent, [0, 0, -0.62], [0.1, 0.4, 0.09], [-Math.PI / 2, 0, 0], false);

  const head = new THREE.Group();
  head.position.set(0, 0.26, 0.52);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0.02], [0.18, 0.18, 0.24]);
  add(head, G.box, m.main, [0, 0.0, 0.26], [0.17, 0.14, 0.34]);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.08, 0.1);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0, 0.22], [0.15, 0.07, 0.32]);
  add(head, G.sphereLow, m.eye, [0.13, 0.07, 0.1], [0.035, 0.04, 0.03], null, false);
  add(head, G.sphereLow, m.eye, [-0.13, 0.07, 0.1], [0.035, 0.04, 0.03], null, false);

  const arms = [];
  [1, -1].forEach((side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.24, -0.02, 0.24);
    body.add(sh);
    add(sh, G.cyl, m.main, [0, -0.12, 0.06], [0.04, 0.24, 0.04], [0.9, 0, 0]);
    add(sh, G.coneLow, m.accent, [0, -0.2, 0.15], [0.025, 0.12, 0.025], [1.6, 0, 0], false);
    arms.push({ pivot: sh, side });
  });
  rig.arms = arms;
  rig.height = 1.35;
}

/* ───────────────────────────── 와이번 ───────────────────────────── */
function buildWyvern(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.95;
  g.add(body); rig.body = body; rig.bodyY = 0.95;

  add(body, G.sphere, m.main, [0, 0, 0], [0.34, 0.36, 0.72]);
  add(body, G.sphereLow, m.belly, [0, -0.16, 0.08], [0.26, 0.18, 0.5], null, false);

  // 날개
  const wings = [];
  [1, -1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.28, 0.12, 0.02);
    body.add(pivot);
    add(pivot, G.sphereLow, m.main, [side * 0.62, 0.02, -0.04], [0.72, 0.06, 0.36], [0, side * 0.12, 0], true);
    add(pivot, G.sphereLow, m.dark, [side * 1.05, -0.02, -0.3], [0.46, 0.04, 0.3], [0, side * 0.2, 0], false);
    for (let i = 0; i < 3; i++) {
      add(pivot, G.coneLow, m.accent, [side * (0.5 + i * 0.3), 0.03, -0.34 - i * 0.05], [0.03, 0.34, 0.03], [1.4, 0, side * 0.2], false);
    }
    wings.push({ pivot, side });
  });
  rig.wings = wings;

  const legs = [];
  [1, -1].forEach((side, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.2, -0.18, -0.06);
    body.add(pivot);
    add(pivot, G.cyl, m.dark, [0, -0.2, 0.04], [0.06, 0.3, 0.06], [0.4, 0, 0]);
    add(pivot, G.coneLow, m.accent, [0, -0.32, 0.14], [0.04, 0.14, 0.04], [1.7, 0, 0], false);
    legs.push({ pivot, phase: i * Math.PI, front: false, left: side > 0 });
  });
  rig.legs = legs;

  // 목 · 머리
  const head = new THREE.Group();
  head.position.set(0, 0.34, 0.62);
  body.add(head); rig.head = head;
  add(head, G.cyl, m.main, [0, -0.1, -0.18], [0.12, 0.4, 0.12], [1.15, 0, 0]);
  add(head, G.sphere, m.main, [0, 0.02, 0.1], [0.2, 0.18, 0.26]);
  add(head, G.box, m.main, [0, 0.02, 0.34], [0.18, 0.14, 0.34]);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.08, 0.18);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0, 0.16], [0.15, 0.06, 0.3]);
  add(head, G.sphereLow, m.accent, [0.12, 0.1, 0.2], [0.04, 0.045, 0.035], null, false);
  add(head, G.sphereLow, m.accent, [-0.12, 0.1, 0.2], [0.04, 0.045, 0.035], null, false);
  add(head, G.coneLow, m.accent, [0, 0.2, -0.02], [0.05, 0.2, 0.05], [-0.3, 0, 0], false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.02, -0.7);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.34], [0.16, 0.86, 0.14], [-Math.PI / 2, 0, 0]);
  add(tail, G.coneLow, m.accent, [0, 0, -0.72], [0.12, 0.34, 0.1], [-Math.PI / 2 - 0.4, 0, 0], false);
  rig.height = 1.9;
  rig.air = true;
}

/* ───────────────────────────── 거대 타이탄 ───────────────────────────── */
function buildTitan(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.45;
  g.add(body); rig.body = body; rig.bodyY = 1.45;

  add(body, G.capsule, m.main, [0, 0.06, 0], [1.1, 0.92, 0.94], [0.1, 0, 0]);
  add(body, G.sphere, m.main, [0, 0.46, 0.18], [0.76, 0.5, 0.54]);
  add(body, G.sphereLow, m.dark, [0, 0.52, -0.34], [0.5, 0.44, 0.16], null, false);
  // 등 판
  for (let i = 0; i < 4; i++) {
    add(body, G.coneLow, m.accent, [0, 0.68 - i * 0.06, -0.2 - i * 0.16], [0.11, 0.3, 0.08], [0.5, 0, 0], false);
  }

  // 다리
  const legs = [];
  [1, -1].forEach((side, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.38, -0.18, 0.02);
    body.add(pivot);
    add(pivot, G.leg, m.main, [0, -0.44, 0], [0.22, 0.9, 0.24]);
    add(pivot, G.box, m.dark, [0, -0.9, 0.1], [0.32, 0.16, 0.44]);
    legs.push({ pivot, phase: i * Math.PI, front: false, left: side > 0 });
  });
  rig.legs = legs;

  // 긴 팔
  const arms = [];
  [1, -1].forEach((side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.66, 0.36, 0.2);
    body.add(sh);
    add(sh, G.cyl, m.dark, [0, -0.42, 0], [0.17, 0.86, 0.17]);
    add(sh, G.sphereLow, m.dark, [0, -0.84, 0.04], [0.21, 0.17, 0.22]);
    add(sh, G.sphere, m.main, [0, 0.02, 0], [0.26, 0.24, 0.24]);
    arms.push({ pivot: sh, side });
  });
  rig.arms = arms;

  const head = new THREE.Group();
  head.position.set(0, 0.66, 0.42);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.34, 0.32, 0.3]);
  add(head, G.sphere, m.dark, [0, -0.12, 0.2], [0.24, 0.18, 0.2]);
  add(head, G.sphereLow, m.accent, [0.12, 0.06, 0.24], [0.07, 0.06, 0.04], null, false);
  add(head, G.sphereLow, m.accent, [-0.12, 0.06, 0.24], [0.07, 0.06, 0.04], null, false);
  add(head, G.coneLow, m.dark, [0.18, 0.28, -0.06], [0.08, 0.28, 0.07], [0, 0, -0.4]);
  add(head, G.coneLow, m.dark, [-0.18, 0.28, -0.06], [0.08, 0.28, 0.07], [0, 0, 0.4]);
  add(head, G.sphereLow, m.dark, [0, 0.3, -0.16], [0.3, 0.14, 0.18], null, false);
  rig.height = 2.7;
  rig.upright = true;
}

/* ───────────────────────────── 장착 무기 ───────────────────────────── */

const WEAPON_MATS = {};
function wmat(key, color, opts) {
  // 리그마다 새 재질 — 리그를 폐기할 때 함께 정리된다 (공유 재질을 dispose 하면 다른 유닛의 재질까지 깨진다)
  return mat(color, opts);
}

export function attachWeapon(rig, weaponId) {
  if (!weaponId || weaponId === 'none') return null;
  if (rig.simple) return null;
  const body = rig.body;
  if (!body) return null;
  const size = Math.max(0.8, rig.def.size || 1);
  const dark = wmat('dark', 0x2b2f38, { metalness: 0.6, roughness: 0.4 });
  const steel = wmat('steel', 0x646c7c, { metalness: 0.7, roughness: 0.3 });
  const hot = wmat('hot', 0xffb347, { metalness: 0.2, roughness: 0.4, emissive: 0x8a3a00, emissiveIntensity: 0.5 });
  const cyan = wmat('cyan', 0x6fe8ff, { metalness: 0.3, roughness: 0.25, emissive: 0x2aa8c8, emissiveIntensity: 1.1 });

  const g = new THREE.Group();
  body.add(g);
  const muzzle = new THREE.Object3D();
  g.add(muzzle);
  rig.muzzle = muzzle;

  if (weaponId === 'gatling') {
    g.position.set(0, 0.42 * size, -0.28 * size);
    add(g, G.box, dark, [0, 0, 0], [0.34, 0.28, 0.42]);
    add(g, G.cyl, steel, [0, 0.02, 0.36], [0.09, 0.62, 0.09], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      add(g, G.cyl, steel, [Math.cos(a) * 0.09, 0.02 + Math.sin(a) * 0.09, 0.44], [0.035, 0.6, 0.035], [Math.PI / 2, 0, 0]);
    }
    add(g, G.box, hot, [0.2, 0.02, 0.16], [0.1, 0.12, 0.2], null, false);
    muzzle.position.set(0, 0.02, 0.78);
  } else if (weaponId === 'rocket') {
    g.position.set(0, 0.48 * size, -0.26 * size);
    add(g, G.box, dark, [0, 0, 0], [0.44, 0.3, 0.46]);
    add(g, G.cyl, steel, [0.13, 0.02, 0.3], [0.12, 0.72, 0.12], [Math.PI / 2, 0, 0]);
    add(g, G.cyl, steel, [-0.13, 0.02, 0.3], [0.12, 0.72, 0.12], [Math.PI / 2, 0, 0]);
    add(g, G.cone, hot, [0.13, 0.02, 0.7], [0.11, 0.22, 0.11], [Math.PI / 2, 0, 0], false);
    add(g, G.cone, hot, [-0.13, 0.02, 0.7], [0.11, 0.22, 0.11], [Math.PI / 2, 0, 0], false);
    muzzle.position.set(0, 0.02, 0.8);
  } else if (weaponId === 'laser') {
    g.position.set(0, 0.52 * size, -0.22 * size);
    add(g, G.box, dark, [0, 0, 0], [0.3, 0.3, 0.5]);
    add(g, G.cyl, steel, [0, 0.02, 0.42], [0.1, 0.72, 0.1], [Math.PI / 2, 0, 0]);
    add(g, G.cyl, cyan, [0, 0.02, 0.62], [0.055, 0.3, 0.055], [Math.PI / 2, 0, 0], false);
    add(g, G.sphereLow, cyan, [0, 0.02, 0.82], [0.075, 0.075, 0.075], null, false);
    for (let i = 0; i < 3; i++) {
      add(g, G.box, dark, [0, 0.02, 0.18 + i * 0.14], [0.4, 0.06, 0.05], null, false);
    }
    muzzle.position.set(0, 0.02, 0.9);
  } else if (weaponId === 'shield') {
    g.position.set(0, 0.1 * size, 0.5 * size);
    add(g, G.cyl, steel, [0, 0, 0], [0.62, 0.1, 0.62], [Math.PI / 2, 0, 0]);
    add(g, G.cyl, dark, [0, 0, 0.02], [0.5, 0.14, 0.5], [Math.PI / 2, 0, 0], false);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(g, G.cone, steel, [Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.1], [0.06, 0.26, 0.06], [Math.PI / 2, 0, -a], false);
    }
    add(g, G.sphereLow, hot, [0, 0, 0.12], [0.12, 0.12, 0.08], null, false);
    muzzle.position.set(0, 0, 0.3);
  }
  g.scale.setScalar(0.95 * Math.max(0.85, size));
  g.userData.baseZ = g.position.z;
  rig.weaponId = weaponId;
  rig.weaponNode = g;
  return g;
}

/* ───────────────────────────── 좀비 ───────────────────────────── */
function buildZombie(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.02;
  g.add(body); rig.body = body; rig.bodyY = 1.02;

  add(body, G.capsule, m.main, [0, 0, 0], [0.56, 0.66, 0.44], [0.06, 0, 0]);
  add(body, G.box, m.dark, [0, -0.14, 0.02], [0.64, 0.5, 0.5], null, false);   // 낡은 옷
  add(body, G.sphereLow, m.belly, [0, -0.18, 0.24], [0.3, 0.2, 0.2], null, false);
  add(body, G.sphereLow, m.dark, [0.2, 0.24, 0.05], [0.14, 0.16, 0.12], null, false);  // 어깨 뼈

  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.12);
  body.add(head); rig.head = head;
  add(head, G.sphereLow, m.main, [0, 0, 0], [0.3, 0.31, 0.3]);
  add(head, G.sphereLow, m.belly, [0, -0.08, 0.24], [0.16, 0.13, 0.14], null, false);
  add(head, G.sphereLow, m.dark, [0.11, 0.08, 0.24], [0.055, 0.06, 0.04], null, false);
  add(head, G.sphereLow, m.dark, [-0.11, 0.08, 0.24], [0.055, 0.06, 0.04], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.14, 0.16);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0, 0.12], [0.18, 0.07, 0.2], null, false);

  // 앞으로 뻗은 두 팔
  rig.arms = [];
  [1, -1].forEach((side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.37, 0.32, 0.06);
    body.add(piv);
    add(piv, G.cyl, m.main, [0, -0.06, 0.3], [0.12, 0.66, 0.12], [Math.PI / 2, 0, 0]);
    add(piv, G.cyl, m.dark, [0, -0.06, 0.66], [0.09, 0.42, 0.09], [Math.PI / 2, 0, 0], false);
    add(piv, G.sphereLow, m.main, [0, -0.06, 0.9], [0.15, 0.1, 0.16], null, false);
    rig.arms.push({ pivot: piv, side });
  });

  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.21, -0.42, 0);
    body.add(piv);
    add(piv, G.leg, m.dark, [0, -0.3, 0], [0.12, 0.6, 0.12]);
    add(piv, G.box, m.dark, [0, -0.58, 0.12], [0.2, 0.1, 0.3], null, false);
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });
  rig.height = 2.05;
}

/* ───────────────────────────── 스켈레톤 ───────────────────────────── */
function buildSkeleton(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.05;
  g.add(body); rig.body = body; rig.bodyY = 1.05;

  add(body, G.cyl, m.main, [0, 0, 0], [0.11, 0.95, 0.11], [0, 0, 0]);          // 척추
  for (let i = 0; i < 3; i++) {
    add(body, G.box, m.accent, [0, 0.24 - i * 0.22, 0], [0.52 - i * 0.03, 0.07, 0.3], null, false);  // 갈비 3줄
    add(body, G.box, m.main, [0.26, 0.22 - i * 0.2, 0.02], [0.06, 0.24, 0.07], [0, 0, -0.2], false);
    add(body, G.box, m.main, [-0.26, 0.22 - i * 0.2, 0.02], [0.06, 0.24, 0.07], [0, 0, 0.2], false);
  }
  add(body, G.box, m.main, [0, -0.38, 0], [0.36, 0.14, 0.22], null, false);    // 골반

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.04);
  body.add(head); rig.head = head;
  add(head, G.sphereLow, m.main, [0, 0, 0], [0.25, 0.27, 0.26]);
  add(head, G.box, m.accent, [0, -0.13, 0.1], [0.3, 0.12, 0.3], null, false);   // 턱뼈
  add(head, G.sphereLow, m.dark, [0.1, 0.04, 0.18], [0.055, 0.065, 0.04], null, false);
  add(head, G.sphereLow, m.dark, [-0.1, 0.04, 0.18], [0.055, 0.065, 0.04], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.16, 0.12);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.accent, [0, 0, 0.1], [0.24, 0.06, 0.24], null, false);

  // 팔 + 뼈칼
  rig.arms = [];
  [1, -1].forEach((side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.28, 0.32, 0.02);
    body.add(piv);
    add(piv, G.cyl, m.main, [0, -0.26, 0.02], [0.055, 0.52, 0.055], [0.15, 0, 0]);
    add(piv, G.sphereLow, m.accent, [0, -0.54, 0.06], [0.08, 0.08, 0.08], null, false);
    const arm = { pivot: piv, side };
    if (side > 0) {
      const sword = new THREE.Group();
      sword.position.set(0, -0.58, 0.1);
      sword.rotation.x = 0.5;
      piv.add(sword);
      add(sword, G.box, m.belly, [0, -0.05, 0.55], [0.07, 0.03, 1.05], null, false);  // 칼날
      add(sword, G.box, m.accent, [0, -0.05, 0.12], [0.24, 0.06, 0.1], null, false);   // 가드
      add(sword, G.cyl, m.dark, [0, -0.05, -0.1], [0.05, 0.26, 0.05], [Math.PI / 2, 0, 0], false);
      arm.sword = true;
    }
    rig.arms.push(arm);
  });

  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.16, -0.44, 0);
    body.add(piv);
    add(piv, G.cyl, m.main, [0, -0.32, 0], [0.055, 0.66, 0.055]);
    add(piv, G.box, m.dark, [0, -0.66, 0.1], [0.16, 0.08, 0.26], null, false);
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });
  rig.height = 2.15;
}

/* ───────────────────────────── 거대 뱀 ───────────────────────────── */
function buildSnake(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.42;
  g.add(body); rig.body = body; rig.bodyY = 0.42;

  // 몸통 마디
  for (let i = 0; i < 5; i++) {
    const z = 0.55 - i * 0.44;
    const r = 0.34 - i * 0.03;
    add(body, G.sphereLow, i % 2 ? m.main : m.dark, [0, 0, z], [r, r * 0.86, r * 1.25], null, i < 2);
  }
  // 세워진 목
  add(body, G.cyl, m.main, [0, 0.32, 0.7], [0.17, 0.7, 0.17], [0.85, 0, 0]);
  add(body, G.sphereLow, m.dark, [0, 0.12, 0.5], [0.2, 0.14, 0.22], null, false);
  // 꼬리 (마디 애니메이션)
  let tailParent = body;
  let tz = -1.55;
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, 0, i === 0 ? tz : -0.42);
    tailParent.add(seg);
    add(seg, G.cone, m.main, [0, 0, -0.22], [0.2 - i * 0.045, 0.5, 0.18 - i * 0.04], [-Math.PI / 2, 0, 0], false);
    tailParent = seg;
  }
  rig.tail = body.children[body.children.length - 1];
  rig.tailTip = tailParent;

  const head = new THREE.Group();
  head.position.set(0, 0.66, 0.98);
  body.add(head); rig.head = head;
  add(head, G.sphereLow, m.main, [0, 0, 0], [0.3, 0.24, 0.34]);
  add(head, G.sphereLow, m.dark, [0, 0.12, 0.0], [0.22, 0.1, 0.28], null, false);   // 두건
  add(head, G.sphereLow, m.accent, [0.11, 0.08, 0.18], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.accent, [-0.11, 0.08, 0.18], [0.045, 0.05, 0.04], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 0.14);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0, 0.15], [0.22, 0.07, 0.3], null, false);
  add(head, G.coneLow, m.belly, [0.08, -0.14, 0.22], [0.028, 0.15, 0.028], [Math.PI, 0, 0], false);
  add(head, G.coneLow, m.belly, [-0.08, -0.14, 0.22], [0.028, 0.15, 0.028], [Math.PI, 0, 0], false);

  rig.legs = [];
  rig.height = 1.4;
}

/* ───────────────────────────── 하이에나 ───────────────────────────── */
function buildHyena(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.86;
  g.add(body); rig.body = body; rig.bodyY = 0.86;

  add(body, G.sphere, m.main, [0, 0.02, 0], [0.36, 0.36, 0.86], [-0.1, 0, 0]);
  add(body, G.sphere, m.main, [0, 0.2, 0.44], [0.38, 0.38, 0.34]);   // 높은 어깨
  add(body, G.sphereLow, m.belly, [0, -0.18, 0.06], [0.28, 0.16, 0.56], null, false);
  add(body, G.sphereLow, m.dark, [0, 0.32, 0.1], [0.26, 0.16, 0.4], null, false);  // 갈기
  for (let i = 0; i < 10; i++) {
    const z = 0.45 - (i % 5) * 0.22;
    const side = i < 5 ? 1 : -1;
    const y = 0.14 + ((i * 5) % 3) * 0.06;
    add(body, G.sphereLow, m.dark, [side * 0.32, y, z], [0.035, 0.035, 0.05], null, false);
  }

  rig.legs = quadLegs(body, m.main, { x: 0.26, zf: 0.5, zb: -0.5, len: 0.82, r: 0.09 });

  const head = new THREE.Group();
  head.position.set(0, 0.4, 0.72);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.28, 0.27, 0.3]);
  add(head, G.sphere, m.accent, [0, -0.08, 0.24], [0.18, 0.15, 0.2]);
  add(head, G.sphereLow, m.dark, [0, -0.02, 0.4], [0.07, 0.06, 0.06], null, false);
  add(head, G.sphereLow, m.dark, [0.13, 0.1, 0.15], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.dark, [-0.13, 0.1, 0.15], [0.045, 0.05, 0.04], null, false);
  add(head, G.coneLow, m.main, [0.18, 0.28, -0.04], [0.09, 0.26, 0.07], [-0.1, 0, -0.25]);
  add(head, G.coneLow, m.main, [-0.18, 0.28, -0.04], [0.09, 0.26, 0.07], [-0.1, 0, 0.25]);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 0.16);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0, 0.14], [0.16, 0.07, 0.28], null, false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.06, -0.82);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0.08, -0.24], [0.1, 0.5, 0.1], [1.4, 0, 0], false);
  rig.height = 1.55;
}

/* ───────────────────────────── 디-렉스 ───────────────────────────── */
function buildDRex(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.95;
  g.add(body); rig.body = body; rig.bodyY = 1.95;

  add(body, G.sphere, m.main, [0, 0, 0], [0.56, 0.6, 0.95]);
  add(body, G.sphere, m.main, [0, 0.14, 0.6], [0.5, 0.46, 0.46]);
  add(body, G.sphereLow, m.belly, [0, -0.26, 0.1], [0.4, 0.26, 0.7], null, false);
  for (let i = 0; i < 5; i++) {
    add(body, G.coneLow, m.dark, [0, 0.52, 0.3 - i * 0.22], [0.1, 0.22, 0.08], [0.2, 0, 0], false);
  }

  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.4, -0.18, -0.08);
    body.add(piv);
    add(piv, G.leg, m.main, [0, -0.42, 0], [0.2, 0.88, 0.23]);
    add(piv, G.leg, m.dark, [0, -1.02, 0.06], [0.1, 0.46, 0.1]);
    add(piv, G.box, m.dark, [0, -1.27, 0.16], [0.25, 0.12, 0.46]);
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });

  // 거대한 근육질 팔
  rig.arms = [];
  [1, -1].forEach((side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.72, 0.16, 0.5);
    body.add(sh);
    add(sh, G.cyl, m.main, [0, -0.22, 0.1], [0.2, 0.66, 0.2], [0.5, 0, 0]);
    add(sh, G.cyl, m.dark, [0, -0.56, 0.26], [0.15, 0.5, 0.15], [0.8, 0, 0]);
    add(sh, G.sphereLow, m.dark, [0, -0.82, 0.42], [0.24, 0.2, 0.24]);       // 주먹
    for (let c = 0; c < 3; c++) {
      add(sh, G.coneLow, m.accent, [side * (c - 1) * 0.11, -0.94, 0.52], [0.04, 0.24, 0.04], [1.9, 0, 0], false);
    }
    rig.arms.push({ pivot: sh, side });
  });

  // 돔형 머리 + 큰 턱
  const head = new THREE.Group();
  head.position.set(0, 0.46, 0.84);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0.08, 0.04], [0.36, 0.38, 0.36]);
  add(head, G.sphereLow, m.dark, [0, 0.32, -0.1], [0.3, 0.16, 0.26], null, false); // 돔 크레스트
  add(head, G.box, m.main, [0, 0.0, 0.46], [0.5, 0.38, 0.66]);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.16, 0.2);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0, 0.32], [0.44, 0.15, 0.6]);
  for (let i = 0; i < 6; i++) {
    add(head, G.coneLow, m.accent, [0.23, -0.16, 0.24 + i * 0.1], [0.045, 0.15, 0.045], [Math.PI, 0, 0], false);
    add(head, G.coneLow, m.accent, [-0.23, -0.16, 0.24 + i * 0.1], [0.045, 0.15, 0.045], [Math.PI, 0, 0], false);
  }
  add(head, G.sphereLow, m.eye, [0.24, 0.14, 0.2], [0.055, 0.06, 0.05], null, false);
  add(head, G.sphereLow, m.eye, [-0.24, 0.14, 0.2], [0.055, 0.06, 0.05], null, false);
  add(head, G.coneLow, m.dark, [0.2, 0.36, 0.0], [0.07, 0.24, 0.06], [0, 0, -0.35]);
  add(head, G.coneLow, m.dark, [-0.2, 0.36, 0.0], [0.07, 0.24, 0.06], [0, 0, 0.35]);

  const tail = new THREE.Group();
  tail.position.set(0, 0.16, -0.9);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.45], [0.34, 1.15, 0.28], [-Math.PI / 2, 0, 0]);
  const tip = new THREE.Group(); tip.position.set(0, 0, -0.9); tail.add(tip); rig.tailTip = tip;
  add(tip, G.cone, m.dark, [0, 0, -0.36], [0.19, 0.9, 0.16], [-Math.PI / 2, 0, 0]);
  rig.height = 3.2;
}

/* ── 상어류 꼬리지느러미: 위-뒤로 긴 윗날개, 아래-뒤로 짧은 아랫날개로 된 세로 초승달 판 ── */
function caudalFin(parent, material, s = 1) {
  const sh = new THREE.Shape();
  sh.moveTo(0.09 * s, 0);                                          // 꼬리뿌리(뾰족한 앞) — 꼬리자루에 박힌다
  sh.quadraticCurveTo(0.0 * s, 0.24 * s, -0.40 * s, 0.52 * s);     // 윗날개 앞날 → 위-뒤 끝
  sh.quadraticCurveTo(-0.21 * s, 0.22 * s, -0.24 * s, 0.02 * s);   // 윗날개 뒷날 (오목한 안쪽)
  sh.quadraticCurveTo(-0.21 * s, -0.14 * s, -0.36 * s, -0.30 * s); // 아랫날개 뒷날 → 아래-뒤 끝
  sh.quadraticCurveTo(-0.10 * s, -0.15 * s, 0.09 * s, 0);          // 아랫날개 앞날
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.03 * s, bevelEnabled: true, bevelThickness: 0.01 * s, bevelSize: 0.02 * s,
    bevelSegments: 2, curveSegments: 10,
  });
  geo.translate(0, 0, -0.015 * s);  // 두께 중심 맞춤
  geo.rotateY(-Math.PI / 2);        // 옆면(Y-Z)에 세워진 납작한 판으로
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

/* ───────────────────────────── 상어 ───────────────────────────── */
function buildShark(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.34;
  g.add(body); rig.body = body; rig.bodyY = 0.34;

  // 유선형 몸통
  add(body, G.sphere, m.main, [0, 0, 0], [0.34, 0.36, 1.1]);
  add(body, G.sphereLow, m.belly, [0, -0.12, 0.06], [0.24, 0.17, 0.74], null, false);

  // 등지느러미 · 작은 등지느러미 두 개
  add(body, G.coneLow, m.dark, [0, 0.36, -0.08], [0.1, 0.52, 0.3], [-0.55, 0, 0]);
  add(body, G.coneLow, m.dark, [0, 0.28, -0.62], [0.06, 0.2, 0.16], [-0.7, 0, 0], false);
  // 배지느러미 (옆구리가 아니라 배 아래에서 뒤-아래로)
  add(body, G.coneLow, m.dark, [0.17, -0.21, -0.42], [0.04, 0.11, 0.09], [-2.3, 0, -0.5], false);
  add(body, G.coneLow, m.dark, [-0.17, -0.21, -0.42], [0.04, 0.11, 0.09], [-2.3, 0, 0.5], false);

  // 가슴지느러미 (지면 가까이)
  add(body, G.sphereLow, m.dark, [0.44, -0.14, 0.26], [0.36, 0.05, 0.19], [0, 0.34, -0.22]);
  add(body, G.sphereLow, m.dark, [-0.44, -0.14, 0.26], [0.36, 0.05, 0.19], [0, -0.34, 0.22]);

  // 꼬리: 몸통 뒤에서 가늘어지는 꼬리자루 + 세로 초승달 꼬리지느러미
  const tail = new THREE.Group();
  tail.position.set(0, 0.05, -0.8);
  body.add(tail); rig.tail = tail;
  add(tail, G.coneLow, m.main, [0, 0, -0.14], [0.19, 0.48, 0.22], [-Math.PI / 2, 0, 0], false);
  const tip = new THREE.Group();
  tip.position.set(0, 0, -0.35);
  tail.add(tip); rig.tailTip = tip;
  caudalFin(tip, m.dark, 1);

  // 머리: 몸통에서 바로 이어지는 쐐기형 주둥이 (앞으로 갈수록 납작해지고 둥글게 마무리된다)
  const head = new THREE.Group();
  head.position.set(0, -0.02, 1.02);
  body.add(head); rig.head = head;
  add(head, SNOUT_GEO, m.main, [0, 0, -0.465], [0.27, 0.885, 0.3], [Math.PI / 2, 0, 0]);

  // 아가리: 주둥이 아래 검은 입 테두리 + 흰 아래턱
  add(head, G.sphereLow, m.dark, [0, -0.09, 0.15], [0.055, 0.022, 0.11], [-0.3, 0, 0], false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.02, -0.1);
  head.add(jaw); rig.jaw = jaw;
  // 아래턱: 턱 관절에서 앞으로 뽑은 판 — 닫으면 주둥이 아래에 딱 붙는다
  add(jaw, G.sphereLow, m.main, [0, -0.1, 0.12], [0.065, 0.026, 0.12], [-0.28, 0, 0], false);

  // 이빨: 아가리 테두리에 짧게 붙어 있는 톱니
  for (let i = 0; i < 3; i++) {
    const zz = 0.235 - i * 0.045;
    const xx = 0.034 - i * 0.002;
    add(head, G.coneLow, m.accent, [xx, -0.104, zz], [0.01, 0.026, 0.01], [Math.PI - 0.05, 0, -0.03], false);
    add(head, G.coneLow, m.accent, [-xx, -0.104, zz], [0.01, 0.026, 0.01], [Math.PI - 0.05, 0, 0.03], false);
    add(jaw, G.coneLow, m.accent, [xx * 0.8, -0.075, zz - 0.06], [0.009, 0.022, 0.009], [0.08, 0, -0.03], false);
    add(jaw, G.coneLow, m.accent, [-xx * 0.8, -0.075, zz - 0.06], [0.009, 0.022, 0.009], [0.08, 0, 0.03], false);
  }
  add(head, G.sphereLow, m.eye, [0.128, 0.05, -0.05], [0.021, 0.028, 0.023], null, false);
  add(head, G.sphereLow, m.eye, [-0.128, 0.05, -0.05], [0.021, 0.028, 0.023], null, false);
  add(head, G.sphereLow, m.eye, [-0.19, 0.055, 0.03], [0.036, 0.044, 0.032], null, false);
  // 아가미 틈
  for (let i = 0; i < 3; i++) {
    add(body, G.box, m.dark, [0.29, 0.02, 0.46 - i * 0.09], [0.02, 0.18, 0.025], [0, 0, 0.12], false);
    add(body, G.box, m.dark, [-0.29, 0.02, 0.46 - i * 0.09], [0.02, 0.18, 0.025], [0, 0, -0.12], false);
  }
  rig.height = 1.15;
}

/* ───────────────────────────── 메갈로돈 ───────────────────────────── */
function buildMegalodon(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.62;
  g.add(body); rig.body = body; rig.bodyY = 0.62;

  // 육중한 몸통
  add(body, G.sphere, m.main, [0, 0, 0], [0.58, 0.56, 1.35]);
  add(body, G.sphereLow, m.belly, [0, -0.24, 0.05], [0.46, 0.3, 1.1], null, false);

  // 거대 등지느러미
  add(body, G.coneLow, m.dark, [0, 0.5, -0.05], [0.14, 0.72, 0.42], [-0.5, 0, 0]);
  add(body, G.coneLow, m.dark, [0, 0.42, -0.72], [0.08, 0.3, 0.2], [-0.7, 0, 0], false);
  // 배지느러미 (옆구리가 아니라 배 아래에서 뒤-아래로)
  add(body, G.coneLow, m.dark, [0.24, -0.42, -0.62], [0.07, 0.18, 0.14], [-2.2, 0, -0.4], false);
  add(body, G.coneLow, m.dark, [-0.24, -0.42, -0.62], [0.07, 0.18, 0.14], [-2.2, 0, 0.4], false);

  // 커다란 가슴지느러미
  add(body, G.sphereLow, m.dark, [0.72, -0.28, 0.3], [0.58, 0.07, 0.28], [0, 0.36, -0.2]);
  add(body, G.sphereLow, m.dark, [-0.72, -0.28, 0.3], [0.58, 0.07, 0.28], [0, -0.36, 0.2]);

  // 강력한 꼬리: 두꺼운 꼬리자루 + 거대한 초승달 꼬리지느러미
  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.9);
  body.add(tail); rig.tail = tail;
  add(tail, G.coneLow, m.main, [0, 0, -0.29], [0.32, 0.66, 0.38], [-Math.PI / 2, 0, 0], false);
  const tip = new THREE.Group();
  tip.position.set(0, 0, -0.57);
  tail.add(tip); rig.tailTip = tip;
  caudalFin(tip, m.dark, 1.55);

  // 머리 — 상어와 똑같은 둥근 라테(SNOUT_GEO) 유선형 주둥이를 메갈로돈 크기(K배)로
  const K = 1.7;
  const head = new THREE.Group();
  head.position.set(0, 0.02, 1.02);
  body.add(head); rig.head = head;
  add(head, SNOUT_GEO, m.main, [0, 0, -0.465 * K], [0.27 * K, 0.885 * K, 0.3 * K], [Math.PI / 2, 0, 0]);

  // 아가리: 주둥이 아래 검은 입 테두리 + 안쪽으로 다듬은 아래턱
  add(head, G.sphereLow, m.dark, [0, -0.09 * K, 0.15 * K], [0.055 * K, 0.022 * K, 0.11 * K], [-0.3, 0, 0], false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.02 * K, -0.1 * K);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.sphereLow, m.main, [0, -0.1 * K, 0.12 * K], [0.065 * K, 0.026 * K, 0.12 * K], [-0.28, 0, 0], false);

  // 이빨: 아가리 테두리에 짧게 붙은 톱니 (위·아래 한 쌍씩)
  for (let i = 0; i < 4; i++) {
    const zz = (0.235 - i * 0.045) * K;
    const xx = (0.034 - i * 0.002) * K;
    add(head, G.coneLow, m.accent, [xx, -0.104 * K, zz], [0.01 * K, 0.026 * K, 0.01 * K], [Math.PI - 0.05, 0, -0.03], false);
    add(head, G.coneLow, m.accent, [-xx, -0.104 * K, zz], [0.01 * K, 0.026 * K, 0.01 * K], [Math.PI - 0.05, 0, 0.03], false);
    add(jaw, G.coneLow, m.accent, [xx * 0.8, -0.075 * K, zz - 0.06 * K], [0.009 * K, 0.022 * K, 0.009 * K], [0.08, 0, -0.03], false);
    add(jaw, G.coneLow, m.accent, [-xx * 0.8, -0.075 * K, zz - 0.06 * K], [0.009 * K, 0.022 * K, 0.009 * K], [0.08, 0, 0.03], false);
  }
  // 눈 — 주둥이 옆면에 또렷하게
  add(head, G.sphereLow, m.eye, [0.2, 0.07, 0.42], [0.03, 0.036, 0.03], null, false);
  add(head, G.sphereLow, m.eye, [-0.2, 0.07, 0.42], [0.03, 0.036, 0.03], null, false);
  for (let i = 0; i < 4; i++) {
    add(body, G.box, m.dark, [0.52, 0.02, 0.6 - i * 0.1], [0.025, 0.26, 0.03], [0, 0, 0.1], false);
    add(body, G.box, m.dark, [-0.52, 0.02, 0.6 - i * 0.1], [0.025, 0.26, 0.03], [0, 0, -0.1], false);
  }
  rig.height = 1.7;
}

/* ───────────────────────────── 모사사우르스 ───────────────────────────── */
function buildMosasaurus(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.78;
  g.add(body); rig.body = body; rig.bodyY = 0.78;

  // 길게 이어진 해양 파충류 몸통 (3마디)
  add(body, G.sphere, m.main, [0, 0, 0.16], [0.42, 0.44, 0.78]);
  add(body, G.sphere, m.main, [0, -0.02, -0.66], [0.36, 0.38, 0.62]);
  add(body, G.sphereLow, m.belly, [0, -0.2, 0.1], [0.34, 0.24, 1.0], null, false);
  // 등 돌기
  for (let i = 0; i < 6; i++) {
    add(body, G.coneLow, m.dark, [0, 0.36 - i * 0.02, 0.5 - i * 0.22], [0.06, 0.2, 0.1], [-0.35, 0, 0], false);
  }

  // 네 개의 노 지느러미
  add(body, G.sphereLow, m.dark, [0.52, -0.16, 0.42], [0.42, 0.06, 0.22], [0, 0.4, -0.25]);
  add(body, G.sphereLow, m.dark, [-0.52, -0.16, 0.42], [0.42, 0.06, 0.22], [0, -0.4, 0.25]);
  add(body, G.sphereLow, m.dark, [0.42, -0.16, -0.42], [0.32, 0.05, 0.18], [0, 0.2, -0.2]);
  add(body, G.sphereLow, m.dark, [-0.42, -0.16, -0.42], [0.32, 0.05, 0.18], [0, -0.2, 0.2]);

  // 긴 꼬리 · 꼬리지느러미
  const tail = new THREE.Group();
  tail.position.set(0, 0, -1.16);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.34], [0.22, 0.8, 0.2], [-Math.PI / 2, 0, 0]);
  add(tail, G.coneLow, m.dark, [0, 0.22, -0.6], [0.08, 0.4, 0.12], [0.5, 0, 0], false);
  const tip = new THREE.Group(); tip.position.set(0, 0, -0.7); tail.add(tip); rig.tailTip = tip;

  // 긴 악어 턱
  const head = new THREE.Group();
  head.position.set(0, 0.06, 0.94);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0.06], [0.26, 0.22, 0.3]);
  add(head, G.box, m.main, [0, 0.02, 0.5], [0.3, 0.2, 0.66]);
  add(head, G.sphereLow, m.accent, [0, 0.14, 0.28], [0.16, 0.08, 0.24], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, 0.2);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0.01, 0.36], [0.26, 0.1, 0.68]);
  for (let i = 0; i < 6; i++) {
    add(head, G.coneLow, m.accent, [0.13, -0.06, 0.22 + i * 0.1], [0.03, 0.12, 0.03], [Math.PI, 0, 0], false);
    add(head, G.coneLow, m.accent, [-0.13, -0.06, 0.22 + i * 0.1], [0.03, 0.12, 0.03], [Math.PI, 0, 0], false);
  }
  add(head, G.sphereLow, m.eye, [0.16, 0.1, 0.12], [0.045, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.16, 0.1, 0.12], [0.045, 0.05, 0.04], null, false);
  add(head, G.coneLow, m.dark, [0.14, 0.22, -0.04], [0.05, 0.16, 0.05], [0, 0, -0.3], false);
  add(head, G.coneLow, m.dark, [-0.14, 0.22, -0.04], [0.05, 0.16, 0.05], [0, 0, 0.3], false);
  rig.height = 1.45;
}

/* ───────────────────────────── 레비아탄 ───────────────────────────── */
function buildLeviathan(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.15;
  g.add(body); rig.body = body; rig.bodyY = 1.15;

  // 심해 바다벰 — 아래로 감긴 몸통
  add(body, G.sphereLow, m.main, [0, -0.62, -0.1], [0.72, 0.4, 0.78]);
  add(body, G.capsule, m.main, [0, 0.1, 0], [0.78, 0.86, 0.72], [0.1, 0, 0]);
  add(body, G.sphereLow, m.belly, [0, -0.1, 0.24], [0.5, 0.34, 0.4], null, false);
  // 빛나는 등지느러미
  for (let i = 0; i < 5; i++) {
    const y = 0.42 - i * 0.24;
    add(body, G.coneLow, m.accent, [0, y, -0.42 + i * 0.02], [0.08, 0.34, 0.24], [1.1, 0, 0], false);
  }
  add(body, G.sphereLow, m.accent, [0.44, 0.02, 0.1], [0.3, 0.05, 0.2], [0, 0.5, 0.2], false);
  add(body, G.sphereLow, m.accent, [-0.44, 0.02, 0.1], [0.3, 0.05, 0.2], [0, -0.5, -0.2], false);

  // 바닥을 받치는 지느러미
  add(body, G.sphereLow, m.dark, [0.46, -0.86, 0.02], [0.34, 0.06, 0.26], [0, 0.2, -0.1]);
  add(body, G.sphereLow, m.dark, [-0.46, -0.86, 0.02], [0.34, 0.06, 0.26], [0, -0.2, 0.1]);

  // 긴 목 · 뱀 머리
  const head = new THREE.Group();
  head.position.set(0, 0.98, 0.44);
  body.add(head); rig.head = head;
  add(head, G.cyl, m.main, [0, -0.34, -0.26], [0.18, 0.72, 0.18], [0.75, 0, 0]);
  add(head, G.sphere, m.main, [0, 0.02, 0.1], [0.28, 0.24, 0.34]);
  add(head, G.box, m.main, [0, 0.0, 0.42], [0.28, 0.18, 0.44]);
  add(head, G.sphereLow, m.accent, [0, 0.12, 0.26], [0.14, 0.08, 0.24], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, 0.14);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0.0, 0.32], [0.24, 0.09, 0.5]);
  for (let i = 0; i < 4; i++) {
    add(head, G.coneLow, m.accent, [0.12, -0.07, 0.2 + i * 0.09], [0.028, 0.12, 0.028], [Math.PI, 0, 0], false);
    add(head, G.coneLow, m.accent, [-0.12, -0.07, 0.2 + i * 0.09], [0.028, 0.12, 0.028], [Math.PI, 0, 0], false);
  }
  add(head, G.sphereLow, m.accent, [0.15, 0.12, 0.14], [0.05, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.accent, [-0.15, 0.12, 0.14], [0.05, 0.05, 0.04], null, false);
  // 뿔
  add(head, G.coneLow, m.accent, [0.16, 0.26, -0.04], [0.06, 0.3, 0.05], [0.2, 0, -0.4]);
  add(head, G.coneLow, m.accent, [-0.16, 0.26, -0.04], [0.06, 0.3, 0.05], [0.2, 0, 0.4]);

  // 긴 꼬리
  const tail = new THREE.Group();
  tail.position.set(0, -0.42, -0.62);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.5], [0.26, 1.05, 0.2], [-Math.PI / 2 - 0.25, 0, 0]);
  add(tail, G.sphereLow, m.accent, [0, 0.0, -1.0], [0.24, 0.08, 0.26], [0, 0, 0], false);
  const tip = new THREE.Group(); tip.position.set(0, 0, -0.94); tail.add(tip); rig.tailTip = tip;
  rig.height = 2.4;
}

/* ───────────────────────────── 스톤골렘 ───────────────────────────── */
function buildStoneGolem(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.05;
  g.add(body); rig.body = body; rig.bodyY = 1.05;

  // 바위 덩어리 몸통
  add(body, G.box, m.main, [0, 0.06, 0], [1.18, 0.96, 0.82], [0, 0, 0]);
  add(body, G.box, m.dark, [0, 0.38, 0.02], [0.96, 0.4, 0.7], [0.06, 0.1, 0]);
  add(body, G.sphereLow, m.main, [0.3, 0.5, 0.22], [0.34, 0.3, 0.3]);
  add(body, G.sphereLow, m.main, [-0.3, 0.5, 0.22], [0.34, 0.3, 0.3]);
  add(body, G.sphereLow, m.dark, [0.02, 0.1, 0.44], [0.34, 0.3, 0.2], null, false);
  // 빛나는 룬
  add(body, G.box, m.accent, [0, 0.1, 0.42], [0.1, 0.34, 0.03], null, false);
  add(body, G.box, m.accent, [0.16, 0.3, 0.42], [0.1, 0.04, 0.03], null, false);
  add(body, G.box, m.accent, [-0.16, -0.06, 0.42], [0.1, 0.04, 0.03], null, false);

  // 짧은 바위 다리
  rig.legs = quadLegs(body, m.dark, { x: 0.4, zf: 0.22, zb: -0.24, len: 0.62, r: 0.2 });
  rig.legs.forEach((l) => { l.pivot.position.x += l.left ? 0.06 : -0.06; });

  // 거대한 주먹
  const arms = [];
  [1, -1].forEach((side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.72, 0.4, 0.02);
    body.add(sh);
    add(sh, G.box, m.dark, [0, -0.36, 0], [0.32, 0.72, 0.3]);
    add(sh, G.box, m.main, [0, -0.82, 0.02], [0.5, 0.44, 0.48]);
    add(sh, G.sphereLow, m.accent, [0, -0.82, 0.26], [0.06, 0.06, 0.05], null, false);
    arms.push({ pivot: sh, side });
  });
  rig.arms = arms;

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.14);
  body.add(head); rig.head = head;
  add(head, G.box, m.main, [0, 0, 0], [0.56, 0.46, 0.5]);
  add(head, G.box, m.dark, [0, -0.06, 0.22], [0.4, 0.18, 0.1], null, false);
  add(head, G.box, m.accent, [0.13, 0.1, 0.24], [0.09, 0.07, 0.04], null, false);
  add(head, G.box, m.accent, [-0.13, 0.1, 0.24], [0.09, 0.07, 0.04], null, false);
  add(head, G.box, m.dark, [0, 0.26, -0.02], [0.62, 0.1, 0.5], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.16, 0.12);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.dark, [0, 0, 0.08], [0.38, 0.1, 0.24], null, false);
  rig.height = 2.2;
  rig.upright = true;
}

/* ─────────────────────── 원소 골렘 (불·물·풀·전기·얼음) ───────────────────────
   스톤골렘의 묵직한 바위 체형을 바탕으로, 가슴 코어와 어깨 장식을 원소별로 바꾼다. */
const ELEMENT_STYLE = {
  fire: { core: 0xff8a3a, glow: 0xff4a10 },
  water: { core: 0x5fd8ff, glow: 0x1a7ad0 },
  grass: { core: 0x9dff7a, glow: 0x2a9a3a },
  electric: { core: 0xffe85a, glow: 0xffb400 },
  ice: { core: 0xc4f4ff, glow: 0x5fc8f0 },
};

function buildElementalGolem(g, m, rig) {
  const el = rig.def.element || 'fire';
  const style = ELEMENT_STYLE[el] || ELEMENT_STYLE.fire;
  const coreMat = mat(style.core, { roughness: 0.3, metalness: 0.15, emissive: style.glow, emissiveIntensity: 1.0 });
  const glowMat = mat(style.glow, { roughness: 0.45, metalness: 0.1, emissive: style.glow, emissiveIntensity: 0.4 });
  rig.matList.push(coreMat, glowMat);
  rig.coreMat = coreMat;

  const body = new THREE.Group();
  body.position.y = 1.12;
  g.add(body); rig.body = body; rig.bodyY = 1.12;

  // 바위 몸통 — 어깨가 넓은 묵직한 체형 (바위 덩어이를 겹쳐 상자 느낌을 지운다)
  add(body, G.box, m.main, [0, 0.06, 0], [1.24, 0.98, 0.86]);
  add(body, G.box, m.dark, [0, 0.4, 0.02], [1.0, 0.42, 0.72], [0.05, 0.08, 0]);
  add(body, G.sphereLow, m.main, [0.36, 0.52, 0.16], [0.4, 0.34, 0.36]);
  add(body, G.sphereLow, m.main, [-0.36, 0.52, 0.16], [0.4, 0.34, 0.36]);
  add(body, G.sphereLow, m.dark, [0.02, 0.06, 0.46], [0.36, 0.34, 0.22], null, false);
  // 거친 바위 덩어리 — 모서리를 불룩하게 만들어 실루엣이 상자가 아니게
  add(body, G.sphereLow, m.main, [0.52, 0.2, 0.34], [0.32, 0.34, 0.28], [0.3, 0.4, -0.2]);
  add(body, G.sphereLow, m.main, [-0.52, 0.2, 0.34], [0.32, 0.34, 0.28], [0.3, -0.4, 0.2]);
  add(body, G.sphereLow, m.dark, [0.44, -0.24, 0.24], [0.34, 0.28, 0.3], [0, 0.2, 0.3], false);
  add(body, G.sphereLow, m.dark, [-0.44, -0.24, 0.24], [0.34, 0.28, 0.3], [0, -0.2, -0.3], false);
  add(body, G.sphereLow, m.main, [0, 0.24, -0.46], [0.5, 0.34, 0.24], [0.2, 0, 0]);

  // 원소 코어 — 가슴 한가운데에서 앞으로 불쏙 내민다
  const core = add(body, G.sphere, coreMat, [0, 0.06, 0.48], [0.23, 0.23, 0.17], null, false);
  rig.core = core;
  const coreGlow = add(body, G.sphere, coreMat, [0, 0.2, -0.52], [0.13, 0.13, 0.1], null, false);
  rig.coreGlow = coreGlow;
  // 코어를 둘러싼 바위 테
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(body, G.box, m.dark, [Math.cos(a) * 0.3, 0.06 + Math.sin(a) * 0.3, 0.42], [0.12, 0.07, 0.08], [0, 0, a], false);
  }

  // 다리 — 짧고 두꺼운 바위 다리
  rig.legs = quadLegs(body, m.dark, { x: 0.4, zf: 0.24, zb: -0.26, len: 0.64, r: 0.21 });

  // 거대한 주먹 팔
  const arms = [];
  [1, -1].forEach((side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.76, 0.44, 0.02);
    body.add(sh);
    add(sh, G.box, m.dark, [0, -0.36, 0], [0.34, 0.74, 0.32]);
    add(sh, G.box, m.main, [0, -0.84, 0.02], [0.54, 0.48, 0.5]);
    add(sh, G.sphereLow, glowMat, [0, -0.84, 0.26], [0.07, 0.07, 0.05], null, false);
    arms.push({ pivot: sh, side });
  });
  rig.arms = arms;

  // 머리 — 낮게 박힌 바위 머리 + 빛나는 눈
  const head = new THREE.Group();
  head.position.set(0, 0.82, 0.16);
  body.add(head); rig.head = head;
  add(head, G.box, m.main, [0, 0, 0], [0.58, 0.48, 0.52]);
  add(head, G.box, m.dark, [0, -0.07, 0.24], [0.42, 0.18, 0.1], null, false);
  add(head, G.box, coreMat, [0.13, 0.1, 0.24], [0.1, 0.075, 0.04], null, false);
  add(head, G.box, coreMat, [-0.13, 0.1, 0.24], [0.1, 0.075, 0.04], null, false);
  add(head, G.box, m.dark, [0, 0.26, -0.02], [0.64, 0.1, 0.52], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.18, 0.12);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.dark, [0, 0, 0.08], [0.4, 0.1, 0.24], null, false);

  /* ── 원소별 장식 ── */
  if (el === 'fire') {
    // 어깨에서 타오르는 불꽃 뿔 + 가슴 균열
    [1, -1].forEach((side) => {
      for (let i = 0; i < 3; i++) {
        add(body, G.coneLow, glowMat, [side * (0.34 + i * 0.1), 0.66 + i * 0.04, -0.12 + i * 0.16],
          [0.09 - i * 0.015, 0.34 - i * 0.06, 0.09], [0.18, 0, side * (0.18 + i * 0.12)], false);
      }
      add(body, G.coneLow, coreMat, [side * 0.2, 0.42, 0.31], [0.06, 0.34, 0.05], [0.1, 0, side * 0.5], false);
    });
    add(head, G.coneLow, glowMat, [0.18, 0.34, -0.02], [0.07, 0.3, 0.07], [0.15, 0, -0.32]);
    add(head, G.coneLow, glowMat, [-0.18, 0.34, -0.02], [0.07, 0.3, 0.07], [0.15, 0, 0.32]);
  } else if (el === 'water') {
    // 물결 크리스탈 — 어깨와 등에 돋는 푸른 결정
    [1, -1].forEach((side) => {
      add(body, G.sphereLow, glowMat, [side * 0.6, 0.44, 0.06], [0.3, 0.07, 0.24], [0, 0.4, side * -0.2], false);
      add(body, G.coneLow, coreMat, [side * 0.72, 0.66, -0.02], [0.11, 0.34, 0.1], [0.1, 0, side * 0.5]);
      add(body, G.coneLow, glowMat, [side * 0.5, 0.62, -0.16], [0.07, 0.24, 0.06], [-0.2, 0, side * 0.3], false);
    });
    add(body, G.torus, glowMat, [0, 0.5, 0.1], [0.42, 0.42, 0.28], [Math.PI / 2, 0, 0], false);
    add(head, G.coneLow, coreMat, [0, 0.34, -0.04], [0.09, 0.3, 0.08], [-0.15, 0, 0]);
    for (let i = 0; i < 4; i++) {
      add(body, G.sphereLow, glowMat, [-0.36 + i * 0.24, 0.2 + (i % 2) * 0.08, 0.46], [0.06, 0.04, 0.03], null, false);
    }
  } else if (el === 'grass') {
    // 나무뿌리 덩굴 + 잎
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? 1 : -1;
      const y0 = 0.5 - (i % 3) * 0.22;
      add(body, G.cyl, m.dark, [side * 0.62, y0, 0.2 - (i % 2) * 0.1], [0.045, 0.5, 0.045], [0, 0, side * (0.4 + i * 0.1)]);
      add(body, G.sphereLow, glowMat, [side * 0.7, y0 + 0.16, 0.24], [0.13, 0.05, 0.1], [0, side * 0.4, side * 0.5], false);
    }
    // 어깨·머리의 잎사귀
    [1, -1].forEach((side) => {
      add(body, G.coneLow, glowMat, [side * 0.44, 0.7, -0.02], [0.16, 0.3, 0.1], [0.3, 0, side * 0.7], false);
      add(body, G.coneLow, glowMat, [side * 0.3, 0.74, 0.12], [0.12, 0.24, 0.08], [0.5, 0, side * 0.4], false);
    });
    add(head, G.coneLow, glowMat, [0.2, 0.34, 0.02], [0.1, 0.26, 0.08], [0.2, 0, -0.7], false);
    add(head, G.coneLow, glowMat, [-0.2, 0.34, 0.02], [0.1, 0.26, 0.08], [0.2, 0, 0.7], false);
    // 이끼 덮인 어깨
    add(body, G.sphereLow, m.belly, [0.36, 0.58, 0.06], [0.3, 0.16, 0.28], null, false);
    add(body, G.sphereLow, m.belly, [-0.36, 0.58, 0.06], [0.3, 0.16, 0.28], null, false);
  } else if (el === 'electric') {
    // 코일 — 어깨와 팔뚝을 감은 도선
    [1, -1].forEach((side) => {
      add(body, G.torus, coreMat, [side * 0.62, 0.5, 0.02], [0.28, 0.28, 0.16], [Math.PI / 2, 0, 0], false);
      add(body, G.torus, glowMat, [side * 0.62, 0.38, 0.02], [0.24, 0.24, 0.14], [Math.PI / 2, 0, 0], false);
      add(body, G.coneLow, coreMat, [side * 0.62, 0.74, -0.04], [0.06, 0.3, 0.06], [0, 0, side * 0.2], false);
    });
    add(head, G.coneLow, coreMat, [0.2, 0.38, -0.02], [0.05, 0.3, 0.05], [0.1, 0, -0.5], false);
    add(head, G.coneLow, coreMat, [-0.2, 0.38, -0.02], [0.05, 0.3, 0.05], [0.1, 0, 0.5], false);
    for (let i = 0; i < 3; i++) {
      add(body, G.box, glowMat, [-0.2 + i * 0.2, 0.22, 0.47], [0.05, 0.24, 0.04], [0, 0, i % 2 ? 0.4 : -0.4], false);
    }
  } else {
    // 얼음 — 등·어깨·머리에 돋는 빙하 가시
    [1, -1].forEach((side) => {
      for (let i = 0; i < 3; i++) {
        add(body, G.coneLow, coreMat, [side * (0.3 + i * 0.2), 0.62 + (i === 1 ? 0.08 : 0), -0.3 - i * 0.06],
          [0.1 - i * 0.02, 0.38 - i * 0.06, 0.09], [0.4, 0, side * (0.2 + i * 0.2)], false);
      }
      add(body, G.coneLow, glowMat, [side * 0.74, 0.58, 0.04], [0.08, 0.26, 0.07], [0, 0, side * 0.6], false);
    });
    add(head, G.coneLow, coreMat, [0.17, 0.44, -0.04], [0.08, 0.4, 0.07], [-0.1, 0, -0.28]);
    add(head, G.coneLow, coreMat, [-0.17, 0.44, -0.04], [0.08, 0.4, 0.07], [-0.1, 0, 0.28]);
    add(head, G.coneLow, coreMat, [0, 0.46, -0.16], [0.07, 0.34, 0.06], [-0.3, 0, 0]);
    // 서리 결정
    for (let i = 0; i < 5; i++) {
      add(body, G.sphereLow, glowMat, [-0.4 + i * 0.2, 0.08 + (i % 2) * 0.14, 0.46], [0.05, 0.05, 0.04], null, false);
    }
  }

  rig.height = 2.3;
  rig.upright = true;
}

/* ───────────────────────────── 드래곤 ───────────────────────────── */
function buildDragon(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.3;
  g.add(body); rig.body = body; rig.bodyY = 1.3;

  add(body, G.sphere, m.main, [0, 0, 0.02], [0.4, 0.42, 0.86]);
  add(body, G.sphereLow, m.belly, [0, -0.18, 0.1], [0.3, 0.22, 0.66], null, false);
  // 등 가시
  for (let i = 0; i < 5; i++) {
    add(body, G.coneLow, m.dark, [0, 0.4, 0.4 - i * 0.22], [0.07, 0.24, 0.1], [0.15, 0, 0], false);
  }

  // 거대한 날개
  const wings = [];
  [1, -1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.32, 0.18, 0.02);
    body.add(pivot);
    add(pivot, G.sphereLow, m.main, [side * 0.58, 0.05, -0.06], [0.62, 0.07, 0.38], [0, side * 0.12, 0]);
    add(pivot, G.sphereLow, m.dark, [side * 0.94, -0.02, -0.34], [0.42, 0.05, 0.3], [0, side * 0.22, 0], false);
    add(pivot, G.sphereLow, m.dark, [side * 0.7, 0.02, 0.28], [0.38, 0.04, 0.2], [0, side * 0.1, 0], false);
    for (let i = 0; i < 3; i++) {
      add(pivot, G.coneLow, m.accent, [side * (0.5 + i * 0.28), 0.04, -0.42 - i * 0.04], [0.03, 0.3, 0.03], [1.4, 0, side * 0.2], false);
    }
    wings.push({ pivot, side });
  });
  rig.wings = wings;

  // 네 발
  const legs = [];
  [[1, 0.34], [-1, 0.34], [1, -0.34], [-1, -0.34]].forEach(([side, z], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, -0.16, z);
    body.add(pivot);
    add(pivot, G.cyl, m.dark, [0, -0.3, 0], [0.1, 0.6, 0.1]);
    add(pivot, G.box, m.accent, [0, -0.58, 0.08], [0.18, 0.09, 0.28], null, false);
    legs.push({ pivot, phase: i * (Math.PI / 2), front: z > 0, left: side > 0 });
  });
  rig.legs = legs;

  // 긴 목 · 뿔 달린 머리
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.74);
  body.add(head); rig.head = head;
  add(head, G.cyl, m.main, [0, -0.2, -0.22], [0.15, 0.62, 0.15], [0.9, 0, 0]);
  add(head, G.sphere, m.main, [0, 0.06, 0.12], [0.24, 0.22, 0.3]);
  add(head, G.box, m.main, [0, 0.02, 0.42], [0.24, 0.18, 0.4]);
  add(head, G.sphereLow, m.accent, [0, 0.14, 0.3], [0.12, 0.07, 0.22], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, 0.16);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0, 0.3], [0.2, 0.08, 0.5]);
  for (let i = 0; i < 4; i++) {
    add(head, G.coneLow, m.accent, [0.1, -0.07, 0.26 + i * 0.08], [0.025, 0.1, 0.025], [Math.PI, 0, 0], false);
    add(head, G.coneLow, m.accent, [-0.1, -0.07, 0.26 + i * 0.08], [0.025, 0.1, 0.025], [Math.PI, 0, 0], false);
  }
  add(head, G.sphereLow, m.eye, [0.14, 0.12, 0.16], [0.045, 0.05, 0.035], null, false);
  add(head, G.sphereLow, m.eye, [-0.14, 0.12, 0.16], [0.045, 0.05, 0.035], null, false);
  add(head, G.coneLow, m.dark, [0.13, 0.3, -0.02], [0.06, 0.3, 0.05], [0.15, 0, -0.3]);
  add(head, G.coneLow, m.dark, [-0.13, 0.3, -0.02], [0.06, 0.3, 0.05], [0.15, 0, 0.3]);
  add(head, G.coneLow, m.accent, [0, 0.26, -0.18], [0.05, 0.22, 0.05], [-0.3, 0, 0], false);

  // 가시 달린 꼬리
  const tail = new THREE.Group();
  tail.position.set(0, 0.04, -0.86);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.42], [0.2, 0.95, 0.16], [-Math.PI / 2, 0, 0]);
  add(tail, G.coneLow, m.accent, [0, 0.02, -0.92], [0.14, 0.3, 0.1], [-Math.PI / 2 - 0.3, 0, 0], false);
  const tip = new THREE.Group(); tip.position.set(0, 0, -0.86); tail.add(tip); rig.tailTip = tip;
  rig.height = 2.2;
  rig.air = true;
}

/* ───────────────────────────── 고블린 ───────────────────────────── */
function buildGoblin(g, m, rig) {
  const def = rig.def;
  const body = new THREE.Group();
  body.position.y = 0.62;
  g.add(body); rig.body = body; rig.bodyY = 0.62;

  // 작고 구부정한 몸
  add(body, G.capsule, m.main, [0, 0.02, 0], [0.42, 0.5, 0.36], [0.22, 0, 0]);
  add(body, G.sphereLow, m.belly, [0, -0.14, 0.16], [0.26, 0.2, 0.16], null, false);
  add(body, G.sphereLow, m.dark, [0, -0.06, -0.2], [0.2, 0.18, 0.1], null, false);

  // 짧은 다리
  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.16, -0.26, 0.02);
    body.add(piv);
    add(piv, G.cyl, m.dark, [0, -0.2, 0], [0.08, 0.4, 0.08]);
    add(piv, G.box, m.accent, [0, -0.4, 0.08], [0.14, 0.08, 0.22], null, false);
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });

  // 팔 + 몽둥이
  rig.arms = [];
  [1, -1].forEach((side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.28, 0.16, 0.02);
    body.add(piv);
    add(piv, G.cyl, m.main, [0, -0.2, 0.02], [0.06, 0.4, 0.06], [0.2, 0, 0]);
    add(piv, G.sphereLow, m.main, [0, -0.4, 0.06], [0.075, 0.07, 0.075], null, false);
    const arm = { pivot: piv, side };
    if (side > 0) {
      const club = new THREE.Group();
      club.position.set(0, -0.42, 0.1);
      club.rotation.x = 0.6;
      piv.add(club);
      add(club, G.cyl, m.dark, [0, 0, 0.22], [0.04, 0.46, 0.04], [Math.PI / 2, 0, 0], false);
      add(club, G.sphereLow, m.accent, [0, 0, 0.5], [0.1, 0.1, 0.12], null, false);
      for (let i = 0; i < 3; i++) {
        add(club, G.coneLow, m.dark, [Math.cos(i * 2.1) * 0.08, 0.06, 0.54], [0.025, 0.08, 0.025], [0.6, 0, 0], false);
      }
      arm.sword = true;
    }
    rig.arms.push(arm);
  });

  // 큰 머리 · 뾰족귀 · 코
  const head = new THREE.Group();
  head.position.set(0, 0.36, 0.12);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.3, 0.27, 0.28]);
  add(head, G.sphereLow, m.accent, [0, -0.06, 0.22], [0.16, 0.1, 0.14], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.14, 0.12);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.belly, [0, 0, 0.1], [0.18, 0.05, 0.16], null, false);
  for (let i = 0; i < 2; i++) {
    add(head, G.coneLow, m.accent, [0.06 + i * 0.05, -0.1, 0.2], [0.018, 0.06, 0.018], [Math.PI, 0, 0], false);
    add(head, G.coneLow, m.accent, [-0.06 - i * 0.05, -0.1, 0.2], [0.018, 0.06, 0.018], [Math.PI, 0, 0], false);
  }
  add(head, G.sphereLow, m.eye, [0.12, 0.06, 0.18], [0.05, 0.05, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.12, 0.06, 0.18], [0.05, 0.05, 0.04], null, false);
  // 뾰족한 귀
  add(head, G.coneLow, m.main, [0.3, 0.12, -0.02], [0.09, 0.34, 0.06], [0.2, 0, -1.1]);
  add(head, G.coneLow, m.main, [-0.3, 0.12, -0.02], [0.09, 0.34, 0.06], [0.2, 0, 1.1]);
  add(head, G.sphereLow, m.dark, [0, 0.24, -0.06], [0.2, 0.08, 0.16], null, false);
  rig.height = 1.15;
  rig.upright = true;
  void def;
}

/* ───────────────────────────── 강하닭 (RPG 최종 보스) ───────────────────────────── */
function buildStrongChicken(g, m, rig) {
  const combMat = mat(0xd83a3a, { roughness: 0.58, emissive: 0x5a0a0a, emissiveIntensity: 0.35 });
  const beakMat = mat(0xffc23a, { roughness: 0.36, metalness: 0.24, emissive: 0x6a3a00, emissiveIntensity: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffe08a, emissive: 0xffa020, emissiveIntensity: 1.15, roughness: 0.3, metalness: 0.85, flatShading: true,
  });
  const wattlMat = mat(0xc8323a, { roughness: 0.62, emissive: 0x4a0608, emissiveIntensity: 0.3 });
  rig.matList.push(combMat, beakMat, goldMat, wattlMat);

  const body = new THREE.Group();
  body.position.y = 1.12;
  g.add(body); rig.body = body; rig.bodyY = 1.12;

  // 거대하고 통통한 몸통 · 가슴 깃 · 등 깃
  add(body, G.sphere, m.main, [0, 0, 0], [0.7, 0.72, 0.78]);
  add(body, G.sphere, m.belly, [0, -0.06, 0.34], [0.54, 0.58, 0.44]);
  add(body, G.sphereLow, m.main, [0, 0.2, -0.24], [0.56, 0.4, 0.56], null, false);
  add(body, G.sphereLow, m.main, [0, 0.34, -0.06], [0.36, 0.2, 0.58], null, false);

  // 굵은 닭다리 + 황금 발톱
  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.3, -0.46, 0);
    body.add(piv);
    add(piv, G.leg, m.dark, [0, -0.26, 0], [0.17, 0.56, 0.17]);
    add(piv, G.box, m.dark, [0, -0.55, 0.1], [0.3, 0.12, 0.4], null, false);
    for (let k = -1; k <= 1; k++) {
      const claw = add(piv, G.cone, goldMat, [k * 0.09, -0.6, 0.34], [0.045, 0.2, 0.045], [Math.PI / 2.1, 0, 0], false);
      claw.castShadow = false;
    }
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });

  // 날개 (작은 밑동 + 여러 겹 깃털)
  rig.wingFlap = [];
  const wingMat = mat(0xeeddb4, { roughness: 0.86 });
  rig.matList.push(wingMat);
  [1, -1].forEach((side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.58, 0.18, 0.04);
    body.add(piv);
    add(piv, G.sphereLow, wingMat, [side * 0.02, -0.04, 0], [0.1, 0.2, 0.32]);
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const f = add(piv, G.coneLow, i % 2 ? goldMat : m.main,
        [side * (0.07 + t * 0.02), -0.08 - t * 0.16, -0.3 + t * 0.26],
        [0.1 + t * 0.02, 0.5 - t * 0.08, 0.07], [0.62 + t * 0.2, 0, side * -0.4], false);
      f.castShadow = false;
    }
    rig.wingFlap.push({ pivot: piv, side });
  });

  // 부채꼴 꼬리깃
  const tail = new THREE.Group();
  tail.position.set(0, 0.24, -0.66);
  body.add(tail); rig.tail = tail;
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 1.35;
    const f = add(tail, G.cone, i % 2 ? goldMat : m.main,
      [Math.sin(a) * 0.24, 0.3 + Math.cos(a) * 0.16, -0.14 - Math.cos(a) * 0.14],
      [0.15, 0.72, 0.07], [-0.66 - Math.cos(a) * 0.32, 0, -Math.sin(a) * 0.55], false);
    f.castShadow = false;
  }

  // 목 · 머리
  const head = new THREE.Group();
  head.position.set(0, 0.76, 0.48);
  body.add(head); rig.head = head;
  add(head, G.cyl, m.main, [0, -0.22, -0.02], [0.26, 0.52, 0.26], [0.14, 0, 0]);
  add(head, G.sphere, m.main, [0, 0, 0], [0.38, 0.38, 0.36]);
  add(head, G.sphereLow, m.belly, [0, -0.08, 0.2], [0.3, 0.24, 0.24], null, false);

  // 붉은 벼슬
  for (let i = 0; i < 4; i++) {
    const c = add(head, G.sphereLow, combMat, [0, 0.34 + Math.sin(i * 0.9) * 0.05, 0.16 - i * 0.12], [0.1, 0.17, 0.09], null, false);
    c.castShadow = false;
  }

  // 눈 · 눈썹
  add(head, G.sphereLow, m.accent, [0.18, 0.07, 0.28], [0.1, 0.11, 0.09], null, false);
  add(head, G.sphereLow, m.accent, [-0.18, 0.07, 0.28], [0.1, 0.11, 0.09], null, false);
  add(head, G.sphereLow, m.eye, [0.2, 0.07, 0.34], [0.055, 0.06, 0.05], null, false);
  add(head, G.sphereLow, m.eye, [-0.2, 0.07, 0.34], [0.055, 0.06, 0.05], null, false);
  // 눈썹 — 화난 눈썹 (\ /): 안쪽 끝이 아래로, 바깥쪽 끝이 위로 올라간다
  const browL = add(head, G.box, combMat, [0.19, 0.2, 0.3], [0.15, 0.05, 0.06], [0, 0, 0.36], false);
  const browR = add(head, G.box, combMat, [-0.19, 0.2, 0.3], [0.15, 0.05, 0.06], [0, 0, -0.36], false);
  browL.castShadow = false; browR.castShadow = false;
  rig.brows = [{ mesh: browL, side: 1 }, { mesh: browR, side: -1 }];

  // 날카로운 황금 부리
  add(head, G.cone, beakMat, [0, -0.03, 0.46], [0.2, 0.4, 0.16], [Math.PI / 2, Math.PI / 4, 0]);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.14, 0.34);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.cone, beakMat, [0, -0.02, 0.12], [0.15, 0.3, 0.11], [Math.PI / 2, Math.PI / 4, 0], false);
  // 육수
  add(jaw, G.sphereLow, wattlMat, [0.06, -0.13, 0.06], [0.06, 0.12, 0.06], null, false);
  add(jaw, G.sphereLow, wattlMat, [-0.06, -0.13, 0.06], [0.06, 0.12, 0.06], null, false);

  // 황금 왕관
  const crown = new THREE.Group();
  crown.position.set(0, 0.4, -0.02);
  head.add(crown);
  add(crown, G.cyl, goldMat, [0, 0, 0], [0.24, 0.11, 0.24], null, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(crown, G.coneLow, goldMat, [Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2], [0.055, 0.2, 0.055], null, false);
  }

  // 발밑 황금 오라
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.24, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -1.06;
  body.add(aura);
  rig.auraRing = aura;

  rig.height = 2.5;
  rig.glowScale = 0.42;
}

/* ───────────────────────────── 🕊️ 비둘기의 신 (신성 보스) ───────────────────────────── */
function buildPigeonGod(g, m, rig) {
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd76a, emissive: 0xffa020, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.8, flatShading: true,
  });
  const iridMat = new THREE.MeshStandardMaterial({
    color: 0xb9a8dc, emissive: 0x4a3480, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.6, flatShading: true,
  });
  const whiteMat = mat(0xfdfbf6, { roughness: 0.92 });
  const shadeMat = mat(0xdcd6ea, { roughness: 0.88 });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffe08a, transparent: true, opacity: 0.62,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  rig.matList.push(goldMat, iridMat, whiteMat, shadeMat);

  const body = new THREE.Group();
  body.position.y = 1.2;
  g.add(body); rig.body = body; rig.bodyY = 1.2;

  // 풍성한 흰 깃털 몸통 — 가슴은 더 밝은 순백
  add(body, G.sphere, m.main, [0, 0, 0], [0.56, 0.6, 0.8]);
  add(body, G.sphere, m.belly, [0, -0.05, 0.34], [0.45, 0.5, 0.42]);
  add(body, G.sphereLow, shadeMat, [0, 0.18, -0.34], [0.48, 0.36, 0.42], null, false);
  // 등·어깨의 풍성한 깃털 다발
  for (let i = 0; i < 5; i++) {
    const a = i / 4 - 0.5;
    const f = add(body, G.sphereLow, i % 2 ? shadeMat : whiteMat,
      [a * 0.36, 0.26 + Math.cos(a * 1.5) * 0.12, -0.42 + Math.abs(a) * 0.16],
      [0.2, 0.16, 0.3], [0.45, 0, a * 0.5], false);
    f.castShadow = false;
  }

  // 목의 회색·보라빛 광택 깃털
  for (let i = 0; i < 3; i++) {
    add(body, G.sphereLow, iridMat, [0, 0.42 + i * 0.11, 0.3 - i * 0.03],
      [0.27 - i * 0.03, 0.15, 0.25 - i * 0.02], null, false);
  }

  // 다리 · 황금 발톱
  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.26, -0.42, 0);
    body.add(piv);
    add(piv, G.leg, m.dark, [0, -0.26, 0], [0.13, 0.54, 0.13]);
    add(piv, G.box, m.dark, [0, -0.52, 0.08], [0.24, 0.09, 0.32], null, false);
    for (let k = -1; k <= 1; k++) {
      const claw = add(piv, G.cone, goldMat, [k * 0.08, -0.56, 0.28], [0.04, 0.18, 0.04], [Math.PI / 2.1, 0, 0], false);
      claw.castShadow = false;
    }
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });

  // 크고 우아하게 펼쳐진 날개 — 흰 깃에 끝은 황금
  rig.wingFlap = [];
  [1, -1].forEach((side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.42, 0.24, 0.02);
    body.add(piv);
    add(piv, G.sphereLow, whiteMat, [side * 0.34, 0.06, -0.02], [0.44, 0.07, 0.34], [0, side * 0.1, 0]);
    add(piv, G.sphereLow, shadeMat, [side * 0.66, 0.01, -0.16], [0.36, 0.05, 0.26], [0, side * 0.2, 0], false);
    // 긴 비행 깃털 — 바깥으로 갈수록 황금빛
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const f = add(piv, G.coneLow, i >= 3 ? goldMat : (i % 2 ? m.main : whiteMat),
        [side * (0.48 + t * 0.3), -0.02 - t * 0.05, 0.06 - t * 0.2],
        [0.09, 0.6 - t * 0.12, 0.05], [Math.PI / 2.25, 0, side * (0.55 + t * 0.2)], false);
      f.castShadow = false;
    }
    // 어깨 덮개 깃
    add(piv, G.sphereLow, whiteMat, [side * 0.16, 0.14, 0.06], [0.22, 0.14, 0.24], null, false);
    rig.wingFlap.push({ pivot: piv, side });
  });

  // 부채꼴 꼬리깃 (끝은 황금)
  const tail = new THREE.Group();
  tail.position.set(0, 0.16, -0.7);
  body.add(tail); rig.tail = tail;
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 1.4;
    const f = add(tail, G.cone, i % 2 ? goldMat : m.main,
      [Math.sin(a) * 0.22, 0.22 + Math.cos(a) * 0.1, -0.12 - Math.cos(a) * 0.1],
      [0.12, 0.64, 0.06], [-0.82 - Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.5], false);
    f.castShadow = false;
  }

  // 목 · 머리
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.4);
  body.add(head); rig.head = head;
  add(head, G.cyl, iridMat, [0, -0.24, -0.04], [0.2, 0.5, 0.2], [0.2, 0, 0]);
  add(head, G.sphere, m.main, [0, 0, 0], [0.3, 0.3, 0.32]);
  add(head, G.sphereLow, m.belly, [0, -0.08, 0.14], [0.24, 0.2, 0.22], null, false);
  // 눈 — 금빛 홍채에 검은 눈동자
  for (const s of [1, -1]) {
    add(head, G.sphereLow, goldMat, [s * 0.17, 0.06, 0.22], [0.09, 0.095, 0.07], null, false);
    add(head, G.sphereLow, m.eye, [s * 0.18, 0.06, 0.27], [0.05, 0.055, 0.045], null, false);
  }

  // 황금 부리 (위·아래)
  add(head, G.cone, goldMat, [0, -0.05, 0.4], [0.13, 0.3, 0.1], [Math.PI / 2, Math.PI / 4, 0]);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.13, 0.28);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.cone, goldMat, [0, -0.01, 0.12], [0.1, 0.22, 0.08], [Math.PI / 2, Math.PI / 4, 0], false);

  // 황금 왕관
  const crown = new THREE.Group();
  crown.position.set(0, 0.28, -0.02);
  head.add(crown);
  add(crown, G.cyl, goldMat, [0, 0, 0], [0.19, 0.09, 0.19], null, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(crown, G.coneLow, goldMat, [Math.cos(a) * 0.16, 0.11, Math.sin(a) * 0.16], [0.05, 0.17, 0.05], null, false);
  }

  // 머리 위 빛나는 황금 후광 (헤일로)
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 8, 28), haloMat);
  halo.position.set(0, 0.66, -0.04);
  halo.rotation.x = Math.PI / 2;
  head.add(halo);
  rig.halo = halo;
  const haloInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, 0.018, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  haloInner.position.copy(halo.position);
  haloInner.rotation.x = Math.PI / 2;
  head.add(haloInner);

  // 발밑 황금 오라
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.24, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -0.95;
  body.add(aura);
  rig.auraRing = aura;

  rig.height = 2.6;
  rig.glowScale = 0.45;
  rig.hover = true;
}

/* ───────────────────────────── 👑 킹돼지 (돼지 군주) ───────────────────────────── */
function buildKingPig(g, m, rig) {
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd76a, emissive: 0xffa020, emissiveIntensity: 0.95, roughness: 0.3, metalness: 0.8, flatShading: true,
  });
  const capeMat = mat(0x7a2a5c, { roughness: 0.82, emissive: 0x3a0a2a, emissiveIntensity: 0.25 });
  const capeTrim = mat(0xffd76a, { roughness: 0.5, metalness: 0.4 });
  const snoutMat = mat(0xf6b8c8, { roughness: 0.72 });
  const tuskMat = mat(0xf4ecd8, { roughness: 0.42 });
  rig.matList.push(goldMat, capeMat, capeTrim, snoutMat, tuskMat);

  const body = new THREE.Group();
  body.position.y = 1.12;
  g.add(body); rig.body = body; rig.bodyY = 1.12;

  // 거대한 둥근 몸통 · 배
  add(body, G.sphere, m.main, [0, 0.02, 0], [0.72, 0.7, 0.92]);
  add(body, G.sphere, m.belly, [0, -0.1, 0.36], [0.56, 0.54, 0.5]);
  // 등·어깨 근육 · 등 가시 털
  add(body, G.sphereLow, m.dark, [0, 0.36, -0.2], [0.5, 0.26, 0.5], null, false);
  for (let i = 0; i < 5; i++) {
    add(body, G.coneLow, m.dark, [0, 0.52, 0.18 - i * 0.2], [0.07, 0.22, 0.06], [-0.3, 0, 0], false);
  }

  // 네 다리 · 황금 발굽
  rig.legs = quadLegs(body, m.dark, { x: 0.38, zf: 0.44, zb: -0.44, len: 0.56, r: 0.15, hoof: goldMat, y: -0.4 });
  for (const leg of rig.legs) leg.pivot.position.y -= 0;

  // 왕실 망토 — 등 뒤에서 발까지 흐르는 보랏빛 망토 + 황금 테두리
  const cape = new THREE.Group();
  cape.position.set(0, 0.34, -0.5);
  body.add(cape); rig.cape = cape;
  const cloth = add(cape, G.box, capeMat, [0, -0.42, -0.12], [1.0, 1.34, 0.06], [0.16, 0, 0]);
  cloth.castShadow = true;
  add(cape, G.box, capeTrim, [0, -1.06, -0.28], [1.04, 0.1, 0.08], [0.16, 0, 0], false);
  add(cape, G.box, capeTrim, [0, 0.24, -0.04], [1.02, 0.1, 0.08], null, false);
  // 목덜미 모피 장식
  add(body, G.sphereLow, m.belly, [0, 0.36, 0.05], [0.46, 0.16, 0.4], null, false);

  // 머리
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.72);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0.08], [0.5, 0.46, 0.5]);
  // 둥근 주둥이 · 콧구멍
  add(head, G.sphereLow, snoutMat, [0, -0.06, 0.46], [0.24, 0.2, 0.18]);
  add(head, G.sphereLow, m.dark, [0.08, -0.06, 0.6], [0.05, 0.06, 0.03], null, false);
  add(head, G.sphereLow, m.dark, [-0.08, -0.06, 0.6], [0.05, 0.06, 0.03], null, false);
  // 큰 엄니 2개
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.16, 0.3);
  head.add(jaw); rig.jaw = jaw;
  for (const s of [1, -1]) {
    const tusk = add(jaw, G.coneLow, tuskMat, [s * 0.2, 0.06, 0.24], [0.08, 0.42, 0.08], [-0.9, 0, s * 0.4], false);
    tusk.castShadow = false;
    add(head, G.coneLow, goldMat, [s * 0.36, 0.2, 0.16], [0.07, 0.26, 0.07], [0.3, 0, s * 0.9], false);
  }
  // 화난 눈썹 (\ /) — 안쪽 끝이 아래로, 바깥쪽 끝이 위로
  rig.brows = [];
  for (const s of [1, -1]) {
    const brow = add(head, G.box, m.dark, [s * 0.22, 0.2, 0.36], [0.24, 0.07, 0.08], [0, 0, s * 0.4], false);
    rig.brows.push({ mesh: brow, side: s });
    add(head, G.sphereLow, m.eye, [s * 0.21, 0.13, 0.42], [0.06, 0.06, 0.04], null, false);
  }
  // 귀
  for (const s of [1, -1]) {
    add(head, G.coneLow, m.main, [s * 0.36, 0.32, 0.02], [0.16, 0.24, 0.08], [0.2, 0, s * 0.55], false);
    add(head, G.coneLow, m.belly, [s * 0.35, 0.3, 0.09], [0.1, 0.16, 0.04], [0.2, 0, s * 0.55], false);
  }

  // 황금 왕관
  const crown = new THREE.Group();
  crown.position.set(0, 0.46, 0.02);
  head.add(crown);
  add(crown, G.cyl, goldMat, [0, 0, 0], [0.26, 0.12, 0.26], null, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(crown, G.coneLow, goldMat, [Math.cos(a) * 0.21, 0.13, Math.sin(a) * 0.21], [0.06, 0.2, 0.06], null, false);
  }
  add(crown, G.sphereLow, new THREE.MeshBasicMaterial({ color: 0xfff4c0 }), [0, 0.02, 0.26], [0.06, 0.06, 0.06], null, false);

  // 발밑 황금 오라
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.24, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -0.98;
  body.add(aura);
  rig.auraRing = aura;

  rig.height = 2.3;
  rig.glowScale = 0.45;
}

/* ───────────────────────────── 샌즈 (언더테일) ───────────────────────────── */
function buildSans(g, m, rig) {
  const boneMat = mat(0xf8f8f2, { roughness: 0.55 });
  const sockMat = mat(0xf7f7fb, { roughness: 0.7 });
  const slipperMat = mat(0xff9ec4, { roughness: 0.72 });
  const hoodTrim = mat(0xf4f4f8, { roughness: 0.85 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x9ff4ff });
  rig.matList.push(boneMat, sockMat, slipperMat, hoodTrim);

  const body = new THREE.Group();
  body.position.y = 0.98;
  g.add(body); rig.body = body; rig.bodyY = 0.98;

  // 파란 후드 재킷 · 흰 셔츠 · 지퍼
  add(body, G.box, m.main, [0, 0.02, -0.02], [0.58, 0.54, 0.38]);
  add(body, G.box, m.main, [0, 0.06, 0.02], [0.62, 0.34, 0.3], null, false);
  add(body, G.box, boneMat, [0, 0.0, 0.17], [0.22, 0.44, 0.05], null, false);
  add(body, G.box, m.dark, [0, 0.0, 0.21], [0.03, 0.46, 0.03], null, false);
  add(body, G.box, m.dark, [0, 0.24, 0.19], [0.3, 0.05, 0.04], null, false);
  // 목의 하얀 털 후드 칼라 · 등 뒤 후드
  add(body, G.sphereLow, hoodTrim, [0, 0.28, -0.08], [0.34, 0.13, 0.28]);
  add(body, G.sphereLow, m.main, [0, 0.32, -0.2], [0.34, 0.28, 0.22], null, false);
  add(body, G.torus, hoodTrim, [0, 0.3, 0.0], [0.19, 0.19, 0.16], [Math.PI / 2, 0, 0], false);

  // 흰 줄무늬 검은 반바지
  add(body, G.box, m.dark, [0, -0.32, 0.02], [0.5, 0.28, 0.38]);
  add(body, G.box, boneMat, [0, -0.32, 0.2], [0.12, 0.05, 0.02], null, false);
  add(body, G.box, boneMat, [0.26, -0.32, 0.02], [0.02, 0.06, 0.36], null, false);
  add(body, G.box, boneMat, [-0.26, -0.32, 0.02], [0.02, 0.06, 0.36], null, false);

  // 다리 · 흰 양말 · 분홍 슬리퍼
  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.15, -0.44, 0);
    body.add(piv);
    add(piv, G.cyl, sockMat, [0, -0.16, 0], [0.085, 0.34, 0.085]);
    add(piv, G.box, slipperMat, [0, -0.36, 0.08], [0.19, 0.1, 0.34], null, false);
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });

  // 팔 (파란 소매 · 해골 손)
  rig.arms = [];
  [1, -1].forEach((side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.34, 0.18, 0.02);
    body.add(piv);
    add(piv, G.cyl, m.main, [0, -0.2, 0], [0.12, 0.42, 0.12]);
    add(piv, G.sphereLow, boneMat, [0, -0.42, 0.03], [0.1, 0.1, 0.09], null, false);
    for (let f = 0; f < 3; f++) {
      add(piv, G.box, boneMat, [-0.05 + f * 0.05, -0.5, 0.05], [0.025, 0.09, 0.03], null, false);
    }
    rig.arms.push({ pivot: piv, side });
  });

  // 동그란 해골 머리
  const head = new THREE.Group();
  head.position.set(0, 0.64, 0.06);
  body.add(head); rig.head = head;
  add(head, G.sphere, boneMat, [0, 0, 0], [0.36, 0.4, 0.34]);
  add(head, G.sphereLow, boneMat, [0, -0.1, 0.12], [0.28, 0.2, 0.26], null, false);
  // 검은 눈구멍
  add(head, G.sphereLow, m.eye, [0.13, 0.06, 0.28], [0.1, 0.13, 0.06], null, false);
  add(head, G.sphereLow, m.eye, [-0.13, 0.06, 0.28], [0.1, 0.13, 0.06], null, false);
  // 빛나는 시안 왼쪽 눈
  const eyeGlow = add(head, G.sphereLow, glowMat, [-0.13, 0.06, 0.33], [0.055, 0.07, 0.03], null, false);
  rig.eyeGlow = eyeGlow;
  // 코 · 장난기 있는 웃는 입
  add(head, G.sphereLow, m.eye, [0, -0.04, 0.34], [0.045, 0.035, 0.03], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.14, 0.12);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.eye, [0, 0, 0.16], [0.3, 0.1, 0.1], null, false);
  for (let i = 0; i < 5; i++) {
    add(jaw, G.box, boneMat, [-0.12 + i * 0.06, 0.05, 0.2], [0.04, 0.06, 0.03], null, false);
    add(jaw, G.box, boneMat, [-0.12 + i * 0.06, -0.05, 0.2], [0.04, 0.06, 0.03], null, false);
  }

  /* ── 라스트 브레스 페이즈 장식 ── */
  const phase = (rig.def && rig.def.phase) || 1;
  if (phase >= 2) {
    const woundMat = mat(0x8e1420, { roughness: 0.5, emissive: 0x6a0712, emissiveIntensity: 0.65 });
    const bloodMat = mat(0xa81c26, { roughness: 0.45, emissive: 0x5a0510, emissiveIntensity: 0.5 });
    rig.matList.push(woundMat, bloodMat);
    // 가슴을 가로지르는 선명한 붉은 대각선 베인 상처
    add(body, G.box, woundMat, [0.02, 0.06, 0.2], [0.055, 0.52, 0.035], [0, 0, 0.62], false);
    add(body, G.box, bloodMat, [-0.07, -0.1, 0.21], [0.035, 0.26, 0.03], [0, 0, 0.62], false);
    // 입가에 번진 피
    add(head, G.sphereLow, bloodMat, [0.17, -0.23, 0.23], [0.06, 0.045, 0.045], null, false);
    add(head, G.box, bloodMat, [0.2, -0.3, 0.19], [0.028, 0.14, 0.026], null, false);
    // 왼손에 쥔 뼈다귀
    const arm = (rig.arms || []).find((a) => a.side === -1) || (rig.arms || [])[0];
    if (arm) {
      add(arm.pivot, G.cyl, boneMat, [0, -0.62, 0.12], [0.032, 0.42, 0.032], [0.5, 0, 0], false);
      add(arm.pivot, G.sphereLow, boneMat, [0, -0.42, 0.02], [0.055, 0.05, 0.055], null, false);
      add(arm.pivot, G.sphereLow, boneMat, [0, -0.82, 0.24], [0.058, 0.05, 0.058], null, false);
    }
  }
  if (phase >= 3) {
    // 두개골 왼쪽 위가 깨져 금이 간 상처
    const crackMat = mat(0x1a1416, { roughness: 0.95 });
    const chipMat = mat(0x0b0909, { roughness: 0.95 });
    rig.matList.push(crackMat, chipMat);
    add(head, G.sphereLow, chipMat, [-0.17, 0.34, 0.16], [0.11, 0.08, 0.09], null, false);
    add(head, G.box, crackMat, [-0.06, 0.3, 0.27], [0.03, 0.2, 0.02], [0, 0, 0.62], false);
    add(head, G.box, crackMat, [-0.14, 0.16, 0.29], [0.025, 0.16, 0.02], [0, 0, -0.5], false);
    add(head, G.box, crackMat, [0.0, 0.12, 0.3], [0.022, 0.12, 0.02], [0, 0, 0.3], false);
    // 눈이 새까맣게 변다 (시안 빛이 꺼진다)
    if (rig.eyeGlow) { rig.eyeGlow.visible = false; rig.eyeGlow = null; }
    add(head, G.sphereLow, chipMat, [0.13, 0.06, 0.3], [0.11, 0.14, 0.06], null, false);
    add(head, G.sphereLow, chipMat, [-0.13, 0.06, 0.3], [0.11, 0.14, 0.06], null, false);
    /* ── 등 뒤에 우뚝 선 가스터 (W.D. Gaster / 미스터리 맨) ── */
    // 검은 망토 · 가슴의 회색 갈비뼈 줄무늬 · 창백하게 녹아내린 얼굴 · 손바닥에 구멍 뚫린 손
    const robeMat = new THREE.MeshStandardMaterial({
      color: 0x101116, flatShading: true, roughness: 0.92, metalness: 0.02,
      transparent: true, opacity: 0.86, emissive: 0x050608, emissiveIntensity: 1,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: 0x585d6a, flatShading: true, roughness: 0.82,
      transparent: true, opacity: 0.86, emissive: 0x2a2f3a, emissiveIntensity: 0.9,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xc4c9d4, flatShading: true, roughness: 0.6, metalness: 0.02,
      transparent: true, opacity: 0.92, emissive: 0x20242c, emissiveIntensity: 0.25,
    });
    const inkMat = new THREE.MeshBasicMaterial({ color: 0x09090c, transparent: true, opacity: 0.96 });
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0xf2f4c8, transparent: true, opacity: 0.92 });
    const toothMat = new THREE.MeshBasicMaterial({ color: 0xd9dde8, transparent: true, opacity: 0.9 });
    const handMat = new THREE.MeshStandardMaterial({
      color: 0xe6eaf2, flatShading: true, roughness: 0.7, metalness: 0.02,
      transparent: true, opacity: 0.8, emissive: 0x1a1f28, emissiveIntensity: 0.5,
    });
    rig.matList.push(robeMat, ribMat, faceMat, inkMat, socketMat, pupilMat, toothMat, handMat);

    const ghost = new THREE.Group();
    ghost.position.set(0, 0, -0.58);
    body.add(ghost); rig.ghost = ghost;
    rig.ghostBaseY = ghost.position.y;

    // 1) 검은 망토 — 어깨에서 둥글게 부풀어 아래로 흘러내리며 바닥에서 퍼지는 실루엣
    const robeProfile = [
      [0.0, -0.85], [0.78, -0.85], [0.94, -0.79], [0.9, -0.66],
      [0.78, -0.42], [0.62, -0.1], [0.52, 0.35], [0.5, 0.72],
      [0.52, 1.02], [0.6, 1.2], [0.67, 1.34], [0.69, 1.44],
      [0.62, 1.52], [0.4, 1.59], [0.22, 1.63], [0.0, 1.64],
    ];
    const robe = add(ghost, new THREE.LatheGeometry(robeProfile.map(([r, y]) => new THREE.Vector2(r, y)), 18),
      robeMat, [0, 0, 0], null, null, false);
    robe.scale.set(1, 1, 0.62);
    // 목덜미를 감싸는 짙은 칼라
    add(ghost, G.cyl, robeMat, [0, 1.52, 0], [0.2, 0.18, 0.17], null, false);
    // 칼라 위로 드러나는 창백한 목
    add(ghost, G.cyl, faceMat, [0, 1.6, 0], [0.11, 0.22, 0.1], null, false);

    // 2) 가슴 상단의 회색 가로 줄무늬(갈비뼈/칼라) 4줄 — 망토 표면을 띠처럼 감싼다
    const ribGeo = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true);
    [[0.92, 0.535], [1.08, 0.569], [1.24, 0.641], [1.4, 0.702]].forEach(([ry, rr]) => {
      const r = add(ghost, ribGeo, ribMat, [0, ry, 0], null, null, false);
      r.scale.set(rr, 0.055, rr * 0.62);
    });

    // 3) 창백하게 녹아내린 가스터 얼굴
    const ghHead = new THREE.Group();
    ghHead.position.set(0, 1.98, 0.02);
    ghost.add(ghHead); rig.ghostHead = ghHead;
    add(ghHead, G.sphere, faceMat, [0, 0, 0], [0.33, 0.45, 0.3], null, false);
    add(ghHead, G.sphereLow, faceMat, [0, -0.26, 0.03], [0.27, 0.24, 0.26], null, false);
    add(ghHead, G.sphereLow, faceMat, [0, -0.44, 0.02], [0.17, 0.14, 0.19], null, false);
    // 아래로 축 처진 살점 (녹아내림)
    add(ghHead, G.sphereLow, faceMat, [-0.12, -0.44, 0.05], [0.06, 0.11, 0.06], null, false);
    add(ghHead, G.sphereLow, faceMat, [0.11, -0.47, 0.04], [0.05, 0.09, 0.05], null, false);
    add(ghHead, G.sphereLow, faceMat, [0.0, -0.52, 0.03], [0.075, 0.075, 0.065], null, false);
    // 얼굴 균열 두 갈래 (왼 눈 위로 비스듬히 · 오른 눈 아래에서 입가로)
    add(ghHead, G.box, inkMat, [-0.12, 0.19, 0.235], [0.028, 0.22, 0.02], [0, 0, 0.5], false);
    add(ghHead, G.box, inkMat, [-0.21, 0.32, 0.14], [0.018, 0.11, 0.02], [0, 0, 0.9], false);
    add(ghHead, G.box, inkMat, [0.15, -0.1, 0.24], [0.028, 0.25, 0.02], [0, 0, 0.52], false);
    add(ghHead, G.box, inkMat, [0.225, -0.24, 0.17], [0.02, 0.11, 0.02], [0, 0, 0.3], false);
    // 깊고 까만 눈구멍 + 작고 기묘한 연노란 점 눈동자
    [-1, 1].forEach((side) => {
      add(ghHead, G.sphereLow, socketMat, [side * 0.135, 0.06, 0.23], [0.1, 0.14, 0.07], null, false);
      add(ghHead, G.sphereLow, pupilMat, [side * 0.125, 0.05, 0.285], [0.031, 0.04, 0.022], null, false);
      add(ghHead, G.box, pupilMat, [side * 0.118, 0.008, 0.282], [0.016, 0.036, 0.018], [0, 0, side * 0.3], false);
    });
    // 넓고 기묘하게 휘어진 검은 웃음 — 작은 세그먼트로 호를 그린다 (얼굴 곡면을 따라 전면에 붙임)
    const MOUTH_N = 9;
    for (let i = 0; i < MOUTH_N; i++) {
      const a = -0.86 + (i / (MOUTH_N - 1)) * 1.72;
      const mx = Math.sin(a) * 0.215;
      const my = -0.21 + (1 - Math.cos(a)) * 0.17;
      const surf = Math.sqrt(Math.max(0.05, 1 - Math.pow(mx / 0.33, 2) - Math.pow(my / 0.45, 2)));
      const mz = 0.3 * surf + 0.012;
      const tilt = Math.atan2(0.17 * Math.sin(a), 0.215 * Math.cos(a));
      add(ghHead, G.box, inkMat, [mx, my, mz], [0.078, 0.058, 0.035], [0, 0, tilt], false);
      if (i % 2 === 0) {
        add(ghHead, G.box, toothMat, [mx, my + 0.004, mz + 0.02], [0.024, 0.034, 0.016], [0, 0, tilt], false);
      }
    }

    // 4) 망토 좌우로 살짝 떠 있는 가스터 손 (손바닥 가운데 검은 구멍)
    rig.ghostHands = [];
    [-1, 1].forEach((side, i) => {
      const hand = new THREE.Group();
      hand.position.set(side * 1.08, 0.44, 0.4);
      hand.rotation.set(0.1, side * -0.4, side * 0.16);
      ghost.add(hand);
      add(hand, G.sphereLow, handMat, [0, 0, 0], [0.13, 0.15, 0.055], null, false);
      add(hand, G.sphereLow, socketMat, [0, 0, 0.048], [0.05, 0.055, 0.028], null, false);
      for (let f = 0; f < 4; f++) {
        const fx = -0.093 + f * 0.062;
        add(hand, G.box, handMat, [fx, 0.2, 0], [0.036, 0.17, 0.04], [0, 0, fx * 1.9], false);
        add(hand, G.sphereLow, handMat, [fx - fx * 1.9 * 0.09, 0.29, 0], [0.021, 0.028, 0.023], null, false);
      }
      add(hand, G.box, handMat, [side * 0.14, 0.03, 0.005], [0.042, 0.13, 0.04], [0, 0, side * 1.0], false);
      rig.ghostHands.push({ node: hand, baseY: hand.position.y, baseRotZ: hand.rotation.z, phase: i * Math.PI });
    });
    // 발밑 푸른/붉은 오라
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.66, 0.92, 30),
      new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = -0.98;
    body.add(aura);
    rig.auraRing = aura;
    rig.glowScale = 0.38;
  }

  rig.height = 2.1;
  rig.upright = true;
  if (rig.glowScale == null) rig.glowScale = 0.62;
}

/* ───────────────────────────── 매머드 ───────────────────────────── */
function buildMammoth(g, m, rig) {
  const tuskMat = mat(0xf6efdc, { roughness: 0.5, metalness: 0.08 });
  const furMat = mat(0x4e3624, { roughness: 0.96 });
  rig.matList.push(tuskMat, furMat);

  const body = new THREE.Group();
  body.position.y = 1.16;
  g.add(body); rig.body = body; rig.bodyY = 1.16;

  // 거대한 털복숭이 몸통 · 어깨 혹
  add(body, G.sphere, m.main, [0, 0.02, -0.12], [0.88, 0.82, 1.12]);
  add(body, G.sphere, m.main, [0, 0.3, 0.46], [0.66, 0.6, 0.56]);
  add(body, G.sphereLow, m.belly, [0, -0.3, 0.05], [0.52, 0.24, 0.8], null, false);
  // 털 다발 (몸통을 덮는 덥수룩한 털)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    add(body, G.sphereLow, furMat,
      [Math.cos(a) * 0.62, -0.2 + Math.sin(a * 2.1) * 0.42, -0.1 + Math.sin(a) * 0.72],
      [0.26, 0.2, 0.26], null, false);
  }

  rig.legs = quadLegs(body, m.dark, { x: 0.5, zf: 0.6, zb: -0.62, len: 0.78, r: 0.22, hoof: m.accent });
  rig.legs.forEach((l) => { l.pivot.position.y = -0.2; });

  const head = new THREE.Group();
  head.position.set(0, 0.42, 1.0);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0.02, 0], [0.48, 0.46, 0.44]);
  add(head, G.sphereLow, furMat, [0, 0.34, -0.06], [0.42, 0.24, 0.4], null, false);
  // 큰 귀
  const earL = add(head, G.sphereLow, m.dark, [0.5, 0.08, -0.08], [0.08, 0.38, 0.3], [0, 0.5, 0.2]);
  const earR = add(head, G.sphereLow, m.dark, [-0.5, 0.08, -0.08], [0.08, 0.38, 0.3], [0, -0.5, -0.2]);
  rig.ears = [earL, earR];
  add(head, G.sphereLow, m.eye, [0.22, 0.1, 0.28], [0.05, 0.055, 0.04], null, false);
  add(head, G.sphereLow, m.eye, [-0.22, 0.1, 0.28], [0.05, 0.055, 0.04], null, false);

  // 길게 앞으로 휘어 올라간 하얀 엄니 2개 (마디를 이어 굽힌다)
  [1, -1].forEach((side) => {
    const root = new THREE.Group();
    root.position.set(side * 0.26, -0.3, 0.24);
    root.rotation.set(-0.52, 0, side * -0.24);
    head.add(root);
    add(root, G.cyl, tuskMat, [0, -0.38, 0], [0.085, 0.72, 0.085]);
    const seg = new THREE.Group();
    seg.position.set(0, -0.74, 0);
    seg.rotation.x = -0.85;
    root.add(seg);
    add(seg, G.cyl, tuskMat, [0, -0.32, 0], [0.068, 0.62, 0.068]);
    const tip = new THREE.Group();
    tip.position.set(0, -0.63, 0);
    tip.rotation.x = -0.9;
    seg.add(tip);
    add(tip, G.cone, tuskMat, [0, -0.3, 0], [0.062, 0.66, 0.062]);
  });

  // 긴 코 (3마디)
  const trunk = new THREE.Group();
  trunk.position.set(0, -0.14, 0.36);
  head.add(trunk); rig.trunk = trunk;
  add(trunk, G.cyl, m.main, [0, -0.24, 0.04], [0.14, 0.5, 0.14], [0.18, 0, 0]);
  const t2 = new THREE.Group();
  t2.position.set(0, -0.46, 0.1);
  trunk.add(t2);
  add(t2, G.cyl, m.main, [0, -0.2, 0], [0.11, 0.42, 0.11], [-0.15, 0, 0]);
  rig.trunkTip = t2;
  add(t2, G.sphereLow, m.dark, [0, -0.4, 0.02], [0.1, 0.09, 0.1], null, false);

  const tail = new THREE.Group();
  tail.position.set(0, 0.26, -1.16);
  body.add(tail); rig.tail = tail;
  add(tail, G.cyl, m.dark, [0, -0.18, -0.04], [0.06, 0.5, 0.06], [0.12, 0, 0]);
  add(tail, G.sphereLow, furMat, [0, -0.42, -0.04], [0.11, 0.14, 0.11], null, false);

  rig.height = 2.15;
}

/* ───────────────────────────── 히드라 ───────────────────────────── */
function buildHydra(g, m, rig) {
  const scaleMat = mat(0x25523c, { roughness: 0.62 });
  const venomMat = mat(0x9bf06a, { emissive: 0x4aff8a, emissiveIntensity: 0.6, roughness: 0.4 });
  const purpleMat = mat(0x7a3aa8, { emissive: 0x9f4aff, emissiveIntensity: 0.5, roughness: 0.4 });
  rig.matList.push(scaleMat, venomMat, purpleMat);

  const body = new THREE.Group();
  body.position.y = 0.98;
  g.add(body); rig.body = body; rig.bodyY = 0.98;

  add(body, G.sphere, m.main, [0, 0, -0.2], [0.64, 0.5, 0.92]);
  add(body, G.sphereLow, m.belly, [0, -0.24, -0.16], [0.46, 0.2, 0.76], null, false);
  for (let i = 0; i < 8; i++) {
    add(body, G.sphereLow, scaleMat, [0, 0.3 - (i % 2) * 0.12, 0.5 - i * 0.18], [0.16, 0.1, 0.16], null, false);
  }

  rig.legs = quadLegs(body, m.dark, { x: 0.44, zf: 0.38, zb: -0.52, len: 0.68, r: 0.15 });
  rig.legs.forEach((l) => { l.pivot.position.y = -0.14; });

  // 목 세 개 — 가운데 목이 rig.head
  rig.necks = [];
  rig.heads = [];
  const NECKS = [
    { x: -0.44, tilt: -1, s: 0.92, mat: purpleMat },
    { x: 0, tilt: 0, s: 1.0, mat: venomMat },
    { x: 0.44, tilt: 1, s: 0.92, mat: purpleMat },
  ];
  NECKS.forEach((n) => {
    const neck = new THREE.Group();
    neck.position.set(n.x, 0.28, 0.42);
    neck.rotation.set(-0.06, 0, n.tilt * 0.34);
    body.add(neck);
    add(neck, G.cyl, m.dark, [0, 0.3, 0.06], [0.15, 0.7, 0.15], [-0.32, 0, 0]);
    add(neck, G.cyl, m.main, [0, 0.68, 0.24], [0.12, 0.52, 0.12], [-0.62, 0, 0]);
    for (let k = 0; k < 3; k++) {
      add(neck, G.sphereLow, scaleMat, [n.tilt * 0.06, 0.22 + k * 0.26, 0.1 + k * 0.09], [0.18, 0.12, 0.18], null, false);
    }
    const head = new THREE.Group();
    head.position.set(0, 0.9, 0.46);
    head.rotation.set(0.45, 0, 0);
    neck.add(head);
    add(head, G.sphere, m.main, [0, 0, 0], [0.27 * n.s, 0.24 * n.s, 0.3 * n.s]);
    add(head, G.cone, n.mat, [0, -0.05, 0.32], [0.17 * n.s, 0.4 * n.s, 0.15 * n.s], [Math.PI / 2, 0, 0], false);
    add(head, G.sphereLow, m.eye, [0.13, 0.09, 0.16], [0.05, 0.055, 0.04], null, false);
    add(head, G.sphereLow, m.eye, [-0.13, 0.09, 0.16], [0.05, 0.055, 0.04], null, false);
    for (let t = 0; t < 4; t++) {
      add(head, G.coneLow, m.accent, [-0.09 + t * 0.06, -0.14, 0.3], [0.026, 0.1, 0.026], [Math.PI, 0, 0], false);
    }
    // 목 뒤 프릴
    add(head, G.sphereLow, m.dark, [0, 0.16, -0.12], [0.25, 0.18, 0.12], null, false);
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.15, 0.12);
    head.add(jaw);
    add(jaw, G.box, m.belly, [0, 0, 0.16], [0.17, 0.06, 0.26], null, false);
    if (n.tilt === 0) { rig.head = head; rig.jaw = jaw; }
    rig.necks.push(neck);
    rig.heads.push(head);
  });

  const tail = new THREE.Group();
  tail.position.set(0, -0.02, -0.92);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.5], [0.24, 1.1, 0.2], [-Math.PI / 2, 0, 0]);
  add(tail, G.sphereLow, scaleMat, [0, 0, -1.02], [0.14, 0.1, 0.14], null, false);

  rig.height = 2.2;
}

/* ───────────────────────────── 킹콩 ───────────────────────────── */
function buildKingKong(g, m, rig) {
  const hairMat = mat(0x1c1410, { roughness: 0.96 });
  const scarMat = mat(0xc8b8a0, { roughness: 0.72 });
  rig.matList.push(hairMat, scarMat);

  const body = new THREE.Group();
  body.position.y = 1.6;
  g.add(body); rig.body = body; rig.bodyY = 1.6;

  // 거대한 가슴 · 어깨 · 등
  add(body, G.sphere, m.main, [0, 0.1, 0.02], [1.02, 0.96, 0.78]);
  add(body, G.sphere, m.main, [0, 0.62, -0.06], [0.9, 0.5, 0.7]);
  add(body, G.sphereLow, m.belly, [0, 0.04, 0.5], [0.6, 0.62, 0.32], null, false);
  for (let i = 0; i < 7; i++) {
    add(body, G.sphereLow, hairMat, [Math.cos(i * 1.1) * 0.42, 0.6 - (i % 3) * 0.34, 0.46], [0.19, 0.15, 0.14], null, false);
  }

  // 짧고 굵은 다리
  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.44, -0.56, 0.04);
    body.add(piv);
    add(piv, G.leg, m.dark, [0, -0.34, 0], [0.26, 0.72, 0.26]);
    add(piv, G.box, m.accent, [0, -0.72, 0.12], [0.34, 0.16, 0.5], null, false);
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });

  // 긴 팔 + 거대한 주먹
  rig.arms = [];
  [1, -1].forEach((side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.8, 0.42, 0.04);
    body.add(shoulder);
    add(shoulder, G.sphere, m.main, [0, 0, 0], [0.36, 0.34, 0.34]);
    add(shoulder, G.cyl, m.dark, [side * 0.08, -0.5, 0], [0.21, 1.0, 0.21], [0, 0, side * -0.1]);
    add(shoulder, G.sphere, m.dark, [side * 0.16, -1.0, 0.04], [0.31, 0.3, 0.31]);
    add(shoulder, G.sphereLow, m.accent, [side * 0.16, -1.02, 0.28], [0.2, 0.16, 0.1], null, false);
    rig.arms.push({ pivot: shoulder, side });
  });

  const head = new THREE.Group();
  head.position.set(0, 0.94, 0.3);
  body.add(head); rig.head = head;
  add(head, G.sphere, m.main, [0, 0, 0], [0.43, 0.4, 0.4]);
  add(head, G.sphereLow, m.dark, [0, -0.18, 0.28], [0.3, 0.22, 0.24]);
  add(head, G.box, m.dark, [0, 0.2, 0.3], [0.56, 0.14, 0.14], [0.1, 0, 0], false);
  add(head, G.sphereLow, m.eye, [0.15, 0.08, 0.32], [0.055, 0.06, 0.045], null, false);
  add(head, G.sphereLow, m.eye, [-0.15, 0.08, 0.32], [0.055, 0.06, 0.045], null, false);
  add(head, G.sphereLow, m.main, [0, 0.36, -0.04], [0.38, 0.16, 0.34], null, false);
  add(head, G.box, scarMat, [0.24, 0.06, 0.26], [0.04, 0.2, 0.03], [0, 0, 0.5], false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.22, 0.14);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.sphereLow, m.belly, [0, -0.02, 0.16], [0.2, 0.08, 0.2], null, false);
  for (let i = 0; i < 4; i++) {
    add(jaw, G.coneLow, m.accent, [-0.12 + i * 0.08, 0.07, 0.26], [0.03, 0.12, 0.03], null, false);
  }

  rig.height = 3.0;
  rig.upright = true;
}

/* ───────────────────────────── 영웅 ───────────────────────────── */
function buildHero(g, m, rig) {
  const capeMat = mat(0xc0202e, { roughness: 0.82, side: THREE.DoubleSide });
  const goldMat = mat(0xffd24a, { roughness: 0.34, metalness: 0.65, emissive: 0x6a4a00, emissiveIntensity: 0.18 });
  const skinMat = mat(0xf0c9a0, { roughness: 0.7 });
  const fistMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  rig.matList.push(capeMat, goldMat, skinMat);

  const body = new THREE.Group();
  body.position.y = 1.36;
  g.add(body); rig.body = body; rig.bodyY = 1.36;

  // 갑옷 상체 · 벨트 · 가슴 엠블럼
  add(body, G.box, m.main, [0, 0.16, 0], [0.66, 0.68, 0.42]);
  add(body, G.box, m.dark, [0, 0.02, 0.03], [0.6, 0.3, 0.4], null, false);
  add(body, G.sphereLow, goldMat, [0, 0.3, 0.24], [0.15, 0.15, 0.05], null, false);
  add(body, G.box, goldMat, [0, -0.22, 0], [0.62, 0.12, 0.42], null, false);
  add(body, G.box, m.accent, [0, 0.16, -0.2], [0.5, 0.5, 0.06], null, false);

  // 다리 · 장화
  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.18, -0.32, 0);
    body.add(piv);
    add(piv, G.box, m.dark, [0, -0.3, 0], [0.23, 0.6, 0.24]);
    add(piv, G.box, goldMat, [0, -0.6, 0.06], [0.26, 0.14, 0.36], null, false);
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });

  // 망토 (꼬리 슬롯을 빌려 흔들린다)
  const cape = new THREE.Group();
  cape.position.set(0, 0.34, -0.22);
  body.add(cape); rig.tail = cape;
  add(cape, G.box, capeMat, [0, -0.56, -0.08], [0.84, 1.2, 0.06], [0.16, 0, 0], false);
  add(cape, G.box, m.accent, [0, 0.05, -0.02], [0.5, 0.1, 0.1], null, false);

  // 팔 · 빛나는 주먹
  rig.arms = [];
  [1, -1].forEach((side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.42, 0.32, 0);
    body.add(shoulder);
    add(shoulder, G.sphere, m.main, [0, 0, 0], [0.21, 0.21, 0.21]);
    add(shoulder, G.cyl, m.dark, [0, -0.28, 0], [0.12, 0.5, 0.12]);
    add(shoulder, G.sphere, fistMat, [0, -0.56, 0.02], [0.17, 0.17, 0.17]);
    add(shoulder, G.sphereLow, goldMat, [0, -0.44, 0.02], [0.13, 0.07, 0.13], null, false);
    rig.arms.push({ pivot: shoulder, side });
  });

  // 머리 (가면 · 눈 슬릿 · 턱)
  const head = new THREE.Group();
  head.position.set(0, 0.64, 0.02);
  body.add(head); rig.head = head;
  add(head, G.sphere, skinMat, [0, -0.02, 0.02], [0.26, 0.27, 0.25]);
  add(head, G.sphereLow, m.main, [0, 0.04, 0.02], [0.285, 0.25, 0.27], null, false);
  add(head, G.box, m.dark, [0, 0.05, 0.22], [0.34, 0.1, 0.1], null, false);
  add(head, G.sphereLow, fistMat, [0.09, 0.05, 0.25], [0.05, 0.035, 0.03], null, false);
  add(head, G.sphereLow, fistMat, [-0.09, 0.05, 0.25], [0.05, 0.035, 0.03], null, false);
  add(head, G.sphere, skinMat, [0, -0.16, 0.13], [0.15, 0.1, 0.12], null, false);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.22, 0.1);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.dark, [0, 0, 0.04], [0.14, 0.05, 0.06], null, false);

  rig.height = 2.05;
  rig.upright = true;
}

/* ───────── 전사 · 인간형 8종 (기사 · 마지막 전투기사 · 궁수 · 닌자 · 사무라이 · 카우보이 · 군인 · 총잡이) ─────────
   실루엣만 봐도 장비(투구/갑옷/방패/활/복면/카부토/카우보이 모자/철모/쌍권총)가 읽히게 만든다.
   팔은 rig.arms 에 넣어 공격 모션(slash · shoot · smash)이 그대로 걸리게 한다.        */

// 두 다리 + 몸통 + 머리 기본형 (전사들이 공통으로 쓰는 뼈대)
function warriorBase(g, m, rig, o = {}) {
  const body = new THREE.Group();
  body.position.y = o.y == null ? 1.0 : o.y;
  g.add(body); rig.body = body; rig.bodyY = body.position.y;

  const legMat = o.legMat || m.dark;
  const legH = o.legH || 0.68;
  const legW = o.legW || 0.22;
  rig.legs = [];
  [1, -1].forEach((side, i) => {
    const piv = new THREE.Group();
    piv.position.set(side * (o.hipX || 0.17), o.hipY == null ? -0.32 : o.hipY, 0);
    body.add(piv);
    add(piv, G.box, legMat, [0, -legH / 2, 0], [legW, legH, legW * 1.1]);
    add(piv, G.box, o.bootMat || m.dark, [0, -legH + 0.03, 0.05], [legW * 1.15, 0.15, legW * 1.9]);
    rig.legs.push({ pivot: piv, phase: i * Math.PI, front: false, left: side > 0 });
  });

  add(body, G.box, o.torsoMat || m.main, [0, o.torsoY == null ? 0.14 : o.torsoY, 0], o.torso || [0.56, 0.66, 0.4]);

  const head = new THREE.Group();
  head.position.set(0, (o.torsoY == null ? 0.14 : o.torsoY) + (o.neck == null ? 0.52 : o.neck), 0.01);
  body.add(head); rig.head = head;
  add(head, G.sphere, o.headMat || m.accent, [0, 0, 0.02], [0.2, 0.2, 0.19]);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.11, 0.03);
  head.add(jaw); rig.jaw = jaw;
  add(jaw, G.box, m.dark, [0, -0.01, 0.07], [0.11, 0.055, 0.13], null, false);
  return { body, head, jaw };
}

// 양팔 — sleeve 소매, hand 손 색
function warriorArms(body, rig, o = {}) {
  rig.arms = [];
  const len = o.len || 0.5;
  [1, -1].forEach((side) => {
    const piv = new THREE.Group();
    piv.position.set(side * (o.x || 0.36), o.y == null ? 0.34 : o.y, 0);
    body.add(piv);
    add(piv, G.sphereLow, o.padMat || o.sleeve, [0, 0.02, 0], [0.15, 0.14, 0.15], null, false);
    add(piv, G.cyl, o.sleeve, [0, -len * 0.55, 0], [o.r || 0.1, len, o.r || 0.1]);
    add(piv, G.sphereLow, o.handMat || o.sleeve, [0, -len * 1.06, 0.02], [0.095, 0.09, 0.095], null, false);
    rig.arms.push({ pivot: piv, side });
  });
  return rig.arms;
}

// 검 — 자루(그립) 한가운데가 원점, 검신은 +y. 폼멜 · 십자 코등이 · 뾰족한 양날 검신
function makeSword(parent, o = {}) {
  const {
    metal, gold, gripMat, bladeLen = 1.3, width = 0.13, thick = 0.045,
    gripLen = 0.34, gripR = 0.042, guardW = 0.4, tipLen = 0.26,
  } = o;
  const g = new THREE.Group();
  parent.add(g);

  // 자루 — 주먹이 원점을 감싸 쥔다
  add(g, G.cyl, gripMat, [0, 0, 0], [gripR, gripLen, gripR]);
  for (const y of [-0.12, 0, 0.12].map((v) => (v * gripLen) / 0.34)) {
    add(g, G.cyl, gold, [0, y, 0], [gripR * 1.16, 0.03, gripR * 1.16], null, false);
  }
  // 폼멜 — 자루 끝의 황금 추
  add(g, G.sphereLow, gold, [0, -gripLen / 2 - 0.05, 0], [gripR * 1.45, gripR * 1.35, gripR * 1.45], null, false);
  add(g, G.cyl, gold, [0, -gripLen / 2 - 0.01, 0], [gripR * 1.2, 0.04, gripR * 1.2], null, false);
  // 십자 코등이 — 좌우로 뻗은 가드, 끝은 살짝 위로 첫다
  const gy = gripLen / 2 + 0.03;
  add(g, G.box, gold, [0, gy, 0], [guardW, 0.08, thick * 2.2]);
  for (const s of [-1, 1]) {
    add(g, G.coneLow, gold, [s * guardW * 0.48, gy + 0.04, 0], [0.045, 0.15, 0.045], [0, 0, s * -0.85], false);
  }
  // 검신 — 아래가 넓고 위로 좁아지다 뾰족한 날 끝으로 모아진다
  const baseY = gy + 0.06;
  const bodyLen = bladeLen - tipLen;
  add(g, G.blade4, metal, [0, baseY + bodyLen / 2, 0], [width / 2, bodyLen, thick / 2]);
  add(g, G.tip4, metal, [0, baseY + bodyLen + tipLen / 2 - 0.004, 0], [width * 0.36, tipLen, thick * 0.36]);
  // 날 밑 황금 테 — 손아귀에서 검신으로 넘어가는 장식
  add(g, G.box, gold, [0, baseY + 0.03, 0], [width * 0.72, 0.05, thick * 1.15], null, false);
  return g;
}

/* 🛡️ 기사 — 은빛 판금 갑옷 · 장검 · 방패 · 깃 장식 투구 */
function buildKnight(g, m, rig) {
  const steel = mat(0xd2dae6, { metalness: 0.6, roughness: 0.3 });
  const steelDark = mat(0x8f9aac, { metalness: 0.52, roughness: 0.38 });
  const gold = mat(0xd7b25a, { metalness: 0.72, roughness: 0.3, emissive: 0x2a1e00, emissiveIntensity: 0.2 });
  const cloth = mat(0x2f4a8a, { roughness: 0.86 });
  const plume = mat(0xc83a3a, { roughness: 0.8 });
  rig.matList.push(steel, steelDark, gold, cloth, plume);

  const { body, head, jaw } = warriorBase(g, m, rig, {
    y: 1.04, legMat: steel, bootMat: steelDark, torsoMat: steel,
    torso: [0.58, 0.64, 0.42], torsoY: 0.14, headMat: m.accent,
  });
  // 흉갑 · 벨트 · 어깨 판금
  add(body, G.box, steelDark, [0, 0.14, 0.22], [0.44, 0.34, 0.06]);
  add(body, G.box, gold, [0, -0.16, 0.02], [0.6, 0.12, 0.44]);
  add(body, G.sphereLow, steel, [0.34, 0.42, 0], [0.22, 0.17, 0.25]);
  add(body, G.sphereLow, steel, [-0.34, 0.42, 0], [0.22, 0.17, 0.25]);
  // 등 뒤 망토 (꼬리 슬롯을 빌려 흔들린다)
  const cape = new THREE.Group();
  cape.position.set(0, 0.38, -0.2);
  body.add(cape); rig.tail = cape;
  add(cape, G.box, cloth, [0, -0.52, -0.06], [0.6, 0.98, 0.05], [0.15, 0, 0], false);

  // 투구 — 둥근 챙 · 좁은 눈 슬릿 · 붉은 깃
  add(head, G.sphere, steel, [0, 0.06, 0], [0.24, 0.24, 0.24]);
  add(head, G.box, steelDark, [0, 0.06, 0.2], [0.4, 0.11, 0.06]);
  add(head, G.box, m.dark, [0, 0.07, 0.24], [0.3, 0.05, 0.04], null, false);
  add(head, G.box, gold, [0, -0.04, 0.2], [0.12, 0.14, 0.05], null, false);
  for (let i = 0; i < 4; i++) {
    add(head, G.sphereLow, plume, [0, 0.34 + Math.sin(i) * 0.03, 0.12 - i * 0.11], [0.09, 0.15, 0.08], null, false);
  }
  jaw.position.y = -0.13;

  const arms = warriorArms(body, rig, { sleeve: steelDark, padMat: steel, handMat: steel });

  // 오른손 장검 — 자루·폼멜·십자 코등이·뾰족한 양날 검신이 주먹에 정확히 쥐어져 위·앞으로 선다
  const swordArm = arms.find((a) => a.side > 0);
  swordArm.sword = true;
  const sword = makeSword(swordArm.pivot, {
    metal: steel, gold, gripMat: m.dark,
    bladeLen: 1.32, width: 0.135, thick: 0.045,
    gripLen: 0.34, gripR: 0.042, guardW: 0.4, tipLen: 0.26,
  });
  sword.position.set(0, -0.52, 0.02);   // 주먹 한가운데
  sword.rotation.set(0.24, 0, -0.26);  // 검끝은 위·앞, 몸 바깥으로 살짝 (베는 순간 다리를 스치지 않게)
  rig.swordPivot = sword;
  rig.swordPivotBase = 0.24;
  rig.wristLift = 0.81;
  rig.slashSwing = 0.22;   // 사선 베기에서 검이 몸 앞을 가로지르지 않게 팔을 바깥에 둔다
  rig.slashDrop = 0.9;

  // 왼팔 방패 — 크고 둥근 판 + 중앙 보스 + 황금 테
  const shieldArm = arms.find((a) => a.side < 0);
  const shield = new THREE.Group();
  shield.position.set(-0.1, -0.4, 0.1);
  shield.rotation.set(0, -0.25, 0);
  shieldArm.pivot.add(shield);
  add(shield, G.cyl, steel, [0, 0, 0], [0.42, 0.08, 0.42], [Math.PI / 2, 0, 0]);
  add(shield, G.torus, gold, [0, 0, 0.03], [0.42, 0.42, 0.32], [0, 0, 0], false);
  add(shield, G.sphereLow, gold, [0, 0, 0.07], [0.12, 0.12, 0.07], null, false);

  rig.height = 2.05;
  rig.upright = true;
}

/* ⚔️ 마지막 전투기사 — 흑철+황금 대갑옷 · 뿔/날개 투구 · 거대한 대검 · 황금 오라 망토 */
function buildLastKnight(g, m, rig) {
  const iron = mat(0x3a3d45, { metalness: 0.68, roughness: 0.4 });
  const ironDark = mat(0x1a1c21, { metalness: 0.55, roughness: 0.5 });
  const gold = mat(0xffc23a, { metalness: 0.85, roughness: 0.26, emissive: 0x6a4000, emissiveIntensity: 0.45 });
  const cloakMat = mat(0x2a1d0c, { roughness: 0.9, side: THREE.DoubleSide, emissive: 0x3a2400, emissiveIntensity: 0.15 });
  const bladeMat = mat(0xdfe6f2, { metalness: 0.8, roughness: 0.22, emissive: 0x2a3a5a, emissiveIntensity: 0.25 });
  rig.matList.push(iron, ironDark, gold, cloakMat, bladeMat);

  const { body, head, jaw } = warriorBase(g, m, rig, {
    y: 1.14, legMat: iron, bootMat: gold, torsoMat: iron,
    torso: [0.66, 0.72, 0.46], torsoY: 0.16, headMat: 0x1c1e23,
  });
  // 가슴 황금 문장 · 허리 띠 · 거대한 어깨 판금
  add(body, G.box, ironDark, [0, 0.16, 0.24], [0.46, 0.4, 0.06]);
  add(body, G.coneLow, gold, [0, 0.18, 0.28], [0.14, 0.22, 0.06], [Math.PI / 2, 0, 0], false);
  add(body, G.box, gold, [0, -0.18, 0.02], [0.68, 0.14, 0.48]);
  add(body, G.sphereLow, iron, [0.42, 0.46, 0], [0.3, 0.22, 0.3]);
  add(body, G.sphereLow, iron, [-0.42, 0.46, 0], [0.3, 0.22, 0.3]);
  // 어깨 황금 뿔 장식
  add(body, G.coneLow, gold, [0.5, 0.64, 0], [0.07, 0.3, 0.07], [0, 0, -0.5]);
  add(body, G.coneLow, gold, [-0.5, 0.64, 0], [0.07, 0.3, 0.07], [0, 0, 0.5]);

  // 황금 오라 망토 (등 뒤로 길게)
  const cape = new THREE.Group();
  cape.position.set(0, 0.44, -0.24);
  body.add(cape); rig.tail = cape;
  add(cape, G.box, cloakMat, [0, -0.8, -0.1], [0.86, 1.56, 0.06], [0.12, 0, 0], false);
  add(cape, G.box, gold, [0, 0.02, -0.03], [0.5, 0.09, 0.12], null, false);
  add(cape, G.box, gold, [0, -1.5, -0.14], [0.7, 0.06, 0.05], null, false);

  // 투구 — 뿔 + 날개 장식
  add(head, G.box, iron, [0, 0.06, 0], [0.42, 0.4, 0.42]);
  add(head, G.box, gold, [0, 0.06, 0.22], [0.34, 0.09, 0.06], null, false);
  add(head, G.box, new THREE.MeshBasicMaterial({ color: 0xffe9a0 }), [0, 0.07, 0.25], [0.26, 0.04, 0.03], null, false);
  add(head, G.coneLow, gold, [0.26, 0.34, -0.02], [0.09, 0.5, 0.08], [0.1, 0, -0.55]);
  add(head, G.coneLow, gold, [-0.26, 0.34, -0.02], [0.09, 0.5, 0.08], [0.1, 0, 0.55]);
  for (const side of [1, -1]) {
    add(head, G.sphereLow, gold, [side * 0.34, 0.12, -0.14], [0.3, 0.12, 0.36], [0, side * 0.4, side * -0.5], false);
    add(head, G.coneLow, gold, [side * 0.5, 0.2, -0.3], [0.06, 0.3, 0.05], [0.6, 0, side * 0.7], false);
  }
  jaw.position.y = -0.16;

  const arms = warriorArms(body, rig, { sleeve: ironDark, padMat: iron, handMat: iron, len: 0.6, x: 0.42 });

  // 오른손 거대한 대검 — 자루·폼멜·십자 코등이·뾰족한 양날 검신이 주먹에 쥐어져 선다
  const swordArm = arms.find((a) => a.side > 0);
  swordArm.sword = true;
  const great = makeSword(swordArm.pivot, {
    metal: bladeMat, gold, gripMat: ironDark,
    bladeLen: 2.0, width: 0.21, thick: 0.06,
    gripLen: 0.5, gripR: 0.055, guardW: 0.66, tipLen: 0.38,
  });
  great.position.set(0, -0.62, 0.03);   // 주먹 한가운데
  great.rotation.set(0.3, 0, -0.18);   // 검끝은 위·앞, 몸 바깥으로 살짝
  rig.swordPivot = great;
  rig.swordPivotBase = 0.3;
  rig.wristLift = 0.7;

  // 왼손 — 황금 문양 방패판
  const shieldArm = arms.find((a) => a.side < 0);
  const shield = new THREE.Group();
  shield.position.set(-0.12, -0.44, 0.08);
  shieldArm.pivot.add(shield);
  add(shield, G.box, iron, [0, 0, 0], [0.62, 0.86, 0.1]);
  add(shield, G.torus, gold, [0, 0, 0.07], [0.24, 0.24, 0.4], [0, 0, 0], false);
  add(shield, G.box, gold, [0, 0.32, 0.07], [0.5, 0.07, 0.05], null, false);

  // 발밑 황금 오라 링
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.35, 32),
    new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -1.02;
  body.add(aura);
  rig.auraRing = aura;

  rig.height = 2.9;
  rig.upright = true;
  rig.glowScale = 0.5;
}

/* 🏹 궁수 — 초록 후드 · 망토 · 활 · 등 화살통 */
function buildArcher(g, m, rig) {
  const leather = mat(0x9a7a4a, { roughness: 0.7 });
  const wood = mat(0x7a5230, { roughness: 0.66 });
  const leaf = mat(0x2f5a2a, { roughness: 0.86 });
  const fletch = mat(0xe8e0b0, { roughness: 0.8 });
  rig.matList.push(leather, wood, leaf, fletch);

  const { body, head } = warriorBase(g, m, rig, {
    y: 0.98, legMat: leather, bootMat: m.dark, torsoMat: m.main,
    torso: [0.5, 0.6, 0.36], torsoY: 0.12, headMat: 0xe8c9a0,
  });
  // 가죽 끈 · 가슴 벨트
  add(body, G.box, leather, [0, 0.16, 0.2], [0.34, 0.12, 0.06], [0, 0, 0.5], false);
  add(body, G.box, leather, [0, -0.16, 0.02], [0.54, 0.1, 0.38]);

  // 후드 — 머리를 덮는 삼각 후드 + 망토
  add(head, G.coneLow, leaf, [0, 0.2, -0.06], [0.3, 0.44, 0.3], [0.2, 0, 0]);
  add(head, G.sphereLow, leaf, [0, 0.06, -0.1], [0.27, 0.26, 0.2], null, false);
  add(head, G.sphereLow, m.dark, [0, 0.02, 0.13], [0.15, 0.12, 0.08], null, false);  // 그늘진 얼굴
  add(head, G.sphereLow, m.eye || m.dark, [0.08, 0.03, 0.19], [0.03, 0.026, 0.02], null, false);
  add(head, G.sphereLow, m.eye || m.dark, [-0.08, 0.03, 0.19], [0.03, 0.026, 0.02], null, false);
  const cape = new THREE.Group();
  cape.position.set(0, 0.36, -0.18);
  body.add(cape); rig.tail = cape;
  add(cape, G.box, leaf, [0, -0.46, -0.06], [0.5, 0.9, 0.05], [0.16, 0, 0], false);

  const arms = warriorArms(body, rig, { sleeve: m.main, padMat: leather, handMat: 0xe8c9a0, len: 0.48 });

  // 등 화살통 + 화살 깃
  const quiver = new THREE.Group();
  quiver.position.set(0.2, 0.3, -0.24);
  quiver.rotation.set(0.4, 0, 0.42);
  body.add(quiver);
  add(quiver, G.cyl, leather, [0, 0, 0], [0.12, 0.6, 0.12]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    add(quiver, G.cyl, wood, [Math.cos(a) * 0.05, 0.4, Math.sin(a) * 0.05], [0.014, 0.3, 0.014], null, false);
    add(quiver, G.coneLow, fletch, [Math.cos(a) * 0.05, 0.56, Math.sin(a) * 0.05], [0.035, 0.12, 0.02], null, false);
  }

  // 왼손 활 — 둥근 활몸 + 시위
  const bowArm = arms.find((a) => a.side < 0);
  bowArm.sword = true;
  const bow = new THREE.Group();
  bow.position.set(-0.08, -0.46, 0.14);
  bow.rotation.set(0, 0, Math.PI / 2);
  bowArm.pivot.add(bow);
  add(bow, G.torus, wood, [0, 0, 0], [0.42, 0.42, 0.5], [0, 0, 0], false);
  add(bow, G.cyl, m.dark, [0, 0, 0], [0.006, 0.86, 0.006], null, false);

  // 오른손 당길 화살
  const hand = arms.find((a) => a.side > 0);
  add(hand.pivot, G.cyl, wood, [-0.02, -0.52, 0.18], [0.014, 0.7, 0.014], [Math.PI / 2, 0, 0], false);

  rig.height = 1.95;
  rig.upright = true;
}

/* 🥷 닌자 — 검은 복면 · 두건 · 수리검/단검 */
function buildNinja(g, m, rig) {
  const cloth = mat(0x24262e, { roughness: 0.88 });
  const wrap = mat(0x6a7080, { roughness: 0.8 });
  const steel = mat(0xc8d2e0, { metalness: 0.7, roughness: 0.26 });
  const band = mat(0xb43a3a, { roughness: 0.8 });
  const maskMat = mat(0x0d0e12, { roughness: 0.7 });
  const eyeGlint = new THREE.MeshBasicMaterial({ color: 0xf2f6ff });
  rig.matList.push(cloth, wrap, steel, band, maskMat);

  const { body, head } = warriorBase(g, m, rig, {
    y: 1.0, legMat: cloth, bootMat: 0x11131a, torsoMat: cloth,
    torso: [0.44, 0.58, 0.34], torsoY: 0.12, headMat: 0x1b1c22, legW: 0.19,
  });
  // 가슴 감밴 · 어깨 · 허리 띠
  add(body, G.box, band, [0, 0.12, 0.18], [0.4, 0.1, 0.05], [0, 0, 0.6], false);
  add(body, G.box, m.dark, [0, -0.16, 0.02], [0.46, 0.1, 0.36]);
  add(body, G.sphereLow, cloth, [0.28, 0.34, 0], [0.17, 0.13, 0.18], null, false);
  add(body, G.sphereLow, cloth, [-0.28, 0.34, 0], [0.17, 0.13, 0.18], null, false);

  // 복면 — 얼굴 아래를 덮고 눈만 남긴다 + 두건 + 뒤로 흐르는 띠
  add(head, G.sphere, cloth, [0, 0.04, 0], [0.22, 0.22, 0.22]);
  add(head, G.box, cloth, [0, -0.1, 0.14], [0.24, 0.16, 0.12], null, false);
  add(head, G.box, maskMat, [0, 0.05, 0.2], [0.3, 0.07, 0.05], null, false);
  add(head, G.sphereLow, eyeGlint, [0.08, 0.05, 0.21], [0.035, 0.028, 0.02], null, false);
  add(head, G.sphereLow, eyeGlint, [-0.08, 0.05, 0.21], [0.035, 0.028, 0.02], null, false);
  add(head, G.box, band, [0, 0.16, 0.02], [0.34, 0.08, 0.28]);
  const tails = new THREE.Group();
  tails.position.set(0, 0.16, -0.16);
  head.add(tails); rig.tail = tails;
  add(tails, G.box, band, [0.04, -0.1, -0.2], [0.05, 0.06, 0.44], [0.3, 0.1, 0], false);
  add(tails, G.box, band, [-0.04, -0.14, -0.24], [0.05, 0.06, 0.5], [0.4, -0.1, 0], false);

  const arms = warriorArms(body, rig, { sleeve: cloth, padMat: wrap, handMat: 0x1b1c22, len: 0.46, r: 0.085 });
  // 팔목 감밴
  for (const a of arms) add(a.pivot, G.cyl, wrap, [0, -0.38, 0], [0.1, 0.12, 0.1], null, false);

  // 오른손 단검
  const knifeArm = arms.find((a) => a.side > 0);
  knifeArm.sword = true;
  const knife = new THREE.Group();
  knife.position.set(0, -0.5, 0.06);
  knife.rotation.x = -1.1;
  knifeArm.pivot.add(knife);
  add(knife, G.box, steel, [0, 0.3, 0], [0.06, 0.62, 0.025]);
  add(knife, G.box, m.dark, [0, -0.06, 0], [0.14, 0.05, 0.06]);

  // 허리 수리검 3개
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Group();
    s.position.set(-0.26 + i * 0.06, -0.2, 0.15);
    s.rotation.set(0.3, 0.4, i * 0.5);
    body.add(s);
    add(s, G.cyl, steel, [0, 0, 0], [0.11, 0.02, 0.11], [Math.PI / 2, 0, 0], false);
    add(s, G.box, m.dark, [0, 0, 0], [0.02, 0.02, 0.02], null, false);
  }

  rig.height = 1.9;
  rig.upright = true;
}

/* ⚔️ 사무라이 — 카부토(뿔 장식 투구) · 붉은 갑옷 · 카타나 */
function buildSamurai(g, m, rig) {
  const lacquer = mat(0x9a3a34, { roughness: 0.42, metalness: 0.18 });
  const lacquerDark = mat(0x3a1512, { roughness: 0.5 });
  const gold = mat(0xe0c060, { metalness: 0.72, roughness: 0.3, emissive: 0x3a2a00, emissiveIntensity: 0.2 });
  const steel = mat(0xd6dee8, { metalness: 0.75, roughness: 0.24 });
  rig.matList.push(lacquer, lacquerDark, gold, steel);

  const { body, head, jaw } = warriorBase(g, m, rig, {
    y: 1.06, legMat: lacquerDark, bootMat: m.dark, torsoMat: lacquer,
    torso: [0.54, 0.66, 0.4], torsoY: 0.16, headMat: 0xe8c9a0,
  });
  // 가슴 판 · 허리 · 어깨 갑판(소데)
  add(body, G.box, lacquerDark, [0, 0.16, 0.21], [0.42, 0.36, 0.06]);
  add(body, G.box, gold, [0, -0.16, 0.02], [0.56, 0.1, 0.42]);
  for (const side of [1, -1]) {
    add(body, G.box, lacquer, [side * 0.42, 0.38, 0], [0.26, 0.42, 0.4], [0, 0, side * 0.32]);
    add(body, G.box, gold, [side * 0.42, 0.16, 0], [0.3, 0.06, 0.42], [0, 0, side * 0.32], false);
  }

  // 카부토 — 둥근 투구 + 넓은 챙 + 황금 뿔(마에다테) + 목 가리개
  add(head, G.sphere, lacquerDark, [0, 0.08, 0], [0.24, 0.23, 0.24]);
  add(head, G.cylLow, lacquerDark, [0, 0.02, 0], [0.38, 0.06, 0.38], null, false);
  add(head, G.cylLow, gold, [0, 0.2, 0], [0.12, 0.08, 0.12], null, false);
  add(head, G.coneLow, gold, [0.16, 0.34, 0.08], [0.06, 0.4, 0.05], [0.3, 0, -0.5]);
  add(head, G.coneLow, gold, [-0.16, 0.34, 0.08], [0.06, 0.4, 0.05], [0.3, 0, 0.5]);
  // 얼굴 가리개 (면보)
  add(head, G.box, m.dark, [0, -0.08, 0.16], [0.3, 0.16, 0.1], null, false);
  add(head, G.box, m.eye || m.dark, [0.08, 0.04, 0.2], [0.05, 0.025, 0.02], null, false);
  add(head, G.box, m.eye || m.dark, [-0.08, 0.04, 0.2], [0.05, 0.025, 0.02], null, false);
  jaw.position.y = -0.16;

  const arms = warriorArms(body, rig, { sleeve: lacquerDark, padMat: lacquer, handMat: 0xe8c9a0, len: 0.5 });

  // 오른손 카타나 — 살짝 휜 날 느낌으로 가늘고 긴 은날 + 손잡이 감기
  const katArm = arms.find((a) => a.side > 0);
  katArm.sword = true;
  const katana = new THREE.Group();
  katana.position.set(0, -0.52, 0.08);
  katana.rotation.x = -1.15;
  katArm.pivot.add(katana);
  add(katana, G.box, steel, [0, 0.62, 0.02], [0.05, 1.24, 0.02], [0, 0, 0.03]);
  add(katana, G.cyl, gold, [0, -0.02, 0], [0.09, 0.09, 0.09], [Math.PI / 2, 0, 0], false);
  add(katana, G.cyl, m.dark, [0, -0.24, 0], [0.045, 0.4, 0.045], null, false);

  // 허리 사야(칼집)
  const saya = new THREE.Group();
  saya.position.set(-0.3, -0.16, 0.06);
  saya.rotation.set(0, 0, -0.5);
  body.add(saya);
  add(saya, G.cyl, lacquerDark, [0, -0.32, 0], [0.04, 1.0, 0.04], null, false);
  add(saya, G.cyl, gold, [0, 0.16, 0], [0.05, 0.06, 0.05], null, false);

  rig.height = 2.15;
  rig.upright = true;
}

/* 🤠 카우보이 — 챙 넓은 모자 · 조끼 · 리볼버 */
function buildCowboy(g, m, rig) {
  const leather = mat(0x7a5636, { roughness: 0.7 });
  const hat = mat(0xb99a68, { roughness: 0.74 });
  const shirt = mat(0xa8442e, { roughness: 0.82 });
  const steel = mat(0x8a929e, { metalness: 0.7, roughness: 0.32 });
  const wood = mat(0x5a3a1e, { roughness: 0.6 });
  const skin = mat(0xe8c9a0, { roughness: 0.7 });
  rig.matList.push(leather, hat, shirt, steel, wood, skin);

  const { body, head } = warriorBase(g, m, rig, {
    y: 1.0, legMat: leather, bootMat: m.dark, torsoMat: shirt,
    torso: [0.5, 0.62, 0.36], torsoY: 0.12, headMat: 0xe8c9a0,
  });
  // 조끼 · 벨트 · 총집
  add(body, G.box, leather, [0, 0.14, 0.2], [0.36, 0.5, 0.04], null, false);
  add(body, G.box, leather, [0, -0.2, 0.02], [0.54, 0.12, 0.38]);
  add(body, G.box, steel, [0, -0.2, 0.2], [0.1, 0.1, 0.04], null, false);
  add(body, G.box, leather, [0.24, -0.3, 0.12], [0.1, 0.24, 0.1], [0.2, 0, 0], false);
  // 스카프
  add(body, G.cyl, hat, [0, 0.38, 0.02], [0.2, 0.1, 0.2], null, false);

  // 챙 넓은 모자 — 머리 위 판 + 둥근 챙 + 띠
  add(head, G.sphere, skin, [0, 0.02, 0.03], [0.18, 0.18, 0.17]);
  add(head, G.cylLow, hat, [0, 0.2, 0], [0.5, 0.04, 0.5], null, false);
  add(head, G.cyl, hat, [0, 0.32, 0], [0.24, 0.22, 0.24]);
  add(head, G.cylLow, m.dark, [0, 0.24, 0], [0.25, 0.05, 0.25], null, false);
  add(head, G.sphereLow, m.eye || m.dark, [0.07, 0.02, 0.18], [0.028, 0.024, 0.02], null, false);
  add(head, G.sphereLow, m.eye || m.dark, [-0.07, 0.02, 0.18], [0.028, 0.024, 0.02], null, false);
  add(head, G.box, m.dark, [0, -0.02, 0.15], [0.16, 0.04, 0.04], null, false);

  const arms = warriorArms(body, rig, { sleeve: shirt, padMat: leather, handMat: 0xe8c9a0, len: 0.48 });

  // 오른손 리볼버 — 총몸 · 육각 약실 · 총열
  const gunArm = arms.find((a) => a.side > 0);
  gunArm.sword = true;
  const gun = new THREE.Group();
  gun.position.set(0, -0.48, 0.12);
  gun.rotation.x = -1.3;
  gun.userData.baseZ = gun.position.z;
  gunArm.pivot.add(gun);
  add(gun, G.box, steel, [0, 0.08, 0.1], [0.08, 0.12, 0.34]);
  add(gun, G.cyl, steel, [0, 0.08, 0.02], [0.09, 0.1, 0.09], [Math.PI / 2, 0, 0], false);
  add(gun, G.cyl, steel, [0, 0.08, 0.3], [0.035, 0.3, 0.035], [Math.PI / 2, 0, 0], false);
  add(gun, G.box, wood, [0, -0.08, -0.02], [0.07, 0.26, 0.1], [0.3, 0, 0], false);
  rig.weaponNode = gun;

  rig.height = 2.05;
  rig.upright = true;
}

/* 🪖 군인 — 철모(방탄 헬멧) · 군복 · 돌격소총 */
function buildSoldier(g, m, rig) {
  const uniform = mat(0x556b3a, { roughness: 0.82 });
  const uniformDark = mat(0x2f3a20, { roughness: 0.8 });
  const helmet = mat(0x6a7452, { roughness: 0.55, metalness: 0.2 });
  const steel = mat(0x3a3f48, { metalness: 0.7, roughness: 0.34 });
  const skin = mat(0xe0bc90, { roughness: 0.72 });
  rig.matList.push(uniform, uniformDark, helmet, steel, skin);

  const { body, head } = warriorBase(g, m, rig, {
    y: 1.02, legMat: uniformDark, bootMat: 0x23261a, torsoMat: uniform,
    torso: [0.56, 0.64, 0.4], torsoY: 0.14, headMat: skin,
  });
  // 가슴 주머니 · 벨트 · 배낭
  add(body, G.box, uniformDark, [0, 0.2, 0.22], [0.3, 0.16, 0.05], null, false);
  add(body, G.box, m.dark, [0, -0.18, 0.02], [0.58, 0.1, 0.42]);
  add(body, G.box, uniformDark, [0, 0.22, -0.28], [0.4, 0.44, 0.2]);
  add(body, G.box, m.dark, [0, 0.02, -0.38], [0.3, 0.12, 0.06], null, false);

  // 철모 — 둥근 방탄 헬멧 + 챙 + 턱끈
  add(head, G.sphere, skin, [0, 0.02, 0.02], [0.19, 0.19, 0.18]);
  add(head, G.sphere, helmet, [0, 0.14, 0.01], [0.24, 0.2, 0.24]);
  add(head, G.cylLow, helmet, [0, 0.07, 0.02], [0.28, 0.035, 0.3], null, false);
  add(head, G.box, m.dark, [0, -0.06, 0.1], [0.14, 0.035, 0.2], [0.28, 0, 0], false);
  add(head, G.sphereLow, m.eye || m.dark, [0.07, 0.0, 0.19], [0.026, 0.022, 0.02], null, false);
  add(head, G.sphereLow, m.eye || m.dark, [-0.07, 0.0, 0.19], [0.026, 0.022, 0.02], null, false);

  const arms = warriorArms(body, rig, { sleeve: uniform, padMat: uniformDark, handMat: skin, len: 0.5 });

  // 돌격소총 — 오른손에 들고 왼손으로 받친다
  const rifleArm = arms.find((a) => a.side > 0);
  rifleArm.sword = true;
  const rifle = new THREE.Group();
  rifle.position.set(-0.02, -0.46, 0.16);
  rifle.rotation.x = -1.35;
  rifle.userData.baseZ = rifle.position.z;
  rifleArm.pivot.add(rifle);
  add(rifle, G.box, steel, [0, 0.06, 0.06], [0.09, 0.14, 0.6]);
  add(rifle, G.cyl, steel, [0, 0.08, 0.5], [0.03, 0.4, 0.03], [Math.PI / 2, 0, 0], false);
  add(rifle, G.box, uniformDark, [0, -0.02, -0.24], [0.08, 0.16, 0.26]);
  add(rifle, G.box, steel, [0, -0.1, 0.04], [0.05, 0.2, 0.08], [0.2, 0, 0], false);
  add(rifle, G.box, steel, [0, 0.18, 0.08], [0.05, 0.08, 0.24], null, false);
  rig.weaponNode = rifle;

  rig.height = 2.1;
  rig.upright = true;
}

/* 🔫 총잡이 — 검은 코트 · 모자/고글 · 쌍권총 */
function buildGunslinger(g, m, rig) {
  const coat = mat(0x24242a, { roughness: 0.82 });
  const coatDark = mat(0x121216, { roughness: 0.8 });
  const hat = mat(0x1c1c22, { roughness: 0.74 });
  const steel = mat(0x9aa6b6, { metalness: 0.75, roughness: 0.28 });
  const lens = new THREE.MeshStandardMaterial({ color: 0x6fe8ff, emissive: 0x1a7a9a, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.3 });
  const skin = mat(0xd8b48a, { roughness: 0.72 });
  rig.matList.push(coat, coatDark, hat, steel, skin);

  const { body, head } = warriorBase(g, m, rig, {
    y: 1.04, legMat: coatDark, bootMat: 0x0e0e12, torsoMat: coat,
    torso: [0.52, 0.68, 0.38], torsoY: 0.14, headMat: 0xd8b48a,
  });
  // 코트 자락 · 가슴 단추 · 벨트
  add(body, G.box, coatDark, [0, 0.14, 0.2], [0.16, 0.56, 0.04], null, false);
  add(body, G.box, m.dark, [0, -0.18, 0.02], [0.56, 0.1, 0.4]);
  const skirt = new THREE.Group();
  skirt.position.set(0, -0.26, -0.04);
  body.add(skirt); rig.tail = skirt;
  add(skirt, G.box, coat, [0.16, -0.34, 0], [0.26, 0.68, 0.06], [0.05, 0, 0.08], false);
  add(skirt, G.box, coat, [-0.16, -0.34, 0], [0.26, 0.68, 0.06], [0.05, 0, -0.08], false);
  add(skirt, G.box, coat, [0, -0.32, -0.16], [0.44, 0.62, 0.06], [0.16, 0, 0], false);

  // 모자 + 고글(파란 렌즈 두 개)
  add(head, G.sphere, skin, [0, 0.02, 0.02], [0.18, 0.18, 0.17]);
  add(head, G.cylLow, hat, [0, 0.16, 0], [0.48, 0.04, 0.48], null, false);
  add(head, G.cyl, hat, [0, 0.28, 0], [0.22, 0.2, 0.22]);
  add(head, G.cylLow, steel, [0, 0.2, 0], [0.23, 0.05, 0.23], null, false);
  add(head, G.box, coatDark, [0, 0.06, 0.14], [0.34, 0.1, 0.1], null, false);
  add(head, G.cyl, lens, [0.09, 0.06, 0.19], [0.055, 0.03, 0.055], [Math.PI / 2, 0, 0], false);
  add(head, G.cyl, lens, [-0.09, 0.06, 0.19], [0.055, 0.03, 0.055], [Math.PI / 2, 0, 0], false);
  add(head, G.box, m.dark, [0, -0.06, 0.15], [0.16, 0.04, 0.04], null, false);

  const arms = warriorArms(body, rig, { sleeve: coat, padMat: coatDark, handMat: 0xd8b48a, len: 0.5 });

  // 양손 권총 — 총몸 · 총열 · 손잡이 (오른손 총을 weaponNode 로 반동)
  for (const a of arms) {
    const gun = new THREE.Group();
    gun.position.set(0, -0.5, 0.12);
    gun.rotation.x = -1.35;
    gun.userData.baseZ = gun.position.z;
    a.pivot.add(gun);
    add(gun, G.box, steel, [0, 0.07, 0.12], [0.07, 0.1, 0.34]);
    add(gun, G.cyl, steel, [0, 0.07, 0.32], [0.03, 0.26, 0.03], [Math.PI / 2, 0, 0], false);
    add(gun, G.box, coatDark, [0, -0.06, 0], [0.06, 0.24, 0.09], [0.32, 0, 0], false);
    if (a.side > 0) { a.sword = true; rig.weaponNode = gun; }
  }

  rig.height = 2.15;
  rig.upright = true;
}

/* ─────────────────── 전장 아이템 (지뢰 · 포탑 · 테슬라 · 토템 · 바리케이드) ─────────────────── */

// 💣 지뢰 — 바닥에 매설된 원반형 압력 지뢰 (빨간 점멸등)
function buildLandmine(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.17;
  g.add(body); rig.body = body; rig.bodyY = 0.17;

  add(body, G.cylLow, m.main, [0, 0, 0], [0.6, 0.24, 0.6]);
  add(body, G.cylLow, m.dark, [0, 0.14, 0], [0.5, 0.1, 0.5], null, false);
  // 상판 삼각 경고 표식
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    add(body, G.box, m.belly, [Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17], [0.12, 0.02, 0.05], [0, -a, 0], false);
  }
  // 빨간 점멸등
  const lamp = add(body, G.sphereLow, m.accent, [0, 0.24, 0], [0.1, 0.09, 0.1], null, false);
  lamp.material = lamp.material.clone();
  lamp.material.emissive.setHex(0xff2a1a);
  lamp.material.emissiveIntensity = 1.2;
  rig.lamp = lamp;
  // 접이식 받침다리
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    add(body, G.coneLow, m.dark,
      [Math.cos(a) * 0.54, -0.12, Math.sin(a) * 0.54], [0.07, 0.18, 0.07],
      [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55], false);
  }
  rig.height = 0.55;
}

// 🗼 자동 포탑 — 3각 받침 + 360° 회전 포신
function buildTurret(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.7;
  g.add(body); rig.body = body; rig.bodyY = 0.7;

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    add(body, G.box, m.dark,
      [Math.cos(a) * 0.32, -0.36, Math.sin(a) * 0.32], [0.15, 0.66, 0.15], [0, -a, 0]);
  }
  add(body, G.cylLow, m.dark, [0, -0.04, 0], [0.44, 0.14, 0.44]);
  add(body, G.cyl, m.main, [0, 0.16, 0], [0.34, 0.32, 0.34]);
  add(body, G.sphereLow, m.main, [0, 0.34, 0], [0.28, 0.18, 0.28], null, false);

  // 회전 포신 조립체
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.32, 0);
  body.add(barrel); rig.barrel = barrel;
  add(barrel, G.cyl, m.accent, [0, 0, 0.44], [0.085, 0.92, 0.085], [Math.PI / 2, 0, 0]);
  add(barrel, G.box, m.dark, [0, 0.02, 0.9], [0.2, 0.14, 0.16], null, false);
  add(barrel, G.cylLow, m.dark, [0, -0.02, 0.17], [0.14, 0.34, 0.14], [Math.PI / 2, 0, 0], false);
  for (const s of [-1, 1]) {
    add(barrel, G.cyl, m.dark, [s * 0.19, -0.02, 0.32], [0.05, 0.44, 0.05], [Math.PI / 2, 0, 0], false);
  }
  rig.weaponNode = barrel;
  barrel.userData.baseZ = 0;

  const lamp = add(body, G.sphereLow, m.accent, [0.25, 0.42, -0.12], [0.06, 0.06, 0.06], null, false);
  lamp.material = lamp.material.clone();
  lamp.material.emissive.setHex(0xffc247);
  lamp.material.emissiveIntensity = 1.1;
  rig.lamp = lamp;
  rig.height = 1.5;
}

// ⚡ 테슬라 코일 — 전기를 띠는 코일 타워
function buildTeslaCoil(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 2.1;
  g.add(body); rig.body = body; rig.bodyY = 2.1;

  add(body, G.cylLow, m.dark, [0, -1.9, 0], [0.52, 0.2, 0.52]);
  add(body, G.cyl, m.main, [0, -1.1, 0], [0.3, 1.6, 0.3]);
  add(body, G.cylLow, m.dark, [0, -0.22, 0], [0.34, 0.14, 0.34], null, false);
  // 구리 코일 링
  for (let i = 0; i < 4; i++) {
    const rr = 0.31 - i * 0.015;
    add(body, G.torus, m.accent, [0, 0.06 + i * 0.17, 0], [rr, rr, rr], [Math.PI / 2, 0, 0], false);
  }
  // 방전구
  const orb = add(body, G.sphereLow, m.accent, [0, 0.86, 0], [0.21, 0.21, 0.21], null, false);
  orb.material = orb.material.clone();
  orb.material.emissive.setHex(0x6fe8ff);
  orb.material.emissiveIntensity = 1.0;
  rig.coilGlow = orb;
  // 전극
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    add(body, G.coneLow, m.dark, [Math.cos(a) * 0.36, 0.5, Math.sin(a) * 0.36], [0.06, 0.34, 0.06], [0, 0, 0], false);
  }
  rig.height = 2.2;
}

// 💚 치유 토템 — 빛나는 녹색 크리스탈 토템
function buildHealingTotem(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 1.02;
  g.add(body); rig.body = body; rig.bodyY = 1.02;

  add(body, G.cylLow, m.dark, [0, -0.94, 0], [0.44, 0.16, 0.44]);
  add(body, G.cyl, m.main, [0, -0.44, 0], [0.17, 1.0, 0.17]);
  add(body, G.torus, m.belly, [0, -0.1, 0], [0.32, 0.32, 0.32], [Math.PI / 2, 0, 0], false);
  // 가운데 큰 크리스탈
  add(body, G.cone, m.accent, [0, 0.52, 0], [0.24, 0.78, 0.24]);
  add(body, G.cone, m.belly, [0, 0.06, 0], [0.24, 0.42, 0.24], [Math.PI, 0, 0], false);
  // 곁 크리스탈
  for (const s of [-1, 1]) {
    add(body, G.cone, m.belly, [s * 0.26, 0.2, 0.02], [0.1, 0.4, 0.1], [0, 0, s * 0.22], false);
  }
  // 잎 장식
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    add(body, G.coneLow, m.main, [Math.cos(a) * 0.2, -0.78, Math.sin(a) * 0.2], [0.08, 0.26, 0.06], [0.5 * Math.sin(a), -a, 0.5 * Math.cos(a)], false);
  }
  const crystal = body.children.find((o) => o.geometry === G.cone);
  if (crystal) {
    crystal.material = crystal.material.clone();
    crystal.material.emissive.setHex(0x8dff9a);
    crystal.material.emissiveIntensity = 0.9;
    rig.coilGlow = crystal;
  }
  rig.height = 1.9;
}

// 🧱 가시 바리케이드 — 전선을 막는 가시 방벽
function buildSpikeBarricade(g, m, rig) {
  const body = new THREE.Group();
  body.position.y = 0.97;
  g.add(body); rig.body = body; rig.bodyY = 0.97;

  // 세로 기둥 3개 + 가로 목책 2단
  for (let i = 0; i < 3; i++) {
    add(body, G.box, m.main, [-0.62 + i * 0.62, 0, 0], [0.17, 1.36, 0.17]);
  }
  add(body, G.box, m.dark, [0, 0.4, 0], [1.7, 0.16, 0.15]);
  add(body, G.box, m.dark, [0, -0.24, 0], [1.7, 0.16, 0.15]);
  // 앞쪽으로 뻗은 가시
  for (let i = 0; i < 6; i++) {
    const x = -0.72 + i * 0.29;
    add(body, G.coneLow, m.accent, [x, 0.08 + (i % 2) * 0.26, 0.24], [0.07, 0.44, 0.07], [Math.PI * 0.5, 0, 0], false);
  }
  // 뒤쪽 버팀대
  for (const s of [-1, 1]) {
    add(body, G.box, m.dark, [s * 0.58, -0.62, -0.36], [0.14, 0.72, 0.14], [0.5, 0, 0]);
  }
  rig.height = 1.66;
}

/* ───────── 신규 8종 (힐러 · 괴물크랩 · 돌연변이 사마귀 · 운영자 · 해커 · 탱크 · 전차 · 스나이퍼) ─────────
   실루엣만 봐도 장비가 읽히게 만든다: 로브+지팡이 / 갑각+집게 / 낫 앞다리+날개 /
   왕관+홀로그램 링 / 후드+바이저+코드 큐브 / 무한괘도+주포 / 바퀴+기관총 포탑 / 길리 망토+스코프총. */

/* 💚 힐러 — 흰 성직자 로브 · 금빛 두건 · 빛나는 치유 지팡이 · 초록 십자 오라 */
function buildHealer(g, m, rig) {
  const robe = mat(0xf6f8fc, { roughness: 0.9 });
  const robeShade = mat(0xdce4f0, { roughness: 0.88 });
  const gold = mat(0xd8b25a, { metalness: 0.55, roughness: 0.35, emissive: 0x2a2000, emissiveIntensity: 0.25 });
  const skin = mat(0xf0d8bc, { roughness: 0.8 });
  const wood = mat(0xbfa878, { roughness: 0.7 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x9bff9a });
  rig.matList.push(robe, robeShade, gold, skin, wood);

  const { body, head } = warriorBase(g, m, rig, {
    y: 1.0, legMat: robeShade, bootMat: gold, torsoMat: robe,
    torso: [0.5, 0.62, 0.36], torsoY: 0.14, headMat: skin, legW: 0.2,
  });

  // 로브 자락 — 발밑까지 흐르는 천 (꼬리 슬롯으로 살랑인다)
  const skirt = new THREE.Group();
  skirt.position.set(0, -0.2, 0);
  body.add(skirt); rig.tail = skirt;
  add(skirt, G.cone, robe, [0, -0.36, 0], [0.46, 0.8, 0.42]);
  add(skirt, G.box, gold, [0, 0.02, 0.02], [0.54, 0.09, 0.44]);
  add(skirt, G.box, robeShade, [0, -0.62, 0.02], [0.6, 0.08, 0.5], null, false);

  // 가슴의 빛나는 초록 십자
  add(body, G.box, glow, [0, 0.2, 0.2], [0.08, 0.3, 0.05], null, false);
  add(body, G.box, glow, [0, 0.24, 0.21], [0.24, 0.08, 0.05], null, false);
  add(body, G.sphereLow, gold, [0.3, 0.4, 0], [0.16, 0.12, 0.18], null, false);
  add(body, G.sphereLow, gold, [-0.3, 0.4, 0], [0.16, 0.12, 0.18], null, false);

  // 두건 + 금빛 테 + 얼굴
  add(head, G.sphere, robe, [0, 0.12, -0.02], [0.25, 0.23, 0.25]);
  add(head, G.coneLow, robe, [0, 0.32, -0.07], [0.24, 0.32, 0.24], [0.16, 0, 0]);
  add(head, G.box, gold, [0, 0.2, 0.06], [0.32, 0.05, 0.26], null, false);
  add(head, G.sphereLow, skin, [0, 0.0, 0.12], [0.16, 0.14, 0.11], null, false);
  add(head, G.sphereLow, m.dark, [0.07, 0.01, 0.2], [0.03, 0.026, 0.02], null, false);
  add(head, G.sphereLow, m.dark, [-0.07, 0.01, 0.2], [0.03, 0.026, 0.02], null, false);

  const arms = warriorArms(body, rig, { sleeve: robe, padMat: gold, handMat: skin, len: 0.48 });

  // 오른손 치유 지팡이 — 나무 자루 · 금빛 고리 · 빛나는 초록 십자
  const staffArm = arms.find((a) => a.side > 0);
  staffArm.sword = true;
  const staff = new THREE.Group();
  staff.position.set(0, -0.5, 0.08);
  staff.rotation.x = -0.14;
  staffArm.pivot.add(staff);
  add(staff, G.cyl, wood, [0, 0.34, 0], [0.04, 1.7, 0.04]);
  add(staff, G.cyl, gold, [0, -0.1, 0], [0.06, 0.1, 0.06], null, false);
  add(staff, G.torus, gold, [0, 1.42, 0], [0.17, 0.17, 0.22], [0, 0, 0], false);
  add(staff, G.box, glow, [0, 1.42, 0], [0.07, 0.3, 0.06], null, false);
  add(staff, G.box, glow, [0, 1.46, 0], [0.28, 0.07, 0.06], null, false);

  // 왼손엔 작은 빛의 성수
  const hand = arms.find((a) => a.side < 0);
  add(hand.pivot, G.sphereLow, glow, [0, -0.5, 0.12], [0.11, 0.11, 0.11], null, false);

  // 발밑 초록 오라 링
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.78, 24),
    new THREE.MeshBasicMaterial({
      color: 0x9bff9a, transparent: true, opacity: 0.26,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -0.98;
  body.add(aura);
  rig.auraRing = aura;

  rig.height = 2.0;
  rig.upright = true;
}

/* 🦀 괴물크랩 — 거대하고 붉은 갑각 · 비대칭 집게발 2개 · 솟은 눈자루 2개 · 다관절 다리 8개 */
function buildMonsterCrab(g, m, rig) {
  const shell = mat(0xc0392b, { roughness: 0.5, metalness: 0.12 });
  const shellDark = mat(0x6e1f16, { roughness: 0.6 });
  const shellLight = mat(0xe8836a, { roughness: 0.48 });
  const clawMat = mat(0xd8483a, { roughness: 0.42 });
  const joint = mat(0x8a2a1e, { roughness: 0.72 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  rig.matList.push(shell, shellDark, shellLight, clawMat, joint);

  const body = new THREE.Group();
  body.position.y = 1.05;
  g.add(body); rig.body = body; rig.bodyY = 1.05;

  // 갑각 — 넓고 낮은 등딱지 + 테두리 가시
  add(body, G.sphere, shell, [0, 0, 0], [1.05, 0.56, 0.92]);
  add(body, G.sphere, shellLight, [0, 0.18, 0.06], [0.8, 0.4, 0.72]);
  add(body, G.box, shellDark, [0, -0.2, 0.12], [1.5, 0.26, 1.0]);
  add(body, G.box, joint, [0, -0.34, 0.5], [1.2, 0.14, 0.5], null, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(body, G.coneLow, shellDark,
      [Math.cos(a) * 0.7, 0.26, Math.sin(a) * 0.56], [0.13, 0.32, 0.13],
      [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], false);
  }

  // 솟은 눈자루 2개 — 세로로 높이 올라간 흔들리는 눈
  rig.eyeStalks = [];
  for (const side of [-1, 1]) {
    const stalk = new THREE.Group();
    stalk.position.set(side * 0.24, 0.34, 0.5);
    stalk.rotation.set(-0.32, 0, side * -0.2);
    body.add(stalk);
    add(stalk, G.cyl, joint, [0, 0.24, 0], [0.06, 0.5, 0.06]);
    add(stalk, G.sphereLow, shellDark, [0, 0.52, 0], [0.12, 0.12, 0.12]);
    add(stalk, G.sphereLow, eyeMat, [0, 0.53, 0.07], [0.06, 0.06, 0.035], null, false);
    rig.eyeStalks.push(stalk);
  }

  // 입 부근 — 큰 집게 사이의 검은 턱
  add(body, G.box, m.dark, [0, -0.12, 0.62], [0.42, 0.16, 0.2], null, false);

  // 다관절 다리 8개 (한쪽 4개) — 엉덩이 → 무릎 → 발끝
  rig.legs = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.74, -0.1, 0.46 - i * 0.32);
      hip.rotation.y = side * (0.36 + i * 0.3);
      body.add(hip);
      add(hip, G.cyl, joint, [side * 0.24, 0.02, 0], [0.075, 0.56, 0.075], [0, 0, side * Math.PI / 2.4]);
      const knee = new THREE.Group();
      knee.position.set(side * 0.5, -0.16, 0);
      hip.add(knee);
      add(knee, G.cyl, shell, [side * 0.14, -0.34, 0], [0.06, 0.76, 0.06], [0, 0, side * 0.5]);
      add(knee, G.coneLow, shellDark, [side * 0.34, -0.72, 0], [0.05, 0.22, 0.05], [0, 0, side * 0.42], false);
      rig.legs.push({ pivot: hip, phase: i * Math.PI * 0.5 + (side > 0 ? 0 : Math.PI), front: i < 2, left: side > 0 });
    }
  }

  // 비대칭 집게발 — 오른쪽이 훨씬 거대하다
  rig.arms = [];
  for (const side of [1, -1]) {
    const k = side > 0 ? 1.0 : 0.76;
    const arm = new THREE.Group();
    arm.position.set(side * 0.62, 0.02, 0.56);
    arm.rotation.set(-0.18, side * -0.26, side * 0.2);
    body.add(arm);
    add(arm, G.cyl, joint, [side * 0.28, 0.04, 0], [0.11 * k, 0.64 * k, 0.11 * k], [0, 0, side * Math.PI / 2.3]);
    const claw = new THREE.Group();
    claw.position.set(side * 0.6, 0.0, 0);
    arm.add(claw);
    add(claw, G.sphereLow, clawMat, [0, 0, 0], [0.3 * k, 0.22 * k, 0.22 * k]);
    add(claw, G.coneLow, clawMat, [0, 0.15 * k, 0.28 * k], [0.1 * k, 0.52 * k, 0.1 * k], [Math.PI / 2.5, 0, 0]);
    add(claw, G.coneLow, clawMat, [0, -0.15 * k, 0.26 * k], [0.1 * k, 0.46 * k, 0.1 * k], [Math.PI / 1.75, 0, 0]);
    rig.arms.push({ pivot: arm, side });
  }

  rig.height = 2.0;
}

/* 🦗 돌연변이 사마귀 — 실제 사마귀 비율: 가는 앞가슴 · 기도하는 낫 앞다리 · 역삼각 머리·겹눈 · 접힌 날개 · 꺾인 보행 다리 4개 */
function buildMutantMantis(g, m, rig) {
  const chitin = mat(0x64ff5a, { roughness: 0.38, metalness: 0.16, emissive: 0x0a3a0a, emissiveIntensity: 0.35 });
  const chitinDark = mat(0x2b1a4a, { roughness: 0.5, emissive: 0x160a2a, emissiveIntensity: 0.32 });
  const neon = mat(0xc06bff, { roughness: 0.26, emissive: 0x5a1a8a, emissiveIntensity: 0.62 });
  const bladeMat = mat(0xdfffd6, { roughness: 0.24, metalness: 0.45 });
  const eyeMat = mat(0x1a0a2e, { roughness: 0.16, metalness: 0.45, emissive: 0x3c0a66, emissiveIntensity: 0.55 });
  const wingMat = mat(0xbff5ff, { transparent: true, opacity: 0.34, roughness: 0.18, side: THREE.DoubleSide });
  rig.matList.push(chitin, chitinDark, neon, bladeMat, eyeMat, wingMat);

  const body = new THREE.Group();
  body.position.y = 1.16;
  g.add(body); rig.body = body; rig.bodyY = 1.16;

  // ── 배 — 뒤로 길게 뻗어 살짝 내려앉는 마디 배
  const tail = new THREE.Group();
  tail.position.set(0, 0.04, -0.18);
  body.add(tail); rig.tail = tail;
  add(tail, G.sphereLow, chitin, [0, 0.02, -0.3], [0.23, 0.21, 0.37]);
  add(tail, G.sphereLow, chitinDark, [0, -0.02, -0.63], [0.2, 0.185, 0.33]);
  add(tail, G.sphereLow, chitin, [0, -0.07, -0.95], [0.16, 0.15, 0.28]);
  add(tail, G.sphereLow, chitinDark, [0, -0.1, -1.2], [0.1, 0.1, 0.19]);
  add(tail, G.coneLow, chitinDark, [0, -0.11, -1.36], [0.06, 0.2, 0.06], [-Math.PI / 2, 0, 0]);
  // 보랏빛 무늬 — 배 마디 옆면의 점무늬
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      add(tail, G.sphereLow, neon, [side * (0.15 - i * 0.02), 0.05 - i * 0.035, -0.3 - i * 0.3], [0.05, 0.055, 0.07], null, false);
    }
  }

  // 접힌 반투명 날개 2쌍 — 배 위로 겹쳐 눕는다
  rig.wingFlap = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const w = new THREE.Group();
      w.position.set(side * (0.055 + k * 0.055), 0.3 - k * 0.025, -0.2);
      w.rotation.x = 0.16 + k * 0.03;
      body.add(w);
      add(w, G.sphereLow, wingMat, [0, 0, -0.5 - k * 0.06], [0.115 - k * 0.015, 0.024, 0.52 - k * 0.07], [0, side * 0.04, side * (0.05 + k * 0.04)], false);
      rig.wingFlap.push({ pivot: w, side });
    }
  }

  // ── 가슴(앞가슴) — 가늘고 길게 위·앞으로 기울어진 관
  const thorax = new THREE.Group();
  thorax.position.set(0, 0.06, -0.02);
  thorax.rotation.x = 0.62;
  body.add(thorax);
  add(thorax, G.cyl, chitin, [0, 0.3, 0], [0.082, 0.62, 0.072]);
  add(thorax, G.sphereLow, chitin, [0, 0.03, 0], [0.145, 0.155, 0.17]);
  add(thorax, G.box, chitinDark, [0, 0.3, 0.072], [0.072, 0.54, 0.02], null, false);
  for (let i = 0; i < 2; i++) {
    add(thorax, G.cylLow, neon, [0, 0.17 + i * 0.24, 0], [0.088, 0.032, 0.078], null, false);
  }

  // ── 머리 — 역삼각형 얼굴 · 양옆 큰 겹눈 · 가는 더듬이 2개
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.34);
  body.add(head); rig.head = head;
  add(head, G.sphereLow, chitinDark, [0, 0.03, 0.02], [0.145, 0.13, 0.15]);
  add(head, G.coneLow, chitin, [0, -0.06, 0.08], [0.15, 0.28, 0.12], [Math.PI - 0.22, 0, 0]);
  for (const side of [-1, 1]) {
    add(head, G.sphereLow, eyeMat, [side * 0.13, 0.05, 0.05], [0.085, 0.1, 0.095], [0, side * 0.25, 0], false);
    add(head, G.sphereLow, neon, [side * 0.16, 0.09, 0.12], [0.03, 0.035, 0.02], null, false);
    add(head, G.cylLow, chitin, [side * 0.05, 0.3, 0.06], [0.011, 0.66, 0.011], [0.34, 0, -side * 0.16], false);
    add(head, G.coneLow, chitinDark, [side * 0.045, -0.17, 0.12], [0.026, 0.09, 0.026], [Math.PI - 0.35, 0, side * 0.25], false);
  }

  // ── 기도하는 낫 앞다리(포획각) 2개 — 어깨 → 굵은 대퇴절 → 앞·아래로 접힌 경절 → 발톱
  rig.arms = [];
  rig.foreKnees = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.1, 0.44, 0.26);   // 앞가슴 옆면에 붙은 어깨
    body.add(arm);
    add(arm, G.sphereLow, chitinDark, [-side * 0.02, -0.01, 0], [0.085, 0.085, 0.085], null, false);

    // 대퇴절 — 앞·위로 뻗은 굵은 마디, 안쪽에 보랏빛 가시
    const femur = new THREE.Group();
    femur.rotation.x = 0.7;
    femur.rotation.z = -side * 0.2;   // 머리 옆으로 살짝 벌어진 대퇴절
    arm.add(femur);
    add(femur, G.cyl, chitin, [0, 0.25, 0], [0.055, 0.5, 0.05]);
    for (let i = 0; i < 3; i++) {
      add(femur, G.coneLow, neon, [-side * 0.05, 0.12 + i * 0.12, 0.015], [0.02, 0.1, 0.02], [0.25, 0, side * Math.PI / 2], false);
    }

    // 경절 — 무릎에서 앞·아래로 꺾여 접힌 날카로운 마디
    const knee = new THREE.Group();
    knee.position.set(0, 0.5, 0);
    knee.rotation.x = 1.6;
    knee.rotation.z = -side * 0.14;
    femur.add(knee);
    add(knee, G.sphereLow, chitinDark, [0, 0, 0], [0.052, 0.052, 0.052], null, false);
    add(knee, G.cyl, chitin, [0, 0.24, 0], [0.04, 0.48, 0.036]);
    for (let i = 0; i < 3; i++) {
      add(knee, G.coneLow, bladeMat, [-side * 0.035, 0.09 + i * 0.12, 0.0], [0.016, 0.075, 0.014], [-1.15, 0, side * Math.PI / 2], false);
    }

    // 발톱 — 정강이 끝에서 굽어 떨어지는 두 갈고리
    add(knee, G.cyl, chitinDark, [0, 0.49, 0], [0.028, 0.09, 0.028], null, false);
    add(knee, G.coneLow, bladeMat, [0, 0.53, 0.05], [0.03, 0.19, 0.028], [1.0, 0, 0]);
    add(knee, G.coneLow, bladeMat, [0, 0.55, -0.03], [0.024, 0.14, 0.024], [0.7, 0, 0], false);
    rig.arms.push({ pivot: arm, side });
    rig.foreKnees.push({ node: knee, base: 1.6 });
  }
  rig.bothArms = true;

  // ── 보행 다리 4개 (가운뎃다리·뒷다리) — 밖으로 벌린 넓적다리 + 땅을 딛는 긴 정강이
  rig.legs = [];
  for (const side of [-1, 1]) {
    [
      { z: 0.06, yaw: 0.34, fem: 0.5, shin: 1.4 },
      { z: -0.2, yaw: -0.42, fem: 0.5, shin: 1.4 },
    ].forEach((L, i) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.1, 0.1, L.z);
      hip.rotation.order = 'YXZ';
      hip.rotation.z = side * 2.3;   // 넓적다리는 밖·위로 → 무릎이 등 위로 솟는다
      hip.rotation.y = side * L.yaw;
      body.add(hip);
      add(hip, G.cyl, chitinDark, [0, -L.fem / 2, 0], [0.05, L.fem, 0.047]);
      const knee = new THREE.Group();
      knee.position.set(0, -L.fem, 0);
      knee.rotation.z = -side * 2.24;   // 정강이는 다시 수직으로 떨어진다
      hip.add(knee);
      add(knee, G.sphereLow, chitin, [0, 0, 0], [0.045, 0.045, 0.045], null, false);
      add(knee, G.cyl, chitinDark, [0, -L.shin / 2, 0], [0.036, L.shin, 0.033]);
      add(knee, G.cyl, chitin, [0, -L.shin - 0.02, 0], [0.02, 0.08, 0.02], null, false);
      add(knee, G.coneLow, chitinDark, [0, -L.shin - 0.05, 0.05], [0.018, 0.12, 0.018], [0.95, 0, 0], false);
      add(knee, G.coneLow, chitinDark, [0, -L.shin - 0.05, -0.04], [0.016, 0.1, 0.016], [-0.9, 0, 0], false);
      rig.legs.push({ pivot: hip, knee, phase: i * Math.PI + (side > 0 ? 0 : Math.PI), front: false, left: side > 0 });
    });
  }

  rig.height = 2.2;
  rig.upright = true;
}

/* 👑 운영자 — 금색 왕관 · 머리 위 ADMIN 홀로그램 링 · 검정+금빛 코트 · 관리자 권한 지팡이 */
function buildAdmin(g, m, rig) {
  const coat = mat(0x16181f, { roughness: 0.78 });
  const coat2 = mat(0x0b0c11, { roughness: 0.8 });
  const gold = mat(0xffc23a, { metalness: 0.82, roughness: 0.26, emissive: 0x5a3a00, emissiveIntensity: 0.4 });
  const skin = mat(0xe8c9a0, { roughness: 0.8 });
  const holo = new THREE.MeshBasicMaterial({
    color: 0xffd24a, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const holoSolid = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  rig.matList.push(coat, coat2, gold, skin);

  const { body, head } = warriorBase(g, m, rig, {
    y: 1.08, legMat: coat2, bootMat: gold, torsoMat: coat,
    torso: [0.56, 0.68, 0.4], torsoY: 0.16, headMat: skin,
  });

  // 코트 앞섶 금장 · 벨트 · 어깨 장식
  add(body, G.box, gold, [0, 0.2, 0.21], [0.1, 0.5, 0.06], null, false);
  add(body, G.box, gold, [0, -0.16, 0.02], [0.58, 0.12, 0.44]);
  add(body, G.sphereLow, coat2, [0.34, 0.42, 0], [0.2, 0.15, 0.22], null, false);
  add(body, G.sphereLow, coat2, [-0.34, 0.42, 0], [0.2, 0.15, 0.22], null, false);
  for (const side of [1, -1]) add(body, G.coneLow, gold, [side * 0.4, 0.54, 0], [0.06, 0.26, 0.06], [0, 0, side * 0.4]);

  // 길게 흐르는 코트 자락
  const cape = new THREE.Group();
  cape.position.set(0, 0.42, -0.22);
  body.add(cape); rig.tail = cape;
  add(cape, G.box, coat, [0, -0.82, -0.08], [0.66, 1.5, 0.06], [0.14, 0, 0], false);
  add(cape, G.box, gold, [0, -0.1, -0.03], [0.5, 0.06, 0.1], null, false);
  add(cape, G.box, gold, [0, -1.56, -0.14], [0.6, 0.06, 0.05], null, false);

  // 투구 — 금빛 눈 가리개(바이저) + 눈
  add(head, G.sphere, skin, [0, 0.02, 0.02], [0.2, 0.21, 0.19]);
  add(head, G.box, gold, [0, 0.05, 0.235], [0.34, 0.1, 0.06], null, false);
  add(head, G.box, holoSolid, [0, 0.05, 0.27], [0.26, 0.03, 0.02], null, false);
  add(head, G.cylLow, gold, [0, 0.24, 0], [0.28, 0.1, 0.28]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    add(head, G.coneLow, gold, [Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2], [0.05, 0.2, 0.05], null, false);
  }
  add(head, G.sphereLow, holoSolid, [0, 0.26, 0.22], [0.05, 0.05, 0.03], null, false);

  // 머리 위 ADMIN 홀로그램 링 (두 겹)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 6, 24), holo);
  ring.position.set(0, 0.56, 0);
  ring.rotation.x = Math.PI / 2;
  head.add(ring);
  rig.adminRing = ring;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 6, 20), holo);
  ring2.position.set(0, 0.46, 0);
  ring2.rotation.x = Math.PI / 2;
  head.add(ring2);
  rig.adminRing2 = ring2;
  // 홀로그램 글자 블록 (ADMIN)
  for (let i = 0; i < 5; i++) {
    add(head, G.box, holoSolid, [(i - 2) * 0.09, 0.56, 0.34], [0.06, 0.05, 0.01], null, false);
  }

  const arms = warriorArms(body, rig, { sleeve: coat, padMat: coat2, handMat: skin, len: 0.5 });

  // 오른손 관리자 권한 지팡이 — 금장 자루 + 홀로그램 패널
  const staffArm = arms.find((a) => a.side > 0);
  staffArm.sword = true;
  const staff = new THREE.Group();
  staff.position.set(0, -0.5, 0.08);
  staff.rotation.x = -0.12;
  staffArm.pivot.add(staff);
  add(staff, G.cyl, coat2, [0, 0.34, 0], [0.035, 1.6, 0.035]);
  add(staff, G.sphereLow, gold, [0, 1.18, 0], [0.09, 0.09, 0.09], null, false);
  const panel = add(staff, G.plane, holo, [0, 1.44, 0], [0.62, 0.4, 1], null, false);
  panel.rotation.set(0, 0, 0);
  const panel2 = add(staff, G.plane, holo, [0, 1.44, -0.02], [0.62, 0.4, 1], [0, Math.PI / 2, 0], false);
  panel2.rotation.set(0, Math.PI / 2, 0);
  for (let i = 0; i < 3; i++) {
    add(staff, G.box, holoSolid, [0, 1.55 - i * 0.1, 0.01], [0.34, 0.03, 0.01], null, false);
  }

  rig.height = 2.25;
  rig.upright = true;
}

/* 💻 해커 — 검은 후드 · 네온 초록 LED 바이저 · 떠다니는 코드 큐브 · 홀로그램 노트북 */
function buildHacker(g, m, rig) {
  const hood = mat(0x14161c, { roughness: 0.86 });
  const hood2 = mat(0x080a0e, { roughness: 0.9 });
  const neon = mat(0x4dff88, { roughness: 0.25, emissive: 0x1a8a44, emissiveIntensity: 0.9 });
  const visor = new THREE.MeshBasicMaterial({ color: 0x6bff9a });
  const skin = mat(0xbfa28a, { roughness: 0.82 });
  const holo = new THREE.MeshBasicMaterial({
    color: 0x4dff88, transparent: true, opacity: 0.42,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  rig.matList.push(hood, hood2, neon, skin);

  const { body, head } = warriorBase(g, m, rig, {
    y: 1.0, legMat: hood2, bootMat: neon, torsoMat: hood,
    torso: [0.5, 0.62, 0.36], torsoY: 0.14, headMat: skin, legW: 0.2,
  });

  // 후드 — 머리를 덮는 큰 삼각 후드 + 남은 얼굴 그늘
  add(head, G.sphere, hood, [0, 0.1, -0.02], [0.26, 0.25, 0.26]);
  add(head, G.coneLow, hood, [0, 0.32, -0.08], [0.26, 0.4, 0.26], [0.2, 0, 0]);
  add(head, G.sphereLow, hood2, [0, -0.02, 0.12], [0.17, 0.15, 0.1], null, false);
  // 네온 초록 LED 바이저 (가로 띠) + 눈 점멸
  add(head, G.box, visor, [0, 0.05, 0.275], [0.36, 0.09, 0.05], null, false);
  add(head, G.box, hood2, [0, -0.09, 0.2], [0.28, 0.16, 0.12], null, false);
  add(head, G.box, neon, [0, 0.25, 0.02], [0.3, 0.04, 0.26], null, false);

  const arms = warriorArms(body, rig, { sleeve: hood, padMat: hood2, handMat: skin, len: 0.48 });

  // 왼손 — 홀로그램 노트북
  const lapArm = arms.find((a) => a.side < 0);
  const laptop = new THREE.Group();
  laptop.position.set(0, -0.46, 0.16);
  laptop.rotation.set(-0.5, 0, 0);
  lapArm.pivot.add(laptop);
  add(laptop, G.box, hood2, [0, 0, 0], [0.4, 0.03, 0.28], null, false);
  const screen = add(laptop, G.plane, holo, [0, 0.19, -0.13], [0.4, 0.3, 1], [0.25, 0, 0], false);
  screen.rotation.set(0.25, 0, 0);
  for (let i = 0; i < 3; i++) {
    add(laptop, G.box, neon, [0, 0.18 - i * 0.06, -0.12], [0.28, 0.02, 0.01], null, false);
  }

  // 오른손 네온 코드 지팡이(대형 키보드) — 코드 줄기
  const hand = arms.find((a) => a.side > 0);
  hand.sword = true;
  add(hand.pivot, G.box, hood2, [0, -0.56, 0.14], [0.16, 0.4, 0.06], null, false);
  for (let i = 0; i < 4; i++) {
    add(hand.pivot, G.box, neon, [0, -0.44 - i * 0.09, 0.18], [0.12, 0.02, 0.01], null, false);
  }

  // 등 뒤에 떠다니는 네온 코드 큐브 4개 (얼굴을 가리지 않게 살짝 뒤·옆으로)
  rig.floaters = [];
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Group();
    const a = (i / 4) * Math.PI * 2;
    c.position.set(Math.cos(a) * 0.72, 0.28 + (i % 2) * 0.36, Math.sin(a) * 0.44 - 0.3);
    body.add(c);
    add(c, G.box, neon, [0, 0, 0], [0.11, 0.11, 0.11], null, false);
    add(c, G.sphereLow, holo, [0, 0, 0], [0.17, 0.17, 0.17], null, false);
    rig.floaters.push({ node: c, baseY: c.position.y, phase: i * 1.5 });
  }
  // 어깨의 코드 줄기 (스크롤되는 명령 창 느낌)
  add(body, G.box, neon, [-0.3, 0.36, -0.2], [0.1, 0.28, 0.02], [0.3, 0, 0], false);
  add(body, G.box, holo, [0.3, 0.34, -0.2], [0.1, 0.24, 0.02], [0.3, 0, 0], false);

  rig.height = 2.05;
  rig.upright = true;
}

/* 🛡️ 탱크 — 국방색 장갑 차체 · 무한궤도 · 회전 포탑 · 긴 주포 */
function buildTank(g, m, rig) {
  const armor = mat(0x4a5340, { roughness: 0.72, metalness: 0.28 });
  const armorDark = mat(0x22281c, { roughness: 0.82 });
  const track = mat(0x1a1d18, { roughness: 0.95 });
  const steel = mat(0x8f9a7a, { metalness: 0.5, roughness: 0.42 });
  const warn = mat(0xd8a03a, { roughness: 0.6 });
  rig.matList.push(armor, armorDark, track, steel, warn);

  const body = new THREE.Group();
  body.position.y = 0.72;
  g.add(body); rig.body = body; rig.bodyY = 0.72;
  rig.legs = [];

  // 무한궤도 — 양옆 caterpillar (바닥에 닿는다)
  for (const side of [-1, 1]) {
    add(body, G.box, track, [side * 0.62, -0.3, 0], [0.36, 0.84, 1.7]);
    add(body, G.box, armorDark, [side * 0.62, 0.02, 0], [0.4, 0.12, 1.72], null, false);
    // 궤도 바퀴 4개 + 앞뒤 구동륜
    for (let i = 0; i < 4; i++) {
      add(body, G.cyl, armorDark, [side * 0.62, -0.34, -0.6 + i * 0.4], [0.19, 0.38, 0.19], [0, 0, Math.PI / 2], false);
    }
    add(body, G.cyl, warn, [side * 0.62, -0.3, 0.72], [0.16, 0.4, 0.16], [0, 0, Math.PI / 2], false);
    add(body, G.cyl, warn, [side * 0.62, -0.3, -0.72], [0.16, 0.4, 0.16], [0, 0, Math.PI / 2], false);
  }

  // 차체 — 앞쪽 경사 장갑
  add(body, G.box, armor, [0, 0.06, 0], [1.02, 0.42, 1.5]);
  add(body, G.box, armor, [0, 0.0, 0.72], [0.96, 0.34, 0.3], [0.55, 0, 0], false);
  add(body, G.box, armorDark, [0, 0.14, -0.62], [0.9, 0.2, 0.26], [0.3, 0, 0], false);
  // 차체 위 미끄럼 방지 격자 · 공구함
  for (let i = 0; i < 3; i++) add(body, G.box, armorDark, [0, 0.28, 0.34 - i * 0.2], [0.6, 0.03, 0.05], null, false);
  add(body, G.box, armorDark, [-0.72, 0.16, -0.2], [0.16, 0.22, 0.5], null, false);

  // 회전 포탑 (rig.barrel — main.js 가 목표를 향해 돌린다)
  const turret = new THREE.Group();
  turret.position.set(0, 0.3, -0.04);
  body.add(turret); rig.barrel = turret;
  turret.userData.baseZ = turret.position.z;
  add(turret, G.cylLow, armor, [0, 0.06, 0], [0.52, 0.26, 0.62]);
  add(turret, G.sphereLow, armor, [0, 0.12, -0.02], [0.48, 0.26, 0.56]);
  // 긴 주포 + 포구 제퇴기
  add(turret, G.cyl, steel, [0, 0.1, 0.86], [0.075, 1.55, 0.075], [Math.PI / 2, 0, 0]);
  add(turret, G.cylLow, armorDark, [0, 0.1, 1.5], [0.13, 0.24, 0.13], [Math.PI / 2, 0, 0], false);
  add(turret, G.cylLow, armorDark, [0, 0.1, 1.2], [0.11, 0.14, 0.11], [Math.PI / 2, 0, 0], false);
  // 해치 · 기총 · 안테나
  add(turret, G.cylLow, armorDark, [0, 0.3, -0.12], [0.17, 0.06, 0.17], null, false);
  add(turret, G.box, steel, [-0.2, 0.34, 0.2], [0.1, 0.1, 0.34], null, false);
  add(turret, G.cyl, steel, [-0.3, 0.62, -0.26], [0.012, 0.62, 0.012], null, false);
  // 표식 — 노란 삼각
  add(body, G.coneLow, warn, [0.3, 0.05, 0.55], [0.12, 0.02, 0.12], [Math.PI / 2, 0, 0], false);

  rig.height = 1.9;
}

/* 🚙 전차 — 바퀴 4개 군용 전술 차량 + 지붕 기관총(따발총) 포탑 */
function buildGunTruck(g, m, rig) {
  const paint = mat(0x5f6b3f, { roughness: 0.74, metalness: 0.2 });
  const paintDark = mat(0x2b3320, { roughness: 0.84 });
  const tire = mat(0x14150f, { roughness: 0.96 });
  const steel = mat(0x8f9a7a, { metalness: 0.55, roughness: 0.42 });
  const canvas = mat(0x7a8658, { roughness: 0.92 });
  rig.matList.push(paint, paintDark, tire, steel, canvas);

  const body = new THREE.Group();
  body.position.y = 0.72;
  g.add(body); rig.body = body; rig.bodyY = 0.72;
  rig.legs = [];

  // 바퀴 4개 — 차체 밑에 붙어 바닥에 닿는다
  rig.wheels = [];
  for (const side of [-1, 1]) {
    for (const z of [0.52, -0.52]) {
      const w = add(body, G.cyl, tire, [side * 0.58, -0.46, z], [0.27, 0.22, 0.27], [0, 0, Math.PI / 2]);
      add(body, G.cyl, steel, [side * 0.585, -0.46, z], [0.13, 0.24, 0.13], [0, 0, Math.PI / 2], false);
      rig.wheels.push(w);
    }
    // 흙받이
    add(body, G.box, paintDark, [side * 0.58, -0.22, 0.52], [0.3, 0.1, 0.5], null, false);
    add(body, G.box, paintDark, [side * 0.58, -0.22, -0.52], [0.3, 0.1, 0.5], null, false);
  }

  // 차체 · 후드 · 범퍼 · 운전석
  add(body, G.box, paint, [0, 0.0, 0], [0.96, 0.32, 1.5]);
  add(body, G.box, paint, [0, 0.16, 0.56], [0.86, 0.24, 0.46], [0.12, 0, 0], false);
  add(body, G.box, paintDark, [0, 0.04, 0.78], [0.9, 0.18, 0.14], null, false);
  add(body, G.box, steel, [0, -0.04, 0.86], [0.8, 0.08, 0.08], null, false);
  // 앞유리 + 운전자
  add(body, G.box, paintDark, [0, 0.34, 0.28], [0.62, 0.26, 0.06], [0.16, 0, 0], false);
  add(body, G.box, steel, [0, 0.36, 0.3], [0.54, 0.18, 0.03], [0.16, 0, 0], false);
  // 뒤 적재함 + 방수포
  const cover = new THREE.Group();
  cover.position.set(0, 0.28, -0.42);
  body.add(cover);
  add(cover, G.box, canvas, [0, 0, 0], [0.82, 0.26, 0.64]);
  add(cover, G.box, paintDark, [0, -0.1, 0.32], [0.84, 0.14, 0.06], null, false);
  for (let i = 0; i < 3; i++) add(cover, G.cyl, paintDark, [-0.3 + i * 0.3, 0.14, 0], [0.03, 0.1, 0.03], null, false);

  // 지붕 기관총 포탑 (rig.barrel — 목표를 따라 돈다)
  const mount = new THREE.Group();
  mount.position.set(0, 0.5, -0.34);
  body.add(mount); rig.barrel = mount;
  mount.userData.baseZ = mount.position.z;
  add(mount, G.cyl, paintDark, [0, -0.14, 0], [0.09, 0.32, 0.09]);
  add(mount, G.box, paintDark, [0, 0.04, 0], [0.16, 0.16, 0.2]);
  add(mount, G.box, steel, [0, 0.12, 0.06], [0.18, 0.14, 0.3], null, false);
  // 총열 두 개 + 탄띠 상자 + 방열판
  add(mount, G.cyl, steel, [0.05, 0.12, 0.44], [0.04, 0.62, 0.04], [Math.PI / 2, 0, 0]);
  add(mount, G.cylLow, paintDark, [0.05, 0.12, 0.72], [0.06, 0.12, 0.06], [Math.PI / 2, 0, 0], false);
  add(mount, G.box, paintDark, [-0.12, 0.06, 0.1], [0.12, 0.14, 0.18], null, false);
  add(mount, G.box, steel, [0.05, 0.2, 0.3], [0.06, 0.04, 0.3], null, false);
  // 방패판
  add(mount, G.box, paint, [0, 0.1, 0.24], [0.34, 0.02, 0.22], [0.5, 0, 0], false);

  // 예비 바퀴 · 연료통
  add(body, G.cyl, tire, [0, 0.1, -0.86], [0.22, 0.14, 0.22], [Math.PI / 2, 0, 0], false);
  add(body, G.cyl, paintDark, [0.46, 0.02, -0.6], [0.1, 0.3, 0.1], null, false);

  rig.height = 1.75;
}

/* 🎯 스나이퍼 — 위장 망토(길리 슈트) · 후드 · 스코프 달린 긴 저격소총 */
function buildSniper(g, m, rig) {
  const ghillie = mat(0x4a5a3a, { roughness: 0.95 });
  const ghillie2 = mat(0x36452c, { roughness: 0.95 });
  const strap = mat(0x2a2018, { roughness: 0.8 });
  const steel = mat(0x3a4048, { metalness: 0.6, roughness: 0.4 });
  const lens = new THREE.MeshBasicMaterial({ color: 0x9fe8ff });
  const skin = mat(0x8a6b4a, { roughness: 0.88 });
  rig.matList.push(ghillie, ghillie2, strap, steel, skin);

  const { body, head } = warriorBase(g, m, rig, {
    y: 0.98, legMat: ghillie2, bootMat: strap, torsoMat: ghillie,
    torso: [0.48, 0.6, 0.38], torsoY: 0.12, headMat: skin, legW: 0.19,
  });

  // 길리 슈트 — 온몸에 붙은 천 조각 (어깨·가슴·허리)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    add(body, G.box, i % 2 ? ghillie2 : ghillie,
      [Math.cos(a) * 0.26, 0.06 + Math.sin(a * 2) * 0.18, Math.sin(a) * 0.2],
      [0.16, 0.22, 0.05], [Math.sin(a) * 0.3, a, 0], false);
  }
  add(body, G.box, strap, [0, 0.14, 0.19], [0.42, 0.08, 0.06], [0, 0, 0.5], false);
  add(body, G.box, strap, [0, -0.16, 0.02], [0.52, 0.1, 0.4]);

  // 후드 + 얼굴 가리는 길리 천 + 눈
  add(head, G.sphere, skin, [0, 0.02, 0.02], [0.19, 0.19, 0.18]);
  add(head, G.coneLow, ghillie, [0, 0.2, -0.04], [0.28, 0.4, 0.28], [0.16, 0, 0]);
  add(head, G.box, ghillie2, [0, -0.08, 0.1], [0.3, 0.18, 0.14], null, false);
  add(head, G.box, ghillie, [0, 0.06, 0.18], [0.32, 0.09, 0.05], null, false);
  add(head, G.sphereLow, m.dark, [0.07, 0.06, 0.2], [0.025, 0.02, 0.015], null, false);
  add(head, G.sphereLow, m.dark, [-0.07, 0.06, 0.2], [0.025, 0.02, 0.015], null, false);
  for (let i = 0; i < 5; i++) {
    add(head, G.box, i % 2 ? ghillie2 : ghillie, [0, 0.34 - i * 0.05, -0.1 - i * 0.02], [0.1, 0.16, 0.03], [0.2 + i * 0.1, i, 0], false);
  }

  const arms = warriorArms(body, rig, { sleeve: ghillie, padMat: ghillie2, handMat: strap, len: 0.48 });

  // 양손으로 든 긴 저격소총 — 몸통에 고정해 늘 앞을 향하게 (개머리판 · 총몸 · 스코프 · 총열 · 소염기)
  const rifle = new THREE.Group();
  rifle.position.set(0.1, 0.32, 0.26);
  rifle.rotation.set(-0.12, 0, 0);
  rifle.userData.baseZ = rifle.position.z;
  body.add(rifle);
  rig.weaponNode = rifle;
  add(rifle, G.box, strap, [0, 0, -0.3], [0.1, 0.16, 0.44]);
  add(rifle, G.box, steel, [0, 0, 0.12], [0.09, 0.12, 0.52]);
  add(rifle, G.cyl, steel, [0, 0.01, 0.64], [0.032, 0.82, 0.032], [Math.PI / 2, 0, 0]);
  add(rifle, G.cylLow, steel, [0, 0.01, 1.06], [0.05, 0.14, 0.05], [Math.PI / 2, 0, 0], false);
  // 스코프
  add(rifle, G.cyl, steel, [0, 0.11, 0.1], [0.045, 0.34, 0.045], [Math.PI / 2, 0, 0], false);
  add(rifle, G.cyl, lens, [0, 0.11, 0.28], [0.04, 0.02, 0.04], [Math.PI / 2, 0, 0], false);
  add(rifle, G.box, strap, [0, -0.08, 0.0], [0.05, 0.14, 0.2], null, false);
  // 양각대
  for (const s of [-1, 1]) add(rifle, G.cyl, steel, [s * 0.06, -0.11, 0.68], [0.012, 0.26, 0.012], [0, 0, s * 0.35], false);
  // 양손을 소총에 얹는다
  const rifleArm = arms.find((a) => a.side > 0);
  rifleArm.sword = true;
  add(rifleArm.pivot, G.box, ghillie2, [0.02, -0.5, 0.24], [0.09, 0.1, 0.18], [0.4, 0, 0], false);
  const off = arms.find((a) => a.side < 0);
  add(off.pivot, G.box, ghillie2, [0.06, -0.55, 0.26], [0.09, 0.1, 0.18], [0.4, 0, 0], false);

  rig.height = 1.95;
  rig.upright = true;
}

const BUILDERS = {
  lion: buildLion, tiger: buildTiger, elephant: buildElephant, bear: buildBear,
  wolf: buildWolf, eagle: buildEagle, crocodile: buildCrocodile, rhino: buildRhino,
  fox: buildFox, gorilla: buildGorilla, cheetah: buildCheetah, boar: buildBoar,
  trex: buildTRex, spino: buildSpino, triceratops: buildTriceratops,
  raptor: buildRaptor, wyvern: buildWyvern, titan: buildTitan,
  zombie: buildZombie, skeleton: buildSkeleton, snake: buildSnake,
  hyena: buildHyena, drex: buildDRex,
  shark: buildShark, megalodon: buildMegalodon, mosasaurus: buildMosasaurus,
  leviathan: buildLeviathan, stone_golem: buildStoneGolem, dragon: buildDragon,
  golem_fire: buildElementalGolem, golem_water: buildElementalGolem, golem_grass: buildElementalGolem,
  golem_electric: buildElementalGolem, golem_ice: buildElementalGolem,
  goblin: buildGoblin,
  strong_chicken: buildStrongChicken, pigeon_god: buildPigeonGod, king_pig: buildKingPig, sans: buildSans,
  sans_p2: buildSans, sans_p3: buildSans,
  mammoth: buildMammoth, hydra: buildHydra, king_kong: buildKingKong, hero: buildHero,
  knight: buildKnight, last_knight: buildLastKnight, archer: buildArcher, ninja: buildNinja,
  samurai: buildSamurai, cowboy: buildCowboy, soldier: buildSoldier, gunslinger: buildGunslinger,
  healer: buildHealer, sniper: buildSniper, gun_truck: buildGunTruck, tank: buildTank,
  monster_crab: buildMonsterCrab, mutant_mantis: buildMutantMantis, admin: buildAdmin, hacker: buildHacker,
  landmine: buildLandmine, turret: buildTurret, tesla_coil: buildTeslaCoil,
  healing_totem: buildHealingTotem, spike_barricade: buildSpikeBarricade,
};

export const TEAM_TINTS = { blue: 0x3b7bff, red: 0xff4b3b, green: 0x35d47c, gold: 0xffbe3f };

// 유닛별 공격 모션 (입 물기 · 뿔/엄니 위로 · 주먹 휘두르기 · 급강하)
export const ATTACK_STYLE = {
  lion: 'bite', tiger: 'bite', wolf: 'bite', fox: 'bite', cheetah: 'bite',
  crocodile: 'bite', trex: 'bite', spino: 'bite', raptor: 'bite', snake: 'bite', hyena: 'bite',
  rhino: 'gore', triceratops: 'gore', boar: 'gore', elephant: 'gore',
  gorilla: 'smash', titan: 'smash', bear: 'smash',
  eagle: 'swoop', wyvern: 'swoop',
  zombie: 'claw', skeleton: 'slash', drex: 'combo',
  shark: 'bite', megalodon: 'bite', mosasaurus: 'bite', leviathan: 'bite',
  stone_golem: 'smash', dragon: 'swoop', goblin: 'slash',
  golem_fire: 'smash', golem_water: 'smash', golem_grass: 'smash',
  golem_electric: 'smash', golem_ice: 'smash',
  strong_chicken: 'bite', sans: 'claw', sans_p2: 'claw', sans_p3: 'claw',
  pigeon_god: 'bite', king_pig: 'gore',
  mammoth: 'gore', hydra: 'bite', king_kong: 'smash', hero: 'claw',
  knight: 'slash', last_knight: 'smash', archer: 'shoot', ninja: 'slash',
  samurai: 'slash', cowboy: 'shoot', soldier: 'shoot', gunslinger: 'shoot',
  healer: 'shoot', sniper: 'shoot', gun_truck: 'cannon', tank: 'cannon',
  monster_crab: 'smash', mutant_mantis: 'slash', admin: 'slash', hacker: 'shoot',
};

/* ─────────────────── 대량 난전용 초간단 모델 (드로우 콜 절약) ─────────────────── */

function buildSimple(g, m, rig) {
  const def = rig.def;
  const size = Math.max(0.8, def.size || 1);
  const long = def.cat === 'dino' ? 1.4 : 1.0;
  const body = new THREE.Group();
  body.position.y = 0.6 * size;
  g.add(body); rig.body = body; rig.bodyY = body.position.y;

  add(body, G.sphereLow, m.main, [0, 0, 0], [0.42 * size, 0.4 * size, 0.6 * size * long]);

  const head = new THREE.Group();
  head.position.set(0, 0.28 * size, 0.48 * size * long);
  body.add(head); rig.head = head;
  add(head, G.sphereLow, m.main, [0, 0, 0.06 * size], [0.26 * size, 0.23 * size, 0.26 * size]);
  add(head, G.coneLow, m.accent, [0, -0.03 * size, 0.26 * size], [0.13 * size, 0.24 * size, 0.11 * size], [Math.PI / 2, 0, 0], false);

  // 다리: 네 발은 앞/뒤 한 쌍씩, 두 발 공룡은 두 개
  rig.legs = [];
  const biped = def.cat === 'dino' && ['trex', 'spino', 'raptor', 'wyvern'].includes(def.id);
  if (biped) {
    [1, -1].forEach((side, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.22 * size, -0.02 * size, 0);
      body.add(pivot);
      add(pivot, G.leg, m.dark, [0, -0.29 * size, 0], [0.09 * size, 0.6 * size, 0.1 * size]);
      rig.legs.push({ pivot, phase: i * Math.PI, front: false, left: side > 0 });
    });
  } else {
    [1, -1].forEach((side, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, -0.02 * size, side * 0.36 * size);
      body.add(pivot);
      add(pivot, G.box, m.dark, [0, -0.3 * size, 0], [0.68 * size, 0.56 * size, 0.13 * size]);
      rig.legs.push({ pivot, phase: i * Math.PI, front: side > 0, left: false });
    });
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.04 * size, -0.5 * size * long);
  body.add(tail); rig.tail = tail;
  add(tail, G.cone, m.main, [0, 0, -0.28 * size], [0.15 * size, 0.7 * size * long, 0.13 * size], [-Math.PI / 2, 0, 0], false);

  if (def.airborne) {
    rig.wings = [];
    [1, -1].forEach((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.24 * size, 0.12 * size, 0);
      body.add(pivot);
      add(pivot, G.sphereLow, m.dark, [side * 0.5 * size, 0, -0.05 * size], [0.55 * size, 0.05 * size, 0.3 * size], null, false);
      rig.wings.push({ pivot, side });
    });
  }

  if (rig.weaponId && rig.weaponId !== 'none') {
    add(body, G.box, wmat('simple', 0x3a3f4a, { metalness: 0.5, roughness: 0.4 }), [0, 0.34 * size, -0.12 * size], [0.3 * size, 0.16 * size, 0.4 * size], null, false);
  }
  rig.height = 1.6 * size;
}

export function buildAnimalModel(def, team = 'blue', opts = {}) {
  const C = def.colors;
  const mats = {
    main: mat(C.main),
    dark: mat(C.dark),
    accent: mat(C.accent, { roughness: 0.62 }),
    belly: mat(C.belly),
    eye: mat(0x120d0a, { roughness: 0.3, metalness: 0.1 }),
  };
  const group = new THREE.Group();
  const rig = {
    group, def, mats, matList: Object.values(mats), t: Math.random() * 6,
    walk: Math.random() * 6, bodyY: 0.8, legs: [], wings: [], arms: [], parts: {},
    hurt: 0, attack: 0, skill: 0, deadT: -1, height: 1.3, recoil: 0,
    weaponId: opts.weapon || 'none', simple: !!opts.simple,
    style: ATTACK_STYLE[def.id] || 'bite', attackT: 0, attackHold: 0,
  };
  (opts.simple ? buildSimple : (BUILDERS[def.id] || buildLion))(group, mats, rig);

  // 발이 지면에 닿도록 몸통 높이를 보정한다 (다리 끝의 최저점 기준)
  group.updateMatrixWorld(true);
  let footY = Infinity;
  for (const leg of rig.legs || []) {
    const b = new THREE.Box3().setFromObject(leg.pivot);
    if (Number.isFinite(b.min.y)) footY = Math.min(footY, b.min.y);
  }
  if (Number.isFinite(footY) && Math.abs(footY) > 0.005) {
    rig.body.position.y -= footY;
    rig.bodyY -= footY;
  }

  group.updateMatrixWorld(true);
  const box0 = new THREE.Box3().setFromObject(group);
  rig.height = Math.max(0.6, box0.max.y - Math.min(0, box0.min.y));
  rig.headBaseZ = rig.head ? rig.head.position.z : 0;
  rig.headBaseY = rig.head ? rig.head.position.y : 0;

  const s = def.scale || 1;
  group.scale.setScalar(s);
  rig.height *= s;

  // 장착 무기
  attachWeapon(rig, opts.weapon || 'none');

  // 유닛이 아주 많을 때: 작은 장식 메시는 숨겨 드로우 콜을 줄인다
  if (opts.lowDetail) {
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingSphere?.();
      const rr = (o.geometry.boundingSphere?.radius || 0) * Math.max(o.scale.x, o.scale.y, o.scale.z);
      if (rr < 0.14) o.visible = false;
      o.castShadow = false;
    });
  }

  // 작은 디테일(눈·이빨·점박이)은 그림자 패스에서 제외 — 드로우 콜 절약
  group.traverse((o) => {
    if (!o.isMesh || !o.castShadow) return;
    o.geometry.computeBoundingSphere?.();
    const r = (o.geometry.boundingSphere?.radius || 0) * Math.max(o.scale.x, o.scale.y, o.scale.z);
    if (r < 0.22) o.castShadow = false;
  });

  // 팀 표식: 발밑 링
  const ringGeo = new THREE.RingGeometry(0.62, 0.82, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: TEAM_TINTS[team] || 0xffffff, transparent: true, opacity: 0.75,
    side: THREE.DoubleSide, depthWrite: false,
  });
  rig.team = team;
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.scale.setScalar(s * (def.id === 'elephant' ? 1.5 : 1));
  group.add(ring);
  rig.ring = ring;

  group.userData.rig = rig;
  return rig;
}

export function weaponMuzzleWorld(rig, out) {
  if (!rig.muzzle) return null;
  rig.muzzle.getWorldPosition(out);
  return out;
}

/* ───────────────────────────── 애니메이션 ───────────────────────────── */

export function animateRig(rig, s) {
  const { dt = 0.016, moving = false, speed = 0, attack = 0, skill = 0, hurt = 0, dead = false, air = false } = s;
  rig.t += dt;
  if (dead) {
    rig.deadT = rig.deadT < 0 ? 0 : rig.deadT + dt;
    const k = Math.min(1, rig.deadT / 0.9);
    rig.group.rotation.z = (rig.def.id === 'crocodile' ? 0.6 : 1.35) * easeOut(k);
    rig.group.position.y = -0.35 * k;
    const fade = Math.max(0, 1 - Math.max(0, rig.deadT - 1.6) / 1.2);
    rig.matList.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.35 + fade * 0.65;
    });
    if (rig.ring) rig.ring.material.opacity = 0.35 * fade;
    return;
  }
  rig.deadT = -1;
  rig.attack = Math.max(0, (rig.attack || 0) - dt * 4.2);
  rig.hurt = Math.max(0, (rig.hurt || 0) - dt * 3.4);
  rig.skill = Math.max(0, (rig.skill || 0) - dt * 2.2);
  if (rig.recoil > 0) {
    rig.recoil = Math.max(0, rig.recoil - dt * 5.5);
    if (rig.weaponNode) {
      const base = rig.weaponNode.userData.baseZ ?? rig.weaponNode.position.z;
      rig.weaponNode.position.z = base - rig.recoil * 0.14;
    }
  }

  const atk = rig.attack;
  const sk = rig.skill;
  const hurry = moving ? 1 : 0;
  rig.walk += dt * (3.2 + Math.min(6, speed) * 1.35) * hurry;

  // 몸통: 걷기 흔들림 + 공격 런지 + 스킬 자세
  const body = rig.body;
  if (body) {
    const bob = Math.sin(rig.walk * 2.1) * 0.035 * hurry + Math.sin(rig.t * 1.7) * 0.012;
    body.position.y = rig.bodyY + bob + atk * 0.05;
    body.position.z = atk * 0.2;
    body.rotation.x = -atk * 0.16 + sk * 0.12 + bob * 0.35;
    body.rotation.y = 0;
    body.rotation.z = Math.sin(rig.walk) * 0.03 * hurry;
    // 스킬 순간 살짝 커졌다 돌아온다
    const pulse = 1 + sk * 0.07;
    body.scale.set(pulse, pulse, pulse);
  }

  // 다리
  for (const leg of rig.legs || []) {
    const swing = Math.sin(rig.walk + leg.phase) * 0.5 * hurry;
    leg.pivot.rotation.x = swing + atk * 0.25 + Math.sin(rig.t * 2 + leg.phase) * 0.03;
    // 무릎이 있는 다리(사마귀)는 허벅지가 흔들려도 정강이가 곧게 서 있도록 상쇄한다
    if (leg.knee) leg.knee.rotation.x = -leg.pivot.rotation.x * 0.62;
  }

  // 꼬리
  if (rig.tail) {
    rig.tail.rotation.y = Math.sin(rig.t * 2.6) * 0.25;
    rig.tail.rotation.x = -sk * 0.3 + Math.sin(rig.t * 1.9) * 0.08;
  }
  if (rig.tailTip) rig.tailTip.rotation.x = Math.sin(rig.t * 3.1) * 0.2;

  // 머리
  if (rig.head) {
    rig.head.rotation.x = -atk * 0.35 + sk * 0.25 + Math.sin(rig.t * 1.5) * 0.03;
    rig.head.rotation.y = Math.sin(rig.t * 0.8) * 0.08;
    rig.head.position.z = rig.headBaseZ;
    rig.head.position.y = rig.headBaseY;
  }
  if (rig.jaw) rig.jaw.rotation.x = atk * 0.55 + sk * 0.35;

  // 원소 골렘 — 가슴 코어가 박동하고 스킬 순간 밝게 타오른다
  if (rig.core) {
    const beat = 1 + Math.sin(rig.t * 2.6) * 0.05 + sk * 0.3 + atk * 0.12;
    rig.core.scale.set(0.23 * beat, 0.23 * beat, 0.17 * beat);
    if (rig.coreGlow) rig.coreGlow.scale.set(0.13 * beat, 0.13 * beat, 0.1 * beat);
    if (rig.coreMat) rig.coreMat.emissiveIntensity = 0.9 + Math.sin(rig.t * 2.6) * 0.15 + sk * 1.1;
  }

  // 날개
  for (const w of rig.wings || []) {
    const flap = Math.sin(rig.t * 13) * 0.55;
    if (air) {
      w.pivot.rotation.z = w.side * (0.15 + flap);
      w.pivot.rotation.y = w.side * 0.15;
    } else {
      w.pivot.rotation.z = w.side * (1.32 + Math.sin(rig.t * 2) * 0.05);
      w.pivot.rotation.y = w.side * -0.75;
    }
  }

  // 팔 (고릴라)
  for (const a of rig.arms || []) {
    const swing = Math.sin(rig.walk + (a.side > 0 ? 0 : Math.PI)) * 0.35 * hurry;
    a.pivot.rotation.x = swing + atk * 0.9 + sk * -1.1;
    a.pivot.rotation.z = a.side * (sk * 0.4);
  }

  // 날개 펄럭임 (강하닭) — rig.wings 와 별개로 부드러운 대기 모션
  for (const w of rig.wingFlap || []) {
    w.pivot.rotation.z = w.side * (0.12 + Math.sin(rig.t * 2.3) * 0.07 + sk * 0.7);
    w.pivot.rotation.y = w.side * (0.1 + Math.sin(rig.t * 1.7) * 0.05);
  }
  // 등 뒤의 가스터 — 천천히 떠오르며 손이 흔들린다
  if (rig.ghost) {
    const gb = rig.ghostBaseY ?? rig.ghost.position.y;
    rig.ghost.position.y = gb + Math.sin(rig.t * 1.05) * 0.05;
    rig.ghost.rotation.z = Math.sin(rig.t * 0.72) * 0.012;
    if (rig.ghostHead) rig.ghostHead.rotation.z = Math.sin(rig.t * 0.88 + 1.2) * 0.035;
    for (const h of rig.ghostHands || []) {
      h.node.position.y = h.baseY + Math.sin(rig.t * 1.6 + h.phase) * 0.06;
      h.node.rotation.z = h.baseRotZ + Math.sin(rig.t * 1.25 + h.phase) * 0.07;
    }
  }
  // 발밑 황금 오라 (강하닭)
  if (rig.auraRing) {
    rig.auraRing.rotation.z += dt * 0.7;
    rig.auraRing.material.opacity = 0.18 + Math.sin(rig.t * 2.1) * 0.05 + sk * 0.22;
  }
  // 💻 해커 — 주변을 떠도는 네온 코드 큐브
  if (rig.floaters) {
    for (const f of rig.floaters) {
      f.node.position.y = f.baseY + Math.sin(rig.t * 1.7 + f.phase) * 0.07;
      f.node.rotation.y += dt * 0.85;
      f.node.rotation.x += dt * 0.35;
    }
  }
  // 👑 운영자 — 머리 위 ADMIN 홀로그램 링이 돌고 깜박인다
  if (rig.adminRing) {
    rig.adminRing.rotation.z += dt * 1.1;
    rig.adminRing.material.opacity = 0.4 + Math.sin(rig.t * 2.6) * 0.14 + sk * 0.3;
  }
  if (rig.adminRing2) {
    rig.adminRing2.rotation.z -= dt * 1.6;
    rig.adminRing2.material.opacity = 0.32 + Math.sin(rig.t * 3.1 + 1.2) * 0.12 + sk * 0.3;
  }
  // 🦀 꼬물크랩 — 눈자루가 좌우로 흔들린다
  if (rig.eyeStalks) {
    rig.eyeStalks.forEach((s, i) => {
      s.rotation.z = (i ? -1 : 1) * (0.18 + Math.sin(rig.t * 1.4 + i * 1.7) * 0.07);
      s.rotation.x = -0.32 + Math.sin(rig.t * 1.1 + i) * 0.05 + sk * 0.2;
    });
  }
  // 🕊️ 비둘기의 신 — 공중 부양 호흡 + 후광 맥동
  if (rig.hover && body) {
    body.position.y += 0.13 + Math.sin(rig.t * 1.05) * 0.06;
  }
  if (rig.halo) {
    const pulse = 0.42 + Math.sin(rig.t * 2.4) * 0.14 + sk * 0.35 + hurt * 0.15;
    rig.halo.material.opacity = Math.min(0.95, pulse);
    const hs = 1 + Math.sin(rig.t * 1.8) * 0.05 + sk * 0.12;
    rig.halo.scale.set(hs, hs, hs);
  }
  // 👑 킹돼지 — 망토가 바람에 펄럭이고 돌진할 때 뒤로 날린다
  if (rig.cape) {
    rig.cape.rotation.z = Math.sin(rig.t * 1.6) * 0.06;
    rig.cape.rotation.x = 0.05 + Math.sin(rig.t * 1.1) * 0.05 + sk * 0.28 + Math.min(0.22, (speed || 0) * 0.03);
  }
  // 빛나는 시안 눈 (샌즈)
  if (rig.eyeGlow) {
    const g2 = 0.9 + Math.sin(rig.t * 5.2) * 0.16 + sk * 0.7 + hurt * 0.2;
    rig.eyeGlow.scale.set(0.055 * g2, 0.07 * g2, 0.03 * g2);
  }
  // 전장 아이템 — 지뢰 점멸등 · 코일/크리스탈 발광
  if (rig.lamp) {
    rig.lamp.material.emissiveIntensity = 0.35 + Math.abs(Math.sin(rig.t * 4.2)) * 1.5;
  }
  if (rig.coilGlow) {
    rig.coilGlow.material.emissiveIntensity = Math.max(0.15, 0.45 + Math.sin(rig.t * 3.4) * 0.22 + sk * 0.9);
  }

  // 코 (코끼리)
  if (rig.trunk) {
    rig.trunk.rotation.x = Math.sin(rig.t * 1.3) * 0.12 + sk * -0.5 + atk * 0.2;
    rig.trunk.rotation.z = Math.sin(rig.t * 0.9) * 0.08;
  }
  if (rig.ears) {
    rig.ears.forEach((e, i) => { e.rotation.y = (i ? -1 : 1) * (0.4 + Math.sin(rig.t * 2.2) * 0.12 + sk * 0.4); });
  }

  /* ── 종족별 공격 모션 ── */
  let wind = 0;
  let hit = 0;
  if (rig.attackHold > 0) {
    rig.attackHold = Math.max(0, rig.attackHold - dt);
    rig.attackT += dt;
    const a = Math.min(1, rig.attackT / 0.44);
    wind = a < 0.42 ? a / 0.42 : Math.max(0, 1 - (a - 0.42) / 0.28);
    hit = a < 0.42 ? 0 : Math.sin(Math.min(1, (a - 0.42) / 0.58) * Math.PI);
    const style = rig.style === 'combo' ? (rig.comboMode || 'bite') : (rig.style || 'bite');

    if (style === 'bite') {
      // 입을 크게 벌렸다가 목표물을 물어뜯으며 앞으로 돌진
      if (rig.jaw) rig.jaw.rotation.x = wind * 1.2 + sk * 0.3;
      if (rig.head) {
        rig.head.rotation.x = -wind * 0.12 - hit * 0.6;
        rig.head.position.z = rig.headBaseZ + hit * 0.24;
      }
      if (body) body.position.z = hit * 0.32;
    } else if (style === 'gore') {
      // 머리(뿔·엄니·코)를 아래로 숙였다가 위로 받아올린다
      if (rig.head) {
        rig.head.rotation.x = wind * 0.55 - hit * 0.95;
        rig.head.position.y = rig.headBaseY + hit * 0.1;
      }
      if (body) body.rotation.x = wind * 0.2 - hit * 0.32;
      if (rig.trunk) rig.trunk.rotation.x = wind * 0.8 - hit * 1.25;
    } else if (style === 'smash') {
      // 양팔(앞발)을 크게 들어 내리치는 강타
      if (rig.arms && rig.arms.length) {
        for (const ar of rig.arms) {
          ar.pivot.rotation.x = -1.95 * wind + 0.95 * hit;
          ar.pivot.rotation.z = ar.side * (0.38 * wind - 0.08 * hit);
        }
      } else {
        for (const leg of rig.legs || []) {
          if (leg.front) leg.pivot.rotation.x = -1.35 * wind + 0.85 * hit;
        }
      }
      if (body) body.rotation.x = -0.14 * wind + 0.3 * hit;
      if (rig.head) rig.head.rotation.x = -0.25 * wind + 0.4 * hit;
      if (rig.swordPivot) {
        // 손목 — 대검을 내리칠 때 검끝이 땅을 파고들지 않게 손목으로 각을 받아 준다
        rig.swordPivot.rotation.x = (rig.swordPivotBase || 0) + rig.wristLift * Math.max(wind, hit);
      }
    } else if (style === 'swoop') {
      // 날개를 활짝 편 뒤 몸을 숙여 급강하 — 부리/발톱으로 낚아챈다
      for (const w of rig.wings || []) {
        w.pivot.rotation.z = w.side * (0.95 + wind * 0.55 - hit * 0.25);
        w.pivot.rotation.y = w.side * (-0.45 * wind + 0.15 * hit);
      }
      if (body) body.rotation.x = -0.45 * wind + 0.58 * hit;
      if (rig.head) rig.head.rotation.x = 0.38 * wind - 0.55 * hit;
      if (rig.jaw) rig.jaw.rotation.x = wind * 0.9;
      for (const leg of rig.legs || []) {
        if (leg.front) leg.pivot.rotation.x = -0.85 * wind + 0.5 * hit;
      }
    } else if (style === 'claw') {
      // 앞으로 뻗은 두 팔을 크게 휘저으며 할퀸다
      for (const ar of rig.arms || []) {
        ar.pivot.rotation.x = -0.9 * wind + 0.35 * hit;
        ar.pivot.rotation.z = ar.side * (0.25 + 0.6 * wind - 1.15 * hit);
      }
      if (body) body.rotation.y = 0.18 * wind - 0.22 * hit;
      if (rig.head) rig.head.rotation.x = -0.15 * wind + 0.25 * hit;
    } else if (style === 'slash') {
      // 뼈칼(낫)을 높이 든 뒤 사선으로 내리친다
      const swordArm = (rig.arms || []).find((a) => a.sword) || rig.arms?.[1] || rig.arms?.[0];
      if (rig.bothArms) {
        // 두 낫 앞다리를 함께 들어 앞으로 뻗어 내리치는 사마귀
        for (const ar of rig.arms || []) {
          ar.pivot.rotation.x = -1.0 * wind + 0.7 * hit;
          ar.pivot.rotation.z = ar.side * (0.35 * wind - 0.25 * hit);
        }
        for (const k of rig.foreKnees || []) k.node.rotation.x = k.base + 0.35 * wind - 1.15 * hit;
      } else if (swordArm) {
        swordArm.pivot.rotation.x = -2.0 * wind + (rig.slashDrop == null ? 1.0 : rig.slashDrop) * hit;
        swordArm.pivot.rotation.z = swordArm.side * (0.5 * wind - (rig.slashSwing == null ? 0.8 : rig.slashSwing) * hit);
      }
      if (body) body.rotation.y = 0.4 * wind - 0.5 * hit;
      if (rig.head) rig.head.rotation.x = -0.2 * wind + 0.35 * hit;
      if (rig.swordPivot) {
        // 손목 — 휘두를 때 검끝이 몸/땅을 파고들지 않게 손목으로 각을 받아 준다
        rig.swordPivot.rotation.x = (rig.swordPivotBase || 0) + rig.wristLift * Math.max(wind, hit);
      }
    } else if (style === 'shoot') {
      // 두 팔을 들어 조준했다가 반동으로 뒤로 젖힌다 (궁수 · 카우보이 · 군인 · 총잡이)
      for (const ar of rig.arms || []) {
        ar.pivot.rotation.x = -1.5 - 0.3 * wind + 0.5 * hit;
        ar.pivot.rotation.z = ar.side * (0.1 + 0.14 * wind - 0.06 * hit);
      }
      const swordArm = (rig.arms || []).find((a) => a.sword);
      if (swordArm) swordArm.pivot.rotation.x -= rig.recoil * 0.18;
      if (body) body.rotation.x = -0.05 * wind + 0.16 * hit;
      if (rig.head) rig.head.rotation.x = 0.08 * wind - 0.1 * hit;
    } else if (style === 'cannon') {
      // 차량 — 발사 순간 차체가 뒤로 젖히고 포탑/포신이 반동한다
      if (body) {
        body.rotation.x = wind * 0.14 - hit * 0.24;
        body.position.z = -hit * 0.14;
      }
      if (rig.barrel) {
        const bz = rig.barrel.userData.baseZ == null ? rig.barrel.position.z : rig.barrel.userData.baseZ;
        rig.barrel.position.z = bz - hit * 0.22;
        rig.barrel.rotation.x = -wind * 0.06 - hit * 0.1;
      }
      if (rig.head) rig.head.rotation.x = 0.08 * wind - 0.1 * hit;
    }
  }

  // 차량 포탑 반동은 발사 모션이 끝나면 원래 자리로 돌아온다
  if (rig.style === 'cannon' && rig.barrel && rig.barrel.userData.baseZ != null && rig.attackHold <= 0) {
    rig.barrel.position.z = rig.barrel.userData.baseZ;
    rig.barrel.rotation.x = 0;
  }
  // 검 손목도 공격 모션이 끝나면 원래 각도로 돌아온다
  if (rig.swordPivot && rig.attackHold <= 0) rig.swordPivot.rotation.x = rig.swordPivotBase || 0;
  if (rig.foreKnees && rig.attackHold <= 0) for (const k of rig.foreKnees) k.node.rotation.x = k.base;

  // 피격/스킬 발광 (큰 유닛은 발광을 줄여 본래 색이 살아 있게)
  const glow = (rig.hurt * 0.9 + sk * 0.35) * (rig.glowScale == null ? 1 : rig.glowScale);
  for (const m of rig.matList) {
    if (m === rig.mats.eye || !m.emissive) continue;
    if (glow > 0.02) {
      m.emissive.setHex(rig.hurt > sk ? 0xff4020 : 0xffd27a);
      m.emissiveIntensity = glow;
    } else if (m.emissiveIntensity) {
      m.emissiveIntensity = 0;
    }
  }
  if (rig.ring) {
    rig.ring.material.opacity = 0.35 + (dead ? 0 : 0.32) + sk * 0.3;
  }
}

function easeOut(k) { return 1 - Math.pow(1 - k, 3); }

export function triggerAttack(rig) {
  rig.attack = 1;
  rig.attackT = 0;
  rig.attackHold = 0.46;
  if (rig.style === 'combo') {
    rig.comboCount = (rig.comboCount || 0) + 1;
    rig.comboMode = rig.comboCount % 2 === 1 ? 'bite' : 'smash';
  }
  if (rig.weaponId && rig.weaponId !== 'none') rig.recoil = 1;
}
export function triggerShoot(rig) {
  rig.recoil = 1;
}
export function triggerSkill(rig) { rig.skill = 1; }
export function triggerHurt(rig) { rig.hurt = 1; }
