// Стенд ригов, режим «АТАКИ»: все варианты одной атаки рядом, каждый бьёт по соломенному манекену —
// с замахом, стоп-кадром на попадании и отдачей. Выбранный вариант (1/2/3 или клик) уходит в игру.
// ←/→ — какой раздел, TAB — обычный стенд клипов, ESC — в меню.
// После атак — разделы «только просмотр» (GS.SHOWCASE): ключевые анимации всех трёх героев рядом.
GS.SHOWCASE = {
  blasters: { title: 'БЛАСТЕРЫ ГЕРОЕВ', period: 2.2 },
  run: { title: 'БЕГ', period: 2 },
  jump: { title: 'ПРЫЖОК И ПРИЗЕМЛЕНИЕ', period: 2 },
  drop: { title: 'ПРЫЖОК С ВЫСОТЫ', period: 2 },
  hurt: { title: 'УРОН', period: 1.8 },
  fidget: { title: 'ЗАЛИПАНИЕ', period: 4.5 },
  win: { title: 'ПОБЕДА', period: 2.8 },
  die: { title: 'СМЕРТЬ И ВОЗРОЖДЕНИЕ', period: 2.8 },
};
GS.SHOW_WEAPON = { gennadich: 'КОД-БЛАСТЕР </>', sanyara: 'ПАЛИТРА', yurich: 'КРАСНЫЙ ЛАЗЕР' };

