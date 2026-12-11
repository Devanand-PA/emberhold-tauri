/* src/sprites/sprite_boss_proportion_fix.js — REALISTIC PROPORTIONS PASS (14 bosses).
 * Loaded BEFORE sprite_boss_hd14.js + sprite_ink_outline.js (shadowed by HD14
 * for the overlapping 14, inked by the outline pass either way).
 *
 * Problem: the 14 bosses below were painted chibi — heads 10-13px tall on
 * legs 4-6px tall (legs SMALLER than the head). The player rig (human race
 * in sprites.js, 32x48 box) is head ~10px / torso ~16px / legs ~15px.
 *
 * Fix: every painter below rebuilds its boss on ONE shared realistic
 * skeleton inside the same 32x40 box (so BOSS_SCALE hitboxes in
 * src/core/config.js + bossVisualScale in game.js keep fitting — no hitbox
 * change needed; visuals and collision boxes are unchanged in extent):
 *   crown/regalia y0-6 | head y6-14 (8h) | neck y14-16 | torso y15-27 (12h)
 *   legs y27-36 (9-10h) | feet y36-38.  Legs+feet (11-12) > head (8).
 * SLIM BY DEFAULT: every painter below is authored thin — heads 8px wide,
 * torsos 8-11px, legs/arms 2-3px — centered in the same box (hitboxes fit).
 * Serpent bosses (medusa/naga) get coils y24-38 (14h) instead of legs.
 * Rusalka keeps her floating veil but her dress+tail runs y18-36 (18h).
 * Every identity hook is kept: palettes, crowns, weapons, wings, tails,
 * hoods, shields, halos, auras, sparkles. All painters stay pose-aware
 * (limb/hbob/sway/flap/atk) so walk/attack animation keeps working.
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
function auraShadow(g,hb,c1,c2){
  g.fillStyle=c1; g.beginPath(); g.ellipse(16,22+hb,10,14,0,0,7); g.fill();
  g.fillStyle=c2; g.beginPath(); g.ellipse(16,24+hb,6,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37.5,9,2.4,0,0,7); g.fill();
}
function spark(g,a,b,c){ px(g,a[0],a[1],1,1,a[2]); px(g,b[0],b[1],1,1,b[2]); px(g,c[0],c[1],1,1,c[2]); }
function P_of(ph){ try{ return window.Anim.normP(ph); }catch(e){ return {f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; } }
function A_of(P){ try{ return window.Anim.limb(P); }catch(e){ return {lx:0,rx:0,ld:0,rd:0,lax:0,rax:0,la:0,ra:0,hx:0}; } }
function Hb_of(P){ try{ return window.Anim.hbob(P); }catch(e){ return 0; } }
function Sg(P,i,a){ try{ return window.Anim.seg(P,i,a||1); }catch(e){ return 0; } }
function Wflap(P){ try{ return (window.Anim&&window.Anim.flap?window.Anim.flap(P):0); }catch(e){ return 0; } }
/* shared realistic face: 8w x 8h box at (x0,y0) — slim by default. */
function face(g,x0,y0,o,atk){
  const {skin,lite,dk,blush,iris,brow,lip}=o;
  px(g,x0,y0,8,8,skin);
  px(g,x0,y0,8,1,lite); px(g,x0,y0+6,8,2,dk);
  px(g,x0,y0,1,8,dk); px(g,x0+7,y0,1,8,dk);
  px(g,x0+1,y0+1,6,1,lite);
  px(g,x0+1,y0+4,1,1,blush); px(g,x0+6,y0+4,1,1,blush);
  px(g,x0+1,y0+2,2,1,brow); px(g,x0+5,y0+2,2,1,brow);
  px(g,x0+1,y0+3,2,1,"#140a10"); px(g,x0+5,y0+3,2,1,"#140a10");
  px(g,x0+1,y0+4,2,2,iris); px(g,x0+5,y0+4,2,2,iris);
  px(g,x0+2,y0+4,1,2,"#0a0a0a"); px(g,x0+5,y0+4,1,2,"#0a0a0a");
  px(g,x0+1,y0+4,1,1,"#fff"); px(g,x0+6,y0+4,1,1,"#fff");
  px(g,x0+3,y0+5,2,1,dk);
  if(atk){ px(g,x0+2,y0+6,4,2,"#2a0a0a"); px(g,x0+3,y0+6,2,1,lip); }
  else px(g,x0+2,y0+6,4,1,lip);
}
const D = {};

/* ============ SUCCUBUS MATRIARCH — siren court, long legs via skirt slit ============ */
D.succubus_matriarch = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#ff8ab0", lite="#ffc0d8", dk="#a01848", deep="#4a0a20";
  const gown="#8a1a44", gownD="#4a0a24", gownL="#c0406a";
  const gold="#ffd93d", goldL="#fff2b0", goldD="#8a6410";
  auraShadow(g,hb,"rgba(255,42,106,0.26)","rgba(255,42,106,0.12)");
  spark(g,[6,20,"#ff2a6a"],[26,14,"#fff"],[24,33,"#ff8ac0"]);
  const WA=Wflap(P);
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?11:21,20); g.rotate(s<0?WA:-WA); g.translate(s<0?-11:-21,-20);
    g.fillStyle="#8a1a44"; g.beginPath();
    if(s<0){ g.moveTo(11,20); g.lineTo(4,5); g.lineTo(6,12); g.lineTo(8,10); g.lineTo(10,16); }
    else { g.moveTo(21,20); g.lineTo(28,5); g.lineTo(26,12); g.lineTo(24,10); g.lineTo(22,16); }
    g.fill();
    g.fillStyle="#b02a5a"; g.beginPath();
    if(s<0){ g.moveTo(10,19); g.lineTo(6,10); g.lineTo(9,14); } else { g.moveTo(22,19); g.lineTo(26,10); g.lineTo(23,14); }
    g.fill(); g.restore();
    px(g,s<0?4:26,5,2,3,"#ff2a6a"); px(g,s<0?4:26,5,1,1,"#fff");
  }
  // LONG LEGS: thigh y27-31, shin y31-36, heel+foot y36-38 (11-12px > 8px head)
  px(g,11+A.lx,27+A.ld,3,9,skin); px(g,11+A.lx,27+A.ld,1,9,lite); px(g,14+A.lx,27+A.ld,1,9,dk);
  px(g,18+A.rx,27+A.rd,3,9,skin); px(g,20+A.rx,27+A.rd,1,9,dk);
  px(g,11+A.lx,36+A.ld,3,2,"#e8b098"); px(g,18+A.rx,36+A.rd,3,2,"#e8b098");
  px(g,11+A.lx,36+A.ld,1,1,"#fff");
  px(g,10+A.lx,37+A.ld,4,1,"#4a0a20"); px(g,17+A.rx,37+A.rd,4,1,"#4a0a20");
  // gown: split skirt — left panel + right panel, long thigh slit center
  px(g,8,25,7,11,gown); px(g,8,25,7,1,gownL); px(g,8,25,1,11,gownD);
  px(g,17,25,7,11,gown); px(g,23,25,1,11,gownD); px(g,17,25,7,1,gownL);
  px(g,9,30,2,5,gownD); px(g,21,30,2,5,gownD);
  px(g,8,34,7,2,gold); px(g,17,34,7,2,gold); px(g,8,34,7,1,goldL);
  px(g,14,31,2,1,goldL); px(g,18,33,2,1,goldD);
  px(g,14,25,3,2,"#c93b3b"); px(g,15,25,1,1,"#fff");
  // torso bodice
  px(g,10,15,11,10,skin); px(g,10,15,11,2,lite); px(g,10,23,11,2,dk);
  px(g,10,15,2,10,deep); px(g,20,15,2,10,deep);
  px(g,12,16,8,4,"#ff8ac0"); px(g,13,17,6,2,"#ffd0e0");
  px(g,15,17,2,2,"#a0123a");
  px(g,13,20,6,1,goldD); px(g,13,21,6,2,gold); px(g,13,21,6,1,goldL);
  px(g,14,19,3,2,"#ff2a6a"); px(g,15,19,1,1,"#fff");
  px(g,15,21,2,2,"#a0123a"); px(g,15,21,1,1,"#fff");
  // arms: long upper+forearm+hands, bracelets
  px(g,7+A.lax,16+A.la,2,7,skin); px(g,7+A.lax,16+A.la,1,7,lite);
  px(g,7+A.lax,23+A.la,2,5,skin); px(g,7+A.lax,23+A.la,1,5,dk);
  px(g,7+A.lax,22+A.la,2,2,gold);
  px(g,7+A.lax,28+A.la,2,2,"#e8b098");
  const up=P.atk?-5:0;
  g.fillStyle="rgba(255,42,106,0.30)"; g.beginPath(); g.arc(23+A.rax,10+A.ra+up,5,0,7); g.fill();
  px(g,22+A.rax,16+A.ra+up,2,7,skin); px(g,22+A.rax,16+A.ra+up,1,7,lite);
  px(g,22+A.rax,23+A.ra+up,2,5,skin);
  px(g,22+A.rax,22+A.ra+up,2,2,gold);
  px(g,22+A.rax,12+A.ra+up,2,14,"#8a6a2a"); px(g,22+A.rax,12+A.ra+up,1,14,goldL);
  px(g,20+A.rax,7+A.ra+up,5,6,"#ff2a6a"); px(g,20+A.rax,7+A.ra+up,5,1,lite);
  px(g,21+A.rax,8+A.ra+up,3,4,"#fff"); px(g,22+A.rax,9+A.ra+up,2,2,"#ff2a6a");
  px(g,20+A.rax,12+A.ra+up,5,1,gold);
  px(g,12+A.hx,14+hb,8,2,skin); px(g,12+A.hx,15+hb,8,1,dk);
  face(g,12+A.hx,6+hb,{skin:"#ff9ab8",lite:"#ffd8e2",dk:"#b07888",blush:"#ff8aa8",iris:"#ff2a6a",brow:"#4a1020",lip:"#d01a4a"},P.atk);
  px(g,12+A.hx,12+hb,2,1,"#ffb0c0"); px(g,18+A.hx,12+hb,2,1,"#ffb0c0");
  px(g,14+A.hx,12+hb,3,1,"#7a0a20"); px(g,14+A.hx,13+hb,1,2,"#fff"); px(g,18+A.hx,13+hb,1,2,"#fff");
  px(g,11+A.hx,4+hb,10,3,"#2a0a18"); px(g,11+A.hx,4+hb,10,1,"#5a1a30");
  for(let i=0;i<3;i++){ const ccx=12+i*3+A.hx; px(g,ccx,1+hb,2,3,gold); px(g,ccx,1+hb,2,1,goldL); px(g,ccx+1,2+hb,1,1,"#ff2a6a"); }
  px(g,11+A.hx,6+hb,10,1,goldD);
};

