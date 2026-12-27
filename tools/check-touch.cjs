// Проверяет обработчики указателей и GS.Controls с имитацией DOM без браузера.
const assert=require('node:assert/strict');
const events={};
global.window={addEventListener:(name,fn)=>events[name]=fn};
function element(){
  const children=[];
  return {children,style:{},classList:{add(){},remove(){}},append(el){children.push(el);},
    replaceChildren(){children.length=0;},cloneNode:element,setPointerCapture(){},setAttribute(){},
    querySelector(selector){return children.find(el=>el.className===selector.slice(1));},
    getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
}
global.document={createElement:element,body:element(),documentElement:element(),addEventListener:window.addEventListener};
document.body.offsetWidth=100;
global.GS={W:640,QUERY:{touch:'1'},Synth:{unlock(){}}};
require('../js/touch.js');require('../js/input.js');
const root=document.body.children[0];
function start(key){
  const scene={scene:{key},events:{once:(ev,cb)=>scene.close=cb},input:{keyboard:{addKey:()=>({isDown:false})}},
    players:[{x:320,y:250}],game:{canvas:element()},state:'play',held:[false,false,false,false],press(l){this.held[l]=true;},laneX:l=>272+l*32};
  const c=new GS.Controls(scene,1);
  c.update();
  return c;
}
function down(key,id,x=50,y=50){
  const el=root.querySelector('.'+key);
  assert(el,key);
  const event={preventDefault(){},pointerId:id,clientX:x,clientY:y};
  el.onpointerdown(event);
  return {up:()=>el.onpointerup(event),cancel:()=>el.onpointercancel(event),move:(x,y)=>el.onpointermove({...event,clientX:x,clientY:y})};
}
const c=start('Level');
const stick=down('stick',1,97,10);
const fire=down('shoot',2);
down('jump',3).up(); down('special',4); down('super',5);
c.update();
for(const key of ['right','up','jump','shoot','special','super']) assert(c.read(0)[key],key);
assert(!c.read(1).jump);
stick.move(5,95);c.update();
assert(c.read(0).left && c.read(0).down && c.read(0).shootHeld && !c.read(0).shoot && !c.read(0).jumpHeld);
fire.cancel();c.update();assert(!c.read(0).shootHeld);
down('pause',6).up();c.update();assert(c.sys.pause);
const pause=start('Pause');down('resume',7).up();pause.update();assert(pause.sys.pause);
pause.scene.close();c.update();assert.deepEqual(c.read(0),c.blank());
down('jump',8);events.blur();c.update();assert(!c.read(0).jumpHeld);
const ship=start('Shmup');assert(!ship.read(0).shootHeld);
const shipFire=down('shoot',17);ship.update();assert(ship.read(0).shootHeld);
shipFire.up();ship.update();assert(!ship.read(0).shootHeld);
down('stick',9,0,50);ship.update();assert(ship.read(0).left);
const drag=down('flight',16,40,40);drag.move(50,35);ship.update();
assert.deepEqual(ship.read(0).flight,{x:384,y:218});drag.up();
const song=start('Rhythm');
const notes=[0,1,2,3].map(l=>down('lane'+l,10+l));assert(song.scene.held.every(Boolean));
notes[0].up();notes[1].cancel();assert.deepEqual(song.scene.held,[false,false,true,true]);
events.visibilitychange();assert(!song.scene.held.some(Boolean));
down('track',15);assert(song.scene.held[0]);song.scene.close();assert(!song.scene.held[0]);
for(const [scene,key,sys] of [['Title','down','down'],['Select','right','right'],['Select','ok','confirm'],['Story','next','confirm'],['Story','skip','back'],['Results','next','confirm'],['Ending','exit','back']]){
  const ctrl=start(scene);down(key,22).up();ctrl.update();assert(ctrl.sys[sys]);ctrl.update();assert(!ctrl.sys[sys]);
}
console.log('OK: touchscreen, five pointers, cancel, pause, manual shmup fire, lanes, menus, comic');
