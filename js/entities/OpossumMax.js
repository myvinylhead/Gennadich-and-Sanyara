// Финальный босс: МЕГА-ОПОССУМ во весь экран. Огромная голова нависает над ареной, две лапы бьют, метут и хлопают,
// а арену он перестраивает на лету: вырывает пол, топит его в «данных», двигает острова.
// Фазы по здоровью: 1 «ОШИБКА ГЕНЕРАЦИИ» → 2 «ПЕРЕСБОРКА АРЕНЫ» → 3 «ПРИЛИВ ДАННЫХ» → 4 «МАКСИМУМ» (голова кусает,
// открыто ядро). Графика — лист art_refs/opossum_max.png (детали omax/*).

// ——— Графика ———
// Детали нарезаны с листа art_refs/opossum_max.png (tools/build_assets.py, ключи omax/*).
// Головы разного размера (у «ярости» пар по бокам, у «нокаута» звёзды), поэтому у каждой — своя опорная точка:
// середина между глазницами (ax, ay в пикселях текстуры) и полрасстояния между глазницами (eye).
GS.OPOSSUM_HEADS = {
  'omax/head': { ax: 88, ay: 76, eye: 25 },
  'omax/head_rage': { ax: 104, ay: 91, eye: 25 },
  'omax/head_ko': { ax: 91.5, ay: 101.5, eye: 26 },
};
// Рука раскрытая и кулак: полувысота (для «дна» при ударе и запястья для руки) и хитбокс.
GS.OPOSSUM_HANDS = {
  'omax/paw': { hh: 55, box: [84, 80] },
  'omax/fist': { hh: 41, box: [56, 64] },
};

// ——— Арена, которая перестраивается на лету ———
// Раскладки — куски 40×23 на основе пола и стен. Смена идёт в два шага: предупреждение (красным — что исчезнет,
// зелёным — что появится, фиолетовым — где разольются «данные»), затем замена тайлов.
GS.OPOSSUM_LAYOUTS = (() => {
  const base = (floor = true) => {
    const c = new GS.Chunk(40, 23);
    c.fill(0, 0, 1, 21, '%').fill(39, 0, 1, 21, '%');
    c.fill(0, 21, 40, 2, floor ? '#' : 'w').fill(0, 21, 1, 2, '#').fill(39, 21, 1, 2, '#');
    // Карнизы у левой стены — путь к золотой кошке; есть во всех раскладках.
    return c.put(1, 8, '==').put(6, 11, '===');
  };
  return {
    // Как в карте уровня.
    core: () => base().put(4, 17, '======').put(30, 17, '======').put(14, 14, '============'),
    // Фаза 2 — пол почти целый: одна небольшая яма с мостиком, полки чуть сдвигаются.
    rift: () => base().fill(17, 21, 6, 2, 'w').put(16, 18, '========')
      .put(4, 17, '======').put(30, 17, '======').put(12, 14, '=====').put(23, 14, '====='),
    splitL: () => base().fill(7, 21, 5, 2, 'w').put(6, 18, '=======')
      .put(30, 17, '======').put(15, 14, '==========').put(2, 15, '===='),
    splitR: () => base().fill(28, 21, 5, 2, 'w').put(27, 18, '=======')
      .put(4, 17, '======').put(15, 14, '==========').put(34, 15, '===='),
    // Прилив: пол — данные, но острова широкие, а щели между ними в 3 клетки.
    tide1: () => base(false).fill(1, 19, 9, 2, '#').fill(13, 19, 6, 2, '#').fill(22, 19, 6, 2, '#').fill(31, 19, 8, 2, '#')
      .put(8, 15, '=====').put(27, 15, '=====').put(16, 12, '========'),
    tide2: () => base(false).fill(4, 19, 8, 2, '#').fill(15, 19, 10, 2, '#').fill(28, 19, 8, 2, '#')
      .put(10, 16, '====').put(26, 16, '====').put(17, 13, '======'),
    // Максимум: пол вернулся, по краям — данные.
    final: () => base().fill(1, 21, 4, 2, 'w').fill(35, 21, 4, 2, 'w').put(7, 17, '=====').put(28, 17, '=====').put(15, 14, '=========='),
    finalB: () => base().fill(17, 21, 6, 2, 'w').put(16, 18, '========').put(5, 16, '=====').put(30, 16, '=====').put(14, 13, '============'),
  };
})();