/* ============ NETHER ABBESS — hollow prayer, legs under split habit ============ */
D.nether_abbess = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#3a1a60", dk=shade(robe,-40), deep="#150820", lite=shade(robe,34);
  const gold="#d9a91e", goldL="#ffe37a";
  const skin="#d8c8d8", skinD="#a898b8", skinL="#f2e8f2";
  auraShadow(g,hb,"rgba(122,43,255,0.24)","rgba(122,43,255,0.12)");
  spark(g,[6,20,"#8a7bff"],[26,16,"#fff"],[24,33,"#c9c2ff"]);
  // LONG LEGS under split habit: dark hose y27-36 + shoes y36-38
  px(g,12+A.lx,27+A.ld,3,9,deep); px(g,12+A.lx,27+A.ld,1,9,lite);
  px(g,17+A.rx,27+A.rd,3,9,deep); px(g,19+A.rx,27+A.rd,1,9,"#000");
  px(g,11+A.lx,36+A.ld,4,2,"#000"); px(g,17+A.rx,36+A.rd,4,2,"#000");
  px(g,11+A.lx,36+A.ld,4,1,"#3a3a4a");
  // habit: split front panels, gold hem, void icon chest
  px(g,8,15,7,12,robe); px(g,8,15,7,2,lite); px(g,8,15,1,12,deep);
  px(g,17,15,7,12,robe); px(g,22,15,1,12,deep); px(g,17,15,7,2,lite);
  px(g,8,25,7,3,robe); px(g,17,25,7,3,robe);
  px(g,8,27,7,1,gold); px(g,17,27,7,1,gold);
  for(let y=17;y<25;y+=2){ px(g,10,y,2,1,"rgba(0,0,0,0.28)"); px(g,20,y,2,1,"rgba(0,0,0,0.28)"); }
  px(g,13,17,6,7,"#0e0616"); px(g,14,18,5,5,"#8a7bff"); px(g,14,19,3,3,"#c9c2ff"); px(g,15,20,2,1,"#fff");
  px(g,13,17,6,1,gold); px(g,13,23,6,1,"#8a6410");
  px(g,8,28,3,8,robe); px(g,21,28,3,8,robe); px(g,8,34,3,1,gold); px(g,21,34,3,1,gold);
  // LEFT arm + sanctus bell
  px(g,6+A.lax,16+A.la,2,7,robe); px(g,6+A.lax,16+A.la,1,7,lite);
  px(g,6+A.lax,23+A.la,2,3,skin);
  px(g,5+A.lax,25+A.la,4,5,gold); px(g,5+A.lax,25+A.la,4,1,goldL);
  px(g,6+A.lax,27+A.la,2,3,robe); px(g,6+A.lax,28+A.la,1,1,"#8a7bff");
  px(g,5+A.lax,29+A.la,4,1,"#8a6410");
  // RIGHT arm + swinging censer
  const sw=Sg(P,1,1);
  px(g,24+A.rax,16+A.ra,2,7,robe); px(g,24+A.rax,16+A.ra,1,7,lite);
  px(g,24+A.rax,23+A.ra,2,3,skin);
  px(g,22+A.rax+sw,17+A.ra,2,7,gold); px(g,22+A.rax+sw,17+A.ra,1,7,goldL);
  g.fillStyle="rgba(138,123,255,0.30)"; g.beginPath(); g.arc(22+A.rax+sw,27+A.ra,4,0,7); g.fill();
  px(g,21+A.rax+sw,24+A.ra,4,5,gold); px(g,21+A.rax+sw,24+A.ra,4,1,goldL);
  px(g,22+A.rax+sw,25+A.ra,2,3,"#8a7bff"); px(g,22+A.rax+sw,26+A.ra,1,1,"#fff");
  // veil + face + brow gem
  px(g,9+A.hx,4+hb,14,5,"#0e0616"); px(g,9+A.hx,4+hb,14,1,"#3a2a5a");
  px(g,10+A.hx,7+hb,13,3,"#0e0616");
  face(g,12+A.hx,7+hb,{skin, lite:skinL, dk:skinD, blush:"#d890a8", iris:"#9a4aff", brow:"#2a1230", lip:"#8a2a4a"},P.atk);
  px(g,15+A.hx,1+hb,2,3,"#8a7bff"); px(g,15+A.hx,1+hb,1,1,"#fff");
  px(g,12+A.hx,5+hb,8,1,gold);
};

/* ============ VOID PRELATE — dark seeing, long legs under split cope ============ */
D.void_prelate = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#1a0a30", dk="#0a0414", deep="#05030c", lite="#4a3a8a";
  const eye="#8a7bff", eyeL="#c9c2ff", gold="#d9a91e", goldL="#ffe37a";
  auraShadow(g,hb,"rgba(122,74,224,0.28)","rgba(138,123,255,0.14)");
  spark(g,[6,20,eye],[26,16,"#fff"],[24,33,eyeL]);
  px(g,10,1+hb,4,2,"#2a1a4a"); px(g,18,1+hb,4,2,"#2a1a4a");
  px(g,10,1+hb,4,1,eye); px(g,18,1+hb,4,1,eye);
  px(g,9,3+hb,2,3,eye); px(g,9,3+hb,1,1,"#fff"); px(g,22,3+hb,2,3,eye); px(g,22,3+hb,1,1,"#fff");
  // LONG LEGS: black hose y27-36 + shoes
  px(g,12+A.lx,27+A.ld,3,9,dk); px(g,12+A.lx,27+A.ld,1,9,lite);
  px(g,17+A.rx,27+A.rd,3,9,dk); px(g,19+A.rx,27+A.rd,1,9,"#000");
  px(g,11+A.lx,36+A.ld,4,2,"#000"); px(g,17+A.rx,36+A.rd,4,2,"#000");
  // cope: split panels + violet stole + eye sigil + gold hem
  px(g,8,15,7,12,robe); px(g,8,15,7,2,lite); px(g,8,15,1,12,deep);
  px(g,17,15,7,12,robe); px(g,22,15,1,12,deep); px(g,17,15,7,2,lite);
  px(g,11,16,2,10,eye); px(g,11,16,2,1,"#fff"); px(g,18,16,2,10,"#3a2a7a"); px(g,18,16,2,1,eye);
  px(g,14,18,3,5,"#0a0616"); px(g,15,19,2,3,eye); px(g,15,19,1,1,"#fff");
  px(g,8,27,7,1,gold); px(g,17,27,7,1,gold);
  px(g,8,28,3,8,robe); px(g,21,28,3,8,robe);
  for(let y=17;y<25;y+=2) px(g,14,y,2,1,"rgba(138,123,255,0.30)");
  // LEFT arm + void tome
  px(g,6+A.lax,16+A.la,2,7,robe); px(g,6+A.lax,16+A.la,1,7,lite);
  px(g,6+A.lax,23+A.la,2,3,"#d8c8d8");
  px(g,5+A.lax,25+A.la,4,5,"#2a1a4a"); px(g,5+A.lax,25+A.la,4,1,eye);
  px(g,6+A.lax,26+A.la,2,3,eye); px(g,6+A.lax,26+A.la,1,1,"#fff");
  // RIGHT arm + beam staff (raises on cast)
  const up=P.atk?-4:0;
  px(g,24+A.rax,16+A.ra+up,2,7,robe);
  px(g,24+A.rax,23+A.ra+up,2,3,"#d8c8d8");
  g.fillStyle="rgba(138,123,255,0.32)"; g.beginPath(); g.arc(24+A.rax,9+A.ra+up,5,0,7); g.fill();
  px(g,23+A.rax,13+A.ra+up,2,14,"#0a0812"); px(g,23+A.rax,13+A.ra+up,1,14,"#4a3a7a");
  px(g,21+A.rax,5+A.ra+up,6,9,"#0a0812"); px(g,21+A.rax,5+A.ra+up,6,1,eye);
  px(g,22+A.rax,6+A.ra+up,5,6,eye); px(g,22+A.rax,7+A.ra+up,3,4,"#fff"); px(g,23+A.rax,8+A.ra+up,2,2,eye);
  px(g,21+A.rax,12+A.ra+up,6,2,gold);
  if(P.atk){ px(g,22+A.rax,14+A.ra,2,8,eye); px(g,22+A.rax,14+A.ra,1,2,"#fff"); }
  // hooded void face: deep cowl framing a shadowed face, glowing violet
  // eyes with slit pupils + catchlights, small dark mouth (no shared face()
  // — this face is shadow, not skin)
  px(g,10+A.hx,4+hb,13,3,robe); px(g,10+A.hx,4+hb,13,1,lite);
  px(g,10+A.hx,6+hb,2,9,robe); px(g,20+A.hx,6+hb,2,9,robe);
  px(g,12+A.hx,6+hb,8,8,"#0a0812");
  px(g,12+A.hx,6+hb,8,1,"#2a2a3a"); px(g,12+A.hx,12+hb,8,2,"#000");
  px(g,12+A.hx,6+hb,1,8,lite); px(g,19+A.hx,6+hb,1,8,"#000");
  px(g,14+A.hx,8+hb,2,1,"#1a0a24"); px(g,17+A.hx,8+hb,2,1,"#1a0a24");
  px(g,14+A.hx,9+hb,2,3,eyeL); px(g,17+A.hx,9+hb,2,3,eyeL);
  px(g,14+A.hx,9+hb,2,1,"#fff"); px(g,17+A.hx,9+hb,2,1,"#fff");
  px(g,14+A.hx,10+hb,1,2,"#111"); px(g,18+A.hx,10+hb,1,2,"#111");
  px(g,14+A.hx,9+hb,1,1,"#fff");
  px(g,15+A.hx,12+hb,2,2,"#3a2a7a"); px(g,15+A.hx,13+hb,2,1,eye);
  if(P.atk){ px(g,15+A.hx,12+hb,2,1,"#fff"); }
};

