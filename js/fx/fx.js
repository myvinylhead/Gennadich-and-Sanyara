// Допустимые значения сохраняются и для старых прохождений.
GS.cameraShake = (scene, ms, strength) => {
  const amount = GS.Save.data.settings.shake ?? 1;
  if (amount > 0) scene.cameras.main.shake(ms, strength * amount);
};

GS.screenFlash = (scene, ms, color, alpha) => {
  alpha *= GS.Save.data.settings.flashes ?? 1;
  if (alpha <= 0) return;
  const r = scene.add.rectangle(0, 0, scene.scale.width, GS.H, color, alpha)
    .setOrigin(0).setScrollFactor(0).setDepth(900);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
};

// Рисуем поверх обычного fadeOut. Момент завершения по-прежнему задаёт камера.
GS.sceneExit = (scene, style, ms) => {
  const cam = scene.cameras.main;
  const amount = GS.Save.data.settings.flashes ?? 1;
  if (!amount) { cam.fadeOut(ms, 7, 5, 26); return; }
  const g = scene.add.graphics().setScrollFactor(0).setDepth(990);
  const rnd = GS.util.rng(4096);
  const offsets = Array.from({ length: 60 }, () => rnd());
  cam.fadeOut(ms, 7, 5, 26, (_, t) => {
    const w = scene.scale.width, h = GS.H;
    g.clear().fillStyle(0x07051a);
    if (style === 'crt') {
      const gap = Math.max(1, Math.round(h / 2 * (1 - Math.min(1, t * 1.65)) ** 2));
      const line = Math.round(w * GS.util.clamp(2.4 - t * 3, 0, 1));
      g.fillRect(0, 0, w, h / 2 - gap).fillRect(0, h / 2 + gap, w, h / 2 - gap);
      if (gap === 1) g.fillRect(0, h / 2 - 1, w, 2).fillStyle(0xb4ff5a, amount).fillRect((w - line) / 2, h / 2, line, 1);
      return;
    }
    const digital = style === 'glitch', step = digital ? 6 : 12;
    for (let y = 0; y < h; y += step) {
      const d = offsets[y / step], k = GS.util.clamp(t * 1.6 - .6 * d, 0, 1);
      const x = digital ? Math.round(k * w) : Math.ceil(k * w / step) * step;
      g.fillStyle(0x07051a, 1).fillRect(0, y, x, step);
      if (k === 0 || k === 1) continue;
      g.fillStyle(d > .5 ? 0xb08cff : 0xb4ff5a, amount * .72);
      if (digital) g.fillRect(x, y, Math.ceil(d * 88), 2);
      else g.fillRect(x + step, y, step, step);
    }
  });
};

// Каждый символ читается и по форме. Рисование в координатах центра героя.
GS.drawRelic = (g, kind, t, green) => {
  if (kind === 'tdd') {
    const c = green ? 0xb4ff5a : 0xff5a4a;
    g.fillStyle(c, .95);
    for (const side of [-1, 1]) {
      const x = side < 0 ? -19 : 17;
      g.fillRect(x, -10, 2, 22);
      for (const y of [-10, 10]) g.fillRect(side < 0 ? x : x - 4, y, 6, 2);
    }
    if (green) {
      for (let i = 0; i < 7; i++) g.fillRect(i - 3, -28 - Math.abs(i - 2), 2, 2);
    } else {
      for (let i = -3; i <= 3; i++) g.fillRect(i, -30 + i, 2, 2).fillRect(i, -30 - i, 2, 2);
    }
  } else if (kind === 'caveman') {
    for (let k = 0; k < 8; k++) {
      const u = (t * 1.8 + k * .37) % 1;
      const x = (k % 2 ? 1 : -1) * (12 + Math.round(4 * Math.sin(k + t * 9)));
      const y = Math.round(23 * u);
      g.fillStyle(0xff6a23, u).fillRect(x, y - 7, 3, 8).fillStyle(0xffed80, u).fillRect(x, y - 3, 2, 4);
    }
  } else if (kind === 'diagnose') {
    const y = Math.round(20 * Math.sin(t * 5));
    g.fillStyle(0x57ecff, .9).fillRect(-18, y, 36, 1).fillStyle(0x57ecff, .13).fillRect(-18, y - 4, 36, 4);
    for (const x of [-18, 18]) for (const dy of [-22, 22]) {
      g.fillStyle(0xafffff, 1).fillRect(x, dy, 2, -Math.sign(dy) * 5).fillRect(x, dy, -Math.sign(x) * 5, 2);
    }
  }
};

