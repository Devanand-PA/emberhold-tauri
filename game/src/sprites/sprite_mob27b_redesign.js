/* src/sprites/sprite_mob27b_redesign.js — MOB REDESIGN batch B (13/27).
 * Same bar as batch A. Fixes: gnoll + gorgon heads CONNECTED; infernal burns
 * GREEN flames; kappa/lurker/maw/mage/golem are full rebuilds, not touch-ups.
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
function A_of(P){ try{ return window.Anim.limb(P); }catch(e){ return {lx:0,rx:0,ld:0,rd:0,lax:0,rax:0,la:0,ra:0,hx:0}; } }
function Hb_of(P){ try{ return window.Anim.hbob(P); }catch(e){ return 0; } }
function Sg(P,a,b){ try{ return window.Anim.seg(P,a,b); }catch(e){ return 0; } }
function Q_of(P){ try{ return window.Anim.quad(P); }catch(e){ return {d1:0,d2:0,x1:0,x2:0}; } }
const D = {};

/* ============ 15. GILDED STAG v3 — antlered sunrise ============ */
D.gilded_stag = (g,tint,ph)=>{
  const P=P_of(ph);
  const Q=Q_of(P), hb=Hb_of(P);
  const coat=tint&&tint!=="#ffffff"?tint:"#e8d090", dark="#a8843e", lite="#fff2c8", hoof="#4a3a22", eye="#2a1a08", gold="#f6d34e";
  aura(g,hb,"rgba(255,215,130,0.22)","rgba(255,240,200,0.12)");
  spark(g,[3,12,gold],[28,8,"#fff"],[26,33,gold]);
  px(g,9+Q.x1,28+Q.d1,3,6,coat); px(g,20+Q.x2,28+Q.d2,3,6,coat);
  px(g,13,29,3,5,coat); px(g,16,29,3,5,coat);
  px(g,9+Q.x1,30+Q.d1,1,4,dark); px(g,22+Q.x2,30+Q.d2,1,4,dark);
  px(g,9+Q.x1,34+Q.d1,3,2,hoof); px(g,20+Q.x2,34+Q.d2,3,2,hoof);
  px(g,13,34,3,2,hoof); px(g,16,34,3,2,hoof);
  px(g,9+Q.x1,34+Q.d1,3,1,gold); px(g,20+Q.x2,34+Q.d2,3,1,gold);
  // body + gilded filigree + dawn runes + belly light + back shade
  px(g,8,20,16,9,coat); px(g,8,20,16,2,lite); px(g,8,27,16,2,dark);
  px(g,8,20,1,9,dark); px(g,23,20,1,9,dark);
  px(g,10,22,2,2,lite); px(g,14,22,2,2,lite); px(g,18,22,2,2,lite);
  px(g,11,24,2,1,dark); px(g,16,24,2,1,dark);
  px(g,10,21,6,1,gold); px(g,15,23,4,1,gold); px(g,12,25,3,1,"#c9962e");
  px(g,13,22,1,2,"#7a5a10"); px(g,17,22,1,2,"#7a5a10");
  px(g,10,26,3,1,lite);
  px(g,5,21,3,4,coat); px(g,5,24,3,1,lite); px(g,5,21,1,4,dark);
  // neck + head + muzzle, neck MEETS barrel with overlap
  px(g,17,18,5,5,coat); px(g,17,18,5,1,lite);
  px(g,19,12,6,9,coat); px(g,19,12,1,9,dark); px(g,19,12,6,1,lite);
  px(g,18,10,9,8,coat); px(g,18,10,9,1,lite);
  px(g,22,14,6,4,coat); px(g,22,14,6,1,lite); px(g,26,15,2,2,hoof);
  px(g,25,17,2,1,"#7a3a22");
  px(g,20,11,3,1,"#3a2410"); px(g,24,11,1,1,"#3a2410");
  px(g,20,12,3,3,"#4a2f10"); px(g,24,12,2,2,"#4a2f10");
  px(g,20,12,1,1,"#fff"); px(g,24,12,1,1,"#fff");
  px(g,20,13,1,2,"#111");
  px(g,19,14,1,1,"#ffb0c0"); px(g,26,14,1,1,"#ffb0c0");
  px(g,17,8,3,4,coat); px(g,25,8,3,4,coat); px(g,17,8,3,1,lite); px(g,25,8,3,1,lite);
  px(g,18,8,1,2,dark); px(g,26,8,1,2,dark);
  // BRANCHED antlers: main beams + 3 tines each + gold leaf buds + glow
  px(g,15,2,3,7,dark); px(g,24,2,3,7,dark); px(g,15,2,3,1,lite); px(g,24,2,3,1,lite);
  px(g,12,4,3,2,dark); px(g,17,3,3,2,dark); px(g,22,3,3,2,dark); px(g,27,4,3,2,dark);
  px(g,12,3,2,2,gold); px(g,18,1,2,2,gold); px(g,22,1,2,2,gold); px(g,28,3,2,2,gold);
  px(g,12,3,1,1,"#fff"); px(g,22,1,1,1,"#fff");
  px(g,15,0,2,2,gold); px(g,24,0,2,2,gold);
  if(P.atk){ px(g,14,0,2,1,"#fff"); px(g,24,0,2,1,"#fff"); }
};