/* ============ INFERNAL OVERLORD — magma brute, long pillar legs ============ */
D.infernal_overlord = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#ff5a1a", dk="#5a1500", deep="#1e0600", lite="#ff9d5e";
  const gold="#d9a91e", goldL="#ffe37a";
  auraShadow(g,hb,"rgba(255,90,20,0.28)","rgba(255,90,20,0.14)");
  spark(g,[6,20,"#ff9d2e"],[26,16,"#fff"],[24,33,"#d0ff2a"]);
  g.fillStyle="rgba(255,90,20,0.30)"; g.beginPath(); g.ellipse(16,4+hb,9,5,0,0,7); g.fill();
  px(g,6,15,2,18,"#1a0500"); px(g,23,15,2,18,"#1a0500");
  px(g,6,15,2,2,"#d0ff2a"); px(g,23,15,2,2,"#d0ff2a");
  // LONG LEGS: magma thighs y26-31, dark greaves y31-36, hooves y36-38
  px(g,11+A.lx,26+A.ld,4,6,skin); px(g,11+A.lx,26+A.ld,1,6,lite); px(g,14+A.lx,26+A.ld,1,6,dk);
  px(g,17+A.rx,26+A.rd,4,6,skin); px(g,17+A.rx,26+A.rd,1,6,lite);
  px(g,11+A.lx,31+A.ld,4,5,deep); px(g,11+A.lx,31+A.ld,1,5,"#5a1500");
  px(g,17+A.rx,31+A.rd,4,5,deep); px(g,20+A.rx,31+A.rd,1,5,"#5a1500");
  px(g,12+A.lx,33+A.ld,2,2,"#ff9d2e"); px(g,18+A.rx,33+A.rd,2,2,"#d0ff2a");
  px(g,10+A.lx,36+A.ld,5,2,"#140400"); px(g,17+A.rx,36+A.rd,5,2,"#140400");
  px(g,10+A.lx,36+A.ld,5,1,"#5a1e04");
  // broad magma torso: plate + furnace core + gold bands
  px(g,9,15,14,12,deep); px(g,9,15,14,2,"#5a1500");
  px(g,10,17,11,8,skin); px(g,10,17,11,1,lite); px(g,10,23,11,2,dk);
  px(g,11,19,10,5,"#ff9d2e"); px(g,12,20,8,2,"#fff");
  px(g,13,22,6,3,"#d0ff2a"); px(g,13,22,6,1,"#fff"); px(g,13,24,6,1,"#5a6a1a");
  px(g,10,17,2,2,gold); px(g,20,17,2,2,gold);
  px(g,10,25,11,2,gold); px(g,10,25,11,1,goldL);
  // long arms: dark upper, magma forearm, gold cuff, fist
  const sm=P.atk?-4:0;
  px(g,6+A.lax,16+A.la+sm,3,7,deep); px(g,6+A.lax,16+A.la+sm,1,7,"#5a1500");
  px(g,6+A.lax,23+A.la+sm,3,5,skin); px(g,6+A.lax,23+A.la+sm,1,2,"#fff");
  px(g,6+A.lax,26+A.la+sm,3,2,gold);
  px(g,23+A.rax,16+A.ra+sm,3,7,deep);
  px(g,23+A.rax,23+A.ra+sm,3,5,"#d0ff2a"); px(g,24+A.rax,24+A.ra+sm,2,2,"#fff");
  px(g,23+A.rax,26+A.ra+sm,3,2,gold);
  face(g,12+A.hx,6+hb,{skin:"#e89a68",lite:"#ffd0a0",dk:"#a05a38",blush:"#c06a40",iris:"#ff2a00",brow:"#3a1808",lip:"#7a1a00"},P.atk);
  px(g,14+A.hx,12+hb,1,2,"#fff"); px(g,17+A.hx,12+hb,1,2,"#fff");
  px(g,10+A.hx,0+hb,3,6,gold); px(g,10+A.hx,0+hb,3,1,"#fff"); px(g,10+A.hx,1+hb,2,2,"#ff5a1a");
  px(g,14+A.hx,0+hb,3,7,"#ff3a00"); px(g,14+A.hx,0+hb,3,1,goldL); px(g,15+A.hx,1+hb,2,3,"#ffd93d");
  px(g,19+A.hx,0+hb,3,6,gold); px(g,19+A.hx,0+hb,3,1,"#fff");
  px(g,10+A.hx,6+hb,11,1,"#8a6410");
};

/* ============ JOTUNN JARL — frost giant, longest legs on the roster ============ */
D.jotunn_jarl = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const ice="#9ab8d9", dk="#3a5a7a", deep="#1e2e44", lite="#d0e8ff", fur="#e8e4d8";
  const gold="#ffd93d", goldL="#fff2b0";
  auraShadow(g,hb,"rgba(140,190,240,0.22)","rgba(255,255,255,0.12)");
  spark(g,[6,20,"#fff"],[26,16,"#7fd4ff"],[24,33,"#fff"]);
  // LONGEST LEGS: plate thighs y26-31, fur boots y31-36, soles y36-38
  px(g,11+A.lx,26+A.ld,3,6,"#5a6a7a"); px(g,11+A.lx,26+A.ld,1,6,lite);
  px(g,18+A.rx,26+A.rd,3,6,"#5a6a7a"); px(g,20+A.rx,26+A.rd,1,6,"#3a3a3a");
  px(g,10+A.lx,31+A.ld,5,5,fur); px(g,17+A.rx,31+A.rd,5,5,fur);
  px(g,10+A.lx,31+A.ld,5,1,"#fff"); px(g,10+A.lx,35+A.ld,5,1,"#8a7a6a");
  px(g,10+A.lx,36+A.ld,6,2,"#3a2a1a"); px(g,17+A.rx,36+A.rd,6,2,"#3a2a1a");
  // glacier plate torso + fur collar + rune gem + gold waist
  px(g,10,15,13,12,dk); px(g,10,15,13,2,ice); px(g,10,25,13,2,deep);
  px(g,10,15,2,12,fur); px(g,20,15,2,12,fur);
  px(g,12,17,8,8,ice); px(g,12,17,8,2,lite); px(g,12,23,8,2,dk);
  px(g,14,19,3,5,"#2a6a9a"); px(g,15,20,2,3,"#7fd4ff"); px(g,15,20,1,1,"#fff");
  px(g,10,25,11,2,gold); px(g,10,25,11,1,goldL);
  // crystal shoulders
  px(g,5+A.lax,12+A.la,5,6,ice); px(g,5+A.lax,12+A.la,5,1,"#fff"); px(g,5+A.lax,16+A.la,5,2,dk);
  px(g,6+A.lax,10+A.la,3,3,"#7fd4ff"); px(g,6+A.lax,10+A.la,1,2,"#fff");
  px(g,22+A.rax,12+A.ra,5,6,ice); px(g,22+A.rax,12+A.ra,5,1,"#fff");
  px(g,23+A.rax,10+A.ra,3,3,"#7fd4ff");
  // long arms: skin + fur bracer + fist
  px(g,6+A.lax,18+A.la,2,7,"#d9b98a"); px(g,6+A.lax,18+A.la,1,7,"#fff");
  px(g,6+A.lax,24+A.la,2,3,"#8a6a4a");
  const ax2=P.atk?-5:0;
  px(g,24+A.rax,18+A.ra+ax2,2,7,"#d9b98a");
  px(g,24+A.rax,10+A.ra+ax2,2,16,"#5a3a22"); px(g,24+A.rax,10+A.ra+ax2,1,16,"#a97648");
  px(g,21+A.rax,6+A.ra+ax2,8,6,ice); px(g,21+A.rax,6+A.ra+ax2,8,1,"#fff"); px(g,21+A.rax,11+A.ra+ax2,8,1,dk);
  px(g,21+A.rax,6+A.ra+ax2,2,6,"#7fd4ff");
  face(g,12+A.hx,7+hb,{skin:"#d9c9b8",lite:"#f2e8d8",dk:"#8a7a6a",blush:"#b0a898",iris:"#2a6aba",brow:"#3a2e22",lip:"#5a4a3a"},P.atk);
  px(g,13+A.hx,13+hb,6,2,lite); px(g,14+A.hx,14+hb,5,1,ice);
  px(g,10+A.hx,3+hb,11,4,dk); px(g,10+A.hx,3+hb,11,1,lite);
  px(g,10+A.hx,6+hb,11,1,gold);
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(11+A.hx,5+hb); g.lineTo(6+A.hx,0+hb); g.lineTo(10+A.hx,7+hb); g.fill();
  g.beginPath(); g.moveTo(21+A.hx,5+hb); g.lineTo(26+A.hx,0+hb); g.lineTo(22+A.hx,7+hb); g.fill();
};

