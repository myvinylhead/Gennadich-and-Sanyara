// Сенсорный ввод первого игрока. Второй по-прежнему может использовать клавиатуру или геймпад.
GS.Touch = (() => {
  if (GS.QUERY.touch === '0' || (!GS.QUERY.touch && !navigator.maxTouchPoints && !matchMedia('(pointer:coarse)').matches)) return null;
  document.documentElement.classList.add('mobile');
  const root = document.createElement('div');
  root.id = 'pad';
  document.body.append(root);
  let scene, mode, stick;
  const fingers = new Map(), taps = new Set();
  const labels = {
    up:'↑', down:'↓', left:'←', right:'→', jump:'ПРЫЖОК', shoot:'ОГОНЬ', special:'СПЕЦ',
    super:'СУПЕР', pause:'Ⅱ', back:'НАЗАД', ok:'ОК', full:'⛶', stick:'', flight:'', next:'ДАЛЬШЕ',
    skip:'ПРОПУСТИТЬ', exit:'В МЕНЮ', resume:'ИГРАТЬ'
  };
  const names = {ok:'jump',next:'jump',skip:'back',exit:'back',resume:'pause'};
  const held = key => [...fingers.values()].some(f=>f.key===key);

  function release(id) {
    const f=fingers.get(id);
    if (!f) return;
    fingers.delete(id);
    if (held(f.key)) return;
    f.el.classList.remove('on');
    if (f.key==='stick') stick.style.transform='';
    if (f.lane!==undefined) scene.held[f.lane]=false;
  }
  function reset() {
    for (const id of fingers.keys()) release(id);
    taps.clear();
  }
  function move(ev) {
    const f=fingers.get(ev.pointerId);
    if (f?.key==='flight') {
      f.target={x:f.x+(ev.clientX-f.startX)*f.scale,y:f.y+(ev.clientY-f.startY)*f.scale};
      return;
    }
    if (f?.key!=='stick') return;
    const r=f.el.getBoundingClientRect(), radius=r.width*.34;
    const dx=ev.clientX-r.left-r.width/2, dy=ev.clientY-r.top-r.height/2;
    const scale=Math.max(radius,Math.hypot(dx,dy));
    f.x=dx/scale; f.y=dy/scale;
    stick.style.transform='translate('+f.x*radius+'px,'+f.y*radius+'px)';
  }
  function button(id, lane) {
    const el=document.createElement('button');
    el.className=id;
    el.textContent=labels[id] || ['D','F','J','K'][lane];
    el.setAttribute('aria-label',({flight:'Вести корабль',stick:'Движение',full:'Полный экран',pause:'Пауза'})[id] || el.textContent);
    root.append(el);
    if (id==='stick') { stick=document.createElement('i'); el.append(stick); }
    el.onpointerdown=ev=>{
      ev.preventDefault();
      GS.Synth.unlock();
      if (id==='full') {
        const action=document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        action?.catch(()=>{el.hidden=true;});
        return;
      }
      const key=names[id] || id;
      if ((key==='stick' || key==='flight') && held(key)) return;
      el.setPointerCapture(ev.pointerId);
      fingers.set(ev.pointerId,{key,el,lane});
      el.classList.add('on');
      if (key==='flight') {
        const ship=scene.players[0];
        Object.assign(fingers.get(ev.pointerId),{x:ship.x,y:ship.y,startX:ev.clientX,startY:ev.clientY,
          scale:GS.W/scene.game.canvas.getBoundingClientRect().width});
        move(ev);
      } else if (lane!==undefined) scene.press(lane);
      else if (key==='stick') move(ev);
      else taps.add(key); // Не терять нажатия короче одного кадра.
    };
    el.onpointermove=move;
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=ev=>release(ev.pointerId);
  }
  function show(sc, next) {
    reset();
    root.replaceChildren();
    scene=sc; mode=next;
    root.className=mode;
    let ids;
    switch(mode) {
      case 'Level': ids=['stick','shoot','jump','special','super','pause']; break;
      case 'Shmup': ids=['flight','stick','special','super','pause']; break;
      case 'Rhythm':
        for(let l=0;l<4;l++) button('lane'+l,l);
        ids=['super','pause']; break;
      case 'Story': ids=['next','skip']; break;
      case 'FxLab': ids=[]; break; // Шоурум управляется касаниями в самом холсте.
      case 'Ending': ids=['exit']; break;
      case 'Results': ids=['next']; break;
      default: ids=['left','right','up','down','ok',mode==='Pause'?'resume':'back'];
    }
    for (const id of ids) button(id);
    if (mode==='Rhythm') {
      const rect=sc.game.canvas.getBoundingClientRect();
      for (let l=0;l<4;l++) {
        const lane=root.querySelector('.lane'+l);
        const area=lane.cloneNode(false);
        area.className='track';
        area.style.left=(rect.left+(sc.laneX(l)-16)*rect.width/GS.W)+'px';
        area.style.width=32*rect.width/GS.W+'px';
        area.onpointerdown=lane.onpointerdown;
        root.append(area);
      }
    }
    if (document.fullscreenEnabled && ['Title','Pause','Select'].includes(mode)) button('full');
  }
  function read(sc) {
    const key=sc.scene.key;
    const next=key==='Rhythm' && sc.state==='pick' ? 'Pick' : key;
    if (sc!==scene || next!==mode) show(sc,next);
    const input={};
    for (const f of fingers.values()) {
      if (f.key==='stick') {
        input.left=f.x<-.33; input.right=f.x>.33;
        input.up=f.y<-.42; input.down=f.y>.42;
      } else if (f.key==='flight') input.flight=f.target;
      else input[f.key]=true;
    }
    for (const k of taps) input[k]=true;
    taps.clear();
    if (mode==='Shmup') input.shoot=true;
    return input;
  }
  function attach(sc) {
    sc.events.once('shutdown',()=>{
      if (scene!==sc) return;
      reset(); root.replaceChildren(); scene=null;
    });
  }
  window.addEventListener('blur',reset);
  document.addEventListener('visibilitychange',reset);
  window.addEventListener('resize',()=>{reset(); mode=null;});
  root.oncontextmenu=e=>e.preventDefault();
  return {read,attach};
})();
