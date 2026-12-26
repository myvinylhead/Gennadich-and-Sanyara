// MAX-08. Координаты в тайлах: начало, ряд, длина. Пол и стены не меняются.
GS.MaxArena = class MaxArena {
  constructor(boss) {
    this.boss = boss;
    this.sc = boss.scene;
    this.index = -1;
    this.catEdge = GS.W;
    this.layouts = [
      [[13,17,5],[19,14,4],[15,11,5]],
      [[14,14,5],[20,17,6],[12,10,5],[20,11,3]],
      [[12,17,5],[18,13,5],[14,9,4],[22,17,4]]
    ];
    this.g = this.sc.add.graphics().setDepth(23);
    this.current = new Map();
    this.sc.layer.forEachTile(tile => {
      if (tile.index >= GS.TILES.ONEWAY && tile.index <= GS.TILES.ONEWAY+3)
        this.current.set(tile.y*40+tile.x,tile.index);
    });
    this.original = new Map(this.current);
    this.practice = GS.QUERY.move === 'arena';
    this.fixed = this.practice && [1,2,3].includes(Number(GS.QUERY.layout));
    if (this.fixed) {
      this.plan(Number(GS.QUERY.layout)-1);
      this.apply(false);
    }
  }

  plan(index) {
    this.nextIndex = index;
    this.next = new Map();
    const stairs = [[4,17,6],[8,14,4],[5,11,4],[1,8,2]];
    for (const [x,y,n] of [...stairs,...this.layouts[index]]) {
      const left = this.boss.edge === 0 ? 40-x-n : x;
      for (let i=0;i<n;i++) this.next.set(y*40+left+i,GS.TILES.ONEWAY+(i===0?0:i===n-1?2:1));
    }
    this.prepareDiff();
  }

  restore() {
    this.nextIndex = -1;
    this.next = this.original;
    this.prepareDiff();
    this.apply(true, GS.W);
    this.g.destroy();
  }

  prepareDiff() {
    const diff = (from,to) => [...from.keys()].filter(k=>!to.has(k))
      .map(k=>({x:(k%40)*16,y:Math.floor(k/40)*16}));
    this.out = diff(this.current,this.next);
    this.incoming = diff(this.next,this.current);
  }

  start() {
    this.plan((this.index+1)%this.layouts.length);
    this.boss.setState('rebuild',2.08);
    this.struck = false;
    this.cracked = false;
    GS.Synth.claw();
  }

  apply(animate, edge = this.boss.edge) {
    const sc=this.sc;
    for (const {x,y} of this.out) sc.layer.removeTileAt(x/16,y/16);
    for (const [k,id] of this.next) {
      if (this.current.get(k)===id) continue;
      const tile=sc.layer.putTileAt(id,k%40,Math.floor(k/40));
      tile.setCollision(false,false,true,false);
    }
    // Если гигант занял левую сторону, кошка переходит на зеркальную лестницу.
    if (edge!==this.catEdge) {
      this.catEdge=edge;
      const cat=sc.pickups.find(item=>item.kind==='cat' && !item.taken);
      if (cat) {
        cat.sprite.body.reset(GS.W-cat.sprite.x,cat.sprite.y);
        sc.fx.ring(cat.sprite.x,cat.baseY,{color:0xffdc57,to:2});
      }
    }
    this.index=this.nextIndex;
    this.current=this.next;
    if (!animate) return;
    GS.Synth.stomp();
    sc.fx.shake(210,3);
    for (const {x,y} of this.incoming) sc.fx.sparks(x+8,y,3,0x68ffbb);
    for (const {x,y} of this.out) {
      const debris=sc.add.graphics().setPosition(x+8,y+3).setDepth(22);
      debris.fillStyle(0x594360).fillTriangle(-6,-3,6,-3,-1,4)
        .fillStyle(0xe19789).fillRect(-6,-3,11,1).fillStyle(0x9a6885).fillRect(5,3,3,2);
      sc.tweens.add({targets:debris,x:debris.x+this.boss.facing*(12+x%41),y:y+42+(x%51),
        angle:180+x%130,alpha:0,duration:400,ease:'Quad.in',onComplete:()=>debris.destroy()});
    }
  }

  update() {
    const b=this.boss,t=b.elapsed,g=this.g.clear(),d=b.facing;
    const wind=b.ease(t,0,.92), whip=b.ease(t,.96,.53), retract=b.ease(t,1.49,.59);
    const effort=wind-retract;
    b.giantPose({pitch:8*effort-12*(whip-retract),open:.7*effort,paw:17*(wind-whip),back:14*effort});
    if (!this.cracked && t>.53) { this.cracked=true; GS.Synth.fracture(); }
    if (!this.struck && t>=1.49) {
      this.struck=true;
      this.apply(true);
    }
    if (!this.struck) {
      const crumble=b.ease(t,.22,.85);
      for (const {x,y} of this.out) {
        const f=(t*2.7+x*.07)%1, j=Math.round(1.6*crumble*Math.sin(t*31+x));
        g.fillStyle(0x41384e,crumble).fillRect(x,y+j,16,6);
        g.lineStyle(1,0xaaa1a8,crumble).lineBetween(x,y+j,x+15,y+j);
        g.lineStyle(2,0x171326,crumble).beginPath().moveTo(x+10,y-1+j)
          .lineTo(x+6,y+3+j).lineTo(x+9,y+6+j).strokePath();
        g.fillStyle(0xc8978c,crumble*(1-f)).fillRect(x+7+j,y+6+Math.round(36*f*f),3,3);
      }
    }
    // Кончик хвоста проходит дугой над головой и цепляет старую платформу.
    const visible=this.out.filter(cell=>Math.abs(cell.x+8-b.edge)>240);
    const targets=visible.length ? visible : this.out;
    const tip=targets[Math.floor(targets.length/2)];
    const extend=b.ease(t,.08,.82)*(1-retract);
    const endX=b.edge+d*85+(tip.x+8-b.edge-d*85)*whip;
    const endY=63+(tip.y-63)*whip;
    const segments=Math.ceil((200+Math.abs(endX-b.edge))/4);
    const length=Math.floor(segments*extend);
    for (let i=0;i<=length;i++) {
      const u=i/segments,v=1-u;
      const x=Math.round(v*v*(b.edge-d*24)+2*u*v*(b.edge+d*165)+u*u*endX);
      const y=Math.round(v*v*176+2*u*v*(13-50*whip)+u*u*endY);
      const r=15-10*i/Math.max(1,length);
      g.fillStyle(0x250e2f).fillCircle(x,y,r+1);
      g.fillStyle(i%5===0?0x98204f:0xd7447b).fillCircle(x,y,r);
      g.fillStyle(0xff89a0).fillCircle(x-2,y-r*.56,r*.28);
    }
    if (b.stateT<=0) {
      g.clear();
      b.setState('giant',this.practice ? 4.5 : b.phase===4 ? .16 : .48);
    }
  }

  // Возвращаем на постоянный пол вне тела и зоны ближайшего укуса.
  safeReturn(preferred) {
    const b=this.boss, y=this.sc.floorY;
    let best=null, score=Infinity;
    for (let x=32;x<=GS.W-32;x+=16) {
      if (!this.sc.isSafeGround(x,y+2)) continue;
      const blocked=(b.contactBoxes || []).some(([l,t,r,f])=>x>l-13 && x<r+13 && f>y-40 && t<y);
      const danger=['bite','lunge','chomp'].includes(b.state) && Math.abs(x-b.biteX)<85;
      const arrival=b.changingSide && Math.abs(b.nextEdge-x)<270;
      const cost=Math.abs(x-preferred)+(blocked?2000:0)+(danger||arrival?750:0);
      if (cost<score) { score=cost; best={x,y}; }
    }
    return best || {x:GS.W/2,y};
  }
};
