// Стикер-реакции: вырезанные из мемпаков стикеры выезжают в углу экрана на ключевых событиях.
GS.Stickers = class Stickers {
  constructor(scene) {
    this.scene = scene;
    this.queue = [];
    this.current = null;
    this.gap = 0;
    this.cool = {};
    this.recent = [];
    this.side = 1;
    this.since = 99; // секунд с последнего стикера
  }

  show(event, { force = false } = {}) {
    let pool = (GS.LINES.stickers[event] || []).filter((k) => this.scene.textures.exists('st/' + k));
    // Есть перерисованные пиксельные стикеры — старые вырезки из мемпаков показываем, только если других нет.
    const caps = GS.STICKER_CAPS || {};
    if (pool.some((k) => caps[k])) pool = pool.filter((k) => caps[k]);
    if (!pool.length) return;
    // Стикер — для особых моментов: обычные события (комбо, урон, пицца…) не чаще раза в QUIET секунд
    // и одно и то же событие не чаще раза в EVENT_COOL. Важные (force) показываются всегда.
    if (!force && (this.cool[event] > 0 || this.since < Stickers.QUIET || this.current || this.queue.length)) return;
    if (this.queue.length >= 2) return;
    const fresh = pool.filter((k) => !this.recent.includes(k));
    const key = GS.util.pick(fresh.length ? fresh : pool);
    this.recent.push(key);
    if (this.recent.length > 8) this.recent.shift();
    this.cool[event] = force ? 0 : Stickers.EVENT_COOL;
    this.queue.push(key);
  }

  // Стикер с подписью на картинке — как есть; без подписи — картинка ×2 и подпись пиксельным шрифтом.
  make(key) {
    const cap = (GS.STICKER_CAPS || {})[key];
    if (!cap) return this.scene.add.image(0, 0, 'st/' + key).setDepth(800).setScrollFactor(0);
    if (!cap[0]) return this.scene.add.image(0, 0, 'st/' + key).setDepth(800).setScrollFactor(0); // надпись уже на картинке, 1:1
    const pic = this.scene.add.image(0, 0, 'st/' + key).setScale(2);
    const txt = GS.text(this.scene, 0, 0, cap[0], { color: cap[1], maxW: 130, align: 1, origin: [0.5, 0] });
    const h = pic.height * 2 + txt.height - 4;
    pic.setY(-h / 2 + pic.height);
    txt.setY(pic.y + pic.height - 6);
    const box = this.scene.add.container(0, 0, [pic, txt]).setDepth(800).setScrollFactor(0);
    box.setSize(Math.max(pic.width * 2, txt.width), h);
    return box;
  }

  mobilePosition(img) {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const camera = this.scene.cameras.main;
    const px = canvas.height / GS.H;
    if (!px) return;
    let bottom = GS.H - 12, top = 12;
    // В портретной раскладке кнопки за пределами кадра не занимают место.
    for (const el of document.querySelectorAll('#pad .shoot,#pad .special,#pad .super,#pad .ok,#pad .exit,#pad .next:not(.Story .next),#pad .lane3')) {
      const r = el.getBoundingClientRect();
      if (r.height) bottom = Math.min(bottom, (r.top - canvas.top) / px - 14);
    }
    for (const el of document.querySelectorAll('#sound,#fullscreen,#pad .pause')) {
      const r = el.getBoundingClientRect();
      if (r.height && r.top < canvas.top + canvas.height / 2) top = Math.max(top, (r.bottom - canvas.top) / px + 12);
    }
    const scale = Math.min(1, Math.max(0, bottom - top) / img.height, camera.width * .28 / img.width);
    img.setScale(scale);
    const edge = camera.width - (camera.width - GS.W) / 2;
    img.setPosition(Math.round(edge - 12 - img.displayWidth / 2 + this.motion.slide * (img.displayWidth * 1.5 + 12)),
      Math.round(bottom - img.displayHeight / 2 - this.motion.bounce));
  }

  update(dt) {
    // Крупный стикер не должен перекрывать пасть и траекторию куба.
    const boss = GS.level && GS.level.boss;
    const cinematic = boss instanceof GS.Max2 && (boss.transforming || !['idle','stun','recover','sleep','dead'].includes(boss.state));
    if (this.current) this.current.setVisible(!cinematic);
    if (cinematic) return;
    if (this.current && this.motion) this.mobilePosition(this.current);
    for (const k in this.cool) this.cool[k] -= dt;
    this.gap -= dt;
    if (!this.current) this.since += dt;
    if (this.current || this.gap > 0 || !this.queue.length) return;
    const key = this.queue.shift();
    const img = this.make(key);
    if (GS.Touch) {
      this.current = img;
      this.since = 0;
      const motion = this.motion = { slide:1, bounce:0 };
      this.mobilePosition(img);
      GS.Synth.sticker();
      this.scene.tweens.add({ targets:motion, slide:0, duration:260, ease:'Cubic.out' });
      this.scene.tweens.add({ targets:motion, bounce:4, yoyo:true, duration:110, delay:260, ease:'Quad.out' });
      this.scene.tweens.add({ targets:motion, slide:1, delay:2300, duration:260, ease:'Cubic.in',
        onComplete: () => { img.destroy(); this.current = this.motion = null; this.gap = 0.6; } });
      return;
    }
    const right = this.side > 0;
    this.side *= -1;
    // В покое — ровно (угол 0, масштаб 1, левый верхний угол на целом пикселе): поворот и нецелый масштаб
    // в пиксель-арте ломают линии в лесенку. Наклон — только пока стикер летит.
    const w = img.displayWidth, h = img.displayHeight;
    const tx = (right ? GS.W - 10 - w : 10) + w / 2;
    const ty = this.top ? 14 + h / 2 : GS.H - 14 - h / 2;
    img.setPosition(right ? GS.W + w : -w, ty).setAngle(right ? 12 : -12);
    this.current = img;
    this.since = 0;
    GS.Synth.sticker();
    this.scene.tweens.add({ targets: img, x: tx, angle: 0, duration: 260, ease: 'Cubic.out' });
    // «Пружинка» — подскок на целые пиксели, без сплющивания.
    this.scene.tweens.add({ targets: img, y: ty - 4, yoyo: true, duration: 110, delay: 260, ease: 'Quad.out',
      onUpdate: () => { img.y = ty - Math.round(ty - img.y); } });
    this.scene.tweens.add({
      targets: img, x: right ? GS.W + img.width : -img.width, angle: right ? 20 : -20, delay: 2300, duration: 260, ease: 'Back.in',
      onComplete: () => { img.destroy(); this.current = null; this.gap = 0.6; },
    });
  }
};
GS.Stickers.QUIET = 14;
GS.Stickers.EVENT_COOL = 30;
