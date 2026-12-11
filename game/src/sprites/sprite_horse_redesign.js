/* src/sprites/sprite_horse_redesign.js — HORSE/RIDEABLE REDESIGN v2 (user request).
 * 14 kinds rebuilt on true quadruped anatomy so horses read as HORSES:
 * long legs + hooves, deep barrel, long arched neck, refined long head with
 * tapered muzzle, upright ears, flowing mane/tail. Stags get deer builds
 * (thin legs, cloven hooves, slim neck, antlers); hounds get canine builds
 * (deep chest, paws+claws, open jaws, curled tails). All keep aura+spark,
 * pose-aware Anim (Q trot, Sg tail sway, Hb head bob, Flap wings), 1px
 * hi/shade, texture rows, tack. Side view facing right.
 * Loads AFTER sprite_ten2_redesign, BEFORE sprite_ink_outline.
 */
(function(){
"use strict";
function px(g,x,y,w,h,c){ g.fillStyle=c; g.fillRect(x|0,y|0,w|0,h|0); }
function shade(hex,amt){
  const n=parseInt(String(hex).slice(1),16); if(isNaN(n)) return hex;
  let r=(n>>16)+amt, gg=((n>>8)&255)+amt, b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r)); gg=Math.max(0,Math.min(255,gg)); b=Math.max(0,Math.min(255,b));
  return "#"+((r<<16)|(gg<<8)|b).toString(16).padStart(6,"0");
}
function cv(){ const c=document.createElement("canvas"); c.width=32*(window.__ACTOR_SS||2); c.height=40*(window.__ACTOR_SS||2); return c; }
function aura(g,hb,c1,c2){
  g.fillStyle=c1; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle=c2; g.beginPath(); g.ellipse(16,24+hb,8,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
}
function spark(g,a,b,c){ px(g,a[0],a[1],1,1,a[2]); px(g,b[0],b[1],1,1,b[2]); px(g,c[0],c[1],1,1,c[2]); }
function P_of(ph){ try{ return window.Anim.normP(ph); }catch(e){ return {f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; } }
function Hb_of(P){ try{ return window.Anim.hbob(P); }catch(e){ return 0; } }
function Sg(P,a,b){ try{ return window.Anim.seg(P,a,b); }catch(e){ return 0; } }
function Q_of(P){ try{ return window.Anim.quad(P); }catch(e){ return {d1:0,d2:0,x1:0,x2:0}; } }
function Flap(P){ try{ return (window.Anim&&window.Anim.flap?window.Anim.flap(P):0); }catch(e){ return 0; } }
const D = {};

function eqHoof(g,x,y,hoof,shoe){
  px(g,x,y,4,2,hoof); px(g,x,y,4,1,shoe); px(g,x,y+1,1,1,shade(hoof,-20));
}
function eqLegs(g,Q,o){
  const xs=[7,11,18,22], ds=[Q.d1,Q.d2,Q.d1,Q.d2], xxs=[Q.x1,Q.x2,Q.x1,Q.x2];
  const top=o.stocky?28:26, bot=35;
  for(let i=0;i<4;i++){
    const hind=(i<2), x=xs[i]+xxs[i], d=ds[i];
    const w=(o.thick&&hind)?4:3;
    px(g,x-(hind?1:0),top+d,w+(hind?1:0),5,o.coat);
    px(g,x-(hind?1:0),top+d,1,5,o.dk);
    if(hind){ px(g,x-1,top+d,3,2,o.dk); }
    else { px(g,x,top+d,3,1,o.lite); }
    const cw=o.stocky?3:(o.thick?3:2);
    px(g,x+(w-cw),top+5+d,cw,bot-2-(top+5),o.coat);
    px(g,x+(w-cw),top+5+d,1,bot-2-(top+5),o.lite);
    if(o.wraps&&(i===1||i===3)) px(g,x+(w-cw),top+7+d,cw,3,o.wraps);
    if(o.socks) px(g,x+(w-cw),bot-4,cw,2,"#f2ede2");
    px(g,x-1,bot-3+d,2,2,o.dk);
    eqHoof(g,x-1,bot+d,o.hoof,o.shoe);
  }
}
function eqBody(g,o){
  const x0=o.x0||5, x1=o.x1||25, y0=o.y0||21, y1=o.y1||29;
  const w=x1-x0, h=y1-y0;
  px(g,x0,y0,w,h,o.coat);
  px(g,x0,y0,w,1,o.lite); px(g,x0+1,y0+1,w-2,1,"rgba(255,255,255,0.25)");
  px(g,x0,y1-1,w,1,o.dk); px(g,x0,y0,1,h,o.deep); px(g,x1-1,y0,1,h,o.deep);
  px(g,x0,y0+1,3,h-2,o.dk); px(g,x0+1,y0+2,1,h-4,o.lite);
  px(g,x1-3,y0+1,2,h-2,o.dk);
  if(o.withers!==false){ px(g,20,y0-1,4,2,o.coat); px(g,20,y0-1,4,1,o.lite); }
  if(o.dapple) for(const dd of o.dapple) px(g,dd[0],dd[1],2,2,o.dk);
  if(o.sheen) px(g,x0+2,y0+2,w-4,1,"rgba(255,255,255,0.35)");
  if(o.belly) px(g,x0+2,y1-2,w-4,1,o.belly);
}
function eqNeckHead(g,hb,o){
  const mane=o.mane, maneL=o.maneL;
  const steps=[[20,19,7],[21,17,6],[22,15,6],[23,13,5],[24,11,5]];
  for(const st of steps){ px(g,st[0],st[1],st[2],3,o.coat); }
  px(g,20,19,2,8,o.dk);
  px(g,26,13,1,8,o.lite);
  px(g,19,18,3,9,mane); px(g,19,18,1,9,maneL);
  px(g,20,15,3,6,mane); px(g,20,15,1,6,maneL);
  if(!o.lowMane){
    px(g,21,12,3,5,mane); px(g,21,12,1,5,maneL);
    px(g,22,9,3,4,mane); px(g,22,9,1,4,maneL); px(g,22,9,3,1,"rgba(255,255,255,0.3)");
  } else {
    px(g,21,12,3,2,mane); px(g,21,12,1,2,maneL);
  }
  if(o.hogged){ px(g,20,12,2,10,maneL); }
  // bigger, more readable face: broad forehead, large eye, deep muzzle
  px(g,23,8+hb,8,7,o.coat);
  px(g,23,8+hb,8,1,o.lite); px(g,23,8+hb,1,7,o.dk); px(g,30,8+hb,1,7,o.dk);
  px(g,24,9+hb,6,1,o.lite);
  px(g,26,14+hb,5,5,o.coat);
  px(g,26,14+hb,1,5,o.lite);
  px(g,27,17+hb,5,3,o.muzzle||"#e8d9c0");
  px(g,27,17+hb,5,1,"#fff");
  px(g,31,18+hb,1,2,"#4a2e22");
  px(g,27,19+hb,5,1,o.dk);
  px(g,27,14+hb,5,1,o.dk);
  if(o.blaze) px(g,28,9+hb,2,7,"#fff");
  px(g,23,5+hb,3,4,mane); px(g,23,5+hb,3,1,o.lite); px(g,23,6+hb,2,2,o.coat);
  px(g,28,5+hb,3,4,mane); px(g,28,5+hb,3,1,o.lite); px(g,29,6+hb,2,2,o.dk);
  if(o.forelock!==false){ px(g,25,7+hb,4,3,mane); px(g,25,7+hb,1,3,maneL); px(g,25,7+hb,4,1,"rgba(255,255,255,0.25)"); }
  px(g,25,10+hb,5,1,o.dk);
  g.fillStyle="#14100c"; g.fillRect(25,11+hb,4,3);
  g.fillStyle=o.eye||"#fff"; g.fillRect(26,11+hb,2,2);
  g.fillStyle="#111"; g.fillRect(27,12+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(25,11+hb,1,1); g.fillRect(28,11+hb,1,1);
}
function eqTail(g,sw,o){
  const x=3+sw, w=o.thick?4:3;
  px(g,x,21,w,4,o.mane||o.coat); px(g,x,21,w,1,o.lite||"#fff");
  px(g,x+(w>>1),24,2,6,o.mane||o.coat);
  px(g,x,24,1,6,o.lite||o.maneL||"#fff");
  px(g,x,29,2,3,o.dk||o.coat); px(g,x,31,2,2,o.maneL||o.lite||"#fff");
}
function houndPaw(g,x,y,pad,claw){
  px(g,x,y,4,2,pad); px(g,x,y,4,1,"rgba(255,255,255,0.3)");
  px(g,x,y+1,1,1,claw); px(g,x+3,y+1,1,1,claw);
}
function houndLegs(g,Q,o){
  const xs=[7,12,18,22], ds=[Q.d1,Q.d2,Q.d1,Q.d2], xxs=[Q.x1,Q.x2,Q.x1,Q.x2];
  for(let i=0;i<4;i++){
    const hind=(i<2), x=xs[i]+xxs[i], d=ds[i];
    if(hind){ px(g,x-1,28+d,4,4,o.skin); px(g,x-1,28+d,1,4,o.dk); }
    else { px(g,x,28+d,3,4,o.skin); px(g,x,28+d,1,4,o.lite); }
    px(g,x,31+d,3,3,o.skin); px(g,x,31+d,1,3,o.dk);
    houndPaw(g,x-1,34+d,o.pad||o.dk,"#e8e0d0");
  }
}
function houndBody(g,o){
  px(g,5,24,21,6,o.skin);
  px(g,5,24,21,1,o.lite); px(g,5,29,21,1,o.dk);
  px(g,5,24,2,6,o.deep); px(g,24,24,2,7,o.deep);
  px(g,23,24,3,3,o.dk);
  if(o.ribs) for(let i=0;i<3;i++) px(g,10+i*4,25,1,3,o.deep);
  if(o.hackles) px(g,14,22,8,2,o.hackles);
}
function houndHead(g,hb,o){
  px(g,22,14+hb,8,7,o.skin);
  px(g,22,14+hb,8,1,o.lite); px(g,22,14+hb,1,7,o.dk); px(g,29,14+hb,1,7,o.dk);
  px(g,23,15+hb,6,1,"rgba(255,255,255,0.2)");
  px(g,22,19+hb,8,1,o.dk);
  px(g,27,18+hb,5,4,o.snout||o.skin);
  px(g,27,18+hb,5,1,o.lite);
  px(g,31,19+hb,2,2,"#0a0a0a");
  px(g,28,21+hb,4,2,"#2a0a0a");
  px(g,28,21+hb,1,2,"#fff"); px(g,31,21+hb,1,2,"#fff");
  if(o.tongue) px(g,29,22+hb,2,1,o.tongue);
  px(g,23,11+hb,3,5,o.dk); px(g,23,11+hb,3,1,o.lite); px(g,24,12+hb,1,3,o.skin);
  px(g,27,11+hb,3,5,o.dk); px(g,27,11+hb,3,1,o.lite);
  px(g,24,16+hb,5,3,"#14100c");
  g.fillStyle=o.eye||"#ffd93d"; g.fillRect(24,16+hb,5,3);
  g.fillStyle="#111"; g.fillRect(26,17+hb,2,2);
  g.fillStyle="#fff"; g.fillRect(24,16+hb,1,1); g.fillRect(28,16+hb,1,1);
  px(g,24,15+hb,5,1,o.dk);
}
function stagLegs(g,Q,o){
  const xs=[8,12,18,22], ds=[Q.d1,Q.d2,Q.d1,Q.d2], xxs=[Q.x1,Q.x2,Q.x1,Q.x2];
  for(let i=0;i<4;i++){
    const x=xs[i]+xxs[i], d=ds[i];
    px(g,x,27+d,2,8,o.coat);
    px(g,x,27+d,1,8,o.lite);
    px(g,x,30+d,2,1,o.dk);
    if(o.socks) px(g,x,32+d,2,3,"#f2ede2");
    px(g,x-1,35+d,4,2,o.hoof); px(g,x+1,35+d,1,2,"#0a0a0a");
    px(g,x-1,35+d,4,1,o.shoe||o.hoof);
  }
}
function stagBody(g,o){
  px(g,7,22,18,6,o.coat);
  px(g,7,22,18,1,o.lite); px(g,7,27,18,1,o.dk);
  px(g,7,22,1,6,o.deep);
  px(g,7,22,3,4,"#fff"); px(g,7,22,3,1,"#fff");
  if(o.spots) for(const s of o.spots) px(g,s[0],s[1],1,1,o.lite);
}
function stagNeckHead(g,hb,o){
  // short upright deer neck, large bright eye, small muzzle
  px(g,23,16,4,7,o.coat);
  px(g,23,16,1,7,o.dk); px(g,26,16,1,7,o.lite);
  px(g,24,12+hb,7,5,o.coat);
  px(g,24,12+hb,7,1,o.lite); px(g,24,12+hb,1,5,o.dk); px(g,30,12+hb,1,5,o.dk);
  px(g,28,15+hb,4,2,o.muzzle||"#3a2a1a");
  px(g,31,15+hb,1,2,"#0a0a0a");
  px(g,28,16+hb,4,1,o.dk);
  g.fillStyle="#14100c"; g.fillRect(25,13+hb,4,3);
  g.fillStyle="#fff"; g.fillRect(25,13+hb,4,3);
  g.fillStyle="#111"; g.fillRect(26,14+hb,2,2);
  g.fillStyle="#fff"; g.fillRect(25,13+hb,2,1);
  px(g,25,12+hb,4,1,o.dk);
  px(g,20,10+hb,4,2,o.coat); px(g,20,10+hb,4,1,o.lite);
  px(g,30,10+hb,4,2,o.coat); px(g,30,10+hb,4,1,o.lite);
}
function antlers(g,o){
  // big branched racks: tall beams, 3 tines per side, glowing tips
  for(let s=0;s<2;s++){
    const bx=s?27:21;
    px(g,bx,0,3,11,o.beam); px(g,bx,0,3,1,o.tip); px(g,bx,10,3,1,o.beam);
    px(g,bx+(s?-5:4),2,5,2,o.beam); px(g,bx+(s?-5:4),2,5,1,o.tip);
    px(g,bx+(s?-5:4),2,1,1,"#fff");
    px(g,bx+(s?5:-4),5,5,2,o.beam); px(g,bx+(s?5:-4),5,2,2,o.tip);
    px(g,bx+(s?-3:2),7,3,2,o.beam); px(g,bx+(s?-3:2),7,1,1,o.tip);
    px(g,bx+1,-1,1,2,o.glow||o.tip); px(g,bx+1,-1,1,1,"#fff");
    px(g,bx+(s?-5:8),1,2,2,o.glow||o.tip); px(g,bx+(s?-5:8),1,1,1,"#fff");
    px(g,bx+(s?5:-4),4,2,2,o.glow||o.tip);
  }
}

/* ---- WILD HORSE — dusty mustang, worn tack ---- */
D.wild_horse = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#8a5a33";
  const dk=shade(coat,-38), deep=shade(coat,-64), lite=shade(coat,30);
  const mane="#3a2415", maneL="#8a6a4a", blanket="#a02020", blanketD="#5a1010", hoof="#2a1e12";
  aura(g,hb,"rgba(180,140,90,0.22)","rgba(180,140,90,0.10)");
  spark(g,[3,16,lite],[28,10,"#fff"],[26,33,"#d9c9a0"]);
  const sw=Sg(P,0,1);
  eqTail(g,sw,{coat,dk,lite,mane,maneL});
  eqBody(g,{coat,dk,deep,lite,dapple:[[9,24],[14,25],[19,24]],belly:"rgba(0,0,0,0.2)"});
  px(g,10,20,8,4,blanket); px(g,10,20,8,1,"#d06060"); px(g,10,23,8,1,blanketD);
  px(g,11,21,2,2,lite); px(g,15,21,2,2,"#ffd93d");
  px(g,12,19,5,2,"#5a3a22"); px(g,12,19,5,1,"#8a6a4a");
  px(g,14,23,2,6,"#3a2415");
  px(g,19,26,2,1,"#d9c9a0"); px(g,19,25,1,2,"#d9c9a0");
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:"#8a7a6a"});
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL,muzzle:"#e8d9c0"});
  px(g,25,13+hb,5,1,"#5a3a22"); px(g,25,16+hb,1,5,"#5a3a22");
  px(g,26,14+hb,2,1,"#8a6a4a");
  if(P.atk){ px(g,27,20+hb,5,1,deep); px(g,28,20+hb,1,1,"#fff"); }
};

