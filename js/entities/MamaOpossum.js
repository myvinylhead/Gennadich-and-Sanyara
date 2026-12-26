// Финальный босс, вариант «Мама-опоссум с выводком» (в настройках: ФИНАЛЬНЫЙ БОСС → МАМА).
// Скачет по арене, как старый Опоссум, а на спине у неё катаются детёныши — это и есть уязвимые места:
// - пока на спине есть хоть один детёныш, мама почти не получает урона (броня B.armor);
// - детёнышей сбивают выстрелами (вверх-наискосок или в прыжке), сбитый падает, лежит со звёздочками и бежит к маме;
//   добежал — залез обратно, подстрелили по дороге — «оффлайн» до следующего воскрешения;
// - сбили всех — мама «притворяется мёртвой»: брюхо кверху, урон ×B.playDeadMul. Добежавший детёныш будит её раньше;
// - встаёт с ударной волной («ХА! ПОВЕЛИСЬ!») и снова сажает на спину весь выводок (с каждой фазой — больше).
// Со 2-й фазы мама висит вниз головой на длинном хвосте и раскачивается над ареной, роняя попапы.
GS.MamaOpossum = class MamaOpossum {
  // ——— Арт: детёныши и бантик ———
  static art(scene) {
    if (scene.textures.exists('mama/bow')) return;
    const INK = GS.PAL.ink;
    const C = { fur: '#9a96a8', furS: '#6a6678', furD: '#46425a', face: '#f0ecf4', skin: '#e89aaa', bow: '#ff5aa8', bowS: '#c02a78' };
    const baby = (v) => {
      // 18×13, мордой вправо.
      const p = new GS.Pix(18, 13);
      p.line(2, 8, 0, 5, C.skin); p.px(1, 3, C.skin); p.px(2, 3, C.skin);
      p.ellipse(7, 7, 6.5, 4.5, C.fur);
      p.rim({ [C.fur]: C.furS }, -1, 1, 1);
      p.ellipse(10, 2.5, 1.6, 2, C.furD); p.px(10, 2, C.skin);
      p.ellipse(13, 6, 3.6, 3, C.face);
      p.px(16, 6, C.skin); p.px(17, 6, C.skin);
      if (v === 'x') { [[12, 4], [14, 4], [13, 5], [12, 6], [14, 6]].forEach(([x, y]) => p.px(x, y, INK)); p.px(15, 8, '#e0607a'); p.px(15, 9, '#e0607a'); }
      else if (v === 'scared') { p.rect(12, 3, 3, 3, '#ffffff'); p.px(13, 4, INK); }
      else { p.rect(13, 4, 2, 2, INK); p.px(13, 4, '#ffffff'); }
      const legs = { ride: [4, 10], run0: [3, 11], run1: [5, 9], x: [4, 10], scared: [4, 10] }[v];
      p.rect(legs[0], 11, 2, 1, C.skin); p.rect(legs[1], 11, 2, 1, C.skin);
      p.outlined(INK).tex(scene, 'mama/baby_' + v);
    };
    ['ride', 'run0', 'run1', 'x', 'scared'].forEach(baby);
    const b = new GS.Pix(10, 7);
    b.poly([[0, 0], [5, 3], [0, 6]], C.bow); b.poly([[9, 0], [4, 3], [9, 6]], C.bow);
    b.rect(4, 2, 2, 3, C.bowS); b.px(1, 1, '#ffd0e8'); b.px(8, 1, '#ffd0e8');
    b.outlined(INK).tex(scene, 'mama/bow');
  }

  constructor(scene, x, y) {
    const B = (this.B = GS.TUNING.mama);
    GS.MamaOpossum.art(scene);
    this.scene = scene;
    this.maxHp = B.hp * (scene.players.length > 1 ? B.coopMul : 1);
    this.hp = this.maxHp;
    this.alive = true;
    this.sprite = scene.physics.add.sprite(x, y - 25, 'px').setVisible(false);
    // Хитбокс ниже спины: детёныши торчат над ним, и в них можно попасть сбоку в прыжке.
    this.sprite.body.setSize(64, 34);
    this.sprite.body.setMaxVelocityY(520);
    this.sprite.boss = this;
    this.rig = new GS.Skeleton(scene, x, y, GS.enemyRigs.opossum(), '').setDepth(26);
    this.rig.on('ev', (e) => { if (e === 'step' && this.onGround) { GS.Synth.stomp(); scene.fx.shake(50, 1); scene.fx.puff(this.center.x, this.body.bottom, 2); } });
    this.bow = scene.add.image(0, -500, 'mama/bow').setDepth(26.5);
    this.tail = scene.add.graphics().setDepth(25);
    this.warn = scene.add.graphics().setDepth(5);
    this.facing = -1;
    this.state = 'sleep';
    this.stateT = 0;
    this.t = 0;
    this.flashT = 0;
    this.voice = 0.6;
    this.phase = 1;
    this.lastAttack = null;
    this.contact = 1;
    this.fireT = 2.5;
    this.armorHits = 0;
    this.babies = [];
    for (let i = 0; i < B.babies[0]; i++) this.addBaby(i);
    this.rig.play('idle');
  }

  get body() { return this.sprite.body; }
  get center() { return this.body.center; }
  get onGround() { return this.body.blocked.down; }
  headPoint() { const h = this.pt(this.rig.boneWorld('head', 14, -14)); return { x: h.x, y: h.y - 8 }; }
  riding() { return this.babies.filter((b) => b.state === 'ride'); }

  // Точка рига с учётом поворота всего тела (когда мама висит вниз головой).
  pt(p) {
    const r = this.rig.rotation;
    if (!r) return p;
    const dx = p.x - this.rig.x, dy = p.y - this.rig.y, c = Math.cos(r), s = Math.sin(r);
    return { x: this.rig.x + dx * c - dy * s, y: this.rig.y + dx * s + dy * c };
  }

  // ——— Детёныши ———
  addBaby(slot) {
    const sc = this.scene;
    const spr = sc.physics.add.sprite(0, -500, 'px').setVisible(false);
    spr.body.setSize(16, 20);
    spr.body.setMaxVelocityY(520);
    const b = { slot, hp: this.B.babyHp, state: 'ride', t: 0, x: 0, y: -500, spr, flash: 0, img: sc.add.image(0, -500, 'mama/baby_ride').setOrigin(0.5, 1).setDepth(27) };
    const boss = this;
    spr.enemy = {
      get alive() { return boss.alive && boss.state !== 'sleep' && b.state !== 'gone'; },
      get harmful() { return b.state === 'run'; },
      contact: 1,
      hit: (d, fx) => boss.hitBaby(b, d, fx),
      get center() { return { x: b.x, y: b.y - 7 }; },
    };
    sc.enemySprites.add(spr);
    this.freeze(b, true);
    this.babies.push(b);
    return b;
  }
  // Детёныш на спине (или выключенный) не падает и не сталкивается с тайлами — его ставим руками.
  freeze(b, on) {
    const body = b.spr.body;
    b.spr.noTiles = on;
    body.setAllowGravity(!on);
    body.moves = !on;
    body.setVelocity(0, 0);
  }
  backPoint(slot) {
    const S = [[-14, -16], [1, -18], [15, -15], [-7, -27], [8, -28]];
    const [ox, oy] = S[slot % S.length];
    return this.pt(this.rig.boneWorld('body', ox, oy + Math.round(Math.sin(this.t * 7 + slot * 1.7) * 1)));
  }
  // Сажает на спину весь выводок нужного размера: выключенных — обратно, недостающих — новых.
  fillBabies() {
    const n = this.B.babies[this.phase - 1];
    while (this.babies.length < n) this.addBaby(this.babies.length);
    this.babies.forEach((b) => {
      if (b.state !== 'gone') return;
      b.state = 'ride'; b.hp = this.B.babyHp; b.t = 0;
      const p = this.backPoint(b.slot);
      this.scene.fx.puff(p.x, p.y - 4, 4, 0xffd0e8);
    });
  }
  hitBaby(b, d, fromX) {
    if (!this.alive || ['sleep', 'intro', 'dying', 'dead'].includes(this.state) || b.state === 'gone') return false;
    const sc = this.scene;
    b.hp -= d;
    b.flash = 0.06;
    GS.Synth.hit();
    sc.addTeam(GS.TUNING.team.perHit * 0.3);
    if (b.hp > 0) return true;
    if (b.state === 'ride') {
      // Сбит со спины.
      b.state = 'fall'; b.t = 0; b.hp = this.B.runnerHp;
      this.freeze(b, false);
      b.spr.body.reset(b.x, b.y - 8);
      b.spr.body.setVelocity((b.x >= fromX ? 1 : -1) * 160, -230);
      sc.fx.pop(b.x, b.y - 14, 'ПЛЮХ!', { color: '#ffd0e8', rise: 14, ms: 600 });
      GS.Synth.jump();
      const left = this.riding().length;
      if (left > 0 && Math.random() < 0.5) sc.chatter.say(this, GS.util.pick(['НЕ ТРОГАЙ ДЕТЕЙ!', 'МАЛЫШ, ДЕРЖИСЬ!', 'ЭТО МОЙ ВЫВОДОК!']), { weak: true });
    } else this.babyOff(b);
    return true;
  }
  babyOff(b) {
    const sc = this.scene;
    sc.fx.burst(b.x, b.y - 6, 10, ['g', 'p', 'w']);
    sc.fx.pop(b.x, b.y - 14, 'ОФФЛАЙН', { color: '#4fe03c', rise: 14, ms: 700 });
    GS.Synth.splat();
    sc.addScore(150);
    b.state = 'gone';
    this.freeze(b, true);
    b.spr.setPosition(-200, -200); b.spr.body.updateFromGameObject();
    b.img.setVisible(false);
  }
  updateBaby(b, dt) {
    const sc = this.scene, body = b.spr.body;
    b.t += dt;
    if (b.flash > 0) b.flash -= dt;
    if (b.state === 'gone') return;
    let tex = 'mama/baby_ride';
    if (b.state === 'ride') {
      const p = this.backPoint(b.slot);
      b.x = p.x; b.y = p.y;
      const r = this.rig.rotation;
      b.img.setRotation(r);
      b.img.setFlipX(this.facing < 0);
      // Хитбокс — центр детёныша (при повороте тела он «под» точкой спины).
      const cx = b.x - Math.sin(r) * -7, cy = b.y - Math.cos(r) * 7;
      b.spr.setPosition(cx, cy); body.updateFromGameObject();
      if (this.state === 'playDead') tex = 'mama/baby_scared';
    } else {
      b.img.setRotation(0);
      b.x = body.center.x; b.y = body.bottom;
      if (b.y > sc.worldH + 40) { this.babyOff(b); return; }
      if (b.state === 'fall') {
        tex = 'mama/baby_scared';
        if (body.blocked.down && b.t > 0.1) { b.state = 'stun'; b.t = 0; body.setVelocityX(0); }
      } else if (b.state === 'stun') {
        tex = 'mama/baby_x';
        body.velocity.x *= 0.8;
        if (Math.floor(b.t * 2) !== Math.floor((b.t - dt) * 2)) sc.fx.stars(b.x, b.y - 14, 2);
        if (b.t > this.B.stun) { b.state = 'run'; b.t = 0; }
      } else if (b.state === 'run') {
        const hanging = this.state === 'hang' || this.state === 'hangUp';
        const dx = this.center.x - b.x;
        const dir = Math.sign(dx) || 1;
        const sp = this.B.runSpeed[this.phase - 1];
        body.setVelocityX(Math.abs(dx) < 6 ? 0 : dir * sp);
        b.img.setFlipX(dir < 0);
        tex = Math.floor(b.t * 10) % 2 ? 'mama/baby_run0' : 'mama/baby_run1';
        if (body.blocked.down) {
          const momAbove = this.body.bottom < b.y - 30 && Math.abs(dx) < 70;
          if (body.blocked.left || body.blocked.right || (momAbove && !hanging)) { body.setVelocityY(-330); GS.Synth.jump(); }
        }
        // Добежал — залезает на спину.
        if (!hanging && Math.abs(dx) < 24 && Math.abs(this.body.bottom - b.y) < 34) {
          b.state = 'ride'; b.t = 0; b.hp = this.B.babyHp;
          this.freeze(b, true);
          sc.fx.puff(b.x, b.y - 6, 4, 0xffd0e8);
          GS.Synth.coin && GS.Synth.coin();
          if (this.state === 'playDead') { sc.chatter.say(this, 'МАМА, ВСТАВАЙ!', { priority: true, time: 1.2 }); this.stateT = Math.min(this.stateT, 0.7); }
        }
      }
    }
    b.img.setVisible(true).setTexture(tex).setPosition(Math.round(b.x), Math.round(b.y));
    if (b.flash > 0) b.img.setTintFill(0xffffff); else b.img.clearTint();
  }

  // ——— Бой ———
  start() {
    this.setState('intro', 2.4);
    this.rig.play('roar', { restart: true });
    GS.Synth.roar();
    this.scene.fx.shake(1200, 4);
    this.scene.chatter.say(this, 'ДЕТКИ, МАМА ДОМА!', { priority: true, time: 2.2 });
    if (this.scene.stickers) this.scene.stickers.show('boss', { force: true });
    // Пока мама «мёртвая», касание не ранит.
    const en = this.sprite.enemy;
    if (en) Object.defineProperty(en, 'harmful', { get: () => this.state !== 'playDead' && this.state !== 'dying', configurable: true });
  }

  // Смена состояния снимает мигание замаха (иначе прерванный рывок оставляет маму розовой).
  setState(s, t) { this.state = s; this.stateT = t; this.sub = 0; this.subT = 0; if (this.rig) this.rig.setTintAll(null); }

  hit(dmg, fromX, src) {
    if (!this.alive || ['sleep', 'intro', 'dying', 'dead'].includes(this.state)) return false;
    const sc = this.scene;
    let mul = 1;
    if (this.state === 'playDead') {
      mul = this.B.playDeadMul;
      if (src) sc.fx.sparks(src.x, src.y, 3, 0xffd84a);
    } else if (this.riding().length) {
      // Пуля, задевшая спину рядом с детёнышем, достаётся ему — целиться по малышам не так придирчиво.
      if (src) {
        const near = this.riding().map((r) => ({ r, d: Math.hypot(r.x - src.x, r.y - 8 - src.y) })).sort((a, c) => a.d - c.d)[0];
        if (near && near.d < 24) return this.hitBaby(near.r, dmg, fromX);
      }
      mul = this.B.armor;
      if (src) sc.fx.sparks(src.x, src.y, 2, 0x9a96a8);
      // Подсказка: стрелять надо по детёнышам (первые несколько раз).
      if (++this.armorHits % 30 === 1 && this.armorHits < 100) sc.fx.pop(this.center.x, this.body.top - 34, 'СБЕЙ ДЕТЁНЫШЕЙ!', { color: '#ffe14a', rise: 10, ms: 1100 });
    }
    this.hp = Math.max(0, this.hp - dmg * mul);
    // Броня не мигает белым — видно, что урон почти не проходит.
    if (mul >= 1) { this.flashT = 0.05; this.rig.setTintAll(0xffffff); }
    GS.Synth.hit();
    sc.addTeam(GS.TUNING.team.perHit * 0.4);
    if (this.hp <= 0) { this.die(); return true; }
    const th = this.B.phases;
    if (this.phase < 3 && this.hp / this.maxHp < th[this.phase - 1]) this.nextPhase(this.phase + 1);
    return true;
  }

  nextPhase(n) {
    this.phase = n;
    const sc = this.scene;
    sc.fx.shake(800, 4);
    sc.fx.glitch(500, 1.4);
    GS.Synth.roar();
    sc.onBossPhase(n);
    // Посреди «смерти» фаза сменится тихо — выводок прибавится, когда мама встанет.
    if (this.state === 'playDead') return;
    if (this.state === 'hang' || this.state === 'hangUp') this.releaseHang();
    this.setState('roar', 1.4);
    this.rig.play('roar', { restart: true });
    sc.chatter.say(this, n === 2 ? 'ВЫВОДОК, ПОДКРЕПЛЕНИЕ!' : 'ВСЕ НА МАМУ! ПОЛНЫЙ ВЫВОДОК!', { priority: true, time: 2 });
    this.fillBabies();
  }

  target() {
    const alive = this.scene.players.filter((p) => p.alive && !p.bubbleState);
    if (!alive.length) return null;
    return alive.reduce((a, b) => (Math.abs(a.center.x - this.center.x) < Math.abs(b.center.x - this.center.x) ? a : b));
  }

  pickAttack() {
    const pools = {
      1: ['charge', 'leap', 'charge', 'leap', 'volley'],
      2: ['charge', 'leap', 'popups', 'hang', 'volley'],
      3: ['charge', 'leap', 'popups', 'hang', 'debris', 'volley'],
    };
    let pool = pools[this.phase].filter((a) => a !== this.lastAttack);
    if (!this.riding().length) pool = pool.filter((a) => a !== 'volley');
    const p = this.target();
    let a = GS.util.pick(pool);
    if (p && Math.abs(p.center.x - this.center.x) < 50 && Math.random() < 0.5) a = 'leap';
    this.lastAttack = a;
    return a;
  }

  startPlayDead() {
    const sc = this.scene;
    this.setState('playDead', this.B.playDead[this.phase - 1]);
    this.rig.play('dead', { restart: true });
    this.rig.timeScale = 1;
    this.body.setVelocityX(0);
    GS.Synth.splat();
    sc.fx.pop(this.center.x, this.body.top - 16, 'ПРИТВОРЯЕТСЯ МЁРТВОЙ…', { color: '#ffe14a', rise: 12, ms: 1500 });
    sc.chatter.say(this, GS.util.pick(['Я УМЕРЛА. СОВСЕМ. ЧЕСТНО.', 'КХ-Х… ОШИБКА 404… МАМЫ НЕТ…', 'ТУТ НИКОГО НЕТ. ИДИТЕ ДАЛЬШЕ.']), { priority: true, time: 2.2 });
  }

  wake() {
    const sc = this.scene;
    const c = this.center;
    sc.fx.shake(400, 5);
    sc.fx.ring(c.x, this.body.bottom - 10, { color: 0xff5aa8, to: 3.5, ms: 320 });
    sc.fx.smoke(c.x, this.body.bottom, 8);
    GS.Synth.roar(); GS.Synth.explosion();
    sc.players.forEach((pl) => {
      if (!pl.canBeHit) return;
      if (Math.abs(pl.center.x - c.x) < this.B.wakeR && Math.abs(pl.center.y - c.y) < 50) pl.hurt(1, c.x);
    });
    sc.chatter.say(this, GS.util.pick(['ХА! ПОВЕЛИСЬ!', 'СЮРПРИЗ! Я ЖИВАЯ!', 'ОПОССУМЫ ТАК НЕ УМИРАЮТ!']), { priority: true, time: 1.8 });
    this.fillBabies();
    this.setState('roar', 1.0);
    this.rig.play('roar', { restart: true });
  }

  // Висит на хвосте: хвост тянется к верхнему краю экрана, мама качается маятником.
  hangPos(th) {
    const L = this.B.hangLen;
    return { x: GS.W / 2 + Math.sin(th) * L, y: -20 + Math.cos(th) * L };
  }
  releaseHang() {
    const r = this.rig.rotation;
    this.rig.rotation = 0;
    this.sprite.noTiles = false;
    this.body.setAllowGravity(true);
    const vx = Math.cos(this.theta) * this.omega * this.B.hangLen * this.B.hangAmp * Math.cos(this.omega * this.subT);
    this.body.setVelocity(GS.util.clamp(vx || 0, -220, 220), -60);
    this.rig.play('air');
    void r;
    this.tail.clear();
  }

  update(dt) {
    this.t += dt;
    const sc = this.scene, b = this.body;
    this.stateT -= dt;
    this.subT = (this.subT || 0) + dt;
    this.warn.clear();
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.rig.setTintAll(this.state === 'playDead' ? 0xd8d0e8 : null); }
    const p = this.target();
    const speedMul = this.phase === 3 ? 1.2 : 1;
    this.contact = 1;
    if (this.state !== 'hang' && this.state !== 'hangUp') this.tail.clear();

    // Детёныши на спине постреливают.
    const riders = this.riding();
    if (riders.length && p && !['sleep', 'intro', 'playDead', 'roar', 'dying'].includes(this.state)) {
      this.fireT -= dt;
      if (this.fireT <= 0) {
        this.fireT = this.B.babyFire[this.phase - 1];
        this.babyShot(GS.util.pick(riders), p);
      }
    }

    switch (this.state) {
      case 'sleep':
        b.velocity.x = 0;
        break;
      case 'intro':
      case 'roar':
        b.velocity.x *= 0.85;
        if (Math.random() < 0.25) sc.fx.burst(this.headPoint().x, this.headPoint().y + 10, 2, ['g', 'p']);
        if (this.stateT <= 0) { this.setState('idle', 0.6); this.rig.play('idle'); }
        break;
      case 'idle':
        this.rig.play('idle');
        b.velocity.x *= 0.8;
        if (p) this.facing = p.center.x < this.center.x ? -1 : 1;
        if (!this.riding().length && this.onGround) { this.startPlayDead(); break; }
        if (this.stateT <= 0 && this.onGround) this.startAttack(this.pickAttack());
        break;
      case 'chargeWind':
        b.velocity.x = -this.facing * 15;
        this.rig.setTintAll(Math.floor(this.stateT * 12) % 2 ? 0xff8080 : null);
        if (this.stateT <= 0) { this.rig.setTintAll(null); this.setState('charge', 2.2); this.rig.play('run'); this.rig.timeScale = 1.6; }
        break;
      case 'charge':
        b.velocity.x = this.facing * this.B.chargeSpeed * speedMul;
        if (Math.random() < 0.4) sc.fx.puff(this.center.x - this.facing * 20, b.bottom, 1);
        if (b.blocked.left || b.blocked.right || this.stateT <= 0) {
          sc.fx.shake(200, 3);
          GS.Synth.stomp();
          sc.fx.stars(this.center.x + this.facing * 30, b.top, 5);
          b.velocity.x = -this.facing * 120; b.velocity.y = -150;
          this.rig.timeScale = 1;
          this.setState('idle', this.every());
        }
        break;
      case 'leapWind':
        if (this.stateT <= 0 && p) {
          const dx = GS.util.clamp(p.center.x - this.center.x, -260, 260);
          const tFlight = 0.9;
          b.velocity.x = dx / tFlight;
          b.velocity.y = -0.5 * GS.TUNING.gravity * tFlight;
          this.facing = dx < 0 ? -1 : 1;
          this.setState('leap', 3);
          this.rig.play('air');
          this.rig.squash(0.85, 1.2);
          GS.Synth.jump();
        } else if (this.stateT <= 0) this.setState('idle', 0.5);
        break;
      case 'leap':
      case 'drop':
        if (this.onGround && b.velocity.y >= 0 && this.subT > 0.15) {
          b.velocity.x = 0;
          this.rig.play('crouch', { restart: true });
          this.rig.squash(1.3, 0.75);
          sc.fx.shake(300, 5);
          sc.fx.ring(this.center.x, b.bottom, { color: 0xff5aa8, to: 3, ms: 300 });
          sc.fx.smoke(this.center.x, b.bottom, 8);
          GS.Synth.explosion();
          const ws = this.B.waveSpeed + this.phase * 15;
          sc.shots.fireEnemy('wave', this.center.x - 30, b.bottom - 6, -ws, 0, { damage: 1 });
          sc.shots.fireEnemy('wave', this.center.x + 30, b.bottom - 6, ws, 0, { damage: 1 });
          this.setState('idle', this.every());
        }
        break;
      case 'popups':
        b.velocity.x *= 0.85;
        if (this.sub < 4 && this.subT > 0.25 + this.sub * 0.2) {
          const h = this.headPoint();
          const a = -Math.PI / 2 + this.facing * (0.45 + this.sub * 0.3);
          sc.shots.fireEnemy(this.phase === 3 ? 'glitch' : 'ok', h.x + this.facing * 18, h.y + 10, Math.cos(a) * 130, Math.sin(a) * 130 + 40, { gravity: false });
          GS.Synth.popupOpen();
          this.sub++;
        }
        if (this.stateT <= 0) this.setState('idle', this.every());
        break;
      case 'volley':
        b.velocity.x *= 0.85;
        if (this.sub === 0 && this.subT > 0.45) {
          this.sub = 1;
          this.riding().forEach((r, i) => sc.time.delayedCall(i * 140, () => { if (this.alive && r.state === 'ride' && this.target()) this.babyShot(r, this.target()); }));
        }
        if (this.stateT <= 0) this.setState('idle', this.every());
        break;
      case 'hangUp': {
        // Хвост выстреливает к верхнему краю, маму втягивает на маятник.
        const k = Math.min(1, this.subT / 0.55);
        const to = this.hangPos(this.theta0);
        const from = this.hangFrom;
        this.root = { x: GS.util.lerp(from.x, to.x, k * k), y: GS.util.lerp(from.y, to.y, k * k) };
        this.rig.rotation = (Math.PI - this.theta0) * k;
        this.theta = this.theta0;
        this.placeHanging();
        if (k >= 1) { this.setState('hang', this.B.hangTime); this.dropT = 0.6; }
        break;
      }
      case 'hang': {
        const th = this.B.hangAmp * Math.cos(this.omega * this.subT) * Math.sign(this.theta0);
        this.theta = th;
        this.root = this.hangPos(th);
        this.rig.rotation = Math.PI - th;
        this.placeHanging();
        this.dropT -= dt;
        if (this.dropT <= 0 && p) {
          this.dropT = this.phase === 3 ? 0.55 : 0.75;
          const h = this.headPoint();
          const dx = p.center.x - h.x;
          sc.shots.fireEnemy(this.phase === 3 ? 'glitch' : 'ok', h.x, h.y, GS.util.clamp(dx, -90, 90), 120, { gravity: false });
          GS.Synth.popupOpen();
        }
        if (this.stateT <= 0 || !this.riding().length) {
          if (!this.riding().length) sc.chatter.say(this, 'ДЕТИ?! ДЕТИ, ВЫ ГДЕ?!', { priority: true, time: 1.4 });
          this.releaseHang();
          this.setState('drop', 3);
        }
        break;
      }
      case 'playDead':
        this.contact = 0;
        b.velocity.x *= 0.8;
        // Перед тем как вскочить — дрожит, вокруг мигает зона ударной волны.
        if (this.stateT < 0.8) {
          this.rig.x += GS.util.randInt(-1, 1);
          const blink = Math.floor(this.stateT * 14) % 2;
          this.warn.lineStyle(1, 0xff5a4a, blink ? 1 : 0.4).strokeRect(this.center.x - this.B.wakeR, this.center.y - 50, this.B.wakeR * 2, 100);
          if (this.sub === 0) { this.sub = 1; GS.Synth.warn(); }
        }
        if (this.stateT <= 0) this.wake();
        break;
      case 'dying':
        b.velocity.x = 0;
        if (Math.random() < 0.25) {
          const x = this.center.x + GS.util.rand(-40, 40), y = this.center.y + GS.util.rand(-30, 20);
          sc.fx.burst(x, y, 10, ['g', 'p', 'w', 'o']);
          sc.fx.ring(x, y, { color: 0xff8a2a, to: 1.2, ms: 200 });
          GS.Synth.explosion();
        }
        if (this.stateT <= 0) { this.finish(); return; }
        break;
      default: break;
    }

    if (this.state !== 'hang' && this.state !== 'hangUp') {
      this.rig.x = Math.round(b.center.x) + (this.state === 'dying' ? GS.util.randInt(-2, 2) : 0);
      this.rig.y = Math.round(b.bottom);
    }
    this.rig.facing = this.facing;
    if (p) { const dx = (p.center.x - this.center.x) * this.facing; this.rig.look.x = Math.sign(dx); }
    this.rig.tick(dt);
    const bw = this.pt(this.rig.boneWorld('head', 8, -12));
    this.bow.setPosition(Math.round(bw.x), Math.round(bw.y)).setRotation(this.rig.rotation).setFlipX(this.facing < 0);
    this.babies.forEach((bb) => this.updateBaby(bb, dt));
  }

  every() { return this.B.every[this.phase - 1]; }

  startAttack(a) {
    const sc = this.scene;
    const speedMul = this.phase === 3 ? 1.2 : 1;
    if (a === 'charge') { this.setState('chargeWind', 0.7 / speedMul); this.rig.play('crouch', { restart: true }); GS.Synth.warn(); }
    else if (a === 'leap') { this.setState('leapWind', 0.55 / speedMul); this.rig.play('crouch', { restart: true }); }
    else if (a === 'popups') { this.setState('popups', 1.5); this.rig.play('roar', { restart: true }); }
    else if (a === 'volley') { this.setState('volley', 1.2); this.rig.play('roar', { restart: true }); sc.chatter.say(this, GS.util.pick(['ДЕТКИ, ОГОНЬ!', 'КИДАЙТЕ, МАЛЫШИ!', 'ПОКАЖИТЕ ИМ!']), { weak: true }); }
    else if (a === 'debris') { this.setState('roar', 1.4); this.rig.play('roar', { restart: true }); this.dropDebris(5); GS.Synth.roar(); }
    else if (a === 'hang') {
      this.theta0 = this.center.x < GS.W / 2 ? -this.B.hangAmp : this.B.hangAmp;
      this.omega = (Math.PI * 2) / this.B.hangPeriod;
      this.hangFrom = { x: this.body.center.x, y: this.body.bottom };
      this.sprite.noTiles = true;
      this.body.setAllowGravity(false);
      this.body.setVelocity(0, 0);
      this.rig.play('air');
      GS.Synth.jump();
      sc.chatter.say(this, GS.util.pick(['ПОВИШУ-КА Я НА ХВОСТЕ!', 'ОПОССУМЫ ВИСЯТ ВНИЗ ГОЛОВОЙ!', 'КАЧЕЛИ!']), { weak: true });
      this.setState('hangUp', 2);
    }
  }

  // Мама-маятник: тело и хитбокс — по точке «корня» (ноги вверх), хвост — линия к верху экрана.
  placeHanging() {
    const r = this.root;
    this.rig.x = Math.round(r.x); this.rig.y = Math.round(r.y);
    const c = this.pt({ x: r.x, y: r.y - 38 });
    this.body.reset(c.x, c.y);
    const tb = this.pt(this.rig.boneWorld('tail0', 0, 0));
    const ax = GS.W / 2, ay = -20;
    const g = this.tail;
    g.clear();
    g.lineStyle(5, GS.hex(GS.PAL.ink), 1).lineBetween(ax, ay, tb.x, tb.y);
    g.lineStyle(3, 0xe89aaa, 1).lineBetween(ax, ay, tb.x, tb.y);
  }

  babyShot(r, p) {
    const sc = this.scene;
    const dx = p.center.x - r.x, dy = p.center.y - (r.y - 6);
    const d = Math.hypot(dx, dy) || 1;
    const sp = this.B.babyShotSpeed;
    sc.shots.fireEnemy('slimeG', r.x, r.y - 6, (dx / d) * sp, (dy / d) * sp);
    GS.Synth.blip && GS.Synth.blip(1.8);
  }

  dropDebris(n) {
    const sc = this.scene;
    for (let i = 0; i < n; i++) {
      const x = GS.util.rand(40, GS.W - 40);
      sc.time.delayedCall(i * 260, () => {
        if (!this.alive) return;
        const w = sc.add.graphics().setDepth(4);
        const floor = sc.floorY || GS.H - 32;
        let t = 0;
        const ev = sc.time.addEvent({ delay: 50, repeat: 12, callback: () => { t++; w.clear(); w.fillStyle(0xff5a4a, t % 2 ? 0.6 : 0.25).fillRect(x - 6, floor - 2, 12, 2); if (t >= 12) { w.destroy(); ev.remove(); } } });
        sc.time.delayedCall(500, () => sc.shots.fireEnemy('cube', x, -10, GS.util.rand(-20, 20), 60, { damage: 1 }));
      });
    }
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    if (this.state === 'hang' || this.state === 'hangUp') this.releaseHang();
    this.setState('dying', 2.4);
    this.rig.play('dead', { restart: true });
    this.rig.setTintAll(null);
    this.warn.clear();
    this.body.setVelocity(0, 0);
    GS.Synth.roar();
    this.scene.fx.shake(2400, 3);
    this.scene.fx.hitstop(200);
    this.babies.forEach((bb) => { if (bb.state !== 'gone') this.babyOff(bb); });
    this.scene.chatter.say(this, 'НА ЭТОТ РАЗ — ПО-НАСТОЯЩЕМУ… ДЕТКИ, ПРОВЕРЬТЕ ЛОГИ…', { priority: true, time: 3.5 });
    if (this.scene.stickers) this.scene.stickers.show('bossMsg', { force: true });
    this.scene.onBossDying();
  }

  finish() {
    const sc = this.scene;
    const c = this.center;
    this.state = 'dead';
    sc.fx.flash(400, 0xffffff, 0.9);
    sc.fx.burst(c.x, c.y, 50, ['g', 'p', 'w', 'v', 'o']);
    sc.fx.ring(c.x, c.y, { color: 0xff5aa8, to: 5, ms: 600 });
    GS.Synth.explosion(true);
    this.rig.destroy();
    this.bow.destroy();
    this.tail.destroy();
    this.warn.destroy();
    this.babies.forEach((bb) => { bb.img.destroy(); bb.spr.destroy(); });
    this.babies = [];
    this.sprite.destroy();
    sc.onBossDefeated(c.x, c.y);
  }
};
