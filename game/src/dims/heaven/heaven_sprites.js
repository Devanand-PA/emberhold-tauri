/* Heaven sprites — angels + celestials at goddess-of-dawn density.
 * Loads AFTER heaven_mobs.js. Pattern mirrors hell_sprites.js:
 * D[kind](g,tint,P) painters + actor wrapper with pose-bucket cache.
 * Goddess bar: ~90-110 rects, layered robes/wings/halos, gold + dawn palette.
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
function wings(g,P,hb,feather,featherD,span){
  const flap = P.atk ? 2 : (P.moving ? (P.f % 2) : 0);
  const L = span || 9;
  // left wing: 3 feather layers + coverts
  px(g, 2-flap, 12+hb, L, 4, feather); px(g, 2-flap, 12+hb, L, 1, "#ffffff");
  px(g, 1-flap, 16+hb, L+1, 4, feather); px(g, 1-flap, 19+hb, L+1, 1, featherD);
  px(g, 0-flap, 20+hb, L, 5, featherD); px(g, 1-flap, 20+hb, 2, 5, feather);
  px(g, 2-flap, 24+hb, 3, 2, feather); px(g, 5-flap, 24+hb, 2, 3, feather);
  // right wing mirrored
  px(g, 32-L+flap-9+7, 12+hb, L, 4, feather); px(g, 32-L+flap-9+7, 12+hb, L, 1, "#ffffff");
  px(g, 31-L-1+flap-8+8, 16+hb, L+1, 4, feather); px(g, 31-L-1+flap-8+8, 19+hb, L+1, 1, featherD);
  px(g, 32-L+flap-9+7, 20+hb, L, 5, featherD); px(g, 29-L+flap+9, 20+hb, 2, 5, feather);
}
// DAWN ANGEL — gold + white plate-robe, big halo, dawn wings (civilian standard)
D.dawn_angel = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const robe="#f7f3ea", robeD="#d8cfc0", robeDD="#b8ab98", gold="#d8a018", goldL="#f6d34e", goldD="#8a6410";
  const skin="#f6d3b3", skinD="#e0a878", hair="#f0c94e", hairD="#c9962e", hairL="#ffe9a0";
  g.fillStyle="rgba(255,230,160,0.20)"; g.beginPath(); g.ellipse(16,20+hb,12,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(16,38,8,2,0,0,7); g.fill();
  wings(g,P,hb,"#fffdf6","#e8ddc8",9);
  px(g,9,0,6,1,goldD); px(g,18,0,5,1,goldD); px(g,10,0,4,1,goldL); px(g,19,0,3,1,goldL);
  px(g,8,1,1,2,goldD); px(g,23,1,1,2,goldD); px(g,8,3,24,1,goldL);
  // legs + sandals
  px(g,12+A.lx,30+A.ld,3,6,skin); px(g,17+A.rx,30+A.rd,3,6,skin);
  px(g,12+A.lx,35+A.ld,3,2,"#8a5a33"); px(g,17+A.rx,35+A.rd,3,2,"#8a5a33");
  // robe skirt + gold hem + folds
  px(g,9,24,14,11,robe); px(g,9,24,1,11,robeD); px(g,22,24,1,11,robeD);
  px(g,9,24,14,1,"#fff"); px(g,9,33,14,2,gold); px(g,9,33,14,1,goldL); px(g,9,34,14,1,goldD);
  px(g,12,25,1,8,robeD); px(g,15,25,1,8,robeDD); px(g,19,25,1,8,robeD);
  px(g,11,28,3,1,robeD); px(g,17,29,3,1,robeD);
  // torso cuirass + sash
  px(g,11,15,10,10,robe); px(g,11,15,1,10,robeD); px(g,20,15,1,10,robeD);
  px(g,12,16,8,4,gold); px(g,12,16,8,1,goldL); px(g,12,19,8,1,goldD);
  px(g,14,20,1,4,goldD); px(g,17,20,1,4,goldD); px(g,13,18,6,1,"#fff");
  px(g,11,21,10,2,"#2a4ad0"); px(g,11,21,10,1,"#7a9bff");
  // arms: sleeves -> bracers -> hands
  px(g,7+A.lax,16+A.la,4,4,skin); px(g,21+A.rax,16+A.ra,4,4,skin);
  px(g,6+A.lax,19+A.la,4,3,gold); px(g,6+A.lax,19+A.la,4,1,goldL);
  px(g,22+A.rax,19+A.ra,4,3,gold); px(g,22+A.rax,19+A.ra,4,1,goldL);
  px(g,5+A.lax,22+A.la,3,7,robe); px(g,5+A.lax,22+A.la,1,7,robeD);
  px(g,24+A.rax,22+A.ra,3,7,robe); px(g,26+A.rax,22+A.ra,1,7,robeD);
  px(g,5+A.lax,29+A.la,3,3,skin); px(g,24+A.rax,29+A.ra,3,3,skin);
  // spear of dawn in right hand
  px(g,26+A.rax,10+A.ra,1,22,"#8a6410"); px(g,26+A.rax,10+A.ra,1,3,goldL);
  px(g,24+A.rax,6+A.ra,5,5,goldL); px(g,25+A.rax,7+A.ra,3,3,"#fff");
  // head + hair + circlet
  px(g,11,6,10,8,skin); px(g,11,12,10,1,skinD); px(g,11,6,10,1,hairL);
  px(g,9,5,14,3,hair); px(g,9,5,2,9,hair); px(g,21,5,2,9,hair);
  px(g,9,5,14,1,hairL); px(g,9,12,2,2,hairD); px(g,21,12,2,2,hairD);
  px(g,11,4,10,2,gold); px(g,11,4,10,1,goldL); px(g,15,4,2,2,"#fff");
  px(g,12,9,3,2,"#3a2a1a"); px(g,17,9,3,2,"#3a2a1a");
  px(g,12,9,1,1,"#fff"); px(g,17,9,1,1,"#fff");
  px(g,14,12,3,1,"#c98a6a");
  px(g,10,2,2,2,goldL); px(g,20,2,2,2,"#fff");
};
// CHOIR ANGEL — flowing mint-white choir robe, songbook, soft blue wings
D.choir_angel = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const robe="#eef6f2", robeD="#c4d4cc", gold="#d8a018", goldL="#f6d34e", skin="#f6d3b3", skinD="#e0a878", hair="#e8e0d0", hairD="#b8ab98";
  g.fillStyle="rgba(180,240,255,0.18)"; g.beginPath(); g.ellipse(16,20+hb,11,13,0,0,7); g.fill();
  wings(g,P,hb,"#e8f6ff","#b8d4e8",8);
  px(g,10,0,12,1,gold); px(g,10,0,12,1,goldL);
  px(g,12+A.lx,30+A.ld,3,6,skin); px(g,17+A.rx,30+A.rd,3,6,skin);
  px(g,9,23,14,12,robe); px(g,9,23,14,1,"#fff"); px(g,9,33,14,2,gold);
  px(g,12,24,1,9,robeD); px(g,16,24,1,9,robeD); px(g,20,24,1,9,robeD);
  px(g,11,15,10,9,robe); px(g,13,16,6,3,gold); px(g,13,19,6,1,goldL);
  px(g,7+A.lax,17+A.la,4,3,skin); px(g,21+A.rax,17+A.ra,4,3,skin);
  px(g,6+A.lax,20+A.la,3,8,robe); px(g,23+A.rax,20+A.ra,3,8,robe);
  // open songbook held front
  px(g,11+A.hx,22,10,6,"#7a5a33"); px(g,12+A.hx,22,8,6,"#fff8ea");
  px(g,12+A.hx,23,8,1,"#888"); px(g,12+A.hx,25,8,1,"#888"); px(g,16+A.hx,22,1,6,"#7a5a33");
  px(g,11,6,10,8,skin); px(g,9,4,14,4,hair); px(g,9,6,2,9,hair); px(g,21,6,2,9,hair);
  px(g,11,4,10,1,goldL); px(g,12,9,3,2,"#3a2a1a"); px(g,17,9,3,2,"#3a2a1a");
  // floating notes
  px(g,5,8,2,2,goldL); px(g,25,6,2,2,goldL); px(g,27,11,1,2,goldL);
};
// SERAPH GUARD — heavy gold plate, tower shield, 6-wing hint (2 big + 2 small)
D.seraph_guard = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const plate="#f2e2a0", plateD="#b89a4a", plateDD="#7a6410", gold="#d8a018", goldL="#f6d34e", skin="#e8b893", skinD="#c98a6a";
  g.fillStyle="rgba(255,220,120,0.22)"; g.beginPath(); g.ellipse(16,20+hb,13,14,0,0,7); g.fill();
  wings(g,P,hb,"#fff2c0","#d8b860",10);
  // small upper wings
  px(g,6,8+hb,5,3,"#fffdf6"); px(g,21,8+hb,5,3,"#fffdf6");
  px(g,9,0,14,1,plateDD); px(g,10,0,12,1,goldL);
  px(g,11+A.lx,29+A.ld,4,6,plateD); px(g,17+A.rx,29+A.rd,4,6,plateD);
  px(g,10+A.lx,34+A.ld,6,2,"#4a3a1a"); px(g,16+A.rx,34+A.rd,6,2,"#4a3a1a");
  px(g,9,23,14,7,plate); px(g,9,23,14,1,goldL); px(g,9,28,14,2,plateD);
  px(g,12,24,1,5,plateDD); px(g,15,24,1,5,plateDD); px(g,19,24,1,5,plateDD);
  px(g,10,15,12,9,plate); px(g,10,15,12,2,goldL); px(g,10,22,12,2,plateD);
  px(g,13,17,6,4,plateD); px(g,14,18,4,2,"#fff");
  px(g,10,15,2,9,plateDD); px(g,20,15,2,9,plateDD);
  px(g,6+A.lax,17+A.la,5,4,skin); px(g,21+A.rax,17+A.ra,5,4,skin);
  px(g,5+A.lax,21+A.la,4,4,plate); px(g,23+A.rax,21+A.ra,4,4,plate);
  // tower shield left
  px(g,1+A.lax,18+A.la,5,14,gold); px(g,2+A.lax,19+A.la,3,12,plate); px(g,2+A.lax,19+A.la,3,2,goldL);
  px(g,2+A.lax,24+A.la,3,2,"#2a4ad0");
  // sword right
  px(g,25+A.rax,8+A.ra,2,14,"#d8e8f0"); px(g,25+A.rax,8+A.ra,1,14,"#fff");
  px(g,24+A.rax,22+A.ra,4,2,gold); px(g,25+A.rax,24+A.ra,2,4,"#4a3a1a");
  px(g,10,6,12,8,skin); px(g,10,4,12,4,plate); px(g,10,4,12,1,goldL);
  px(g,12,5,3,1,plateDD); px(g,17,5,3,1,plateDD);
  px(g,13,9,3,3,"#1a2a4a"); px(g,18,9,2,2,"#1a2a4a");
  px(g,13,9,1,1,"#fff");
};
// SCROLL ANGEL — scholar: teal-trimmed robe, scroll case, spectacles
D.scroll_angel = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const robe="#f2eee4", robeD="#c9c2b2", trim="#2a8a8a", gold="#d8a018", skin="#f6d3b3";
  wings(g,P,hb,"#f4f0e8","#c9c2b2",7);
  px(g,12,30,3,6,skin); px(g,17,30,3,6,skin);
  px(g,9,23,14,8,robe); px(g,9,30,14,2,trim); px(g,12,24,1,6,robeD); px(g,19,24,1,6,robeD);
  px(g,11,15,10,9,robe); px(g,11,15,10,1,trim); px(g,11,20,10,2,gold);
  px(g,7+A.lax,17+A.la,4,3,skin); px(g,21+A.rax,17+A.ra,4,3,skin);
  px(g,6+A.lax,20+A.la,3,7,robe); px(g,23+A.rax,20+A.ra,3,7,robe);
  px(g,22+A.rax,26+A.ra,4,5,"#e8dcc0"); px(g,22+A.rax,26+A.ra,4,1,"#8a7a5a"); px(g,22+A.rax,30+A.ra,4,1,"#8a7a5a");
  px(g,11,6,10,8,skin); px(g,9,5,14,3,"#8a7a5a"); px(g,12,9,4,3,"#222"); px(g,18,9,2,1,"#222");
  px(g,12,9,4,1,"#fff"); px(g,10,9,2,1,"#888"); px(g,20,9,2,1,"#888");
  px(g,13,1,6,1,gold);
};
D.halo_finch = (g,t,ph)=>{
  const P=window.Anim.normP(ph);
  // wingbeats snap to whole pixels so the beat reads at 32px scale.
  const W2=Math.round(window.Anim.flap(P)*4);
  const y="#ffe9a0", yD="#e8b83e", eye="#222";
  px(g,12,6,8,2,"#f6d34e"); px(g,13,5,6,1,"#fff");
  // layered wings: covert + 2 feather rows with dark trailing edge
  px(g,3-W2,16,7,3,"#fff"); px(g,3-W2,19,7,3,"#f2ecdc"); px(g,3-W2,21,7,1,"#d8ccb0");
  px(g,3-W2,22,2,3,"#f2ecdc"); px(g,6-W2,22,2,3,"#e8e0cc"); px(g,9-W2,22,1,2,"#d8ccb0");
  px(g,22+W2,16,7,3,"#fff"); px(g,22+W2,19,7,3,"#f2ecdc"); px(g,22+W2,21,7,1,"#d8ccb0");
  px(g,22+W2,22,2,3,"#f2ecdc"); px(g,25+W2,22,2,3,"#e8e0cc"); px(g,28+W2,22,1,2,"#d8ccb0");
  px(g,14,29,4,4,yD);
  px(g,11,18,10,12,y); px(g,11,18,10,2,"#fff"); px(g,11,28,10,2,yD);
  px(g,14,20,4,8,"#fff8ea");
  px(g,13,21,2,2,eye); px(g,17,21,2,2,eye);
  px(g,15,23,2,2,"#e08a2e");
  px(g,13,30,2,2,"#c9962e"); px(g,17,30,2,2,"#c9962e");
};
const prev = window.Sprites.actor;
const cache = new Map();
try { (window.__spriteCacheResets = window.__spriteCacheResets || []).push(()=>cache.clear()); } catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if (D[kind]){
    gen = (gen==="male"||gen==="female")?gen:"";
    let P=null, bk="";
    try { if (window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph);} else P=window.Anim.normP(null); } } catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck=kind+"|"+(tint||"#fff")+"|"+gen+bk;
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