/* ---- MEADOW PONY — stocky sweet pony ---- */
D.stable_pony = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#b08355";
  const dk=shade(coat,-36), deep=shade(coat,-60), lite=shade(coat,30);
  const mane="#3a5a2a", maneL="#9ae09a", blanket="#5da24a", blanketD="#2a5a22", hoof="#3a2a1a";
  aura(g,hb,"rgba(140,200,120,0.22)","rgba(140,200,120,0.10)");
  spark(g,[3,16,lite],[28,10,"#fff"],[26,33,"#ffe14d"]);
  const sw=Sg(P,0,1);
  px(g,3+sw,22,4,5,coat); px(g,3+sw,22,4,1,lite); px(g,4+sw,26,2,4,mane); px(g,4+sw,26,1,4,maneL);
  eqBody(g,{coat,dk,deep,lite,x0:5,x1:25,y0:22,y1:30,dapple:[[10,25],[15,26],[19,25]]});
  px(g,10,21,8,4,blanket); px(g,10,21,8,1,maneL); px(g,10,24,8,1,blanketD);
  px(g,13,22,2,2,"#fff"); px(g,14,22,1,1,"#ffd93d");
  px(g,12,20,5,2,"#6a4a2a"); px(g,12,20,5,1,"#8a6a4a");
  px(g,14,24,2,6,"#2a4a22");
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:"#8a7a6a",stocky:true});
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL,muzzle:"#f2e4c8",lowMane:true});
  px(g,22,9,4,4,mane); px(g,22,9,4,1,maneL); px(g,22,9,4,3,"#3a5a2a");
  px(g,24,7,2,2,"#fff"); px(g,24,7,1,1,"#ff9dc9"); px(g,25,8,1,1,"#ffd93d");
  px(g,25,14+hb,5,1,"#6a4a2a");
};

