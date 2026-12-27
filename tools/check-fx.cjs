// node tools/check-fx.cjs — реальные пиксельные клипы, скелеты и игровые обработчики.
// Phaser, звук, клавиши и вывод на экран заменены проверяемыми объектами.
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { performance } = require('node:perf_hooks');
global.window = global;
const saved = new Map();
Object.defineProperty(global, 'localStorage', {value: {
  getItem: id => saved.get(id), setItem: (id, value) => saved.set(id, value),
}});
const frames = new Set();
const noop = () => {};
class View extends EventEmitter {
  constructor(scene, x, y) {
    super();
    Object.assign(this, {scene, x, y, visible: true, active: true, draws: 0});
  }
  setVisible(v) { this.visible = v; return this; }
  setPosition(x, y) { assert(Number.isFinite(x+y)); this.x=x; this.y=y; return this; }
  setScale(x, y=x) { assert(Number.isFinite(x+y)); this.scaleX=x; this.scaleY=y; return this; }
  setFlipX(v) {this.flipX = v; return this;}
  setFrame(f) {assert(frames.has(f),f); this.frame = f; return this;}
  setMask(m) { assert(!this.mask); this.mask=m; return this; }
  clearMask() { this.mask=null; return this; }
  createGeometryMask() { return new View(); }
  fillRect(...v) { assert(v.every(Number.isFinite)); this.draws++; return this; }
  clear() { this.draws=0; return this; }
  destroy() { assert(this.active); this.active=false; }
}
for (const key of ('setDepth setOrigin setInteractive setText setTint setTintFill clearTint setAlpha setScrollFactor setBlendMode setTexture ' +
  'add fillStyle setParticleTint explode setAllowGravity setMaxVelocityY setGravityY setSize setImmovable').split(' ')) {
  View.prototype[key] = function() { return this; };
}
global.Phaser = { Scene:class {}, GameObjects:{Container:View}, BlendModes:{ADD:1} };
global.document = {createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}), putImageData:noop, drawImage:noop,
})})};
for (const name of ['core','tuning','save','input','audio/synth','data/lines','art/pixel','art/font','art/heroes',
  'art/heroSprites','art/enemies','art/items','art/fx','rig/Skeleton','rig/clips','rig/rigs','rig/moves','rig/enemyRigs',
  'fx/fx','entities/enemies','entities/Max2','entities/Player','entities/Projectiles','entities/Pizza',
  'entities/Rhythm','entities/Church','scenes/LevelScene','scenes/ShmupScene','scenes/FxLabScene','scenes/TitleScene']) require('../js/'+name);