/* ============ 16. GLASS MAW v2 — glass jaw beast, hinged maw ============ */
D.glass_maw = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P);
  const skin=tint&&tint!=="#ffffff"?tint:"#413a5e", dk=shade(skin,-20), lite="#b0a6ff";
  aura(g,Hb_of(P),"rgba(150,140,220,0.20)","rgba(150,140,220,0.08)");
  spark(g,[3,16,lite],[28,10,"#fff"],[26,33,lite]);
  const sw=Sg(P,0,1);
  px(g,1+sw,22,4,3,dk); px(g,0+sw,20,3,3,dk); px(g,0+sw,20,3,1,lite);
  // body: armored torso + violet veins + belly glass + back shards
  px(g,5,23,20,8,skin); px(g,5,23,20,2,lite); px(g,5,29,20,2,dk);
  px(g,5,23,2,8,dk); px(g,23,23,2,8,dk);
  px(g,8,25,4,1,lite); px(g,14,27,4,1,"#d0c8ff"); px(g,18,25,2,2,lite);
  px(g,9,26,1,3,dk); px(g,13,26,1,3,dk); px(g,17,26,1,3,dk);
  px(g,9,29,8,1,"#d0c8ff");
  px(g,8,21,3,3,dk); px(g,13,20,3,4,dk); px(g,18,21,3,3,dk);
  px(g,8,21,3,1,lite); px(g,13,20,3,1,lite);
  // clawed legs ride the stride
  px(g,7+Q.x1,30+Q.d1,3,5,dk); px(g,12+Q.x2,30+Q.d2,3,5,dk); px(g,17+Q.x1,30+Q.d1,3,5,dk); px(g,21+Q.x2,30+Q.d2,3,5,dk);
  px(g,7+Q.x1,33+Q.d1,3,2,"#d0c8ff"); px(g,21+Q.x2,33+Q.d2,3,2,"#d0c8ff");
  // head + shard brow + glowing core eye + nostril
  px(g,20,14,10,11,skin); px(g,21,15,8,2,lite); px(g,20,23,10,2,dk);
  px(g,20,14,1,11,dk); px(g,29,14,1,11,dk);
  px(g,19,12,3,4,lite); px(g,28,12,3,4,lite); px(g,19,12,3,1,"#fff"); px(g,28,12,3,1,"#fff");
  g.fillStyle="#d0c8ff"; g.fillRect(22,17,3,3); g.fillStyle="#111"; g.fillRect(23,18,1,2);
  g.fillStyle="#fff"; g.fillRect(22,17,1,1);
  px(g,22,16,4,1,dk); px(g,26,20,2,1,"#5a5078");
  // HINGED JAW: opens on atk, triple shard teeth + throat glow
  const open=P.atk?4:1;
  px(g,24,21,7,3+open,dk); px(g,24,20,7,1,lite);
  px(g,25,22,1,2+open,"#fff"); px(g,27,22,1,2+open,"#fff"); px(g,29,22,1,2+open,"#fff");
  px(g,25,21,1,1,lite); px(g,27,21,1,1,lite);
  px(g,25,24+open,5,1,"#8a7bff");
};

/* ============ 17. GNOLL v2 (FIX: neck CONNECTS head to torso) ============ */
D.gnoll = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const fur=tint&&tint!=="#ffffff"?tint:"#9a7a4a", dk="#5a3a22", lite="#d8b878", cream="#efe0c0";
  aura(g,hb,"rgba(216,184,120,0.20)","rgba(255,240,200,0.12)");
  spark(g,[3,20,lite],[28,18,"#fff"],[26,33,lite]);
  px(g,10+A.lx,29+A.ld,4,6,fur); px(g,18+A.rx,29+A.rd,4,6,fur);
  px(g,10+A.lx,29+A.ld,1,6,lite); px(g,21+A.rx,29+A.rd,1,6,dk);
  px(g,9+A.lx,34+A.ld,6,2,dk); px(g,17+A.rx,34+A.rd,6,2,dk);
  px(g,9+A.lx,34+A.ld,2,1,cream);
  px(g,11+A.lx,31+A.ld,1,2,dk); px(g,19+A.rx,31+A.rd,1,2,dk);
  // torso: spotted hide + mane + bone necklace + war paint
  px(g,9,20,14,11,fur); px(g,9,20,14,2,lite); px(g,9,29,14,2,dk);
  px(g,9,20,2,11,dk); px(g,21,20,2,11,dk);
  px(g,12,22,2,2,dk); px(g,16,23,2,2,dk); px(g,19,22,2,2,dk); px(g,13,26,2,2,dk); px(g,18,27,2,2,dk);
  px(g,12,20,8,3,dk); px(g,13,20,6,1,"#7a5a33");
  px(g,13,24,6,2,cream); px(g,14,24,1,1,dk); px(g,17,24,1,1,dk);
  px(g,14,25,2,1,"#c93b3b");
  // arms: left buckler, right bone spear (raises on atk)
  px(g,5+A.lax,21+A.la,4,6,fur); px(g,23+A.rax,21+A.ra,4,6,fur);
  px(g,5+A.lax,21+A.la,1,6,lite);
  px(g,3+A.lax,24+A.la,4,7,"#6b4226"); px(g,3+A.lax,24+A.la,4,1,"#a97648");
  px(g,4+A.lax,26+A.la,2,3,cream);
  px(g,3+A.lax,24+A.la,4,1,"#d9c9a0");
  const sw=P.atk?-6:0;
  px(g,25+A.rax,8+A.ra+sw,2,16,"#6b4226"); px(g,25+A.rax,8+A.ra+sw,1,16,"#a97648");
  px(g,24+A.rax,5+A.ra+sw,4,4,"#e8e0d0"); px(g,24+A.rax,5+A.ra+sw,4,1,"#fff");
  px(g,25+A.rax,6+A.ra+sw,2,2,dk);
  // NECK BRIDGE (the fix)
  px(g,13+A.hx,16+hb,6,5,fur); px(g,13+A.hx,16+hb,1,5,dk); px(g,18+A.hx,16+hb,1,5,dk);
  px(g,14+A.hx,17+hb,4,2,"#7a5a33");
  // hyena head: muzzle + laughing grin + goddess eyes + round ears + mohawk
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
  px(g,8+A.hx,5+hb,4,5,fur); px(g,8+A.hx,5+hb,4,1,lite); px(g,9+A.hx,6+hb,2,3,dk);
  px(g,20+A.hx,5+hb,4,5,fur); px(g,20+A.hx,5+hb,4,1,lite); px(g,21+A.hx,6+hb,2,3,dk);
  px(g,14+A.hx,3+hb,4,3,dk); px(g,15+A.hx,2+hb,2,2,"#7a5a33");
};