/* ---- GALLANT COURSER — sleek blue racer ---- */
D.stable_courser = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#4a5a8a";
  const dk=shade(coat,-38), deep=shade(coat,-62), lite=shade(coat,34);
  const mane="#141c34", maneL="#8ab0ff", blanket="#3a6ad9", blanketD="#1a2a6a", hoof="#1a1a24";
  aura(g,hb,"rgba(120,150,255,0.24)","rgba(120,150,255,0.10)");
  spark(g,[3,14,maneL],[28,8,"#fff"],[26,33,"#bfe0ff"]);
  const sw=Sg(P,0,1)+(P.moving?1:0);
  px(g,3+sw,22,2,7,coat); px(g,3+sw,22,2,1,lite); px(g,2+sw,20,3,2,mane); px(g,4+sw,28,2,2,maneL);
  eqBody(g,{coat,dk,deep,lite,x0:6,x1:26,y0:22,y1:28,sheen:true});
  px(g,11,21,8,3,blanket); px(g,11,21,8,1,"#9abcff"); px(g,11,23,8,1,blanketD);
  px(g,14,22,2,1,"#fff");
  px(g,13,20,4,1,"#2a2a3a");
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:maneL,wraps:blanket});
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL,muzzle:"#e8d9c0",hogged:true});
  px(g,24,5+hb,2,3,blanket); px(g,24,5+hb,2,1,"#fff");
  px(g,25,13+hb,5,1,blanketD);
};