GS.OpossumArena = class OpossumArena {
  constructor(scene) {
    this.scene = scene;
    this.layer = scene.layer;
    this.w = scene.L.w; this.h = scene.L.h;
    // Сущности из карты (@, O, $) считаем пустотой.
    this.g = scene.L.grid.map((row) => row.map((c) => ('#%=w'.includes(c) ? c : ' ')));
    this.pending = null;
    this.gfx = scene.add.graphics().setDepth(3);
  }

  at(x, y) { return x < 0 || x >= this.w ? '#' : y < 0 ? ' ' : y >= this.h ? '#' : this.g[y][x]; }
  solid(x, y) { const c = this.at(x, y); return c === '#' || c === '%'; }
  kind(c) { return c === '#' || c === '%' ? 'solid' : c === '=' ? 'oneway' : c === 'w' ? 'goo' : 'empty'; }
  // На клетку можно встать: она твёрдая или полка, а над ней пусто.
  standable(x, y) { const k = this.kind(this.at(x, y)); return (k === 'solid' || k === 'oneway') && this.kind(this.at(x, y - 1)) === 'empty'; }

  // Верх ближайшей опоры под точкой (по колонке); null — под ногами только данные.
  surfaceBelow(px, py = 0) {
    const tx = GS.util.clamp(Math.floor(px / 16), 1, this.w - 2);
    for (let y = Math.max(1, Math.floor(py / 16)); y < this.h; y++) {
      if (this.standable(tx, y)) return y * 16;
      if (this.kind(this.at(tx, y)) === 'goo') return null;
    }
    return null;
  }
  // Верх пола или данных по колонке — куда бьёт лапа.
  impactY(px, py = 0) {
    const s = this.surfaceBelow(px, py);
    return s === null ? 21 * 16 : s;
  }
  // Безопасная точка рядом с x (на полу, островах или полках) — для возрождения.
  safeSpot(px) {
    let best = null, bd = Infinity;
    for (let y = 2; y < this.h; y++) {
      for (let x = 1; x < this.w - 1; x++) {
        if (!this.standable(x, y) || this.kind(this.at(x, y - 2)) !== 'empty') continue;
        const d = Math.abs(x * 16 + 8 - px) + (this.kind(this.at(x, y)) === 'oneway' ? 24 : 0) + Math.abs(y - 19) * 3;
        if (d < bd) { bd = d; best = { x: x * 16 + 8, y: y * 16 }; }
      }
    }
    return best || { x: GS.W / 2, y: 21 * 16 };
  }

  tileIndex(x, y) {
    const T = GS.TILES, c = this.at(x, y);
    const mask = (!this.solid(x, y - 1) ? 1 : 0) | (!this.solid(x + 1, y) ? 2 : 0) | (!this.solid(x, y + 1) ? 4 : 0) | (!this.solid(x - 1, y) ? 8 : 0);
    const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    if (c === '#') return mask === 0 && hash % 4 === 0 ? T.GROUND_ALT + (hash >>> 3) % 4 : T.GROUND + mask;
    if (c === '%') return T.RUIN + mask;
    if (c === '=') { const l = this.at(x - 1, y) === '=', r = this.at(x + 1, y) === '='; return T.ONEWAY + (l && r ? 1 : l ? 2 : r ? 0 : 3); }
    if (c === 'w') return this.at(x, y - 1) === 'w' ? T.GOO : T.GOO_TOP;
    return -1;
  }

  // Готовая раскладка → список изменений.
  diff(name) {
    const tgt = GS.OPOSSUM_LAYOUTS[name]().g;
    const out = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const to = (tgt[y] && tgt[y][x]) || ' ';
      const t2 = '#%=w'.includes(to) ? to : ' ';
      if (this.kind(t2) !== this.kind(this.g[y][x])) out.push({ x, y, from: this.g[y][x], to: t2 });
    }
    return out;
  }

  // Запланировать перестройку с предупреждением (time, с). instant — сразу (финал боя).
  rebuild(name, time = 1.6) {
    const cells = this.diff(name);
    if (!cells.length) return false;
    if (!time) { this.apply(cells); return true; }
    this.pending = { cells, t: time, total: time };
    return true;
  }

  // Убрать клетки сразу (лапа вырвала полку).
  rip(cells) { this.apply(cells.map(({ x, y }) => ({ x, y, from: this.g[y][x], to: ' ' })), true); }

  apply(cells, quiet = false) {
    const sc = this.scene;
    const touched = new Set();
    cells.forEach((c) => { this.g[c.y][c.x] = c.to; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) touched.add((c.x + i) + ',' + (c.y + j)); });
    touched.forEach((k) => {
      const [x, y] = k.split(',').map(Number);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const idx = this.tileIndex(x, y);
      if (idx < 0) { this.layer.removeTileAt(x, y); return; }
      const t = this.layer.putTileAt(idx, x, y);
      const k2 = this.kind(this.g[y][x]);
      if (k2 === 'oneway') t.setCollision(false, false, true, false);
      else if (k2 === 'goo') t.setCollision(false);
      else t.setCollision(true);
    });
    if (!quiet) {
      cells.forEach((c, i) => {
        if (i % 2) return;
        const x = c.x * 16 + 8, y = c.y * 16 + 8;
        if (this.kind(c.to) === 'empty') sc.fx.burst(x, y, 3, ['g', 'p']);
        else if (this.kind(c.to) === 'goo') sc.fx.goo(x, y, 2);
        else sc.fx.puff(x, y, 1);
      });
      sc.fx.shake(350, 4);
      sc.fx.glitch(260, 1.2);
      GS.Synth.glitch();
      GS.Synth.stomp();
    }
    // Герои: застрявших в новых блоках выталкиваем наверх, точку возрождения переносим на твёрдое.
    sc.players.forEach((p) => {
      if (!p.alive) return;
      const b = p.body;
      const tx = Math.floor(b.center.x / 16);
      let ty = Math.floor((b.bottom - 2) / 16);
      if (this.solid(tx, ty)) {
        while (ty > 0 && this.solid(tx, ty)) ty--;
        b.reset(b.center.x, (ty + 1) * 16 - b.height / 2 - 1);
      }
      const ls = p.lastSafe;
      if (!ls || !this.standable(Math.floor(ls.x / 16), Math.floor(ls.y / 16))) p.lastSafe = this.safeSpot(ls ? ls.x : b.center.x);
    });
  }

  update(dt) {
    const g = this.gfx;
    g.clear();
    const P = this.pending;
    if (!P) return;
    P.t -= dt;
    const blink = Math.floor(P.t * (P.t < 0.6 ? 16 : 8)) % 2;
    P.cells.forEach((c) => {
      const x = c.x * 16, y = c.y * 16, k = this.kind(c.to);
      if (k === 'empty') { g.lineStyle(1, 0xff5a4a, blink ? 1 : 0.4).strokeRect(x + 0.5, y + 0.5, 15, 15); if (blink) g.fillStyle(0xff5a4a, 0.25).fillRect(x, y, 16, 16); }
      else if (k === 'goo') { g.fillStyle(0xd070ff, blink ? 0.55 : 0.25).fillRect(x, y, 16, 16); }
      else { g.lineStyle(1, 0x4fe03c, blink ? 1 : 0.5); for (let i = 0; i < 16; i += 4) { g.lineBetween(x + i, y + 0.5, x + i + 2, y + 0.5); g.lineBetween(x + i, y + 15.5, x + i + 2, y + 15.5); } g.lineBetween(x + 0.5, y, x + 0.5, y + 16); g.lineBetween(x + 15.5, y, x + 15.5, y + 16); }
    });
    if (P.t <= 0) { this.pending = null; g.clear(); this.apply(P.cells); }
  }
};

