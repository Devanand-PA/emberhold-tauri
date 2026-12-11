/* src/sprites/sprite_goddess_parity15c.js — GODDESS-BAR PARITY batch C (5/15).
 * Loaded AFTER parity15b. Same goddess bar.
 * Kinds: gnoll, khepri_beetle, orchard_wisp.
 */
(function(){
"use strict";
function px(g,x,y,w,h,c){ g.fillStyle=c; g.fillRect(x,y,w,h); }
function shade(hex,amt){
  const n=parseInt(String(hex).slice(1),16); if(isNaN(n)) return hex;
  let r=(n>>16)+amt, gg=((n>>8)&255)+amt, b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r)); gg=Math.max(0,Math.min(255,gg)); b=Math.max(0,Math.min(255,b));
  return "#"+((r<<16)|(gg<<8)|b).toString(16).padStart(6,"0");
}
function cv(){ const c=document.createElement("canvas"); c.width=32*(window.__ACTOR_SS||2); c.height=40*(window.__ACTOR_SS||2); return c; }
const D = {};
function aura(g,hb,c1,c2){
  g.fillStyle=c1; g.beginPath(); g.ellipse(16,22+hb,13,15,0,0,7); g.fill();
  g.fillStyle=c2; g.beginPath(); g.ellipse(16,24+hb,8,11,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.28)"; g.beginPath(); g.ellipse(16,38,8,2,0,0,7); g.fill();
}
function sparks(g,cols){
  px(g,3,20,1,1,cols[0]); px(g,28,18,1,1,"#fff");
  px(g,26,33,1,1,cols[0]); px(g,5,32,1,1,"#fff");
  if(cols[1]){ px(g,6,6,1,1,cols[1]); px(g,25,5,1,1,cols[1]); }
}
function P_of(ph){ try{ return window.Anim.normP(ph); }catch(e){ return {f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; } }
function A_of(P){ try{ return window.Anim.limb(P); }catch(e){ return {lx:0,rx:0,ld:0,rd:0,lax:0,rax:0,la:0,ra:0,hx:0}; } }
function Hb_of(P){ try{ return window.Anim.hbob(P); }catch(e){ return 0; } }
function gface(g,hx,hb,skin,skinD,iris,brow,blush,mouth,smileW){
  px(g,11+hx,8+hb,10,7,skin);
  px(g,11+hx,8+hb,1,6,skinD); px(g,20+hx,8+hb,1,6,skinD);
  px(g,11+hx,8+hb,10,1,"#fff8ea");
  px(g,12+hx,13+hb,2,1,blush); px(g,18+hx,13+hb,2,1,blush);
  px(g,12+hx,10+hb,3,1,"#3a2018"); px(g,18+hx,10+hb,3,1,"#3a2018");
  px(g,12+hx,11+hb,3,2,iris); px(g,18+hx,11+hb,3,2,iris);
  px(g,12+hx,11+hb,3,1,"#ffffff");
  px(g,13+hx,11+hb,1,1,"#2a1808"); px(g,19+hx,11+hb,1,1,"#2a1808");
  px(g,12+hx,12+hb,1,1,"#fff"); px(g,18+hx,12+hb,1,1,"#fff");
  px(g,12+hx,9+hb,3,1,brow); px(g,18+hx,9+hb,3,1,brow);
  px(g,15+hx,14+hb,(smileW||3),1,mouth);
}

/* ============ 11. GNOLL — laughing hyena hunter (goddess bar) ============ */
D.gnoll = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const fur=tint||"#9a7a4a", dk="#5a3a22", lite="#d8b878", cream="#efe0c0";
  aura(g,hb,"rgba(216,184,120,0.20)","rgba(255,240,200,0.12)");
  sparks(g,[lite,"#fff"]);
  // legs: digitigrade + claws
  px(g,10+A.lx,29+A.ld,4,6,fur); px(g,18+A.rx,29+A.rd,4,6,fur);
  px(g,10+A.lx,29+A.ld,1,6,lite); px(g,21+A.rx,29+A.rd,1,6,dk);
  px(g,9+A.lx,34+A.ld,6,2,dk); px(g,17+A.rx,34+A.rd,6,2,dk);
  px(g,9+A.lx,34+A.ld,2,1,cream);
  // torso: spotted hide + mane + bone necklace
  px(g,9,20,14,11,fur); px(g,9,20,14,2,lite); px(g,9,29,14,2,dk);
  px(g,9,20,2,11,dk); px(g,21,20,2,11,dk);
  px(g,12,22,2,2,dk); px(g,16,23,2,2,dk); px(g,19,22,2,2,dk); px(g,13,26,2,2,dk); px(g,18,27,2,2,dk);
  px(g,12,20,8,3,dk); px(g,13,20,6,1,"#7a5a33");
  px(g,13,24,6,2,cream); px(g,14,24,1,1,dk); px(g,17,24,1,1,dk);
  // arms: left buckler, right bone spear (raises on atk)
  px(g,5+A.lax,21+A.la,4,6,fur); px(g,23+A.rax,21+A.ra,4,6,fur);
  px(g,5+A.lax,21+A.la,1,6,lite);
  px(g,3+A.lax,24+A.la,4,7,"#6b4226"); px(g,3+A.lax,24+A.la,4,1,"#a97648");
  px(g,4+A.lax,26+A.la,2,3,cream);
  const sw=P.atk?-6:0;
  px(g,25+A.rax,8+A.ra+sw,2,16,"#6b4226"); px(g,25+A.rax,8+A.ra+sw,1,16,"#a97648");
  px(g,24+A.rax,5+A.ra+sw,4,4,"#e8e0d0"); px(g,24+A.rax,5+A.ra+sw,4,1,"#fff");
  // hyena head: muzzle + spotted cheeks + laughing grin (goddess eyes, beast snout)
  px(g,10+A.hx,8+hb,12,9,fur);
  px(g,10+A.hx,8+hb,12,2,lite); px(g,10+A.hx,15+hb,12,2,cream);
  px(g,10+A.hx,8+hb,2,9,dk); px(g,20+A.hx,8+hb,2,9,dk);
  px(g,12+A.hx,11+hb,3,1,"#3a2018"); px(g,17+A.hx,11+hb,3,1,"#3a2018");
  px(g,12+A.hx,12+hb,3,2,"#5a3a10"); px(g,17+A.hx,12+hb,3,2,"#5a3a10");
  px(g,12+A.hx,12+hb,1,1,"#fff"); px(g,17+A.hx,12+hb,1,1,"#fff");
  px(g,13+A.hx,13+hb,1,2,"#111"); px(g,18+A.hx,13+hb,1,2,"#111");
  px(g,14+A.hx,14+hb,4,1,"#2a1a0a");
  px(g,13+A.hx,15+hb,6,2,"#4a1a1a"); px(g,14+A.hx,15+hb,1,2,"#fff"); px(g,17+A.hx,15+hb,1,2,"#fff");
  px(g,11+A.hx,13+hb,1,1,"#f0a090"); px(g,20+A.hx,13+hb,1,1,"#f0a090");
  // ears: round + tufts + notch
  px(g,8+A.hx,5+hb,4,5,fur); px(g,8+A.hx,5+hb,4,1,lite); px(g,9+A.hx,6+hb,2,3,dk);
  px(g,20+A.hx,5+hb,4,5,fur); px(g,20+A.hx,5+hb,4,1,lite); px(g,21+A.hx,6+hb,2,3,dk);
  // mane mohawk
  px(g,14+A.hx,3+hb,4,3,dk); px(g,15+A.hx,2+hb,2,2,"#7a5a33");
};