/* ---- BULWARK DESTRIER — armored warhorse ---- */
D.stable_destrier = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#7a2a2a";
  const dk=shade(coat,-42), deep=shade(coat,-68), lite=shade(coat,32);
  const mane="#3a0d0d", maneL="#c06a6a", blanket="#a02020", blanketD="#5a0f0f", hoof="#1a0a0a", steel="#9a9aaa";
  aura(g,hb,"rgba(200,60,60,0.26)","rgba(200,60,60,0.12)");
  spark(g,[3,14,lite],[28,8,"#fff"],[26,33,"#ffd93d"]);
  const sw=Sg(P,0,1);
  px(g,3+sw,21,4,6,coat); px(g,3+sw,21,4,1,lite);
  px(g,3+sw,23,4,1,blanket); px(g,3+sw,26,4,1,maneL);
  eqBody(g,{coat,dk,deep,lite,x0:4,x1:26,y0:20,y1:29});
  px(g,9,20,9,5,blanket); px(g,9,20,9,1,"#d06060"); px(g,9,24,9,1,blanketD);
  px(g,10,21,2,2,"#ffd93d"); px(g,14,21,2,2,"#ffd93d"); px(g,12,22,2,2,steel);
  px(g,11,19,5,2,steel); px(g,11,19,5,1,"#fff"); px(g,11,20,5,1,"#5a5a6a");
  px(g,19,21,4,5,steel); px(g,19,21,4,1,"#fff"); px(g,20,22,2,2,dk);
  px(g,14,24,2,5,"#3a0a0a");
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:"#5a5a6a",thick:true});
  px(g,18+Q.x1,30+Q.d1,3,4,steel); px(g,22+Q.x1,30+Q.d1,3,4,steel);
  px(g,18+Q.x1,30+Q.d1,1,4,"#fff");
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL,muzzle:"#e8d9c0"});
  px(g,24,10+hb,3,7,steel); px(g,24,10+hb,1,7,"#fff"); px(g,25,12+hb,1,2,dk);
  px(g,24,5+hb,2,4,blanket); px(g,24,5+hb,2,1,"#ff8a8a");
};