/* ============ 18. GORGON SPAWN v3 (FIX: neck bridge; snake crown) ============ */
D.gorgon_spawn = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const body=tint&&tint!=="#ffffff"?tint:"#6aa84f", dk=shade(body,-35), lite=shade(body,30);
  aura(g,hb,"rgba(120,220,120,0.18)","rgba(120,220,120,0.08)");
  spark(g,[4,12,"#7dff9b"],[28,10,"#fff"],[26,33,"#7dff9b"]);
  // coils: scaled + bands + belly + tail rattle
  px(g,8,28,16,8,dk); px(g,10,26,12,6,body); px(g,10,26,12,1,lite);
  px(g,8,30,2,5,dk); px(g,22,30,2,5,dk);
  px(g,12,27,3,2,"#397a3a"); px(g,17,27,3,2,"#397a3a");
  px(g,11,29,4,1,"#d9e8c9"); px(g,18,29,2,1,"#7dff9b");
  // torso: scaled + serpent arms + clawed fingers
  px(g,11,16,10,13,body); px(g,12,17,8,10,lite);
  px(g,11,16,2,13,dk); px(g,19,16,2,13,dk);
  px(g,9,18,2,7,"#e8c9a0"); px(g,21,18,2,7,"#e8c9a0");
  px(g,5,20,3,6,body); px(g,24,20,3,6,body); px(g,5,20,3,1,lite); px(g,24,20,3,1,lite);
  px(g,4+A.lax,25+A.la,2,2,"#e8e0d0"); px(g,26+A.rax,25+A.ra,2,2,"#e8e0d0");
  // NECK BRIDGE
  px(g,13,14,6,4,"#f2c9a0"); px(g,13,15,6,1,"#d89a80");
  // girl face: pale + GREEN STONE GAZE + serpent slit pupils + fanged pout
  px(g,11,8,10,8,"#f2c9a0"); px(g,11,8,10,1,"#ffe0c0"); px(g,11,14,10,2,"#d89a80");
  g.fillStyle="#7dff9b"; g.fillRect(12,10,3,3); g.fillRect(17,10,3,2);
  g.fillStyle="#111"; g.fillRect(13,11,1,2); g.fillRect(17,11,1,1);
  g.fillStyle="#fff"; g.fillRect(12,10,1,1); g.fillRect(17,10,1,1);
  px(g,12,9,3,1,"#3a2a1a"); px(g,17,9,2,1,"#3a2a1a");
  px(g,12,13,2,1,"#e89090"); px(g,18,13,2,1,"#e89090");
  if(P.atk){ px(g,14,14,4,2,"#5a0a1a"); px(g,15,14,2,1,"#ff6a8a"); }
  else px(g,14,14,4,1,"#a02040");
  // SNAKE CROWN: 7 stalks with heads + eyes + tongues + scales
  for(let i=0;i<7;i++){ const sx=3+i*4;
    px(g,sx,0,3,9,"#2e7d46"); px(g,sx,0,3,1,"#7ac97a"); px(g,sx,4,1,5,"#1e5a30");
    px(g,sx-1,7,5,4,"#2e7d46"); px(g,sx,8,3,2,"#7ac97a");
    g.fillStyle="#ffe14d"; g.fillRect(sx,8,1,1); g.fillRect(sx+2,8,1,1);
    g.fillStyle="#111"; g.fillRect(sx,8,1,1);
    px(g,sx+1,11,1,2,"#ff6b6b");
  }
};

/* ============ 19. GUT LURKER v2 — intestinal serpent ============ */
D.gut_lurker = (g,tint,ph)=>{
  const P=P_of(ph);
  const sw0=Sg(P,0,1), sw1=Sg(P,2,1);
  const skin=tint&&tint!=="#ffffff"?tint:"#8a3a4a", dk=shade(skin,-40), lite=shade(skin,30);
  aura(g,Hb_of(P),"rgba(255,100,120,0.18)","rgba(255,100,120,0.08)");
  spark(g,[3,18,"#ff8a9a"],[28,12,"#fff"],[26,33,"#7dff9b"]);
  const hd=P.moving?sw1:0;
  // coils: gut folds + bile sacs + glints + mucus shine
  px(g,4+sw0,29,22,5,dk); px(g,5+sw0,29,20,1,skin); px(g,5+sw0,32,20,1,"#3c1620");
  px(g,7+sw0,30,3,2,"#7a8a2a"); px(g,14+sw0,30,3,2,"#7a8a2a"); px(g,21+sw0,30,2,2,"#7a8a2a");
  px(g,8+sw0,30,1,1,"#d0e86a"); px(g,15+sw0,30,1,1,"#d0e86a");
  px(g,9+sw0,29,2,1,lite); px(g,16+sw0,29,2,1,lite);
  for(let i=0;i<4;i++) px(g,7+i*5+sw0,29,1,3,"rgba(0,0,0,0.25)");
  // neck + head ride the wave
  px(g,20+hd,15,6,13,skin); px(g,21+hd,16,2,10,lite); px(g,25+hd,15,1,13,dk);
  px(g,20+hd,22,6,1,"#5a1a2a");
  px(g,20+hd,10,10,1,lite);
  px(g,19+hd,10,10,8,skin); px(g,20+hd,11,8,2,lite); px(g,19+hd,16,10,2,dk);
  for(let i=0;i<3;i++){ px(g,20+i*3+hd,12,1,3,"#5a1a2a"); px(g,20+i*3+hd,12,1,1,lite); }
  g.fillStyle="#ff8a5a"; g.fillRect(21+hd,13,2,2); g.fillRect(25+hd,13,2,2);
  g.fillStyle="#111"; g.fillRect(21+hd,13,1,2);
  g.fillStyle="#fff"; g.fillRect(21+hd,13,1,1); g.fillRect(25+hd,13,1,1);
  px(g,22+hd,15,4,1,"#5a1a2a");
  // gnarl teeth + maw (gapes on atk, bile drool)
  if(!P.atk){ px(g,21+hd,17,6,1,dk); px(g,22+hd,17,1,1,"#fff"); px(g,25+hd,17,1,1,"#fff"); }
  else{ px(g,20+hd,17,4,3,dk); px(g,24+hd,17,4,3,dk); px(g,21+hd,18,2,2,"#7dff9b"); px(g,25+hd,18,1,2,"#fff"); px(g,22+hd,20,2,2,"#7dff9b"); }
  px(g,21+hd,21,2,3,"#7a8a2a"); px(g,21+hd,21,1,1,"#d0e86a");
};

