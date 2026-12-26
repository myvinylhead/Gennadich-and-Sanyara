// MAX-02–12. Обе формы Мега-опоссума. Координаты костей на сетке tools/max2-art.sh.
GS.Max2 = class Max2 {
  constructor(scene, x) {
    this.scene = scene;
    this.hp = this.maxHp = scene.players.length > 1 ? 340 : 200;
    this.phase = 1;
    this.hits = 0;
    this.losses = [];
    this.summonPool = [];
    this.casts = 0;
    this.portals = [];
    this.nextCall = 0;
    if (GS.QUERY.move === 'portal') this.hp *= .75;
    this.storyFight = !['portal', 'charge', 'leap', 'swing'].includes(GS.QUERY.move);
    if (GS.QUERY.move === 'growth') {
      this.phase = 2;
      this.hp *= .5;
    }
    this.turn = this.tilt = 0;
    this.duration = 1;
    this.cord = scene.add.graphics().setDepth(25);
    this.alive = true;
    this.contact = 0;
    this.facing = -1;
    this.t = this.flashT = 0;
    this.sprite = scene.physics.add.sprite(x, scene.floorY - 24, 'px').setVisible(false);
    this.sprite.boss = this;
    this.body.setSize(90, 48);
    this.setState('sleep', 0);
    this.rig = scene.add.container(x, scene.floorY).setDepth(26);
    const bone = (key, u, v, ox, oy) => {
      const img = scene.add.image(u - 66, v - 68, 'max2/' + key).setOrigin(ox, oy);
      this.rig.add(img);
      return img;
    };
    this.tail = bone('tail', 114, 40, .1, .82);
    this.legs = [bone('front', 55, 42, .65, .2), bone('back', 83, 39, .45, .17)];
    this.torso = bone('body', 39, 0, 0, 0);
    this.legs.push(bone('front', 65, 42, .65, .2), bone('back', 106, 39, .45, .17));
    this.legs.forEach(leg => { leg.restX = leg.x; });
    this.head = bone('head', 50, 37, .79, .43);
    this.ear = bone('ear', 51, 33, .41, .78);
    this.voice = .58;
    this.spoken = new Set();
    this.talkAt = this.stride = this.round = this.look = 0;
    this.fx = scene.add.graphics().setDepth(27);
  }

  get body() { return this.sprite.body; }
  get center() { return this.body.center; }
  headPoint() { return { x: this.center.x + this.facing * 34, y: this.body.top - 32 }; }
  bubblePoint() {
    if (this.transforming) return { x: this.stageX, y: this.scene.floorY - 146 };
    const tip = this.rig.x + this.facing * 40;
    return { x: tip - this.facing * 30, y: this.body.bottom - 73, tailX: tip };
  }
  start() { this.setState('intro', 0); GS.Synth.roar(); }
  setState(state, duration) {
    if (this.state === 'exposed') this.weak = false;
    if (!this.giant && this.state === 'cast') this.rig.moveBelow(this.legs[2], this.legs[3]);
    if (!this.giant && state === 'cast') this.rig.bringToTop(this.legs[2]);
    this.state = state;
    this.stateT = duration;
    this.elapsed = 0;
    this.contact = state === 'charge' ? 1 : 0;
    this.body.setVelocityX(0);
  }

  hit(damage) {
    if (this.changingSide || this.transforming || !this.alive || this.state === 'sleep' || this.state === 'intro') return false;
    if (this.portals.some(gate => gate.alive)) damage *= .2;
    if (this.giant) {
      damage *= this.weak ? 1 : .1;
    }
    this.hp = Math.max(0, this.hp - damage * (this.state === 'stun' ? 2 : 1));
    if (this.storyFight && this.phase < 3 && this.hp <= this.maxHp / 2) {
      this.hp = this.maxHp / 2;
      this.transforming = true;
      this.stageX = this.center.x;
      this.body.setVelocityX(0);
      this.contact = 0;
    }
    this.hits++;
    this.scene.addTeam(GS.TUNING.team.perHit * .5);
    GS.Synth.hit();
    // Очередь не должна превращать силуэт в стробоскоп.
    if (!this.giant || this.t >= (this.flashReady || 0)) {
      this.flashT = this.giant ? .085 : .055;
      this.flashReady = this.t + .21;
    }
    if (this.giant && this.phase===3 && this.hp<=this.maxHp*.25) {
      this.startCross(true);
      return true;
    }
    if (!this.hp) {
      this.alive = false;
      if (this.giant) {
        this.scene.hud?.showBoss(false);
        this.arena.g.clear();
        this.fx.clear();
        this.weak = null;
        this.contactBoxes = [];
        this.lastSink = this.skull.y-164;
        this.lastPawAngle = this.paw.angle;
        this.lastPitch = this.skull.angle;
        this.lastOpen = 1 - this.jaw.angle/32;
        this.lastArch = this.arch || 0;
        this.lastPawX = this.paw.x;
        this.lastPaw = -this.paw.y;
        this.lastBack = 256 - (this.giant.x-this.edge)*this.facing;
        this.scene.frozenInput = true;
      }
      this.setState('dying', this.giant ? 6.35 : .95);
      this.closePortals();
      this.scene.onBossDying();
      GS.Synth.roar();
    }
    return true;
  }

  reportAttempt(result) {
    if (!GS.QUERY.balance || this.reported) return;
    this.reported=true;
    console.info('[MAX-12]', JSON.stringify({
      result, exercise:GS.QUERY.move || null, heroes:this.scene.players.map(p=>p.hero),
      seconds:+this.t.toFixed(2), hitsOnBoss:this.hits, remainingHP:this.hp,
      damageEvents:this.losses, phase:this.phase
    }));
  }

  target() {
    let best = null;
    for (const p of this.scene.players) {
      if (!p.alive || p.bubbleState) continue;
      if (!best || Math.abs(p.center.x - this.center.x) < Math.abs(best.center.x - this.center.x)) best = p;
    }
    return best;
  }

  quip(...lines) {
    if (this.t < this.talkAt) return;
    const fresh = lines.filter(line => !this.spoken.has(line));
    if (!fresh.length) return;
    const text = GS.util.pick(fresh);
    if (this.scene.chatter.say(this, text, {
      speaker: 'МЕГА-ОПОССУМ', bg: 0x301b39, color: '#fff3da', maxW: 88, time: 1.65 + text.length / 45
    })) {
      this.spoken.add(text);
      this.talkAt = this.t + 3.5;
    }
  }

  prepare(duration) {
    this.setState('windup', duration);
    GS.Synth.roar();
  }

  // Одиночные упражнения доступны с тестовой страницы. В бою чередуем
  // наземные и воздушные атаки, чтобы игрок успевал ответить с пола.
  pickMove(p) {
    const drill = GS.QUERY.move;
    const practice = drill === 'portal';
    if (this.phase === 2 && (practice || this.turn >= this.nextCall) &&
        this.scene.enemies.filter(e => e.alive && e.summoned).length < 2) {
      this.facing = this.center.x < GS.W / 2 ? 1 : -1;
      // Три площадки арены. Оставляем время добежать и выстрелить вверх.
      const spots = [[112, 272], [264, 224], [376, 224], [528, 272]];
      const players = this.scene.players.filter(hero => hero.alive && !hero.bubbleState);
      // Герою нужен прямой путь под портал и время на пять выстрелов.
      const reachable=spots.filter(([x])=>Math.abs(x-this.center.x)>78 &&
        players.some(hero=>(hero.center.x-this.center.x)*(x-this.center.x)>0 &&
          Math.abs(hero.center.x-x)<=182));
      if (reachable.length) {
        const fresh=reachable.filter(([x])=>x!==this.gateX);
        const otherTier=fresh.filter(([,y])=>y!==this.gateY);
        [this.gateX,this.gateY]=GS.util.pick(otherTier.length ? otherTier : fresh.length ? fresh : reachable);
        this.targets = [[this.gateX, this.gateY]];
        if (this.casts++ % 2) {
          const others = spots.filter(([x]) => x !== this.gateX && Math.abs(x-this.center.x)>78);
          others.sort(([a],[b]) => Math.abs(a-this.gateX)-Math.abs(b-this.gateX));
          this.targets.push(others[0]);
        }
        this.release = null;
        this.setState('cast', 1.12);
        GS.Synth.blip(.75);
        return;
      }
    }
    const moves=['charge','leap','swing'];
    let move=drill;
    if (!moves.includes(drill)) {
      // Первый показ предсказуем. Потом меняем порядок без повторов подряд.
      if (this.turn<3) move=moves[this.turn];
      else if (this.airChain>=2) move='charge';
      else move=GS.util.pick(moves.filter(x=>x!==this.previousMove));
      this.turn++;
      this.previousMove=move;
      this.airChain=move==='charge' ? 0 : this.airChain+1;
    }
    this.facing = this.center.x < GS.W / 2 ? 1 : -1;
    this.landed = false;
    if (move === 'charge') {
      this.round++;
      this.returning = this.feinted = false;
      this.prepare(this.round === 1 ? .78 : .58 + Math.random() * .22);
    } else if (move === 'leap') {
      this.mark(p);
      this.facing = this.goal < this.center.x ? -1 : 1;
      this.setState('aim', .74);
      this.quip('ЛОВИ ОПОССУМА!', 'ПОДВИНЬСЯ. Я СЯДУ.');
    } else {
      this.side = -this.facing;
      // Зацеп впереди. Входим в дугу на ходу, а не с её крайней точки.
      this.anchorX = GS.util.clamp(this.center.x + this.facing * 180, 240, GS.W - 240);
      const offset = GS.util.clamp(this.center.x + this.facing * 120 - this.anchorX, -116, 116);
      this.catchAngle = Math.asin(offset / 174);
      this.swingPhase = Math.acos(this.catchAngle / this.side);
      this.setState('hook', .46);
      GS.Synth.blip(.75);
    }
  }

  mark(p) {
    this.goal = GS.util.clamp(p ? p.center.x : GS.W / 2, 78, GS.W - 78);
  }

  shadow() {
    // Только текущая проекция тела. Вершина прыжка даёт почти незаметную тень.
    const x=this.center.x, y=this.scene.floorY;
    const k=GS.util.clamp(1-(y-this.body.bottom)/185,0,1);
    this.fx.fillStyle(0x090511,.16+.62*k).fillEllipse(x,y-2,28+44*k,4+4*k);
    if (k>.64) {
      for (const sign of [-1,1]) for (let i=0;i<4;i++) {
        const f=(this.t*5+i*.27)%1;
        this.fx.fillStyle(0xdd9273,k*(1-f)).fillRect(x+sign*(19+i*4+10*f),y-3-7*f,2,2);
      }
    }
  }

  // Полёт управляется по центру тела. Сквозные платформы не перехватывают приземление.
  fly(state, duration) {
    this.fromX = this.center.x;
    this.fromY = this.center.y;
    this.startAngle = this.tilt;
    this.duration = duration;
    this.sprite.noTiles = true;
    this.body.setAllowGravity(false);
    this.body.setVelocity(0, 0);
    this.setState(state, duration);
  }

  place(x, y) {
    // reset у Arcade берёт размер текстуры px, а не смещение большого хитбокса.
    const b = this.body;
    b.reset(x, y);
    b.updateFromGameObject();
    b.prev.copy(b.position);
    b.prevFrame.copy(b.position);
  }

  land() {
    const sc = this.scene, y = sc.floorY;
    this.body.setSize(90, 48);
    this.place(this.goal, y - 24);
    this.tilt = 0;
    this.sprite.noTiles = false;
    this.body.setAllowGravity(true);
    this.landed = true;
    if (this.state === 'dive') this.quip('ХВОСТ ЗАТЕК.', 'Я ТАМ ЧУТЬ НЕ УСНУЛ.');
    this.setState(sc.stats.hits === this.hitsBefore ? 'stun' : 'recover', 1.25);
    sc.fx.shake(170, 3);
    sc.fx.puff(this.goal, y, 10);
    sc.fx.ring(this.goal, y - 5, { color: 0xb4ff5a, to: 2, ms: 310 });
    GS.Synth.stomp();
    for (const d of [-1, 1]) sc.shots.fireEnemy('wave', this.goal + d * 18, y - 7, d * 215, 0);
  }

  swingPoint(theta) {
    return { x: this.anchorX + 174 * Math.sin(theta), y: 40 + 174 * Math.cos(theta) };
  }

  drawTail() {
    const g = this.cord;
    const x = this.anchorX, y = 40;
    g.fillStyle(0x151227).fillRect(x - 24, 0, 48, 48);
    g.fillStyle(0x69648d).fillRect(x - 20, y, 40, 8);
    g.fillStyle(0xc3b9eb).fillRect(x - 19, y + 1, 38, 2);
    if (this.tail.visible) return;
    const joint = this.rig.getWorldTransformMatrix().transformPoint(45, -29);
    const k = this.state === 'lift' ? .24 + .76 * (this.elapsed / this.duration - .55) / .45 : 1;
    this.tailTo(joint, x, y, k);
  }
  tailTo(joint, x, y, k) {
    const g = this.cord;
    const dx = (x - joint.x) * k, dy = (y - joint.y) * k;
    const count = Math.ceil(Math.hypot(dx, dy) / 4) + Math.ceil(16 * (1 - k));
    for (let i = 0; i <= count; i++) {
      const t = i / (count || 1);
      const u = Math.round(joint.x + dx * t + 10 * Math.sin(2 * Math.PI * t) * (1 - k));
      const v = Math.round(joint.y + dy * t);
      const r = 5 - 2 * t;
      g.fillStyle(0x291332).fillCircle(u, v, r + 1);
      g.fillStyle(i % 2 ? 0xf47392 : 0xcf476c).fillCircle(u, v, r);
      g.fillStyle(0xffafad).fillRect(u - 2, v - 2, 2, 2);
    }
    if (k === 1) g.lineStyle(4, 0xff829c).strokeCircle(x, y, 7);
  }

  aerial(p) {
    const k = Math.min(1, this.elapsed / this.duration);
    const floor = this.scene.floorY - 24;
    if (this.state === 'lift') {
      const end = this.swingPoint(this.catchAngle);
      // Парабола с касательной скоростью маятника в момент захвата.
      const speed = 174 * Math.sin(this.swingPhase) * Math.PI * 2 / 2.45;
      const vx = this.facing * speed * Math.cos(this.catchAngle);
      const vy = -this.facing * speed * Math.sin(this.catchAngle);
      const x = GS.util.lerp(this.fromX, end.x, k) +
        (end.x - this.fromX - vx * this.duration) * k * (1 - k);
      const y = GS.util.lerp(this.fromY, end.y, k) +
        (end.y - this.fromY - vy * this.duration) * k * (1 - k);
      this.place(x, y);
      // До зацепа летим мордой вперёд. Вес переносится на хвост уже на дуге.
      const roll = GS.util.clamp((k - .18) / .82, 0, 1);
      this.tilt = this.facing * (-.22 + .67 * roll * roll * (3 - 2 * roll));
      if (k === 1) {
        this.fly('swing', 2.45 * (1 - this.swingPhase / (2 * Math.PI)));
        GS.Synth.stomp();
        this.scene.fx.sparks(this.anchorX, 40, 6, 0xffc28a);
        this.hitsBefore = this.scene.stats.hits;
      }
    } else if (this.state === 'swing') {
      const theta = this.side * Math.cos(GS.util.lerp(this.swingPhase, 2 * Math.PI, k));
      const pos = this.swingPoint(theta);
      // После зацепа хвост вытягивается под весом тела. Внизу морда проходит у пола.
      const stretch = this.ease(this.elapsed, 0, .34) * Math.cos(theta) ** 3;
      pos.y += (this.scene.floorY - 60 - 214) * stretch;
      const load = Math.min(1, this.elapsed / .36);
      this.tilt = GS.util.lerp(this.startAngle, this.facing * Math.PI / 2 - theta, load * load * (3 - 2 * load));
      const upright = Math.abs(Math.sin(this.tilt));
      this.body.setSize(90 - 32 * upright, 48 + 36 * upright);
      this.place(pos.x, pos.y);
      this.contact = 1;
      if (this.stateT < .8) {
        if (this.goal == null) this.mark(p);
      }
      this.shadow();
      if (k === 1) {
        this.fly('dive', .78);
        this.body.setSize(90, 48);
        this.place(pos.x, pos.y);
        GS.Synth.roar();
      }
    } else {
      const dive = this.state === 'dive';
      const y = GS.util.lerp(this.fromY, floor, k) - (dive ? 44 : 155) * 4 * k * (1 - k);
      this.place(GS.util.lerp(this.fromX, this.goal, k), y);
      this.tilt = dive ? this.startAngle * (1 - k) : this.facing * (k - .5) * .85;
      this.contact = k >= .5 ? 1 : 0;
      this.shadow();
      if (k === 1) this.land();
    }
  }

  beginGrowth() {
    const sc = this.scene;
    this.transforming = sc.frozenInput = true;
    this.phase = 3;
    this.setState('growth', 6.85);
    // В упражнении «Рост» переход запускается без попадания.
    this.stageX ??= this.center.x;
    this.startY = this.center.y;
    this.startAngle = this.tilt;
    this.facing = this.stageX < GS.W / 2 ? 1 : -1;
    this.edge = this.facing > 0 ? 0 : GS.W;
    this.sprite.noTiles = true;
    this.body.setAllowGravity(false).setVelocity(0, 0);
    this.body.setSize(90, 48);
    this.tilt = 0;
    this.closePortals();
    for (const e of sc.enemies) {
      if (!e.alive || !e.summoned) continue;
      sc.fx.burst(e.center.x, e.center.y, 8, ['v', 'g']);
      e.alive = false;
      e.destroy();
    }
    for (const group of [sc.shots.enemy, sc.shots.player]) {
      for (const shot of group.getChildren()) sc.shots.kill(shot, false);
    }
    this.cube = sc.add.image(0, 0, 'item/artifact').setDepth(29).setVisible(false);

  }

  nearArtifact(hero) {
    // Куб лежит на полу. Пробежка по платформе над ним не будит босса.
    return hero.alive && !hero.bubbleState &&
      Math.abs(hero.center.x - this.dropX) <= 48 &&
      Math.abs(hero.body.bottom - this.scene.floorY) <= 20;
  }

  // Ключевые позы задаются в секундах. Соседние движения перекрываются.
  ease(t, start, duration) {
    const k = GS.util.clamp((t - start) / duration, 0, 1);
    return k*k*(3-2*k);
  }

  growth(dt, p) {
    const sc = this.scene, t = this.elapsed, d = this.facing, floor = sc.floorY;
    const at = time => t >= time && t - dt < time;
    const e = (a, b) => this.ease(t, a, b);
    const speech = { priority: true, bg: 0x153847, color: '#baffec' };
    for (const hero of sc.players) {
      hero.idleT = 0;
      if (!this.waitingForStep && hero.alive && !hero.bubbleState) hero.facing = hero.center.x < this.stageX ? 1 : -1;
    }
    const land = e(0,.42), buckle = e(.38,.39) - e(2.42,.34);
    const settle = Math.sin(Math.PI * e(.77,.28));
    const x = this.stageX;
    this.place(x, this.startY + (floor - 24 - this.startY) * land);
    this.arenaShade = .24 * land * (1-e(5.6,1));
    this.fx.setDepth(24).fillStyle(0x09051c,this.arenaShade).fillRect(0,0,GS.W,GS.H);
    if (at(.77)) {
      sc.fx.puff(x + d*33,floor,9);
      GS.Synth.stomp();
      const sites = [110,145,178,225,270,315,360].map(distance => x + d*distance)
        .filter(cx => cx >= 40 && cx <= GS.W - 40);
      this.dropX = sites.find(cx => sc.players.every(h => Math.abs(h.center.x - cx) > 52)) || sites[0];
    }
    if (at(1.12) && p) p.say('Всё? Победили?', { ...speech, time: 1.15 });
    if (at(1.54)) { GS.Synth.blip(1.6); sc.fx.ring(this.dropX, floor-12, {color:0xbc71ff,to:1.2}); }
    if (!this.approaching && t >= 2.12 && !this.waitingForStep) {
      sc.frozenInput = false;
      this.waitingForStep = true;
      this.waitStart=this.t;
    }
    if (at(2.46)) sc.chatter.say(this, 'МОЁ!', { ...speech, time:.7, speaker:'МЕГА-ОПОССУМ' });
    if (t < 4.93) {
      this.pose(p,dt);
      const wake = e(2.17,.23), crouch = e(2.68,.17)-e(2.85,.19);
      const leap = e(2.84,.39), bite = e(3.13,.14)-e(3.4,.36);
      const lift = e(3.43,.44)-e(4.01,.36);
      const swallow = Math.sin(Math.PI*e(3.84,.56));
      const retreat = .55*e(3.61,.64) + .45*e(4.31,.74), swell = e(4.05,1.18);
      const hop = Math.sin(Math.PI*e(3.61,.64));
      const stride = Math.sin(Math.PI*e(4.31,.74));
      const reach = this.dropX === undefined ? 0 : (this.dropX-x)-d*52;
      const scale = 1 + 1.68*swell;
      this.rig.x = Math.round(x + reach * leap - (x + reach - this.edge - d*16)*retreat);
      this.rig.y = Math.round(this.rig.y - 20*Math.sin(Math.PI*leap) - 16*hop - 7*stride);
      this.rig.rotation = this.startAngle*(1-land);
      this.rig.setScale(-d*scale, scale*(1-.23*buckle-.14*crouch+.06*settle));
      this.torso.y += 10*buckle + 4*bite - 5*swallow;
      this.head.y = -31 + 6*buckle - 5*wake*buckle + 2*bite - 10*lift - 1.5*swell;
      this.head.angle = -5*buckle + 18*wake*buckle - 5*bite + 31*lift + 6*swell;
      this.head.setTexture(t > .54 && t < 2.17 ? 'max2/blink' : t > 2.65 && t < 3.35 ? 'max2/grin' : 'max2/head');
      this.ear.y = this.head.y - 4;
      const twitch=this.waitingForStep ? Math.pow(Math.max(0, Math.sin((this.t-this.waitStart)*5)),8) : 0;
      this.ear.angle = this.head.angle - 24*twitch + 61*buckle - 42*wake*buckle + 15*swallow;
      this.tail.setVisible(true).setAngle(30*buckle + 9*Math.sin(this.t*6)*(1-buckle) - 30*leap*(1-retreat));
      this.legs.forEach((leg,i) => {
        const front = i%2 === 0;
        leg.angle = (front ? 55 : -43)*buckle + (front ? 33 : -27)*Math.sin(Math.PI*leap);
        leg.angle += (front ? -29 : 38)*hop + (i<2 ? -24 : 24)*stride;
        leg.y += 9*hop + 6*stride + 9*buckle + (front ? 5 : 1)*crouch;
      });
      // Куб вылетает из пасти, отскакивает от пола и остаётся на месте до укуса.
      if (t >= .8 && t < 3.98) {
        const drop = GS.util.clamp((t-.8)/.74,0,1);
        const bounce = Math.sin(Math.PI*e(1.54,.31));
        const mouth = this.head.getWorldTransformMatrix().transformPoint(-31,19);
        const take = e(3.18,.18), gulp = e(3.55,.43);
        const cx = x+d*52 + (this.dropX-x-d*52)*drop;
        const cy = floor-13-4*(1-drop)-203*drop*(1-drop)-9*bounce;
        this.cube.setVisible(true).setScale(1.45*(1-gulp)).setAngle(360*drop+80*gulp)
          .setPosition(Math.round(cx+(mouth.x-cx)*take-d*24*gulp), Math.round(cy+(mouth.y-cy)*take-6*gulp));
        if (this.waitingForStep) {
          const pulse=.5+.5*Math.sin(this.t*5);
          this.cube.setScale(1.4+.12*pulse).setY(cy-2*pulse);
          for (let r=3;r>0;r--) this.fx.fillStyle(0xb7ff53,.05+.08*pulse).fillCircle(cx,cy,7+r*5+3*pulse);
          for (const hero of sc.players) if (hero.alive && !hero.bubbleState) hero.facing=hero.center.x<cx?1:-1;
        }
      }
      if (at(3.23)) { GS.Synth.hit(); sc.fx.puff(this.dropX,floor,6); }
      if (at(3.98)) { this.cube.destroy(); GS.Synth.blip(.48); }
      if (at(4.25)) sc.fx.puff(this.rig.x,floor,8);
      if (at(4.35)) { sc.fx.ring(this.rig.x,floor-50,{color:0xafff47,to:2.7}); GS.Synth.portal(); }
      if (t > 4.25 && Math.floor(t*22)!==Math.floor((t-dt)*22)) sc.fx.burst(this.rig.x+d*40,floor-58,2,['v','g']);
    } else if (t < 5.59) {
      // Шесть рисованных поз. Размер меняется каждый тик, нос и лапа
      // привязаны к краю арены и полу, независимо от полей исходного кадра.
      if (!this.growing) {
        this.rig.setVisible(false);
        this.growing = sc.add.image(this.edge,floor,'max2/step0').setOrigin(1,1).setDepth(26);
      }
      const u = (t-4.93)/.66;
      const frame = Math.min(5,Math.floor(6*u));
      const nose = [25,24,24,23,17,19][frame];
      const width = (143+48*u)/(220-nose);
      this.growing.setTexture('max2/step'+frame)
        .setScale(-d*width,(155+64*u)/232)
        .setPosition(this.edge-4*d,floor);
      if (at(5.22)) sc.fx.burst(this.edge+d*108,floor-90,12,['g','v','w']);
    } else {
      if (at(5.59)) {
        this.growing.destroy();
        this.createGiant();
        const hero = sc.players.find(h => h!==p && h.alive && !h.bubbleState) || p;
        if (hero) hero.say('Зря мы его покормили…', { ...speech, time:1.65 });
      }
      const k = 1-Math.pow(1-Math.min(1,(t-5.59)/.98),2);
      const roar = 1-e(6.39,.46);
      this.giantPose({scale:.81+.19*k, open:roar, pitch:8*(e(5.59,.39)-e(6.28,.57)),
        paw:29*(e(5.59,.45)-e(6.06,.22))});
      if (at(5.68)) GS.Synth.roar();
      if (at(6.28)) this.stamp();
      if (this.stateT <= 0) {

        this.transforming = sc.frozenInput = false;
        this.fx.setDepth(27);
        this.startGiant();
        sc.onBossPhase(3);
      }
    }
  }

  createGiant() {
    this.rig.setVisible(false);
    const sc = this.scene;
    this.giant = sc.add.container(0,0).setDepth(26);
    this.skull = sc.add.container(222,164);
    this.throat = sc.add.graphics();
    this.skull.add(this.throat);
    const part = (key,x,y) => sc.add.image(x-222,y-164,'max2/'+key).setOrigin(x/265,y/272);
    this.jaw = part('jaw',141,129);
    this.crown = sc.add.image(0,0,'max2/mane').setOrigin(222/350,164/218);
    this.lid = sc.add.image(62-222,60-164,'max2/lid').setOrigin(0);
    this.earTip = sc.add.image(-56,-89,'max2/giant-ear').setOrigin(31/82,57/76);
    this.snout = sc.add.image(-202,-34,'max2/nose');
    this.eye=sc.add.graphics();
    this.skull.add([this.jaw,this.crown,this.earTip,this.snout,this.eye,this.lid]);
    this.shoulder = sc.add.image(449,278,'max2/shoulder').setOrigin(280/410,1);
    this.farPaw = sc.add.image(100,33,'max2/paw').setOrigin(0).setScale(.88).setTint(0x877197);
    this.paw = sc.add.image(0,0,'max2/paw').setOrigin(0);
    this.curl = sc.add.image(0,0,'max2/curl').setOrigin(348/410,129/252);
    this.giant.add([this.curl,this.shoulder,this.farPaw,this.skull,this.paw]);
    this.flashParts = [this.curl,this.shoulder,this.farPaw,this.paw,this.jaw,
      this.crown,this.earTip,this.snout,this.lid].map(part => [part, part.texture.key]);
  }

  giantPose({ scale=1, open=0, pitch=0, paw=0, sink=0, back=0, shut=false }) {
    const d = this.facing;
    this.giant.setScale(-d*scale,scale).setPosition(this.edge+d*(256*scale-back),this.scene.floorY-271*scale);
    this.skull.setPosition(222,164+sink).setAngle(pitch);
    const hip = this.shoulder.getLocalTransformMatrix().transformPoint(341-280,-123);
    this.curl.setPosition(hip.x,hip.y).setAngle(this.shoulder.angle+11*Math.sin(this.t*5)+6*open);
    this.jaw.angle = (1-open)*32;
    // Подложка соединяет верхний ряд зубов с подвижной челюстью.
    const a = this.jaw.rotation;
    const lower = (x,y) => ({
      x: -81 + x*Math.cos(a) - y*Math.sin(a),
      y: -35 + x*Math.sin(a) + y*Math.cos(a)
    });
    const lit = this.flashT > 0;
    this.throat.clear().fillStyle(lit ? 0x9b907e : 0x100b1b).fillPoints([
      {x:-184,y:-26}, {x:-101,y:-52}, {x:-65,y:-47},
      lower(2,12), lower(-14,38), lower(-40,62), lower(-58,72),
      lower(-59,58), {x:-166,y:-19}
    ],true);
    this.paw.y = -paw;
    this.paw.angle = 0;
    this.lid.visible = shut;
    // Зрачок следует за точкой, запомненной перед броском, а не за героем.
    const tracking=this.state==='bite'||this.state==='lunge';
    const rage=this.phase===4;
    const eye=this.eye.clear();
    if (!shut && !lit && (tracking || rage)) {
      const m=this.skull.getWorldTransformMatrix();
      const focus=tracking ? m.applyInverse(this.biteX,this.biteY) : {x:-240,y:0};
      const angle=Math.atan2(focus.y+67,focus.x+112);
      const x=-112+Math.round(Math.cos(angle)*6), y=-67+Math.round(Math.sin(angle)*4);
      eye.fillStyle(rage?0xff6627:0xffcf38).fillCircle(-118.5,-64,4.7);
      if (rage) eye.fillStyle(0xff6627).fillEllipse(-112,-67,21,15)
        .fillStyle(0xffaf26).fillEllipse(-112,-66,16,10);
      eye.fillStyle(0x200f25).fillCircle(x,y,3.5);
      eye.fillStyle(0xffffff).fillRect(-116,-71,4,3);
    }
    if (lit !== this.lit) {
      this.lit = lit;
      for (const [part, key] of this.flashParts) part.setTexture(lit ? key + '-hit' : key);
      this.farPaw.setTint(lit ? 0xf1eaf4 : 0x877197);
    }
  }

  stamp() {
    const sc = this.scene;
    GS.Synth.stomp();
    sc.fx.shake(165,3);
    sc.fx.puff(this.edge+this.facing*145,sc.floorY,14);
  }

  // MAX-06. Один цикл: прицеливание, бросок, сжатие челюстей и отход.
  startGiant() {
    this.phase = 3;
    this.sprite.noTiles = true;
    this.body.setAllowGravity(false).setVelocity(0,0);
    this.body.setSize(236,225);
    this.setState('giant', 1.15);
    this.arena = new GS.MaxArena(this);
    this.biteTurn = 0;
    this.queue=[];
    this.openingDone=false;
    this.movesToCast=1;
    this.lastSeries=null;
    this.giantAttack();
  }

  get changingSide() { return this.state==='rage' || this.state==='cross'; }

  fighters() {
    return this.scene.players.filter(p=>p.alive && !p.bubbleState);
  }

  // К моменту смены края все опасности старой позы должны исчезнуть.
  startCross(rage=false) {
    this.weak=null;
    this.fx.clear();
    this.arena.g.clear();
    this.contactBoxes=[];
    this.afterLaser=this.snapped=false;
    this.caught=new Set();
    this.behindBite=null;
    this.nextEdge=GS.W-this.edge;
    this.entry={
      pitch:this.skull.angle, sink:this.skull.y-164, open:1-this.jaw.angle/32,
      back:256-(this.giant.x-this.edge)*this.facing, paw:this.paw.x,
      lift:-this.paw.y, shoulder:this.shoulder.angle, far:this.farPaw.x
    };
    this.turned=false;
    this.setState(rage?'rage':'cross',rage?3.16:2.48);
    if (rage) {
      this.closePortals();
      this.movesToCast=1;
      this.phase=4;
      this.hp=this.maxHp*.25;
      this.queue=[];
      this.lastSeries=null;
      GS.Synth.chomp();
      this.scene.fx.shake(170,3);
    }
  }

  changeSide() {
    const sc=this.scene, t=this.elapsed, rage=this.state==='rage';
    const u=t-(rage ? .68 : 0), entry=this.entry;
    if (u<.55) {
      const k=this.ease(u,0,.55), recoil=this.ease(t,0,.38);
      const roar=rage ? this.ease(t,.18,.28)-this.ease(t,.54,.32) : 0;
      if (rage && t>.18 && !entry.roared) {
        entry.roared=true;
        GS.Synth.roar();
        sc.fx.shake(280,4);
        for(let x=45;x<GS.W;x+=98) sc.fx.burst(x,54,4,['v','p']);
      }
      this.shoulder.angle=entry.shoulder*(1-recoil);
      this.paw.x=entry.paw*(1-recoil);
      this.farPaw.x=100+(entry.far-100)*(1-recoil);
      this.giantPose({pitch:entry.pitch*(1-recoil)+15*roar-6*k,
        open:entry.open*(1-this.ease(t,0,.14))+roar,
        sink:entry.sink*(1-recoil)-12*roar, paw:entry.lift*(1-recoil)+28*k,
        back:entry.back*(1-recoil)*(1-k)+24*recoil+255*k, shut:t<.19});
      return;
    }
    if (!this.turned) {
      this.turned=true;
      this.edge=this.nextEdge;
      this.facing=this.edge===0 ? 1 : -1;
      this.arena.plan((this.arena.index+1)%this.arena.layouts.length);
      this.arena.apply(true);
      this.braceGiant(0,0,0,0,0);
      GS.Synth.claw();
    }
    // Когти показываются первыми. Туловище выходит только после паузы.
    const peek=this.ease(u,.58,.38), emerge=this.ease(u,1.40,.86);
    const plant=this.ease(u,1.03,.22);
    const back=265*(1-emerge);
    this.giantPose({back,pitch:9*(1-emerge),open:.38*Math.sin(Math.PI*emerge),
      paw:(1-plant)*28+15*Math.sin(Math.PI*emerge)});
    this.paw.x=-186*peek*(1-emerge);
    if (plant===1 && !entry.stamped) { this.stamp(); entry.stamped=true; }
    // Если герой остался у стены, лапа мягко вытесняет его, не раня.
    const margin=22+60*peek+171*emerge;
    for(const p of this.fighters()) {
      const b=(p.inMech || p).body, overlap=margin-(b.center.x-this.edge)*this.facing;
      if(overlap>0) {
        b.position.x+=this.facing*overlap;
        if(b.velocity.x*this.facing<0) b.velocity.x=0;
        b.updateCenter();
      }
    }
    if (this.stateT<=0) {
      this.place(this.edge+145*this.facing,sc.floorY-134);
      this.setState('giant',rage ? .5 : .23);
      if (rage) {
        sc.onBossPhase(4);
        // Сбрасываем на свободную сторону, сквозь сменные платформы до пола.
        const x=this.edge+this.facing*Phaser.Math.Between(305,GS.W-64);
        const crate=new GS.MechCrate(sc,x,0);
        crate.sprite.body.setAllowGravity(true).setMaxVelocityY(190);
        sc.physics.add.collider(crate.sprite,sc.layer,null,(sprite,tile)=>tile.pixelY>=sc.floorY);
        sc.objects.push(crate);
        sc.crate=crate;
      }
    }
  }

  // Выбор серии отделён от поз. Продолжение проверяется уже на новой арене.
  chooseSeries(heroes) {
    const drill=GS.QUERY.move;
    if (this.arena.practice) return ['tail'];
    if (drill==='laser'||drill==='bite') return [drill];
    const cramped=heroes.some(p=>Math.abs(p.center.x-this.edge)<243);
    const atEdge=heroes.some(p=>Math.abs(p.center.x-this.edge)>505);
    const above=heroes.some(p=>p.body.bottom<this.scene.floorY-42);
    if (this.phase===3) {
      if (!this.openingDone) {
        this.openingDone=true;
        return ['bite','tail','laser'];
      }
      const choices=['bite','laser'];
      if(above || this.lastSeries==='laser') choices.push('tail');
      const options=choices.filter(x=>x!==this.lastSeries && !(x==='bite'&&atEdge));
      this.lastSeries=options.length ? GS.util.pick(options) : 'tail';
      return this.lastSeries==='tail' ? ['tail','bite'] : [this.lastSeries];
    }
    const forced=drill==='rage' && GS.QUERY.series;
    const series={A:['tail','laser'], B:['cross','bite'], C:['laser','bite']};
    let options=['A','B','C'].filter(x=>x!==this.lastSeries);
    if (this.lastSeries===null) options=['A','C'];
    let name=GS.util.pick(options);
    if ((atEdge || cramped) && options.includes('B')) name='B';
    else if (above && options.includes('A')) name='A';
    if (['A','B','C'].includes(forced)) name=forced;
    this.lastSeries=name;
    return series[name];
  }

  nextMove() {
    const heroes=this.fighters();
    if (!heroes.length) return;
    if (!this.queue.length) this.queue=this.chooseSeries(heroes);
    const move=this.queue[0];
    const falling=heroes.some(p=>!p.onGround && p.body.velocity.y>0);
    if (falling && this.stateT>-.55) return;
    if (this.movesToCast<=0 && !this.arena.practice && !['laser','bite'].includes(GS.QUERY.move)) {
      const count=this.scene.enemies.filter(e=>e.alive && e.summoned).length;
      if (count<2) {
        const floor=this.scene.floorY;
        this.targets=[[this.edge+this.facing*Phaser.Math.Between(308,386),floor]];
        if (this.phase===4 && !count) this.targets.push([this.edge+this.facing*Phaser.Math.Between(480,564),floor]);
        this.casts++;
        this.movesToCast=this.phase===4 ? 2 : 3;
        this.setState('cast',1);
        GS.Synth.claw();
        return;
      }
    }
    this.movesToCast--;
    this.queue.shift();
    if (move==='cross') this.startCross();
    else if (move==='tail') this.arena.start();
    else if (move==='laser') this.chargeLaser();
    else this.aimBite();
  }

  aimBite() {
    const heroes = this.fighters();
    if (!heroes.length) return;
    const target = heroes[this.biteTurn++ % heroes.length];
    const distance = GS.util.clamp((target.center.x-this.edge)*this.facing, 211, 480);
    this.biteX = this.edge + distance*this.facing;
    this.biteY = GS.util.clamp(target.center.y, 161, this.scene.floorY-29);
    // Напарник у корпуса не должен получить удар движущимся плечом,
    // когда до дальней цели больше одного прыжка. Сами зубы опасны обоим.
    this.behindBite=heroes.find(p=>p!==target && (this.biteX-p.center.x)*this.facing>90);
    this.advance = distance - 172;
    this.biteClick=false;
    this.snapped=false;
    this.caught = new Set();
    this.setState('bite', 1.12);
    GS.Synth.claw();
  }

  // Во время передышки уязвим весь силуэт, включая лапы за пределами головы.
  canHitShot(shot) {
    if (this.changingSide) return false;
    if (!this.weak) return true;
    const { x, y } = shot.body.center;
    const mouth = this.skull.getWorldTransformMatrix().applyInverse(x, y);
    if (mouth.x >= -184 && mouth.x <= -65 && mouth.y >= -42 && mouth.y <= 26) return true;
    return this.flashParts.some(([part, key]) => {
      if (!part.visible) return false;
      const local = part.getWorldTransformMatrix().applyInverse(x, y);
      const u = Math.floor(local.x + part.displayOriginX);
      const v = Math.floor(local.y + part.displayOriginY);
      return u >= 0 && v >= 0 && u < part.width && v < part.height &&
        this.scene.textures.getPixelAlpha(u, v, key) > 0;
    });
  }

  // Подъём груди вокруг задних лап. Передние лапы остаются под плечами.
  braceGiant(arch, reach, breathing, shift, load) {
    this.arch = arch;
    this.shoulder.setPosition(449-41*arch,278-2*arch+breathing).setAngle(14*arch-4*reach);
    this.farPaw.setPosition(100+shift*.2-48*arch,33-13*load);
    this.paw.x=shift*.11+reach*46-64*arch;

  }

  chargeLaser() {
    this.beamY = null;
    this.beamHits=new Set();
    this.fired=false;
    this.setState('laser',1.4);
    GS.Synth.beamCharge();
  }

  // Вращаем лапу вокруг когтей: движение плеча не сдвигает опору.
  laserStance(lean,step,back,lift) {
    const a=lean*12*Math.PI/180;
    this.paw.setRotation(a).setPosition(
      -back-step+39*lean+126*(1-Math.cos(a))+265*Math.sin(a),
      -lift+265*(1-Math.cos(a))-126*Math.sin(a)-7*lean);
    this.farPaw.setPosition(100-back-9*lean,33);
    this.shoulder.setPosition(449-17*lean,278).setAngle(-6*lean);
    const hip=this.shoulder.getLocalTransformMatrix().transformPoint(61,-123);
    this.curl.setPosition(hip.x,hip.y);
  }

  laserAttack() {
    const t=this.elapsed, sc=this.scene, g=this.fx, d=this.facing;
    // Сначала следим за героем, затем оставляем ему 0,55 с на уклонение.
    if (this.beamY === null || t < .65) {
      const target = this.target();
      const body = target && (target.inMech || target).body;
      const forced = GS.QUERY.move === 'laser' && GS.QUERY.height;
      if (forced === 'high' || forced === 'low') {
        this.beamY = sc.floorY - (forced === 'high' ? 79 : 29);
      } else if (body) {
        this.beamY = GS.util.clamp(Math.round(body.center.y), sc.floorY-224, sc.floorY-22);
      } else if (this.beamY === null) this.beamY = sc.floorY-22;
    }
    const y = this.beamY;
    const k=Math.min(1,t/1.2), firing=t>=1.2;
    const recoil=firing ? Math.sin(Math.PI*(t-1.2)/.2) : 0;
    const ease=(start,duration)=>this.ease(t,start,duration);
    const inhale=ease(0,.27)-ease(.27,.49);
    const lower=ease(.19,.85);
    const plant=ease(.12,.52);
    const low=y>sc.floorY-50;
    // Сначала шаг и перенос веса, затем поворот головы вокруг основания шеи.
    const aimPitch = GS.util.clamp(-7 + (sc.floorY-y-29)*.25, -9, 42);
    const pitch=5*inhale+aimPitch*lower;
    const open=(low ? .3 : .9)*ease(.35,.68);
    const sink=(y-sc.floorY+107+137*Math.sin(pitch*Math.PI/180))*lower-5*inhale;
    const back=10*inhale-29*lower+9*recoil;
    const lean=(low?1:.52)*lower;
    const step=27*plant;
    this.giantPose({pitch,sink,open,back,paw:0});
    this.laserStance(lean,step,back,Math.sin(Math.PI*plant)*16);
    this.earTip.angle=10*inhale-9*ease(.41,.68)+8*recoil;
    const matrix=this.skull.getWorldTransformMatrix();
    const mouth=matrix.transformPoint(-137,0);
    this.place(mouth.x,mouth.y-27);
    this.laserPose={pitch,sink,open,back,lean,step};
    const x=Math.round(mouth.x), cy=Math.round(mouth.y);
    const end=d>0?GS.W-16:16, left=Math.min(x,end), width=Math.abs(x-end);
    if (!firing) {
      // Тонкий след заряда показывает уже зафиксированную высоту луча.
      if (t >= .65) {
        const warning = ease(.65,.12);
        g.fillStyle(0xff174e,.13*warning).fillRect(left,y-2,width,5);
        g.fillStyle(0xff5175,(.45+.4*ease(.98,.2))*warning).fillRect(left,y,width,1);
      }
      for(let i=0;i<15;i++){
        const u=(i/15+t*1.65)%1, a=i*2.4+t*2;
        const r=(1-u)*46;
        g.fillStyle(0xff5078,u*k).fillCircle(x+Math.cos(a)*r,cy+Math.sin(a)*r*.72,1+2*u);
      }
    } else {
      if (!this.fired) { this.fired=true; GS.Synth.laser(); sc.fx.shake(100,1); }
      for(const [h,color,alpha] of [[15,0xff003c,.13],[9,0xff0044,.35],[5,0xff144b,1],[3,0xff8aaf,1],[2,0xfff7f1,1]])
        g.fillStyle(color,alpha).fillRect(left,y-h,width,2*h);
      sc.fx.sparks(end,y,3,0xff4363);
      for(const p of sc.players) {
        if (!p.alive || p.bubbleState || this.beamHits.has(p)) continue;
        const actor=p.inMech || p, b=actor.body;
        if (b.right<left || b.left>left+width || b.bottom<=y-4 || b.top>=y+4) continue;
        this.beamHits.add(p);
        actor.hurt(2,x);
      }
    }
    const radius=2+10*k-4*ease(1.05,.14)+3*recoil;
    for(let i=4;i>0;i--) g.fillStyle(0xff003e,.13*k).fillCircle(x,cy,radius*i*.8);
    g.fillStyle(0xff3262,k).fillCircle(x,cy,radius+2);
    g.fillStyle(0xfff8ea,k).fillCircle(x,cy,radius*.68);
  }

  giantAttack() {
    const sc=this.scene, d=this.facing, t=this.elapsed;
    const e=(a,b)=>this.ease(t,a,b);
    if (this.changingSide) { this.changeSide(); return; }
    let load=0, reach=0, open=0, lift=0, snap=0;
    if (this.state==='laser') {
      if (t<1.4) { this.laserAttack(); return; }
      if (this.queue[0]==='bite' && this.fighters().every(p=>Math.abs(p.center.x-this.edge)>235)) {
        this.setState('recoil',.46);
        return;
      }
      this.queue=[];
      // После прыжка герой может оказаться на боковой платформе.
      const hero=this.fighters().sort((a,b)=>Math.abs(a.center.x-this.edge)-Math.abs(b.center.x-this.edge))[0];
      const body=hero && (hero.inMech || hero).body;
      const shelf=body && sc.isOnewayAt(body.center.x,body.bottom+2);
      this.biteY=shelf ? Math.max(161,body.bottom-16) : sc.floorY-29;
      this.afterLaser=true;
      this.advance=hero ? GS.util.clamp(Math.abs(hero.center.x-this.edge)-332,0,210) : 96;
      this.caught=new Set();
      this.setState('exhale',.68);
      return;
    }
    if (this.state==='recoil') {
      const k=1-e(0,.46), pose=this.laserPose;
      this.giantPose({pitch:pose.pitch*k,open:pose.open*k,sink:pose.sink*k,back:pose.back*k});
      this.laserStance(pose.lean*k,pose.step*k,pose.back*k,12*Math.sin(k*Math.PI));
      if(this.stateT<=0) this.setState('giant',.14);
      return;
    }
    if (this.state === 'rebuild') {
      this.arena.update();
      return;
    }
    if (this.state === 'giant') {
      if (this.stateT <= 0 && !this.arena.fixed) {
        this.nextMove();
        return;
      }
    } else if (this.state === 'bite') {
      load=e(0,.82);
      open=e(.23,.82);
      lift=load;
      if (t>.84 && !this.biteClick) { this.biteClick=true; GS.Synth.claw(); }
      if (this.stateT<=0) { this.setState('lunge',.36); GS.Synth.roar(); }
    } else if (this.state === 'lunge') {
      reach=e(0,.36);
      load=lift=1-reach;
      open=1;
      if (this.stateT<=0) this.setState('chomp',.35);
    } else if (this.state === 'chomp') {
      reach=1;
      snap=e(.035,.145);
      open=1-snap;
    } else if (this.state==='exhale') {
      reach=e(0,.68);
      open=.24+.76*reach;
      if(this.stateT<=0) this.setState('exposed',1.82);
    } else if (this.state === 'exposed') {
      reach=1;
      open=(this.afterLaser ? 1 : e(0,.23))*this.ease(this.stateT,0,.34);
      if (this.stateT<=0) this.setState('withdraw',.74);
    } else if (this.state === 'withdraw') {
      reach=1-e(.03,.71);
      if (this.stateT<=0) {
        this.afterLaser=false;
        this.behindBite=null;
        this.setState('giant',this.phase===4 ? .33 : .54);
      }
    }
    const breathing=Math.sin(this.t*3)*(1-reach);
    const shift=(this.advance || 0)*reach;
    const sink=((this.biteY || 249)-249)*reach;
    // Поднимаем морду поворотом вокруг шеи. Компенсируем поворот
    // в точке между зубами, чтобы зубы сомкнулись на выбранной высоте.
    const arch=GS.util.clamp(-sink/88,0,1);
    const resting=this.state==='exhale' ? 1-reach : 0;
    const blend=(key,value)=>resting ? value*reach+this.laserPose[key]*resting : value;
    const aim=GS.util.clamp((249-(this.biteY || 249))/86,-1,1);
    const pitch=breathing*1.6+load*(3+aim*14)-8*reach+19*arch;
    const neckY=sink-aim*load*14+140*(Math.sin(pitch*Math.PI/180)-Math.sin((pitch-19*arch)*Math.PI/180));
    // На нижнем ярусе подбородок останавливается у пола.
    const low = GS.util.clamp((sink-34)/24,0,1);
    this.braceGiant(arch,reach+resting,breathing,shift,load);
    this.giantPose({open:blend("open",open*(1-.58*low)), pitch:blend("pitch",pitch), sink:blend("sink",neckY-4*low), back:blend("back",24*load-shift), paw:25*lift+24*arch,
      shut: snap>.92 || (this.state==='giant' && t>.53 && t<.63)});
    if (this.afterLaser) {
      const lean=blend("lean",reach*(.45+.55*low));
      const back=blend("back",-shift);
      const step=blend("step",Math.min(shift,62));
      const lift=this.state==='exhale' ? 16*Math.sin(Math.PI*reach) : 0;
      this.laserStance(lean,step,back,lift);
    }
    if (!this.afterLaser && (reach || load)) {
      // Когти стоят на полу при замахе. Лапа перемещается только в воздухе.
      const stride=this.ease(reach,0,.85);
      const step=Math.max(0,this.advance-76)*stride;
      this.paw.x=shift-24*load-step-38*arch;
      this.paw.y-=32*Math.sin(Math.PI*stride);
      this.farPaw.x=100+shift-24*load-Math.max(0,this.advance-112)*this.ease(reach,.12,.87);
      this.farPaw.y-=22*Math.sin(Math.PI*this.ease(reach,.12,.87));
    }
    this.earTip.angle=8*load-5*reach+1.6*breathing;
    if (this.state==='cast') {
      const swing=e(.24,.23), flight=e(.47,.53);
      this.paw.y-=66*e(0,.35)*(1-e(.47,.48));
      this.paw.x+=(24*e(0,.24)-65*swing)*(1-e(.47,.48));
      const hand=this.paw.getWorldTransformMatrix().transformPoint(94,235);
      if (t<.47 || !this.releasePoint) this.releasePoint=hand;
      const from=this.releasePoint;
      this.targets.forEach(([x,y],i)=>{
        const px=from.x+(x-from.x)*flight;
        const py=from.y+(y-7-from.y)*flight-(100+38*i)*4*flight*(1-flight);
        GS.MaxPortal.disc(this.fx,Math.round(px),Math.round(py),t*14+i);
      });
    }
    this.snout.y=-34+Math.round(Math.sin(this.t*9)*(1-reach));
    const matrix=this.skull.getWorldTransformMatrix();
    const mouth=matrix.transformPoint(-140,0);
    const throat=matrix.transformPoint(-111,-4);
    this.weak = this.state === 'exposed';
    this.place(throat.x, throat.y-27);
    if (this.state==='chomp' && this.elapsed>=.035 && this.elapsed<=.2) {
      // Проверка в координатах головы учитывает отражение и наклон зубов.
      for (const hero of sc.players) {
        if (!hero.alive || hero.bubbleState || this.caught.has(hero)) continue;
        const q=matrix.applyInverse(hero.center.x,hero.center.y);
        if (Math.abs(q.x+140)>54+hero.body.halfWidth ||
            Math.abs(q.y)>32+hero.body.halfHeight/this.skull.scaleY) continue;
        if (hero.hurt(1,mouth.x-d*65)) this.caught.add(hero);
      }
      if (!this.snapped) {
        this.snapped=true;
        GS.Synth.chomp();
        sc.fx.shake(150,3);
        sc.fx.puff(mouth.x, Math.min(sc.floorY,mouth.y+26),9);
      }
    }
    if (this.state==='chomp' && this.stateT<=0) {
      this.snapped=false;
      if (this.caught.size && this.phase!==4) this.setState('withdraw',.74);
      else this.setState('exposed',2.15);
    }
  }

  // Контакт отделён от области попадания пуль и от момента смыкания челюстей.
  resolveContact() {
    if (!this.alive || this.transforming || this.scene.frozenInput) return;
    const boxes = this.contactBoxes = [];
    const zone = (part,x,y,w,h) => {
      const m = part.getWorldTransformMatrix();
      const p = m.transformPoint(x,y);
      const rx = Math.abs(m.a*w)+Math.abs(m.c*h);
      const ry = Math.abs(m.b*w)+Math.abs(m.d*h);
      boxes.push([p.x-rx,p.y-ry,p.x+rx,p.y+ry]);
    };
    if (this.giant) {
      // До щелчка зубов игрок ещё может уклониться от выпада.
      if (this.changingSide || this.state==='lunge' || (this.state==='chomp' && this.elapsed<.035)) return;
      zone(this.skull,-43,-69,80,61);
      zone(this.skull,-81,-19,64,39);
      zone(this.skull,-170,-34,40,12);
      zone(this.jaw,-35,55,25,11);
      zone(this.jaw,-59,37,24,9);
      zone(this.shoulder,170-280,121-252,137,62);
      zone(this.shoulder,246-280,193-252,70,37);
      zone(this.shoulder,202-280,231-252,23,9);
      zone(this.shoulder,304-280,231-252,24,9);
      zone(this.curl,22,-10,22,10);
      zone(this.curl,43,-54,9,38);
      zone(this.curl,23,-107,26,8);
      for (const paw of [this.paw,this.farPaw]) {
        zone(paw,184,211,52,27);
        zone(paw,142,241,61,19);
      }
    } else {
      zone(this.rig,9,-30,43,26);
      zone(this.rig,-44,-24,16,14);
    }
    for (const hero of this.scene.players) {
      if (!hero.alive || hero.bubbleState || (hero.inMech && !this.giant)) continue;
      const b=(hero.inMech || hero).body, x=b.center.x, y=b.center.y;
      if (hero===this.behindBite && this.state!=='bite' &&
          (this.biteX-x)*this.facing>72) continue;
      const overlaps=(cx,cy)=>boxes.some(([l,t,r,f]) =>
        cx+b.halfWidth>l && cx-b.halfWidth<r && cy+b.halfHeight>t && cy-b.halfHeight<f);
      if (!overlaps(x,y)) continue;
      // Выбрать ближайший свободный край сразу для всех перекрывающихся деталей.
      let best=Infinity, dx=0, dy=0;
      const test=(cx,cy)=>{
        const distance=Math.abs(cx-x)+Math.abs(cy-y);
        if (distance>=best || cx<16+b.halfWidth || cx>GS.W-16-b.halfWidth ||
            cy<b.halfHeight || cy>this.scene.floorY-b.halfHeight || overlaps(cx,cy)) return;
        best=distance; dx=cx-x; dy=cy-y;
      };
      for (const [l,t,r,f] of boxes) {
        test(l-b.halfWidth-1,y);
        test(r+b.halfWidth+1,y);
        test(x,t-b.halfHeight-1);
        test(x,f+b.halfHeight+1);
      }
      if (hero.inMech) {
        if (Number.isFinite(best)) {
          b.position.x+=dx;
          b.position.y+=dy;
          b.updateCenter();
        }
        hero.inMech.repel(Math.sign(dx) || this.facing);
        continue;
      }
      const side=Math.sign(dx) || this.facing;
      if (this.state==='chomp') {
        if (!this.caught.has(hero) && hero.hurt(1,x-side*20)) this.caught.add(hero);
      } else if (this.giant || this.contact) hero.hurt(1,x-side*20);
      if (!hero.alive || hero.bubbleState || !Number.isFinite(best)) continue;
      b.position.x+=dx;
      b.position.y+=dy;
      b.updateCenter();
      if (dx && b.velocity.x*dx<0) b.velocity.x=0;
      if (dy && b.velocity.y*dy<0) b.velocity.y=0;
      if (dy<0) b.velocity.y=Math.min(-125,b.velocity.y);
    }
  }

  defeat(dt) {
    const sc=this.scene, t=this.elapsed;
    const e=(a,b)=>this.ease(t,a,b);
    const at=time=>t>=time && t-dt<time;
    for (const hero of sc.players) hero.idleT = 0;
    const hold=1-e(0,.56);

    this.braceGiant(this.lastArch*hold,hold,0,Math.max(0,-this.lastBack)*hold,0);
    this.paw.x=this.lastPawX*hold;
    const recoil=e(0,.26)-e(.35,.47), heave=e(.71,.42)-e(1.19,.28);
    const fall=e(1.62,.68), bounce=Math.sin(Math.PI*e(2.30,.36));
    this.giantPose({
      pitch:this.lastPitch*(1-e(0,.24))+9*recoil+12*heave-20*fall+3*bounce,
      open:this.lastOpen*(1-e(0,.28))+e(.67,.47)-e(1.48,.67),
      back:this.lastBack*hold+23*recoil+10*heave, paw:this.lastPaw*(1-e(0,.26))+18*heave,
      sink:this.lastSink*hold+31*fall-5*bounce, shut:t<.48 || t>1.65
    });
    this.paw.angle=this.lastPawAngle*hold;
    if (at(.74)) GS.Synth.roar();
    if (at(1.21)) {
      const mouth=this.skull.getWorldTransformMatrix().transformPoint(-185,1);
      this.spit = sc.add.image(mouth.x,mouth.y,'item/artifact').setDepth(29);
      this.spitStart = mouth;
      GS.Synth.portal();
      sc.fx.burst(mouth.x,mouth.y,12,['g','v']);
    }
    if (this.spit) {
      const k=GS.util.clamp((t-1.21)/1.08,0,1);
      const hop=17*Math.sin(Math.PI*e(2.29,.43))+5*Math.sin(Math.PI*e(2.72,.27));
      this.spit.setScale(1.5-.5*k).setAngle(720*k)
        .setPosition(this.spitStart.x+(GS.W/2-this.spitStart.x)*k,
          this.spitStart.y+(sc.floorY-44-this.spitStart.y)*k-114*k*(1-k)-hop);
    }
    if (at(1.47)) this.stamp();
    if (at(2.3)) { this.stamp(); sc.fx.puff(this.edge+this.facing*210,sc.floorY,18); }
    if (at(2.72)) GS.Synth.blip(1.5);

    // Куб уже на полу. Силуэт гаснет, затем в обратном порядке идут шесть поз роста.
    const d = this.facing, floor = sc.floorY, x = this.edge + d * 119;
    if (t < 2.48) return;
    const dim = e(2.48,.46);
    this.giant.setAlpha(1 - dim);
    if (at(2.48)) {
      this.shrink = sc.add.image(x, floor, 'max2/step5').setOrigin(.5,1).setDepth(27);
      sc.fx.ring(x,floor-86,{color:0xbaffec,to:3,ms:420});
      GS.Synth.portal();
    }
    if (t < 3.64) {
      const k=e(2.76,.88);
      this.shrink.setTexture('max2/step'+Math.round(5*(1-k)))
        .setAlpha(dim).setScale(-d*(1.08-.66*k),1-.61*k);
      if (Math.floor(t*15)!==Math.floor((t-dt)*15)) {
        sc.fx.burst(x,floor-154+110*k,3,['w','v','g']);
        GS.Synth.blip(1.65-k);
      }
      return;
    }
    if (at(3.64)) {
      this.shrink.destroy();
      this.arena.restore();
      this.rig.setVisible(true).setDepth(28);
      this.tail.setVisible(true);
      this.rig.list.forEach(part=>part.clearTint());
    }
    // Кувырок на спину. На слове «лёг» хвост выдаёт притворщика.
    const roll=e(3.64,.52), hop=Math.sin(Math.PI*roll);
    const flop=Math.sin(Math.PI*e(4.16,.33));
    this.rig.setPosition(x+d*48*roll,floor-49*roll-68*hop-10*flop)
      .setScale(-d*.78,.78-.09*flop).setAngle(d*180*roll);
    this.tail.angle=12+24*Math.sin(t*16)*e(4.65,.25);
    this.legs.forEach((leg,i)=>leg.angle=14*Math.sin(t*11+i*2));
    if (at(4.16)) {
      sc.fx.puff(this.rig.x,floor,10);
      GS.Synth.stomp();
    }
    if (at(4.33)) {
      const speaker={voice:.85,headPoint:()=>({x:this.rig.x,y:floor-69})};
      sc.chatter.say(speaker,'Я НЕ ПРОИГРАЛ. Я ПРИЛЁГ.',{
        priority:true, time:1.9, speaker:'МЕГА-ОПОССУМ', bg:0x301b49, color:'#fff3ae'
      });
    }
    if (at(6.08)) sc.fx.burst(this.rig.x,floor-21,12,['w','v']);
    this.rig.setAlpha(1-e(6.08,.25));
  }

  update(dt) {
    const sc = this.scene, b = this.body, p = this.target();
    if (!this.transforming && this.phase === 1 && this.alive && this.hp <= this.maxHp * .75 &&
        !['charge', 'leap', 'swing'].includes(GS.QUERY.move) &&
        !['sleep', 'intro'].includes(this.state)) {
      this.phase = 2;
      sc.onBossPhase(2);
    }
    if (this.phase < 3 && (this.transforming || (GS.QUERY.move === 'growth' && this.state === 'idle'))) this.beginGrowth();
    if (['bite','arena','laser','rage','victory'].includes(GS.QUERY.move) && this.state === 'idle' && !this.giant) {
      this.hp = this.maxHp/2;
      this.facing = -1;
      this.edge = GS.W;
      this.createGiant();
      this.startGiant();
      if (GS.QUERY.move==='rage') this.startCross(true);
      if (GS.QUERY.move==='victory') {
        this.phase=4;
        this.hp=1;
        this.hit(20);
      }
    }
    this.t += dt;
    // Убираем длинные реплики бездействия поверх пасти и лап.
    if (this.alive) for (const hero of sc.players) hero.idleT=0;
    if (this.waitingForStep && sc.players.some(hero => this.nearArtifact(hero))) {
      this.approaching = true;
      this.waitingForStep = false;
      sc.frozenInput = true;
    }
    if (!this.waitingForStep) {
      this.elapsed += dt;
      this.stateT -= dt;
    }
    this.flashT -= dt;
    this.fx.clear();
    this.cord.clear();
    if (this.transforming) { this.growth(dt, p); return; }
    for (const wave of sc.shots.enemy.getChildren()) {
      if (!wave.active || wave.kind !== 'wave') continue;
      const d = Math.sign(wave.body.velocity.x);
      for (let i = 1; i <= 4; i++) {
        const x = Math.round(wave.x) - d * i * 6;
        const h = 12 - i * 2;
        this.fx.fillStyle(0x89ff42, 1 - i * .19).fillTriangle(x - 4, sc.floorY, x, sc.floorY - h, x + 4, sc.floorY);
      }
    }
    const dir = this.facing;
    const ahead = p ? (p.center.x - this.center.x) * dir : Infinity;
    const wall = dir < 0 ? b.left - 16 : GS.W - 16 - b.right;
    const beat = hz => Math.floor(this.elapsed * hz) !== Math.floor((this.elapsed - dt) * hz);
    switch (this.state) {
      case 'intro':
        if (this.elapsed > .16 && this.elapsed < .3) this.quip('ТЫ ЧЁ ПЁС?');
        break;
      case 'idle':
        if (this.stateT <= 0) this.pickMove(p);
        break;
      case 'cast':
        if (this.stateT <= 0) {
          this.portalTime = this.targets.length === 2 ? 3.5 : 2;
          this.setState('portal', this.portalTime);
          for (const [x, y] of this.targets) {
            const gate = new GS.MaxPortal(sc, x, y);
            this.portals.push(gate);
            sc.enemies.push(gate);
            sc.enemySprites.add(gate.sprite);
            sc.fx.sparks(x, y-6, 8, 0x62fff3);
          }
          // Подсказываем при первом одиночном и первом двойном призыве.
          if (this.casts <= 2) {
            const heroes = this.fighters();
            const speaker = heroes.find(h => h.hero === 'gennadich') || heroes[0];
            speaker?.say(this.portals.length === 1 ? 'НАДО УНИЧТОЖИТЬ ПОРТАЛ!' : 'УНИЧТОЖИМ ОБА ПОРТАЛА!', {
              priority: true, time: 1.8
            });
          }
          GS.Synth.portal();
        }
        break;
      case 'portal': {
        const live = this.portals.filter(gate => gate.alive);
        for (const gate of this.portals) if (!gate.alive) gate.close();
        this.portals = live;
        if (live.length && this.stateT > 0) break;
        this.nextCall = this.turn + 1;
        this.landed = true;
        if (!live.length) {
          GS.Synth.explosion();
          sc.fx.burst(this.center.x,this.center.y,14,['v','w']);
          this.setState(this.giant ? 'giant' : 'stun', 1.5);
        } else {
          for (const gate of live) {
            const e = this.makeSummon(gate.center.x, gate.floor - 2);
            sc.enemies.push(e);
            sc.enemySprites.add(e.sprite);
          }
          this.closePortals();
          GS.Synth.portal();
          this.setState(this.giant ? 'giant' : 'idle', .65);
        }
        break;
      }
      case 'aim':
        if (this.stateT <= 0) {
          this.hitsBefore = sc.stats.hits;
          this.fly('leap', 1.08);
          GS.Synth.jump();
        }
        break;
      case 'hook':
        if (this.stateT <= 0) {
          this.goal = null;
          if (this.bubble) this.bubble.destroy();
          this.fly('lift', .51);
          GS.Synth.jump();
          sc.fx.puff(this.center.x - dir * 38, b.bottom, 6);
        }
        break;
      case 'lift':
      case 'swing':
      case 'leap':
      case 'dive':
        this.aerial(p);
        break;
      case 'recover':
        if (this.elapsed > .48) this.setState('idle', .35);
        break;
      case 'windup':

        if (beat(6)) {
          sc.fx.puff(this.center.x + dir * 19, b.bottom, 2);
          GS.Synth.claw();
        }
        if (!this.returning && !this.feinted && this.round > 1 && this.stateT < .28 &&
            (this.round % 3 === 0 || (p && !p.onGround && ahead > 75 && p.center.y > b.bottom - 115))) {
          this.feinted = true;
          this.setState('fake', .43);
          this.quip('А Я ЕЩЁ НЕ ПОБЕЖАЛ.', 'Я ПРОСТО ЛАПУ ЧЕСАЛ.', 'ТЫ УЖЕ? А Я НЕТ.');
        } else if (this.stateT <= 0) {
          this.setState('charge', 0);
          this.passed = false;
          this.hitsBefore = sc.stats.hits;
          this.speed = 165;
          b.setVelocityX(dir * this.speed);
          sc.fx.puff(this.center.x - dir * 38, b.bottom, 7);
          GS.Synth.stomp();
        }
        break;
      case 'fake':
        if (this.stateT <= 0) this.prepare(.51);
        break;
      case 'charge': {
        this.speed = Math.min(this.returning ? 510 : 435, this.speed + dt * 1350);
        this.stride += this.speed * dt / 14;
        if (sc.stats.hits > this.hitsBefore) {
          this.hitsBefore = sc.stats.hits;
          this.quip('НУ ВОТ. А ТЫ БОЯЛСЯ.', 'ТЫ МНЕ НОС ПОМЯЛ!', 'Я Ж ТЕБЕ МИГАЛ!');
        }
        if (ahead > 0 && ahead < 100 && p && !p.onGround) this.passed = true;
        if (dir < 0 ? b.blocked.left : b.blocked.right) {
          this.setState('stun', 1.18);
          sc.fx.shake(165, 3);
          sc.fx.sparks(this.center.x + dir * 44, this.center.y, 12, 0xffd84a);
          GS.Synth.stomp();
          if (this.round > 1 || !this.passed) this.quip('Я ЕЁ РАСШАТЫВАЮ.', 'СТЕНЕ БОЛЬНЕЕ.', 'ЗУБЫ ВСЕ? СЧИТАЙ!');
        } else if (!this.returning && this.round > 1 && wall > 45 &&
                   ((this.passed && this.round % 3 !== 0 && ahead < -90) || (this.round % 2 === 0 && wall < 85 && ahead < -40))) {
          // Тормозит после промаха. Не больше одного возврата за серию.
          this.setState('brake', .23);
          if (this.passed) this.quip('ПРЫЖОК ЗАЧЁЛ. ЕЩЁ РАЗ!', 'А ТЕПЕРЬ БЕЗ НОГ!', 'ТАК. А НАЗАД УМЕЕШЬ?');
          else this.quip('СТОЙ, Я НЕ ДОКУСИЛ!', 'Я ЗА ТОБОЙ ЗАНИМАЛ!');
          sc.fx.puff(this.center.x + dir * 25, b.bottom, 6);
          GS.Synth.stomp();
        } else {
          b.setVelocityX(dir * this.speed);
          if (beat(11)) sc.fx.puff(this.center.x - dir * 35, b.bottom, 2);
        }
        break;
      }
      case 'brake':
        b.setVelocityX(dir * 330 * Math.max(0, this.stateT / .23));
        if (this.stateT <= 0) {
          this.facing *= -1;
          this.returning = true;
          this.prepare(.62);
        }
        break;
      case 'stun':
        if (!this.landed) b.setVelocityX(-dir * 190 * Math.max(0, 1 - this.elapsed / .24));
        for (let i = 0; i < 3; i++) {
          const a = this.t * 6 + i * Math.PI * 2 / 3;
          const x = this.center.x + dir * 25 + Math.cos(a) * 16;
          const y = b.bottom - 71 + Math.sin(a) * 5;
          this.fx.fillStyle(0xffda49).fillRect(x - 3, y, 7, 1).fillRect(x, y - 3, 1, 7);
        }
        if (this.stateT <= 0) {
          this.facing = this.center.x < GS.W / 2 ? 1 : -1;
          this.setState('idle', .35);
        }
        break;
      case 'dying':
        if (this.giant) this.defeat(dt);
        if (this.stateT <= 0) {
          const { x, y } = this.center;
          this.state = 'dead';
          this.destroyed = true;
          if (this.giant) {
            this.giant.destroy();
            this.spit.destroy();
            sc.frozenInput = false;
          } else {
            sc.fx.puff(x,sc.floorY,12);
            GS.Synth.stomp();
          }
          this.cord.destroy();
          this.rig.destroy();

          this.fx.destroy();
          this.sprite.destroy();
          sc.onBossDefeated(this.giant ? GS.W/2 : x, sc.floorY - 24);
          return;
        }
    }
    if (this.giant) {
      if (this.alive) {
        this.giantAttack();
        this.resolveContact();
      }
      return;
    }
    this.pose(p, dt);
    if (this.state === 'cast') this.throwDiscs();
    this.resolveContact();
    const casting = this.state === 'lift' && this.elapsed >= .55 * this.duration;
    this.tail.setVisible(!casting && this.state !== 'swing');
    if (['hook', 'lift', 'swing'].includes(this.state)) this.drawTail();
  }

  makeSummon(x, y) {
    // Полный круг без повторов, в том числе на стыке двух кругов.
    if (!this.summonPool.length) {
      const pool = GS.util.shuffle([GS.Hopper, GS.PromptFanatic, GS.PineappleHeretic,
        GS.Rooster, GS.Grenadier, GS.Tokenizer]);
      if (pool[0] === this.lastSummon) pool.push(pool.shift());
      this.summonPool = pool;
    }
    const Enemy = this.summonPool.shift();
    this.lastSummon = Enemy;
    const enemy = Enemy === GS.Hopper ? new Enemy(this.scene, x, y, { scale: 1.5 }) : new Enemy(this.scene, x, y);
    enemy.summoned = true;
    enemy.awakeOnce = true;
    enemy.spawnDelay = 1;
    enemy.harmful = false;
    if (enemy.rig) enemy.rig.play('idle');
    // Видят всю арену. Настройки обычных противников на уровнях не меняем.
    enemy.cfg = { ...enemy.cfg, aggro: Infinity };
    enemy.chaseSpeed = Enemy === GS.Rooster ? 60 : Enemy === GS.Hopper ? 50 :
      Enemy === GS.Tokenizer ? 54 : Enemy === GS.Grenadier ? 34 : Enemy === GS.PineappleHeretic ? 44 : 39;
    if (Enemy === GS.Rooster) enemy.cfg.chargeSpeed *= .7;
    if (Enemy === GS.Rooster || Enemy === GS.Grenadier) {
      const body = enemy.sprite.body;
      enemy.rig.baseScale = 1.5;
      body.setSize(body.width * 1.5, body.height * 1.5);
      body.reset(x, y - body.halfHeight);
    }
    return enemy;
  }

  closePortals() {
    for (const gate of this.portals) gate.close();
    this.portals = [];
  }

  throwDiscs() {
    const t = this.elapsed;
    const paw = this.legs[2].getWorldTransformMatrix().transformPoint(-17, 21);
    if (!this.release && t >= .48) {
      this.release = paw;
      GS.Synth.blip(1.55);
    }
    const start = this.release || paw;
    const k = GS.util.clamp((t-.48)/.64, 0, 1);
    this.targets.forEach(([x,y], i) => {
      const arc = 4*k*(1-k);
      const px = GS.util.lerp(start.x, x, k);
      const py = GS.util.lerp(start.y-i*12, y-7, k) - (86+i*50)*arc;
      if (arc > .1) this.fx.lineStyle(2, 0x55ffe9, .65).lineBetween(px,py,
        px-(x-start.x)*.04, py-(y-7-start.y-(86+i*50)*4*(1-2*k))*.04);
      GS.MaxPortal.disc(this.fx, Math.round(px), Math.round(py), t*14+i);
    });
  }

  pose(p, dt) {
    const hook = this.state === 'hook', lift = this.state === 'lift';
    const push = hook ? GS.util.clamp(1 - this.stateT / .16, 0, 1) : 0;
    const spring = lift ? Math.max(0, 1 - this.elapsed / .15) : 0;
    const tuck = lift ? Math.sin(Math.PI * this.elapsed / this.duration) : 0;
    const run = this.state === 'charge', stun = this.state === 'stun';
    const brake = this.state === 'brake', fake = this.state === 'fake';
    const wind = this.state === 'windup' ? Math.min(1, this.elapsed / .26) : 0;
    const recoil = stun && !this.landed ? Math.max(0, 1 - this.elapsed * 4) : 0;
    const sniff = Math.sin(this.t * 15);
    const stride = this.stride;
    const kick=run ? 1-this.ease(this.elapsed,0,.15) : 0;
    const impact=(stun || this.state==='recover') ? Math.sin(Math.PI*this.ease(this.elapsed,0,.29)) : 0;
    const lookBack=brake ? this.ease(this.elapsed,.04,.16) : 0;
    const lean=wind*8 + recoil*10 + (fake ? 8+7*Math.sin(this.elapsed*7) : 0) - 6*kick;
    const gaze = p ? Math.atan2(this.center.y - p.center.y, Math.max(48, Math.abs(p.center.x - this.center.x))) : 0;
    this.look += (gaze - this.look) * Math.min(1, dt * 12);
    this.rig.setPosition(Math.round(this.center.x - this.facing * lean), Math.round(this.body.bottom));
    this.rig.setScale(-this.facing, 1);
    this.rig.rotation = this.tilt - this.facing * .22 * push + (this.state === 'dying' ? this.facing * .18 * this.ease(this.elapsed,0,.7) : 0);
    if (hook) this.rig.y -= 9 * push;
    this.rig.scaleY *= 1-.13*impact-.065*wind+.065*kick;
    if (this.tilt) {
      this.rig.x -= 24 * Math.sin(this.rig.rotation);
      this.rig.y = Math.round(this.center.y + 24 * Math.cos(this.rig.rotation) - 9 * spring);
    }
    if (this.state === 'dying') this.rig.scaleY *= 1-.54*this.ease(this.elapsed,.22,.52);

    // Плечи опускаются, задние лапы упираются в пол. Силуэт сохраняет объём.
    this.torso.angle = -6 * wind + (brake ? 6 : 0);
    this.torso.y = -68 + (run ? Math.sin(stride * 2) * 2 : 7 * wind + Math.sin(this.t * 5));
    const casting = this.state === 'cast';
    const raise = casting ? this.ease(this.elapsed, 0, .30) * (1-this.ease(this.elapsed, .34, .10)) : 0;
    const toss = casting ? this.ease(this.elapsed,.32,.16) * (1-this.ease(this.elapsed,.51,.32)) : 0;
    // Поднимаем переднюю часть корпуса с опорой на задние лапы.
    if (casting) {
      const angle = .48 * raise;
      this.rig.rotation = -this.facing * angle;
      this.rig.x -= this.facing * 32 * (1 - Math.cos(angle));
      this.rig.y -= 32 * Math.sin(angle);
      this.torso.y += 3 * toss;
    }
    const blink = stun || this.flashT > 0 || this.t % 2.7 < .09;
    const grin = fake || this.state === 'aim' || (this.bubble && sniff > 0);
    this.head.setTexture(blink ? 'max2/blink' : grin ? 'max2/grin' : 'max2/head');
    this.head.x = -16 - wind*3 - recoil*9 + lookBack*13 - kick*3;
    this.head.y = -31 + wind * 2 + (run ? Math.sin(stride * 2) * 2 : sniff);
    this.head.angle = stun ? 12 + sniff * 6 + recoil * 21 : brake ? 24 : fake ? 20 :
      run ? 7 : this.state === 'intro' ? 18 + sniff * 4 : 7 + this.look * 19 + sniff * 3 - wind * 7;
    this.tail.angle = run ? 28 + Math.sin(stride) * 11 : -wind * 34 + Math.sin(this.t * 7) * 11 + (brake ? 34 : 0);
    if (this.state === 'aim') this.head.angle = 25 + sniff * 3;
    if (this.sprite.noTiles) this.head.angle = 8 + sniff * 4;
    if (hook) this.head.angle=34;
    if (this.state==='swing' && this.goal!=null) this.head.angle-=26*this.ease(this.elapsed,this.duration-.8,.46);
    if (brake) this.head.angle+=24*lookBack;
    if (stun) this.head.y+=impact*6;
    this.head.y -= 4 * toss;
    this.head.angle -= 12 * (raise + toss);
    this.ear.setPosition(this.head.x + 1, this.head.y - 4);
    this.ear.angle = this.head.angle + (run ? 57 : wind * 48 + Math.pow(Math.max(0, sniff), 6) * 19);
    this.legs.forEach((leg, i) => {
      const a = stride + (i === 0 || i === 3 ? Math.PI : 0);
      const paw = this.elapsed * Math.PI * 12 + (i === 0 ? Math.PI : 0);
      const front = i % 2 === 0;
      const scrape = front ? wind : 0;
      leg.angle = run ? 37 * Math.sin(a) : brake ? 30 : scrape * Math.sin(paw) * 26 - (front ? 0 : wind * 22);
      if (this.sprite.noTiles) leg.angle = (front ? 43 : -35) + 12 * Math.sin(this.t * 12 + i);
      leg.y = (front ? -26 : -29) - (run ? Math.max(0, Math.cos(a)) * 6 : scrape * Math.max(0, Math.cos(paw)) * 5);
      leg.x = leg.restX - lean * .6;
      if (front && casting) {
        leg.y -= 4 * raise + 7 * toss;
        leg.angle += i === 2 ? -65 * raise + 55 * toss : 12 * raise;
        leg.x += 6 * raise - 15 * toss;
      }
      if (!front) leg.angle-=kick*30;
      if (brake) {
        const step=Math.sin(Math.PI*lookBack);
        leg.x+=step*(front?7:-6);
        leg.y-=step*(i<2?2:6);
      }
      if (hook || lift) {
        // Передние лапы подбираются первыми. Задние упираются в пол до отрыва.
        if (front) {
          leg.y -= 6 * (push + spring + tuck);
          leg.angle = -24 * (push + spring) + 32 * tuck;
        } else {
          leg.y += (i === 1 ? 5 : 1) * push + 4 * spring;
          leg.angle = -8 * push - 31 * spring + 24 * tuck;
          leg.x += 6 * spring - 5 * tuck;
        }
      }
    });
    this.rig.list.forEach(img => {
      if (this.flashT > 0) img.setTintFill(0xffe6ce);
      else img.setTint(img === this.legs[0] || img === this.legs[1] ? 0x9898b5 : 0xffffff);
    });
  }
};