/* ============ MEDUSA QUEEN — serpent: 14px coils replace legs ============ */
D.medusa_queen = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const coil="#2e8a4a", dk=shade(coil,-42), deep=shade(coil,-72), lite=shade(coil,32);
  const gold="#ffd93d", goldL="#fff2b0", goldD="#8a6410";
  const skin="#f2d3b3", skinD="#c9986a", skinL="#fff2e0";
  auraShadow(g,hb,"rgba(80,220,120,0.26)","rgba(255,217,61,0.12)");
  spark(g,[6,20,"#7dff9b"],[26,14,"#fff"],[24,33,"#7dff9b"]);
  // LONG COIL BASE y24-38 (14px of lower body — longer than any head)
  px(g,6,26,19,12,deep); px(g,7,27,18,10,coil); px(g,7,27,18,2,lite); px(g,7,35,18,3,dk);
  for(let x=8;x<23;x+=2){ px(g,x,29,2,6,dk); px(g,x,29,1,2,lite); }
  px(g,8,31,5,2,gold); px(g,8,31,5,1,goldL);
  px(g,14,34,5,2,"#c93b3b"); px(g,14,34,5,1,"#ff8a8a"); px(g,15,34,1,1,"#fff");
  px(g,10,24,11,4,coil); px(g,10,24,11,1,lite); px(g,10,27,11,1,dk);
  px(g,10,24,2,4,deep); px(g,20,24,2,4,deep);
  px(g,11,25,3,2,gold); px(g,18,25,3,2,gold);
  // cobra hood behind slim torso
  px(g,7,12,4,12,coil); px(g,7,12,1,12,lite); px(g,10,12,1,12,deep);
  px(g,21,12,4,12,coil); px(g,23,12,1,12,lite); px(g,21,12,1,12,deep);
  px(g,8,14,2,3,gold); px(g,22,18,2,3,gold);
  // slim torso y14-25 (11px)
  px(g,11,14,10,11,coil); px(g,11,14,10,2,lite); px(g,11,23,10,2,dk);
  px(g,11,14,2,11,deep); px(g,19,14,2,11,deep);
  px(g,13,16,6,6,"#d9b96a"); px(g,14,17,5,4,"#f2e0a0");
  px(g,14,19,3,4,"#0e5a3a"); px(g,15,20,2,2,"#7dff9b"); px(g,15,20,1,1,"#fff");
  px(g,12,23,8,2,gold); px(g,12,23,8,1,goldL);
  // LEFT arm + mirror shield
  px(g,6+A.lax,16+A.la,2,7,skin); px(g,6+A.lax,16+A.la,1,7,skinL);
  px(g,6+A.lax,23+A.la,2,2,gold);
  px(g,4+A.lax,18+A.la,4,11,"#8a6a1a"); px(g,5+A.lax,19+A.la,2,9,"#dfe9f2");
  px(g,5+A.lax,19+A.la,2,2,"#fff"); px(g,6+A.lax,22+A.la,1,4,"#7fd4ff");
  px(g,4+A.lax,18+A.la,4,1,goldL); px(g,4+A.lax,28+A.la,4,1,goldD);
  // RIGHT arm + scepter (raises on atk)
  const sw=P.atk?-5:0;
  g.fillStyle="rgba(125,255,155,0.22)"; g.beginPath(); g.arc(24+A.rax,9+A.ra+sw,4,0,7); g.fill();
  px(g,23+A.rax,16+A.ra+sw,2,7,skin); px(g,23+A.rax,16+A.ra+sw,1,7,skinL);
  px(g,23+A.rax,23+A.ra+sw,2,2,gold);
  px(g,23+A.rax,11+A.ra+sw,2,14,"#5a3a22"); px(g,23+A.rax,11+A.ra+sw,1,14,"#c9a068");
  px(g,22+A.rax,5+A.ra+sw,5,6,"#7fd4ff"); px(g,22+A.rax,5+A.ra+sw,5,1,"#fff");
  px(g,22+A.rax,7+A.ra+sw,3,3,"#0e5a3a"); px(g,23+A.rax,8+A.ra+sw,2,2,"#7dff9b");
  px(g,22+A.rax,5+A.ra+sw,5,1,gold); px(g,22+A.rax,10+A.ra+sw,5,1,gold);
  px(g,14+A.hx,13+hb,3,2,skin);
  face(g,12+A.hx,6+hb,{skin, lite:skinL, dk:skinD, blush:"#ffb0a0", iris:"#2a8a2a", brow:"#3a2a1a", lip:"#a02040"},P.atk);
  px(g,12+A.hx,4+hb,8,2,gold); px(g,12+A.hx,4+hb,8,1,goldL);
  px(g,15+A.hx,3+hb,2,2,"#0e5a3a"); px(g,15+A.hx,3+hb,1,1,"#fff");
  px(g,10+A.hx,9+hb,2,4,gold); px(g,20+A.hx,9+hb,2,4,gold);
  for(let m=0;m<6;m++){
    const sn=Sg(P,m,1);
    const sx=8+m*2+sn, sy=0+((m%2)?0:1);
    px(g,sx,sy,2,5,"#2e7d46"); px(g,sx,sy,1,5,"#7ac97a");
    px(g,sx-1,sy+4,4,3,"#2e7d46"); px(g,sx,sy+4,2,1,"#7ac97a");
    g.fillStyle="#ffe14d"; g.fillRect(sx,sy+5,1,1); g.fillRect(sx+1,sy+5,1,1);
    g.fillStyle="#111"; g.fillRect(sx,sy+5,1,1);
    px(g,sx,sy+7+(P.atk?1:0),1,2,"#ff6b6b");
  }
};

/* ============ NAGA RAJA — royal serpent, tall coils + long torso ============ */
D.naga_raja = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const coil=tint&&tint!=="#ffffff"?tint:"#2a8a5a";
  const dk=shade(coil,-42), deep=shade(coil,-72), lite=shade(coil,32);
  const gold="#ffd93d", goldL="#fff2b0", goldD="#8a6410";
  const skin="#e8c9a0", skinD="#b88a5a";
  auraShadow(g,hb,"rgba(60,200,120,0.22)","rgba(255,217,61,0.10)");
  spark(g,[6,22,"#7dff9b"],[26,16,"#fff"],[24,33,"#7dff9b"]);
  const sw=Sg(P,0,1), sw2=Sg(P,2,1);
  // LONG COILS y24-38
  px(g,6,26,19,12,deep); px(g,7,27,18,10,coil); px(g,7,27,18,2,lite); px(g,7,35,18,3,dk);
  for(let x=8;x<23;x+=2){ px(g,x,29,2,6,dk); px(g,x,29,1,2,lite); }
  px(g,8,31,5,2,gold); px(g,8,31,5,1,goldL);
  px(g,15,34,5,2,"#c93b3b"); px(g,15,34,5,1,"#ff8a8a");
  px(g,10,24,11,4,coil); px(g,10,24,11,1,lite); px(g,10,27,11,1,dk);
  px(g,11,25,3,2,gold); px(g,18,25,3,2,gold);
  // 4 arms: scaled + bangles + weapons
  px(g,6,17+sw,2,7,coil); px(g,6,17+sw,1,7,lite);
  px(g,5,23+sw,3,2,gold); px(g,6,25+sw,3,2,"#c9ccd4");
  px(g,24,17+sw2,2,7,coil);
  const sl=P.atk?-3:0;
  px(g,23,21+sw2+sl,3,5,"#8a5a33"); px(g,22,19+sw2+sl,4,2,"#d9c27f");
  px(g,8,20+sw2,2,6,coil); px(g,22,20+sw,2,6,coil);
  px(g,8,24+sw2,2,2,gold); px(g,22,24+sw,2,2,"#7fd4ff");
  // slim royal torso y13-25
  px(g,11,13,10,12,coil); px(g,11,13,10,2,lite); px(g,11,23,10,2,dk);
  px(g,11,13,2,12,deep); px(g,19,13,2,12,deep);
  px(g,12,15,8,7,"#d9b96a"); px(g,12,15,8,1,"#f2e0a0");
  px(g,13,16,6,5,"#8a6a2a"); px(g,14,17,5,3,"#c93b3b"); px(g,14,18,2,1,"#fff");
  px(g,12,22,8,1,gold); px(g,12,22,8,1,goldL);
  // FIVE-HEAD HOOD fan
  px(g,6,3,21,10,coil); px(g,6,3,21,2,lite); px(g,6,11,21,2,dk);
  px(g,6,3,2,10,dk); px(g,25,3,2,10,dk);
  for(let i=0;i<5;i++){
    const hx=6+i*4, wob=((i&1)?sw:sw2);
    px(g,hx+wob,5,3,6,coil); px(g,hx+wob,5,3,1,lite); px(g,hx+wob,10,3,1,dk);
    px(g,hx+wob,6,3,1,"#fff");
    px(g,hx+1+wob,7,1,2,"#111"); px(g,hx+2+wob,7,1,2,"#111");
    px(g,hx+wob,9,1,2,"#fff"); px(g,hx+2+wob,9,1,2,"#fff");
    px(g,hx+wob,11,3,1,gold);
  }
  // central royal face (the hood's middle head)
  px(g,12,13,8,7,skin); px(g,12,13,8,1,"#fff2e0"); px(g,12,18,8,2,skinD);
  px(g,12,13,1,7,skinD); px(g,19,13,1,7,skinD);
  px(g,13,12,2,1,"#5a3010"); px(g,17,12,2,1,"#5a3010");
  px(g,13,13,2,3,"#ffe14d"); px(g,17,13,2,3,"#ffe14d");
  px(g,13,13,2,1,"#fff2b0"); px(g,17,13,2,1,"#fff2b0");
  px(g,14,14,1,2,"#111"); px(g,18,14,1,2,"#111");
  px(g,13,13,1,1,"#fff"); px(g,17,13,1,1,"#fff");
  px(g,14,18,3,1,"#7a1f1f");
  px(g,12,11,8,2,gold); px(g,12,11,8,1,goldL);
  px(g,15,10,2,2,"#c93b3b"); px(g,15,10,1,1,"#fff");
};