/* ============ 12. KHEPRI BEETLE — dawn-roller scarab (goddess bar) ============ */
D.khepri_beetle = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const shell=tint||"#5a3a8a", dk="#2a1a4a", lite="#9a7ae0", gold="#d8a018", goldL="#f6d34e";
  aura(g,hb,"rgba(154,122,224,0.22)","rgba(246,211,78,0.14)");
  sparks(g,[goldL,lite]);
  // six legs: jointed chitin
  px(g,6+A.lx,26+A.ld,3,5,dk); px(g,23+A.rx,26+A.rd,3,5,dk);
  px(g,7,29,3,4,dk); px(g,22,29,3,4,dk);
  px(g,5,24,3,3,dk); px(g,24,24,3,3,dk);
  px(g,6,24,1,3,lite); px(g,26,24,1,3,lite);
  // wing cases: violet elytra + gold suture + hieroglyph marks
  px(g,8,20,16,12,shell);
  px(g,8,20,16,2,lite); px(g,8,30,16,2,dk);
  px(g,8,20,2,12,dk); px(g,22,20,2,12,dk);
  px(g,15,20,2,12,gold); px(g,15,20,2,1,goldL);
  px(g,10,22,3,3,"#3a2a6a"); px(g,19,22,3,3,"#3a2a6a");
  px(g,10,26,3,2,lite); px(g,19,26,3,2,lite);
  px(g,11,23,1,1,goldL); px(g,20,23,1,1,goldL);
  // membranous flight wings hint
  const flap=P.atk?2:(P.moving?(P.f%2):0);
  px(g,5-flap,18,4,4,"#d9d4ff"); px(g,23+flap,18,4,4,"#d9d4ff");
  // head: broad + mandibles + goddess-layout jewel eyes
  px(g,11+A.hx,10+hb,10,8,shell);
  px(g,11+A.hx,10+hb,10,2,lite); px(g,11+A.hx,16+hb,10,2,dk);
  px(g,12+A.hx,12+hb,3,3,goldL); px(g,17+A.hx,12+hb,3,3,goldL);
  px(g,13+A.hx,13+hb,1,2,"#2a1a0a"); px(g,18+A.hx,13+hb,1,2,"#2a1a0a");
  px(g,12+A.hx,12+hb,1,1,"#fff"); px(g,17+A.hx,12+hb,1,1,"#fff");
  px(g,13+A.hx,11+hb,1,1,dk); px(g,18+A.hx,11+hb,1,1,dk);
  px(g,12+A.hx,16+hb,2,2,dk); px(g,18+A.hx,16+hb,2,2,dk);
  px(g,14+A.hx,17+hb,4,1,dk);
  // horn + SUN DISC (signature: rolls the morning sun)
  px(g,14+A.hx,6+hb,4,5,dk); px(g,14+A.hx,6+hb,4,1,lite);
  px(g,12+A.hx,0+hb,8,6,gold); px(g,12+A.hx,0+hb,8,1,goldL); px(g,12+A.hx,5+hb,8,1,"#8a6410");
  px(g,14+A.hx,2+hb,4,2,"#fff2b0"); px(g,15+A.hx,2+hb,2,1,"#fff");
  px(g,10+A.hx,2+hb,2,2,gold); px(g,20+A.hx,2+hb,2,2,gold);
};