// Портал принимает обычные попадания, но не даёт добычу и не считается убийством.
GS.MaxPortal = class MaxPortal extends GS.Enemy {
  static disc(g, x, y, angle) {
    g.fillStyle(0x0b0921).fillCircle(x,y,9);
    g.fillStyle(0xbfc4e5).fillCircle(x,y,7);
    g.fillStyle(0x503483).fillCircle(x,y,6);
    g.fillStyle(0x62fff3).fillCircle(x,y,3);
    g.fillStyle(0xffffff).fillRect(x-1,y-1,2,2);
    for (let i=0;i<3;i++) {
      const a=angle+i*2*Math.PI/3;
      g.fillStyle(0xff77db).fillRect(x+Math.round(5*Math.cos(a))-1,y+Math.round(5*Math.sin(a))-1,2,2);
    }
  }
  constructor(sc, x, floor) {
    super(sc, x, floor, { hp: 5 }, { w: 38, h: 50, gravity: false, view: sc.add.graphics().setDepth(24) });
    this.floor = floor;
    this.harmful = false;
    this.update(0);
  }
  die() {
    this.alive = false;
    this.sprite.body.enable = false;
  }
  close() {
    const { x, y } = this.center;
    this.scene.fx.burst(x, y, 16, ['p', 'v', 'w']);
    this.die();
    this.destroy();
  }
  update(dt) {
    this.flashT -= dt;
    const boss = this.scene.boss;
    const left = boss.state === 'portal' ? boss.stateT / boss.portalTime : 1;
    const { x, y } = this.center, g = this.view.clear();
    const color = this.flashT > 0 ? 0xffffff : left < .25 ? 0xff694a : 0x62fff3;
    const open = boss.ease(boss.elapsed,0,.2);
    g.setScale(.22+.78*open, .1+.9*open);
    g.setPosition(x*(1-g.scaleX), (this.floor-7)*(1-g.scaleY));
    g.fillStyle(0x160f31).fillEllipse(x, y, 39, 50);
    g.lineStyle(4, 0x903dce).strokeEllipse(x, y, 36, 46);
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16 + boss.t * 4;
      const r = i % 8;
      g.fillStyle(r < 4 ? color : 0xff70de).fillRect(Math.round(x + 18*Math.cos(a))-2, Math.round(y + 23*Math.sin(a))-2, 4, 4);
      g.fillStyle(0xc782ff).fillRect(Math.round(x + r*2*Math.cos(a)), Math.round(y + r*2.5*Math.sin(a)), 2, 2);
    }
    // Повреждения разрывают обод портала, заряд виден в самом вихре.
    for (let i=0;i<5;i++) {
      const a=i*Math.PI*.4+boss.t*1.7;
      if (i<this.hp) g.lineStyle(2,color).beginPath().arc(x,y,15,a,a+.9).strokePath();
    }
    GS.MaxPortal.disc(g, x, this.floor-7, boss.t*4);
  }
};