/* ============ NINE-TAILED KITSUNE — fox girl, long legs under slit kimono ============ */
D.kitsune_ninetails = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const coat="#ef8c1e", coatD="#7a3f10", lite="#ffb54e";
  const blue="#2456d6", blueD="#162e7a", blueL="#6f96f5";
  const obi="#242130", gold="#e8a81c", goldL="#ffe37a", cord="#e84a80";
  const skin="#ffe2c6", skinD="#e8a87e";
  auraShadow(g,hb,"rgba(245,154,46,0.26)","rgba(255,232,200,0.15)");
  spark(g,[6,20,"#ffd9a8"],[26,16,"#fff"],[24,33,"#ff9d4e"]);
  // NINE TAILS: compact fan behind, orange plumes + cream tips
  const wag=(P.moving?(P.f%2?1:-1):0), flare=P.atk?-2:0;
  const order=[-4,4,-3,3,-2,2,-1,1,0];
  for(const i of order){
    const ax=Math.abs(i);
    const tipX=16+i*2.6+wag*(ax>1?1:0), tipY=30-ax*1.6-9+flare;
    const baseX=16+i*1.0, baseY=29;
    for(let s=1;s<=8;s++){
      const tt=s/8;
      const sx=Math.round(baseX+(tipX-baseX)*tt), sy=Math.round(baseY+(tipY-baseY)*tt);
      const w=Math.round(2+2*tt), x0=sx-(w>>1);
      px(g,x0,sy-1,w,3,"#c56a12"); px(g,x0,sy-1,w,2,"#ef8c2a");
    }
    const tx=Math.round(tipX), ty=Math.round(tipY);
    px(g,tx-2,ty,5,4,"#fff3dc"); px(g,tx-2,ty,5,1,"#ffffff");
    px(g,tx-2,ty+4,5,2,"#ef8c2a");
    px(g,tx-1,ty-1,2,1,"#fff3dc");
  }
  // LONG LEGS: thigh y27-31, shin y31-36, tabi+geta y36-38
  px(g,12+A.lx,27+A.ld,2,9,skin); px(g,12+A.lx,27+A.ld,1,9,"#fff");
  px(g,18+A.rx,27+A.rd,2,9,skin); px(g,19+A.rx,27+A.rd,1,9,skinD);
  px(g,12+A.lx,34+A.ld,2,2,"#fff"); px(g,18+A.rx,34+A.rd,2,2,"#fff");
  px(g,11+A.lx,36+A.ld,4,2,"#222"); px(g,17+A.rx,36+A.rd,4,2,"#222");
  px(g,11+A.lx,36+A.ld,4,1,"#555");
  // kimono: split skirt showing the long legs
  px(g,9,24,6,10,coat); px(g,9,24,6,1,lite); px(g,9,24,1,10,coatD);
  px(g,17,24,6,10,blue); px(g,22,24,1,10,blueD); px(g,17,24,6,1,blueL);
  px(g,9,32,6,2,gold); px(g,17,32,6,2,coatD);
  px(g,9,24,2,3,"#fff"); px(g,18,26,2,2,"#fff");
  // slim torso y15-25
  px(g,11,15,10,10,coat); px(g,11,15,1,10,coatD); px(g,20,15,1,10,blueD);
  px(g,11,15,10,1,lite);
  px(g,16,15,5,2,blue); px(g,16,15,5,1,blueL);
  px(g,17,17,4,2,blue); px(g,18,19,3,2,blue); px(g,18,21,2,2,blue);
  px(g,15,15,2,2,skin); px(g,14,15,1,2,"#fff"); px(g,17,15,1,2,"#fff");
  px(g,14,15,1,2,"#1fae3e"); px(g,18,15,1,2,"#1fae3e");
  px(g,15,18,2,1,"#fff");
  px(g,12,20,2,2,lite); px(g,15,20,2,1,coatD);
  // obi + pink cord
  px(g,12,23,8,3,obi); px(g,12,23,8,1,gold); px(g,12,25,8,1,cord);
  px(g,14,25,3,2,cord); px(g,15,25,2,1,"#ff8fb0");
  // wide sleeves -> hands
  px(g,7+A.lax,16+A.la,3,7,coat); px(g,7+A.lax,16+A.la,1,7,coatD);
  px(g,22+A.rax,16+A.ra,3,7,blue); px(g,24+A.rax,16+A.ra,1,7,blueD);
  px(g,7+A.lax,23+A.la,3,2,gold); px(g,22+A.rax,23+A.ra,3,2,gold);
  px(g,8+A.lax,25+A.la,2,3,skin); px(g,22+A.rax,25+A.ra,2,3,skin);
  // back hair + tall fox ears + bells
  px(g,10+A.hx,4+hb,11,3,"#f07d1a"); px(g,10+A.hx,4+hb,11,1,"#ffab54");
  px(g,10+A.hx,5+hb,2,10,"#f07d1a"); px(g,20+A.hx,5+hb,2,10,"#f07d1a");
  px(g,10+A.hx,1+hb,4,4,"#f07d1a"); px(g,18+A.hx,1+hb,4,4,"#f07d1a");
  px(g,10+A.hx,2+hb,2,2,"#fff"); px(g,19+A.hx,2+hb,2,2,"#fff");
  px(g,9+A.hx,6+hb,1,6,"#a01828"); px(g,22+A.hx,6+hb,1,6,"#a01828");
  px(g,8+A.hx,8+hb,2,3,gold); px(g,22+A.hx,8+hb,2,3,gold);
  px(g,8+A.hx,12+hb,2,3,"#0f8a3a"); px(g,22+A.hx,12+hb,2,3,"#0f8a3a");
  face(g,12+A.hx,7+hb,{skin, lite:"#fff2e2", dk:skinD, blush:"#ff9a9e", iris:"#2f8fff", brow:"#8a2a4a", lip:"#a04a3a"},P.atk);
  px(g,11+A.hx,6+hb,8,2,"#f07d1a");
  px(g,12+A.hx,7+hb,2,1,"#ffab54"); px(g,17+A.hx,7+hb,2,1,"#ffab54");
  px(g,17+A.hx,12+hb+(P.atk?0:0),4,1,"#c02020");
};

/* ============ MIRAGE DANCER — desert enchantress, dancer's long legs ============ */
D.mirage_dancer = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#d99a6a", skinD="#a86a42", skinL="#f0c090";
  const hair="#1a0f24", hairL="#4a2a5a";
  const rose="#e88bb0", roseD="#b05a7a", gold="#ffd93d", goldD="#c9962e", ivory="#fff2c8";
  const sway=Sg(P,0,1), lift=P.atk?3:0;
  const gl=P.moving?([0,1,0,-1][P.f&3]):0;
  auraShadow(g,hb,"rgba(232,139,176,0.20)","rgba(255,217,61,0.10)");
  spark(g,[6,26,"#ffd9ec"],[26,18,"#fff"],[24,33,gold]);
  // LONG DANCER LEGS: bronze thigh y26-31, calf y31-36, bare feet y36-38
  px(g,12+A.lx,26+A.ld,3,10,skin); px(g,12+A.lx,26+A.ld,1,10,skinL); px(g,14+A.lx,26+A.ld,1,10,skinD);
  px(g,17+A.rx,26+A.rd,3,10,skin); px(g,19+A.rx,26+A.rd,1,10,skinD);
  px(g,11+A.lx,34+A.ld,5,2,gold); px(g,16+A.rx,34+A.rd,5,2,gold);
  px(g,10+A.lx,36+A.ld,4,2,skin); px(g,18+A.rx,36+A.rd,4,2,skin);
  px(g,10+A.lx,36+A.ld,4,1,skinL);
  // flowing overskirt panels (split, long slit center) + coin hem
  px(g,8+gl,25,7,10,rose); px(g,8+gl,25,7,1,ivory); px(g,8+gl,25,1,10,roseD);
  px(g,17+gl,25,7,10,rose); px(g,23+gl,25,1,10,roseD); px(g,17+gl,25,7,1,ivory);
  px(g,12+gl+sway,29,2,6,hair); px(g,18+gl-sway,29,2,6,hair);
  px(g,8+gl,33,7,2,gold); px(g,17+gl,33,7,2,gold);
  px(g,10+gl,31,2,2,gold); px(g,14+gl,32,2,2,goldD); px(g,17+gl,31,2,2,gold);
  // bare midriff + navel gem
  px(g,13+gl,21,6,5,skin); px(g,13+gl,21,1,5,skinD); px(g,18+gl,21,1,5,skinL);
  px(g,15+gl,23,2,2,gold); px(g,15+gl,23,1,1,"#fff");
  // dance-top bodice
  px(g,11+gl,14,10,8,rose); px(g,11+gl,14,10,2,ivory); px(g,11+gl,20,10,2,roseD);
  px(g,11+gl,14,2,8,roseD); px(g,19+gl,14,2,8,roseD);
  px(g,13+gl,16,6,3,goldD); px(g,14+gl,17,5,2,gold); px(g,14+gl,17,1,1,"#fff");
  px(g,15+gl,16,2,3,"#7a2e4e");
  px(g,12+gl,21,8,1,gold);
  px(g,10+gl,23,11,2,gold); px(g,10+gl,23,11,1,"#fff2b0");
  px(g,12+gl,25,2,2,goldD); px(g,15+gl,25,2,3,goldD); px(g,18+gl,25,2,2,goldD);
  // long arms + gold armlets + veils thrown up on atk
  px(g,6+gl+A.lax,15+A.la-lift,2,8,skin); px(g,6+gl+A.lax,15+A.la-lift,1,8,skinL);
  px(g,6+gl+A.lax,17+A.la-lift,2,2,gold);
  px(g,6+gl+A.lax,22+A.la-lift,2,1,gold);
  px(g,23+gl+A.rax,15+A.ra-lift,2,8,skin); px(g,25+gl+A.rax,15+A.ra-lift,1,8,skinL);
  px(g,23+gl+A.rax,17+A.ra-lift,2,2,gold);
  g.fillStyle="rgba(255,217,236,0.55)";
  g.fillRect(4+gl+A.lax,10+A.la-lift*2,2,10); g.fillRect(26+gl+A.rax,10+A.ra-lift*2,2,10);
  px(g,14+A.hx,13+hb,3,2,skin);
  face(g,12+A.hx,6+hb,{skin, lite:skinL, dk:skinD, blush:"#ff9ab0", iris:"#e89a1a", brow:"#2a1a10", lip:"#a02040"},P.atk);
  px(g,10+A.hx,10+hb,2,4,gold); px(g,21+A.hx,10+hb,2,4,gold);
  px(g,14+A.hx,15+hb,5,1,gold);
  px(g,10+A.hx,2+hb,13,5,hair); px(g,10+A.hx,2+hb,13,1,hairL);
  px(g,8+gl,6+hb,3,20,hair); px(g,21+gl,6+hb,3,20,hair);
  px(g,8+gl,6+hb,1,20,hairL); px(g,23+gl,6+hb,1,20,hairL);
  px(g,11+A.hx,3+hb,10,2,gold); px(g,11+A.hx,3+hb,10,1,"#fff2b0");
  px(g,14+A.hx,5+hb,3,2,rose); px(g,15+A.hx,5+hb,2,1,"#ffd9ec");
};