/* ============ 13. ORCHARD WISP — apple-blossom flame (goddess bar) ============ */
D.orchard_wisp = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const body=tint||"#c8ffb0", dk="#4a8a4d", lite="#eaffea", core="#6ad98a";
  const petal="#ffd9e8", gold="#f6d34e";
  aura(g,hb,"rgba(200,255,176,0.24)","rgba(255,217,232,0.16)");
  sparks(g,["#fff",petal]);
  // floating: no legs — trailing blossom tail + glow
  const fl=(P.moving?(P.f%2?1:-1):0);
  px(g,10,30+fl,12,4,body); px(g,10,30+fl,12,1,"#fff"); px(g,12,32+fl,8,2,core);
  px(g,8,28+fl,3,3,petal); px(g,21,28+fl,3,3,petal);
  px(g,9,29+fl,2,1,"#fff");
  // kimono-petal body: layered blossom robes ride the glide
  const gl=P.moving?[0,1,0,-1][P.f&3]:0;
  px(g,9+gl,20,14,11,body);
  px(g,9+gl,20,14,2,"#fff"); px(g,9+gl,29,14,2,dk);
  px(g,9+gl,20,2,11,dk); px(g,21+gl,20,2,11,dk);
  px(g,11+gl,22,10,7,core); px(g,12+gl,23,8,5,lite);
  px(g,13+gl,24,6,2,"#fff"); px(g,15+gl,25,2,2,core);
  px(g,11+gl,27,3,2,petal); px(g,18+gl,27,3,2,petal);
  // leaf arms: vines -> blossom hands
  px(g,5+A.lax,21+A.la,4,4,dk); px(g,23+A.rax,21+A.ra,4,4,dk);
  px(g,5+A.lax,21+A.la,4,1,core);
  px(g,4+A.lax,24+A.la,3,4,petal); px(g,4+A.lax,24+A.la,3,1,"#fff");
  px(g,25+A.rax,24+A.ra,3,4,petal); px(g,25+A.rax,24+A.ra,3,1,"#fff");
  // face: bright wisp eyes + blush + smile (goddess layout, ghost palette)
  px(g,11+A.hx,9+hb,10,8,lite);
  px(g,11+A.hx,9+hb,10,1,"#fff");
  px(g,12+A.hx,11+hb,3,3,"#123a24"); px(g,17+A.hx,11+hb,3,3,"#123a24");
  px(g,13+A.hx,12+hb,1,2,"#6ad98a"); px(g,18+A.hx,12+hb,1,2,"#6ad98a");
  px(g,12+A.hx,11+hb,1,1,"#fff"); px(g,17+A.hx,11+hb,1,1,"#fff");
  px(g,12+A.hx,10+hb,3,1,"#4a8a4d"); px(g,17+A.hx,10+hb,3,1,"#4a8a4d");
  px(g,12+A.hx,14+hb,2,1,"#f0a090"); px(g,18+A.hx,14+hb,2,1,"#f0a090");
  px(g,15+A.hx,15+hb,2,1,"#4a8a4d");
  // APPLE-BLOSSOM CROWN: white-pink petals + gold heart + leaves
  px(g,10+A.hx,3+hb,12,4,"#fff"); px(g,10+A.hx,3+hb,12,1,petal);
  px(g,8+A.hx,4+hb,3,3,petal); px(g,21+A.hx,4+hb,3,3,petal);
  px(g,12+A.hx,1+hb,8,2,petal); px(g,14+A.hx,2+hb,4,2,gold); px(g,15+A.hx,2+hb,2,1,"#fff");
  px(g,9+A.hx,6+hb,2,2,dk); px(g,21+A.hx,6+hb,2,2,dk);
  // halo ringlet of petals
  px(g,9+A.hx,0+hb,14,1,gold); px(g,10+A.hx,0+hb,3,1,"#fff");
};


const prev = window.Sprites.actor;
const cache = new Map();
try { (window.__spriteCacheResets = window.__spriteCacheResets || []).push(()=>cache.clear()); } catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if (D[kind]){
    gen = (gen==="male"||gen==="female")?gen:"";
    let P=null, bk="";
    try { if (window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph);} else P=window.Anim.normP(null); } } catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="PC|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
    let hit=null; try{ hit=cache.get(ck); }catch(e){}
    if(hit) return hit;
    const c=cv(); const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    try{g.setTransform((window.__ACTOR_SS||2),0,0,(window.__ACTOR_SS||2),0,0);}catch(__eSS){}g.clearRect(0,0,32,40);
    g.fillStyle="rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(16,37,9,3,0,0,7); g.fill();
    try{ D[kind](g,tint||"#fff",P); }catch(e){}
    let out=c;
    try{ out=window.Sprites.genderFX(c,gen); }catch(e){}
    try{ cache.set(ck,out); if(cache.size>700) cache.delete(cache.keys().next().value); }catch(e){}
    return out;
  }
  return prev.call(this,kind,tint,seed,gear,app,gen,ph);
};
})();