/* ============ 20. HALO FINCH v2 — dawn songbird ============ */
D.halo_finch = (g,t,ph)=>{
  const P=P_of(ph);
  const W2=Math.round((function(){ try{ return window.Anim.flap(P)*4; }catch(e){ return 0; } })());
  const y=tint0(t), yD="#e8b83e", eye="#222";
  function tint0(tt){ return (tt&&tt!=="#ffffff")?tt:"#ffe9a0"; }
  aura(g,Hb_of(P),"rgba(255,230,150,0.20)","rgba(255,230,150,0.08)");
  spark(g,[4,10,"#f6d34e"],[28,8,"#fff"],[26,33,"#f6d34e"]);
  // dawn halo with rays
  px(g,12,2,8,2,"#f6d34e"); px(g,13,1,6,1,"#fff"); px(g,12,4,8,1,"#d8a018");
  px(g,11,2,1,2,"#d8a018"); px(g,20,2,1,2,"#d8a018");
  px(g,15,0,2,2,"#f6d34e"); px(g,15,0,1,1,"#fff");
  // layered wings: covert + 2 feather rows + dark trailing edge + tips
  px(g,3-W2,16,7,3,"#fff"); px(g,3-W2,19,7,3,"#f2ecdc"); px(g,3-W2,21,7,1,"#d8ccb0");
  px(g,3-W2,22,2,3,"#f2ecdc"); px(g,6-W2,22,2,3,"#e8e0cc"); px(g,9-W2,22,1,2,"#d8ccb0");
  px(g,22+W2,16,7,3,"#fff"); px(g,22+W2,19,7,3,"#f2ecdc"); px(g,22+W2,21,7,1,"#d8ccb0");
  px(g,22+W2,22,2,3,"#f2ecdc"); px(g,25+W2,22,2,3,"#e8e0cc"); px(g,28+W2,22,1,2,"#d8ccb0");
  px(g,4-W2,16,2,2,"#fff"); px(g,26+W2,16,2,2,"#fff");
  // tail fan + belly + breast
  px(g,14,29,4,4,yD); px(g,14,29,4,1,y); px(g,13,32,2,2,"#b8860e"); px(g,17,32,2,2,"#b8860e");
  px(g,11,18,10,12,y); px(g,11,18,10,2,"#fff"); px(g,11,28,10,2,yD);
  px(g,11,18,2,12,"#d9c27f"); px(g,19,18,2,12,"#d9c27f");
  px(g,14,20,4,8,"#fff8ea"); px(g,14,20,4,1,"#fff");
  px(g,15,22,2,4,"#e8b83e");
  // neck + face: round eyes + glints + seed-cracker beak + song mouth
  px(g,13,16,6,3,y);
  px(g,13,21,2,2,eye); px(g,17,21,2,2,eye);
  px(g,13,21,1,1,"#fff"); px(g,17,21,1,1,"#fff");
  px(g,15,23,2,2,"#e08a2e"); px(g,15,23,2,1,"#f2b63a");
  if(P.atk){ px(g,14,25,4,2,"#7a4a10"); px(g,15,25,2,1,"#e08a2e"); px(g,25,8,1,2,"#f6d34e"); }
  else px(g,14,25,4,1,"#7a4a10");
  px(g,13,30,2,2,"#c9962e"); px(g,17,30,2,2,"#c9962e");
  px(g,12,20,1,1,"#ffb0c0"); px(g,19,20,1,1,"#ffb0c0");
};

/* ============ 21. INFERNAL v6 — GREEN-FLAME fiend (as requested) ============ */
D.infernal = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#3a5a3a", dk="#0e2a12", lite="#6a9a6a";
  const FL="#39ff6a", FLD="#0a8a3a", FLL="#c0ffd0", EMB="#eaffea";
  aura(g,hb,"rgba(57,255,106,0.20)","rgba(57,255,106,0.08)");
  spark(g,[3,24,FL],[28,20,"#fff"],[26,33,FL]);
  px(g,9+A.lx,28+A.ld,4,7,dk); px(g,19+A.rx,28+A.rd,4,7,dk);
  px(g,9+A.lx,28+A.ld,1,7,lite); px(g,22+A.rx,28+A.rd,1,7,"#000");
  px(g,8+A.lx,34+A.ld,6,2,"#061006"); px(g,17+A.rx,34+A.rd,6,2,"#061006");
  px(g,8+A.lx,34+A.ld,6,1,FL);
  // torso: charred plate + GREEN core furnace + veins
  px(g,7,16,18,13,"#241a12"); px(g,9,18,14,9,skin); px(g,10,19,12,7,FLD); px(g,11,20,10,2,"#fff");
  px(g,7,16,18,2,lite); px(g,7,27,18,2,dk);
  px(g,12,21,8,6,"#062a10"); px(g,13,22,6,4,FL); px(g,14,23,4,2,FLL); px(g,15,24,2,1,"#fff");
  for(let i=0;i<3;i++){ px(g,12,22+i*2,8,1,FLD); }
  px(g,9,17,2,2,FL); px(g,21,17,2,2,FL);
  // arms: charred + GREEN fist-flames (slam on atk)
  const sm=P.atk?-4:0;
  px(g,2+A.lax,18+A.la+sm,5,8,dk); px(g,1+A.lax,24+A.la+sm,7,5,skin);
  px(g,2+A.lax,25+A.la+sm,5,1,FL); px(g,2+A.lax,25+A.la+sm,2,1,"#fff");
  px(g,25+A.rax,18+A.ra+sm,5,8,dk); px(g,24+A.rax,24+A.ra+sm,7,5,skin);
  px(g,25+A.rax,25+A.ra+sm,5,1,FL); px(g,28+A.rax,25+A.ra+sm,2,1,"#fff");
  // GREEN flame crown + mane + tail tongues
  px(g,9,3+hb,4,6,FL); px(g,9,3+hb,4,1,FLL); px(g,19,3+hb,4,6,FL); px(g,20,3+hb,2,4,FLL);
  px(g,13,0+hb,6,5,FL); px(g,13,0+hb,6,1,"#fff"); px(g,15,1+hb,2,3,"#fff");
  px(g,7,20,3,8,FLD); px(g,7,20,3,1,FL); px(g,6,26,2,3,FL);
  // head: ember-dark + GREEN glowing eyes + fanged grin
  px(g,10,5+hb,12,12,skin); px(g,10,5+hb,12,2,"#7ac88a"); px(g,10,14+hb,12,2,dk);
  px(g,10,5+hb,2,12,dk); px(g,20,5+hb,2,12,dk);
  g.fillStyle=FLL; g.fillRect(12,9+hb,3,3); g.fillRect(18,9+hb,2,2);
  g.fillStyle="#061006"; g.fillRect(13,10+hb,1,2); g.fillRect(18,10+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12,9+hb,1,1);
  px(g,12,8+hb,3,1,dk); px(g,18,8+hb,3,1,dk);
  px(g,12,13+hb,8,3,dk); px(g,13,14+hb,6,1,FL); px(g,14,14+hb,1,2,"#fff"); px(g,17,14+hb,1,2,"#fff");
};