/* ============ RUSALKA QUEEN — drowned spirit, long veil body (no stub legs) ============ */
D.rusalka_queen = (g,tint,ph)=>{
  const P=P_of(ph);
  const drift=Sg(P,0,1), lift=P.atk?3:0;
  const gl=P.moving?([0,1,0,-1][P.f&3]):0;
  const skin="#e8f0e8", hair="#2a9a8a", hairD="#1a5a4a", glow="#bfe8ff";
  g.fillStyle="rgba(122,217,201,0.18)"; g.beginPath(); g.ellipse(16,21,11,14,0,0,7); g.fill();
  px(g,5,10,2,3,glow); px(g,25,6,2,3,glow); px(g,26,7,1,1,"#fff");
  // LONG lower body: teal gown y16-30 (14px) + foam tail y30-37 (7px) = 21px
  // shoulders + neckline skin, gown body teal (never a bare-skin tablet)
  px(g,10+gl,15,11,4,skin); px(g,10+gl,15,11,1,"#fff");
  px(g,10+gl,15,2,4,"#b8c8c8"); px(g,20+gl,15,2,4,"#b8c8c8");
  px(g,11+gl,18,10,12,"#1a4a5a"); px(g,11+gl,18,10,2,"#2a6a7a"); px(g,11+gl,28,10,2,"#0e2a34");
  px(g,11+gl,18,2,12,"#0e2a34"); px(g,19+gl,18,2,12,"#0e2a34");
  px(g,13+gl,17,6,3,skin); px(g,13+gl,17,6,1,"#fff");
  px(g,14+gl,19,2,4,glow); px(g,17+gl,19,2,4,glow); px(g,15+gl,19,2,4,skin);
  px(g,14+gl,20,1,3,"#fff"); px(g,17+gl,20,1,3,"#fff");
  px(g,13+gl,24,6,4,"#2a6a7a"); px(g,13+gl,24,6,1,glow);
  px(g,13+gl,22,2,5,"#7ad9c9"); px(g,18+gl,22,2,5,"#7ad9c9");
  px(g,12+gl,28,8,2,"#bfe8ff"); px(g,13+gl,28,2,1,"#fff"); px(g,18+gl,28,2,1,"#fff");
  g.fillStyle="rgba(122,217,201,0.35)"; g.beginPath(); g.ellipse(16,33+drift,6,4,0,0,7); g.fill();
  px(g,13+gl,30+drift,6,5,hair); px(g,14+gl,31+drift,5,3,hairD);
  px(g,14+gl,31+drift,3,2,glow); px(g,15+gl,31+drift,2,1,"#fff");
  px(g,12+gl,33+drift,2,2,hair); px(g,18+gl,33-drift,2,2,hair);
  // long arms + veil wings thrown up on atk
  px(g,7+gl,16-lift,2,9,skin); px(g,22+gl,16-lift,2,9,skin);
  px(g,7+gl,23-lift,2,2,glow); px(g,22+gl,23-lift,2,2,glow);
  px(g,5+gl,12-lift,3,12,hair); px(g,5+gl,12-lift,3,2,glow);
  px(g,24+gl,12-lift,3,12,hair); px(g,24+gl,12-lift,3,2,glow);
  // neck + drowned-beauty face: pale, small weeping glow eyes (custom —
  // the shared face()'s big dark irises read as skull sockets here)
  px(g,14+gl,14,3,3,skin); px(g,14+gl,15,3,1,"#b8c8c8");
  px(g,12+gl,6,8,8,skin);
  px(g,12+gl,6,8,1,"#fff"); px(g,12+gl,12,8,2,"#c8d8d8");
  px(g,12+gl,6,1,8,"#b8c8c8"); px(g,19+gl,6,1,8,"#b8c8c8");
  px(g,13+gl,6,6,1,"#f4fafa");
  px(g,12+gl,11,2,1,"#a8d8d8"); px(g,18+gl,11,2,1,"#a8d8d8");
  px(g,13+gl,8,2,1,"#1a4a4a"); px(g,18+gl,8,2,1,"#1a4a4a");
  px(g,13+gl,9,2,2,"#7fd4ff"); px(g,18+gl,9,2,2,"#7fd4ff");
  px(g,14+gl,10,1,1,"#0a2a34"); px(g,18+gl,10,1,1,"#0a2a34");
  px(g,13+gl,9,1,1,"#fff"); px(g,18+gl,9,1,1,"#fff");
  px(g,13+gl,11,1,2,glow); px(g,18+gl,11,1,2,glow);
  px(g,14+gl,12,3,1,"#a02040");
  // waterfall mane: top mass + wide side locks meeting the shoulders
  px(g,9+gl,0,14,4,hair); px(g,9+gl,0,14,1,glow);
  px(g,6+gl,4,6,22,hair); px(g,6+gl,4,6,1,glow);
  px(g,20+gl,4,6,22,hair); px(g,20+gl,4,6,1,glow);
  px(g,6+gl,4,2,22,hairD); px(g,24+gl,4,2,22,hairD);
  px(g,13+gl,0,6,2,glow); px(g,13+gl,0,6,1,"#fff");
  px(g,14+gl,2,2,2,"#fff"); px(g,18+gl,2,2,2,"#7fd4ff");
  // mirror shard staff rises on atk
  g.fillStyle="rgba(191,232,255,0.3)"; g.beginPath(); g.arc(25+gl,10-lift,4,0,7); g.fill();
  px(g,24+gl,11-lift,2,18,"#8a5a33"); px(g,22+gl,6-lift,5,6,glow); px(g,23+gl,7-lift,3,4,"#fff");
  px(g,24+gl,8-lift,2,2,"#7fd4ff"); px(g,24+gl,18-lift,2,2,"#c9a227");
};

/* ============ PYRE QUEEN — burning beauty, long legs under flame slit ============ */
D.pyre_queen = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const flame="#ff5a1a", dk="#7a1e04", deep="#3a0e02", lite="#ff9a5a";
  const gold="#ffd93d", goldL="#fff2b0", goldD="#8a6410";
  const skin="#e8a080", skinD="#b06a4a", skinL="#ffe0c0";
  auraShadow(g,hb,"rgba(255,110,30,0.26)","rgba(255,217,61,0.14)");
  spark(g,[6,20,"#ffd93d"],[26,16,"#fff"],[23,33,"#ff7a2a"]);
  // LONG LEGS: ember thighs y27-31, calves y31-36, bare feet y36-38
  px(g,12+A.lx,27+A.ld,3,9,skin); px(g,12+A.lx,27+A.ld,1,9,skinL); px(g,14+A.lx,27+A.ld,1,9,skinD);
  px(g,17+A.rx,27+A.rd,3,9,skin); px(g,19+A.rx,27+A.rd,1,9,skinD);
  px(g,11+A.lx,36+A.ld,4,2,skin); px(g,17+A.rx,36+A.rd,4,2,skin);
  px(g,10+A.lx,37+A.ld,5,1,dk); px(g,16+A.rx,37+A.rd,5,1,dk);
  // flame gown: split side panels + center slit, gold waist, ember hem
  px(g,8,24,7,12,dk); px(g,8,24,7,2,flame); px(g,8,24,1,12,"#3a0e02");
  px(g,17,24,7,12,dk); px(g,17,24,7,2,flame); px(g,23,24,1,12,"#3a0e02");
  for(let x=8;x<23;x+=3){ px(g,x,27,2,5,flame); px(g,x,27,1,1,lite); }
  px(g,13,22,6,2,gold); px(g,13,22,6,1,goldL);
  px(g,15,23,2,2,"#c93b3b"); px(g,15,23,1,1,"#fff");
  px(g,8,34,7,2,"#ff7a2a"); px(g,17,34,7,2,"#ff7a2a");
  px(g,10,34,2,2,gold); px(g,21,34,2,2,gold);
  // ember bodice y14-24 (10px torso)
  px(g,11,14,10,10,flame); px(g,11,14,10,2,lite); px(g,11,22,10,2,dk);
  px(g,11,14,2,10,deep); px(g,19,14,2,10,deep);
  px(g,13,16,6,5,"#7a1e04"); px(g,14,17,5,3,gold); px(g,14,18,3,2,"#fff");
  // long arms: flame sleeves + gold cuffs + hands
  px(g,7+A.lax,15+A.la,2,8,flame); px(g,7+A.lax,15+A.la,1,8,lite);
  px(g,7+A.lax,23+A.la,2,2,gold);
  px(g,7+A.lax,25+A.la,2,3,skin);
  const fw=P.atk?2:-2;
  g.fillStyle=gold; g.beginPath(); g.moveTo(22+A.rax,21+A.ra); g.lineTo(27+A.rax,12+A.ra+fw); g.lineTo(26+A.rax,21+A.ra); g.fill();
  g.fillStyle=flame; g.beginPath(); g.moveTo(23+A.rax,21+A.ra); g.lineTo(26+A.rax,14+A.ra+fw); g.lineTo(26+A.rax,21+A.ra); g.fill();
  px(g,22+A.rax,20+A.ra,4,2,deep);
  px(g,23+A.rax,22+A.ra,2,4,skin);
  face(g,12+A.hx,6+hb,{skin, lite:skinL, dk:skinD, blush:"#f0a080", iris:"#ff5a1a", brow:"#5a1408", lip:"#c01a1a"},P.atk);
  px(g,11+A.hx,4+hb,10,2,gold); px(g,11+A.hx,4+hb,10,1,goldL);
  px(g,10+A.hx,0+hb,3,6,"#ff7a2a"); px(g,10+A.hx,1+hb,1,3,"#fff");
  px(g,14+A.hx,-1+hb,3,7,gold); px(g,15+A.hx,0+hb,2,4,"#fff");
  px(g,19+A.hx,0+hb,3,6,"#ff7a2a");
};

