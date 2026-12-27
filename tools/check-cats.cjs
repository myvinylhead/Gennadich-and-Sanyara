// node tools/check-cats.cjs — изолированное сохранение, без прогресса игрока.
const assert = require('node:assert/strict');
global.window = global;
global.Phaser = { Scene: class {} };
let saved = JSON.stringify({finished:true, cats:{}});
global.localStorage = {getItem:()=>saved, setItem:(_,s)=>{saved=s;}};
for (const file of ['core','save','scenes/HudScene','data/lines','level/parse',
  'level/level1','level/level2','level/cdn','level/suno','level/church','level/pizza','level/boss','level/space']) {
  require('../js/'+file);
}
const hud = new GS.HudScene();
const banners = [];
hud.banner = title=>banners.push(title);
hud.catTxt = {setText:s=>assert.equal(s,GS.Save.catProgress())};
const collect = id=>hud.catFound(GS.Save.collectCat(id));
assert.equal(GS.Save.catProgress(),'0/8');
assert(GS.Save.yurichUnlocked());
for (const id of ['level1','level2','cdn']) collect(id);
assert(!banners.includes('ЮРИЧ ОТКРЫТ!'));
GS.Save.reset();
collect('level1');
assert(!GS.Save.yurichUnlocked());
collect('level1');
collect('church');
assert.equal(GS.Save.catCount(),2);
assert(!GS.Save.yurichUnlocked());
collect('space');
assert(GS.Save.yurichUnlocked());
assert.equal(banners.at(-1),'ЮРИЧ ОТКРЫТ!');
delete require.cache[require.resolve('../js/save')];
require('../js/save');
assert.equal(GS.Save.catProgress(),'3/8');
assert(GS.Save.yurichUnlocked());
for (const def of Object.values(GS).filter(d=>d?.id && (d.map || d.waves))) {
  if (def.waves?.some(w=>w[1]==='cat') || JSON.stringify(def.map||[]).includes('$')) collect(def.id);
}
assert.equal(GS.Save.catProgress(),'8/8');
assert.equal(banners.filter(s=>s==='ЮРИЧ ОТКРЫТ!').length,1);
GS.Save.reset();
assert.equal(GS.Save.catProgress(),'0/8');
assert(!GS.Save.yurichUnlocked());
for (const id of ['pizza','suno','level2']) collect(id);
assert.equal(banners.at(-1),'ЮРИЧ ОТКРЫТ!');
console.log('OK: 8 cats, both unlock routes, repeats, reload, reset');