/* ============ 22. KAPPA v3 — river imp, full rebuild ============ */
D.kappa = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin=tint&&tint!=="#ffffff"?tint:"#4a8a5a", dk=shade(skin,-40), deep=shade(skin,-70), lite=shade(skin,35);
  aura(g,hb,"rgba(120,220,150,0.18)","rgba(120,220,150,0.08)");
  spark(g,[3,18,"#9adcff"],[28,14,"#fff"],[26,33,"#9adcff"]);
  // webbed legs + clawed feet + pond ripple
  px(g,11+A.lx,30+A.ld,4,6,dk); px(g,17+A.rx,30+A.rd,4,6,dk);
  px(g,10+A.lx,34+A.ld,6,2,"#1e3a24"); px(g,16+A.rx,34+A.rd,6,2,"#1e3a24");
  px(g,10+A.lx,33+A.ld,2,1,"#7ac97a"); px(g,17+A.rx,33+A.rd,2,1,"#7ac97a");
  px(g,8,35,16,1,"#7ad9f0"); px(g,10,36,12,1,"#2a8a8a");
  // torso: pot belly + SHELL PLATE back + hex scutes + pondweed sash
  px(g,9,20,14,12,skin); px(g,9,20,14,2,lite); px(g,9,29,14,2,dk);
  px(g,9,20,2,12,deep); px(g,21,20,2,12,deep);
  px(g,11,22,4,4,"#2e5a34"); px(g,17,22,4,4,"#2e5a34");
  px(g,12,23,2,2,"#5a8a4a"); px(g,18,23,2,2,"#5a8a4a");
  px(g,9,26,14,3,"#3a6a2a"); px(g,9,26,14,1,"#5da24a");
  px(g,12,27,2,1,"#7ac97a");
  px(g,13,24,6,3,"#d9e8c9"); px(g,14,25,4,1,"#8aa89a");
  // webbed arms + clawed hands (cucumber in left on idle)
  px(g,8,20,3,6,skin); px(g,21,20,3,6,skin);
  px(g,6+A.lax,24+A.la,3,4,skin); px(g,23+A.rax,24+A.ra,3,4,skin);
  px(g,6+A.lax,27+A.la,1,2,"#e8e0d0"); px(g,8+A.lax,27+A.la,1,2,"#e8e0d0");
  px(g,23+A.rax,27+A.ra,1,2,"#e8e0d0"); px(g,25+A.rax,27+A.ra,1,2,"#e8e0d0");
  if(!P.atk){ px(g,4+A.lax,25+A.la,3,4,"#2e7d2e"); px(g,4+A.lax,25+A.la,3,1,"#7ac97a"); px(g,5+A.lax,26+A.la,1,2,"#d9ff9d"); }
  // neck + beaked face + round pond eyes
  px(g,13,16,6,4,skin); px(g,14,17,4,1,deep);
  px(g,9,9,14,11,skin); px(g,9,9,14,2,lite); px(g,9,17,14,2,dk);
  px(g,13,16,6,3,"#e8d9a0"); px(g,14,17,4,1,"#8a7a3a");
  g.fillStyle="#ffe14d"; g.fillRect(12,12,2,2); g.fillRect(18,12,2,2);
  g.fillStyle="#111"; g.fillRect(12,12,1,2); g.fillRect(18,12,1,2);
  g.fillStyle="#fff"; g.fillRect(12,12,1,1); g.fillRect(18,12,1,1);
  px(g,12,11,3,1,deep); px(g,17,11,3,1,deep);
  px(g,14,18,4,1,"#3a5a3a");
  // WATER DISH on crown: porcelain rim + ripple + glint
  px(g,12,4,8,3,"#2a7a9a"); px(g,13,5,6,1,"#9adcff"); px(g,14,5,4,1,"#e8f8ff");
  px(g,15,5,2,1,"#fff"); px(g,12,4,8,1,"#e8f8ff"); px(g,12,6,8,1,"#1a4a5a");
  px(g,9,6,3,5,skin); px(g,20,6,3,5,skin);
};