GS.RigLabMoves = class RigLabMoves {
  constructor(scene) {
    this.scene = scene;
    this.kinds = [...Object.keys(GS.MOVES), ...Object.keys(GS.SHOWCASE)];
    this.kindIndex = 0;
    this.objs = [];
    this.cols = [];
    this.makeDummy();
  }

  // Соломенное чучело-мишень: столб, мешок, нарисованная мишень.
  makeDummy() {
    if (this.scene.textures.exists('lab/dummy')) return;
    GS.makeTex(this.scene, 'lab/dummy', 18, 34, (p) => {
      p.rect(8, 20, 2, 14, '#6a4a2a');
      p.rect(3, 21, 12, 2, '#6a4a2a');
      p.ellipse(9, 12, 7, 10, '#d8b060');
      p.ellipse(9, 12, 5, 8, '#e8c878');
      p.rect(4, 6, 10, 1, '#a88040'); p.rect(4, 17, 10, 1, '#a88040');
      p.circle(9, 12, 3.2, '#ff5a4a'); p.circle(9, 12, 2, '#fff2d0'); p.circle(9, 12, 1, '#ff5a4a');
      p.rect(7, 1, 4, 2, '#d8b060');
    }, { outline: true });
  }

  ghost(rig, color, ms = 170, alpha = 0.55) {
    if (this.objs.length > 300) this.objs = this.objs.filter((o) => o.active !== false);
    this.objs.push(GS.ghostRig(rig, color, ms, alpha));
  }

  clear() {
    this.objs.forEach((o) => o.active !== false && o.destroy());
    this.objs = [];
    this.cols = [];
  }

  build() {
    this.clear();
    const sc = this.scene;
    const kind = this.kinds[this.kindIndex];
    if (GS.SHOWCASE[kind]) { this.buildShow(kind); return; }
    const M = GS.MOVES[kind];
    const hero = M.hero === 'all' ? 'gennadich' : M.hero;
    const n = M.variants.length;
    const colW = Math.floor(GS.W / n);
    const floor = 268;
    const add = (o) => { this.objs.push(o); return o; };
    add(sc.add.rectangle(0, 0, GS.W, GS.H, 0x1d1445).setOrigin(0).setDepth(-5));
    add(sc.add.rectangle(0, floor, GS.W, GS.H - floor, 0x140e30).setOrigin(0).setDepth(-4));
    add(sc.add.rectangle(0, floor, GS.W, 1, 0x4fe03c).setOrigin(0).setDepth(-4));
    add(GS.text(sc, GS.W / 2, 10, `${M.title}  (${this.kindIndex + 1}/${this.kinds.length})`, { color: '#ffd84a', origin: [0.5, 0], scale: 2 }));
    add(GS.text(sc, GS.W / 2, 340, '←→ РАЗДЕЛ   1-' + n + ' ИЛИ КЛИК — ВЫБРАТЬ   ПРОБЕЛ — МЕДЛЕННО   TAB — КЛИПЫ   ESC — МЕНЮ', { color: '#a8acc4', origin: [0.5, 0] }));
    const chosen = GS.moveIndex(kind);
    M.variants.forEach((v, i) => {
      const x0 = i * colW;
      // Мишень на дистанции удара: катана — вплотную, рывок — в конце рывка, бластер — подальше.
      const heroX = x0 + Math.round(colW * (kind === 'shot' ? 0.22 : 0.3));
      const reachPx = { katana: 66 + (v.lungeAt ? 14 : 0), dash: 90, grid: 0, shot: 140 }[kind];
      const targetX = heroX + reachPx;
      const sel = i === chosen;
      if (sel) {
        add(sc.add.rectangle(x0 + 4, 40, colW - 8, 290, 0x4fe03c, 0.07).setOrigin(0).setDepth(-3));
        add(sc.add.rectangle(x0 + 4, 40, colW - 8, 290).setOrigin(0).setStrokeStyle(1, 0x4fe03c, 0.8).setDepth(-3));
      }
      add(GS.text(sc, x0 + colW / 2, 48, `${i + 1}. ${v.name}`, { color: sel ? '#b4ff5a' : '#e2e4f0', origin: [0.5, 0], scale: sel ? 2 : 1 }));
      add(GS.text(sc, x0 + colW / 2, sel ? 68 : 62, sel ? '>> В ИГРЕ <<' : 'НАЖМИ ' + (i + 1), { color: sel ? '#ffd84a' : '#6a6490', origin: [0.5, 0] }));
      const rig = add(new GS.Skeleton(sc, heroX, floor, GS.heroRig(hero), hero + '/'));
      rig.baseScale = 2;
      rig.setDepth(10);
      const dummy = add(sc.add.image(targetX, floor, 'lab/dummy').setOrigin(0.5, 1).setScale(2).setDepth(5).setVisible(kind !== 'grid'));
      const col = { kind, v, rig, dummy, heroX, targetX, floor, t: 0, freeze: 0, shake: 0, wob: 0, wobV: 0, flash: 0, x: 0, y: 0,
        kick: 0, recoil: 0, bodyKickT: 0, shotT: 0, bullets: [], gfx: add(sc.add.graphics().setDepth(12)), hitDone: false, x0, colW };
      rig.on('ev', (e) => {
        if (e === 'hit') {
          if (v.arc) { const s = rig.boneWorld('armF'); this.objs.push(GS.slashArc(sc, s.x + 32, s.y + 2, 1, v.arc, 2, 14)); }
          this.hit(col, v.stop || 60, v.shake || 2);
        }
        if (e === 'sheathe') {
          GS.Synth.sheathe && GS.Synth.sheathe();
          const s = rig.boneWorld('saya');
          const gl = sc.add.star(s.x, s.y, 4, 2, 7, 0xffe14a).setDepth(14);
          this.objs.push(gl);
          sc.tweens.add({ targets: gl, scale: 0.2, angle: 90, alpha: 0, duration: 220, onComplete: () => gl.destroy() });
        }
      });
      if (kind === 'shot') rig.onIK = () => this.aim(col);
      if (kind === 'grid') rig.onIK = () => this.holdGun(col);
      this.cols.push(col);
      this.restart(col);
    });
  }

  // ——— Разделы «только просмотр»: три героя рядом ———
  buildShow(kind) {
    const sc = this.scene;
    const S = GS.SHOWCASE[kind];
    const heroes = ['gennadich', 'sanyara', 'yurich'];
    const colW = Math.floor(GS.W / heroes.length);
    const floor = 268;
    const add = (o) => { this.objs.push(o); return o; };
    add(sc.add.rectangle(0, 0, GS.W, GS.H, 0x1d1445).setOrigin(0).setDepth(-5));
    add(sc.add.rectangle(0, floor, GS.W, GS.H - floor, 0x140e30).setOrigin(0).setDepth(-4));
    add(sc.add.rectangle(0, floor, GS.W, 1, 0x4fe03c).setOrigin(0).setDepth(-4));
    add(GS.text(sc, GS.W / 2, 10, `${S.title}  (${this.kindIndex + 1}/${this.kinds.length})`, { color: '#ffd84a', origin: [0.5, 0], scale: 2 }));
    const extra = kind === 'blasters' ? `   ВЫСТРЕЛ: ${GS.move('shot').name}` : '';
    add(GS.text(sc, GS.W / 2, 340, '←→ РАЗДЕЛ   ТОЛЬКО ПРОСМОТР' + extra + '   ПРОБЕЛ — МЕДЛЕННО   TAB — КЛИПЫ   ESC — МЕНЮ', { color: '#a8acc4', origin: [0.5, 0] }));
    heroes.forEach((hero, i) => {
      const x0 = i * colW;
      const H = GS.TUNING.heroes[hero];
      if (i) add(sc.add.rectangle(x0, 40, 1, floor - 40, 0x3a2f6a).setOrigin(0).setDepth(-3));
      add(GS.text(sc, x0 + colW / 2, 48, H.name, { color: H.color, origin: [0.5, 0], scale: 2 }));
      if (kind === 'blasters') add(GS.text(sc, x0 + colW / 2, 68, GS.SHOW_WEAPON[hero], { color: '#a8acc4', origin: [0.5, 0] }));
      const heroX = x0 + Math.round(colW * (kind === 'blasters' ? 0.22 : kind === 'hurt' ? 0.6 : 0.5));
      const targetX = heroX + 140;
      const rig = add(new GS.Skeleton(sc, heroX, floor, GS.heroRig(hero), hero + '/'));
      rig.baseScale = 2;
      rig.setDepth(10);
      const dummy = add(sc.add.image(targetX, floor, 'lab/dummy').setOrigin(0.5, 1).setScale(2).setDepth(5).setVisible(kind === 'blasters'));
      const col = { show: kind, hero, H, v: GS.shotMotion(hero), rig, dummy, heroX, targetX, floor, x0, colW, t: 0, x: 0, y: 0, vx: 0, vy: 0,
        freeze: 0, shake: 0, wob: 0, wobV: 0, flash: 0, kick: 0, recoil: 0, bodyKickT: 0, shotT: 0, hue: 0, bullets: [],
        gfx: add(sc.add.graphics().setDepth(12)) };
      // Бластер в руках — как в игре: целится при стрельбе, иначе держит у бедра.
      const armed = kind === 'blasters' || kind === 'run' || kind === 'jump' || kind === 'drop';
      if (kind === 'blasters') rig.onIK = () => this.aim(col);
      // Во время сальто бластер не держит — руки в группировке.
      else if (armed) rig.onIK = () => { if (rig.clipName === 'jump2' || rig.clipName === 'land_hard') { rig.ik.armF = null; rig.ik.armB = null; rig.worldRot.gun = (rig.clipName === 'jump2' ? 0.8 : 1.0) - Math.PI / 2; rig.showSlot('gun', true); } else { rig.showSlot('gun', true); this.holdGun(col); } };
      col.armed = armed;
      this.cols.push(col);
      this.restartShow(col);
    });
  }

  restartShow(col) {
    const { rig, show } = col;
    col.t = 0; col.x = 0; col.y = 0; col.vx = 0; col.vy = 0; col.phase = 0; col.shotT = 0; col.hue = 0;
    col.bullets.forEach((b) => b.img.destroy());
    col.bullets = [];
    rig.setTintAll(null);
    rig.setAlpha(1);
    GS.unspinRig(rig);
    rig.showSlot('gun', col.armed);
    const first = { run: 'run', fidget: 'fidget', win: 'win' }[show] || 'idle';
    // Зацикленные клипы (бег, залипание, победа) не перезапускаем по кругу раздела — иначе рывок посреди цикла.
    const looped = rig.clips[first] && rig.clips[first].loop && rig.clipName === first;
    if (!looped) { rig.play(first, { restart: true }); rig.fadeFrom = null; }
  }

  // Выстрел героя его собственным оружием: текстура, цвет, звук, у «Палитры» — два ствола и цвета по кругу.
  showFire(col) {
    const sc = this.scene;
    const { rig, hero, v } = col;
    col.kick = v.kick * GS.DEG; col.recoil = v.push; col.bodyKickT = v.body ? 0.05 : 0;
    const mz = rig.def.muzzle || [2, 10];
    const m = rig.boneWorld('gun', mz[0], mz[1]);
    let tex, color;
    if (hero === 'sanyara') {
      const h = col.hue % 3;
      m.y += col.hue % 2 ? 4 : -4;
      tex = 'shot/hue' + h; color = GS.HUE_SHOTS[h].color;
      GS.Synth.shootHue(col.hue);
      col.hue++;
    } else if (hero === 'yurich') {
      tex = 'shot/red'; color = 0xff5a4a; GS.Synth.shootRed();
    } else {
      tex = 'shot/code' + GS.util.randInt(0, 3); color = 0x8cff3a; GS.Synth.shootCode();
    }
    const img = sc.add.image(m.x, m.y, tex).setScale(2).setDepth(12);
    this.objs.push(img);
    col.bullets.push({ img, color });
    const fl = sc.add.circle(m.x, m.y, 5, color).setDepth(13);
    this.objs.push(fl);
    sc.tweens.add({ targets: fl, alpha: 0, scale: 0.3, duration: 70, onComplete: () => fl.destroy() });
  }

  stepShow(col, dt) {
    const sc = this.scene;
    const { rig, show, hero, H } = col;
    const S = GS.SHOWCASE[show];
    col.t += dt;
    const t = col.t;
    if (t >= S.period) { this.restartShow(col); return; }
    const g = col.gfx;
    g.clear();
    const zoomY = 0.6; // прыжки по высоте ужаты, чтобы герой не залезал на подписи
    if (show === 'blasters') {
      col.kick *= Math.exp(-dt * 22);
      col.recoil = Math.max(0, col.recoil - dt * 20);
      col.bodyKickT -= dt;
      col.shotT -= dt;
      if (t > 0.3 && t < 1.6 && col.shotT <= 0) { col.shotT = H.shot.interval; this.showFire(col); }
      const sp = H.shot.speed * 2;
      col.bullets = col.bullets.filter((b) => {
        b.img.x += sp * dt;
        if (b.img.x < col.targetX - 8) return true;
        col.wobV += 5; col.flash = 0.04;
        const sp2 = sc.add.circle(b.img.x, b.img.y, 3, b.color).setDepth(13);
        this.objs.push(sp2);
        sc.tweens.add({ targets: sp2, scale: 2.5, alpha: 0, duration: 140, onComplete: () => sp2.destroy() });
        b.img.destroy();
        return false;
      });
    } else if (show === 'run') {
      // Бег на месте: «пол» уезжает назад со скоростью бега.
      const sp = GS.TUNING.player.runSpeed * 2;
      g.fillStyle(0x4fe03c, 0.6);
      for (let k = 0; k < 10; k++) {
        const x = col.x0 + (((k * 24 - t * sp) % col.colW) + col.colW) % col.colW;
        g.fillRect(Math.round(x), col.floor + 4, 8, 2);
      }
    } else if (show === 'jump' || show === 'drop') {
      // Прыжок по игровой физике: взлёт → падение (тяжелее) → приземление. Юрич — «шаг по воздуху» на втором прыжке.
      // «С высоты» — падение сверху и жёсткое приземление.
      const T = GS.TUNING;
      if (col.phase === 0 && show === 'drop') { col.phase = 1; col.y = -150; col.vy = 0; rig.play('fall', { restart: true }); }
      if (col.phase === 0 && t > 0.25) { col.phase = 1; col.vy = -T.player.jumpVelocity; rig.play('jump', { restart: true }); GS.Synth.jump(); }
      if (col.phase === 1 || col.phase === 2) {
        col.vy = Math.min(T.maxFall, col.vy + T.gravity * (col.vy > 0 ? T.fallGravityMul : 1) * dt);
        col.y += col.vy * dt * zoomY * 2;
        col.flipT = (col.flipT || 0) - dt;
        if (show === 'jump' && col.phase === 1 && H.airJumps && col.vy > -40) {
          col.phase = 2; col.vy = -H.airJumpVelocity; GS.Synth.jump();
          const flip = rig.clips.jump2;
          col.flipT = flip ? flip.dur : 0;
          rig.play(flip ? 'jump2' : 'jump', { restart: true });
          const ring = sc.add.circle(rig.x, rig.y + 2, 8).setStrokeStyle(2, 0xffffff).setDepth(9);
          this.objs.push(ring);
          sc.tweens.add({ targets: ring, scaleX: 3, scaleY: 1, alpha: 0, duration: 220, onComplete: () => ring.destroy() });
        }
        if (col.flipT > 0) {
          if (col.flipT > 0.18 && Math.floor(t / 0.05) !== Math.floor((t - dt) / 0.05)) this.ghost(rig, 0xff3a3a, 120, 0.3);
        } else {
          const want = col.vy < 0 ? 'jump' : 'fall';
          if (rig.clipName !== want) rig.play(want);
        }
        if (col.y >= 0 && col.vy > 0) {
          const hard = show === 'drop' && rig.clips.land_hard;
          col.y = 0; col.vy = 0; col.phase = 3; col.flipT = 0;
          col.landT = hard ? rig.clips.land_hard.dur : 0.15;
          rig.play(hard ? 'land_hard' : 'land', { restart: true }); GS.Synth.land();
          if (hard) { col.freeze = 0.05; col.shake = 2; }
        }
      } else if (col.phase === 3) {
        col.landT -= dt;
        if (col.landT <= 0) { col.phase = 4; rig.play('idle'); }
      }
    } else if (show === 'hurt') {
      // Урон: вспышка, отброс с подскоком, оглушение, мигание неуязвимости.
      const T = GS.TUNING.player;
      if (col.phase === 0 && t > 0.35) {
        col.phase = 1; col.vx = -T.knockbackX; col.vy = -T.knockbackY * 0.6; col.hurtT = 0;
        rig.play('hurt', { restart: true }); rig.setTintAll(0xffffff); GS.Synth.hurt();
        col.freeze = 0.06; col.shake = 2;
      }
      if (col.phase === 1) {
        col.hurtT += dt;
        if (col.hurtT > 0.02) rig.setTintAll(null);
        col.vy += GS.TUNING.gravity * dt;
        col.y = Math.min(0, col.y + col.vy * dt * zoomY * 2);
        col.vx *= Math.exp(-dt * 6);
        col.x += col.vx * dt * 2 * 0.5;
        if (col.hurtT > T.hurtStun && col.y >= 0 && rig.clipName === 'hurt') rig.play('idle');
        rig.setAlpha(col.hurtT > 0.1 && col.hurtT < 1.1 && Math.floor(col.hurtT * 14) % 2 === 0 ? 0.3 : 1);
      }
    } else if (show === 'die') {
      // Как в игре (Player.die/updateDead): подлёт назад-вверх, кувырки рывками по 90°, падает за край и гаснет.
      if (col.phase === 0 && t > 0.3) { col.phase = 1; rig.play('die', { restart: true }); rig.setTintAll(0xffffff); GS.Synth.die(); col.dieT = 0; col.vy = -330; }
      if (col.phase === 1) {
        col.dieT += dt;
        if (col.dieT > 0.08) rig.setTintAll(null);
        col.vy += GS.TUNING.gravity * dt;
        col.y += col.vy * dt * 0.45;
        col.x -= 60 * dt * 0.45;
        GS.spinRig(rig, -90 * Math.floor(col.dieT / 0.09));
        if (col.dieT > 1.0) rig.setAlpha(Math.max(0, 1 - (col.dieT - 1.0) / 0.35));
        if (col.dieT > 1.5) { col.phase = 2; col.x = 0; col.y = 0; GS.unspinRig(rig); rig.setAlpha(1); rig.play('respawn', { restart: true }); GS.Synth.respawn(); col.dieT = 0; }
      } else if (col.phase === 2) {
        col.dieT += dt;
        if (col.dieT > 0.5 && rig.clipName === 'respawn') rig.play('idle');
      }
    }
    rig.x = Math.round(col.heroX + col.x);
    rig.y = Math.round(col.floor + col.y);
    rig.tick(dt);
  }

  restart(col) {
    const { rig, kind, v } = col;
    col.t = 0; col.x = 0; col.y = 0; col.hitDone = false; col.shotT = 0; col.fired = 0;
    GS.unspinRig(rig);
    rig.x = col.heroX; rig.y = col.floor;
    if (kind === 'katana') {
      rig.showSlot('gun', false);
      rig.play(v.clip, { restart: true });
    } else if (kind === 'dash' || kind === 'grid') {
      rig.showSlot('gun', kind === 'grid');
      rig.play(v.clip, { restart: true });
    } else {
      rig.showSlot('gun', true);
      rig.play('idle', { restart: true });
    }
    rig.fadeFrom = null;
  }

  // Попадание: стоп-кадр (риг не тикает), тряска колонки, мишень качается и вспыхивает.
  hit(col, stop, shake) {
    col.freeze = stop / 1000;
    col.shake = shake;
    col.wobV += 14 * (col.rig.facing || 1);
    col.flash = 0.08;
    GS.Synth.hit && GS.Synth.hit();
    const x = col.targetX, y = col.floor - 34;
    const ring = this.scene.add.circle(x, y, 6).setStrokeStyle(2, 0xffffff).setDepth(13);
    this.objs.push(ring);
    this.scene.tweens.add({ targets: ring, scale: 3, alpha: 0, duration: 200, onComplete: () => ring.destroy() });
  }

  // Бластер: IK к рукояти, подброс ствола и отдача — как у героя в игре.
  aim(col) {
    const r = col.rig;
    const sh = r.bones.armF;
    const a = -col.kick;
    const R = r.def.reach || 7;
    const reach = R - col.recoil;
    const low = Math.abs(a) < 0.3 ? (r.def.hipLow || 6) : 1;
    const gx = sh.wx + Math.cos(a) * reach, gy = sh.wy + Math.sin(a) * reach + low;
    r.ik.armF = { x: gx, y: gy, bend: -1 };
    r.ik.armB = { x: gx + Math.cos(a) * 5, y: gy + Math.sin(a) * 5, bend: -1 };
    r.worldRot.gun = a - Math.PI / 2;
    r.addPos.torsoX = col.bodyKickT > 0 ? -col.v.body : 0;
    r.eyesOverride = 'angry';
  }

  // Бластер в руке, не целясь (как у героя в игре во время сетки): передняя рука опущена вперёд.
  holdGun(col) {
    const r = col.rig;
    const sh = r.bones.armF;
    const a = 0.5, R = (r.def.reach || 7) - 1;
    const gx = sh.wx + Math.cos(a) * R, gy = sh.wy + Math.sin(a) * R + 2;
    r.ik.armF = { x: gx, y: gy, bend: -1 };
    r.worldRot.gun = a - Math.PI / 2;
  }

  update(dt) {
    this.cols.forEach((col) => this.step(col, dt));
  }

  step(col, dt) {
    const { rig, kind, v } = col;
    // Мишень: пружина.
    col.wobV += (-col.wob * 120 - col.wobV * 9) * dt;
    col.wob += col.wobV * dt;
    col.dummy.setAngle(col.wob);
    col.flash -= dt;
    if (col.flash > 0) col.dummy.setTintFill(0xffffff); else col.dummy.clearTint();
    if (col.freeze > 0) {
      col.freeze -= dt;
      rig.x = col.heroX + col.x + Math.round((Math.random() - 0.5) * col.shake * 2);
      return;
    }
    if (col.show) { this.stepShow(col, dt); return; }
    col.t += dt;
    const t = col.t;
    const period = kind === 'shot' ? 2.2 : (rig.clips[v.clip] ? rig.clips[v.clip].dur : 0.3) + 1.1;
    if (t >= period) { this.restart(col); return; }

    if (kind === 'katana') {
      // Выпад: скорость выпада как в игре, но в пикселях стенда (×2) и с торможением.
      const start = v.lungeAt || 0;
      if (t > start && t < start + 0.25) col.x += 120 * v.lunge * 2 * dt * Math.max(0, 1 - (t - start) / 0.25) * 0.6;
      const [g0, g1] = v.ghostWin || [0.04, 0.2];
      if (v.ghosts && t > g0 && t < g1 && Math.floor(t / 0.035) !== Math.floor((t - dt) / 0.035)) this.ghost(rig, v.ghosts);
    } else if (kind === 'dash') {
      if (t < 0.2) {
        col.x += 400 * 2 * 0.35 * dt;
        if (v.ghosts && Math.floor(t / 0.035) !== Math.floor((t - dt) / 0.035)) this.ghost(rig, v.ghosts);
      } else if (!col.hitDone && t < 0.3) { col.hitDone = true; this.hit(col, 50, 2); }
      if (t > 0.2 && rig.clipName !== 'idle') rig.play('idle');
      if (t > 0.6) col.x = Math.max(0, col.x - 300 * dt);
    } else if (kind === 'grid') {
      // Прыжок с сетки: вверх и вниз по параболе, сетка под ногами.
      const g = col.gfx;
      g.clear();
      if (t < 0.7) {
        g.lineStyle(1, 0xb08cff, Math.max(0, 1 - t / 0.7)).strokeRect(col.heroX - 22, col.floor - 2, 44, 4);
        for (let i = -20; i <= 20; i += 5) g.lineBetween(col.heroX + i, col.floor - 2, col.heroX + i, col.floor + 2);
      }
      if (v.ghosts && t > 0.06 && t < 0.3 && Math.floor(t / 0.035) !== Math.floor((t - dt) / 0.035)) this.ghost(rig, v.ghosts);
      const jt = Math.max(0, t - 0.04);
      col.y = jt < 0.7 ? -Math.max(0, 250 * jt - 0.5 * 760 * jt * jt) * 0.5 : 0;
      if (t > 0.3 && rig.clipName !== (col.y < -1 ? 'fall' : 'idle')) rig.play(col.y < -1 ? 'fall' : 'idle');
    } else if (kind === 'shot') {
      col.kick *= Math.exp(-dt * 22);
      col.recoil = Math.max(0, col.recoil - dt * 20);
      col.bodyKickT -= dt;
      col.shotT -= dt;
      if (t > 0.3 && t < 1.5 && col.shotT <= 0) {
        col.shotT = 0.16;
        col.kick = v.kick * GS.DEG; col.recoil = v.push; col.bodyKickT = v.body ? 0.05 : 0;
        const m = rig.boneWorld('gun', (rig.def.muzzle || [2, 10])[0], (rig.def.muzzle || [2, 10])[1]);
        col.bullets.push({ x: m.x, y: m.y });
        const fl = this.scene.add.circle(m.x, m.y, 4, 0xb4ff5a).setDepth(13);
        this.scene.tweens.add({ targets: fl, alpha: 0, scale: 0.3, duration: 70, onComplete: () => fl.destroy() });
      }
      const g = col.gfx;
      g.clear();
      col.bullets = col.bullets.filter((b) => {
        b.x += 520 * dt;
        if (b.x >= col.targetX - 8) { col.wobV += 5; col.flash = 0.05; return false; }
        g.fillStyle(0xb4ff5a, 1).fillRect(Math.round(b.x) - 4, Math.round(b.y) - 1, 8, 3);
        return true;
      });
    }
    rig.x = Math.round(col.heroX + col.x);
    rig.y = Math.round(col.floor + col.y);
    rig.tick(dt);
  }

  input(k, J) {
    const n = this.cols.length;
    if (J(k.RIGHT)) { this.kindIndex = (this.kindIndex + 1) % this.kinds.length; this.build(); return; }
    if (J(k.LEFT)) { this.kindIndex = (this.kindIndex + this.kinds.length - 1) % this.kinds.length; this.build(); return; }
    const nums = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];
    for (let i = 0; i < n; i++) if (k[nums[i]] && J(k[nums[i]])) { this.choose(i); return; }
  }

  click(x) {
    if (GS.SHOWCASE[this.kinds[this.kindIndex]]) return;
    const n = this.cols.length;
    const i = Math.floor(x / (GS.W / n));
    if (i >= 0 && i < n) this.choose(i);
  }

  choose(i) {
    if (GS.SHOWCASE[this.kinds[this.kindIndex]]) return;
    GS.setMove(this.kinds[this.kindIndex], i);
    GS.Synth.menuSelect();
    this.build();
  }
};