/* ============ VOLCANO PONTIFF — eruption rite, long legs under split cope ============ */
D.volcano_pontiff = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#5a1e04", dk="#2e0e02", deep="#140602", lite="#8a4a1a";
  const gold="#ffd93d", goldL="#fff2b0";
  const skin="#c98a5a", skinD="#8a5a33", skinL="#f2c090";
  auraShadow(g,hb,"rgba(255,122,42,0.26)","rgba(255,217,61,0.12)");
  spark(g,[6,20,"#ff7a2a"],[26,16,"#fff"],[24,33,"#ff7a2a"]);
  // LONG LEGS: dark hose y27-36 + shoes y36-38
  px(g,12+A.lx,27+A.ld,3,9,deep); px(g,12+A.lx,27+A.ld,1,9,lite);
  px(g,17+A.rx,27+A.rd,3,9,deep); px(g,19+A.rx,27+A.rd,1,9,"#000");
  px(g,11+A.lx,36+A.ld,4,2,"#0e0502"); px(g,17+A.rx,36+A.rd,4,2,"#0e0502");
  // cope: split panels + gold clasp column + gold hem
  px(g,8,15,7,12,robe); px(g,8,15,7,2,lite); px(g,8,15,1,12,deep);
  px(g,17,15,7,12,robe); px(g,22,15,1,12,deep); px(g,17,15,7,2,lite);
  px(g,14,16,5,8,gold); px(g,14,16,5,1,goldL);
  px(g,14,17,3,6,"#ff5a1a"); px(g,15,18,2,4,"#fff");
  px(g,8,27,7,1,gold); px(g,17,27,7,1,gold);
  px(g,8,28,3,8,robe); px(g,21,28,3,8,robe);
  for(let y=17;y<25;y+=2){ px(g,10,y,2,2,"rgba(0,0,0,0.25)"); px(g,21,y,2,2,"rgba(0,0,0,0.25)"); }
  // LEFT arm + blessing hand
  px(g,6+A.lax,16+A.la,2,7,robe); px(g,6+A.lax,16+A.la,1,7,lite);
  px(g,6+A.lax,23+A.la,2,2,gold);
  px(g,6+A.lax,25+A.la,2,3,skin);
  // RIGHT arm + lava-orb staff (raises on cast)
  const up=P.atk?-4:0;
  px(g,24+A.rax,16+A.ra+up,2,7,robe);
  px(g,24+A.rax,23+A.ra+up,2,3,skin);
  g.fillStyle="rgba(255,122,42,0.32)"; g.beginPath(); g.arc(24+A.rax,8+A.ra+up,5,0,7); g.fill();
  px(g,23+A.rax,12+A.ra+up,2,14,"#3a2a1a"); px(g,23+A.rax,12+A.ra+up,1,14,"#c9a068");
  px(g,21+A.rax,4+A.ra+up,6,8,gold); px(g,21+A.rax,4+A.ra+up,6,1,"#fff");
  px(g,22+A.rax,5+A.ra+up,5,6,"#ff5a1a"); px(g,22+A.rax,6+A.ra+up,3,4,"#fff");
  px(g,21+A.rax,11+A.ra+up,6,1,"#8a6a1a");
  // split mitre + face
  px(g,11+A.hx,1+hb,10,7,gold); px(g,11+A.hx,1+hb,10,1,"#fff");
  px(g,15+A.hx,1+hb,2,7,robe);
  px(g,11+A.hx,7+hb,10,2,"#ff5a1a");
  face(g,12+A.hx,8+hb,{skin, lite:skinL, dk:skinD, blush:"#e8a080", iris:"#3a1a08", brow:"#3a1a08", lip:"#7a2a10"},P.atk);
  px(g,14+A.hx,10+hb,2,2,"#1a0a04"); px(g,18+A.hx,10+hb,2,2,"#1a0a04");
  px(g,14+A.hx,10+hb,1,1,"#ff7a2a"); px(g,18+A.hx,10+hb,1,1,"#ff7a2a");
  px(g,15+A.hx,2+hb,2,3,"#ff5a1a"); px(g,15+A.hx,2+hb,1,1,"#fff");
};

/* ============ GODDESS OF DAWN — herald of morning, long legs (bare + stocking) ============ */
D.goddess = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const hair="#f0c94e", hairD="#c9962e", hairL="#ffe9a0";
  const rib="#2a4ad0", ribD="#1a2a8a", ribL="#7a9bff";
  const skin="#f6d3b3", skinD="#e0a878";
  const dress="#f7f3ea", dressD="#d8cfc0", fold="#c9bda8", frill="#fffdf6";
  const gold="#d8a018", goldL="#f6d34e", goldD="#8a6410";
  const sleeve="#f2ede2", sleeveD="#cfc4b2";
  g.fillStyle="rgba(255,214,120,0.22)"; g.beginPath(); g.ellipse(16,20+hb,10,15,0,0,7); g.fill();
  g.fillStyle="rgba(255,240,200,0.16)"; g.beginPath(); g.ellipse(16,22+hb,6,11,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.28)"; g.beginPath(); g.ellipse(16,38,6,2,0,0,7); g.fill();
  px(g,10,0,5,1,goldD); px(g,18,0,4,1,goldD);
  px(g,11,0,3,1,goldL); px(g,18,0,2,1,goldL);
  px(g,10,1,1,2,goldD); px(g,22,1,1,2,goldD);
  // LONG LEGS: bare leg y26-38 + stocking leg y26-38 (12px each)
  px(g,18+A.rx,26+A.rd,3,10,skin); px(g,20+A.rx,26+A.rd,1,10,skinD);
  px(g,18+A.rx,36+A.rd,3,2,skin);
  px(g,12+A.lx,26+A.ld,3,5,skin); px(g,14+A.lx,26+A.ld,1,5,skinD);
  px(g,12+A.lx,30+A.ld,4,2,gold); px(g,12+A.lx,30+A.ld,4,1,goldL); px(g,12+A.lx,31+A.ld,4,1,goldD);
  px(g,12+A.lx,32+A.ld,3,4,"#f4f0e8"); px(g,14+A.lx,32+A.ld,1,4,"#cfc6b8");
  px(g,12+A.lx,32+A.ld,3,1,"#fff");
  px(g,11+A.lx,36+A.ld,5,2,"#8a5a33"); px(g,17+A.rx,36+A.rd,5,2,"#8a5a33");
  px(g,11+A.lx,36+A.ld,2,1,"#fff");
  // skirt: back drape + front drape over the long legs + frill hem + side bow
  px(g,9,24,14,12,dress); px(g,9,24,1,12,dressD); px(g,22,24,1,12,dressD);
  px(g,10,24,13,1,frill);
  px(g,13,24,1,11,fold); px(g,18,24,1,11,fold);
  px(g,11,30,2,1,dressD); px(g,18,31,3,1,dressD);
  px(g,9,34,2,2,frill); px(g,12,35,2,2,frill); px(g,15,35,2,2,frill); px(g,18,35,2,2,frill); px(g,22,34,2,2,frill);
  px(g,7,23,2,4,dress); px(g,7,23,2,1,frill);
  px(g,10,24,2,3,dress); px(g,9,25,2,2,goldD); px(g,10,25,2,2,gold);
  // long arms: shoulder -> armlet -> sleeve -> hand; dawnblade right
  const sw=P.atk?-3:0;
  px(g,9+A.lax,15+A.la,3,3,skin); px(g,20+A.rax,15+A.ra+sw,3,3,skin);
  px(g,9+A.lax,17+A.la,3,2,gold); px(g,20+A.rax,17+A.ra+sw,3,2,gold);
  px(g,7+A.lax,19+A.la,2,9,sleeve); px(g,7+A.lax,19+A.la,1,9,sleeveD);
  px(g,22+A.rax,19+A.ra+sw,2,9,sleeve); px(g,24+A.rax,19+A.ra+sw,1,9,sleeveD);
  px(g,7+A.lax,28+A.la,2,3,skin); px(g,22+A.rax,28+A.ra+sw,2,3,skin);
  px(g,24+A.rax,14+A.ra+sw,2,14,"#dfe8f2"); px(g,24+A.rax,14+A.ra+sw,1,14,"#fff");
  px(g,23+A.rax,28+A.ra+sw,3,2,gold); px(g,24+A.rax,30+A.ra+sw,2,2,"#4a3a20");
  // slim bodice y14-24 + gold waistband
  px(g,11,14,10,10,dress); px(g,11,14,1,10,dressD); px(g,20,14,1,10,dressD);
  px(g,13,13,2,3,dress); px(g,18,13,2,3,dress);
  px(g,15,15,2,4,fold);
  px(g,12,19,3,1,"#e4dac8"); px(g,17,19,3,1,"#e4dac8");
  px(g,11,22,10,2,gold); px(g,11,22,10,1,goldL); px(g,11,23,10,1,goldD);
  px(g,15,22,2,1,"#fff");
  px(g,14+A.hx,12+hb,3,2,skin);
  face(g,12+A.hx,5+hb,{skin, lite:"#fff2e2", dk:skinD, blush:"#f0a090", iris:"#d8a018", brow:"#c9962e", lip:"#c06060"},P.atk);
  px(g,10+A.hx,3+hb,11,3,hair); px(g,10+A.hx,3+hb,11,1,hairL);
  px(g,10+A.hx,4+hb,2,9,hair); px(g,20+A.hx,4+hb,2,9,hair);
  px(g,10+A.hx,4+hb,1,9,hairD); px(g,22+A.hx,4+hb,1,9,hairD);
  px(g,11+A.hx,5+hb,10,2,hair); px(g,12+A.hx,6+hb,2,1,hairL); px(g,17+A.hx,6+hb,2,1,hairL);
  px(g,11+A.hx,7+hb,2,5,hair); px(g,19+A.hx,7+hb,2,5,hair);
  px(g,21+A.hx,1+hb,2,3,rib); px(g,23+A.hx,2+hb,2,3,rib);
  px(g,21+A.hx,1+hb,2,1,ribL); px(g,22+A.hx,5+hb,1,3,rib);
  px(g,6,20,1,1,goldL); px(g,26,22,1,1,"#fff"); px(g,24,33,1,1,goldL);
};

