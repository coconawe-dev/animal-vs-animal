// 동물 vs 동물 — WebAudio 합성 효과음 (외부 오디오 파일 없음)
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.lastHit = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // 노이즈 버퍼 미리 만들기
      const len = this.ctx.sampleRate * 1.2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  }

  setEnabled(v) {
    this.enabled = v;
    if (this.master) this.master.gain.value = v ? 0.5 : 0;
  }

  get ok() { return this.enabled && this.ctx && this.ctx.state === 'running'; }

  noiseBurst({ dur = 0.18, freq = 900, q = 0.8, gain = 0.4, type = 'lowpass', sweep = null } = {}) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(60, sweep), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  tone({ freq = 220, freq2 = null, dur = 0.2, gain = 0.22, type = 'sine', delay = 0 } = {}) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  hit(heavy = false) {
    const now = performance.now();
    if (now - this.lastHit < 45) return;
    this.lastHit = now;
    this.noiseBurst({ dur: heavy ? 0.2 : 0.12, freq: heavy ? 520 : 1000, gain: heavy ? 0.55 : 0.3, sweep: 180 });
    this.tone({ freq: heavy ? 92 : 150, freq2: 60, dur: 0.14, gain: 0.32, type: 'triangle' });
  }

  crit() {
    this.noiseBurst({ dur: 0.22, freq: 2200, gain: 0.45, sweep: 400 });
    this.tone({ freq: 620, freq2: 240, dur: 0.18, gain: 0.25, type: 'square' });
  }

  whoosh() {
    this.noiseBurst({ dur: 0.3, freq: 380, q: 1.2, gain: 0.26, type: 'bandpass', sweep: 1600 });
  }

  roar() {
    this.tone({ freq: 130, freq2: 58, dur: 0.65, gain: 0.4, type: 'sawtooth' });
    this.tone({ freq: 196, freq2: 82, dur: 0.55, gain: 0.2, type: 'square' });
    this.noiseBurst({ dur: 0.5, freq: 700, gain: 0.24, sweep: 140 });
  }

  slam() {
    this.tone({ freq: 74, freq2: 34, dur: 0.42, gain: 0.5, type: 'sine' });
    this.noiseBurst({ dur: 0.35, freq: 260, gain: 0.42, sweep: 60 });
  }

  skill(kind) {
    if (kind === 'titanSlam' || kind === 'rockCrush' || kind === 'abyssVortex') return this.roar();
    if (kind === 'kongQuake') return this.roar();
    if (kind === 'fireNova') return this.golemFire();
    if (kind === 'tidalCrush') return this.golemWave();
    if (kind === 'vineGrasp') return this.golemVine();
    if (kind === 'chainStorm') return this.golemBolt();
    if (kind === 'frostStorm') return this.golemFrost();
    if (kind === 'tuskQuake') return this.slam();
    if (kind === 'tripleVenom') return this.venom();
    if (kind === 'heroPunch') return this.hero('power');
    if (kind === 'slam' || kind === 'quake') return this.slam();
    if (kind === 'charge' || kind === 'gore' || kind === 'gore2' || kind === 'hornCharge') return this.whoosh();
    if (kind === 'pounce' || kind === 'packPounce' || kind === 'sailSlash') return this.whoosh();
    if (kind === 'bloodFrenzy' || kind === 'deepBite' || kind === 'tidalJaw' || kind === 'sneakStrike') return this.whoosh();
    if (kind === 'flame' || kind === 'dragonBreath') return this.flame();
    if (kind === 'crunch') return this.boom();
    if (kind === 'gasterBlast') return this.laser();
    if (kind === 'featherStorm') return this.whoosh();
    if (kind === 'divineWing') return this.feather();
    if (kind === 'kingPig') return this.roar();
    if (kind === 'shieldCharge') return this.shieldBash();
    if (kind === 'lastGreatsword') return this.shockwave();
    if (kind === 'arrowVolley') return this.bow();
    if (kind === 'shadowSlash') return this.ninja();
    if (kind === 'iaiSlash') return this.blade();
    if (kind === 'sixShooter' || kind === 'dualFanFire') return this.revolver();
    if (kind === 'grenadeToss') return this.grenade();
    if (kind === 'healWave') return this.healWave();
    if (kind === 'crabCrush') return this.crabCrush();
    if (kind === 'mutantFlurry') return this.mantis();
    if (kind === 'adminCmd') return this.adminBan();
    if (kind === 'systemHack') return this.hack();
    if (kind === 'armorShell') return this.tankCannon();
    if (kind === 'gatlingStorm') return this.gatling();
    if (kind === 'precisionShot') return this.sniper();
    this.tone({ freq: 520, freq2: 900, dur: 0.16, gain: 0.2, type: 'triangle' });
    this.noiseBurst({ dur: 0.2, freq: 1600, gain: 0.18, sweep: 900 });
  }

  gun(kind) {
    const now = performance.now();
    if (now - (this.lastGun || 0) < 55) return;
    this.lastGun = now;
    if (kind === 'laser') return this.laser();
    if (kind === 'rocket') return this.boom();
    if (kind === 'arrow') return this.bow();
    if (kind === 'grenade') return this.grenade();
    if (kind === 'light') {
      this.tone({ freq: 880, freq2: 1320, dur: 0.1, gain: 0.09, type: 'sine' });
      return;
    }
    if (kind === 'holo') {
      this.tone({ freq: 620, freq2: 940, dur: 0.09, gain: 0.1, type: 'triangle' });
      return;
    }
    if (kind === 'code') {
      this.tone({ freq: 1500, freq2: 900, dur: 0.06, gain: 0.08, type: 'square' });
      return;
    }
    if (kind === 'shell') return this.tankCannon();
    this.noiseBurst({ dur: 0.06, freq: 2600, q: 1.4, gain: 0.16, type: 'bandpass', sweep: 1200 });
    this.tone({ freq: 320, freq2: 160, dur: 0.05, gain: 0.1, type: 'square' });
  }

  /* ── 전사 8종 ── */

  // 🏹 활시위 — 튕기는 저음 + 짧은 바람소리
  bow() {
    const now = performance.now();
    if (now - (this.lastBow || 0) < 60) return;
    this.lastBow = now;
    this.tone({ freq: 260, freq2: 120, dur: 0.12, gain: 0.16, type: 'triangle' });
    this.noiseBurst({ dur: 0.14, freq: 1800, q: 1.6, gain: 0.12, type: 'bandpass', sweep: 700 });
  }

  // 🤠 리볼버 연사 — 짧고 탁탁 튀는 총성
  revolver() {
    const now = performance.now();
    if (now - (this.lastRevolver || 0) < 50) return;
    this.lastRevolver = now;
    this.noiseBurst({ dur: 0.09, freq: 2000, q: 1.1, gain: 0.22, type: 'bandpass', sweep: 500 });
    this.tone({ freq: 220, freq2: 90, dur: 0.07, gain: 0.14, type: 'square' });
  }

  // 🪖 수류탄 — 안전핀 톡 + (착탄은 폭발음이 따로 난다)
  grenade() {
    const now = performance.now();
    if (now - (this.lastGrenade || 0) < 120) return;
    this.lastGrenade = now;
    this.tone({ freq: 1400, freq2: 900, dur: 0.07, gain: 0.12, type: 'square' });
    this.noiseBurst({ dur: 0.2, freq: 900, q: 0.9, gain: 0.12, type: 'bandpass', sweep: 1600 });
  }

  // ⚔️ 금속 칼날 — 날카로운 쨍
  blade() {
    const now = performance.now();
    if (now - (this.lastBlade || 0) < 60) return;
    this.lastBlade = now;
    this.noiseBurst({ dur: 0.22, freq: 3600, q: 1.6, gain: 0.24, type: 'highpass', sweep: 900 });
    this.tone({ freq: 1200, freq2: 420, dur: 0.16, gain: 0.16, type: 'triangle' });
  }

  // 🥷 그림자 일섬 — 스치는 바람 + 낮은 웅
  ninja() {
    const now = performance.now();
    if (now - (this.lastNinja || 0) < 60) return;
    this.lastNinja = now;
    this.noiseBurst({ dur: 0.26, freq: 700, q: 1.4, gain: 0.2, type: 'bandpass', sweep: 2400 });
    this.tone({ freq: 320, freq2: 120, dur: 0.2, gain: 0.14, type: 'sawtooth' });
  }

  // 🛡️ 방패 돌격 — 방패 강타음
  shieldBash() {
    this.clang();
    this.noiseBurst({ dur: 0.24, freq: 420, gain: 0.32, sweep: 120 });
    this.tone({ freq: 110, freq2: 60, dur: 0.22, gain: 0.28, type: 'sine' });
  }

  // ⚔️ 최후의 대검 — 낮게 깔리는 황금 충격파
  shockwave() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastBoom || 0) < 90) return;
    this.lastBoom = now;
    this.tone({ freq: 90, freq2: 26, dur: 0.7, gain: 0.5, type: 'sine' });
    this.noiseBurst({ dur: 0.6, freq: 700, q: 0.7, gain: 0.4, type: 'lowpass', sweep: 80 });
    this.tone({ freq: 620, freq2: 180, dur: 0.34, gain: 0.18, type: 'triangle' });
  }

  /* ── 신규 8종 ── */

  // 💚 치유의 파동 — 부드럽게 올라가는 종소리
  healWave() {
    this.tone({ freq: 520, freq2: 1040, dur: 0.5, gain: 0.16, type: 'sine' });
    this.tone({ freq: 780, freq2: 1560, dur: 0.45, gain: 0.1, type: 'sine', delay: 0.06 });
    this.noiseBurst({ dur: 0.4, freq: 2600, q: 0.8, gain: 0.08, type: 'bandpass', sweep: 3800 });
  }

  // 🦀 거대 집게 분쇄 — 묵직한 분질음 + 금속 파열
  crabCrush() {
    this.clang();
    this.noiseBurst({ dur: 0.3, freq: 520, q: 0.8, gain: 0.34, sweep: 110 });
    this.tone({ freq: 120, freq2: 48, dur: 0.36, gain: 0.32, type: 'square' });
  }

  // 🦗 돌연변이 난무 — 빠른 날카로운 연속 베기
  mantis() {
    const now = performance.now();
    if (now - (this.lastMantis || 0) < 50) return;
    this.lastMantis = now;
    for (let i = 0; i < 4; i++) {
      this.noiseBurst({ dur: 0.09, freq: 3200 + i * 400, q: 1.6, gain: 0.12, type: 'highpass', sweep: 1200 });
    }
    this.tone({ freq: 420, freq2: 180, dur: 0.18, gain: 0.12, type: 'sawtooth' });
  }

  // 👑 강제 제재 — 하늘에서 내리꿉는 번개
  adminBan() {
    this.noiseBurst({ dur: 0.28, freq: 4200, q: 1.0, gain: 0.26, type: 'bandpass', sweep: 400 });
    this.tone({ freq: 1600, freq2: 70, dur: 0.32, gain: 0.24, type: 'sawtooth' });
    this.tone({ freq: 70, freq2: 30, dur: 0.4, gain: 0.3, type: 'sine', delay: 0.04 });
  }

  // 👑 시스템 버프 — 올라가는 디지털 차임
  adminBuff() {
    [660, 880, 1180].forEach((f, i) => this.tone({ freq: f, dur: 0.16, gain: 0.13, type: 'triangle', delay: i * 0.05 }));
  }

  // 👑 데이터 삭제 — 짧고 날카로운 디지털 소거음
  adminDelete() {
    this.laser();
    this.tone({ freq: 1800, freq2: 120, dur: 0.28, gain: 0.2, type: 'square' });
  }

  // 💻 시스템 해킹 — 데이터가 튀는 전자음
  hack() {
    const now = performance.now();
    if (now - (this.lastHack || 0) < 60) return;
    this.lastHack = now;
    for (let i = 0; i < 5; i++) {
      this.tone({ freq: 900 + Math.random() * 1500, dur: 0.05, gain: 0.09, type: 'square', delay: i * 0.035 });
    }
    this.noiseBurst({ dur: 0.2, freq: 3200, q: 1.2, gain: 0.12, type: 'bandpass', sweep: 900 });
  }

  // 🛡️ 탱크 주포 — 깊고 긴 포성 + 포신 반동
  tankCannon() {
    this.tone({ freq: 76, freq2: 24, dur: 0.75, gain: 0.55, type: 'sine' });
    this.noiseBurst({ dur: 0.7, freq: 620, q: 0.6, gain: 0.45, type: 'lowpass', sweep: 70 });
    this.noiseBurst({ dur: 0.16, freq: 2600, q: 1.1, gain: 0.2, type: 'bandpass', sweep: 700 });
  }

  // 🚙 따발총 난사 — 빠른 경기관춍 연사
  gatling() {
    const now = performance.now();
    if (now - (this.lastGatling || 0) < 45) return;
    this.lastGatling = now;
    this.noiseBurst({ dur: 0.05, freq: 3200, q: 1.5, gain: 0.16, type: 'bandpass', sweep: 1400 });
    this.tone({ freq: 260, freq2: 140, dur: 0.045, gain: 0.1, type: 'square' });
  }

  // 🎯 정밀 저격 — 짧고 날카로운 탄음 + 공기 갈라짐
  sniper() {
    this.tone({ freq: 1400, freq2: 180, dur: 0.18, gain: 0.24, type: 'square' });
    this.noiseBurst({ dur: 0.12, freq: 5200, q: 1.8, gain: 0.18, type: 'highpass', sweep: 1600 });
    this.noiseBurst({ dur: 0.3, freq: 700, q: 0.8, gain: 0.12, type: 'bandpass', sweep: 2400 });
  }

  gaster() {
    this.laser();
    this.tone({ freq: 96, freq2: 42, dur: 0.6, gain: 0.32, type: 'sawtooth' });
    this.noiseBurst({ dur: 0.45, freq: 2200, q: 1.1, gain: 0.22, type: 'bandpass', sweep: 400 });
  }

  bones() {
    const now = performance.now();
    if (now - (this.lastBone || 0) < 70) return;
    this.lastBone = now;
    this.noiseBurst({ dur: 0.06, freq: 1900, q: 1.6, gain: 0.13, type: 'bandpass', sweep: 900 });
    this.tone({ freq: 280, freq2: 190, dur: 0.05, gain: 0.08, type: 'square' });
  }

  blink() {
    this.tone({ freq: 820, freq2: 2400, dur: 0.14, gain: 0.14, type: 'sine' });
    this.noiseBurst({ dur: 0.16, freq: 2600, q: 1.4, gain: 0.1, type: 'bandpass', sweep: 1400 });
  }

  feather() {
    this.noiseBurst({ dur: 0.32, freq: 900, q: 0.7, gain: 0.1, type: 'bandpass', sweep: 320 });
  }

  // 가스터손 — 하늘에서 내려찍는 거대한 손
  gasterHand() {
    this.boom();
    this.tone({ freq: 68, freq2: 28, dur: 0.55, gain: 0.46, type: 'sine' });
    this.noiseBurst({ dur: 0.4, freq: 700, q: 0.8, gain: 0.3, sweep: 90 });
    this.tone({ freq: 320, freq2: 120, dur: 0.22, gain: 0.14, type: 'sawtooth' });
  }

  // 불미스러운 공격 — 발랄한 삐- 소리
  rude() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastRude || 0) < 70) return;
    this.lastRude = now;
    this.tone({ freq: 660, freq2: 990, dur: 0.1, gain: 0.16, type: 'square' });
    this.tone({ freq: 990, freq2: 1320, dur: 0.08, gain: 0.1, type: 'square', delay: 0.07 });
    this.noiseBurst({ dur: 0.14, freq: 2200, q: 1.2, gain: 0.1, type: 'bandpass', sweep: 900 });
  }

  // 히드라 맹독 브레스
  venom() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastVenom || 0) < 90) return;
    this.lastVenom = now;
    this.noiseBurst({ dur: 0.5, freq: 1400, q: 0.6, gain: 0.24, type: 'lowpass', sweep: 260 });
    this.tone({ freq: 180, freq2: 92, dur: 0.4, gain: 0.16, type: 'sawtooth' });
  }

  // ── 원소 골렘 5종 ──
  // 🔥 화염 폭발 — 낮게 갈라지는 대형 폭발과 타닥거림
  golemFire() {
    if (!this.ok) return;
    if (performance.now() - (this.lastBoom || 0) < 70) return;
    this.tone({ freq: 130, freq2: 38, dur: 0.5, gain: 0.46, type: 'sine' });
    this.noiseBurst({ dur: 0.55, freq: 900, q: 0.6, gain: 0.4, type: 'lowpass', sweep: 160 });
    this.noiseBurst({ dur: 0.3, freq: 2600, q: 1.2, gain: 0.16, type: 'bandpass', sweep: 700 });
  }

  // 💧 해일 강타 — 밀려오는 물결 소리
  golemWave() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastWave || 0) < 90) return;
    this.lastWave = now;
    this.noiseBurst({ dur: 0.7, freq: 520, q: 0.5, gain: 0.34, type: 'lowpass', sweep: 180 });
    this.tone({ freq: 160, freq2: 60, dur: 0.55, gain: 0.24, type: 'sine' });
    this.tone({ freq: 720, freq2: 240, dur: 0.3, gain: 0.1, type: 'triangle' });
  }

  // 🌿 덩굴 속박 — 바스락거리는 줄기와 맑은 회복음
  golemVine() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastVine || 0) < 90) return;
    this.lastVine = now;
    this.noiseBurst({ dur: 0.4, freq: 1100, q: 0.9, gain: 0.26, type: 'bandpass', sweep: 320 });
    this.tone({ freq: 220, freq2: 140, dur: 0.3, gain: 0.2, type: 'triangle' });
    this.tone({ freq: 660, freq2: 990, dur: 0.34, gain: 0.1, type: 'sine', delay: 0.08 });
  }

  // ⚡ 연쇄 감전 — 지글거리는 전기와 천둥
  golemBolt() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastTesla || 0) < 70) return;
    this.lastTesla = now;
    this.noiseBurst({ dur: 0.22, freq: 4200, q: 1.7, gain: 0.22, type: 'highpass', sweep: 1400 });
    this.tone({ freq: 1800, freq2: 320, dur: 0.2, gain: 0.18, type: 'square' });
    this.tone({ freq: 96, freq2: 44, dur: 0.34, gain: 0.26, type: 'sawtooth' });
  }

  // ❄️ 서리 폭풍 — 유리처럼 얼어붙는 소리
  golemFrost() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastFrost || 0) < 90) return;
    this.lastFrost = now;
    this.noiseBurst({ dur: 0.45, freq: 3200, q: 1.1, gain: 0.2, type: 'highpass', sweep: 900 });
    this.tone({ freq: 1200, freq2: 380, dur: 0.28, gain: 0.14, type: 'triangle' });
    this.noiseBurst({ dur: 0.5, freq: 320, q: 0.5, gain: 0.24, type: 'lowpass', sweep: 120 });
  }

  // 킹콩 가슴 두드리기
  chest() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastChest || 0) < 60) return;
    this.lastChest = now;
    this.tone({ freq: 110, freq2: 70, dur: 0.16, gain: 0.34, type: 'sine' });
    this.noiseBurst({ dur: 0.16, freq: 320, gain: 0.26, sweep: 120 });
  }

  // 영웅 펀치 3종
  hero(style = 'power') {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastHero || 0) < 55) return;
    this.lastHero = now;
    if (style === 'rapid') {
      this.noiseBurst({ dur: 0.07, freq: 2400, q: 1.3, gain: 0.16, type: 'bandpass', sweep: 1400 });
      this.tone({ freq: 420, freq2: 260, dur: 0.06, gain: 0.1, type: 'square' });
      return;
    }
    if (style === 'uppercut') {
      this.noiseBurst({ dur: 0.22, freq: 900, q: 0.9, gain: 0.34, type: 'bandpass', sweep: 2600 });
      this.tone({ freq: 260, freq2: 760, dur: 0.24, gain: 0.22, type: 'triangle' });
      return;
    }
    this.noiseBurst({ dur: 0.26, freq: 700, q: 0.8, gain: 0.44, sweep: 140 });
    this.tone({ freq: 120, freq2: 48, dur: 0.3, gain: 0.4, type: 'sine' });
  }

  // 전장 아이템 — 테슬라 연쇄 번개
  tesla() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastTesla || 0) < 80) return;
    this.lastTesla = now;
    this.noiseBurst({ dur: 0.16, freq: 3600, q: 1.6, gain: 0.2, type: 'highpass', sweep: 1200 });
    this.tone({ freq: 1600, freq2: 420, dur: 0.18, gain: 0.16, type: 'square' });
    this.tone({ freq: 240, freq2: 90, dur: 0.24, gain: 0.14, type: 'sawtooth' });
  }

  // 전장 아이템 — 치유 파동
  heal() {
    if (!this.ok) return;
    const now = performance.now();
    if (now - (this.lastHeal || 0) < 140) return;
    this.lastHeal = now;
    this.tone({ freq: 660, freq2: 990, dur: 0.3, gain: 0.13, type: 'sine' });
    this.tone({ freq: 990, freq2: 1320, dur: 0.26, gain: 0.09, type: 'sine', delay: 0.07 });
  }

  laser() {
    if (!this.ok) return;    if (performance.now() - (this.lastLaser || 0) < 90) return;
    this.lastLaser = performance.now();
    this.tone({ freq: 1400, freq2: 260, dur: 0.22, gain: 0.2, type: 'sawtooth' });
    this.noiseBurst({ dur: 0.16, freq: 3200, gain: 0.14, type: 'highpass', sweep: 800 });
  }

  boom() {
    if (!this.ok) return;
    if (performance.now() - (this.lastBoom || 0) < 70) return;
    this.lastBoom = performance.now();
    this.tone({ freq: 120, freq2: 34, dur: 0.5, gain: 0.5, type: 'sine' });
    this.noiseBurst({ dur: 0.45, freq: 480, gain: 0.45, sweep: 60 });
  }

  flame() {
    this.noiseBurst({ dur: 0.4, freq: 1200, q: 0.6, gain: 0.3, type: 'lowpass', sweep: 200 });
  }

  clang() {
    this.tone({ freq: 1800, freq2: 900, dur: 0.1, gain: 0.16, type: 'triangle' });
    this.noiseBurst({ dur: 0.1, freq: 4200, gain: 0.14, type: 'highpass', sweep: 2000 });
  }

  death() {
    this.tone({ freq: 260, freq2: 70, dur: 0.5, gain: 0.3, type: 'sawtooth' });
    this.noiseBurst({ dur: 0.3, freq: 500, gain: 0.25, sweep: 90 });
  }

  ui() { this.tone({ freq: 880, freq2: 1180, dur: 0.07, gain: 0.12, type: 'sine' }); }

  victory() {
    [523, 659, 784, 1046].forEach((f, i) => {
      this.tone({ freq: f, dur: 0.5, gain: 0.2, type: 'triangle', delay: i * 0.11 });
    });
    this.tone({ freq: 261, dur: 1.0, gain: 0.14, type: 'sine', delay: 0.44 });
  }
}
