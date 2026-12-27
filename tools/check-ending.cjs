// Проверяет игровую логику без рендера. Запуск из корня: node tools/check-ending.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
global.window=global;
global.Phaser={GameObjects:{Container:class {}},Scene:class {},BlendModes:{ADD:1}};
function load(name){vm.runInThisContext(fs.readFileSync('js/'+name+'.js','utf8'),{filename:name});}
load('core');
GS.Save = {data:{settings:{shake:1,flashes:1}}};
load('fx/fx');
load('rig/Skeleton');
load('rig/clips');
const coffee=GS.HERO_CLIPS.sanyara.fidget;
for(let t=0;t<coffee.dur;t+=1/60) {
  const pose=GS.sampleClip(coffee,t);
  assert.equal(pose.noGun,1);
  assert.equal(pose.mugF,'/hero/mugH');
  assert(Math.abs(pose.handF)<=40);
  assert(pose.foreF>=-150 && pose.foreF<0);
}
GS.IMAGE_DATA={};
for(const name of ['data/ending','data/lines','art/font','entities/enemies','entities/Max2','entities/MaxArena','entities/Pickups','scenes/LevelScene','scenes/ResultsScene','scenes/StoryScene']) load(name);
GS.TILES={ONEWAY:100};
GS.TUNING={team:{perHit:1}};
const noop=()=>{};
const stub=new Proxy({},{get:()=>noop});
GS.Synth=GS.Music=stub;
function view(x=0,y=0,key='') {
  const v={x,y,angle:0,list:[],texture:{key},visible:true,width:640,
    getWorldTransformMatrix:()=>({transformPoint:(x,y)=>({x:320+x,y:240+y})}),
    getLocalTransformMatrix:()=>({transformPoint:(x,y)=>({x,y})}),
    add(child){this.list.push(...[child].flat());return this;},
    setTexture(k){this.texture.key=k;return this;},
    setPosition(x,y){assert(Number.isFinite(x+y));this.x=x;this.y=y;return this;},
    setAngle(a){assert(Number.isFinite(a));this.angle=a;return this;},
    setVisible(v){this.visible=v;return this;},
    setScale(x,y=x){this.scaleX=x;this.scaleY=y;assert(Number.isFinite(x+y));return this;},
    destroy(){assert(!this.gone);this.gone=true;}
  };
  for (const method of 'setScrollFactor setOrigin setDepth setAlpha setTint clearTint setBlendMode clear fillStyle fillPoints fillTriangle fillRect fillCircle fillEllipse setSize setVelocity setAllowGravity setImmovable setVelocityX reset updateFromGameObject setText setY'.split(' ')) v[method]=function(){return this;};
  return v;
}
function sprite(x,y,key) {
  const s=view(x,y,key);
  s.body=Object.assign(view(),{center:{x,y},prev:stub,prevFrame:stub});
  return s;
}
// Широкая арена: обе стороны рисуются той же камерой, физика не расширяется.
{
  const scene=new GS.LevelScene(), cam=view();
  cam.setScroll=cam.setPosition;
  const strips=[];
  Object.assign(scene,{worldW:640,worldH:368,cameras:{main:cam},bg:stub,
    textures:{get:()=>stub},add:{tileSprite(x,y) {
      const strip=view(x,y);
      strip.setSize=w=>{strip.width=w;};
      strips.push(strip);
      return strip;
    }}});
  for(const w of [640,684,840,640]) {
    scene.resizeArena(w);
    assert.equal(cam.x + w/2,320);
    assert.equal(scene.worldW,640);
    if(w>640) assert(strips.length===4 && strips.every(s=>s.width>=-cam.x));
  }
}
for(const count of [1,2]) for(const dir of [-1,1]) for(const fps of [30,60,90]) {
  const tiles=new Map([[681,100],[682,102]]), original=new Map(tiles);
  const scene=new GS.LevelScene(), messages=[], starts=[], sizes=new Set();
  const group={getChildren:()=>[],children:{each:noop}};
  const camera={fadeOut:noop,once:(ev,cb)=>cb()};
  const scenes={get:()=>null,start:(...args)=>starts.push(args)};
  Object.assign(scene,{floorY:328,scene:scenes,fx:stub,add:{container:view,graphics:view,image:view},
    physics:{add:{sprite,image:sprite}},pickups:[],pickupSprites:stub,
    layer:{forEachTile:fn=>tiles.forEach((index,k)=>fn({x:k%40,y:Math.floor(k/40),index})),
      removeTileAt:(x,y)=>tiles.delete(y*40+x),putTileAt:(id,x,y)=>{tiles.set(y*40+x,id);return stub;}},
    stage:GS.STAGES().length,def:{id:'boss'},isBoss:true,state:'play',cameras:{main:camera},
    time:{delayedCall:(t,cb)=>cb()},tweens:stub,addTeam:noop,stats:{score:0},enemies:[],
    players:Array.from({length:count},()=>({alive:true,center:{x:120,y:300},say:t=>messages.push(t),rig:stub})),
    chatter:{say:()=>assert.fail("Unexpected boss dialogue")},shots:{enemy:group,player:group}});
  const b=scene.boss=new GS.Max2(scene,520);
  assert.equal(b.maxHp,count===1?200:340);
  b.edge=dir>0?0:640; b.facing=dir;
  b.createGiant(); b.startGiant();
  b.arena.plan(1);b.arena.apply(false);
  assert.notDeepEqual(tiles,original);
  b.hit(1e4);
  assert.equal(b.hp,b.maxHp/4);
  assert.equal(b.hit(1e4),false);
  b.setState('exposed',1); b.weak=true;
  b.hit(1e4);
  assert.equal(b.state,'dying');
  let previousReach=256;
  for(let i=0;i<fps*7 && b.state!=='dead';i++) {
    b.update(1/fps);
    if(b.sleeper) {
      if(b.elapsed>3.31) assert(!b.giant.visible);
      assert.equal(b.sleeper.texture.key,'max2/sleep');
      assert.equal(b.sleeper.y,scene.floorY);
      assert.equal((b.sleeper.x-b.edge)*dir,10);
      const reach=10+260*Math.abs(b.sleeper.scaleX);
      assert(Math.abs(reach-(b.giant.x-b.edge)*dir)<.001);
      assert(reach<=previousReach+.001 && reach>=69.99);
      previousReach=reach;
      sizes.add(b.sleeper.scaleY);
    }
  }
  assert(sizes.size>=18);
  assert.equal(previousReach,70);
  assert.equal(260*Math.abs(b.sleeper.scaleX),60);
  assert.equal(b.state,'dead');assert.equal(b.giant.gone,true);
  assert(b.rig.gone && b.sprite.gone && !b.sleeper.gone);
  assert.equal(b.sleeper.visible,true);
  assert.equal(Math.sign(b.sleeper.scaleX),-dir);
  assert.match(messages[0],/С СОБОЙ/);
  assert(GS.IMAGE_DATA['max2/sleep'].startsWith('data:image/png;base64,'));
  assert.equal(scene.frozenInput,false);assert.equal(messages.length,1);
  assert.deepEqual(tiles,original);
  const items=scene.pickups.filter(p=>p.kind==='artifact');
  assert.equal(items.length,1);
  assert.equal(items[0].sprite.x,320);
  for(const p of scene.players) items[0].take(p);
  assert.equal(starts.length,1);assert.equal(starts[0][0],'Results');
  const results=new GS.ResultsScene();
  results.init(starts[0][1]);
  Object.assign(results,{stamped:true,rows:[],t:1,rigs:[],stickers:stub,controls:{sys:{confirm:true},update:noop},scene:scenes,cameras:{main:camera}});
  results.update(0,16);
  assert.equal(starts[1][0],'Story');
  const story=new GS.StoryScene();
  story.init(starts[1][1]);
  assert.equal(story.panels.length,5);
  assert.deepEqual(story.panels[0].lines.map(([who])=>who),['s','g','s']);
  assert.deepEqual(story.panels[4].lines,[['n','ПРОДОЛЖЕНИЕ СЛЕДУЕТ... НО ЭТО НЕ ТОЧНО']]);
  for(const panel of story.panels) {
    const data=Buffer.from(GS.IMAGE_DATA[panel.img].split(',')[1],'base64');
    assert.equal(data.toString('ascii',8,12),'WEBP');
    assert(data.length>10000);
  }
  Object.assign(story,{scene:scenes,cameras:{main:camera},pi:-1,img:view(),txt:view(),name:view(),hint:view(),portrait:view(),drawBox:noop,tweens:stub,textures:{exists:k=>!!GS.IMAGE_DATA[k]}});
  for(const panel of story.panels) for(const [,line] of panel.lines) assert(GS.Font.wrap(line,258).length<=2);
  GS.Touch=count===2;
  story.nextPanel();
  assert.equal(story.img.scaleX,GS.W/story.img.width);
  assert.equal(story.txt.scaleX,GS.Touch ? 2 : 1);
  for(let n=0;n<40&&!story.done;n++) story.advance();
  assert.equal(starts[2][0],'Ending');
}
console.log('OK: 12 victory sequences, arena, artifact, results, comic, credits transition');