/* ---- SILVERWIND CHARGER — pale wind horse ---- */
D.stable_zephyr = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#c9ccd4";
  const dk=shade(coat,-34), deep=shade(coat,-58), lite="#ffffff";
  const mane="#5a6a7a", maneL="#b0ecff", blanket="#9adcff", blanketD="#3a6a8a", hoof="#2a2a34";
  aura(g,hb,"rgba(160,220,255,0.26)","rgba(255,255,255,0.12)");
  spark(g,[3,14,maneL],[28,8,"#fff"],[26,33,"#fff"]);
  const sw=Sg(P,0,1)+(P.moving?[-1,1,0,-1][P.f&3]:0);
  px(g,3+sw,21,3,6,coat); px(g,3+sw,21,3,1,lite);
  px(g,1+sw,19,4,3,mane); px(g,1+sw,19,4,1,lite); px(g,2+sw,20,2,3,maneL);
  eqBody(g,{coat,dk,deep,lite,sheen:true,belly:"rgba(154,220,255,0.4)"});
  px(g,10,20,8,4,blanket); px(g,10,20,8,1,"#fff"); px(g,10,23,8,1,blanketD);
  px(g,12,21,4,2,"#fff"); px(g,13,21,2,1,blanketD);
  px(g,12,19,5,2,"#c9ccd4"); px(g,12,19,5,1,"#fff");
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:"#e8f4ff"});
  px(g,6+Q.x1,35+Q.d1,1,1,"#fff"); px(g,21+Q.x2,35+Q.d2,1,1,"#fff");
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL,muzzle:"#f2e8e8"});
  px(g,22,5+hb,3,3,maneL); px(g,22,5+hb,1,2,"#fff");
};

/* ---- ROYAL AEGIS — purple king's guard ---- */
D.stable_aegis = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#6a2a8a";
  const dk=shade(coat,-42), deep=shade(coat,-66), lite=shade(coat,36);
  const mane="#2a0a3a", maneL="#c08aff", blanket="#6a2a8a", blanketD="#2a0a3a", hoof="#1a0a1e", gold="#ffd93d";
  aura(g,hb,"rgba(160,80,220,0.26)","rgba(255,217,61,0.12)");
  spark(g,[3,14,gold],[28,8,"#fff"],[26,33,gold]);
  const sw=Sg(P,0,1);
  px(g,3+sw,21,3,6,coat); px(g,3+sw,21,3,1,lite); px(g,2+sw,19,4,3,mane); px(g,3+sw,25,2,2,gold);
  eqBody(g,{coat,dk,deep,lite,x0:4,x1:26,y0:20,y1:29});
  px(g,9,20,9,5,blanket); px(g,9,20,9,1,maneL); px(g,9,24,9,1,blanketD);
  px(g,9,20,1,5,gold); px(g,17,20,1,5,gold);
  px(g,12,21,3,3,gold); px(g,13,21,2,1,"#fff");
  px(g,12,19,5,2,"#3a2a4a"); px(g,12,19,5,1,"#8a7a9a");
  px(g,19,21,3,4,"#3a2a4a"); px(g,20,22,1,2,gold);
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:gold});
  px(g,18+Q.x1,30+Q.d1,3,2,maneL);
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL,muzzle:"#e8d0d0"});
  px(g,24,8+hb,4,2,gold); px(g,24,8+hb,4,1,"#fff2b0"); px(g,25,7+hb,2,2,"#ff3b3b");
  px(g,25,13+hb,5,1,gold);
};

/* ---- DAWN PEGASUS — winged dawn ---- */
D.pegasus = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#eef4ff";
  const dk=shade(coat,-30), deep=shade(coat,-54), lite="#ffffff";
  const mane="#d8a018", maneL="#ffe37a", hoof="#3a3a44";
  aura(g,hb,"rgba(255,240,200,0.28)","rgba(255,255,255,0.14)");
  spark(g,[3,12,maneL],[28,8,"#fff"],[26,33,"#fff"]);
  const f = P.moving ? (P.f & 3) : -1;
  // TORSO-rooted wing: the anchor pad sits on the BACK (x10-16, y17-21),
  // a clear 3px behind the withers/neck base (x20+). The pad is drawn BEFORE
  // the body so the body top covers its base = growing out of the torso,
  // never the neck. Feathers fan up-LEFT (toward the tail), away from neck.
  // Walk-cycle flap in the animation frames: M0 high/spread (upstroke),
  // M1 driving down, M2 swept flat against the back (downstroke/tucked),
  // M3 recovering up. Atk mantles high; rest folds flat; hurt droops.
  const raised = P.atk || (P.moving && f !== 2);
  if (raised) {
    // ---- raised fan: 6 separated primaries, middle longest, swept back ----
    const tips = P.atk ? [3,1,0,0,2,4]
      : [[4,2,1,1,3,5],[6,5,4,4,6,7],[5,4,3,3,5,6]][f === 3 ? 2 : f];
    const wide = (P.atk || f === 0) ? 1 : 0;
    for (let i = 0; i < 6; i++) {
      const fx = 3 + i * 2 + (wide && i > 3 ? 1 : 0) - (i < 2 ? 1 : 0);
      const ty = tips[i], by = 16, h = by - ty;
      if (h <= 0) continue;
      if (i > 0) px(g, fx - 1, ty + 1, 1, h - 1, "#5a7a9a"); // inter-feather shadow
      px(g, fx, ty, 2, h, "#ffffff");
      px(g, fx, ty, 1, h, "#eef4ff");                        // vane shading
      px(g, fx, ty, 2, 1, "#ffffff");                        // tip glint
      px(g, fx, ty + 1, 1, 1, "#8ab0d8");                    // tip corner mark
      px(g, fx, by - 1, 2, 1, "#8ab0d8");                     // base shadow
    }
    // alula tuft at the leading edge
    px(g, 11, 11, 3, 2, "#ffffff"); px(g, 11, 12, 3, 1, "#8ab0d8");
    px(g, 11, 11, 1, 2, "#a9c8e8");
  } else {
    // ---- folded sweep: feathers lying flat along the back, tips to tail ----
    const dr = P.hurt ? 1 : 0;
    px(g, 5, 15 + dr, 9, 1, "#ffffff"); px(g, 5, 16 + dr, 9, 1, "#8ab0d8");
    px(g, 5, 15 + dr, 1, 2, "#a9c8e8");
    px(g, 4, 17 + dr, 10, 1, "#ffffff"); px(g, 4, 18 + dr, 10, 1, "#7a9ac0");
    px(g, 4, 17 + dr, 1, 2, "#a9c8e8"); px(g, 4, 17 + dr, 10, 1, "#ffffff");
    px(g, 3, 19 + dr, 11, 1, "#eef4ff"); px(g, 3, 20 + dr, 11, 1, "#5a7a9a");
    px(g, 3, 19 + dr, 1, 2, "#8ab0d8");
    px(g, 11, 14, 3, 2, "#ffffff"); px(g, 11, 15, 3, 1, "#8ab0d8"); // folded wrist
  }
  // ---- coverts over the feather bases (same every frame: root never moves) ----
  for (let i = 0; i < 5; i++) {
    const cx = 8 + i * 2;
    px(g, cx, 14, 2, 3, "#ffffff"); px(g, cx, 14, 2, 1, "#ffffff");
    px(g, cx, 16, 2, 1, "#8ab0d8"); px(g, cx, 14, 1, 3, "#eef4ff");
  }
  for (let i = 0; i < 4; i++) {
    const cx = 10 + i * 2;
    px(g, cx, 16, 2, 2, "#dbe7f5"); px(g, cx, 16, 2, 1, "#ffffff");
    px(g, cx, 17, 2, 1, "#7a9ac0");
  }
  // ---- shoulder pad + leading-edge arm, pinned to the torso back ----
  px(g, 10, 18, 7, 3, "#ffffff"); px(g, 10, 18, 7, 1, "#ffffff");
  px(g, 10, 20, 7, 1, "#8ab0d8");
  px(g, 12, 17, 4, 2, "#7a90a8"); px(g, 12, 17, 4, 1, "#dbe7f5");
  px(g, 12, 19, 4, 1, maneL); // gold shoulder pin
  const sw=Sg(P,0,1);
  eqTail(g,sw,{coat,dk,lite,mane,maneL});
  eqBody(g,{coat,dk,deep,lite});
  px(g,10,20,8,4,"#fff2b0"); px(g,10,20,8,1,"#fff"); px(g,10,23,8,1,mane);
  px(g,12,19,5,2,"#8a7a5a"); px(g,12,19,5,1,"#d9c9a0");
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:"#fff2b0"});
  px(g,6+Q.x1,33+Q.d1,3,2,"#fff"); px(g,21+Q.x2,33+Q.d2,3,2,"#fff");
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL,muzzle:"#f2e4d0"});
};