/* ============ 23. LAMASSU CUB v3 — winged bull-calf with a child's vow ============ */
D.lamassu_cub = (g,tint,ph)=>{
  const P=P_of(ph);
  const Q=Q_of(P), hb=Hb_of(P);
  const hide=tint&&tint!=="#ffffff"?tint:"#d9c9a0", dark="#8a7a5a", lite="#f2e8d0";
  const wing="#fffdf6", wingD="#c9b896", gold="#d8a018", goldL="#f6d34e", skin="#d9a06b", skinD="#a86a3a";
  aura(g,hb,"rgba(220,190,140,0.20)","rgba(255,230,190,0.12)");
  spark(g,[3,14,goldL],[28,9,"#fff"],[26,33,goldL]);
  // layered feathered wings
  const W=P.atk?-2:(P.moving?[0,-2,0,1][P.f&3]:(P.idle?-2:1));
  for(const s of [-1,1]){
    const bx=s<0?0:20;
    px(g,bx,12+W,12,4,wing); px(g,bx,12+W,12,1,"#fff");
    px(g,bx+(s<0?1:2),16+W,9,3,wingD); px(g,bx+(s<0?1:2),18+W,9,1,dark);
    px(g,bx+(s<0?2:5),19+W,5,3,wing); px(g,bx+(s<0?2:5),21+W,5,1,wingD);
    px(g,bx+3,14+W,2,1,goldL);
  }
  // bull legs + hooves + fetlocks
  px(g,9+Q.x1,28+Q.d1,3,6,hide); px(g,20+Q.x2,28+Q.d2,3,6,hide);
  px(g,14,29,3,5,hide); px(g,17,29,3,5,hide);
  px(g,9+Q.x1,30+Q.d1,1,4,dark);
  px(g,9+Q.x1,34+Q.d1,3,2,"#4a3a22"); px(g,20+Q.x2,34+Q.d2,3,2,"#4a3a22");
  px(g,14,34,3,2,"#4a3a22"); px(g,17,34,3,2,"#4a3a22");
  // bull body + belly + back ridge + flank brand
  px(g,8,22,16,8,hide); px(g,8,22,16,1,lite); px(g,8,28,16,2,dark);
  px(g,8,22,1,8,dark); px(g,23,22,1,8,dark);
  px(g,10,24,3,2,lite); px(g,15,24,3,2,lite);
  px(g,12,25,3,2,gold); px(g,12,25,1,1,"#fff");
  // tail + tuft
  px(g,5,23,2,6,hide); px(g,4,28,4,3,dark); px(g,5,29,2,1,"#fff");
  // necklace of office + vow tablet
  px(g,17,22,7,1,gold); px(g,20,23,2,2,"#c93b3b"); px(g,21,23,1,1,"#fff");
  // bull neck MEETS human head: ruff + beard hint
  px(g,16,18,10,5,hide); px(g,16,18,10,1,lite); px(g,16,21,10,2,dark);
  px(g,18,22,6,1,skinD);
  // HUMAN CHILD head + horned cap + side locks + goddess face
  px(g,17,10,9,9,skin); px(g,17,10,9,1,"#f2cfa8"); px(g,17,17,9,2,skinD);
  px(g,17,8,9,4,dark); px(g,17,8,9,1,goldL);
  px(g,18,6,3,3,gold); px(g,22,6,3,3,gold); px(g,18,6,3,1,"#fff");
  px(g,16,11,2,7,skinD); px(g,24,11,2,7,skinD);
  px(g,16,16,2,2,"#5a3a1a"); px(g,24,16,2,2,"#5a3a1a");
  g.fillStyle=skin; g.fillRect(17,10,9,9);
  px(g,17,10,9,1,"#f2cfa8"); px(g,17,17,9,2,skinD);
  px(g,18,12,3,1,"#3a2410"); px(g,23,12,3,1,"#3a2410");
  px(g,18,13,3,2,"#4a2f10"); px(g,23,13,3,2,"#4a2f10");
  px(g,19,13,1,2,"#0a0a0a"); px(g,24,13,1,2,"#0a0a0a");
  px(g,18,13,1,1,"#fff"); px(g,23,13,1,1,"#fff");
  px(g,17,15,2,1,"#d08070"); px(g,25,15,2,1,"#d08070");
  if(P.atk){ px(g,20,16,4,2,"#4a1020"); px(g,21,16,2,1,"#a05a4a"); }
  else px(g,20,16,4,1,"#a05a4a");
  px(g,15,12,2,3,hide); px(g,25,12,2,3,hide);
  px(g,20,19,3,1,skinD);
};

/* ============ 24. MARROW MAGE v2 — skull-staff mage ============ */
D.marrow_mage = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin=tint&&tint!=="#ffffff"?tint:"#d8cdb4", dk=shade(skin,-45), deep="#5e5646";
  aura(g,hb,"rgba(200,180,220,0.18)","rgba(200,180,220,0.08)");
  spark(g,[3,18,"#c9a0ff"],[28,14,"#fff"],[26,33,"#c9a0ff"]);
  px(g,11+A.lx,30+A.ld,4,6,dk); px(g,17+A.rx,30+A.rd,4,6,dk);
  px(g,10+A.lx,34+A.ld,6,2,"#3a3428"); px(g,16+A.rx,34+A.rd,6,2,"#3a3428");
  px(g,10+A.lx,34+A.ld,6,1,skin);
  // ribbed robe + marrow crystal + hem runes
  px(g,9,19,14,12,skin); px(g,9,19,14,2,"#fff8e8"); px(g,9,29,14,2,dk);
  px(g,9,19,2,12,dk); px(g,21,19,2,12,dk);
  px(g,10,21,12,6,"#8a8078"); for(let i=0;i<3;i++) px(g,10,22+i*3,12,1,deep);
  px(g,10,21,12,1,"#fff");
  px(g,13,23,6,5,"#7a2bff"); px(g,14,24,4,3,"#c9a0ff"); px(g,15,24,2,2,"#fff");
  px(g,15,23,2,1,"#fff");
  px(g,10,30,3,1,"#7a2bff"); px(g,19,30,3,1,"#7a2bff");
  // bone bracers + skull staff (raises on atk)
  px(g,4+A.lax,24+A.la,3,6,dk); px(g,4+A.lax,24+A.la,3,1,"#e8e0d0");
  const up=P.atk?-5:0;
  px(g,25+A.rax,14+A.ra+up,2,14,"#5e5646");
  px(g,25+A.rax,14+A.ra+up,1,14,"#c9b896");
  px(g,23+A.rax,8+A.ra+up,6,7,"#e8e0d0"); px(g,23+A.rax,8+A.ra+up,6,1,"#fff");
  g.fillStyle="#1a1a1f"; g.fillRect(24+A.rax,10+A.ra+up,2,2); g.fillRect(27+A.rax,10+A.ra+up,1,2);
  g.fillStyle="#7a2bff"; g.fillRect(24+A.rax,10+A.ra+up,1,1);
  px(g,25+A.rax,12+A.ra+up,2,2,"#7a2bff"); px(g,25+A.rax,12+A.ra+up,1,1,"#fff");
  if(P.atk){ px(g,24+A.rax,6+A.ra+up,2,2,"#c9a0ff"); px(g,27+A.rax,6+A.ra+up,1,1,"#fff"); }
  // neck + skull-cap mage face: hollow eyes + violet glints + bone crown
  px(g,13+A.hx,15+hb,6,4,deep);
  px(g,10+A.hx,7+hb,12,11,"#e8d9b8"); px(g,10+A.hx,7+hb,12,1,"#fff2e0"); px(g,10+A.hx,15+hb,12,2,"#a89078");
  px(g,9+A.hx,4+hb,4,5,"#e8e0d0"); px(g,19+A.hx,4+hb,4,5,"#e8e0d0");
  px(g,9+A.hx,4+hb,4,1,"#fff"); px(g,19+A.hx,4+hb,4,1,"#fff");
  g.fillStyle="#1a1a1f"; g.fillRect(12+A.hx,11+hb,3,3); g.fillRect(18+A.hx,11+hb,2,3);
  g.fillStyle="#7a2bff"; g.fillRect(13+A.hx,12+hb,1,1);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,11+hb,1,1); g.fillRect(18+A.hx,11+hb,1,1);
  px(g,12+A.hx,10+hb,3,1,deep); px(g,17+A.hx,10+hb,3,1,deep);
  px(g,14+A.hx,15+hb,4,1,deep);
  px(g,12+A.hx,3+hb,2,2,"#7a2bff"); px(g,18+A.hx,3+hb,2,2,"#7a2bff"); px(g,13+A.hx,3+hb,1,1,"#fff");
};