// Эффекты сцены уровня: частицы, тряска, хит-стоп, вспышки, всплывающие надписи, кольца.
GS.Fx = class Fx {
  constructor(scene) {
    this.scene = scene;
    const base = { emitting: false };
    const mk = (tex, cfg, depth = 45) => scene.add.particles(0, 0, tex, { ...base, ...cfg }).setDepth(depth);
    this.e = {
      dust: mk('fx/dust', { lifespan: 380, speed: { min: 15, max: 55 }, angle: { min: 200, max: 340 }, scale: { start: 1, end: 0 }, alpha: { start: 0.8, end: 0 }, gravityY: -30 }, 29),
      smoke: mk('fx/smoke', { lifespan: 700, speed: { min: 10, max: 40 }, angle: { min: 230, max: 310 }, scale: { start: 1, end: 0.2 }, alpha: { start: 0.7, end: 0 }, gravityY: -40 }),
      spark: mk('fx/spark', { lifespan: 260, speed: { min: 50, max: 150 }, scale: { start: 1, end: 0 } }),
      impact: mk('fx/spark', { angle: () => this.impactAngle + Math.random()*76-38, lifespan: 155, speed: { min: 65, max: 145 }, scale: { start: 1, end: 0 } }),
      star: mk('fx/star', { lifespan: 700, speed: { min: 40, max: 120 }, angle: { min: 200, max: 340 }, gravityY: 250, scale: { start: 1, end: 0.4 }, rotate: { min: 0, max: 360 } }),
      heart: mk('fx/heart', { lifespan: 900, speed: { min: 20, max: 50 }, angle: { min: 250, max: 290 }, gravityY: -30, alpha: { start: 1, end: 0 } }),
      z: mk('fx/z', { lifespan: 1600, speedX: { min: 4, max: 12 }, speedY: { min: -18, max: -10 }, alpha: { start: 1, end: 0 }, scale: { start: 0.6, end: 1.4 } }),
      muzzle: mk('fx/muzzle', { lifespan: 70, scale: { start: 1, end: 0.3 } }, 46),
    };
    this.bits = {};
    Object.keys(GS.ItemArt.FX_BITS).forEach((k) => {
      this.bits[k] = mk('fx/bit_' + k, { lifespan: { min: 300, max: 700 }, speed: { min: 40, max: 170 }, gravityY: 380, scale: { start: 1, end: 0.5 } });
    });
    this.goos = {
      p: mk('fx/goo', { lifespan: 700, speed: { min: 50, max: 150 }, angle: { min: 200, max: 340 }, gravityY: 500, scale: { start: 1, end: 0.6 } }),
      g: mk('fx/gooG', { lifespan: 700, speed: { min: 50, max: 150 }, angle: { min: 200, max: 340 }, gravityY: 500, scale: { start: 1, end: 0.6 } }),
    };
    this.glyphs = [0, 1, 2, 3, 4, 5].map((i) => mk('fx/glyph' + i, { lifespan: 500, speed: { min: 10, max: 40 }, alpha: { start: 1, end: 0 }, gravityY: -20 }));
    this.hitstopT = 0;
    this.clips = [];
    this.transfers = new Map();
    // После физики и синхронизации рига, иначе граница маски отстаёт на один кадр.
    scene.events.on('postupdate', this.drawTransfers, this);
    scene.events.once('shutdown', () => {
      scene.events.off('postupdate', this.drawTransfers, this);
      for (const rig of this.transfers.keys()) this.endTransfer(rig);
    });
  }

  // Спрайты переиспользуются. При массовом уничтожении вытесняем самый старый эффект.
  play(name, x, y, scale = 1, flip = false, depth = 35) {
    let c = this.clips.find(o => !o.img.visible);
    if (!c && this.clips.length < 48) {
      c = { img: this.scene.add.image(x, y, GS.FxArt.key, name + '0') };
      this.clips.push(c);
    }
    if (!c) c = this.clips.reduce((a, b) => a.age > b.age ? a : b);
    c.def = GS.FxArt.clips[name];
    c.name = name;
    c.age = c.frame = 0;
    c.img.setVisible(true).setFrame(name + '0').setPosition(Math.round(x), Math.round(y))
      .setScale(scale).setFlipX(flip).setDepth(depth);
  }

  blast(x, y, size = 1) {
    this.play('blast', x, y, size, false, 28);
    this.burst(x, y, size > 1 ? 10 : 5, ['o', 'y', 'r']);
  }

  // Маска раскрывает текущую позу героя по колонкам. Вход не отнимает управление.
  transfer(rig, color, target = null) {
    this.endTransfer(rig);
    const stencil = this.scene.make.graphics({ add: false });
    const light = this.scene.add.graphics().setDepth(37);
    const mask = stencil.createGeometryMask();
    rig.setMask(mask);
    const rng = GS.util.rng(252);
    const columns = Array.from({ length: 32 }, () => Math.round(rng() * 12));
    const bits = Array.from({ length: 54 }, (_, i) => ({
      x: (rng() - .5) * 32, y: -3 - rng() * 46, delay: rng() * .42,
      drift: (rng() - .5) * 77, lift: 12 + rng() * 41,
      size: i % 3 ? 2 : 3, tint: [color, 0xffffff, 0xb4ff5a][i % 3],
    }));
    this.transfers.set(rig, { mask, stencil, light, age: 0, target, color, columns, bits });
  }

  endTransfer(rig) {
    const f = this.transfers.get(rig);
    if (!f) return;
    if (rig.mask === f.mask) rig.clearMask();
    f.mask.destroy();
    f.stencil.destroy();
    f.light.destroy();
    this.transfers.delete(rig);
  }

  drawTransfers() {
    for (const [rig, f] of this.transfers) {
      const { target, stencil, light, color, columns, bits } = f;
      const t = Math.min(1, f.age / (target ? .64 : .38));
      if (!rig.active || t >= 1) {
        this.endTransfer(rig);
        if (target && rig.active) {
          rig.setVisible(false);
          this.ring(target.x, target.y, { color: 0xb4ff5a, to: 1.8, ms: 240 });
        }
        continue;
      }
      const x = Math.round(rig.x), y = Math.round(rig.y);
      const progress = target ? 1 - Math.min(1, t * 1.55) : Math.min(1, t * 1.14);
      stencil.clear().fillStyle(0xffffff, 1);
      light.clear();
      for (let k = 0; k < columns.length; k++) {
        const top = Math.round(y + 12 - progress * 124 + columns[k]);
        const left = x + (k - 16) * 4;
        if (top < y + 10) stencil.fillRect(left, top, 4, y + 10 - top);
        if (top > y - 53 && top < y + 1 && Math.abs(left - x) <= 16) {
          light.fillStyle(color, .5).fillRect(left, top - 2, 4, 5);
          light.fillStyle(0xffffff, 1).fillRect(left, top, 4, 1);
        }
      }
      for (const b of bits) {
        const u = ((target ? t : 1 - t) - b.delay) / .58;
        if (u < 0 || u > 1) continue;
        const arc = 4 * u * (1 - u);
        const px = target ? GS.util.lerp(x + b.x, target.x, u) + b.drift * arc : x + b.x + b.drift * u;
        const py = target ? GS.util.lerp(y + b.y, target.y, u) - b.lift * arc : y + b.y - b.lift * u;
        light.fillStyle(b.tint, .35 + .65 * arc).fillRect(Math.round(px), Math.round(py), b.size, b.size);
      }
    }
  }

  puff(x, y, n = 4, tint = 0xffffff) { this.e.dust.setParticleTint(tint); this.e.dust.explode(n, x, y); }
  smoke(x, y, n = 3) { this.e.smoke.explode(n, x, y); }
  sparks(x, y, n = 5, tint = 0xffffff) { this.e.spark.setParticleTint(tint); this.e.spark.explode(n, x, y); }
  // Короткий веер по направлению выстрела. Золотое кольцо отмечает усиленный урон.
  impact(x,y,vx,vy,color,critical) {
    const emitter=this.e.impact, angle=Math.atan2(vy,vx)*180/Math.PI;
    emitter.setParticleTint(critical ? 0xffdf64 : color);
    this.impactAngle=angle;
    emitter.explode(critical ? 7 : 3,x,y);
    if (critical && !(this.impactCooldown>0)) {
      this.impactCooldown=.12;
      this.ring(x,y,{color:0xffe890,to:1.15,ms:155});
    }
  }
  stars(x, y, n = 5) { this.e.star.explode(n, x, y); }
  hearts(x, y, n = 2) { this.e.heart.explode(n, x, y); }
  zzz(x, y) { this.e.z.explode(1, x, y); }
  burst(x, y, n = 10, colors = ['p', 'v', 'w']) { colors.forEach((c) => this.bits[c] && this.bits[c].explode(Math.ceil(n / colors.length), x, y)); }
  goo(x, y, n = 6, green = false) { (green ? this.goos.g : this.goos.p).explode(n, x, y); }
  code(x, y, n = 2) { for (let i = 0; i < n; i++) GS.util.pick(this.glyphs).explode(1, x + GS.util.rand(-3, 3), y + GS.util.rand(-3, 3)); }
  muzzle(x, y, tint) { this.e.muzzle.setParticleTint(tint); this.e.muzzle.explode(1, x, y); }

  shake(ms = 120, px = 2) { GS.cameraShake(this.scene, ms, px / GS.W); }
  hitstop(ms = 50) { this.hitstopT = Math.max(this.hitstopT, ms / 1000); }
  flash(ms = 80, color = 0xffffff, alpha = 0.6) {
    GS.screenFlash(this.scene, ms, color, alpha);
  }

  ring(x, y, { color = 0xffffff, from = 0.2, to = 2, ms = 300, depth = 44 } = {}) {
    const r = this.scene.add.image(x, y, 'fx/ring').setTint(color).setScale(from).setDepth(depth);
    this.scene.tweens.add({ targets: r, scale: to, alpha: 0, duration: ms, ease: 'Quad.out', onComplete: () => r.destroy() });
  }

  // Всплывающая надпись над точкой мира.
  pop(x, y, text, { color = '#ffffff', scale = 1, rise = 26, ms = 900, depth = 60 } = {}) {
    const t = GS.text(this.scene, x, y, text, { color, scale, origin: [0.5, 1], depth });
    t.setScale(0.2 * scale);
    this.scene.tweens.add({ targets: t, scale, duration: 140, ease: 'Back.out' });
    this.scene.tweens.add({ targets: t, y: y - rise, duration: ms, ease: 'Quad.out' });
    this.scene.tweens.add({ targets: t, alpha: 0, delay: ms * 0.6, duration: ms * 0.4, onComplete: () => t.destroy() });
    return t;
  }

  // Глитч-полосы поверх экрана.
  glitch(ms = 250, strength = 1) {
    const amount = GS.Save.data.settings.flashes ?? 1;
    if (!amount) return;
    const g = this.scene.add.graphics().setScrollFactor(0).setDepth(890);
    const cols = [0x4fe03c, 0xff4ad0, 0x8cf2ff, 0xffffff];
    let t = 0;
    const ev = this.scene.time.addEvent({
      delay: 40, repeat: Math.ceil(ms / 40),
      callback: () => {
        t += 40;
        g.clear();
        const n = Math.floor(3 + Math.random() * 5 * strength);
        for (let i = 0; i < n; i++) {
          g.fillStyle(GS.util.pick(cols), amount * (0.25 + Math.random() * 0.3));
          g.fillRect(Math.floor(Math.random() * this.scene.scale.width), Math.floor(Math.random() * GS.H), 20 + Math.floor(Math.random() * 200 * strength), 1 + Math.floor(Math.random() * 4));
        }
        if (t >= ms) { g.destroy(); ev.remove(); }
      },
    });
    if (Math.random() < 0.5) GS.Synth.glitch();
  }

  update(dt) {
    for (const c of this.clips) {
      if (!c.img.visible) continue;
      c.age += dt;
      const frame = Math.floor(c.age * c.def.fps);
      if (frame >= c.def.count) c.img.setVisible(false);
      else if (frame !== c.frame) { c.img.setFrame(c.name + frame); c.frame = frame; }
    }
    for (const f of this.transfers.values()) f.age += dt;
    this.impactCooldown=Math.max(0,(this.impactCooldown || 0)-dt);
    if (this.hitstopT > 0) this.hitstopT -= dt;
  }
  get frozen() { return this.hitstopT > 0; }
};