// ——— Сам босс ———
GS.OpossumMax = class OpossumMax {
  constructor(scene, x, y) {
    const B = GS.TUNING.opossumMax;
    this.scene = scene;
    this.B = B;
    this.maxHp = B.hp * (scene.players.length > 1 ? B.coopMul : 1);
    this.hp = this.maxHp;
    this.alive = true;
    this.state = 'sleep';
    this.stateT = 0;
    this.phase = 1;
    this.t = 0;
    this.voice = 0.35;
    this.contact = 1;
    this.flashT = 0;
    this.lastAttack = null;
    this.rebuildT = 0;
    this.layout = 'core';
    this.restX = GS.W / 2; this.restY = 96;
    this.hx = this.restX; this.hy = scene.worldH + 90;
    this.jaw = 0; this.eyes = 'closed'; this.shakeHead = 0; this.headLow = false;
    this.arena = new GS.OpossumArena(scene);

    const img = (key, depth) => scene.add.image(0, -500, key).setDepth(depth);
    this.jawImg = img('omax/jaw', 0.9).setOrigin(0.5, 0);
    this.headImg = img('omax/head', 1);
    this.eyeImgs = [img('omax/eye_closed', 1.1), img('omax/eye_closed', 1.1)];
    this.coreImg = img('omax/core0', 1.2).setVisible(false);
    this.headParts = [this.jawImg, this.headImg, ...this.eyeImgs, this.coreImg];
    this.armImgs = [[], []];
    for (let s = 0; s < 2; s++) for (let k = 0; k < 15; k++) this.armImgs[s].push(scene.add.image(0, -500, 'omax/arm').setDepth(0.5).setFlipX(k % 2 === 1));

    // Хитбокс головы — this.sprite (его подключает LevelScene), лапы подключаем сами.
    const box = (w, h) => {
      const s = scene.physics.add.sprite(0, -500, 'px').setVisible(false);
      s.body.setAllowGravity(false).setImmovable(true).setSize(w, h);
      s.body.moves = false;
      s.noTiles = true;
      return s;
    };
    this.sprite = box(150, 116);
    this.sprite.boss = this;
    this.paws = [-1, 1].map((side) => {
      const paw = { side, x: this.restX + side * 150, y: scene.worldH + 60, rx: 0, ry: 0, act: null, harm: false, vuln: false, img: img('omax/paw', 25).setFlipX(side > 0), tex: 'omax/paw', spr: box(84, 80) };
      const boss = this;
      paw.spr.enemy = {
        get alive() { return boss.alive && boss.state !== 'sleep'; },
        get harmful() { return paw.harm; },
        get contact() { return 2; },
        hit: (d, fx, src) => boss.hit(d, fx, src, paw),
        get center() { return { x: paw.x, y: paw.y }; },
      };
      scene.enemySprites.add(paw.spr);
      return paw;
    });
    this.gfx = scene.add.graphics().setDepth(27);
    this.warn = scene.add.graphics().setDepth(3);
    this.place();
  }

  get body() { return this.sprite.body; }
  // Куда целиться и мерить ближний бой: ядро/голова, если она внизу, иначе ближайшая к героям лапа или голова.
  get center() {
    if (this.headLow || !this.paws) return { x: this.hx, y: this.hy };
    const p = this.target();
    if (!p) return { x: this.hx, y: this.hy };
    const parts = [{ x: this.hx, y: this.hy + 20 }, ...this.paws.map((w) => ({ x: w.x, y: w.y }))];
    return parts.reduce((a, b) => (Math.hypot(a.x - p.center.x, a.y - p.center.y) < Math.hypot(b.x - p.center.x, b.y - p.center.y) ? a : b));
  }
  headPoint() { return { x: this.hx, y: this.hy + 60 }; }
  // Реплики — сбоку от головы, на уровне ушей, чтобы не закрывать морду.
  bubblePoint() { const s = this.hx < GS.W / 2 ? 1 : -1; return { x: this.hx + s * 172, y: this.hy - 40, tailX: this.hx + s * 96 }; }
  headTex() { return this.state === 'bitten' || this.state === 'dying' ? 'omax/head_ko' : this.eyes === 'rage' ? 'omax/head_rage' : 'omax/head'; }
  eyePos(i) { const e = GS.OPOSSUM_HEADS[this.headTex()].eye; return { x: this.hx + (i ? e : -e), y: this.hy }; }
  mouthPos() { return { x: this.hx, y: this.hy + 62 + this.jaw * 22 }; }

  target() {
    const alive = this.scene.players.filter((p) => p.alive && !p.bubbleState);
    if (!alive.length) return null;
    return alive.reduce((a, b) => (Math.abs(a.center.x - this.hx) < Math.abs(b.center.x - this.hx) ? a : b));
  }
  tpos() {
    const p = this.target();
    if (!p) return { x: GS.W / 2, y: this.scene.floorY };
    return p.inMech ? p.inMech.center : p.center;
  }

  start() {
    this.setState('intro', 2.3);
    GS.Synth.roar();
    this.scene.fx.shake(2200, 3);
    this.scene.chatter.say(this, 'О Ш И Б К А   Г Е Н Е Р А Ц И И !', { priority: true, time: 2.2 });
    if (this.scene.stickers) this.scene.stickers.show('boss', { force: true });
  }

  setState(s, t) { this.state = s; this.stateT = t; this.sub = 0; this.subT = 0; }

  hit(dmg, fromX, src, paw = null) {
    if (!this.alive || ['sleep', 'intro', 'phaseRoar', 'dying', 'dead'].includes(this.state)) return false;
    let mul = 1;
    const sc = this.scene;
    if (paw) {
      mul = paw.vuln ? 1.6 : 0.8;
      if (paw.vuln && src) sc.fx.sparks(src.x, src.y, 2, 0xffd84a);
    } else if (src) {
      const core = { x: this.hx, y: this.hy - 40 };
      const near = (q, r) => Math.hypot(src.x - q.x, src.y - q.y) < r;
      if (this.phase === 4 && near(core, 12)) { mul = this.headLow ? 2.4 : 1.8; sc.fx.sparks(src.x, src.y, 4, 0x4fe03c); sc.fx.pop(src.x, src.y - 8, 'ЯДРО!', { color: '#4fe03c', rise: 12, ms: 400 }); }
      else if (this.eyes !== 'closed' && (near(this.eyePos(0), 14) || near(this.eyePos(1), 14))) { mul = 1.5; sc.fx.sparks(src.x, src.y, 3, 0xffd84a); }
      if (this.headLow) mul *= 1.5;
    }
    this.hp = Math.max(0, this.hp - dmg * mul);
    this.flashT = 0.05;
    GS.Synth.hit();
    sc.addTeam(GS.TUNING.team.perHit * 0.4);
    const f = this.hp / this.maxHp;
    const th = this.B.phases;
    if (this.hp <= 0) { this.die(); return true; }
    if (this.phase < 4 && f < th[this.phase - 1]) this.nextPhase(this.phase + 1);
    return true;
  }

  nextPhase(n) {
    this.phase = n;
    this.abortAttack();
    this.setState('phaseRoar', 1.8);
    this.eyes = 'rage';
    GS.Synth.roar();
    const sc = this.scene;
    sc.fx.shake(1200, 5);
    sc.fx.glitch(700, 1.6);
    sc.fx.flash(160, 0x4fe03c, 0.35);
    sc.chatter.say(this, { 2: 'ПЕРЕСОБИРАЮ АРЕНУ. ПОД СЕБЯ.', 3: 'ПРИЛИВ ДАННЫХ! ПЛАВАТЬ УМЕЕТЕ?', 4: 'МЕГА-ОПОССУМ. МАКСИМУМ. БЕЗ ЛИМИТОВ.' }[n], { priority: true, time: 2.2 });
    sc.onBossPhase(n);
    if (n === 4) this.coreImg.setVisible(true);
  }

  // Прервать текущую атаку: лапы возвращаются, телеграфы гаснут.
  abortAttack() {
    this.paws.forEach((w) => { w.act = 'back'; w.harm = false; w.vuln = false; });
    this.beams = null;
    this.clapBand = null;
    this.headLow = false;
    this.jaw = 0;
  }

  // ——— Выбор атаки ———
  pickAttack() {
    const pools = {
      1: ['slam', 'slam', 'sweep', 'eyes', 'popups'],
      2: ['slam', 'sweep', 'eyes', 'popups', 'grab', 'summon'],
      3: ['slam', 'clap', 'eyes', 'popups', 'grab', 'debris'],
      4: ['bite', 'bite', 'slam', 'clap', 'eyes', 'popups', 'debris'],
    };
    let pool = pools[this.phase].filter((a) => a !== this.lastAttack);
    if (!this.hasFloorUnder()) pool = pool.filter((a) => a !== 'sweep');
    if (!this.platformRuns().length) pool = pool.filter((a) => a !== 'grab');
    const a = GS.util.pick(pool);
    this.lastAttack = a;
    return a;
  }
  hasFloorUnder() { const A = this.arena; let n = 0; for (let x = 1; x < A.w - 1; x++) if (A.standable(x, 21)) n++; return n > 20; }
  // Полки (подряд идущие «=») — их можно вырвать. Карнизы у левой стены не трогаем (путь к кошке).
  platformRuns() {
    const A = this.arena, out = [];
    for (let y = 12; y < 21; y++) {
      let run = null;
      for (let x = 1; x < A.w; x++) {
        if (A.at(x, y) === '=') { if (!run) run = { y, x0: x, x1: x }; else run.x1 = x; }
        else if (run) { out.push(run); run = null; }
      }
    }
    return out;
  }
  layoutsFor(n) { return { 1: ['core'], 2: ['rift', 'splitL', 'rift', 'splitR'], 3: ['tide1', 'tide2'], 4: ['final', 'finalB'] }[n]; }

  startAttack(a) {
    const sc = this.scene;
    const tp = this.tpos();
    this.attack = a;
    if (a === 'slam') {
      const n = this.phase >= 4 ? 2 : 1;
      const first = this.pawFor(tp.x);
      this.slamQueue = [first, this.paws.find((w) => w !== first)].slice(0, n);
      this.setState('slam', 6);
      this.nextSlam();
    } else if (a === 'sweep') {
      const paw = this.pawFor(tp.x);
      const fromX = tp.x < GS.W / 2 ? GS.W - 50 : 50;
      const y = this.arena.impactY(fromX, 260) - 4;
      paw.act = 'sweepWind'; paw.t = 0; paw.sx = fromX; paw.sy = y; paw.dir = fromX < GS.W / 2 ? 1 : -1;
      this.sweepPaw = paw;
      this.setState('sweep', 5);
    } else if (a === 'eyes') {
      const n = [2, 3, 3, 4][this.phase - 1];
      const xs = [GS.util.clamp(tp.x, 30, GS.W - 30)];
      for (let tries = 0; xs.length < n && tries < 60; tries++) {
        const x = GS.util.rand(30, GS.W - 30);
        if (xs.every((q) => Math.abs(q - x) > 70)) xs.push(x);
      }
      this.beams = xs.map((x) => ({ x, y: this.arena.impactY(x, 120) }));
      this.eyes = 'rage';
      this.setState('eyesWind', this.phase === 4 ? 0.9 : 1.1);
      GS.Synth.warn();
    } else if (a === 'popups') {
      this.setState('popups', 1.3);
      GS.Synth.popupOpen();
    } else if (a === 'grab') {
      const runs = this.platformRuns();
      const r = runs.reduce((a2, b) => (Math.abs((a2.x0 + a2.x1) * 8 - tp.x) < Math.abs((b.x0 + b.x1) * 8 - tp.x) ? a2 : b));
      const cx = (r.x0 + r.x1 + 1) * 8;
      const paw = this.pawFor(cx);
      paw.act = 'grabWind'; paw.t = 0; paw.gx = cx; paw.gy = r.y * 16 - 40; paw.run = r;
      this.grabPaw = paw;
      this.setState('grab', 5);
    } else if (a === 'summon') {
      this.setState('summon', 1.4);
      GS.Synth.roar();
      sc.fx.shake(600, 3);
      sc.chatter.say(this, GS.util.pick(['ХРЮЧЕВО, КО МНЕ!', 'ГЕНЕРИРУЮ ПОМОЩЬ!', 'ДЕПЛОЙ ПОДКРЕПЛЕНИЙ!']), { weak: true });
    } else if (a === 'clap') {
      const floor = this.arena.impactY(GS.W / 2, 200);
      const low = Math.random() < 0.5;
      this.clapBand = low ? { y0: floor - 60, y1: floor - 2 } : { y0: 190, y1: 250 };
      this.clapBand.cy = (this.clapBand.y0 + this.clapBand.y1) / 2;
      this.paws.forEach((w) => { w.act = 'clapWind'; w.t = 0; });
      this.setState('clap', 4);
      GS.Synth.warn();
    } else if (a === 'debris') {
      this.setState('debris', 1.6);
      this.dropDebris(this.phase === 4 ? 6 : 5);
      GS.Synth.roar();
    } else if (a === 'bite') {
      const x = GS.util.clamp(tp.x, 90, GS.W - 90);
      const surf = this.arena.impactY(x, 120);
      this.bite = { x, y: Math.min(surf - 58, 270) };
      this.eyes = 'rage';
      this.setState('biteWind', 1.0);
      GS.Synth.warn();
    }
  }

  pawFor(x) { return x < this.hx ? this.paws[0] : this.paws[1]; }
  nextSlam() {
    const paw = this.slamQueue.shift();
    if (!paw) { this.setState('idle', this.every()); return; }
    const tp = this.tpos();
    paw.act = 'slamWind'; paw.t = 0;
    paw.tx = GS.util.clamp(tp.x + GS.util.rand(-10, 10), 40, GS.W - 40);
    paw.surf = this.arena.impactY(paw.tx, tp.y - 10);
  }
  every() { return this.B.every[this.phase - 1]; }

  // ——— Кадр ———
  update(dt) {
    this.t += dt;
    const sc = this.scene;
    this.stateT -= dt;
    this.subT = (this.subT || 0) + dt;
    this.warn.clear();
    this.gfx.clear();
    this.arena.update(dt);
    if (this.flashT > 0) this.flashT -= dt;
    this.shakeHead = Math.max(0, this.shakeHead - dt);
    this.contact = this.state === 'bite' ? 2 : 1;
    if (this.state !== 'rebuild' && !this.arena.pending) this.rebuildT -= dt;

    switch (this.state) {
      case 'sleep': break;
      case 'intro': {
        const k = 1 - Math.max(0, this.stateT) / 2.3;
        this.hy = Math.round(GS.util.lerp(sc.worldH + 90, this.restY, 1 - Math.pow(1 - Math.min(1, k * 1.4), 3)));
        this.shakeHead = 0.1;
        if (k > 0.55 && this.eyes === 'closed') { this.eyes = 'rage'; GS.Synth.roar(); }
        this.jaw = k > 0.6 ? Math.min(1, (k - 0.6) * 4) : 0;
        this.paws.forEach((w) => { w.act = 'back'; });
        break;
      }
      case 'idle': {
        this.jaw = GS.util.damp(this.jaw, 0.3, 8, dt);
        if (this.eyes === 'rage' && this.subT > 0.4) this.eyes = 'open';
        const tp = this.tpos();
        this.hx = GS.util.damp(this.hx, GS.util.clamp(GS.W / 2 + (tp.x - GS.W / 2) * 0.35, 200, GS.W - 200), 1.2, dt);
        if (this.stateT <= 0 && !this.arena.pending) {
          const L = this.layoutsFor(this.phase);
          if (L.length > 1 && this.rebuildT <= 0) this.doRebuild(L[(L.indexOf(this.layout) + 1) % L.length]);
          else this.startAttack(this.pickAttack());
        }
        break;
      }
      case 'phaseRoar':
        this.shakeHead = 0.1;
        this.jaw = 1;
        if (Math.random() < 0.3) sc.fx.burst(this.hx + GS.util.rand(-60, 60), this.hy + GS.util.rand(-30, 40), 3, ['g', 'p']);
        if (this.stateT <= 0) this.doRebuild(this.layoutsFor(this.phase)[0]);
        break;
      case 'rebuild':
        // Лапы хватаются за края арены и «тянут» — пока горит предупреждение.
        this.jaw = GS.util.damp(this.jaw, 0.6, 6, dt);
        this.shakeHead = 0.05;
        if (!this.arena.pending && this.stateT <= 0) {
          this.paws.forEach((w) => { w.act = 'back'; w.harm = false; });
          this.setState('idle', this.every() * 0.8);
        }
        break;
      case 'slam':
        if (this.paws.every((w) => w.act === 'back' || w.act === null) && !this.slamQueue.length) this.setState('idle', this.every());
        break;
      case 'sweep':
      case 'grab':
        if (this.stateT <= 0 || this.paws.every((w) => w.act === null || w.act === 'back')) this.setState('idle', this.every());
        break;
      case 'eyesWind':
        this.drawBeams(false);
        if (this.stateT <= 0) { this.setState('eyesFire', 0.35); GS.Synth.laser(); sc.fx.shake(300, 2); }
        break;
      case 'eyesFire':
        this.drawBeams(true);
        if (this.stateT <= 0) { this.beams = null; this.setState('idle', this.every()); }
        break;
      case 'popups': {
        this.jaw = GS.util.damp(this.jaw, 1, 12, dt);
        const n = this.phase >= 3 ? 5 : 4;
        if (this.sub < n && this.subT > 0.2 + this.sub * 0.12) {
          const m = this.mouthPos();
          const tp = this.tpos();
          const base = Math.atan2(tp.y - m.y, tp.x - m.x);
          const a = base + (this.sub - (n - 1) / 2) * 0.22;
          sc.shots.fireEnemy(this.phase >= 3 ? 'glitch' : 'ok', m.x, m.y, Math.cos(a) * 125, Math.sin(a) * 125, { gravity: false });
          GS.Synth.popupOpen();
          this.sub++;
        }
        if (this.stateT <= 0) this.setState('idle', this.every());
        break;
      }
      case 'summon':
        this.jaw = 1;
        this.shakeHead = 0.05;
        if (this.sub === 0 && this.stateT < 0.8) {
          this.sub = 1;
          for (let i = 0; i < 2; i++) {
            const s = this.arena.safeSpot(GS.util.rand(60, GS.W - 60));
            sc.time.delayedCall(i * 250, () => sc.spawnMinion(s.x, s.y - 40));
          }
        }
        if (this.stateT <= 0) this.setState('idle', this.every());
        break;
      case 'clap':
        this.updateClap(dt);
        break;
      case 'debris':
        this.jaw = 1;
        this.shakeHead = 0.05;
        if (this.stateT <= 0) this.setState('idle', this.every());
        break;
      case 'biteWind': {
        this.shakeHead = 0.1;
        this.jaw = GS.util.damp(this.jaw, 1, 10, dt);
        const b = this.bite;
        const blink = Math.floor(this.stateT * 14) % 2;
        this.warn.lineStyle(2, 0xff5a4a, blink ? 1 : 0.4).strokeCircle(b.x, b.y + 30, 40);
        this.warn.fillStyle(0xff5a4a, blink ? 0.2 : 0.08).fillCircle(b.x, b.y + 30, 40);
        if (this.stateT <= 0) { this.setState('bite', 1); this.headLow = true; this.setHeadDepth(23); GS.Synth.jump(); }
        break;
      }
      case 'bite': {
        const b = this.bite;
        this.hx = GS.util.approach(this.hx, b.x, 900 * dt);
        this.hy = GS.util.approach(this.hy, b.y, 900 * dt);
        if (Math.abs(this.hy - b.y) < 1 && Math.abs(this.hx - b.x) < 1) {
          this.jaw = 0;
          sc.fx.shake(400, 6);
          sc.fx.ring(this.hx, this.hy + 50, { color: 0x4fe03c, to: 3, ms: 350 });
          sc.fx.smoke(this.hx, this.hy + 56, 8);
          GS.Synth.explosion();
          for (let i = 0; i < 8; i++) { const a = -Math.PI + (i / 7) * Math.PI; sc.shots.fireEnemy('glitch', this.hx, this.hy + 40, Math.cos(a) * 130, Math.sin(a) * 130, { gravity: false }); }
          this.eyes = 'x';
          this.setState('bitten', 1.5);
          this.contact = 1;
        }
        break;
      }
      case 'bitten':
        if (Math.floor(this.stateT * 10) % 2) sc.fx.sparks(this.hx + GS.util.rand(-8, 8), this.hy - 40, 1, 0x4fe03c);
        if (this.stateT <= 0) { this.setState('rise', 0.7); this.eyes = 'rage'; }
        break;
      case 'rise':
        this.hy = GS.util.damp(this.hy, this.restY, 7, dt);
        this.hx = GS.util.damp(this.hx, GS.W / 2, 4, dt);
        if (this.stateT <= 0) { this.headLow = false; this.setHeadDepth(1); this.setState('idle', this.every()); }
        break;
      case 'dying':
        this.shakeHead = 0.2;
        this.eyes = 'x';
        this.jaw = 1;
        this.hy += dt * 40;
        if (Math.random() < 0.3) {
          const x = this.hx + GS.util.rand(-70, 70), y = this.hy + GS.util.rand(-40, 50);
          sc.fx.burst(x, y, 10, ['g', 'p', 'w', 'o']);
          sc.fx.ring(x, y, { color: 0xff8a2a, to: 1.2, ms: 200 });
          GS.Synth.explosion();
        }
        if (this.stateT <= 0) { this.finish(); return; }
        break;
      default: break;
    }

    // Голова парит, когда не занята.
    if (['idle', 'slam', 'sweep', 'grab', 'eyesWind', 'eyesFire', 'popups', 'summon', 'clap', 'debris', 'rebuild', 'phaseRoar'].includes(this.state)) {
      this.hy = GS.util.damp(this.hy, this.restY + Math.sin(this.t * 1.6) * 4, 3, dt);
    }
    this.paws.forEach((w) => this.updatePaw(w, dt));
    this.place();
  }

  doRebuild(name) {
    this.layout = name;
    this.rebuildT = this.B.rebuild[this.phase - 1];
    const t = this.B.rebuildWarn;
    const fromIdle = this.state === 'idle';
    if (!this.arena.rebuild(name, t)) { this.setState('idle', this.every()); return; }
    this.setState('rebuild', t + 0.2);
    this.paws.forEach((w) => { w.act = 'grip'; w.t = 0; w.harm = false; });
    if (fromIdle) this.scene.chatter.say(this, GS.util.pick(['НОВЫЙ ЛЕЙАУТ!', 'РЕФАКТОРИНГ АРЕНЫ!', 'ХОТФИКС ПОЛА!', 'ПОЛ — ЭТО ЛЕГАСИ.']), { weak: true });
    GS.Synth.warn();
  }

  // ——— Лапы ———
  updatePaw(w, dt) {
    const sc = this.scene;
    w.t = (w.t || 0) + dt;
    const restX = this.hx + w.side * 165, restY = this.hy + 112 + Math.sin(this.t * 2 + w.side) * 3;
    w.harm = false;
    switch (w.act) {
      case null:
      case 'back':
        w.vuln = false;
        w.x = GS.util.damp(w.x, restX, 6, dt);
        w.y = GS.util.damp(w.y, restY, 6, dt);
        if (w.act === 'back' && Math.abs(w.x - restX) < 3 && Math.abs(w.y - restY) < 3) w.act = null;
        break;
      case 'grip': {
        // Хватается за край арены со своей стороны.
        const gx = w.side < 0 ? 40 : GS.W - 40;
        w.x = GS.util.damp(w.x, gx, 7, dt);
        w.y = GS.util.damp(w.y, 21 * 16 - 20 + Math.sin(w.t * 30) * (w.t > 0.6 ? 1.5 : 0), 7, dt);
        break;
      }
      case 'slamWind': {
        const up = this.phase === 4 ? 0.65 : 0.8;
        w.x = GS.util.damp(w.x, w.tx, 10, dt);
        w.y = GS.util.damp(w.y, 110, 10, dt);
        this.drawShadow(w.tx, w.surf, w.t / up);
        if (w.t >= up) { w.act = 'slamDrop'; w.t = 0; w.x = w.tx; }
        break;
      }
      case 'slamDrop': {
        w.harm = true;
        this.drawShadow(w.tx, w.surf, 1);
        w.y += 1000 * dt;
        const stopY = w.surf - GS.OPOSSUM_HANDS['omax/fist'].hh;
        if (w.y >= stopY) {
          w.y = stopY;
          sc.fx.shake(320, 5);
          sc.fx.smoke(w.x, w.surf, 6);
          GS.Synth.stomp(); GS.Synth.explosion();
          const ws = this.B.waveSpeed + this.phase * 15;
          if (this.arena.surfaceBelow(w.x, w.surf - 4) !== null) {
            sc.shots.fireEnemy('wave', w.x - 26, w.surf - 6, -ws, 0, { damage: 1 });
            sc.shots.fireEnemy('wave', w.x + 26, w.surf - 6, ws, 0, { damage: 1 });
          } else sc.fx.goo(w.x, w.surf, 12);
          w.act = 'stuck'; w.t = 0;
        }
        break;
      }
      case 'stuck':
        w.harm = w.t < 0.08;
        w.vuln = true;
        if (w.t > (this.phase === 4 ? 1.0 : 1.3)) {
          w.act = 'back'; w.vuln = false;
          if (this.state === 'slam') this.nextSlam();
        }
        break;
      case 'sweepWind': {
        w.x = GS.util.damp(w.x, w.sx, 9, dt);
        w.y = GS.util.damp(w.y, w.sy, 9, dt);
        const blink = Math.floor(w.t * 12) % 2;
        this.warn.fillStyle(0xff5a4a, blink ? 0.9 : 0.35);
        for (let k = 0; k < 5; k++) {
          const ax = w.sx + w.dir * (40 + k * 22), ay = w.sy - 12;
          this.warn.fillTriangle(ax, ay - 5, ax, ay + 5, ax + w.dir * 7, ay);
        }
        if (w.t >= 1.05) { w.act = 'sweepGo'; w.t = 0; GS.Synth.dash && GS.Synth.dash(); }
        break;
      }
      case 'sweepGo':
        w.harm = true;
        w.x += w.dir * 260 * dt;
        if (Math.random() < 0.5) sc.fx.puff(w.x - w.dir * 24, w.sy + 2, 2);
        if (w.x < 20 || w.x > GS.W - 20) { w.act = 'back'; w.t = 0; }
        break;
      case 'grabWind': {
        w.x = GS.util.damp(w.x, w.gx, 9, dt);
        w.y = GS.util.damp(w.y, w.gy - 50, 9, dt);
        const r = w.run, blink = Math.floor(w.t * 12) % 2;
        this.warn.lineStyle(1, 0xff5a4a, blink ? 1 : 0.4).strokeRect(r.x0 * 16 + 0.5, r.y * 16 + 0.5, (r.x1 - r.x0 + 1) * 16 - 1, 15);
        if (w.t >= 0.9) { w.act = 'grabDive'; w.t = 0; }
        break;
      }
      case 'grabDive':
        w.harm = true;
        w.y = GS.util.approach(w.y, w.gy, 700 * dt);
        if (w.y >= w.gy) {
          const r = w.run;
          const cells = [];
          for (let x = r.x0; x <= r.x1; x++) cells.push({ x, y: r.y });
          this.arena.rip(cells);
          sc.fx.burst(w.gx, w.gy + 40, 10, ['g', 'p']);
          GS.Synth.stomp();
          w.act = 'grabLift'; w.t = 0;
        }
        break;
      case 'grabLift':
        w.y = GS.util.damp(w.y, 140, 6, dt);
        w.x = GS.util.damp(w.x, this.hx + w.side * 120, 4, dt);
        if (w.t >= 0.55) {
          // Швыряет обломки полки в героя.
          const tp = this.tpos();
          const n = this.phase >= 3 ? 4 : 3;
          for (let i = 0; i < n; i++) {
            const dx = tp.x - w.x + (i - (n - 1) / 2) * 28;
            const tFlight = 0.95;
            sc.shots.fireEnemy('cube', w.x, w.y, dx / tFlight, -0.5 * GS.TUNING.gravity * tFlight * 0.55, { damage: 1 });
          }
          GS.Synth.jump();
          w.act = 'back'; w.t = 0;
        }
        break;
      case 'clapWind':
      case 'clapGo':
      case 'clapHold':
        break;
      default: break;
    }
  }

  drawShadow(x, surf, k) {
    const blink = Math.floor(this.t * 14) % 2;
    const r = 10 + 16 * Math.min(1, k);
    this.warn.fillStyle(0x000000, 0.35).fillEllipse(x, surf - 1, r * 2, 6);
    this.warn.fillStyle(0xff5a4a, blink ? 0.7 : 0.3).fillRect(Math.round(x - r), surf - 2, Math.round(r * 2), 2);
  }

  drawBeams(fire) {
    if (!this.beams) return;
    const g = fire ? this.gfx : this.warn;
    const blink = Math.floor(this.stateT * 16) % 2;
    this.beams.forEach((bm, i) => {
      const e = this.eyePos(i % 2);
      if (!fire) {
        g.lineStyle(1, 0xff5a4a, blink ? 0.9 : 0.35).lineBetween(e.x, e.y, bm.x, bm.y);
        g.fillStyle(0xff5a4a, blink ? 0.8 : 0.3).fillRect(bm.x - 8, bm.y - 2, 16, 2);
        return;
      }
      g.lineStyle(9, 0xff5a4a, 1).lineBetween(e.x, e.y, bm.x, bm.y);
      g.lineStyle(3, 0xffe0a0, 1).lineBetween(e.x, e.y, bm.x, bm.y);
      if (Math.random() < 0.5) this.scene.fx.sparks(bm.x, bm.y - 2, 2, 0xff5a4a);
      // Попадание: точки вдоль луча внутри тела героя.
      this.scene.players.forEach((pl) => {
        if (!pl.canBeHit) return;
        const b = pl.body;
        for (let s = 0; s <= 24; s++) {
          const x = GS.util.lerp(e.x, bm.x, s / 24), y = GS.util.lerp(e.y, bm.y, s / 24);
          if (x > b.left - 3 && x < b.right + 3 && y > b.top && y < b.bottom) { pl.hurt(1, bm.x); break; }
        }
      });
    });
  }

  // Хлопок: полоса по всей ширине на высоте героев или полок; лапы съезжаются к центру.
  updateClap(dt) {
    const sc = this.scene, band = this.clapBand;
    const blink = Math.floor(this.subT * 14) % 2;
    const L = this.paws[0], R = this.paws[1];
    if (this.sub === 0) {
      this.warn.fillStyle(0xff5a4a, blink ? 0.22 : 0.08).fillRect(0, band.y0, GS.W, band.y1 - band.y0);
      this.warn.lineStyle(1, 0xff5a4a, blink ? 1 : 0.4).lineBetween(0, band.y0 + 0.5, GS.W, band.y0 + 0.5).lineBetween(0, band.y1 - 0.5, GS.W, band.y1 - 0.5);
      [L, R].forEach((w) => { w.act = 'clapWind'; w.x = GS.util.damp(w.x, w.side < 0 ? 20 : GS.W - 20, 8, dt); w.y = GS.util.damp(w.y, band.cy, 8, dt); });
      if (this.subT >= (this.phase === 4 ? 1.1 : 1.3)) { this.sub = 1; this.subT = 0; }
    } else if (this.sub === 1) {
      [L, R].forEach((w) => { w.act = 'clapGo'; w.y = band.cy; w.x = GS.util.approach(w.x, GS.W / 2 + w.side * 30, 480 * dt); w.harm = true; });
      this.warn.fillStyle(0xff5a4a, 0.1).fillRect(0, band.y0, GS.W, band.y1 - band.y0);
      // Полоса опасна целиком, пока лапы не сошлись: кто в ней на пути лап — получает.
      sc.players.forEach((pl) => {
        if (!pl.canBeHit) return;
        const b = pl.body;
        const inBand = b.bottom > band.y0 + 4 && b.top < band.y1 - 4;
        if (inBand && ((b.center.x < GS.W / 2 && L.x + 30 > b.left) || (b.center.x >= GS.W / 2 && R.x - 30 < b.right))) pl.hurt(1, b.center.x < GS.W / 2 ? 0 : GS.W);
      });
      if (Math.abs(L.x - (GS.W / 2 - 30)) < 2) {
        this.sub = 2; this.subT = 0;
        sc.fx.shake(380, 6);
        sc.fx.ring(GS.W / 2, band.cy, { color: 0xffd84a, to: 3, ms: 300 });
        sc.fx.flash(80, 0xffffff, 0.4);
        GS.Synth.explosion();
        const n = this.phase === 4 ? 8 : 6;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; sc.shots.fireEnemy('glitch', GS.W / 2, band.cy, Math.cos(a) * 100, Math.sin(a) * 100, { gravity: false }); }
      }
    } else {
      [L, R].forEach((w) => { w.act = 'clapHold'; w.vuln = true; });
      if (this.subT > 0.8) { [L, R].forEach((w) => { w.act = 'back'; w.vuln = false; }); this.clapBand = null; this.setState('idle', this.every()); }
    }
  }

  dropDebris(n) {
    const sc = this.scene;
    for (let i = 0; i < n; i++) {
      const x = GS.util.rand(40, GS.W - 40);
      sc.time.delayedCall(i * 200, () => {
        if (!this.alive) return;
        const surf = this.arena.impactY(x, 40);
        const w = sc.add.graphics().setDepth(4);
        let t = 0;
        const ev = sc.time.addEvent({ delay: 50, repeat: 12, callback: () => { t++; w.clear(); w.fillStyle(0xff5a4a, t % 2 ? 0.6 : 0.25).fillRect(x - 6, surf - 2, 12, 2); if (t >= 12) { w.destroy(); ev.remove(); } } });
        sc.time.delayedCall(450, () => { if (this.alive) sc.shots.fireEnemy('cube', x, -10, GS.util.rand(-20, 20), 60, { damage: 1 }); });
      });
    }
  }

  setHeadDepth(d) {
    this.jawImg.setDepth(d - 0.1); this.headImg.setDepth(d);
    this.eyeImgs.forEach((e) => e.setDepth(d + 0.1)); this.coreImg.setDepth(d + 0.2);
  }

  // Расставить картинки и хитбоксы по текущим координатам.
  place() {
    const sh = this.shakeHead > 0 ? GS.util.randInt(-2, 2) : 0;
    const hx = Math.round(this.hx + sh), hy = Math.round(this.hy);
    // Голова: своя текстура на состояние, опора — середина между глазницами.
    const ht = this.headTex(), H = GS.OPOSSUM_HEADS[ht];
    if (this.headImg.texture.key !== ht) this.headImg.setTexture(ht);
    this.headImg.setOrigin(H.ax / this.headImg.width, H.ay / this.headImg.height).setPosition(hx, hy);
    // Пасть прячется за мордой и выезжает вниз из-под носа.
    this.jawImg.setPosition(hx, hy - 30 + Math.round(this.jaw * 52));
    const tp = this.tpos();
    const lx = GS.util.clamp(Math.round((tp.x - this.hx) / 70), -3, 3), ly = GS.util.clamp(Math.round((tp.y - this.hy) / 90), -1, 2);
    const look = this.eyes === 'open' || this.eyes === 'rage';
    this.eyeImgs.forEach((e, i) => { const p = this.eyePos(i); e.setTexture('omax/eye_' + this.eyes).setPosition(Math.round(p.x + sh + (look ? lx : 0)), Math.round(p.y + (look ? ly : 0))); });
    this.coreImg.setPosition(hx, hy - 40);
    if (this.phase === 4) this.coreImg.setTexture('omax/core' + (Math.floor(this.t * 8) % 3));
    const flash = this.flashT > 0;
    this.headParts.forEach((im) => (flash ? im.setTintFill(0xffffff) : im.clearTint()));
    this.sprite.setPosition(hx, hy - 5); this.sprite.body.updateFromGameObject();
    this.paws.forEach((w, s) => {
      // Бьёт, метёт и хлопает кулаком, остальное — раскрытой ладонью.
      const tex = ['slamWind', 'slamDrop', 'stuck', 'sweepWind', 'sweepGo', 'clapWind', 'clapGo', 'clapHold'].includes(w.act) ? 'omax/fist' : 'omax/paw';
      const HD = GS.OPOSSUM_HANDS[tex];
      if (w.tex !== tex) { w.tex = tex; w.img.setTexture(tex); w.spr.body.setSize(HD.box[0], HD.box[1]); }
      // Метла: кулак наполовину в полу — прячем его за тайлами.
      w.img.setDepth(w.act === 'sweepGo' || w.act === 'sweepWind' ? 1.8 : 25);
      const px = Math.round(w.x), py = Math.round(w.y);
      w.img.setPosition(px, py);
      if (flash) w.img.setTintFill(0xffffff); else if (w.vuln) w.img.setTint(Math.floor(this.t * 10) % 2 ? 0xffd0a0 : 0xffffff); else w.img.clearTint();
      w.spr.setPosition(px, py); w.spr.body.updateFromGameObject();
      // Рука: от плеча к запястью, с провисом.
      const sx = hx + w.side * 70, sy = hy + 30;
      const ex = px, ey = py - HD.hh + 10;
      this.armImgs[s].forEach((im, k) => {
        const u = (k + 1) / 16;
        im.setPosition(Math.round(GS.util.lerp(sx, ex, u)), Math.round(GS.util.lerp(sy, ey, u) + Math.sin(u * Math.PI) * 14));
      });
    });
  }


  die() {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    this.abortAttack();
    this.setState('dying', 3.2);
    this.headLow = false;
    this.setHeadDepth(1);
    this.arena.pending = null;
    this.arena.rebuild('core', 0);
    this.paws.forEach((w) => { w.act = null; });
    GS.Synth.roar();
    const sc = this.scene;
    sc.fx.shake(3000, 3);
    sc.fx.hitstop(220);
    sc.fx.flash(200, 0xffffff, 0.6);
    sc.chatter.say(this, 'СООБЩЕНИЕ ОТ ОПОССУМА: ПРОВЕРЬ ЛОГИ, ЛЮБИМЧИК. ЛЮБОЙ ОШИБКЕ НАЙДЁТСЯ ОПРАВДАНИЕ...', { priority: true, time: 3.5 });
    if (sc.stickers) sc.stickers.show('bossMsg', { force: true });
    sc.onBossDying();
  }

  finish() {
    const sc = this.scene;
    const x = this.hx, y = Math.min(this.hy + 40, sc.floorY - 60);
    this.state = 'dead';
    sc.fx.flash(500, 0xffffff, 0.95);
    sc.fx.burst(x, y, 60, ['g', 'p', 'w', 'v', 'o']);
    sc.fx.ring(x, y, { color: 0x4fe03c, to: 6, ms: 700 });
    GS.Synth.explosion(true);
    [...this.headParts, ...this.armImgs.flat(), ...this.paws.map((w) => w.img)].forEach((o) => o.destroy());
    this.paws.forEach((w) => w.spr.destroy());
    this.gfx.destroy(); this.warn.destroy(); this.arena.gfx.destroy();
    this.sprite.destroy();
    sc.onBossDefeated(x, y);
  }
};