/* ---- MOONHORN UNICORN — rose-maned guard ---- */
D.unicorn = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#fbf3ff";
  const dk=shade(coat,-28), deep=shade(coat,-50), lite="#ffffff";
  const mane="#e8a0c0", maneD="#b06088", gold="#d8a018", goldL="#ffe37a", hoof="#4a3a1a";
  aura(g,hb,"rgba(255,220,240,0.28)","rgba(255,255,255,0.14)");
  spark(g,[2,6,"#fff"],[29,8,"#fff"],[27,33,goldL]);
  const sw=Sg(P,0,1);
  px(g,3+sw,21,3,7,mane); px(g,3+sw,21,3,1,"#f7d0e0"); px(g,3+sw,27,2,2,maneD);
  eqBody(g,{coat,dk,deep,lite});
  px(g,13,24,3,3,goldL); px(g,14,25,1,1,coat); px(g,13,24,3,1,"#fff");
  px(g,10,20,8,4,"#f7d0e0"); px(g,10,20,8,1,"#fff"); px(g,10,23,8,1,maneD);
  px(g,12,19,5,2,"#8a7a8a"); px(g,12,19,5,1,"#fff");
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:gold});
  px(g,6+Q.x1,35+Q.d1,4,1,"#fff");
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL:"#f7d0e0",muzzle:"#f2e0d0"});
  px(g,27,3+hb,2,7,gold); px(g,27,3+hb,1,7,goldL); px(g,27,3+hb,2,1,"#fff");
  px(g,28,5+hb,1,2,maneD); px(g,28,8+hb,1,2,maneD);
  if(P.atk){ px(g,27,1+hb,2,2,"#fff"); }
};

/* ---- CINDER STEED — ember gallop ---- */
D.cinder_steed = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#a82e12";
  const dk=shade(coat,-42), deep=shade(coat,-70), lite=shade(coat,32);
  const ember="#ff7b2e", emberL="#ffd93d", hoof="#1a0e08";
  aura(g,hb,"rgba(255,120,40,0.28)","rgba(255,120,40,0.12)");
  spark(g,[4,20,ember],[28,12,"#fff"],[26,33,emberL]);
  const sw=Sg(P,0,1), fl=(P.f%2===0)?0:1;
  g.fillStyle="rgba(255,123,46,0.35)"; g.beginPath(); g.arc(4+sw,25,4,0,7); g.fill();
  px(g,3+sw,21,3,6,ember); px(g,3+sw,21,1,6,emberL); px(g,2+sw-fl,23,4,5,"#ff9d2e");
  px(g,3+sw,24,2,3,emberL); px(g,3+sw,24,1,2,"#fff"); px(g,2+sw,28,2,2,"#7a1f0e");
  eqBody(g,{coat,dk,deep,lite,belly:ember});
  px(g,9,23,2,2,ember); px(g,14,24,2,2,emberL); px(g,19,23,2,2,"#ff9d2e");
  px(g,9,23,1,1,"#fff");
  px(g,10,27,8,1,ember);
  px(g,10,20,8,4,"#3a1408"); px(g,10,20,8,1,ember); px(g,10,23,8,1,emberL);
  px(g,12,19,5,2,"#5a2a12"); px(g,12,19,5,1,emberL);
  eqLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:ember});
  px(g,6+Q.x1,32+Q.d1,3,1,emberL); px(g,21+Q.x2,32+Q.d2,3,1,emberL);
  px(g,19,14,3,11,ember); px(g,19,14,1,11,emberL); px(g,19,14,3,1,"#fff");
  px(g,18-fl,11,2,5,ember); px(g,18-fl,11,1,5,emberL); px(g,18-fl,11,2,1,"#fff");
  px(g,19-fl,8,2,3,emberL); px(g,19-fl,8,1,1,"#fff");
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane:ember,maneL:emberL,muzzle:"#3a1408"});
  px(g,25,11+hb,4,3,"#2a0e06"); px(g,26,12+hb,2,2,emberL);
  g.fillStyle="#7a1f0e"; g.fillRect(26,12+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(26,12+hb,1,1);
  px(g,30,19+hb,1,1,emberL);
};