/* ============ PETER THE FALLEN — void tyrant, long iron-greave legs ============ */
D.peter_the_fallen = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const WA=Wflap(P);
  const fl=(P.f%2===0), beat=(P.atk||(P.f%4<2));
  g.fillStyle="rgba(122,43,255,0.30)"; g.beginPath(); g.ellipse(16,22+hb,11,15,0,0,7); g.fill();
  g.fillStyle="rgba(255,42,90,0.14)"; g.beginPath(); g.ellipse(16,24+hb,8,11,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.35)"; g.beginPath(); g.ellipse(16,37,11,2.6,0,0,7); g.fill();
  px(g,6,36,19,2,"#3a060c"); px(g,8,36,16,1,"#a01212");
  px(g,fl?6:26,fl?14:10,1,1,"#d08aff"); px(g,fl?26:7,fl?8:20,1,1,"#a04aff");
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?10:22,20); g.rotate(s<0?WA-0.18:-WA+0.18); g.translate(s<0?-10:-22,-20);
    const bx=s<0?3:22;
    px(g,bx,8,7,16,"#0a0612"); px(g,bx+1,10,5,12,"#1e1030");
    px(g,bx+(s<0?0:6),8,1,16,"#3a2a5a"); px(g,bx+(s<0?0:6),8,1,8,"#8a4aff");
    px(g,bx+(s<0?3:3),12,1,5,"#5a2a7a");
    px(g,bx+(s<0?2:3),16,2,4,"#7a0f24"); px(g,bx+(s<0?2:3),20,2,1,"#ff2a5a");
    g.restore();
  }
  const horns=[[6,9,2,2],[8,5,2,4],[11,2,2,6],[18,2,2,6],[21,5,2,4],[25,9,2,2]];
  for(const [hx,hy,hw,hh] of horns){
    px(g,hx+A.hx,hy+hb,hw,hh,"#e8e0d0");
    px(g,hx+A.hx,hy+hb+hh-1,hw,1,"#8a8078"); px(g,hx+A.hx,hy+hb,hw,1,"#fff");
    px(g,hx+A.hx,hy+hb,1,2,"#a04aff");
  }
  g.fillStyle="rgba(160,74,255,0.5)"; g.beginPath(); g.arc(16,3+hb,7,0,7); g.fill();
  px(g,10,0,3,1,"#d08aff"); px(g,19,0,3,1,"#d08aff");
  px(g,4,4,2,3,"#a04aff"); px(g,4,4,2,1,"#fff");
  px(g,26,4,2,3,"#ff2a5a"); px(g,26,4,2,1,"#fff");
  // LONG LEGS: armored thigh y26-31, greave y31-36, boot y36-38
  px(g,11+A.lx,26+A.ld,3,6,"#14141c"); px(g,11+A.lx,26+A.ld,1,6,"#2e2e40");
  px(g,18+A.rx,26+A.rd,3,6,"#14141c"); px(g,20+A.rx,26+A.rd,1,6,"#000");
  px(g,13+A.lx,27+A.ld,1,4,"#7a2bff"); px(g,18+A.rx,27+A.rd,1,4,"#ff2a5a");
  px(g,11+A.lx,31+A.ld,3,5,"#0c0c14"); px(g,18+A.rx,31+A.rd,3,5,"#0c0c14");
  px(g,12+A.lx,31+A.ld,2,2,"#e8e0d0"); px(g,18+A.rx,31+A.rd,2,2,"#e8e0d0");
  px(g,10+A.lx,36+A.ld,5,2,"#050508"); px(g,17+A.rx,36+A.rd,5,2,"#050508");
  px(g,10+A.lx,36+A.ld,5,1,"#5a2a7a");
  // slim torso y15-26 + chest maw + magma cracks
  px(g,10,15,11,11,"#101018"); px(g,10,15,11,1,"#3a3a4e"); px(g,10,25,11,1,"#000");
  px(g,10,15,1,11,"#2e2e3e"); px(g,21,15,1,11,"#000");
  px(g,12,17,1,6,"#5a2fb0"); px(g,19,17,1,6,"#ff2a5a");
  px(g,13,19,6,6,"#0d0312"); px(g,13,19,6,1,"#a04aff"); px(g,13,24,6,1,"#5a0f24");
  const hh2=beat?3:2;
  px(g,14,20,3,hh2,"#ff2a5a"); px(g,15,21,2,1,"#fff");
  for(let x=12;x<19;x+=1) px(g,x,19,1,1,"#fff");
  for(let x=13;x<19;x+=2) px(g,x,24,1,1,"#e8e0d0");
  // pauldrons + long arms + blade
  px(g,5,13,5,6,"#14141c"); px(g,22,13,5,6,"#14141c");
  px(g,5,13,5,1,"#4a4a5e"); px(g,22,13,5,1,"#4a4a5e");
  px(g,5+A.lax,19+A.la,2,8,"#101018"); px(g,5+A.lax,27+A.la,3,3,"#1c1c26");
  px(g,5+A.lax,30+A.la,2,4,"#cfc4b8"); px(g,6+A.lax,30+A.la,2,4,"#fff");
  px(g,5+A.lax,33+A.la,3,1,"#ff2a5a");
  const swM=P.atk?-4:0;
  g.fillStyle="rgba(160,74,255,0.40)"; g.beginPath(); g.ellipse(26,14+swM,5,10,0.2,0,7); g.fill();
  px(g,22+A.rax,18+A.ra+swM,3,8,"#101018");
  px(g,22+A.rax,25+A.ra+swM,3,3,"#1c1c26");
  px(g,23,6+swM,1,18,"#5a2fb0"); px(g,28,6+swM,1,18,"#5a2fb0");
  px(g,24,7+swM,1,18,"#2a1a4a"); px(g,25,5+swM,2,20,"#a04aff");
  px(g,26,6+swM,1,19,"#fff"); px(g,26,7+swM,1,16,"#ff2a5a");
  px(g,25,4+swM,2,2,"#fff"); px(g,24,3+swM,3,2,"#d08aff");
  px(g,23,24+swM,4,2,"#2a1a4a");
  const MX=11+A.hx, MY=6+hb;
  px(g,MX,MY,10,11,"#06060c"); px(g,MX,MY,10,2,"#000");
  px(g,MX,MY,1,11,"#14141c");
  px(g,MX+1,MY+3,4,1,"#000"); px(g,MX+5,MY+3,4,1,"#000");
  px(g,MX+1,MY+4,4,1,"#7a2bff"); px(g,MX+5,MY+4,4,1,"#7a2bff");
  if(P.atk){ px(g,MX+1,MY+5,4,2,"#fff"); px(g,MX+5,MY+5,4,2,"#fff"); }
  else{ px(g,MX+1,MY+5,4,2,"#5a1ac8"); px(g,MX+2,MY+5,2,1,"#fff"); px(g,MX+6,MY+5,2,1,"#fff"); }
  px(g,MX+2,MY+7,1,4,"#7a2bff"); px(g,MX+7,MY+7,1,4,"#7a2bff");
  px(g,MX+4,MY+1,2,3,"#ff2a5a"); px(g,MX+4,MY+2,2,1,"#ffd0e0");
  px(g,MX+2,MY+12,6,2,"#000");
  for(let x=0;x<6;x+=2) px(g,MX+2+x,MY+12,1,1,"#fff");
  px(g,MX+1,MY+12,1,2,"#ff2a5a"); px(g,MX+8,MY+12,1,2,"#ff2a5a");
}

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="PROP|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
    let hit=null; try{ hit=cache.get(ck); }catch(e){}
    if(hit) return hit;
    // Paint thin-by-default geometry straight into the actor canvas.
    const c=cv(); const g2=c.getContext("2d"); g2.imageSmoothingEnabled=false;
    try{g2.setTransform((window.__ACTOR_SS||2),0,0,(window.__ACTOR_SS||2),0,0);}catch(__eSS){}g2.clearRect(0,0,32,40);
    try{ D[kind](g2,tint||"#fff",P); }catch(e){}
    let out=c; try{ out=window.Sprites.genderFX(c,gen); }catch(e){}
    try{ cache.set(ck,out); if(cache.size>800) cache.delete(cache.keys().next().value); }catch(e){}
    return out;
  }
  return prev.call(this,kind,tint,seed,gear,app,gen,ph);
};
window.__bossPropFixLoaded = true;
})();