/* ============ 25. MIRE LURKER v3 — bog hunter with lure ============ */
D.mire_lurker = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const skin=tint&&tint!=="#ffffff"?tint:"#5a7a4a", dk=shade(skin,-35), deep="#2a3a22", lite=shade(skin,30);
  aura(g,hb,"rgba(140,200,120,0.18)","rgba(140,200,120,0.08)");
  spark(g,[4,18,"#9adc9a"],[28,12,"#fff"],[26,33,"#d9ff9d"]);
  // quadruped legs paddle through mire + mud clods
  px(g,6+Q.x1,30+Q.d1,3,5,dk); px(g,11+Q.x2,30+Q.d2,3,5,dk); px(g,16+Q.x1,30+Q.d1,3,5,dk); px(g,21+Q.x2,30+Q.d2,3,5,dk);
  px(g,5+Q.x1,34+Q.d1,5,2,"#3a2a1a"); px(g,20+Q.x2,34+Q.d2,5,2,"#3a2a1a");
  px(g,4,32,24,3,"#4a3a22"); px(g,8,31,3,2,"#5a4a30");
  // body: murk hide + moss back + reed camouflage + belly
  px(g,6,24,19,8,skin); px(g,6,24,19,2,lite); px(g,6,30,19,2,dk);
  px(g,6,24,3,8,deep);
  px(g,8,20,12,3,"#2a4a3a"); px(g,9,19,3,3,"#d9ff9d"); px(g,14,19,2,2,"#3a6a2a");
  px(g,10,22,4,2,"#9adc9a"); px(g,10,22,2,1,"#fff");
  px(g,8,24,2,4,"#3a6a2a"); px(g,12,21,2,5,"#3a6a2a"); px(g,18,22,2,4,"#2e5a22");
  px(g,8,24,1,4,"#5da24a"); px(g,12,21,1,5,"#5da24a");
  // lure stalk NODS + glow bulb
  const nod=P.atk?2:(P.moving?((P.f&1)?1:-1):0);
  px(g,22,12+nod,4,6,"#9adc9a"); px(g,22,12+nod,4,2,"#d9ff9d");
  px(g,21,10+nod,6,4,"#d9ff9d"); px(g,22,11+nod,4,2,"#fff"); px(g,23,11+nod,2,2,"#3a6a2a");
  // head + murk eyes + fanged jaw
  px(g,22,16+hb,8,10,skin); px(g,23,17+hb,6,2,lite); px(g,22,24+hb,8,2,dk);
  g.fillStyle="#9adc9a"; g.fillRect(24,19+hb,2,2);
  g.fillStyle="#111"; g.fillRect(24,19+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(24,19+hb,1,1);
  px(g,23,18+hb,4,1,deep);
  px(g,24,21+hb+(P.atk?1:0),4,3,"#3a2a1a"); px(g,25,22+hb,1,2,"#fff"); px(g,27,22+hb,1,2,"#fff");
  if(P.atk) px(g,25,24+hb,2,1,"#7dff9b");
};