/* ---- KELPIE — drowned horse demon ---- */
D.kelpie = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat="#22465a", dk="#0e2230", deep="#081420", lite="#4a7a92";
  const mane="#7ad9f0", maneD="#2a6a7a", weed="#3a6a2a", eye="#b0f4ff";
  aura(g,hb,"rgba(60,140,170,0.26)","rgba(140,220,240,0.14)");
  spark(g,[3,14,mane],[28,9,"#fff"],[27,33,mane]);
  const sw=Sg(P,0,1);
  px(g,3+sw,21,3,7,coat); px(g,3+sw,21,1,7,lite);
  px(g,2+sw,26,2,5,mane); px(g,2+sw,26,1,3,"#fff"); px(g,4+sw,28,1,3,maneD);
  px(g,5+sw,24,1,5,weed);
  eqBody(g,{coat,dk,deep,lite,sheen:true});
  px(g,9,23,8,1,mane); px(g,9,23,3,1,"#fff");
  px(g,14,25,2,2,dk);
  px(g,10,20,8,4,"#2a5a3a"); px(g,10,20,8,1,mane); px(g,10,23,8,1,"#142a1a");
  px(g,13,21,2,2,"#e8d9c0"); px(g,14,21,1,1,"#ff9dc9");
  px(g,12,19,5,2,"#4a3a2a"); px(g,12,19,5,1,"#8a7a6a");
  eqLegs(g,Q,{coat,dk,deep,lite,hoof:"#0a1a20",shoe:mane});
  px(g,6+Q.x1,34+Q.d1,5,1,mane);
  eqNeckHead(g,hb,{coat,dk,deep,lite,mane,maneL:"#d0f4ff",muzzle:"#c9b8a8",eye});
  for(let i=0;i<4;i++){ px(g,19+i*2,14,1,5,mane); px(g,19+i*2,14,1,2,"#fff"); }
  px(g,24,5+hb,2,4,maneD); px(g,27,5+hb,2,4,maneD);
  px(g,24,5+hb,2,1,mane); px(g,27,5+hb,2,1,mane);
  px(g,28,20+hb,1,3,weed);
  px(g,2,32,8,1,"rgba(122,217,240,0.5)"); px(g,20,33,8,1,"rgba(122,217,240,0.4)");
};

/* ---- GILDED STAG — antlered sunrise ---- */
D.gilded_stag = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#e8d090";
  const dk="#a8843e", deep="#6a4e1e", lite="#fff2c8", hoof="#4a3a22", gold="#f6d34e";
  aura(g,hb,"rgba(255,215,130,0.26)","rgba(255,240,200,0.14)");
  spark(g,[3,12,gold],[28,8,"#fff"],[26,33,gold]);
  const sw=Sg(P,0,1);
  px(g,4+sw,22,3,3,coat); px(g,4+sw,24,3,2,"#fff");
  stagBody(g,{coat,dk,deep,lite,spots:[[11,24],[15,25],[19,24]]});
  px(g,12,22,4,1,gold); px(g,15,24,3,1,gold); px(g,13,26,2,1,"#c9962e");
  px(g,10,23,5,3,"#fff2c8"); px(g,10,23,5,1,"#fff"); px(g,10,25,5,1,gold);
  stagLegs(g,Q,{coat,dk,deep,lite,hoof,shoe:gold,socks:true});
  stagNeckHead(g,hb,{coat,dk,deep,lite,muzzle:"#7a5a30"});
  antlers(g,{beam:dk,tip:lite,glow:gold});
  if(P.atk){ px(g,23,0,2,1,"#fff"); px(g,27,0,2,1,"#fff"); }
};

/* ---- UMBRAL STAG — voidhart ---- */
D.umbral_stag = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#2a3a4a";
  const dk=shade(coat,-28), deep=shade(coat,-52), lite=shade(coat,42);
  const glow="#8a7ae8", glowL="#e0d4ff", glowD="#2a2048";
  aura(g,hb,"rgba(130,130,250,0.30)","rgba(138,122,232,0.14)");
  spark(g,[3,16,glowL],[28,12,"#fff"],[26,33,glow]);
  const sw=Sg(P,0,1);
  px(g,4+sw,22,3,4,coat); px(g,4+sw,22,3,1,lite);
  px(g,3+sw,25,4,2,glow); px(g,3+sw,25,2,1,"#fff");
  px(g,2+sw,20,1,2,glow);
  stagBody(g,{coat,dk,deep,lite,spots:[[11,24],[16,25],[19,24]]});
  px(g,10,23,6,3,glowD); px(g,10,23,6,1,glow); px(g,10,25,6,1,deep);
  px(g,12,24,2,1,"#fff"); px(g,15,24,1,1,glowL);
  stagLegs(g,Q,{coat,dk,deep,lite,hoof:"#0a0a12",shoe:glow});
  px(g,8+Q.x1,32+Q.d1,2,1,glow); px(g,22+Q.x2,32+Q.d2,2,1,glow);
  stagNeckHead(g,hb,{coat,dk,deep,lite,muzzle:"#1a1426"});
  g.fillStyle=glowL; g.fillRect(26,10+hb,3,3);
  g.fillStyle="#0a0a12"; g.fillRect(27,11+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(26,10+hb,1,1);
  antlers(g,{beam:glowD,tip:glowL,glow:glow});
  px(g,23,4,1,2,"#ffd93d"); px(g,27,4,1,2,"#ffd93d");
};

