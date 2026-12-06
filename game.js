/* ============================================================
   삼국지 일기토 · Three Kingdoms Duel
   A single-page HTML5 duel game. No external dependencies.
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- helpers ---------------- */
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.prototype.slice.call((el || document).querySelectorAll(s));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const nf = (n) => Math.round(n).toLocaleString('en-US');

  /* ---------------- language ---------------- */
  let LANG = 'ko';
  const L = (ko, en) => (LANG === 'ko' ? ko : en);

  const I18N = {
    logoSub: { ko: '일기토', en: 'Duel' },
    tagline: { ko: '한 자루 칼, 한 번의 숨. 천하제일을 가린다.', en: 'One blade. One breath. Only one walks away.' },
    modeTournament: { ko: '천하제일 무투회', en: 'Grand Tournament' },
    modeTournamentSub: { ko: '여덟 강자를 연파하라', en: 'Defeat eight champions in a row' },
    modeEndless: { ko: '무한 연전', en: 'Endless Duel' },
    modeEndlessSub: { ko: '쓰러질 때까지 연승을 쌓아라', en: 'Survive as long as you can' },
    howTo: { ko: '조작법 · 상성 안내', en: 'How to Play' },
    bestStreak: { ko: '최고 연승', en: 'Best streak' },
    clears: { ko: '무투회 제패', en: 'Tournament clears' },
    bestRounds: { ko: '최단 결투', en: 'Fastest win' },
    back: { ko: '뒤로', en: 'Back' },
    chooseWarrior: { ko: '장수를 선택하라', en: 'Choose your warrior' },
    detailEmpty: { ko: '장수를 고르면 무력과 필살기가 나타난다', en: 'Pick a warrior to see their stats and ultimate' },
    enterArena: { ko: '출전', en: 'Enter the arena' },
    attack: { ko: '공격', en: 'Attack' },
    heavy: { ko: '강공', en: 'Heavy' },
    guard: { ko: '방어', en: 'Guard' },
    tactic: { ko: '계략', en: 'Tactic' },
    cost60: { ko: '기력 60', en: '60 KI' },
    cost100: { ko: '기력 100', en: '100 KI' },
    ultimate: { ko: '필살기', en: 'Ultimate' },
    qteHint: { ko: '금색 구간에서 Space · 클릭 · 터치', en: 'Press Space / tap inside the gold zone' },
    close: { ko: '닫기', en: 'Close' },
    quit: { ko: '그만두기', en: 'Leave' },
  };

  function t(key) {
    const e = I18N[key];
    return e ? e[LANG] || e.ko : key;
  }

  function applyI18n() {
    $$('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      const v = t(k);
      if (v) el.textContent = v;
    });
    document.documentElement.lang = LANG;
  }

  /* ---------------- audio ---------------- */
  const Sound = {
    ctx: null, master: null, noiseBuf: null, on: true, bgmTimer: null, bgmStep: 0, drone: null,
    init() {
      if (this.ctx) { this.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.on ? 0.5 : 0;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.droneStart();
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    setOn(v) {
      this.on = v;
      if (this.master) this.master.gain.setTargetAtTime(v ? 0.5 : 0, this.ctx.currentTime, 0.05);
      if (v) { this.init(); this.bgmStart(); }
    },
    tone(freq, dur, gain, type, slideTo, delay) {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.03);
    },
    noise(dur, gain, from, to, q, type, delay) {
      if (!this.ctx || !this.noiseBuf) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = type || 'bandpass'; f.Q.value = q || 1;
      f.frequency.setValueAtTime(from, t0);
      f.frequency.exponentialRampToValueAtTime(Math.max(60, to), t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t0); s.stop(t0 + dur + 0.03);
    },
    click() { this.tone(680, 0.05, 0.05, 'triangle'); },
    slash() { this.noise(0.2, 0.28, 5200, 500, 1.4); this.tone(920, 0.12, 0.05, 'sawtooth', 240); },
    clash() { this.noise(0.09, 0.3, 9000, 2400, 2.5); this.tone(2400, 0.12, 0.09, 'square', 1500); this.tone(3700, 0.08, 0.05, 'sine'); },
    impact() { this.tone(120, 0.3, 0.55, 'sine', 42); this.noise(0.14, 0.3, 1400, 180, 0.8, 'lowpass'); },
    crit() { this.impact(); this.tone(1900, 0.22, 0.07, 'triangle', 2600, 0.01); this.noise(0.3, 0.2, 7000, 1200, 1.2, 'bandpass', 0.02); },
    guard() { this.tone(1250, 0.1, 0.1, 'square', 900); this.noise(0.08, 0.18, 5000, 2000, 3); },
    parry() { this.tone(1600, 0.5, 0.1, 'sine', 1550); this.tone(2400, 0.38, 0.07, 'sine'); this.noise(0.1, 0.2, 8000, 4000, 2); },
    skill() { this.noise(0.5, 0.22, 300, 6000, 1.2, 'bandpass'); this.tone(60, 0.9, 0.5, 'sine', 40, 0.1); this.tone(300, 0.6, 0.06, 'sawtooth', 900, 0.05); },
    energy() { this.tone(880, 0.5, 0.05, 'sine'); this.tone(1320, 0.5, 0.04, 'sine', null, 0.06); },
    win() { const n = [293.66, 349.23, 440, 587.33, 880]; n.forEach((f, i) => this.tone(f, 0.9, 0.1, 'triangle', null, i * 0.13)); this.tone(146.8, 1.4, 0.12, 'sine', null, 0.1); },
    lose() { [220, 196, 174.6, 146.8].forEach((f, i) => this.tone(f, 0.9, 0.09, 'sawtooth', null, i * 0.18)); },
    drum() { this.tone(92, 0.32, 0.3, 'sine', 46); this.noise(0.12, 0.16, 380, 90, 0.7, 'lowpass'); },
    droneStart() {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = 73.42;
      g.gain.value = 0.018;
      o.connect(g); g.connect(this.master); o.start();
      this.drone = o;
    },
    bgmStart() {
      if (!this.ctx || this.bgmTimer || !this.on) return;
      this.bgmTimer = setInterval(() => this.bgmTick(), 760);
    },
    bgmTick() {
      if (!this.on || !this.ctx) return;
      const s = this.bgmStep++;
      if (s % 4 === 0) this.drum();
      if (s % 4 === 2) this.tone(70, 0.2, 0.08, 'sine', 50);
      const scale = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66];
      if (Math.random() < 0.62) {
        const f = pick(scale) * (Math.random() < 0.22 ? 2 : 1);
        this.tone(f, 1.6, 0.035, 'triangle', null, 0.02);
      }
    },
  };

  /* ---------------- particles ---------------- */
  const FX = {
    cv: null, ctx: null, w: 0, h: 0, dpr: 1, parts: [], last: 0, emberAt: 0,
    init() {
      this.cv = $('#fx'); this.ctx = this.cv.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
      requestAnimationFrame((t) => this.loop(t));
    },
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth; this.h = window.innerHeight;
      this.cv.width = Math.floor(this.w * this.dpr);
      this.cv.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    },
    add(p) { if (this.parts.length < 500) this.parts.push(p); },
    spark(x, y, color, n, speed, angle, spread) {
      for (let i = 0; i < n; i++) {
        const a = (angle || 0) + rnd(-(spread || Math.PI), spread || Math.PI);
        const v = rnd(speed * 0.35, speed || 420);
        this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.3, 0.75), max: 0.75, size: rnd(1.2, 2.8), color: color || '#ffd27a', type: 'spark', g: 700 });
      }
    },
    burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, Math.PI * 2), v = rnd(60, 260);
        this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rnd(0.5, 1.1), max: 1.1, size: rnd(1.5, 4), color: color || '#ffb27a', type: 'dot', g: 320 });
      }
    },
    slash(x, y, color, angle) {
      this.add({ x, y, life: 0.22, max: 0.22, color: color || '#fff3cf', type: 'slash', angle: angle == null ? rnd(-0.9, -0.4) : angle, size: 150 });
    },
    ring(x, y, color) {
      this.add({ x, y, life: 0.45, max: 0.45, color: color || '#9fd2ff', type: 'ring', size: 12 });
    },
    ember() {
      this.add({ x: rnd(0, this.w), y: this.h + 8, vx: rnd(-12, 12), vy: rnd(-34, -14), life: rnd(4, 8), max: 8, size: rnd(0.8, 2), color: '#e8a45a', type: 'ember' });
    },
    loop(t) {
      const dt = Math.min(0.05, (t - (this.last || t)) / 1000); this.last = t;
      const c = this.ctx;
      c.clearRect(0, 0, this.w, this.h);
      const battle = $('#screen-battle').classList.contains('active');
      if (battle && t - this.emberAt > 190) { this.emberAt = t; if (Math.random() < 0.7) this.ember(); }
      c.globalCompositeOperation = 'lighter';
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life -= dt;
        if (p.life <= 0) { this.parts.splice(i, 1); continue; }
        const k = p.life / p.max;
        if (p.type === 'slash') {
          const prog = 1 - k;
          c.save(); c.translate(p.x, p.y); c.rotate(p.angle);
          c.globalAlpha = Math.sin(k * Math.PI) * 0.95;
          c.strokeStyle = p.color; c.lineWidth = 2 + 7 * k;
          c.shadowColor = p.color; c.shadowBlur = 18;
          const r = p.size * (0.5 + prog * 0.9);
          c.beginPath(); c.arc(0, 0, r, -0.9, 0.7); c.stroke();
          c.restore(); continue;
        }
        if (p.type === 'ring') {
          c.save(); c.globalAlpha = k * 0.9; c.strokeStyle = p.color; c.lineWidth = 2;
          c.beginPath(); c.arc(p.x, p.y, p.size + (1 - k) * 90, 0, Math.PI * 2); c.stroke(); c.restore(); continue;
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.type === 'spark') { p.vy += (p.g || 700) * dt; p.vx *= 0.985; p.vy *= 0.985; }
        if (p.type === 'dot') { p.vy += (p.g || 300) * dt; }
        if (p.type === 'ember') { p.vx += Math.sin((t / 900) + p.x) * 4 * dt; }
        c.globalAlpha = Math.min(1, k * (p.type === 'ember' ? 0.5 : 1));
        c.fillStyle = p.color;
        if (p.type === 'spark') {
          c.strokeStyle = p.color; c.lineWidth = p.size * 0.8;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); c.stroke();
        } else {
          c.beginPath(); c.arc(p.x, p.y, p.size * (0.6 + k * 0.6), 0, Math.PI * 2); c.fill();
        }
      }
      c.globalCompositeOperation = 'source-over';
      requestAnimationFrame((tt) => this.loop(tt));
    },
  };

  /* ---------------- characters ---------------- */
  const RAW = {
    guan_yu: {
      id: 'guan_yu', name: { ko: '관우', en: 'Guan Yu' }, title: { ko: '미염공', en: 'Lord of the Long Beard' },
      img: 'assets/guan-yu.webp', hp: 1020, atk: 88, def: 74, spd: 60, int: 72, ai: 'stalwart',
      quote: { ko: '청룡언월도 앞에서 물러서라.', en: 'Stand aside, or face the Green Dragon.' },
      skill: { name: { ko: '청룡언월참', en: 'Green Dragon Slash' }, hits: 1, mult: 3.15, pierce: 0.35, effect: 'burn',
        desc: { ko: '언월도를 크게 휘둘러 강력한 일격을 날리고, 상대의 기력을 35 태운다.', en: 'A sweeping crescent strike that burns 35 of the enemy\'s KI.' } },
    },
    lv_bu: {
      id: 'lv_bu', name: { ko: '여포', en: 'Lü Bu' }, title: { ko: '인중여포', en: 'Peerless Under Heaven' },
      img: 'assets/lv-bu.webp', hp: 1140, atk: 100, def: 62, spd: 90, int: 38, ai: 'aggressive',
      quote: { ko: '천하에 나와 겨룰 자는 없다.', en: 'No one under heaven is my equal.' },
      skill: { name: { ko: '무쌍난무', en: 'Peerless Barrage' }, hits: 4, mult: 0.78, pierce: 0.5, effect: 'none',
        desc: { ko: '방패도 막지 못하는 네 번의 연속 창격. 방어의 효과를 크게 무시한다.', en: 'Four rapid halberd strikes that tear through guard.' } },
    },
    zhao_yun: {
      id: 'zhao_yun', name: { ko: '조운', en: 'Zhao Yun' }, title: { ko: '상산의 백룡', en: 'White Dragon of Changshan' },
      img: 'assets/zhao-yun.webp', hp: 980, atk: 84, def: 68, spd: 94, int: 74, ai: 'cunning',
      quote: { ko: '이 창, 주군 곁을 떠나지 않는다.', en: 'This spear never leaves my lord\'s side.' },
      skill: { name: { ko: '칠진칠출', en: 'Seven In, Seven Out' }, hits: 3, mult: 1.18, pierce: 0.2, effect: 'dodge',
        desc: { ko: '세 번 파고들어 찌르고, 다음 2턴 동안 적의 공격을 35% 확률로 흘린다.', en: 'Three piercing strikes; for 2 turns, 35% chance to evade attacks.' } },
    },
    zhang_fei: {
      id: 'zhang_fei', name: { ko: '장비', en: 'Zhang Fei' }, title: { ko: '만인지적', en: 'Foe of Ten Thousand' },
      img: 'assets/zhang-fei.webp', hp: 1160, atk: 90, def: 82, spd: 46, int: 32, ai: 'aggressive',
      quote: { ko: '와라! 장판교의 함성을 들어라!', en: 'Come! Hear the roar of Changban!' },
      skill: { name: { ko: '장판교의 함성', en: 'Roar of Changban' }, hits: 1, mult: 2.5, pierce: 0.3, effect: 'stun', chance: 0.8,
        desc: { ko: '천지를 뒤흔드는 고함으로 큰 피해를 주고, 80% 확률로 상대를 1턴 기절시킨다.', en: 'A heaven-shaking roar; 80% chance to stun for 1 turn.' } },
    },
    ma_chao: {
      id: 'ma_chao', name: { ko: '마초', en: 'Ma Chao' }, title: { ko: '서량의 금마', en: 'Golden Horse of Xiliang' },
      img: 'assets/ma-chao.webp', hp: 1000, atk: 90, def: 64, spd: 88, int: 50, ai: 'aggressive',
      quote: { ko: '서량의 철기가 너를 짓밟는다!', en: 'The cavalry of Xiliang rides you down!' },
      skill: { name: { ko: '서량철기', en: 'Xiliang Cavalry' }, hits: 1, mult: 2.7, pierce: 0.25, effect: 'defDown', crit: true,
        desc: { ko: '돌진 일격은 반드시 회심으로 터지고, 상대의 방어를 2턴 무너뜨린다.', en: 'A charging strike that always crits and breaks enemy defense for 2 turns.' } },
    },
    xiahou_dun: {
      id: 'xiahou_dun', name: { ko: '하후돈', en: 'Xiahou Dun' }, title: { ko: '독안룡', en: 'One-Eyed Dragon' },
      img: 'assets/xiahou-dun.webp', hp: 1120, atk: 84, def: 80, spd: 54, int: 62, ai: 'stalwart',
      quote: { ko: '한 눈으로도 네놈은 보인다.', en: 'One eye is enough to see you.' },
      skill: { name: { ko: '일안의 투혼', en: 'One-Eyed Resolve' }, hits: 1, mult: 1.9, pierce: 0.2, effect: 'reflect',
        desc: { ko: '2턴간 받는 피해를 55% 줄이고 피해의 절반을 되돌린다. 즉시 체력을 10% 회복.', en: 'For 2 turns, take 55% less damage and reflect half. Heal 10% HP.' } },
    },
    bandit: {
      id: 'bandit', name: { ko: '황건적 두목', en: 'Yellow Turban Chief' }, title: { ko: '황건의 무법자', en: 'Outlaw of the Yellow Sky' },
      img: 'assets/bandit.webp', hp: 620, atk: 60, def: 44, spd: 52, int: 30, ai: 'aggressive',
      quote: { ko: '이 길은 우리가 접수했다!', en: 'This road belongs to us!' },
      skill: { name: { ko: '광란의 베기', en: 'Frenzied Slash' }, hits: 3, mult: 0.76, pierce: 0, effect: 'none',
        desc: { ko: '세 번의 무모한 연속 베기.', en: 'Three reckless slashes.' } },
    },
    hua_xiong: {
      id: 'hua_xiong', name: { ko: '화웅', en: 'Hua Xiong' }, title: { ko: '동관의 맹장', en: 'Terror of Sishui Pass' },
      img: 'assets/hua-xiong.webp', hp: 820, atk: 72, def: 58, spd: 54, int: 44, ai: 'aggressive',
      quote: { ko: '연합군이라? 한 놈씩 나와라.', en: 'The coalition? Send them one at a time.' },
      skill: { name: { ko: '철벽강타', en: 'Iron Wall Smash' }, hits: 1, mult: 2.4, pierce: 0.15, effect: 'defDown',
        desc: { ko: '방패째로 짓누르는 강타. 방어를 무너뜨린다.', en: 'A shield-crushing blow that breaks guard.' } },
    },
    wen_chou: {
      id: 'wen_chou', name: { ko: '문추', en: 'Wen Chou' }, title: { ko: '하북의 흑풍', en: 'Black Wind of Hebei' },
      img: 'assets/wen-chou.webp', hp: 900, atk: 80, def: 62, spd: 60, int: 38, ai: 'aggressive',
      quote: { ko: '하북의 창끝을 맛보아라.', en: 'Taste the spear of Hebei.' },
      skill: { name: { ko: '야만의 창', en: 'Savage Spear' }, hits: 1, mult: 2.6, pierce: 0.1, effect: 'none',
        desc: { ko: '온몸을 실은 일격.', en: 'A full-bodied thrust.' } },
    },
    yan_liang: {
      id: 'yan_liang', name: { ko: '안량', en: 'Yan Liang' }, title: { ko: '원소의 창', en: 'Spear of Yuan Shao' },
      img: 'assets/yan-liang.webp', hp: 960, atk: 84, def: 66, spd: 64, int: 46, ai: 'stalwart',
      quote: { ko: '나를 모르는 자가 있느냐?', en: 'Is there anyone who does not know my name?' },
      skill: { name: { ko: '필사의 일격', en: 'Death-Defying Strike' }, hits: 1, mult: 2.75, pierce: 0.2, effect: 'none', crit: true,
        desc: { ko: '반드시 회심으로 터지는 필사의 창.', en: 'A desperate thrust that always crits.' } },
    },
    dian_wei: {
      id: 'dian_wei', name: { ko: '전위', en: 'Dian Wei' }, title: { ko: '조조의 호위무사', en: 'Guardian of Cao Cao' },
      img: 'assets/dian-wei.webp', hp: 1060, atk: 88, def: 76, spd: 48, int: 34, ai: 'aggressive',
      quote: { ko: '주공의 앞길을 막는 자, 죽는다.', en: 'None pass while I stand.' },
      skill: { name: { ko: '쌍도난무', en: 'Twin Axe Fury' }, hits: 3, mult: 0.97, pierce: 0.15, effect: 'none',
        desc: { ko: '쌍도를 휘두르는 세 번의 참격.', en: 'Three wild axe strokes.' } },
    },
    xu_chu: {
      id: 'xu_chu', name: { ko: '허저', en: 'Xu Chu' }, title: { ko: '호치의 맹호', en: 'Tiger of Qiao' },
      img: 'assets/xu-chu.webp', hp: 1120, atk: 90, def: 80, spd: 46, int: 28, ai: 'stalwart',
      quote: { ko: '호랑이를 이기려면 와라.', en: 'Come, if you would fight a tiger.' },
      skill: { name: { ko: '호랑이 포효', en: 'Tiger\'s Roar' }, hits: 1, mult: 2.2, pierce: 0.2, effect: 'defDown',
        desc: { ko: '포효와 함께 방어를 무너뜨린다.', en: 'A roaring blow that breaks defense.' } },
    },
  };

  const ROSTER = ['guan_yu', 'lv_bu', 'zhao_yun', 'zhang_fei', 'ma_chao', 'xiahou_dun'];
  const LADDER = ['bandit', 'hua_xiong', 'wen_chou', 'yan_liang', 'dian_wei', 'xu_chu', 'zhao_yun', 'lv_bu'];
  const LADDER_MULT = [1, 1, 1, 1, 1.02, 1.04, 1.08, 1.16];
  const BGS = ['assets/bg-arena.webp', 'assets/bg-sunset.webp', 'assets/bg-night.webp', 'assets/bg-hall.webp'];
  const STAGE_BG = [0, 0, 1, 1, 1, 2, 2, 3];

  const GRADE = { perfect: 1.55, good: 1.12, miss: 0.62 };
  const DMG_SCALE = 1.75;

  function nm(c) { return c.name[LANG] || c.name.ko; }
  function tt(c) { return c.title[LANG] || c.title.ko; }

  function materialize(base, mult) {
    mult = mult || 1;
    const hp = Math.round(base.hp * mult);
    return {
      id: base.id, name: base.name, title: base.title, img: base.img, quote: base.quote, skill: base.skill,
      ai: base.ai || 'aggressive',
      atk: Math.round(base.atk * (1 + (mult - 1) * 0.65)),
      def: Math.round(base.def * (1 + (mult - 1) * 0.4)),
      spd: base.spd, int: base.int,
      hp, maxHp: hp, energy: 30,
      status: { stun: 0, defDown: 0, reflect: 0, dodge: 0 },
    };
  }

  /* ---------------- storage ---------------- */
  const Store = {
    key: 'tkd_records_v1',
    get() { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { return {}; } },
    set(o) { try { localStorage.setItem(this.key, JSON.stringify(Object.assign(this.get(), o))); } catch (e) {} },
  };

  /* ---------------- state ---------------- */
  const S = {
    mode: 'tournament', charId: null,
    player: null, enemy: null,
    stageIndex: 0, wave: 0, round: 1, streak: 0, wins: 0,
    fightDamage: 0, totalRounds: 0,
    phase: 'idle', running: false, token: 0,
    playerAction: null, enemyAction: null, playerGrade: 'good', enemyGrade: 'good',
    tell: null, history: [],
    choiceResolve: null, overlayResolve: null, overlayTimer: null,
    selectTimer: null, timerStart: 0, bestRounds: null,
  };
  window.TKD = { S: S };

  /* ---------------- DOM ---------------- */
  const screens = { title: $('#screen-title'), select: $('#screen-select'), battle: $('#screen-battle') };
  const battle = screens.battle;
  const rosterEl = $('#roster'), detailEl = $('#detail');
  const qteEl = $('#qte'), overlayEl = $('#battle-overlay'), sheetEl = $('#overlay-sheet');
  const logEl = $('#log'), tellEl = $('#tell'), toastEl = $('#toast');

  function showScreen(name) {
    Object.keys(screens).forEach((k) => screens[k].classList.toggle('active', k === name));
    document.body.classList.toggle('ad-on', name === 'title');
    if (name === 'title') refreshRecords();
    if (name === 'select') renderRoster();
  }

  /* ---------------- title ---------------- */
  function refreshRecords() {
    const r = Store.get();
    $('#rec-streak').textContent = r.bestStreak || 0;
    $('#rec-clears').textContent = r.clears || 0;
    $('#rec-rounds').textContent = r.bestRounds ? (LANG === 'ko' ? r.bestRounds + '합' : r.bestRounds + 'r') : '–';
    S.bestRounds = r.bestRounds || null;
    $('#btn-sound').textContent = Sound.on ? '♪ ON' : '♪ OFF';
    $('#btn-sound').classList.toggle('on', Sound.on);
  }

  function chooseMode(mode) {
    Sound.click();
    S.mode = mode;
    S.charId = null;
    showScreen('select');
    const label = mode === 'tournament' ? t('modeTournament') : t('modeEndless');
    $('#select-mode-label').textContent = label;
    $('#btn-start').disabled = true;
    detailEl.innerHTML = `<div class="detail-empty">${t('detailEmpty')}</div>`;
    $$('.card').forEach((c) => c.classList.remove('sel'));
  }

  /* ---------------- character select ---------------- */
  function statRow(key, val, label) {
    return `<div class="d-stat"><span>${label}</span><span class="track"><i style="width:${clamp(val, 4, 100)}%"></i></span><b>${val}</b></div>`;
  }

  function renderRoster() {
    rosterEl.innerHTML = '';
    ROSTER.forEach((id) => {
      const c = RAW[id];
      const b = document.createElement('button');
      b.className = 'card';
      b.type = 'button';
      b.dataset.id = id;
      b.innerHTML = `
        <span class="sel-mark">✓</span>
        <img src="${c.img}" alt="${nm(c)}">
        <div class="card-meta">
          <div class="card-name">${nm(c)}</div>
          <div class="card-title">${tt(c)}</div>
          <div class="card-stats">
            <span class="stat-mini"><i style="width:${c.atk}%"></i></span>
            <span class="stat-mini"><i style="width:${c.spd}%"></i></span>
            <span class="stat-mini"><i style="width:${c.int}%"></i></span>
          </div>
        </div>`;
      b.addEventListener('click', () => selectChar(id));
      rosterEl.appendChild(b);
    });
    if (S.charId) selectChar(S.charId, true);
  }

  function selectChar(id, silent) {
    S.charId = id;
    const c = RAW[id];
    if (!silent) Sound.click();
    $$('.card').forEach((el) => el.classList.toggle('sel', el.dataset.id === id));
    detailEl.innerHTML = `
      <div class="d-head">
        <div class="d-portrait"><img src="${c.img}" alt="${nm(c)}"></div>
        <div>
          <div class="d-name">${nm(c)}</div>
          <div class="d-title">${tt(c)}</div>
        </div>
      </div>
      <div class="d-quote">“${c.quote[LANG]}”</div>
      <div class="d-stats">
        ${statRow('atk', c.atk, L('무력', 'MIGHT'))}
        ${statRow('def', c.def, L('방어', 'DEFENSE'))}
        ${statRow('spd', c.spd, L('속도', 'SPEED'))}
        ${statRow('int', c.int, L('지력', 'WITS'))}
      </div>
      <div class="d-skill">
        <h4>${c.skill.name[LANG]}<span>${L('필살기 · 기력 100', 'ULTIMATE · 100 KI')}</span></h4>
        <p>${c.skill.desc[LANG]}</p>
      </div>`;
    $('#btn-start').disabled = false;
    Store.set({ lastChar: id });
  }

  function startRun() {
    if (!S.charId) return;
    Sound.init(); Sound.resume(); Sound.bgmStart();
    const rec = Store.get();
    if (!rec.seenIntro) Store.set({ seenIntro: true });
    S.mode = S.mode || 'tournament';
    S.stageIndex = 0; S.wave = 1; S.streak = 0; S.wins = 0; S.round = 1;
    S.player = materialize(RAW[S.charId], 1);
    S.player.hp = S.player.maxHp;
    S.player.energy = 35;
    S.fightDamage = 0; S.totalRounds = 0; S.history = [];
    S.running = true;
    showScreen('battle');
    startFight();
  }

  /* ---------------- battle setup ---------------- */
  function buildEnemy() {
    let id, mult = 1;
    if (S.mode === 'tournament') {
      id = LADDER[S.stageIndex];
      if (id === S.charId) id = S.charId === 'guan_yu' ? 'zhao_yun' : 'guan_yu';
      mult = LADDER_MULT[S.stageIndex] || 1;
    } else {
      const tier = clamp(Math.floor((S.wave - 1) / 3), 0, 3);
      const tiers = [['bandit', 'hua_xiong'], ['wen_chou', 'yan_liang'], ['dian_wei', 'xu_chu'], ['zhao_yun', 'lv_bu']];
      let pool = tiers[tier].filter((x) => x !== S.charId);
      if (!pool.length) pool = ['lv_bu'];
      id = pick(pool);
      mult = 1 + 0.075 * (S.wave - 1);
    }
    const e = materialize(RAW[id], mult);
    if (S.mode === 'tournament' && S.stageIndex === LADDER.length - 1) e.energy = 45;
    return e;
  }

  function stageBg() {
    if (S.mode === 'tournament') return BGS[STAGE_BG[S.stageIndex] || 0];
    return BGS[clamp(Math.floor((S.wave - 1) / 3), 0, 3)];
  }

  function renderBattle() {
    const p = S.player, e = S.enemy;
    $('#p-img').src = p.img; $('#p-img').alt = nm(p);
    $('#e-img').src = e.img; $('#e-img').alt = nm(e);
    $('#p-name').textContent = nm(p); $('#p-title').textContent = tt(p);
    $('#e-name').textContent = nm(e); $('#e-title').textContent = tt(e);
    battle.style.background = '';
    $('#battle-bg').style.backgroundImage = `url('${stageBg()}')`;
    $('#mode-label').textContent = S.mode === 'tournament' ? t('modeTournament') : t('modeEndless');
    $('#stage-label').textContent = S.mode === 'tournament'
      ? L(`제 ${S.stageIndex + 1} 경기`, `Match ${S.stageIndex + 1}`)
      : L(`WAVE ${S.wave}`, `WAVE ${S.wave}`);
    $('#round-no').textContent = S.round;
    $('#round-seal').textContent = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][Math.min(9, S.round - 1)] || (S.round);
    renderBars(); renderStatus();
  }

  function renderBars() {
    const p = S.player, e = S.enemy;
    if (!p || !e) return;
    const setHp = (pre, f) => {
      const k = clamp(f.hp / f.maxHp, 0, 1);
      $('#' + pre + '-hp-fill').style.transform = `scaleX(${k})`;
      $('#' + pre + '-hp-trail').style.transform = `scaleX(${k})`;
      $('#' + pre + '-hp-txt').textContent = `${nf(f.hp)} / ${nf(f.maxHp)}`;
      $('#' + pre + '-hp-bar').classList.toggle('low', k < 0.3);
      const ek = clamp(f.energy / 100, 0, 1);
      $('#' + pre + '-en-fill').style.transform = `scaleX(${ek})`;
      $('#' + pre + '-en-txt').textContent = `${Math.round(f.energy)}`;
      $('#' + pre + '-en-bar').classList.toggle('full', f.energy >= 100);
    };
    setHp('p', p); setHp('e', e);
  }

  function statusChips(f) {
    const out = [];
    if (f.status.stun > 0) out.push(`<span class="st bad">${L('기절', 'STUN')}</span>`);
    if (f.status.defDown > 0) out.push(`<span class="st bad">${L('방어 붕괴', 'GUARD BROKEN')}</span>`);
    if (f.status.reflect > 0) out.push(`<span class="st good">${L('반격 태세', 'REFLECT')}</span>`);
    if (f.status.dodge > 0) out.push(`<span class="st good">${L('회피 태세', 'EVASION')}</span>`);
    if (f.energy >= 100) out.push(`<span class="st good">${L('필살 준비', 'ULTIMATE READY')}</span>`);
    return out.join('');
  }

  function renderStatus() {
    if (!S.player || !S.enemy) return;
    $('#p-status').innerHTML = statusChips(S.player);
    $('#e-status').innerHTML = statusChips(S.enemy);
  }

  function setLog(html) {
    logEl.innerHTML = html;
    logEl.style.opacity = '0';
    requestAnimationFrame(() => { logEl.style.opacity = '1'; });
  }

  function showToast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), ms || 2200);
  }

  function showTell() {
    const tl = S.tell;
    tellEl.classList.remove('hot', 'calm', 'mind');
    if (!tl) { tellEl.style.visibility = 'hidden'; return; }
    tellEl.style.visibility = 'visible';
    const map = {
      attack: { ico: '⚔', cls: 'hot', ko: '적의 칼끝이 낮게 떨린다 — 공격 조짐', en: 'The enemy lowers their blade — attack?' },
      heavy: { ico: '💥', cls: 'hot', ko: '적의 어깨에 힘이 몰린다 — 강공 조짐', en: 'The enemy gathers strength — heavy strike?' },
      guard: { ico: '🛡', cls: 'calm', ko: '적이 몸을 낮게 가다듬는다 — 방어 조짐', en: 'The enemy sets their stance — guard?' },
      tactic: { ico: '🎭', cls: 'mind', ko: '적의 눈빛이 흔들린다 — 계략 조짐', en: 'The enemy\'s eyes flicker — a tactic?' },
      skill: { ico: '✦', cls: 'mind', ko: '적의 기운이 타오른다 — 필살기!', en: 'The enemy\'s aura flares — ULTIMATE!' },
      stunned: { ico: '✧', cls: 'calm', ko: '적이 비틀거린다 — 빈틈!', en: 'The enemy staggers — an opening!' },
    };
    const m = map[tl.act] || map.attack;
    $('#tell-ico').textContent = m.ico;
    $('#tell-text').textContent = L(m.ko, m.en);
    tellEl.classList.add(m.cls);
  }

  /* ---------------- stage intro ---------------- */
  function overlayShow(html) {
    return new Promise((resolve) => {
      S.overlayResolve = resolve;
      sheetEl.innerHTML = html;
      overlayEl.classList.add('show');
      clearTimeout(S.overlayTimer);
    });
  }
  function overlayResolve(v) {
    if (!S.overlayResolve) return;
    clearTimeout(S.overlayTimer);
    overlayEl.classList.remove('show');
    const r = S.overlayResolve; S.overlayResolve = null;
    setTimeout(() => r(v), 120);
  }
  overlayEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ov]');
    if (b) { overlayResolve(b.dataset.ov); return; }
    if (!e.target.closest('.sheet') && S.overlayResolve && sheetEl.querySelector('[data-ov="continue"]')) overlayResolve('continue');
  });

  async function stageIntro() {
    const e = S.enemy;
    const html = `
      <div class="eyebrow">${S.mode === 'tournament' ? L(`MATCH ${S.stageIndex + 1}`, `MATCH ${S.stageIndex + 1}`) : `WAVE ${S.wave}`}</div>
      <div class="vs-block">
        <div class="vs-side"><div class="p"><img src="${S.player.img}" alt=""></div><div class="n">${nm(S.player)}</div><div class="t">${tt(S.player)}</div></div>
        <div class="vs-word">VS</div>
        <div class="vs-side"><div class="p"><img src="${e.img}" alt=""></div><div class="n">${nm(e)}</div><div class="t">${tt(e)}</div></div>
      </div>
      <div class="quote">“${e.quote[LANG]}”</div>
      <div class="menu"><button class="btn primary" data-ov="continue"><b>${L('결투 개시', 'BEGIN')}</b></button></div>`;
    const p = overlayShow(html);
    S.overlayTimer = setTimeout(() => overlayResolve('continue'), 2600);
    await p;
    Sound.drum();
  }

  /* ---------------- fight flow ---------------- */
  async function startFight() {
    const token = ++S.token;
    S.enemy = buildEnemy();
    S.player.status = { stun: 0, defDown: 0, reflect: 0, dodge: 0 };
    S.player.energy = 32;
    S.round = 1; S.fightDamage = 0; S.history = [];
    S.running = true;
    renderBattle();
    setLog(L(`${nm(S.enemy)}이(가) 나타났다!`, `${nm(S.enemy)} steps forward!`));
    await wait(250);
    if (token !== S.token) return;
    await stageIntro();
    if (token !== S.token) return;
    if (!Store.get().seenTip) {
      Store.set({ seenTip: true });
      showToast(L('공격 > 계략 > 방어 > 공격 · 강공은 방어에 흐른다', 'Attack > Tactic > Guard > Attack · Guard slips Heavy'), 3200);
    }
    startRound(token);
  }

  function updateActionButtons() {
    const p = S.player;
    const selectable = S.phase === 'select';
    $$('.act').forEach((b) => {
      const a = b.dataset.act;
      let dis = !selectable;
      if (a === 'heavy' && p.energy < 60) dis = true;
      if (a === 'skill' && p.energy < 100) dis = true;
      b.disabled = dis;
      b.classList.remove('chosen');
      if (a === 'skill') b.classList.toggle('ready', selectable && p.energy >= 100);
    });
    const sk = $('#skill-label');
    const costEl = $('#act-skill .cost');
    if (p) {
      sk.textContent = t('ultimate');
      costEl.textContent = p.skill.name[LANG] + (LANG === 'ko' ? ' · 100' : ' · 100 KI');
    }
  }

  function pauseTimer() {
    if (S.selectTimer) {
      clearTimeout(S.selectTimer); S.selectTimer = null;
      S.pausedRemain = Math.max(800, S.timerEnd - performance.now());
    }
  }
  function resumeTimer() {
    if (S.phase === 'select' && !S.selectTimer && S.pausedRemain) {
      const r = S.pausedRemain; S.pausedRemain = 0;
      startSelectTimer(r);
    }
  }

  function startSelectTimer(ms) {
    stopSelectTimer();
    S.timerStart = performance.now();
    S.timerEnd = S.timerStart + ms;
    const bar = $('#timer-bar-i');
    if (bar) {
      bar.style.transition = 'none';
      bar.style.transform = 'scaleX(1)';
      requestAnimationFrame(() => {
        bar.style.transition = `transform ${ms}ms linear`;
        bar.style.transform = 'scaleX(0)';
      });
    }
    S.selectTimer = setTimeout(() => {
      if (S.phase !== 'select') return;
      showToast(L('시간 초과 — 방어 자세!', 'Too slow — guard!'), 1400);
      chooseAction('guard');
    }, ms);
  }
  function stopSelectTimer() { clearTimeout(S.selectTimer); S.selectTimer = null; }

  function waitForChoice() {
    return new Promise((res) => { S.choiceResolve = res; });
  }

  function chooseAction(a) {
    if (S.phase !== 'select' || !S.choiceResolve) return;
    const b = $(`.act[data-act="${a}"]`);
    if (b && b.disabled) return;
    const r = S.choiceResolve; S.choiceResolve = null;
    S.phase = 'chosen';
    stopSelectTimer();
    if (b) b.classList.add('chosen');
    Sound.click();
    r(a);
  }

  async function startRound(token) {
    if (!S.running || token !== S.token) return;
    S.phase = 'select';
    S.playerAction = null; S.enemyAction = null;
    S.playerGrade = 'good'; S.enemyGrade = 'good';
    $('#round-no').textContent = S.round;
    $('#round-seal').textContent = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][Math.min(9, S.round - 1)] || S.round;
    renderStatus(); renderBars();

    if (S.player.status.stun > 0) {
      S.player.status.stun--;
      renderStatus();
      setLog(L('몸이 굳어 움직일 수 없다!', 'Your body is frozen — you cannot move!'));
      await wait(850);
      if (token !== S.token) return;
      S.playerAction = 'stunned';
      S.enemyAction = enemyDecide();
      S.enemyGrade = rollEnemyGrade();
      S.tell = null; showTell();
      return resolveRound(token);
    }

    S.enemyAction = enemyDecide();
    S.tell = makeTell(S.enemyAction);
    showTell();
    setLog(L('무엇을 할 것인가?', 'What will you do?'));
    updateActionButtons();
    startSelectTimer(12000);

    const act = await waitForChoice();
    if (token !== S.token) return;
    S.playerAction = act;
    S.history.push(act);
    if (act === 'heavy') { S.player.energy = Math.max(0, S.player.energy - 60); renderBars(); }
    if (act === 'skill') { S.player.energy = 0; renderBars(); }

    updateActionButtons();

    if (act === 'attack' || act === 'heavy') {
      const grade = await runQTE(act);
      if (token !== S.token) return;
      S.playerGrade = grade;
    } else if (act === 'skill') {
      await runCutin(S.player.skill.name[LANG], S.player.img);
      if (token !== S.token) return;
    }
    resolveRound(token);
  }

  function rollEnemyGrade() {
    const r = Math.random();
    return r < 0.2 ? 'perfect' : r < 0.86 ? 'good' : 'miss';
  }

  function enemyDecide() {
    const e = S.enemy, p = S.player;
    if (e.status.stun > 0) { e.status.stun--; return 'stunned'; }
    const w = { attack: 34, heavy: 14, guard: 14, tactic: 18, skill: 0 };
    if (e.ai === 'aggressive') { w.attack += 14; w.heavy += 6; w.guard -= 6; w.tactic -= 6; }
    if (e.ai === 'stalwart') { w.guard += 16; w.attack += 4; w.tactic -= 4; }
    if (e.ai === 'cunning') { w.tactic += 16; w.guard += 4; w.attack -= 4; }
    if (e.ai === 'adaptive') {
      w.tactic += 6; w.guard += 8;
      const h = S.history.slice(-3);
      const cnt = (a) => h.filter((x) => x === a).length;
      if (cnt('attack') >= 2) w.guard += 22;
      if (cnt('guard') >= 2) w.tactic += 22;
      if (cnt('tactic') >= 2) w.attack += 22;
      if (cnt('heavy') >= 1) w.guard += 14;
    }
    if (e.energy < 60) w.heavy = 0;
    if (e.energy >= 100) { w.skill += 34; w.heavy = Math.max(0, w.heavy - 8); }
    if (e.hp / e.maxHp < 0.3) { w.guard += 10; }
    if (p.hp / p.maxHp < 0.25) { w.attack += 10; if (e.energy >= 60) w.heavy += 6; }
    const keys = Object.keys(w).filter((k) => w[k] > 0);
    let total = keys.reduce((s, k) => s + w[k], 0);
    let r = Math.random() * total;
    for (const k of keys) { r -= w[k]; if (r <= 0) return k; }
    return 'attack';
  }

  function makeTell(actual) {
    const p = S.player, e = S.enemy;
    let acc = clamp(0.6 + (p.int - e.int) / 220, 0.33, 0.9);
    if (S.mode === 'tournament' && S.stageIndex >= 6) acc -= 0.07;
    const accurate = actual === 'stunned' ? true : Math.random() < acc;
    let shown = actual;
    if (!accurate) {
      const pool = ['attack', 'heavy', 'guard', 'tactic', 'skill'].filter((a) =>
        a !== actual && (a !== 'heavy' || e.energy >= 60) && (a !== 'skill' || e.energy >= 100));
      shown = pick(pool);
    }
    return { act: shown, accurate };
  }

  /* ---------------- QTE ---------------- */
  function runQTE(kind) {
    return new Promise((resolve) => {
      S.phase = 'qte';
      const dur = clamp(1500 - S.player.spd * 6.5, 820, 1500);
      const center = rnd(42, 58);
      const zoneW = clamp(22 + (S.player.spd - 50) * 0.14, 18, 29);
      const perfectW = 9;
      $('#qte-label').textContent = kind === 'heavy'
        ? L('강공의 순간 — 탭!', 'HEAVY STRIKE — TAP!')
        : L('일격의 순간 — 탭!', 'STRIKE — TAP!');
      const zone = $('#qte-zone'), perf = $('#qte-perfect');
      zone.style.left = (center - zoneW / 2) + '%';
      zone.style.width = zoneW + '%';
      perf.style.left = (center - perfectW / 2) + '%';
      perf.style.width = perfectW + '%';
      const needle = $('#qte-needle');
      qteEl.classList.remove('hidden');
      let done = false;
      let raf = 0;
      const t0 = performance.now();

      const finish = (grade) => {
        if (done) return;
        done = true;
        cancelAnimationFrame(raf);
        clearTimeout(timeout);
        document.removeEventListener('keydown', onKey);
        qteEl.removeEventListener('pointerdown', onTap);
        const label = grade === 'perfect' ? L('완벽!', 'PERFECT!') : grade === 'good' ? L('명중!', 'GOOD!') : L('빗나감', 'MISS');
        const res = document.createElement('div');
        res.className = 'qte-result';
        res.textContent = label;
        qteEl.appendChild(res);
        if (grade === 'perfect') { Sound.crit(); vibrate(30); } else if (grade === 'good') Sound.clash(); else Sound.slash();
        setTimeout(() => {
          qteEl.classList.add('hidden');
          res.remove();
          resolve(grade);
        }, 460);
      };
      const press = () => {
        if (done) return;
        const pct = clamp(((performance.now() - t0) / dur) * 100, 0, 100);
        const dist = Math.abs(pct - center);
        if (dist <= perfectW / 2) finish('perfect');
        else if (dist <= zoneW / 2) finish('good');
        else finish('miss');
      };
      const onKey = (e) => {
        if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); press(); }
      };
      const onTap = (e) => { e.preventDefault(); press(); };
      document.addEventListener('keydown', onKey);
      qteEl.addEventListener('pointerdown', onTap);
      const frame = (t) => {
        const p = clamp((t - t0) / dur, 0, 1);
        needle.style.left = `calc(${(p * 100).toFixed(2)}% - 1.5px)`;
        if (p < 1 && !done) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      const timeout = setTimeout(() => { needle.style.left = 'calc(100% - 1.5px)'; finish('miss'); }, dur + 60);
    });
  }

  function runParry() {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.className = 'parry';
      el.innerHTML = `<div class="ring"></div><div class="ring"></div><div class="word">${L('막아라!', 'PARRY!')}</div>`;
      battle.appendChild(el);
      let done = false;
      const t0 = performance.now();
      const cleanup = () => {
        document.removeEventListener('keydown', onKey);
        battle.removeEventListener('pointerdown', onTap);
        clearTimeout(to);
        el.remove();
      };
      const resolveOnce = (ok) => {
        if (done) return;
        done = true; cleanup(); resolve(ok);
      };
      const press = () => {
        const dt = performance.now() - t0;
        if (dt < 170) return; // too early
        if (dt <= 820) { Sound.parry(); resolveOnce(true); }
        else resolveOnce(false);
      };
      const onKey = (e) => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); press(); } };
      const onTap = (e) => { e.preventDefault(); press(); };
      document.addEventListener('keydown', onKey);
      battle.addEventListener('pointerdown', onTap);
      const to = setTimeout(() => resolveOnce(false), 900);
    });
  }

  async function runCutin(name, img) {
    const el = document.createElement('div');
    el.className = 'cutin show';
    el.innerHTML = `<div class="band"></div><div class="cut-name">${name}</div><div class="cut-sub">ULTIMATE</div>`;
    battle.appendChild(el);
    Sound.skill();
    shake(0.6);
    await wait(1000);
    el.remove();
  }

  /* ---------------- damage ---------------- */
  function calcDmg(atk, def, mult, crit) {
    let d = atk * mult * (100 / (100 + def * 0.8)) * DMG_SCALE * rnd(0.93, 1.07);
    if (crit) d *= 1.45;
    return Math.max(1, Math.round(d));
  }

  function defOf(f) { return f.status.defDown > 0 ? f.def * 0.7 : f.def; }

  function fighterEl(f) { return f === S.player ? $('#fighter-player') : $('#fighter-enemy'); }

  function popDamage(f, dmg, opts) {
    opts = opts || {};
    const host = battle.getBoundingClientRect();
    const pr = fighterEl(f).querySelector('.portrait').getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'dmg' + (opts.crit ? ' crit' : '') + (opts.guard ? ' guard' : '') + (opts.miss ? ' miss' : '') + (opts.heal ? ' heal' : '');
    el.textContent = opts.miss ? L('빗나감', 'MISS') : opts.heal ? '+' + nf(dmg) : (opts.guard ? L('막음 ', 'BLOCK ') : '-') + nf(dmg);
    el.style.left = (pr.left - host.left + pr.width * rnd(0.3, 0.7)) + 'px';
    el.style.top = (pr.top - host.top + pr.height * rnd(0.22, 0.42)) + 'px';
    battle.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  function hitFeedback(f, dmg, opts) {
    opts = opts || {};
    if (f === S.player) vibrate(opts.crit ? 45 : opts.guard ? 10 : 22);
    const el = fighterEl(f);
    const pr = el.querySelector('.portrait').getBoundingClientRect();
    const cx = pr.left + pr.width / 2, cy = pr.top + pr.height * 0.42;
    el.classList.remove('hit');
    void el.offsetWidth;
    el.classList.add('hit');
    setTimeout(() => el.classList.remove('hit'), 380);
    popDamage(f, dmg, opts);
    if (opts.miss) { Sound.slash(); FX.burst(cx, cy, '#9fb4c8', 8); return; }
    if (opts.guard) { Sound.guard(); FX.spark(cx, cy, '#9fd2ff', 14, 300); }
    else if (opts.crit) { Sound.crit(); FX.spark(cx, cy, '#ffd27a', 34, 620); FX.slash(cx, cy, '#fff0c8'); shake(1); }
    else { Sound.impact(); FX.spark(cx, cy, '#ffb27a', 18, 420); FX.slash(cx, cy, '#ffe6bd'); shake(0.55); }
    FX.burst(cx, cy, opts.guard ? '#8fb8d8' : '#ff9c5a', opts.crit ? 16 : 9);
  }

  function shake(power) {
    battle.classList.remove('shake');
    void battle.offsetWidth;
    battle.style.setProperty('--shake', power || 1);
    battle.classList.add('shake');
    clearTimeout(shake._t);
    shake._t = setTimeout(() => battle.classList.remove('shake'), 420);
  }

  async function doStrike(attacker, action, grade, defAct) {
    const isP = attacker === S.player;
    const D = isP ? S.enemy : S.player;
    const A = attacker;
    const elA = fighterEl(A), elD = fighterEl(D);
    const skill = A.skill;
    let hits = 1, mult = 1, crit = false, guarded = false, dodged = false, staggered = false;
    const gm = GRADE[grade] || 1;

    if (action === 'attack') { mult = 0.95 * gm; hits = 1; if (grade === 'perfect') crit = Math.random() < 0.45; }
    else if (action === 'heavy') { mult = 2.0 * gm; hits = 1; if (grade === 'perfect') crit = Math.random() < 0.3; }
    else { hits = skill.hits || 1; mult = skill.mult; A.energy = 0; renderBars(); }

    elA.classList.remove('lunge-p', 'lunge-e');
    void elA.offsetWidth;
    elA.classList.add(isP ? 'lunge-p' : 'lunge-e');
    setTimeout(() => elA.classList.remove('lunge-p', 'lunge-e'), 520);
    Sound.slash();

    if (action === 'skill') {
      setLog(`<em>${L('필살기', 'ULTIMATE')}</em> · ${nm(A)} — ${skill.name[LANG]}!`);
    } else if (action === 'heavy') {
      setLog(L(`<em>${nm(A)}</em>의 강공!`, `<em>${nm(A)}</em> — heavy strike!`));
    } else {
      setLog(L(`<em>${nm(A)}</em>의 공격!`, `<em>${nm(A)}</em> attacks!`));
    }
    await wait(180);

    // defender guard / statuses
    if (defAct === 'guard') {
      if (action === 'heavy') dodged = true;
      else guarded = true;
    }
    if (!dodged && D.status.dodge > 0 && Math.random() < 0.35) dodged = true;

    if (dodged) {
      await wait(120);
      const pr = elD.querySelector('.portrait').getBoundingClientRect();
      FX.ring(pr.left + pr.width / 2, pr.top + pr.height * 0.45, '#9fd2ff');
      popDamage(D, 0, { miss: true });
      Sound.guard();
      if (defAct === 'guard') {
        A.status.defDown = 1;
        A.energy = Math.max(0, A.energy - 12);
        setLog(L(`<em>${nm(D)}</em>가 강공을 흘려보냈다! <em>${nm(A)}</em>의 빈틈이 드러났다.`, `<em>${nm(D)}</em> slips the heavy strike — <em>${nm(A)}</em> is wide open!`));
      } else {
        setLog(L(`<em>${nm(D)}</em>가 그림자처럼 빠져나갔다!`, `<em>${nm(D)}</em> slips away like a shadow!`));
      }
      renderBars(); renderStatus();
      await wait(420);
      return;
    }

    if (guarded) {
      if (action === 'skill') mult *= 1 - 0.45 * (1 - (skill.pierce || 0));
      else mult *= 0.28;
    }
    // reflect stance
    let reflectBack = 0;
    if (D.status.reflect > 0) { mult *= 0.45; }

    const dmgTotal = [];
    for (let i = 0; i < hits; i++) {
      let d = calcDmg(A.atk, defOf(D), mult, crit || (action === 'skill' && skill.crit));
      if (D.status.reflect > 0) reflectBack += Math.round(d * 0.5);
      D.hp = Math.max(0, D.hp - d);
      D.energy = Math.min(100, D.energy + 7);
      A.energy = Math.min(100, A.energy + (action === 'heavy' ? 4 : action === 'skill' ? 0 : 6));
      dmgTotal.push(d);
      hitFeedback(D, d, { crit, guard: guarded });
      if (guarded) Sound.guard();
      renderBars();
      if (hits > 1) await wait(140);
    }
    const sum = dmgTotal.reduce((a, b) => a + b, 0);
    if (A === S.player) S.fightDamage += sum;

    // log
    if (guarded) {
      setLog(L(`<em>${nm(D)}</em>가 막아냈다! 피해 <span class="num">${nf(sum)}</span>`, `<em>${nm(D)}</em> blocks — <span class="num">${nf(sum)}</span> damage`));
    } else if (hits > 1) {
      setLog(L(`<em>${nm(A)}</em>의 연격! 총 <span class="num">${nf(sum)}</span> 피해`, `<em>${nm(A)}</em> lands ${hits} hits — <span class="num">${nf(sum)}</span> damage`));
    } else {
      setLog(L(`${crit ? '회심의 일격! ' : ''}<em>${nm(D)}</em>에게 <span class="num">${nf(sum)}</span> 피해`, `${crit ? 'CRITICAL! ' : ''}<span class="num">${nf(sum)}</span> damage to <em>${nm(D)}</em>`));
    }

    // guard counter
    if (guarded && action !== 'heavy' && Math.random() < clamp(0.18 + (D.spd - A.spd) / 400, 0.1, 0.35)) {
      await wait(300);
      const cd = calcDmg(D.atk, defOf(A), 0.42, false);
      A.hp = Math.max(0, A.hp - cd);
      hitFeedback(A, cd, {});
      renderBars();
      setLog(L(`<em>${nm(D)}</em>의 반격! <span class="num">${nf(cd)}</span> 피해`, `<em>${nm(D)}</em> counters — <span class="num">${nf(cd)}</span> damage`));
      await wait(320);
    }

    // skill effects
    if (action === 'skill' && skill.effect) {
      await applySkillEffect(A, D, skill);
    }

    // reflect damage
    if (reflectBack > 0) {
      await wait(260);
      A.hp = Math.max(0, A.hp - reflectBack);
      hitFeedback(A, reflectBack, { guard: true });
      renderBars();
      setLog(L(`<em>${nm(D)}</em>의 반격 태세! <span class="num">${nf(reflectBack)}</span>을 되돌려준다`, `<em>${nm(D)}</em> reflects <span class="num">${nf(reflectBack)}</span> damage`));
    }

    renderBars(); renderStatus();
    await wait(300);
  }

  async function applySkillEffect(A, D, skill) {
    if (skill.effect === 'burn') {
      D.energy = Math.max(0, D.energy - 35);
      renderBars();
      setLog(L(`<em>${nm(D)}</em>의 기력이 불타 사라진다! (-35)`, `<em>${nm(D)}</em>'s KI burns away! (-35)`));
      await wait(420);
    } else if (skill.effect === 'stun') {
      if (Math.random() < (skill.chance || 0.7)) {
        D.status.stun = 1;
        FX.ring(fighterEl(D).querySelector('.portrait').getBoundingClientRect().left + 40, 200, '#d3b0f0');
        renderStatus();
        setLog(L(`<em>${nm(D)}</em>가 함성에 얼어붙는다! 1턴 기절`, `<em>${nm(D)}</em> is frozen by the roar — stunned!`));
        Sound.drum();
        await wait(500);
      } else {
        setLog(L(`<em>${nm(D)}</em>가 함성을 버텨냈다!`, `<em>${nm(D)}</em> endures the roar!`));
        await wait(350);
      }
    } else if (skill.effect === 'defDown') {
      D.status.defDown = 2;
      renderStatus();
      setLog(L(`<em>${nm(D)}</em>의 방어가 무너졌다! (2턴)`, `<em>${nm(D)}</em>'s guard is broken! (2 turns)`));
      await wait(420);
    } else if (skill.effect === 'dodge') {
      A.status.dodge = 2;
      renderStatus();
      setLog(L(`${nm(A)} — 2턴간 적의 공격을 흘린다.`, `${nm(A)} — evasion stance for 2 turns.`));
      await wait(350);
    } else if (skill.effect === 'reflect') {
      A.status.reflect = 2;
      const heal = Math.round(A.maxHp * 0.1);
      A.hp = Math.min(A.maxHp, A.hp + heal);
      renderBars(); renderStatus();
      popDamage(A, heal, { heal: true });
      setLog(L(`${nm(A)} — 반격 태세! 체력 <span class="num">+${heal}</span>`, `${nm(A)} — reflect stance! <span class="num">+${heal}</span> HP`));
      await wait(420);
    }
  }

  async function doTactic(side, defAct) {
    const A = side === 'player' ? S.player : S.enemy;
    const D = side === 'player' ? S.enemy : S.player;
    setLog(L(`<em>${nm(A)}</em>가 계략을 꾸민다...`, `<em>${nm(A)}</em> weaves a scheme...`));
    await wait(500);
    if (defAct === 'attack' || defAct === 'heavy' || defAct === 'skill') {
      setLog(L(`<em>${nm(A)}</em>의 계략이 일격에 꿰뚫렸다!`, `<em>${nm(A)}</em>'s scheme is cut apart!`));
      A.energy = Math.max(0, A.energy - 8);
      renderBars();
      await wait(400);
      return;
    }
    if (defAct === 'tactic') {
      setLog(L(`두 사람의 계략이 맞부딪혀 흩어졌다.`, `Both schemes collide and scatter.`));
      await wait(500);
      return;
    }
    const chance = clamp(0.6 + (A.int - D.int) / 240, 0.35, 0.9);
    if (Math.random() > chance) {
      setLog(L(`<em>${nm(D)}</em>가 계략을 간파했다!`, `<em>${nm(D)}</em> sees through the scheme!`));
      await wait(420);
      return;
    }
    const fx = D === S.player ? fighterEl(D) : fighterEl(D);
    const pr = fx.querySelector('.portrait').getBoundingClientRect();
    FX.burst(pr.left + pr.width / 2, pr.top + pr.height * 0.4, '#c79ae8', 20);
    Sound.guard();
    const eff = pick(['stun', 'defDown', 'drain']);
    const dmg = calcDmg(A.int * 1.15, defOf(D), 1, false);
    D.hp = Math.max(0, D.hp - dmg);
    if (D === S.enemy) S.fightDamage += dmg;
    D.energy = Math.min(100, D.energy + 5);
    hitFeedback(D, dmg, { guard: false });
    renderBars();
    if (eff === 'stun') { D.status.stun = 1; }
    if (eff === 'defDown') { D.status.defDown = 2; }
    if (eff === 'drain') { D.energy = Math.max(0, D.energy - 30); A.energy = Math.min(100, A.energy + 18); }
    renderStatus();
    const effTxt = eff === 'stun' ? L('기절!', 'STUN!') : eff === 'defDown' ? L('방어 붕괴!', 'GUARD BROKEN!') : L('기력 흡수!', 'KI DRAINED!');
    setLog(L(`<em>${nm(A)}</em>의 계략 성공! ${effTxt} <span class="num">${nf(dmg)}</span> 피해`, `<em>${nm(A)}</em>'s scheme works — ${effTxt} <span class="num">${nf(dmg)}</span> damage`));
    await wait(500);
  }

  /* ---------------- round resolution ---------------- */
  async function resolveRound(token) {
    if (token !== S.token) return;
    S.phase = 'resolve';
    updateActionButtons();
    tellEl.style.visibility = 'hidden';
    const p = S.player, e = S.enemy;
    const pa = S.playerAction, ea = S.enemyAction;

    if (pa === 'guard' && ea === 'guard') {
      p.energy = Math.min(100, p.energy + 14);
      e.energy = Math.min(100, e.energy + 14);
      renderBars();
      setLog(L('두 사람이 서로를 살피며 물러섰다.', 'Both warriors circle and hold back.'));
      await wait(650);
    } else {
      // player action
      if (pa === 'stunned') {
        setLog(L('움직일 수 없다!', 'You cannot move!'));
        await wait(600);
      } else if (pa === 'guard') {
        p.energy = Math.min(100, p.energy + 18);
        renderBars();
        FX.ring(fighterEl(p).querySelector('.portrait').getBoundingClientRect().left + 60, 260, '#8fc4ee');
        setLog(L('방어 태세 — 상대의 공격을 기다린다.', 'Guard stance — waiting for the blow.'));
        await wait(450);
      } else if (pa === 'tactic') {
        await doTactic('player', ea);
      } else {
        await doStrike(p, pa, S.playerGrade, ea);
      }
      if (token !== S.token) return;
      if (e.hp <= 0) return endFight(true, token);
      if (e.status.stun > 0 && ea !== 'stunned') { ea = 'stunned'; e.status.stun = 0; renderStatus(); }

      // enemy action
      if (ea === 'stunned') {
        setLog(L(`<em>${nm(e)}</em>가 기절해 움직이지 못한다!`, `<em>${nm(e)}</em> is stunned and cannot move!`));
        await wait(650);
      } else if (ea === 'guard') {
        e.energy = Math.min(100, e.energy + 18);
        renderBars();
        setLog(L(`<em>${nm(e)}</em>가 방어 태세를 갖춘다.`, `<em>${nm(e)}</em> takes a guard stance.`));
        await wait(450);
      } else if (ea === 'tactic') {
        await doTactic('enemy', pa);
      } else {
        // parry chance when guarding
        if (pa === 'guard' && (ea === 'attack' || ea === 'heavy')) {
          const parried = await runParry();
          if (token !== S.token) return;
          if (parried) {
            const pr = fighterEl(e).querySelector('.portrait').getBoundingClientRect();
            FX.spark(pr.left + pr.width / 2, pr.top + pr.height * 0.4, '#bfe4ff', 24, 500);
            Sound.parry(); vibrate(25);
            setLog(L('받아넘겼다! 완벽한 방어 — 상대가 휘청인다.', 'PERFECT PARRY — the enemy reels!'));
            e.status.defDown = Math.max(e.status.defDown, 1);
            e.energy = Math.max(0, e.energy - 15);
            p.energy = Math.min(100, p.energy + 26);
            renderBars(); renderStatus();
            await wait(520);
          } else {
            await doStrike(e, ea, S.enemyGrade, pa);
          }
        } else {
          await doStrike(e, ea, S.enemyGrade, pa);
        }
      }
      if (token !== S.token) return;
      if (p.hp <= 0) return endFight(false, token);
    }

    // tick statuses
    ['stun', 'defDown', 'dodge', 'reflect'].forEach((k) => {
      // stun already consumed by its owner at decision time
    });
    if (p.status.defDown > 0) p.status.defDown--;
    if (e.status.defDown > 0) e.status.defDown--;
    if (p.status.dodge > 0) p.status.dodge--;
    if (e.status.dodge > 0) e.status.dodge--;
    if (p.status.reflect > 0) p.status.reflect--;
    if (e.status.reflect > 0) e.status.reflect--;
    renderStatus(); renderBars();

    S.round++;
    await wait(350);
    if (token !== S.token) return;
    startRound(token);
  }

  /* ---------------- fight end ---------------- */
  async function endFight(win, token) {
    S.running = false;
    S.phase = 'over';
    stopSelectTimer();
    tellEl.style.visibility = 'hidden';
    if (win) {
      S.streak++; S.wins++;
      const rec = Store.get();
      const patch = { bestStreak: Math.max(rec.bestStreak || 0, S.streak) };
      if (!rec.bestRounds || S.round < rec.bestRounds) patch.bestRounds = S.round;
      Store.set(patch);
      Sound.win();
      await wait(650);
      if (token !== S.token) return;
      const isFinal = S.mode === 'tournament' && S.stageIndex >= LADDER.length - 1;
      if (isFinal) return tournamentClear();
      await victoryScreen();
    } else {
      Sound.lose();
      await wait(700);
      if (token !== S.token) return;
      await defeatScreen();
    }
  }

  function victoryScreen() {
    const p = S.player, e = S.enemy;
    const nextLabel = S.mode === 'endless' ? L('다음 연전', 'Next duel') : L('다음 상대', 'Next opponent');
    const html = `
      <div class="eyebrow">VICTORY</div>
      <h3>${L('승리', 'VICTORY')}</h3>
      <div class="sub">${nm(e)} ${L('격파', 'defeated')} · ${L(`${S.round}합`, `${S.round} rounds`)} — ${L('체력 30% 회복', 'heal 30% HP')}</div>
      <div class="stat-line">
        <span>${L('가한 피해', 'Damage dealt')}<b>${nf(S.fightDamage)}</b></span>
        <span>${L('남은 체력', 'HP left')}<b>${nf(p.hp)}</b></span>
        <span>${L('연승', 'Streak')}<b>${S.streak}</b></span>
      </div>
      <div class="menu">
        <button class="btn primary" data-ov="next"><b>${nextLabel}</b></button>
        <button class="btn ghost" data-ov="quit"><b>${L('그만두기', 'Leave')}</b></button>
      </div>`;
    overlayShow(html).then((v) => {
      if (v === 'next') nextFight();
      else toTitle();
    });
  }

  function nextFight() {
    const p = S.player;
    // recovery between fights
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.3));
    p.energy = 32;
    p.status = { stun: 0, defDown: 0, reflect: 0, dodge: 0 };
    if (S.mode === 'tournament') S.stageIndex++;
    else S.wave++;
    S.round = 1;
    S.fightDamage = 0;
    S.history = [];
    S.running = true;
    showScreen('battle');
    startFight();
  }

  async function tournamentClear() {
    const rec = Store.get();
    Store.set({ clears: (rec.clears || 0) + 1, bestStreak: Math.max(rec.bestStreak || 0, S.streak) });
    Sound.win();
    const html = `
      <div class="eyebrow">CHAMPION</div>
      <h3>${L('천하제일', 'PEERLESS')}</h3>
      <div class="big-portrait"><img src="${S.player.img}" alt=""></div>
      <div class="sub">${L('여덟 강자를 모두 꺾고 무투회의 정상에 섰다.', 'Eight champions fall. You stand at the summit.')}</div>
      <div class="quote">“${S.player.quote[LANG]}”</div>
      <div class="stat-line">
        <span>${L('연승', 'Streak')}<b>${S.streak}</b></span>
        <span>${L('최단 결투', 'Fastest win')}<b>${Store.get().bestRounds || '–'}${L('합', 'r')}</b></span>
        <span>${L('제패', 'Clears')}<b>${Store.get().clears || 0}</b></span>
      </div>
      <div class="menu">
        <button class="btn primary" data-ov="endless"><b>${L('무한 연전 도전', 'Try Endless Duel')}</b></button>
        <button class="btn" data-ov="again"><b>${L('다시 무투회', 'Tournament again')}</b></button>
        <button class="btn ghost" data-ov="quit"><b>${L('타이틀로', 'Title')}</b></button>
      </div>`;
    const v = await overlayShow(html);
    if (v === 'endless') { S.mode = 'endless'; resetRun(); startFight(); }
    else if (v === 'again') { S.mode = 'tournament'; resetRun(); startFight(); }
    else toTitle();
  }

  function resetRun() {
    S.stageIndex = 0; S.wave = 1; S.streak = 0; S.wins = 0; S.round = 1;
    S.player = materialize(RAW[S.charId], 1);
    S.player.hp = S.player.maxHp; S.player.energy = 35;
    S.fightDamage = 0; S.history = [];
    S.running = true;
    showScreen('battle');
  }

  async function defeatScreen() {
    const rec = Store.get();
    const reached = S.mode === 'tournament' ? L(`${S.stageIndex + 1}경기`, `match ${S.stageIndex + 1}`) : L(`WAVE ${S.wave}`, `wave ${S.wave}`);
    const html = `
      <div class="eyebrow">DEFEAT</div>
      <h3>${L('패배', 'DEFEAT')}</h3>
      <div class="sub">${nm(S.enemy)}${L('에게 무릎을 꿇었다', ' stands over you')} · ${reached}</div>
      <div class="stat-line">
        <span>${L('연승', 'Streak')}<b>${S.streak}</b></span>
        <span>${L('가한 피해', 'Damage')}<b>${nf(S.fightDamage)}</b></span>
        <span>${L('최고 기록', 'Best')}<b>${rec.bestStreak || S.streak}</b></span>
      </div>
      <div class="quote">${L('한 번의 패배는 끝이 아니다. 칼을 다시 들어라.', 'Defeat is not the end. Take up the blade again.')}</div>
      <div class="menu">
        <button class="btn primary" data-ov="retry"><b>${L('다시 도전', 'Retry')}</b></button>
        <button class="btn" data-ov="char"><b>${L('장수 변경', 'Change warrior')}</b></button>
        <button class="btn ghost" data-ov="quit"><b>${L('타이틀로', 'Title')}</b></button>
      </div>`;
    const v = await overlayShow(html);
    if (v === 'retry') { resetRun(); startFight(); }
    else if (v === 'char') { S.running = false; S.token++; goSelect(); }
    else toTitle();
  }

  function toTitle() {
    S.running = false; S.token++;
    stopSelectTimer();
    overlayResolve();
    overlayEl.classList.remove('show');
    showScreen('title');
  }

  function goSelect() {
    S.running = false; S.token++;
    showScreen('select');
    $('#select-mode-label').textContent = S.mode === 'tournament' ? t('modeTournament') : t('modeEndless');
    renderRoster();
    if (S.charId) selectChar(S.charId, true);
  }

  /* ---------------- help ---------------- */
  function renderHelp() {
    const body = $('#help-body');
    body.innerHTML = L(`
      <div class="help-sec">
        <h5>상성 — 가위바위보</h5>
        <div class="tri"><span class="a">공격</span><i>→</i><span class="d">계략</span><i>→</i><span class="c">방어</span><i>→</i><span class="a">공격</span></div>
        <p>공격은 계략을 끊고, 계략은 방어를 뚫고, 방어는 공격을 흘린다. <b>강공</b>은 방어에 완전히 흘려지지만 그 외에는 압도적이다 (기력 60).</p>
      </div>
      <div class="help-sec">
        <h5>일격의 순간 (QTE)</h5>
        <p>공격·강공을 고르면 바늘이 지나간다. 금색 구간에서 <kbd>Space</kbd> 또는 화면을 탭하라. 한가운데를 맞히면 <b>완벽</b> — 피해가 크게 오른다.</p>
      </div>
      <div class="help-sec">
        <h5>받아넘기기</h5>
        <p>방어를 고른 채 적이 공격해 오면 푸른 링이 나타난다. 그 순간 탭하면 <b>완벽한 방어</b>로 피해를 0으로 만들고 적을 흔든다.</p>
      </div>
      <div class="help-sec">
        <h5>기력과 필살기</h5>
        <p>행동할 때마다 기력이 쌓인다. 100이 되면 장수 고유의 <b>필살기</b>를 쓸 수 있다. 적의 기력이 100이면 필살기가 날아온다 — 방어로 대비하라.</p>
      </div>
      <div class="help-sec">
        <h5>적의 기세</h5>
        <p>매 턴 적의 다음 수가 희미하게 보인다. 지력이 높을수록 정확하다. 완벽한 정보는 없다 — 심리전이다.</p>
      </div>`,
      `
      <div class="help-sec">
        <h5>Match-up triangle</h5>
        <div class="tri"><span class="a">Attack</span><i>→</i><span class="d">Tactic</span><i>→</i><span class="c">Guard</span><i>→</i><span class="a">Attack</span></div>
        <p>Attack cuts a tactic, a tactic pierces guard, guard slips an attack. <b>Heavy</b> is fully slipped by guard but overwhelms everything else (60 KI).</p>
      </div>
      <div class="help-sec">
        <h5>Timing (QTE)</h5>
        <p>When you attack, a needle sweeps the bar. Press <kbd>Space</kbd> or tap inside the gold zone — dead center is <b>PERFECT</b> and hits much harder.</p>
      </div>
      <div class="help-sec">
        <h5>Parry</h5>
        <p>If you guard and the enemy strikes, a blue ring appears. Tap in that instant for a <b>perfect parry</b>: no damage, and the enemy staggers.</p>
      </div>
      <div class="help-sec">
        <h5>KI and ultimates</h5>
        <p>Every action builds KI. At 100 you may unleash your warrior's <b>ultimate</b>. If the enemy's KI reaches 100, an ultimate is coming — guard.</p>
      </div>
      <div class="help-sec">
        <h5>Reading intent</h5>
        <p>Each turn hints at the enemy's next move. Higher Wits means a truer read. Nothing is certain — that is the mind game.</p>
      </div>`);
  }

  /* ---------------- input ---------------- */
  function bind() {
    $('#btn-tournament').addEventListener('click', () => chooseMode('tournament'));
    $('#btn-endless').addEventListener('click', () => chooseMode('endless'));
    $('#btn-help').addEventListener('click', () => { Sound.click(); renderHelp(); $('#help-overlay').classList.add('show'); });
    $('#btn-help-close').addEventListener('click', () => { Sound.click(); $('#help-overlay').classList.remove('show'); resumeTimer(); });
    $('#help-overlay').addEventListener('click', (e) => {
      if (e.target === $('#help-overlay')) { $('#help-overlay').classList.remove('show'); resumeTimer(); }
    });
    $('#btn-select-back').addEventListener('click', () => { Sound.click(); toTitle(); });
    $('#btn-start').addEventListener('click', () => { Sound.click(); startRun(); });
    $('#btn-quit').addEventListener('click', quitPrompt);
    $('#btn-battle-help').addEventListener('click', () => { if (S.overlayResolve) return; Sound.click(); pauseTimer(); renderHelp(); $('#help-overlay').classList.add('show'); });

    $('#btn-lang').addEventListener('click', () => {
      LANG = LANG === 'ko' ? 'en' : 'ko';
      Store.set({ lang: LANG });
      applyI18n();
      refreshRecords();
      if (screens.select.classList.contains('active')) { renderRoster(); $('#select-mode-label').textContent = S.mode === 'tournament' ? t('modeTournament') : t('modeEndless'); }
      if (screens.battle.classList.contains('active')) {
        renderBattle();
        updateActionButtons();
        if (S.tell) showTell();
      }
      if ($('#help-overlay').classList.contains('show')) renderHelp();
    });
    $('#btn-sound').addEventListener('click', () => {
      Sound.init();
      const on = !Sound.on;
      Sound.setOn(on);
      Store.set({ sound: on });
      refreshRecords();
    });

    $$('.act').forEach((b) => {
      b.addEventListener('click', () => chooseAction(b.dataset.act));
    });

    document.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        if ($('#help-overlay').classList.contains('show')) { $('#help-overlay').classList.remove('show'); resumeTimer(); }
      }
      if (S.overlayResolve && (e.code === 'Enter' || e.code === 'Space')) {
        const cont = sheetEl.querySelector('[data-ov="continue"]');
        if (cont) { e.preventDefault(); overlayResolve('continue'); return; }
      }
      if (S.phase === 'select') {
        const map = { Digit1: 'attack', Digit2: 'heavy', Digit3: 'guard', Digit4: 'tactic', KeyQ: 'skill' };
        const a = map[e.code];
        if (a) { e.preventDefault(); chooseAction(a); }
      }
    });

    // unlock audio on first interaction
    const unlock = () => {
      Sound.init();
      if (Sound.on) Sound.bgmStart();
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);
  }

  async function quitPrompt() {
    if (S.phase === 'over') return;
    if (!S.running) { toTitle(); return; }
    Sound.click();
    const v = await overlayShow(`
      <div class="eyebrow">LEAVE</div>
      <h3>${L('그만두시겠습니까?', 'Leave the duel?')}</h3>
      <div class="sub">${L('현재 연승 기록은 저장된다.', 'Your current streak is saved.')}</div>
      <div class="menu">
        <button class="btn" data-ov="stay"><b>${L('계속 싸운다', 'Keep fighting')}</b></button>
        <button class="btn ghost" data-ov="quit"><b>${L('타이틀로', 'Title')}</b></button>
      </div>`);
    if (v === 'quit') toTitle();
  }

  /* ---------------- timer bar element ---------------- */
  function injectTimer() {
    const bar = document.createElement('div');
    bar.className = 'timer-bar';
    bar.innerHTML = '<i id="timer-bar-i"></i>';
    $('#actions').appendChild(bar);
  }

  /* ---------------- init ---------------- */
  function init() {
    const rec = Store.get();
    LANG = rec.lang === 'en' ? 'en' : 'ko';
    Sound.on = rec.sound !== false;
    if (rec.lastChar && ROSTER.indexOf(rec.lastChar) >= 0) S.charId = rec.lastChar;
    applyI18n();
    bind();
    injectTimer();
    renderRoster();
    refreshRecords();
    FX.init();
    S.mode = 'tournament';
    applyI18n();
    window.TKD = { S: S, chooseMode: chooseMode, selectChar: selectChar, startRun: startRun,
      chooseAction: chooseAction, startFight: startFight, nextFight: nextFight, RAW: RAW,
      renderBars: renderBars, renderStatus: renderStatus, showTell: showTell,
      LADDER: LADDER, getLang: function () { return LANG; }, setLang: function (v) { LANG = v; applyI18n(); } };
  }

  init();
})();