GS.Music={stop:noop, clock:noop, variants:()=>[]};
for (const hero of Object.values(GS.HERO_SPRITES)) hero.applied = true;
const textures = {
  exists:key=>!['fx/stage','fx/sequence'].includes(key),
  remove:noop,
  addCanvas:(key,atlas)=>({add:(name,id,x,y,w,h)=>{
    assert(!frames.has(name));
    assert(x>=0 && y>=0 && x+w<=atlas.width && y+h<=atlas.height);
    frames.add(name);
  }}),
};
const begin = performance.now();
GS.FxArt.generate({textures});
const elapsed = performance.now()-begin;
for (const [name,def] of Object.entries(GS.FxArt.clips)) {
  for (let i=0;i<def.count;i++) {
    const p=new GS.Pix(def.w,def.h);
    def.paint(p,i/def.count,i);
    assert(p.d.some(Boolean),name+i);
    assert(frames.has(name+i));
  }
}
function setup(scene) {
  const view=(x=0,y=0)=>new View(scene,x,y);
  const sprite=(x,y)=>{
    const s=view(x,y), b=s.body=view(x,y);
    Object.assign(b,{enable:true,blocked:{down:true},touching:{},checkCollision:{},maxVelocity:{y:380},
      reset(x,y) {this.center={x,y};this.bottom=y+15;this.top=y-15;this.velocity={x:0,y:0};},
      setVelocity(x,y) {this.velocity={x,y};}});
    b.reset(x,y);
    return s;
  };
  const handlers = {};
  Object.assign(scene, {scale:{width:640},worldH:360,state:'play',players:[],enemies:[],enemySprites:{add:noop},
    events:{on:(n,fn,ctx)=>handlers[n]=fn.bind(ctx),once:(n,fn)=>handlers[n]=fn,off:n=>delete handlers[n]},
    add:{particles:view,image:view,graphics:view,existing:noop,rectangle:view,zone:view,bitmapText:view,container:view},
    make:{graphics:view}, physics:{add:{sprite}}, textures, tweens:{add:noop},input:{keyboard:{addKey:()=>({isDown:false})}},
    stats:{hits:0,kills:0},flags:{},def:{},time:{now:500, delayedCall:(ms,fn)=>scene.calls.push({ms,fn})},calls:[],
    nearestEnemy:()=>null,spawnItem:noop, isSafeGround:()=>true,chatter:{say:noop},addTeam:noop,onEnemyKilled:()=>scene.stats.kills++,
    cameras:{main:{setBackgroundColor:noop,shake:()=>scene.shakes++,fadeOut:(ms,r,g,b,cb)=>{
      if(cb) for (const t of [0,.3,.7,1]) cb(null,t);
    },once:(name,f)=>f()}},shakes:0,scene:{get:()=>null,start:key=>scene.next=key}});
  scene.after=()=>handlers.postupdate();
  scene.close=()=>handlers.shutdown();
  return scene;
}
const scene=setup(new GS.LevelScene()), fx=scene.fx=new GS.Fx(scene);
scene.shots={explode:GS.Shots.prototype.explode,scene};
for (const [type,name] of Object.entries({
  Hopper:'splash', Flyer:'feathers', Rooster:'feathers', Grenadier:'blast', Bug:'error',
  PineappleHeretic:'cheese', CheeseSlime:'cheese', FalseNote:'notes', CopyrightBot:'blast',
  PromptFanatic:'pages', Choir:'notes', SummaryPillar:'pages', AgentsAcolyte:'pages', Inquisitor:'pages',
  Tokenizer:'pages', AutotuneHog:'notes', MuteGhost:'notes', Sleeper:'splash', OliveDrone:'splash',
  CourierHog:'splash', Popup:'error', SpaceFlyer:'feathers', SpaceRooster:'feathers', SpaceRock:'blast',
  SpaceTurret:'blast', SpacePopup:'error',
})) {
  const e=new GS[type](scene,56,200);
  const before=scene.stats.kills;
  e.die(12);e.die(12);
  assert.equal(scene.stats.kills,before+1);
  assert(fx.clips.some(c=>c.img.visible && c.name===name),type);
  fx.update(1);
}
assert.equal(scene.enemies.length,2,'Разделение слайма');
// Радиус гранаты остаётся 26, взрыв робота с нулевым радиусом безопасен.
const damage=[0,0];
scene.players=[25,26].map((x,i)=>({canBeHit:true,sprite:{body:{center:{x,y:0}}},hurt:n=>damage[i]+=n}));
scene.shots.explode(0,0);
scene.shots.explode(25,0,0,0);
assert.deepEqual(damage,[1,0]);
scene.players=[];
for (let i=0;i<200;i++) fx.blast(10,20);
assert.equal(fx.clips.length,48);
fx.update(.7);
assert(!fx.clips.some(c=>c.img.visible));
for (const fps of [30,60,90]) for (const hero of Object.keys(GS.TUNING.heroes)) {
  const p = new GS.Player(scene,0,hero,60,230);
  const idle=GS.Controls.prototype.blank();
  p.shield=true;
  const hp=p.hp;
  assert(p.hurt(2, 10)); assert.equal(p.hp,hp); assert(!p.shield);
  assert(fx.clips.some(c=>c.img.visible && c.name==='shatter' && c.img.flipX));
  assert.equal(p.hurt(1,100),false);
  p.invuln=0;
  p.shield=true;
  p.hurt(2,100);
  assert(fx.clips.some(c=>c.img.visible && c.name==='shatter' && !c.img.flipX));
  p.respawn(70,200);
  for(let i=0;i<fps*.6;i++){
    const dt=1/fps;
    fx.update(dt);p.update(dt,idle);scene.after();
    if (i===1) { assert(p.rig.mask);assert.equal(p.rig.clipName,'respawn'); }
  }
  assert(!p.rig.mask && p.rig.visible);
  assert.equal(p.rig.clipName,'idle');
  scene.shots.firePlayer=()=>({setScale:noop,damage:1});
  p.fire(); assert.equal(p.recoil,GS.shotMotion(hero).push);
  p.fellInPit();
  p.update(1/fps,{...idle,right:true,jump:true,jumpHeld:true});
  assert(p.body.velocity.y<0 && p.body.velocity.x>0);
  assert.notEqual(p.rig.clipName,'respawn');
  p.body.velocity.x=138;
  p.update(1/fps,idle);
  assert(p.skidT>0);
  for (const kind of Object.keys(GS.RELICS)) {
    p.giveRelic(kind);p.update(1/fps,idle);assert(p.aura.draws>0);
  }
  p.destroy();
  assert.equal(fx.transfers.size,0);
}
assert(GS.shotMotion('sanyara').kick < GS.shotMotion('gennadich').kick);
assert(GS.shotMotion('gennadich').kick < GS.shotMotion('yurich').kick);
scene.players=['gennadich','sanyara'].map((h,i)=>new GS.Player(scene,i,h,100+i*55,200));
scene.exit={img:{x:200,y:176}};
scene.completeLevel(scene.players[0]);
scene.calls.sort((a,b)=>a.ms-b.ms);
for (let i=0;i<150;++i) {
  while(scene.calls.length && scene.calls[0].ms <= i*1000/60) scene.calls.shift().fn();
  fx.update(1/60);
  for(const p of scene.players) p.update(1/60,GS.Controls.prototype.blank());
  scene.after();
  if (i===70) assert.equal(fx.transfers.size,2);
}
assert.equal(scene.next,'Results');
assert.equal(fx.transfers.size,0);
for(const p of scene.players) assert(!p.rig.visible && !p.rig.mask && !p.body.enable);
for(const style of ['glitch','pixels','crt']) GS.sceneExit(scene,style,300);
const options=GS.settingsItems(noop);
for (const key of ['shake','flashes']) {
  const index=key==='shake'?5:6;
  for (const value of [.5,0,1]) {
    options[index].change(-1,{index,label:noop});
    assert.equal(GS.Save.data.settings[key],value);
    assert.equal(JSON.parse(saved.get('gennadich-sanyara-save-v1')).settings[key],value);
    let brightness=0;
    scene.add.rectangle=(x,y,w,h,color,alpha)=>{brightness=alpha;return new View(scene,x,y);};
    fx.flash(100,0xffffff,.8);
    assert.equal(brightness,.8*GS.Save.data.settings.flashes);
    const n=scene.shakes;
    fx.shake();
    assert.equal(scene.shakes,n+Number(GS.Save.data.settings.shake>0));
  }
}
scene.close();

const lab=setup(new GS.FxLabScene());
lab.create();
for(let i=0;i<lab.list.length;i++){
  lab.select(i,true);
  if(lab.def){
    lab.showFrame(-1);assert.equal(lab.frame,lab.def.count-1);
    lab.speed();assert.equal(lab.frame,null);
  }
  for(let f=0;f<145;f++){lab.update(f*16,1000/60);lab.after();}
}
lab.select(9);lab.update(1,16);lab.after();
assert.equal(lab.fx.transfers.size,1);
lab.close();
assert.equal(lab.fx.transfers.size,0);
console.log('OK:',frames.size,'frames,',scene.stats.kills,'enemy types, pool, heroes 30/60/90 Hz, co-op exit, settings,',lab.list.length,'lab modes');
console.log('Atlas CPU (no browser upload):',elapsed.toFixed(1),'ms');