/* ---- HELL HOUND — ash tracker ---- */
D.hell_hound = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const skin=(tint&&tint!=="#ffffff")?tint:"#5a0a0a";
  const dk=shade(skin,-36), deep="#1c0303", lite=shade(skin,36);
  const ember="#ff5a2a", emberL="#ffd93d";
  aura(g,hb,"rgba(255,80,40,0.26)","rgba(255,80,40,0.12)");
  spark(g,[3,18,ember],[28,10,"#fff"],[26,33,emberL]);
  const sw=Sg(P,0,1);
  // tail curling up with ember tip
  px(g,4+sw,24,3,4,dk); px(g,3+sw,21,3,3,dk); px(g,3+sw,20,3,2,ember); px(g,3+sw,20,2,1,emberL);
  houndBody(g,{skin,dk,deep,lite,hackles:"#7a1f0e",ribs:true});
  // war-paint + ember back stripes
  px(g,10,22,2,3,ember); px(g,10,22,2,1,emberL); px(g,16,22,2,3,ember); px(g,22,22,2,3,ember);
  px(g,10,24,6,3,"#2a0505"); px(g,10,24,6,1,ember); px(g,12,23,4,2,"#3a0a0a");
  houndLegs(g,Q,{skin,dk,deep,lite,pad:"#0c0202"});
  // spiked collar + chain
  px(g,22,21+hb,6,3,"#3a3a42"); px(g,22,21+hb,6,1,"#9a9aaa");
  px(g,23,20+hb,1,2,"#fff"); px(g,26,20+hb,1,2,"#fff");
  houndHead(g,hb,{skin,dk,deep,lite,snout:skin,eye:emberL});
  if(P.atk){ px(g,28,22+hb,4,2,ember); px(g,29,22+hb,2,1,emberL); }
};

/* ---- GORE HOUND — pit bruiser ---- */
D.gore_hound = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const skin=(tint&&tint!=="#ffffff")?tint:"#8a0a1a";
  const dk=shade(skin,-42), deep="#2e0408", lite=shade(skin,30);
  const bone="#e8e0d0", blood="#ff2a4a", gold="#ffe14d";
  aura(g,hb,"rgba(200,40,60,0.26)","rgba(200,40,60,0.12)");
  spark(g,[3,18,blood],[28,10,"#fff"],[26,33,gold]);
  const sw=Sg(P,0,1);
  // docked scarred tail
  px(g,4+sw,24,4,3,dk); px(g,4+sw,24,4,1,blood); px(g,3+sw,23,2,2,bone);
  // massive bruiser torso + exposed ribs + war saddle
  px(g,4,23,22,7,skin);
  px(g,4,23,22,1,lite); px(g,4,29,22,1,dk);
  px(g,4,23,2,7,deep); px(g,24,23,2,7,deep);
  px(g,8,25,2,4,bone); px(g,11,25,2,4,bone); px(g,14,25,2,4,bone);
  px(g,8,24,1,4,"#fff");
  px(g,10,24,6,3,"#3a0408"); px(g,10,24,6,1,blood); px(g,11,25,2,2,gold);
  px(g,12,23,4,2,"#2a0408");
  for(let i=0;i<3;i++){ px(g,17+i*3,22,2,2,deep); px(g,17+i*3,22,2,1,blood); } // back spikes
  houndLegs(g,Q,{skin,dk,deep,lite,pad:deep});
  // heavy jowls + bone brow + pit collar
  houndHead(g,hb,{skin,dk,deep,lite,snout:skin,eye:gold,tongue:blood});
  px(g,23,14+hb,3,3,bone); px(g,27,14+hb,3,3,bone); // brow plates
  px(g,23,14+hb,3,1,"#fff"); px(g,27,14+hb,3,1,"#fff");
  px(g,23,21+hb,6,2,"#5a0a12");
  if(P.atk){ px(g,28,22+hb,4,2,blood); }
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="HORSE2|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
    let hit=null; try{ hit=cache.get(ck); }catch(e){}
    if(hit) return hit;
    const c=cv(); const g2=c.getContext("2d"); g2.imageSmoothingEnabled=false;
    try{g2.setTransform((window.__ACTOR_SS||2),0,0,(window.__ACTOR_SS||2),0,0);}catch(__eSS){}g2.clearRect(0,0,32,40);
    g2.fillStyle="rgba(0,0,0,0.3)"; g2.beginPath(); g2.ellipse(16,37,9,3,0,0,7); g2.fill();
    try{ D[kind](g2,tint||"#fff",P); }catch(e){}
    let out=c; try{ out=window.Sprites.genderFX(c,gen); }catch(e){}
    try{ cache.set(ck,out); if(cache.size>700) cache.delete(cache.keys().next().value); }catch(e){}
    return out;
  }
  return prev.call(this,kind,tint,seed,gear,app,gen,ph);
};
})();
