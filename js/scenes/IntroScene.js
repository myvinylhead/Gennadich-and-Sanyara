// Вступление перед меню: «НАЖМИ ЛЮБУЮ КЛАВИШУ» с Геннадичем и уточкой (нажатие разрешает звук) → заставка «ДИЗТЕХИ ГЕЙМС ПРЕДСТАВЛЯЮТ» →
// ролик media/intro.mp4 (пропускается любой клавишей) → титул.
// Ролик — обычный <video> поверх холста: так он играет и при запуске двойным кликом (file://).
GS.INTRO_VIDEO = 'media/intro.mp4';

GS.IntroScene = class IntroScene extends Phaser.Scene {
  constructor() { super('Intro'); }

  create() {
    GS.Music.stop(0); // При повторном запуске из меню оставляем только звук интро.
    const W = GS.W, H = GS.H;
    this.cameras.main.setBackgroundColor('#07051a');
    this.phase = null;
    this.video = null;
    this.hint = null;
    this.videoGate = null;
    this.left = false;
    this.stars = this.add.tileSprite(0, 0, W, H, 'bg/stars1').setOrigin(0).setAlpha(0.5);
    GS.extendMenu(this, this.stars);

    // Любая клавиша, клик или кнопка геймпада.
    this.onKey = (e) => { if (!e || !e.repeat) this.press(); };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('pointerdown', this.onKey);
    if (this.input.gamepad) this.input.gamepad.on('down', this.onKey);
    this.events.once('shutdown', () => this.cleanup());

    // Звук уже разрешён (повтор из меню) — сразу заставка; иначе сначала просим нажать клавишу.
    if (GS.Synth.ctx) this.splash();
    else this.gate();
  }

  // ——— «Нажми любую клавишу»: Геннадич подбрасывает резиновую уточку ———
  gate() {
    this.phase = 'gate';
    const W = GS.W, H = GS.H;
    const fy = Math.round(H / 2 + 50);
    const glow = this.add.image(W / 2, fy - 40, 'glow/green').setScale(5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.16);
    const floor = this.add.rectangle(W / 2, fy, 110, 1, GS.hex('#4fe03c')).setAlpha(0.7);
    const rig = new GS.Skeleton(this, W / 2, fy, GS.heroRig('gennadich'), 'gennadich/');
    rig.baseScale = 3;
    rig.play('fidget');
    rig.showSlot('gun', false);
    this.gateRig = rig;
    this.gateTxt = GS.text(this, W / 2, fy + 28, GS.Touch ? 'КОСНИСЬ ЭКРАНА' : 'НАЖМИ ЛЮБУЮ КЛАВИШУ', { color: '#b4ff5a', origin: [0.5, 0.5], scale: 2 });
    this.gateObjs = [glow, floor, rig, this.gateTxt];
    this.quackLoop = -1;
  }

  // Облачко «КРЯ» у уточки.
  quackText(x, y, big) {
    const t = GS.text(this, x, y, big ? 'КРЯ!' : 'КРЯ?', { color: '#ffe14a', origin: [0.5, 0.5], scale: big ? 3 : 2 });
    this.tweens.add({ targets: t, y: y - (big ? 26 : 14), alpha: 0, delay: big ? 250 : 200, duration: big ? 450 : 350, onComplete: () => t.destroy() });
    return t;
  }

  leaveGate() {
    this.phase = 'gateOut';
    GS.Synth.quack();
    const d = this.gateRig.boneWorld('handF');
    this.quackText(d.x + 34, d.y - 24, true);
    GS.cameraShake(this, 120, 0.004);
    this.tweens.add({ targets: this.gateObjs, alpha: 0, delay: 300, duration: 300 });
    this.time.delayedCall(700, () => {
      this.gateObjs.forEach((o) => o.destroy());
      this.gateObjs = null; this.gateRig = null; this.gateTxt = null;
      this.splash();
    });
  }

  press() {
    if (this.phase === 'gate') {
      GS.Synth.unlock();
      this.leaveGate();
    } else if (this.phase === 'splash') {
      // Пропуск заставки — сразу к ролику (не раньше чем через полсекунды, чтобы не проскочить её тем же нажатием).
      if (this.time.now - this.splashAt > 500) this.playVideo();
    } else if (this.phase === 'video') {
      if (performance.now() - this.videoAt > 400) this.finish(true);
    }
  }

  // ——— Заставка студии (эффекты в духе pixelfx: «Pixel dissolve» наоборот + «Lightning strike») ———
  // Пиксели букв слетаются со всего экрана и собирают «ДИЗТЕХИ» → в слово бьёт молния: вспышка, тряска, искры →
  // впечатывается «ГЕЙМС» → по буквам изредка пробегают электрические дуги.
  splash() {
    this.phase = 'splash';
    this.splashAt = this.time.now;
    const W = GS.W, cy = Math.round(GS.H / 2 - 18), sc = 4;
    this.cy = cy;
    this.glow = this.add.image(W / 2, cy + 8, 'glow/green').setScale(0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
    const word = 'ДИЗТЕХИ';
    const total = GS.Font.width(word) * sc;
    let x = Math.round(W / 2 - total / 2);
    this.letters = [];
    this.pix = [];
    this.dots = [];
    let last = 0;
    [...word].forEach((ch, i) => {
      const lw = (GS.Font.width(ch) + 1) * sc; // буква + промежуток, как в GS.Font.width(word)
      const ghostG = GS.text(this, x, cy, ch, { color: '#4fe03c', scale: sc, origin: [0, 0.5] }).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
      const ghostV = GS.text(this, x, cy, ch, { color: '#b08cff', scale: sc, origin: [0, 0.5] }).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
      const main = GS.text(this, x, cy, ch, { color: '#ffffff', scale: sc, origin: [0, 0.5] }).setAlpha(0);
      this.letters.push({ main, ghostG, ghostV, x, at: Infinity });
      // Пиксели буквы: каждый прилетает со своей точки на краю экрана.
      GS.Font.glyph(GS.Font.norm(ch)).forEach((row, j) => {
        for (let k = 0; k < row.length; k++) {
          if (row[k] !== '#') continue;
          const tx = x + k * sc, ty = cy - 3 * sc + j * sc;
          this.pix.push({ x: tx + sc / 2, y: ty + sc / 2 });
          const ang = Math.random() * Math.PI * 2, dist = GS.util.rand(180, 360);
          const col = [0xffffff, 0x4fe03c, 0xb08cff, 0x8cf2ff][(Math.random() * 4) | 0];
          const d = this.add.rectangle(Math.round(W / 2 + Math.cos(ang) * dist), Math.round(cy + Math.sin(ang) * dist * 0.7), sc, sc, col).setOrigin(0);
          const delay = 120 + i * 60 + Math.random() * 180;
          last = Math.max(last, delay + 650);
          this.tweens.add({ targets: d, x: tx, y: ty, delay, duration: 650, ease: 'Cubic.out', onComplete: () => d.setFillStyle(0xffffff) });
          this.dots.push(d);
        }
      });
      x += lw;
    });
    this.wordX = [Math.round(W / 2 - total / 2), x - sc];
    this.games = GS.text(this, W / 2, cy + 30, 'ГЕЙМС', { color: '#ffe14a', scale: 2, origin: [0.5, 0.5] }).setAlpha(0);
    this.presents = GS.text(this, W / 2, cy + 58, 'ПРЕДСТАВЛЯЮТ', { color: '#a8acc4', origin: [0.5, 0.5] }).setAlpha(0);
    this.sparks = [];
    this.arcT = Infinity;
    GS.Synth.assemble();
    this.time.delayedCall(last + 60, () => this.strike());
    // Затемнение и ролик.
    this.time.delayedCall(last + 2700, () => {
      if (this.phase !== 'splash') return;
      this.cameras.main.fadeOut(400, 7, 5, 26);
      this.cameras.main.once('camerafadeoutcomplete', () => { if (this.phase === 'splash') this.playVideo(); });
    });
  }

  // Удар молнии в собранное слово.
  strike() {
    if (this.phase !== 'splash') return;
    const W = GS.W, cy = this.cy;
    const ix = Math.round(W / 2 + GS.util.rand(-24, 24)), iy = cy - 14;
    this.dots.forEach((d) => d.destroy());
    this.dots = [];
    const now = this.time.now - this.splashAt;
    this.letters.forEach((L) => { L.at = now; });
    GS.Synth.thunder();
    GS.screenFlash(this, 150, 0xdcffe6, 1);
    GS.cameraShake(this, 280, 0.012);
    this.tweens.add({ targets: this.glow, scale: 7, duration: 600, ease: 'Cubic.out' });
    // Молния: три перерисовки с новым изломом, потом гаснет.
    const g = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const draw = () => { g.clear(); this.drawBolt(g, Math.round(ix + GS.util.rand(-40, 40)), -8, ix, iy); };
    draw();
    this.time.delayedCall(60, draw);
    this.time.delayedCall(120, draw);
    this.tweens.add({ targets: g, alpha: 0, delay: 170, duration: 260, onComplete: () => g.destroy() });
    // Кольцо удара и искры.
    const ring = this.add.circle(ix, iy, 6).setStrokeStyle(2, 0x8cf2ff).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scale: 9, alpha: 0, duration: 420, ease: 'Cubic.out', onComplete: () => ring.destroy() });
    for (let i = 0; i < 34; i++) {
      const a = -Math.PI * GS.util.rand(0.05, 0.95), v = GS.util.rand(80, 260);
      const r = this.add.rectangle(ix, iy, 2, 2, [0xffffff, 0x8cf2ff, 0xb4ff5a][i % 3]).setBlendMode(Phaser.BlendModes.ADD);
      this.sparks.push({ r, vx: Math.cos(a) * v * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * v, life: GS.util.rand(0.4, 0.9) });
    }
    // «ГЕЙМС» впечатывается, «ПРЕДСТАВЛЯЮТ» проявляется.
    this.time.delayedCall(260, () => {
      if (this.phase !== 'splash') return;
      this.games.setAlpha(1).setScale(6);
      GS.Synth.logo();
      this.tweens.add({ targets: this.games, scale: 2, duration: 200, ease: 'Back.out', onComplete: () => GS.cameraShake(this, 90, 0.005) });
    });
    this.tweens.add({ targets: this.presents, alpha: 1, delay: 800, duration: 400 });
    this.arcT = 0.5;
  }

  // Ломаная молния пиксельными квадратиками: широкое свечение + белая сердцевина + две отростка-ветки.
  drawBolt(g, x0, y0, x1, y1) {
    const pts = [[x0, y0]];
    const n = 9;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      pts.push([x0 + (x1 - x0) * t + GS.util.rand(-16, 16) * (1 - t * 0.6), y0 + (y1 - y0) * t]);
    }
    pts.push([x1, y1]);
    const seg = (a, b, w, col, alpha) => {
      g.fillStyle(col, alpha);
      const len = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let s = 0; s <= len; s += 2) {
        const x = a[0] + (b[0] - a[0]) * s / len, y = a[1] + (b[1] - a[1]) * s / len;
        g.fillRect(Math.round(x - w / 2), Math.round(y), w, 2);
      }
    };
    const path = (p, w, col, alpha) => { for (let i = 1; i < p.length; i++) seg(p[i - 1], p[i], w, col, alpha); };
    const branches = [3, 6].map((k) => {
      const [bx, by] = pts[k], dir = Math.random() < 0.5 ? -1 : 1;
      return [[bx, by], [bx + dir * GS.util.rand(14, 24), by + GS.util.rand(10, 18)], [bx + dir * GS.util.rand(26, 40), by + GS.util.rand(22, 34)]];
    });
    [pts, ...branches].forEach((p, i) => {
      path(p, i ? 5 : 9, 0x3cc8ff, 0.35);
      path(p, i ? 1 : 3, 0xffffff, 1);
    });
  }

  // Электрическая дуга между двумя пикселями букв (живёт пару кадров).
  arc() {
    const P = this.pix;
    const a = P[(Math.random() * P.length) | 0];
    let b = a;
    for (let k = 0; k < 12; k++) { const c = P[(Math.random() * P.length) | 0]; const d = Math.hypot(c.x - a.x, c.y - a.y); if (d > 14 && d < 46) { b = c; break; } }
    if (b === a) return;
    const g = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const pts = [[a.x, a.y]];
    for (let i = 1; i < 4; i++) pts.push([a.x + (b.x - a.x) * i / 4 + GS.util.rand(-5, 5), a.y + (b.y - a.y) * i / 4 + GS.util.rand(-5, 5)]);
    pts.push([b.x, b.y]);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
      for (let s = 0; s <= len; s += 1) {
        const x = Math.round(x0 + (x1 - x0) * s / len), y = Math.round(y0 + (y1 - y0) * s / len);
        g.fillStyle(0x3cc8ff, 0.5).fillRect(x - 1, y - 1, 3, 3);
        g.fillStyle(0xffffff, 1).fillRect(x, y, 1, 1);
      }
    }
    this.time.delayedCall(90, () => g.destroy());
    if (Math.random() < 0.6) GS.Synth.zap();
  }

  // ——— Ролик ———
  playVideo() {
    if (this.phase === 'video' || this.left) return;
    this.phase = 'video';
    this.videoAt = performance.now();
    if (GS.QUERY.novideo) { this.finish(); return; }
    // При раннем запуске ролика заставка студии ещё видна под видео.
    if (!this.cameras.main.fadeEffect.isComplete) this.cameras.main.fade(1, 7, 5, 26, true);
    const v = document.createElement('video');
    v.src = GS.INTRO_VIDEO;
    v.playsInline = true;
    v.preload = 'auto';
    v.volume = Math.max(0, Math.min(1, GS.Save.data.settings.music));
    v.muted = GS.Synth.muted;
    v.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:20';
    const hint = document.createElement('div');
    hint.textContent = GS.Touch ? 'КОСНИСЬ, ЧТОБЫ ПРОПУСТИТЬ' : 'ЛЮБАЯ КЛАВИША — ПРОПУСТИТЬ';
    hint.style.cssText = 'position:fixed;right:16px;bottom:12px;z-index:21;font:bold 12px/1 monospace;letter-spacing:1px;'
      + 'color:#b4ff5a;opacity:0;transition:opacity .6s;pointer-events:none;text-shadow:0 0 6px #000';
    document.body.append(v, hint);
    this.video = v;
    this.hint = hint;
    setTimeout(() => { if (this.hint) this.hint.style.opacity = '0.65'; }, 800);
    v.addEventListener('ended', () => this.finish());
    v.addEventListener('error', () => this.finish());
    const start = () => {
      if (this.left || this.video !== v) return;
      v.muted = GS.Synth.muted;
      const p = v.play();
      if (p?.then) p.then(() => {
        this.videoGate?.remove();
        this.videoGate = null;
      }).catch(() => this.showVideoGate(start));
    };
    // На телефоне запуск звукового видео привязываем к отдельному касанию.
    if (GS.Touch && !v.muted && v.volume > 0) this.showVideoGate(start);
    else start();
  }

  showVideoGate(start) {
    if (this.left || !this.video || this.videoGate) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '▶ СМОТРЕТЬ СО ЗВУКОМ';
    button.setAttribute('aria-label', 'Запустить вступительный ролик со звуком');
    button.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:22;'
      + 'min-height:56px;padding:12px 18px;border:3px solid #b08cff;background:#1d1445;color:#b4ff5a;'
      + 'font:bold 16px/1.3 monospace;white-space:nowrap;touch-action:manipulation;cursor:pointer';
    button.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); start(); });
    button.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); start(); }
    });
    document.body.append(button);
    this.videoGate = button;
  }

  finish(skipped = false) {
    if (this.left) return;
    this.left = true;
    GS.introSeen = true;
    const go = () => this.scene.start('Title');
    // При пропуске оставляем видео непрозрачным до смены сцены. Его снимет cleanup.
    if (this.video && !skipped) {
      const v = this.video;
      v.style.transition = 'opacity .35s';
      v.style.opacity = '0';
      if (this.hint) this.hint.style.opacity = '0';
      setTimeout(() => { this.removeVideo(); go(); }, 350);
    } else go();
  }

  removeVideo() {
    if (this.videoGate) { this.videoGate.remove(); this.videoGate = null; }
    if (this.video) { this.video.pause(); this.video.removeAttribute('src'); this.video.load(); this.video.remove(); this.video = null; }
    if (this.hint) { this.hint.remove(); this.hint = null; }
  }

  cleanup() {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('pointerdown', this.onKey);
    if (this.input.gamepad) this.input.gamepad.off('down', this.onKey);
    this.removeVideo();
  }

  update(time, delta) {
    const dt = delta / 1000;
    if (this.stars) this.stars.tilePositionX += dt * 4;
    // Экран «нажми клавишу»: Геннадич с уточкой; на вершине подброса — «КРЯ?».
    if (this.gateRig) {
      this.gateRig.tick(dt);
      const loop = Math.floor(this.gateRig.clipTime / this.gateRig.clips.fidget.dur);
      const ct = this.gateRig.clipTime % this.gateRig.clips.fidget.dur;
      if (this.phase === 'gate' && ct > 0.9 && loop !== this.quackLoop) {
        this.quackLoop = loop;
        const d = this.gateRig.boneWorld('prop', 9, -46); // над вершиной подброса уточки
        this.quackText(d.x, d.y);
      }
    }
    if (this.phase === 'gate' && this.gateTxt) this.gateTxt.setAlpha(Math.sin(time / 260) > -0.3 ? 1 : 0.25);
    // Искры молнии.
    if (this.sparks) {
      this.sparks = this.sparks.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) { p.r.destroy(); return false; }
        p.vy += 520 * dt;
        p.r.x += p.vx * dt; p.r.y += p.vy * dt;
        p.r.setAlpha(Math.min(1, p.life * 3));
        return true;
      });
    }
    if (this.phase === 'splash' && this.arcT !== Infinity) {
      this.arcT -= dt;
      if (this.arcT <= 0) { this.arcT = GS.util.rand(0.2, 0.6); this.arc(); }
    }
    if (!this.letters) return;
    const t = time - this.splashAt;
    this.letters.forEach((L) => {
      const k = t - L.at;
      if (k < 0) return;
      // Первые 250 мс после удара буква «глючит»: копии скачут на целые пиксели, потом встают на место.
      const glitching = k < 250;
      L.main.setAlpha(glitching ? (Math.random() < 0.6 ? 1 : 0.3) : 1);
      const j = glitching ? Math.round((Math.random() - 0.5) * 8) : 0;
      L.ghostG.setAlpha(glitching ? 0.9 : 0.35).setX(L.x - 2 + j);
      L.ghostV.setAlpha(glitching ? 0.9 : 0.35).setX(L.x + 2 - j);
      // Изредка весь логотип слегка глючит и после сборки.
      if (!glitching && Math.random() < 0.004) { L.ghostG.setX(L.x - 4); L.ghostV.setX(L.x + 4); }
    });
  }
};
