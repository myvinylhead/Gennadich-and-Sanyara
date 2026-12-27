// Просмотр тех же кадров и масок, которые используются в игре. Не создаёт игровую сессию.
GS.FxLabScene = class FxLabScene extends Phaser.Scene {
  constructor() { super('FxLab'); }

  create() {
    this.list = [
      ['blast', 'ВЗРЫВ'], ['shatter', 'ЩИТ'], ['splash', 'ХРЮЧЕВО'],
      ['error', 'ЦИФРОВОЙ СБОЙ'], ['cheese', 'СЫРНЫЙ СЛАЙМ'],
      ['pages', 'СОБОР'], ['notes', 'СТУДИЯ SUNO'], ['feathers', 'ПЕРЬЯ'],
      ['skid', 'ТОРМОЖЕНИЕ'], ['portal', 'ПОРТАЛ'], ['relics', 'РЕЛИКВИИ'], ['impact', 'ПОПАДАНИЯ'],
    ];
    this.controls = new GS.Controls(this, 1);
    this.fx = new GS.Fx(this);
    this.slow = false;
    this.frame = null;
    this.cameras.main.setBackgroundColor('#0c0925');
    const ink = '#a59acb', lime = '#b4ff5a';
    const label = (x, y, s, color, scale = 1) => GS.text(this, x, y, s, { scale, color, depth: 60, outline: false });
    label(18, 17, 'ШОУРУМ ЭФФЕКТОВ', lime, 2);
    this.rate = label(345, 21, '', '#ffe14a');
    this.rate.setInteractive({useHandCursor: true}).on('pointerdown', () => this.speed());
    label(444, 21, 'ЭФФЕКТ', ink);
    label(560, 21, 'В МЕНЮ', '#e7dcff');
    this.add.zone(540, 4, 84, 40).setOrigin(0).setInteractive({useHandCursor: true})
      .on('pointerdown', () => this.scene.start('Title'));
    if (!this.textures.exists('fx/stage')) {
      const p = new GS.Pix(404, 246), rng = GS.util.rng(781);
      for (let i = 0; i < 12; i++) p.rect(0, i * 18, 404, 18, GS.Pix.mix('#100c30', '#473084', i / 11));
      for (let i = 0; i < 138; ++i) {
        const x = Math.floor(rng() * 404), y = Math.floor(rng() * 186);
        p.px(x, y, i % 4 ? '#574e9e' : '#9588cd');
        if (i % 19 === 0) p.rect(x - 1, y, 3, 1, '#7363b3').rect(x, y - 1, 1, 3, '#7363b3').px(x, y, '#e5cfff');
      }
      for (let i = 0; i < 2; i++) {
        for (let x = 0; x < 404;) {
          const w = Math.floor(7 + rng() * 24);
          const h = Math.round(rng() * (50 - i * 17) + 6 + Math.abs(x - 202) * .14);
          p.rect(x, 202 - h, w, h, i ? '#19113d' : '#302061');
          for (let j = 0; j < 5; j++) p.rect(x + 2 + Math.floor(rng() * (w - 4)), 204 - h + Math.floor(rng() * h), 2, 1, '#8958ba');
          x += w;
        }
      }
      p.rect(0, 202, 404, 44, '#151030');
      for (let x = -384; x <= 384; x += 32) p.line(202 + x * .58, 202, 202 + x, 246, '#43266e');
      for (const y of [204, 207, 212, 219, 230, 245]) p.rect(0, y, 404, 1, '#43266e');
      p.rect(0, 202, 404, 1, '#9651cc');
      p.tex(this, 'fx/stage');
    }
    this.add.image(16, 48, 'fx/stage').setOrigin(0);
    this.focus = this.add.image(218, 172, GS.FxArt.key, 'blast0').setDepth(34);
    this.shield = this.add.image(218, 171, 'obj/shield').setDepth(31).setScale(2).setVisible(false);
    this.portal = this.add.image(306, 215, 'obj/portal').setScale(1.7).setDepth(5);
    this.targets = [133, 298].map((x, i) => {
      const pig = new GS.Skeleton(this, x, 244, GS.enemyRigs.hryuchevo(), 'pig_pink/').setDepth(20);
      pig.baseScale = 3;
      pig.facing = -1;
      pig.play('idle');
      const title = label(x - 24, 268, i ? 'КРИТИЧЕСКОЕ' : 'ОБЫЧНОЕ', i ? '#ffe14a' : '#e3dcff');
      return {pig, title};
    });
    this.heroes = ['gennadich', 'sanyara', 'yurich'].map(hero => {
      const r = new GS.Skeleton(this, 0, 0, GS.heroRig(hero), hero + '/').setDepth(20);
      r.showSlot('gun', false);
      r.play('idle');
      return { rig: r, aura: this.add.graphics().setDepth(35), color: GS.hex(GS.HERO_COLORS[hero]) };
    });
    this.marker = this.add.rectangle(434, 0, 190, 20, 0xb4ff5a).setOrigin(0);
    this.names = this.list.map(([, title], i) => {
      const y = 48 + i * 21;
      this.add.zone(434, y, 190, 20).setOrigin(0).setInteractive({useHandCursor: true})
        .on('pointerdown', () => this.select(i, true));
      return label(444, y + 7, String(i + 1).padStart(2, '0') + '   ' + title, ink);
    });
    this.caption = label(28, 62, '', '#e7dcff');
    this.progress = this.add.rectangle(16, 303, 404, 3, 0x8cf2ff).setOrigin(0);
    this.add.zone(16, 293, 404, 22).setOrigin(0).setInteractive({useHandCursor: true})
      .on('pointerdown', p => {
        if (this.def) this.showFrame(GS.util.clamp(Math.floor((p.x - 16) / 404 * this.def.count), 0, this.def.count - 1));
      });
    this.add.zone(16, 48, 404, 245).setOrigin(0).setInteractive({useHandCursor: true})
      .on('pointerdown', () => this.speed());
    this.help = label(18, 330, '', ink);
    const start = this.list.findIndex(([id]) => id === GS.QUERY.fx);
    this.select(Math.max(0, start));
  }

  select(i, sound = false) {
    this.index = (i + this.list.length) % this.list.length;
    this.name = this.list[this.index][0];
    this.def = GS.FxArt.clips[this.name];
    this.marker.y = 48 + this.index * 21;
    this.names.forEach((v, k) => v.setTint(k === this.index ? 0x160d36 : 0xe7dcff));
    this.focus.setVisible(!!this.def).setPosition(218, this.name === 'skid' ? 246 : 171)
      .setScale(this.name === 'shatter' ? 2 : 3);
    this.portal.setVisible(this.name === 'portal');
    this.shield.setVisible(false);
    if (sound) {
      const sample = {blast:'explosion',shatter:'shatter',splash:'splat',error:'bug',cheese:'splat',
        pages:'popupClose',feathers:'squeal',skid:'step',portal:'portal',relics:'artifact',impact:'hit'};
      if (this.name === 'notes') GS.Synth.note(79);
      else GS.Synth[sample[this.name]]();
    }
    for (const {pig, title} of this.targets) {
      pig.setVisible(this.name === 'impact');
      title.setVisible(pig.visible);
    }
    this.heroes.forEach(({ rig, aura }, j) => {
      this.fx.endTransfer(rig);
      aura.clear();
      rig.baseScale = this.name === 'portal' ? 1 : 2;
      rig.setPosition(this.name === 'relics' ? 101 + 117 * j : 218, this.name === 'shatter' ? 223 : 247);
      rig.setVisible(this.name === 'relics' || (this.name === 'shatter' && j === 1));
      rig.play('idle', {restart: true});
      rig.tick(0);
    });
    this.t = 0;
    this.frame = null;
    this.help.setText(GS.Touch ? 'КОСНИСЬ СЦЕНЫ ДЛЯ СМЕНЫ СКОРОСТИ' + (this.def ? '     ВЫБЕРИ КАДР НА ШКАЛЕ' : '') : this.def
      ? '↑↓ ЭФФЕКТ     ←→ ПО КАДРАМ     ПРОБЕЛ СКОРОСТЬ / ПРОДОЛЖИТЬ     ESC МЕНЮ'
      : '↑↓ ЭФФЕКТ     ПРОБЕЛ СКОРОСТЬ     ESC МЕНЮ');
    this.refreshRate();
    if (this.def) this.drawFrame(0);
    else this.caption.setText({relics:'TDD       CAVEMAN       DIAGNOSE', portal:'ВОЗРОЖДЕНИЕ И ВЫХОД', impact:'ПОПАДАНИЕ В УЯЗВИМУЮ ЦЕЛЬ'}[this.name]);
  }

  refreshRate() {
    this.rate.setText(this.frame !== null ? 'ПАУЗА' : this.slow ? '× 0.25' : '× 1.00');
  }

  speed() {
    if (this.frame !== null) {
      this.t = this.frame / this.def.fps;
      this.frame = null;
    } else this.slow = !this.slow;
    this.refreshRate();
  }

  drawFrame(frame) {
    this.displayFrame = frame;
    this.shield.setVisible(false);
    this.focus.setVisible(true);
    this.focus.setFrame(this.name + frame);
    this.caption.setText('КАДР ' + (frame + 1) + ' / ' + this.def.count);
    this.progress.scaleX = (frame + 1) / this.def.count;
  }

  showFrame(frame) {
    this.frame = (frame + this.def.count) % this.def.count;
    this.drawFrame(this.frame);
    this.refreshRate();
  }

  update(time, delta) {
    this.controls.update();
    const s = this.controls.sys;
    if (s.back) { this.scene.start('Title'); return; }
    if (s.mute) GS.Synth.setMuted(!GS.Synth.muted);
    if (s.up || s.down) this.select(this.index + (s.down ? 1 : -1), true);
    if (s.confirm) this.speed();
    if (this.def && (s.left || s.right)) {
      const now = this.displayFrame;
      this.showFrame(now + (s.left ? -1 : 1));
    }
    if (this.frame !== null) return;
    const dt = Math.min(delta / 1000, .05) * (this.slow ? .25 : 1);
    this.fx.update(dt);
    this.heroes.forEach(({ rig }) => { if (rig.visible) rig.tick(dt); });
    if (this.def) {
      const duration = this.def.count / this.def.fps;
      const frame = Math.floor(this.t * this.def.fps);
      if (frame < this.def.count) {
        if (frame !== this.displayFrame || !this.focus.visible) this.drawFrame(frame);
      } else {
        this.focus.setVisible(false);
        this.shield.setVisible(this.name === 'shatter');
      }
      this.t = (this.t + dt) % (duration + .24);
      return;
    }
    if (this.name === 'impact') {
      this.targets.forEach(({pig}, i) => {
        if (this.t < .3 && this.t + dt >= .3) {
          this.fx.impact(pig.x - 12, 208, 385, -35, 0x80ff5a, i === 1);
          pig.squash(i ? 1.4 : 1.15, i ? .72 : .85);
          pig.play('hurt', {restart:true});
        } else if (this.t > .7) pig.play('idle');
        pig.tick(dt);
      });
      this.t = (this.t + dt) % 1.3;
      this.progress.scaleX = this.t / 1.3;
    } else if (this.name === 'portal') {
      const { rig, color } = this.heroes[0];
      if (this.t === 0) {
        rig.setPosition(141, 245).setVisible(true);
        rig.play('respawn', {restart: true});
        this.fx.transfer(rig, color);
      }
      if (this.t >= .4 && this.t < 1.1) rig.play('win');
      if (this.t < 1.1 && this.t + dt >= 1.1) this.fx.transfer(rig, color, this.portal);
      this.portal.rotation -= 4 * dt;
      this.progress.scaleX = this.t / 2.25;
      this.t = this.t + dt >= 2.25 ? 0 : this.t + dt;
    } else {
      this.heroes.forEach(({ rig, aura }, i) => {
        aura.clear().setPosition(rig.x, rig.y - 50).setScale(2);
        GS.drawRelic(aura, ['tdd', 'caveman', 'diagnose'][i], this.t, Math.floor(this.t * GS.TUNING.church.tddRate) % 2 === 0);
      });
      this.t = (this.t + dt) % 4;
      this.progress.scaleX = this.t / 4;
    }
  }
};