/* ============ 26. NAGA v3 — lamia with cobra hood ============ */
D.naga = (g,tint,ph)=>{
  const P=P_of(ph);
  const body=tint&&tint!=="#ffffff"?tint:"#4a8a3a", dk=shade(body,-45), lite=shade(body,30);
  aura(g,Hb_of(P),"rgba(120,220,120,0.18)","rgba(120,220,120,0.08)");
  spark(g,[4,16,"#7dff9b"],[28,12,"#fff"],[26,33,"#ffd93d"]);
  const sw0=Sg(P,0,1);
  // heavy coils + banding + belly + tail jewel
  px(g,4+sw0,30,24,5,dk); px(g,6+sw0,28,20,4,body); px(g,6+sw0,28,20,1,lite);
  px(g,8+sw0,31,4,1,"#e8d9b8"); px(g,14+sw0,32,4,2,"#e8d9b8"); px(g,21+sw0,31,2,1,"#ffd93d");
  px(g,8+sw0,29,2,3,"#2e5a22"); px(g,14+sw0,29,2,3,"#2e5a22"); px(g,20+sw0,29,2,3,"#2e5a22");
  // cobra hood flared + spectacle marks
  px(g,7,10,4,12,body); px(g,21,10,4,12,body); px(g,7,10,4,2,lite); px(g,21,10,4,2,lite);
  px(g,9,12,2,6,"#d9f2c9"); px(g,21,12,2,6,"#d9f2c9"); px(g,9,13,2,4,"#2e5a22"); px(g,21,13,2,4,"#2e5a22");
  px(g,9,8,14,6,body); px(g,9,8,14,1,lite);
  // jeweled woman torso + collar + bangles
  px(g,11,14,10,14,body); px(g,12,15,8,11,lite);
  px(g,11,14,2,14,dk); px(g,19,14,2,14,dk);
  px(g,13,17,6,6,"#e8c9a0"); px(g,14,19,4,3,"#d9a06b");
  px(g,12,16,8,2,"#ffd93d"); px(g,13,16,2,2,"#c93b3b"); px(g,17,16,2,2,"#2a8a8a"); px(g,13,16,1,1,"#fff");
  px(g,11,20,2,6,"#ffd93d"); px(g,19,20,2,6,"#ffd93d");
  // arms + spear + scale shield
  px(g,6,16,3,9,"#e8c9a0"); px(g,23,16,3,9,"#e8c9a0");
  px(g,6,20,3,2,"#ffd93d"); px(g,23,20,3,2,"#ffd93d");
  px(g,2,12,2,18,"#8a5a33"); px(g,2,12,1,18,"#c9a06a");
  px(g,1,10,4,3,"#c9ccd4"); px(g,1,10,4,1,"#fff");
  px(g,26,18,3,8,"#2e5a22"); px(g,26,18,3,2,"#d9c27f"); px(g,27,20,1,4,"#7ac97a");
  // head + forked tongue + hood eyes + gold brow
  px(g,11,3,10,8,"#e8c9a0"); px(g,11,3,10,1,"#ffe0c0"); px(g,11,9,10,2,"#d89a80");
  px(g,9,1,3,5,lite); px(g,20,1,3,5,lite); px(g,9,1,3,1,"#d9f2c9");
  g.fillStyle="#111"; g.fillRect(13,6,2,2); g.fillRect(18,6,2,2);
  g.fillStyle="#ffe14d"; g.fillRect(13,6,1,1); g.fillRect(18,6,1,1);
  px(g,12,5,4,1,"#c9a227"); px(g,12,4,8,1,"#8a5a10");
  px(g,15,8,2,3,"#a02020"); px(g,15,10,1,2,"#a02020"); px(g,16,10,1,2,"#a02020");
  px(g,10,4,2,2,lite); px(g,20,4,2,2,lite);
};

/* ============ 27. OBSIDIAN GOLEM v2 — mirror-chest bastion ============ */
D.obsidian_golem = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin=tint&&tint!=="#ffffff"?tint:"#14101c", dk="#050308", lite="#7a6bff";
  aura(g,hb,"rgba(122,107,255,0.20)","rgba(122,107,255,0.08)");
  spark(g,[3,18,"#c9c2ff"],[28,14,"#fff"],[26,33,"#c9c2ff"]);
  px(g,8+A.lx,28+A.ld,5,7,dk); px(g,19+A.rx,28+A.rd,5,7,dk);
  px(g,8+A.lx,28+A.ld,1,7,lite); px(g,23+A.rx,28+A.rd,1,7,"#000");
  px(g,6+A.lx,34+A.ld,9,2,"#000"); px(g,17+A.rx,34+A.rd,9,2,"#000");
  px(g,6+A.lx,34+A.ld,9,1,lite);
  // torso: slab plates + rune cracks + MIRROR CHEST with facets
  px(g,6,16,20,13,skin); px(g,6,16,20,2,lite); px(g,6,27,20,2,dk);
  px(g,6,16,2,13,dk); px(g,24,16,2,13,dk);
  px(g,8,18,3,8,dk); px(g,21,18,3,8,dk);
  px(g,10,20,2,6,"#3a3450"); px(g,19,22,2,5,"#3a3450");
  px(g,10,20,2,1,lite); px(g,19,22,2,1,lite);
  px(g,12,20,8,8,"#0a0812"); px(g,13,21,6,6,lite); px(g,14,22,4,4,"#d0c8ff"); px(g,15,23,2,2,"#fff");
  px(g,13,21,6,1,"#fff"); px(g,12,26,8,1,"#3a3450");
  // slab arms + shard fists (slam on atk)
  px(g,1+A.lax,17+A.la,5,11,skin); px(g,1+A.lax,17+A.la,1,11,lite);
  px(g,26+A.rax,17+A.ra-(P.atk?4:0),5,11,skin); px(g,30+A.rax,17+A.ra-(P.atk?4:0),1,11,lite);
  px(g,0+A.lax,26+A.la,7,4,dk); px(g,25+A.rax,26+A.ra-(P.atk?4:0),7,4,dk);
  px(g,0+A.lax,26+A.la,7,1,lite); px(g,1+A.lax,27+A.la,2,2,"#fff");
  // shard shoulders + crown
  px(g,1,12,7,5,skin); px(g,1,12,7,1,lite); px(g,2,10,4,3,lite); px(g,2,10,4,1,"#fff");
  px(g,24,12,7,5,skin); px(g,24,12,7,1,lite); px(g,26,10,4,3,lite); px(g,26,10,4,1,"#fff");
  px(g,11,6,10,10,skin); px(g,11,6,10,1,lite); px(g,11,14,10,2,dk);
  px(g,11,6,1,10,dk); px(g,20,6,1,10,dk);
  g.fillStyle="#fff"; g.fillRect(13,10,3,2); g.fillRect(18,10,2,2);
  g.fillStyle="#111"; g.fillRect(14,10,1,2);
  g.fillStyle="#c9c2ff"; g.fillRect(13,10,1,1); g.fillRect(18,10,1,1);
  px(g,13,13,6,1,dk);
  px(g,9,2,4,5,lite); px(g,19,2,4,5,lite); px(g,10,2,2,1,"#fff"); px(g,20,2,2,1,"#fff");
  px(g,10,6,2,1,"#3a3450"); px(g,20,6,1,1,"#3a3450");
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="M27B|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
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
