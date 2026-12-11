/* src/sprites/sprite_mob27a_redesign.js — MOB REDESIGN batch A (14/27).
 * Outermost before ink: loads AFTER sprite_boss_hd16, BEFORE sprite_ink_outline,
 * so these get smooth vector ink automatically. Goddess-bar density (~90+ rects):
 * auraShadow + spark + pose-aware limbs (Anim) + 1px hi/shade + texture rows +
 * jewelry/weapons + detailed face (lash/iris/pupil/catchlight, blush, brow,
 * nose, mouth that opens on atk). Fixes: draugr + dullahan + gnoll heads are
 * CONNECTED (neck bridges, no floaters); centaur_foal is a TRUE centaur
 * (horse barrel + 4 hooves + human torso rising from the withers).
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
function Flap(P){ try{ return (window.Anim&&window.Anim.flap?window.Anim.flap(P):0); }catch(e){ return 0; } }
function gface(g,X0,Y0,o,atk){
  const skin=o.skin, lite=o.lite, dk=o.dk, blush=o.blush, iris=o.iris, brow=o.brow, lip=o.lip;
  px(g,X0,Y0,12,9,skin); px(g,X0,Y0,12,1,lite); px(g,X0,Y0+7,12,2,dk);
  px(g,X0,Y0,1,9,dk); px(g,X0+11,Y0,1,9,dk); px(g,X0+1,Y0+1,10,1,lite);
  px(g,X0+1,Y0+4,2,1,blush); px(g,X0+9,Y0+4,2,1,blush);
  px(g,X0+2,Y0+2,3,1,brow); px(g,X0+7,Y0+2,3,1,brow);
  px(g,X0+2,Y0+3,3,1,"#140a10"); px(g,X0+7,Y0+3,3,1,"#140a10");
  px(g,X0+2,Y0+4,3,2,iris); px(g,X0+7,Y0+4,3,2,iris);
  px(g,X0+3,Y0+4,1,2,"#0a0a0a"); px(g,X0+8,Y0+4,1,2,"#0a0a0a");
  px(g,X0+2,Y0+4,1,1,"#fff"); px(g,X0+7,Y0+4,1,1,"#fff");
  px(g,X0+6,Y0+5,1,1,dk); px(g,X0+6,Y0+6,1,1,dk);
  if(atk){ px(g,X0+5,Y0+7,3,2,"#4a1020"); px(g,X0+6,Y0+7,2,1,lip); px(g,X0+6,Y0+7,1,1,"#fff"); }
  else px(g,X0+5,Y0+7,3,1,lip);
}
const D = {};

/* ============ 1. ASH MOTHER v7 — brood brute of the cinder warren ============ */
D.ash_mother = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const hide=tint&&tint!=="#ffffff"?tint:"#7a5a4a";
  const dk=shade(hide,-42), deep=shade(hide,-72), lite=shade(hide,30);
  aura(g,hb,"rgba(255,120,50,0.18)","rgba(255,120,50,0.08)");
  spark(g,[3,10,"#ff7a2a"],[28,10,"#fff"],[26,33,"#ffd93d"]);
  const WA=Flap(P);
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?10:22,18); g.rotate(s<0?WA:-WA); g.translate(s<0?-10:-22,-18);
    g.fillStyle=dk; g.beginPath(); if(s<0){ g.moveTo(10,18); g.lineTo(1,8); g.lineTo(3,14); g.lineTo(6,13); } else { g.moveTo(22,18); g.lineTo(31,8); g.lineTo(29,14); g.lineTo(26,13); } g.fill();
    px(g,s<0?3:26,10,3,5,"#3a2418"); px(g,s<0?4:27,11,1,3,"#ff7a2a");
    g.restore();
  }
  px(g,3,10,2,2,"#ff7a2a"); px(g,27,10,2,2,"#ff7a2a"); px(g,3,10,1,1,"#fff"); px(g,27,10,1,1,"#fff");
  // legs: chitin pillars + ash feet + ember anklets
  px(g,9+A.lx,30+A.ld,5,6,dk); px(g,18+A.rx,30+A.rd,5,6,dk);
  px(g,9+A.lx,30+A.ld,2,6,"#5a4a3a"); px(g,21+A.rx,30+A.rd,2,6,"#3a2e2a");
  px(g,9+A.lx,32+A.ld,5,1,"#ff7a2a"); px(g,18+A.rx,32+A.rd,5,1,"#ff7a2a");
  px(g,8+A.lx,35+A.ld,7,2,"#1a1410"); px(g,17+A.rx,35+A.rd,7,2,"#1a1410");
  px(g,8+A.lx,35+A.ld,7,1,"#8a5a33");
  // bulky torso + EGG SACS with embryos + ember veins + brood spikes
  px(g,7,18,18,13,hide); px(g,7,18,18,2,lite); px(g,7,29,18,2,dk);
  px(g,7,18,2,13,deep); px(g,23,18,2,13,deep);
  px(g,5,16,3,4,deep); px(g,24,16,3,4,deep); px(g,5,16,3,1,lite); px(g,24,16,3,1,lite);
  px(g,10,24,5,5,"#e8d9c0"); px(g,10,24,5,1,"#fff"); px(g,11,25,3,3,"#ff9a5a"); px(g,12,26,1,1,"#7a1f1f");
  px(g,16,25,5,5,"#e8d9c0"); px(g,16,25,5,1,"#fff"); px(g,17,26,3,3,"#ff7a2a"); px(g,18,27,1,1,"#7a1f1f");
  px(g,12,25,1,1,"#111"); px(g,18,26,1,1,"#111");
  px(g,10,29,3,1,"#ff7a2a"); px(g,19,29,3,1,"#ff7a2a");
  for(let y=20;y<28;y+=3) px(g,14,y,1,2,"rgba(0,0,0,0.20)");
  px(g,10,20,2,2,"#ff9a5a"); px(g,20,22,2,2,"#ffd93d");
  // arms cradle belly + claws
  px(g,4+A.lax,20+A.la,4,8,hide); px(g,4+A.lax,20+A.la,1,8,lite);
  px(g,24+A.rax,20+A.ra,4,8,hide); px(g,24+A.rax,20+A.ra,1,8,lite);
  px(g,4+A.lax,27+A.la,4,2,dk); px(g,24+A.rax,27+A.ra,4,2,dk);
  px(g,3+A.lax,29+A.la,2,2,"#e8e0d0"); px(g,27+A.rax,29+A.ra,2,2,"#e8e0d0");
  // neck bridge + head + ember crown + nursing jaw + glowing eyes
  px(g,13+A.hx,16+hb,6,3,hide); px(g,13+A.hx,16+hb,6,1,deep);
  px(g,10+A.hx,8+hb,12,11,hide); px(g,10+A.hx,8+hb,12,2,lite); px(g,10+A.hx,17+hb,12,2,dk);
  px(g,10+A.hx,8+hb,2,11,deep); px(g,20+A.hx,8+hb,2,11,deep);
  px(g,10+A.hx,8+hb,12,1,"#fff"); px(g,12+A.hx,10+hb,8,1,"#f7d9c0");
  g.fillStyle=hide; g.beginPath(); g.moveTo(11+A.hx,9+hb); g.lineTo(8+A.hx,3+hb); g.lineTo(12+A.hx,8+hb); g.fill();
  g.beginPath(); g.moveTo(21+A.hx,9+hb); g.lineTo(24+A.hx,3+hb); g.lineTo(20+A.hx,8+hb); g.fill();
  px(g,9+A.hx,3+hb,2,2,"#ff7a2a"); px(g,21+A.hx,3+hb,2,2,"#ff7a2a"); px(g,9+A.hx,3+hb,1,1,"#fff");
  g.fillStyle="#ffd93d"; g.fillRect(12+A.hx,13+hb,3,3); g.fillRect(18+A.hx,13+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,14+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,13+hb,1,1); g.fillRect(18+A.hx,13+hb,1,1);
  px(g,12+A.hx,12+hb,3,1,"#3a2418"); px(g,17+A.hx,12+hb,3,1,"#3a2418");
  px(g,13+A.hx,17+hb,6,1,"#3a2418"); px(g,14+A.hx,18+hb,4,1,"#5a3320");
  px(g,10+A.hx,6+hb,12,1,"#5a4a3a");
};

/* ============ 2. BANSHEE v7 — wailing ghost ============ */
D.banshee = (g,tint,ph)=>{
  const P=P_of(ph);
  const shroud=tint&&tint!=="#ffffff"?tint:"#c9d9e8";
  const dk=shade(shroud,-30), deep=shade(shroud,-60), lite="#ffffff";
  aura(g,Hb_of(P),"rgba(180,220,255,0.20)","rgba(180,220,255,0.08)");
  spark(g,[3,18,"#bfe8ff"],[28,14,"#fff"],[26,33,"#bfe8ff"]);
  const fl=Sg(P,0,1), fl2=Sg(P,1,1);
  const gl=P.moving?[0,1,0,-1][P.f&3]:0;
  // floating hem tatters + spectral glow hem
  px(g,10+fl,28,3,8,shroud); px(g,14-fl,28,2,6,shroud); px(g,17+fl,28,4,8,shroud); px(g,22-fl,28,2,7,shroud);
  px(g,10+fl,28,1,8,dk); px(g,18+fl,28,1,8,dk);
  px(g,10+fl,35,3,1,lite); px(g,17+fl,35,4,1,lite);
  px(g,11+gl,27,10,2,"rgba(190,230,255,0.55)");
  // gown: pale + folds + spectral glow + waist sash + grave brooch
  px(g,11+gl,16,10,13,shroud); px(g,11+gl,16,10,1,lite); px(g,11+gl,27,10,2,dk);
  px(g,11+gl,16,2,13,dk); px(g,19+gl,16,2,13,dk);
  px(g,13+gl,17,1,11,"rgba(120,160,200,0.4)"); px(g,15+gl,17,1,11,"rgba(255,255,255,0.5)"); px(g,17+gl,17,1,11,"rgba(120,160,200,0.4)");
  px(g,11+gl,22,10,2,"#8a9ab0"); px(g,12+gl,22,8,1,"#e8f2ff");
  px(g,14+gl,22,4,3,"#8a9ab0"); px(g,15+gl,23,2,2,"#7fd4ff"); px(g,15+gl,23,1,1,"#fff");
  // neck bridge + face: pale + dark hollow eyes + glowing pupils + wail mouth
  px(g,14+gl,14,4,3,"#e8ecf4");
  px(g,8+gl,4,16,8,shroud); px(g,8+gl,4,16,1,lite); px(g,8+gl,10,16,2,dk);
  px(g,8+gl,4,3,14,dk); px(g,21+gl,4,3,14,dk); px(g,8+gl,4,1,14,"#8a9ab0"); px(g,23+gl,4,1,14,"#8a9ab0");
  for(let y=6;y<14;y+=2){ px(g,9+gl,y,2,1,lite); px(g,21+gl,y,2,1,dk); }
  px(g,11+gl,8,10,9,"#f2f6ff"); px(g,11+gl,8,10,1,"#fff"); px(g,11+gl,15,10,2,dk);
  px(g,11+gl,8,1,9,dk); px(g,20+gl,8,1,9,dk);
  px(g,12+gl,11,3,3,"#0a1a24"); px(g,17+gl,11,3,3,"#0a1a24");
  g.fillStyle="#bfe8ff"; g.fillRect(13+gl,12,1,2); g.fillRect(18+gl,12,1,2);
  g.fillStyle="#fff"; g.fillRect(13+gl,12,1,1); g.fillRect(18+gl,12,1,1);
  px(g,12+gl,10,3,1,"#3a4a5a"); px(g,17+gl,10,3,1,"#3a4a5a");
  px(g,11+gl,14,2,1,"#ffb0c0"); px(g,19+gl,14,2,1,"#ffb0c0");
  if(!P.atk){ px(g,14+gl,15,4,3,"#0a0a12"); px(g,15+gl,16,2,2,"#3a1a1a"); }
  else{ px(g,13+gl,15,6,4,"#0a0a12"); px(g,14+gl,16,4,3,"#5a1a2a"); px(g,15+gl,17,2,1,"#ff8a9a"); }
  if(P.atk){ px(g,10+gl,14,1,4,"#bfe8ff"); px(g,21+gl,14,1,4,"#bfe8ff"); px(g,9+gl,13,1,2,"#fff"); px(g,22+gl,13,1,2,"#fff"); }
  // arms raised wailing + claw hands + mourning bracelets
  px(g,6+fl,16,3,8,shroud); px(g,6+fl,16,1,8,lite); px(g,23-fl,16,3,8,shroud); px(g,25-fl,16,1,8,dk);
  px(g,6+fl,22,3,1,"#8a9ab0"); px(g,23-fl,22,3,1,"#8a9ab0");
  px(g,6+fl,23,3,2,"#e8e0d0"); px(g,23-fl,23,3,2,"#e8e0d0");
  px(g,6+fl,25,1,2,"#fff"); px(g,24-fl,25,1,2,"#fff");
  void fl2;
};

/* ============ 3. BLACKGLASS SERPENT v2 — black glass coils, violet veins ============ */
D.blackglass_serpent = (g,tint,ph)=>{
  const P=P_of(ph);
  const sw0=Sg(P,0,1), sw1=Sg(P,2,1);
  const hd=P.moving?sw1:0;
  const skin=tint&&tint!=="#ffffff"?tint:"#39324e", dk=shade(skin,-20), lite="#9a8bff";
  aura(g,Hb_of(P),"rgba(140,120,255,0.20)","rgba(140,120,255,0.08)");
  spark(g,[3,16,lite],[28,10,"#fff"],[26,33,lite]);
  // coils: heavy S + violet veins + mirror shards + belly plates
  px(g,4+sw0,29,22,5,dk); px(g,5+sw0,29,20,1,skin); px(g,5+sw0,33,20,1,"#1b1830");
  px(g,2+sw1,26,8,4,skin); px(g,22+sw1,26,8,4,skin); px(g,2+sw1,26,8,1,lite); px(g,22+sw1,26,8,1,skin);
  px(g,7+sw0,30,2,1,lite); px(g,13+sw0,30,2,1,lite); px(g,19+sw0,30,2,1,"#d0c8ff");
  px(g,9+sw0,27,2,3,lite); px(g,16+sw0,27,2,3,lite); px(g,9+sw0,27,2,1,"#fff");
  px(g,11+sw0,31,4,1,"#262242"); px(g,18+sw0,31,4,1,"#262242");
  px(g,6+sw0,28,2,2,"#d0c8ff"); px(g,24+sw0,28,2,2,"#8a7bff");
  // neck bridge + rising neck + throat plates
  px(g,21+hd,22,4,5,skin); px(g,21+hd,22,4,1,lite);
  px(g,20+hd,14,6,13,skin); px(g,21+hd,15,2,11,lite); px(g,25+hd,14,1,13,dk);
  px(g,21+hd,16,2,9,"#d0c8ff"); px(g,21+hd,16,2,1,"#fff");
  // head + needle crown + violet eyes + forked tongue
  px(g,19+hd,9,10,8,skin); px(g,19+hd,9,10,1,lite); px(g,19+hd,15,10,2,dk);
  px(g,19+hd,9,1,8,dk); px(g,28+hd,9,1,8,dk);
  px(g,17+hd,5,3,5,dk); px(g,26+hd,5,3,5,dk); px(g,18+hd,5,1,2,lite); px(g,27+hd,5,1,2,lite);
  px(g,18+hd,4,1,2,lite); px(g,27+hd,4,1,2,lite);
  px(g,21+hd,3,2,4,"#d0c8ff"); px(g,24+hd,3,2,4,"#d0c8ff"); px(g,21+hd,3,2,1,"#fff");
  g.fillStyle="#c9c2ff"; g.fillRect(21+hd,12,2,3); g.fillRect(25+hd,12,2,2);
  g.fillStyle="#111"; g.fillRect(21+hd,13,1,2);
  g.fillStyle="#fff"; g.fillRect(21+hd,12,1,1);
  px(g,21+hd,16,6,1,dk); px(g,22+hd,16,1,2,"#fff"); px(g,25+hd,(P.atk?17:16),1,(P.atk?3:2),"#ff6a8a");
};

/* ============ 4. BLOOD MONK v7 — crimson ascetic ============ */
D.blood_monk = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe=tint&&tint!=="#ffffff"?tint:"#8a1a2a";
  const dk=shade(robe,-42), deep=shade(robe,-72), lite=shade(robe,32);
  const skin="#e8b890", skinD="#b07a5a", gold="#ffd93d", goldL="#fff2b0";
  aura(g,hb,"rgba(255,60,80,0.20)","rgba(255,60,80,0.08)");
  spark(g,[3,22,"#ff8a9a"],[28,16,"#fff"],[26,33,"#ff8a9a"]);
  px(g,11+A.lx,30+A.ld,4,5,"#c99878"); px(g,17+A.rx,30+A.rd,4,5,"#c99878");
  px(g,11+A.lx,32+A.ld,4,1,"#7a2a3a"); px(g,17+A.rx,32+A.rd,4,1,"#7a2a3a");
  px(g,10+A.lx,34+A.ld,6,2,"#5a3320"); px(g,16+A.rx,34+A.rd,6,2,"#5a3320");
  px(g,9,28,14,4,dk); px(g,9,28,14,1,robe); px(g,9,31,14,2,deep);
  // robe: crimson + folds + gold trim + blood beads + sash knot
  px(g,9,17,14,12,robe); px(g,9,17,14,2,lite); px(g,9,27,14,2,dk);
  px(g,9,17,2,12,deep); px(g,21,17,2,12,deep);
  for(let y=19;y<27;y+=2) px(g,15,y,1,2,"rgba(0,0,0,0.25)");
  px(g,11,19,3,7,"#5a0a14"); px(g,18,19,3,7,"#5a0a14");
  px(g,12,20,1,5,"#ff6a7a"); px(g,19,20,1,5,"#ff6a7a");
  px(g,11,25,10,2,gold); px(g,11,25,10,1,goldL);
  px(g,14,19,4,4,"#ffd93d"); px(g,15,20,2,2,"#7a0a1a"); px(g,15,20,1,1,"#fff");
  px(g,14,26,4,2,"#5a0a14"); px(g,15,27,2,1,gold);
  for(let i=0;i<5;i++){ px(g,10+i*3,18,2,2,"#3a0a10"); px(g,10+i*3,18,1,1,"#ff6a7a"); }
  // tattoo sleeves + arms: prayer hands part on atk
  px(g,6+A.lax,19+A.la,3,7,robe); px(g,6+A.lax,19+A.la,1,7,lite);
  px(g,23+A.rax,19+A.ra,3,7,robe); px(g,25+A.rax,19+A.ra,1,7,lite);
  px(g,6+A.lax,21+A.la,1,3,"#3a0a10"); px(g,25+A.rax,21+A.ra,1,3,"#3a0a10");
  const pr=P.atk?2:0;
  px(g,13-pr,24,3,3,skin); px(g,16+pr,24,3,3,skin);
  px(g,13-pr,24,3,1,"#fff"); px(g,16+pr,24,3,1,"#fff");
  px(g,13-pr,26,1,1,"#c93b3b"); px(g,18+pr,26,1,1,"#c93b3b");
  // neck + shaved head + doctrine scar + fierce gold eyes
  px(g,14+A.hx,15+hb,4,3,skin); px(g,14+A.hx,15+hb,4,1,skinD);
  px(g,11+A.hx,7+hb,10,10,skin); px(g,11+A.hx,7+hb,10,1,"#fff"); px(g,11+A.hx,15+hb,10,2,skinD);
  px(g,11+A.hx,7+hb,2,10,skinD); px(g,19+A.hx,7+hb,2,10,skinD);
  px(g,14+A.hx,7+hb,4,3,"#7a0a1a"); px(g,15+A.hx,8+hb,2,2,"#ff2a4a"); px(g,15+A.hx,8+hb,1,1,"#fff");
  px(g,12+A.hx,11+hb,3,1,"#3a1a10"); px(g,17+A.hx,11+hb,3,1,"#3a1a10");
  g.fillStyle="#ffe14d"; g.fillRect(12+A.hx,12+hb,3,2); g.fillRect(17+A.hx,12+hb,3,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,12+hb,1,2); g.fillRect(18+A.hx,12+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,12+hb,1,1); g.fillRect(17+A.hx,12+hb,1,1);
  px(g,12+A.hx,15+hb,2,1,"#ff8a9a"); px(g,18+A.hx,15+hb,2,1,"#ff8a9a");
  if(P.atk){ px(g,14+A.hx,15+hb,4,2,"#5a0a14"); px(g,15+A.hx,15+hb,2,1,"#ff6a7a"); }
  else px(g,14+A.hx,15+hb,4,1,"#5a0a14");
};

/* ============ 5. CENTAUR FOAL v8 — TRUE centaur (horse + child as one) ============ */
D.centaur_foal = (g,tint,ph)=>{
  const P=P_of(ph);
  let Q={d1:0,d2:0,x1:0,x2:0}; try{ Q=window.Anim.quad(P); }catch(e){}
  const coat=tint&&tint!=="#ffffff"?tint:"#8a5a33";
  const dk=shade(coat,-36), deep=shade(coat,-68), lite=shade(coat,30);
  const skin="#f2c9a0", skinD="#c98a5a", skinL="#fff2e0";
  aura(g,Hb_of(P),"rgba(200,160,100,0.20)","rgba(255,217,61,0.07)");
  spark(g,[3,22,lite],[28,16,"#fff"],[26,33,lite]);
  // HORSE BARREL: dappled + back + belly + sheen (withers at x16-18 join the torso)
  px(g,4,24,14,7,coat); px(g,4,24,14,2,lite); px(g,4,29,14,2,dk);
  px(g,4,24,3,7,deep); px(g,15,24,3,7,deep);
  for(let x=6;x<16;x+=3){ px(g,x,26,2,2,dk); px(g,x,26,1,1,lite); }
  px(g,5,25,5,1,"rgba(255,255,255,0.25)"); px(g,6,28,3,1,"#f2ede2");
  px(g,8,27,4,1,coat);
  // 4 slender foal legs + white socks + dark hooves + fetlocks
  px(g,4+Q.x1,30+Q.d1,3,4,coat); px(g,8+Q.x2,30+Q.d2,3,4,coat); px(g,12+Q.x1,30+Q.d1,3,4,coat); px(g,15+Q.x2,30+Q.d2,3,4,coat);
  px(g,4+Q.x1,30+Q.d1,1,4,lite);
  px(g,4+Q.x1,33+Q.d1,3,2,"#f2ede2"); px(g,8+Q.x2,33+Q.d2,3,2,"#f2ede2"); px(g,12+Q.x1,33+Q.d1,3,2,"#f2ede2"); px(g,15+Q.x2,33+Q.d2,3,2,"#f2ede2");
  px(g,4+Q.x1,34+Q.d1,3,2,"#2a2018"); px(g,8+Q.x2,34+Q.d2,3,2,"#2a2018"); px(g,12+Q.x1,34+Q.d1,3,2,"#2a2018"); px(g,15+Q.x2,34+Q.d2,3,2,"#2a2018");
  px(g,4+Q.x1,34+Q.d1,1,1,"#8a7a6a");
  // tail + flaxen mane + red braid bead
  px(g,1+Sg(P,0,1),20,3,6,"#e8d9a0"); px(g,1+Sg(P,0,1),20,3,1,"#fff"); px(g,1+Sg(P,0,1),24,3,1,"#b8a888");
  px(g,2+Sg(P,0,1),19,2,2,coat);
  // HUMAN TORSO rises from the withers: shoulders overlap the barrel top
  px(g,13,20,8,5,skin); px(g,13,20,8,1,skinL); px(g,13,23,8,2,skinD);
  px(g,13,20,1,5,skinD); px(g,20,20,1,5,skinD);
  px(g,13,15,8,6,skin); px(g,13,15,1,6,skinD); px(g,20,15,1,6,skinD);
  px(g,13,18,8,3,"#3a6a3a"); px(g,13,18,8,1,"#5a8a4a"); px(g,13,21,8,1,"#2a4a2a");
  px(g,13,22,8,2,"#c9a227"); px(g,13,22,8,1,"#fff2b0");
  px(g,16,23,2,2,"#5a8a4a");
  // quiver on the back + arrows
  px(g,20,14,4,7,"#5a3a22"); px(g,20,14,4,1,"#8a5a33");
  px(g,21,13,2,2,"#fff"); px(g,21,15,2,2,"#c93b3b");
  // arms: draw + bow (bow bends on atk)
  px(g,10,17,3,6,skin); px(g,10,17,1,6,skinL);
  px(g,21,17-(P.atk?2:0),3,6,skin);
  px(g,23,12,2,12,"#5a3a22"); px(g,23,12,1,12,"#8a5a33");
  px(g,22,11,4,2,"#5a3a22"); px(g,22,22,4,2,"#5a3a22");
  px(g,24,13,1,10,"#e8e0d0");
  if(P.atk){ px(g,24,14,1,3,"#ffd93d"); px(g,26,15,1,1,"#fff"); }
  // foal head: big gold eyes + forelock + muzzle + blush
  px(g,14,7,9,9,skin); px(g,14,7,9,1,skinL); px(g,14,14,9,2,skinD);
  px(g,14,4,9,4,"#e8d9a0"); px(g,14,4,9,1,"#fff"); px(g,16,5,5,1,"#b8a888");
  px(g,12,8,3,5,"#e8d9a0"); px(g,12,8,1,5,"#b8a888");
  g.fillStyle="#ffe14d"; g.fillRect(16,10,3,3); g.fillRect(20,10,2,2);
  g.fillStyle="#111"; g.fillRect(17,11,1,2); g.fillStyle="#fff"; g.fillRect(16,10,1,1); g.fillRect(20,10,1,1);
  px(g,15,13,2,1,"#f0a090"); px(g,21,13,2,1,"#f0a090");
  px(g,17,13,3,2,"#d9a06b"); px(g,18,14,1,1,"#8a5a33");
  px(g,16,15,4,1,"#7a3a2a");
  // neck: human neck MEETS horse withers — the join reads as one body
  px(g,15,19,5,2,skinD); px(g,16,19,4,1,skin);
};

/* ============ 6. CHOIR ANGEL v2 — singing seraph of the dawn choir ============ */
D.choir_angel = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#eef6f2", robeD="#c4d4cc", gold="#d8a018", goldL="#f6d34e", skin="#f6d3b3", skinD="#e0a878";
  aura(g,hb,"rgba(180,240,255,0.18)","rgba(180,240,255,0.08)");
  spark(g,[3,14,goldL],[28,8,"#fff"],[26,33,goldL]);
  // layered wings: covert + 2 feather rows + dark trailing edge, beat on atk
  const W2=P.atk?2:(P.moving?(P.f%2):0);
  for(const s of [-1,1]){
    const bx=s<0?1-W2:23+W2;
    px(g,bx,12+hb,8,4,"#e8f6ff"); px(g,bx,12+hb,8,1,"#ffffff");
    px(g,bx,16+hb,8,4,"#b8d4e8"); px(g,bx,16+hb,8,1,"#8fb4cc");
    px(g,bx,20+hb,5,4,"#8fb4cc"); px(g,bx+2,21+hb,2,2,"#e8f6ff");
  }
  px(g,9,0,14,2,gold); px(g,10,0,12,1,goldL); px(g,9,1,14,1,"#8a6410");
  px(g,12+A.lx,30+A.ld,3,6,skin); px(g,17+A.rx,30+A.rd,3,6,skin);
  px(g,12+A.lx,30+A.ld,1,6,skinD); px(g,20+A.rx,30+A.rd,1,6,skinD);
  px(g,11+A.lx,35+A.ld,5,2,"#8a5a33"); px(g,16+A.rx,35+A.rd,5,2,"#8a5a33");
  // flowing robe + gold hem + folds + choir trim + cord belt
  px(g,9,23,14,12,robe); px(g,9,23,14,1,"#fff"); px(g,9,33,14,2,gold); px(g,9,33,14,1,"#fff2b0");
  px(g,12,24,1,9,robeD); px(g,16,24,1,9,robeD); px(g,20,24,1,9,robeD);
  px(g,9,28,14,2,"#9ab8cc"); px(g,9,28,14,1,"#cfe8f4");
  px(g,11,15,10,9,robe); px(g,11,15,10,1,"#fff");
  px(g,11,15,1,9,robeD); px(g,20,15,1,9,robeD);
  px(g,13,16,6,3,gold); px(g,13,16,6,1,goldL); px(g,13,19,6,1,"#8a6410");
  px(g,10,21,12,2,"#7a5a33"); px(g,14,21,4,2,gold); px(g,15,21,1,1,"#fff");
  // arms hold OPEN SONGBOOK with staves + notes
  px(g,7+A.lax,17+A.la,4,3,skin); px(g,21+A.rax,17+A.ra,4,3,skin);
  px(g,6+A.lax,20+A.la,3,8,robe); px(g,23+A.rax,20+A.ra,3,8,robe);
  px(g,6+A.lax,20+A.la,1,8,robeD); px(g,25+A.rax,20+A.ra,1,8,robeD);
  px(g,11,22,10,6,"#7a5a33"); px(g,12,22,8,6,"#fff8ea");
  px(g,12,23,8,1,"#888"); px(g,12,25,8,1,"#888"); px(g,16,22,1,6,"#7a5a33");
  px(g,13,23,1,2,goldL); px(g,15,25,1,2,goldL);
  // neck + singing face: open mouth (wider on atk) + closed bliss eyes
  px(g,14,13,4,3,skin); px(g,14,14,4,1,skinD);
  px(g,11,6,10,8,skin); px(g,11,6,10,1,"#ffe8c8"); px(g,11,12,10,1,skinD);
  px(g,9,4,14,4,"#e8e0d0"); px(g,9,4,14,1,"#fff"); px(g,9,6,2,9,"#c9b8a8"); px(g,21,6,2,9,"#c9b8a8");
  px(g,11,4,10,1,goldL);
  px(g,12,8,3,1,"#5a3a4a"); px(g,17,8,1,1,"#5a3a4a");
  px(g,12,9,3,2,"#2a4a5a"); px(g,17,9,3,2,"#2a4a5a");
  px(g,13,9,1,2,"#0a1a20"); px(g,18,9,1,2,"#0a1a20");
  px(g,12,9,1,1,"#fff"); px(g,17,9,1,1,"#fff");
  px(g,11,11,2,1,"#f0a090"); px(g,19,11,2,1,"#f0a090");
  if(P.atk){ px(g,14,12,4,4,"#4a0a1a"); px(g,15,13,2,3,"#ff8a9a"); px(g,15,13,2,1,"#fff"); }
  else px(g,14,12,4,2,"#7a2a3a");
  // floating notes orbit (more on atk)
  px(g,5,8,2,2,goldL); px(g,25,6,2,2,goldL); px(g,27,11,1,2,goldL);
  px(g,5,8,1,1,"#fff"); px(g,25,6,1,1,"#fff");
  if(P.atk){ px(g,3,5,2,2,goldL); px(g,28,4,1,2,goldL); }
};

/* ============ 7. CLOUD LAMB v3 — wool of condensed morning ============ */
D.cloud_lamb = (g,tint,ph)=>{
  const P=P_of(ph);
  let Q={d1:0,d2:0,x1:0,x2:0}; try{ Q=window.Anim.quad(P); }catch(e){}
  const wool="#f4f0e8", sh="#d8cfc0", shD="#b3a894", eye="#22223a", gold="#f6d34e", goldD="#d8a018";
  aura(g,Hb_of(P),"rgba(240,240,250,0.20)","rgba(255,255,255,0.12)");
  spark(g,[4,12,gold],[28,8,"#fff"],[26,33,gold]);
  // halo ring with rays above
  px(g,12,2,8,2,gold); px(g,13,1,6,1,"#fff"); px(g,12,4,8,1,goldD);
  px(g,11,2,1,2,goldD); px(g,20,2,1,2,goldD);
  px(g,15,0,2,2,goldL0()); function goldL0(){ return "#fff2b0"; }
  // legs: 4 wool columns + dark hooves + cloud cuffs
  px(g,10+Q.x1,28+Q.d1,3,6,sh); px(g,19+Q.x2,28+Q.d2,3,6,sh);
  px(g,13,29,3,5,sh); px(g,16,29,3,5,sh);
  px(g,10+Q.x1,30+Q.d1,1,4,shD); px(g,21+Q.x2,30+Q.d2,1,4,shD);
  px(g,10+Q.x1,34+Q.d1,3,2,"#6a5a48"); px(g,19+Q.x2,34+Q.d2,3,2,"#6a5a48");
  px(g,13,34,3,2,"#6a5a48"); px(g,16,34,3,2,"#6a5a48");
  // body: 3 wool rows + top puffs + belly shade + fleece flecks
  px(g,8,18,16,11,wool); px(g,8,18,16,2,"#fff"); px(g,8,27,16,2,sh);
  px(g,8,18,1,11,sh); px(g,23,18,1,11,sh);
  px(g,9,21,3,3,sh); px(g,14,22,3,3,sh); px(g,19,21,3,3,sh);
  px(g,10,20,2,2,"#fff"); px(g,16,20,2,2,"#fff"); px(g,21,20,2,2,"#fff");
  px(g,9,16,4,3,wool); px(g,14,15,4,4,wool); px(g,19,16,4,3,wool);
  px(g,9,16,4,1,"#fff"); px(g,14,15,4,1,"#fff"); px(g,19,16,4,1,"#fff");
  px(g,12,24,2,1,shD); px(g,17,25,2,1,shD);
  // tail puff + bell collar + shepherd ribbon
  px(g,5,20,3,4,"#fff"); px(g,5,20,3,1,wool); px(g,5,23,3,1,sh);
  px(g,18,26,6,2,"#c9401e"); px(g,20,26,2,2,gold); px(g,21,26,1,1,"#fff");
  // head: round + wool cap + ears, neck CONNECTED to body
  px(g,18,20,4,4,wool);
  px(g,20,11,9,10,wool); px(g,20,11,9,2,"#fff"); px(g,28,11,1,10,sh);
  px(g,21,9,4,3,wool); px(g,26,9,4,3,wool); px(g,21,9,4,1,"#fff"); px(g,26,9,4,1,"#fff");
  px(g,18,12,3,3,wool); px(g,29,12,3,3,wool);
  px(g,22,10,5,2,sh);
  px(g,22,14,2,3,eye); px(g,26,14,2,3,eye);
  px(g,22,14,1,1,"#fff"); px(g,26,14,1,1,"#fff");
  px(g,22,13,3,1,"#3a3a5a"); px(g,26,13,1,1,"#3a3a5a");
  px(g,24,17,2,2,"#c98a6a"); px(g,24,18,2,1,"#8a5a48");
  px(g,23,19,4,1,"#8a5a48");
  px(g,21,16,1,1,"#ffb0c0"); px(g,28,16,1,1,"#ffb0c0");
  // cloud puffs at feet
  px(g,7,35,4,2,"#fff"); px(g,22,35,4,2,"#fff");
};

/* ============ 8. CRIMSON BAT v7 — heart-winged leech ============ */
D.crimson_bat = (g,tint,ph)=>{
  const P=P_of(ph);
  const blood=tint&&tint!=="#ffffff"?tint:"#c01a3a";
  const dk=shade(blood,-42), deep=shade(blood,-72), lite=shade(blood,34);
  const WA=Flap(P);
  aura(g,Hb_of(P),"rgba(255,60,80,0.20)","rgba(255,60,80,0.08)");
  spark(g,[3,10,"#ff6a8a"],[28,6,"#fff"],[26,33,"#ff6a8a"]);
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?12:20,20); g.rotate(s<0?WA:-WA); g.translate(s<0?-12:-20,-20);
    g.fillStyle="#7a0a20"; g.beginPath();
    if(s<0){ g.moveTo(12,20); g.lineTo(0,6); g.lineTo(3,14); g.lineTo(6,12); } else { g.moveTo(20,20); g.lineTo(32,6); g.lineTo(29,14); g.lineTo(26,12); }
    g.fill();
    g.restore();
    px(g,s<0?3:26,10,3,7,"#7a0a20"); px(g,s<0?4:27,11,1,5,"#ff4a6a");
    px(g,s<0?3:27,12,2,2,"#ff8a9a"); px(g,s<0?0:30,6,2,2,lite); px(g,s<0?1:30,6,1,1,"#fff");
    px(g,s<0?6:23,13,2,3,"#5a040c");
    px(g,s<0?1:29,8,2,2,"#ff6a8a");
  }
  px(g,3,10,2,3,"#ff6a8a"); px(g,27,10,2,3,"#ff6a8a"); px(g,3,10,1,1,"#fff"); px(g,27,10,1,1,"#fff");
  // body: heart chest + fur + belly + ruff
  px(g,11,18,10,10,blood); px(g,11,18,10,1,lite); px(g,11,26,10,2,deep);
  px(g,11,18,2,10,deep); px(g,19,18,2,10,deep);
  px(g,13,20,6,6,"#ff2a4a"); px(g,13,20,6,1,"#ff8a8a"); px(g,14,21,4,4,"#ff6a8a"); px(g,15,22,2,2,"#fff");
  px(g,12,24,2,2,lite); px(g,18,24,2,2,lite);
  // ears tall + inner + tuft
  px(g,10,8,4,8,blood); px(g,18,8,4,8,blood); px(g,10,8,4,1,lite); px(g,18,8,4,1,lite);
  px(g,11,10,2,4,"#ff8a9a"); px(g,19,10,2,4,"#ff8a9a");
  px(g,10,7,2,2,lite); px(g,20,7,2,2,lite);
  // face: gold eyes + nose + fanged maw (gapes on atk)
  g.fillStyle="#fff06a"; g.fillRect(13,14,3,3); g.fillRect(17,14,2,2);
  g.fillStyle="#111"; g.fillRect(14,15,1,2);
  g.fillStyle="#fff"; g.fillRect(13,14,1,1); g.fillRect(17,14,1,1);
  px(g,12,13,4,1,deep); px(g,16,13,4,1,deep);
  if(!P.atk){ px(g,13,18,6,2,"#2a0408"); px(g,14,18,1,2,"#fff"); px(g,17,18,1,2,"#fff"); px(g,15,19,1,1,"#ff8a9a"); }
  else{ px(g,12,18,8,4,"#2a0408"); px(g,13,18,1,3,"#fff"); px(g,16,18,1,3,"#fff"); px(g,18,18,1,3,"#fff"); px(g,14,20,4,2,"#ff2a4a"); }
  px(g,12,28,2,4,deep); px(g,18,28,2,4,deep);
  px(g,12,31,2,1,"#ff6a8a"); px(g,18,31,2,1,"#ff6a8a");
};

/* ============ 9. CUMULUS MANTA v3 — high-cloud ray ============ */
D.cumulus_manta = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const top="#ffffff", sh="#cfdde8", deep="#8fb4cc", eye="#12303f", drop="#7ac8ff";
  aura(g,hb,"rgba(200,230,245,0.22)","rgba(255,255,255,0.12)");
  spark(g,[4,10,drop],[28,8,"#fff"],[25,33,drop]);
  const glide=P.moving?[0,2,0,-2][P.f&3]:(P.atk?-3:(P.idle?2:-2));
  const tw=P.moving?[0,1,0,-1][P.f&3]:(P.idle?1:-1);
  for(const s of [-1,1]){
    const bx=s<0?1:17;
    px(g,bx,16+glide+(s<0?0:0),14,5,top);
    px(g,bx,16+glide,14,1,"#fff");
    px(g,bx,20+glide,3,3,top); px(g,bx+4,21+glide,3,3,top); px(g,bx+8,20+glide,3,3,top);
    px(g,bx,20+glide,14,1,sh);
    px(g,bx+2,18+glide,2,2,sh); px(g,bx+7,18+glide,2,2,sh);
    px(g,bx,19+glide,1,2,deep); px(g,bx+13,19+glide,1,2,deep);
  }
  px(g,11,20,3,4,top); px(g,18,20,3,4,top); px(g,11,23,3,1,sh); px(g,18,23,3,1,sh);
  // body disc + back swirls + sun glint + storm belly
  px(g,11,18,10,9,top); px(g,11,18,10,1,"#fff");
  px(g,11,18,1,9,sh); px(g,20,18,1,9,sh); px(g,11,25,10,2,sh);
  px(g,13,19,3,2,sh); px(g,17,21,2,2,sh);
  px(g,14,22,2,2,drop); px(g,18,19,2,2,drop); px(g,14,23,1,1,"#fff");
  px(g,15,12,2,1,"#fff"); px(g,10,14,1,1,"#fff");
  // tail whip + tuft lash
  px(g,15+tw,27,2,7,top); px(g,15+tw,27,2,7,sh); px(g,15+tw,27,1,7,top);
  px(g,14+tw,33,4,2,deep); px(g,15+tw,33,2,1,"#fff");
  // face on front rim: round eyes + glints + smile + blush
  px(g,13,22,2,3,eye); px(g,17,22,2,3,eye);
  px(g,13,22,1,1,"#fff"); px(g,17,22,1,1,"#fff");
  px(g,13,21,2,1,"#3a5a6a"); px(g,17,21,2,1,"#3a5a6a");
  px(g,14,25,4,1,"#3a6a7a");
  px(g,12,24,1,1,"#ffb0c0"); px(g,19,24,1,1,"#ffb0c0");
  // rain veil below on atk + sparkles
  if(P.atk||P.moving){ px(g,9,30,1,2,drop); px(g,22,31,1,2,drop); px(g,13,32,1,1,drop); px(g,18,31,1,2,drop); }
  if(P.atk){ px(g,12,28,2,1,drop); px(g,18,28,2,1,drop); }
};

/* ============ 10. DAWN PILGRIM v3 — hooded wayfarer ============ */
D.dawn_pilgrim = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const cloak="#e8dcc2", cloakD="#b8a888", cloakDD="#8a7a5e", robe="#f7f3ea", robeD="#cfc2ab";
  const gold="#d8a018", goldL="#f6d34e", skin="#e8b890", skinD="#c98a6a", shell="#ffd9e8";
  aura(g,hb,"rgba(240,220,180,0.16)","rgba(255,244,220,0.10)");
  spark(g,[4,20,goldL],[27,12,"#fff"],[25,33,goldL]);
  px(g,8,22,16,11,cloak); px(g,8,22,1,11,cloakD); px(g,23,22,1,11,cloakD);
  px(g,8,31,16,2,cloakD); px(g,7,27,2,6,cloak); px(g,23,28,2,5,cloak);
  px(g,10,26,3,3,"#c9b088"); px(g,17,29,3,2,"#c9b088"); px(g,10,26,3,1,"#ded0b0");
  px(g,12,23,1,8,cloakDD); px(g,19,23,1,8,cloakDD);
  px(g,8,33,6,2,"#9a8a70"); px(g,19,33,5,2,"#9a8a70");
  px(g,12+A.lx,29+A.ld,3,5,"#c9b088"); px(g,17+A.rx,29+A.rd,3,5,"#c9b088");
  px(g,12+A.lx,31+A.ld,3,1,cloakDD); px(g,17+A.rx,31+A.rd,3,1,cloakDD);
  px(g,11+A.lx,34+A.ld,5,2,"#6a5233"); px(g,16+A.rx,34+A.rd,5,2,"#6a5233");
  // torso robe + rope belt + satchel + bedroll + shell badge + dawn sigil
  px(g,11,15,10,9,robe); px(g,11,15,1,9,robeD); px(g,20,15,1,9,robeD);
  px(g,11,20,10,2,"#8a7a5a"); px(g,14,20,2,2,gold); px(g,15,20,1,1,"#fff");
  px(g,18,21,5,5,"#a97648"); px(g,19,22,3,3,"#7a5230"); px(g,18,21,5,1,"#d9b078");
  px(g,6,19,3,5,"#b8a888"); px(g,6,19,3,1,cloak);
  px(g,15,16,3,3,shell); px(g,16,16,1,2,"#fff"); px(g,15,18,3,1,"#e8a0b8");
  px(g,11,17,2,2,goldL); px(g,11,17,1,1,"#fff");
  // arms in sleeves; right holds SHELL STAFF, left blesses
  px(g,6+A.lax,17+A.la,4,8,cloak); px(g,6+A.lax,17+A.la,1,8,cloakD);
  px(g,22+A.rax,17+A.ra,4,8,cloak); px(g,25+A.rax,17+A.ra,1,8,cloakD);
  px(g,5+A.lax,25+A.la,3,3,skin); px(g,23+A.rax,25+A.ra,3,3,skin);
  const st=P.atk?-3:0;
  px(g,24+A.rax,8+A.ra+st,2,22,"#7a5230"); px(g,24+A.rax,8+A.ra+st,1,22,"#a97648");
  px(g,22+A.rax,4+A.ra+st,6,5,shell); px(g,23+A.rax,5+A.ra+st,4,3,"#fff");
  px(g,23+A.rax,9+A.ra+st,4,1,"#e8a0b8");
  px(g,24+A.rax,4+A.ra+st,2,1,goldL);
  if(P.atk){ px(g,20+A.rax,3+A.ra+st,2,2,goldL); px(g,27+A.rax,5+A.ra+st,1,1,"#fff"); }
  // hood up + face in warm shadow + cloak clasp + hood trim
  px(g,8,3,16,5,cloak); px(g,8,3,16,1,"#f4ecd8"); px(g,8,7,16,1,cloakD);
  px(g,7,6,3,10,cloak); px(g,22,6,3,10,cloak);
  px(g,7,6,1,10,cloakD); px(g,24,6,1,10,cloakD);
  gface(g,10+A.hx,7+hb,{skin,lite:"#ffe8c8",dk:skinD,blush:"#d89070",iris:"#7a5a20",brow:"#4a3010",lip:"#a05a4a"},P.atk);
  px(g,9,12,2,3,cloakD); px(g,21,12,2,3,cloakD);
  px(g,10,4,3,1,gold); px(g,19,4,3,1,gold);
  px(g,14,5,4,2,gold); px(g,15,5,2,1,"#fff");
};

/* ============ 11. DOOM LORD v6 — violet herald of the end ============ */
D.doom_lord = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#3a0a0a", dk="#000000", lite="#6a2a2a";
  aura(g,hb,"rgba(138,42,255,0.16)","rgba(138,42,255,0.08)");
  spark(g,[3,22,"#8a2aff"],[28,18,"#fff"],[26,33,"#8a2aff"]);
  px(g,9+A.lx,29+A.ld,5,7,dk); px(g,18+A.rx,29+A.rd,5,7,dk);
  px(g,9+A.lx,29+A.ld,1,7,lite); px(g,22+A.rx,29+A.rd,1,7,"#3a1a1a");
  px(g,8+A.lx,35+A.ld,7,2,"#000"); px(g,17+A.rx,35+A.rd,7,2,"#000");
  px(g,8+A.lx,35+A.ld,7,1,"#8a2aff");
  // torso: black plate + soul furnace + violet bands + rivets
  px(g,7,17,18,14,skin); px(g,7,17,18,2,lite); px(g,7,28,18,2,dk);
  px(g,7,17,2,14,dk); px(g,23,17,2,14,dk);
  px(g,11,21,10,7,"#0a0202"); px(g,12,22,8,2,"#8a2aff"); px(g,12,24,8,2,"#3a1a6a"); px(g,13,22,2,1,"#fff");
  px(g,12,26,2,2,"#c9a0ff"); px(g,18,26,2,2,"#c9a0ff");
  px(g,8,19,16,2,"#1a1a24"); px(g,9,19,3,1,"#8a2aff"); px(g,20,19,3,1,"#8a2aff");
  px(g,9,28,14,2,"#8a6410"); px(g,9,28,14,1,"#ffd93d");
  // spiked pauldrons + arms
  px(g,2+A.lax,11+A.la,7,6,skin); px(g,23+A.rax,11+A.ra,7,6,skin);
  px(g,2+A.lax,11+A.la,7,1,lite); px(g,23+A.rax,11+A.ra,7,1,lite);
  px(g,3+A.lax,9+A.la,2,3,dk); px(g,7+A.lax,9+A.la,2,3,dk); px(g,23+A.rax,9+A.ra,2,3,dk); px(g,27+A.rax,9+A.ra,2,3,dk);
  px(g,3+A.lax,9+A.la,2,1,"#8a2aff"); px(g,23+A.rax,9+A.ra,2,1,"#8a2aff");
  px(g,3+A.lax,19+A.la,5,8,skin); px(g,3+A.lax,19+A.la,1,8,lite);
  px(g,3+A.lax,25+A.la,5,3,dk);
  const sw=P.atk?-6:0;
  px(g,24+A.rax,19+A.ra+sw,4,8,skin);
  px(g,24+A.rax,12+A.ra+sw,3,15,"#8a8a9a"); px(g,24+A.rax,12+A.ra+sw,1,15,"#fff"); px(g,26+A.rax,14+A.ra+sw,1,11,"#3a3a4a");
  px(g,22+A.rax,10+A.ra+sw,7,3,"#c9ccd4"); px(g,22+A.rax,10+A.ra+sw,7,1,"#fff");
  px(g,24+A.rax,24+A.ra+sw,3,3,"#8a2aff"); px(g,25+A.rax,25+A.ra+sw,1,1,"#fff");
  // neck + helm: slit visor + cyan glow + warlord wings + doom crown
  px(g,13+A.hx,14+hb,6,4,dk);
  px(g,9+A.hx,6+hb,14,11,skin); px(g,9+A.hx,6+hb,14,2,lite); px(g,9+A.hx,15+hb,14,2,dk);
  px(g,4+A.hx,7+hb,5,5,lite); px(g,4+A.hx,7+hb,5,1,"#fff"); px(g,4+A.hx,7+hb,1,5,"#8a2aff");
  px(g,23+A.hx,7+hb,5,5,lite); px(g,23+A.hx,7+hb,5,1,"#fff"); px(g,27+A.hx,7+hb,1,5,"#8a2aff");
  px(g,11+A.hx,2+hb,10,5,dk); px(g,12+A.hx,3+hb,8,1,"#8a2aff"); px(g,12+A.hx,4+hb,8,1,"#3a1a6a");
  px(g,14+A.hx,0+hb,4,3,"#8a2aff"); px(g,15+A.hx,1+hb,2,1,"#fff");
  g.fillStyle="#8affc9"; g.fillRect(12+A.hx,10+hb,3,2); g.fillRect(18+A.hx,10+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,10+hb,1,2); g.fillRect(18+A.hx,10+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,10+hb,1,1);
  px(g,13+A.hx,13+hb,6,1,"#1a1a1a");
};

/* ============ 12. DRAUGR v2 (FIX: head CONNECTED via neck) ============ */
D.draugr = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const flesh=tint&&tint!=="#ffffff"?tint:"#6a7a6a", dk="#3a4a3a", lite="#9ab89a";
  const rust="#8a5a2e", gold="#d8a018", goldL="#f6d34e";
  aura(g,hb,"rgba(150,180,150,0.16)","rgba(216,160,24,0.12)");
  spark(g,[3,20,goldL],[28,18,"#fff"],[26,33,goldL]);
  px(g,11+A.lx,29+A.ld,4,6,flesh); px(g,17+A.rx,29+A.rd,4,6,flesh);
  px(g,11+A.lx,29+A.ld,1,6,lite); px(g,20+A.rx,29+A.rd,1,6,dk);
  px(g,10+A.lx,34+A.ld,6,2,"#2a2418"); px(g,16+A.rx,34+A.rd,6,2,"#2a2418");
  px(g,10+A.lx,34+A.ld,6,1,gold);
  px(g,12+A.lx,31+A.ld,2,2,dk); px(g,18+A.rx,31+A.rd,2,2,dk);
  // torso: rotted wraps + rusted mail + moss + coin belt
  px(g,9,20,14,11,flesh); px(g,9,20,14,2,lite); px(g,9,29,14,2,dk);
  px(g,9,20,2,11,dk); px(g,21,20,2,11,dk);
  px(g,11,22,10,6,rust); px(g,11,22,10,1,"#a97648");
  px(g,12,24,2,3,dk); px(g,16,24,2,3,dk); px(g,20,24,1,3,dk);
  px(g,11,26,10,2,"#4a7a3a"); px(g,12,26,4,1,"#7ac97a");
  px(g,9,28,14,3,gold); px(g,9,28,14,1,goldL); px(g,9,30,14,1,"#8a6410");
  px(g,14,28,3,3,"#e8e0d0"); px(g,15,29,1,1,"#111"); px(g,17,28,2,2,"#c93b3b");
  // arms: vambraces -> claws; right raises notched sword on atk
  px(g,5+A.lax,21+A.la,4,6,flesh); px(g,23+A.rax,21+A.ra,4,6,flesh);
  px(g,5+A.lax,21+A.la,1,6,lite);
  px(g,4+A.lax,26+A.la,5,3,rust); px(g,24+A.rax,26+A.ra,5,3,rust);
  px(g,4+A.lax,29+A.la,1,2,lite); px(g,6+A.lax,29+A.la,1,2,lite);
  px(g,24+A.rax,29+A.ra,2,2,"#e8e0d0"); px(g,27+A.rax,29+A.ra,2,2,"#e8e0d0");
  const sw=P.atk?-6:0;
  px(g,25+A.rax,10+A.ra+sw,2,14,"#c9ccd4"); px(g,25+A.rax,10+A.ra+sw,1,14,"#fff");
  px(g,25+A.rax,14+A.ra+sw,1,3,"#5a3a22");
  px(g,24+A.rax,23+A.ra+sw,4,2,gold); px(g,25+A.rax,25+A.ra+sw,2,4,"#3a2a1a");
  // NECK BRIDGE (the fix): flesh column joins head to torso, no gap
  px(g,13+A.hx,16+hb,6,5,flesh); px(g,13+A.hx,16+hb,1,5,dk); px(g,18+A.hx,16+hb,1,5,dk);
  px(g,14+A.hx,17+hb,4,2,"#5a6a5a");
  // head: gaunt + moss + glowing grave-eyes + cracked crown-band
  px(g,10+A.hx,8+hb,12,9,flesh);
  px(g,10+A.hx,8+hb,12,2,lite); px(g,10+A.hx,15+hb,12,2,dk);
  px(g,10+A.hx,8+hb,2,9,dk); px(g,20+A.hx,8+hb,2,9,dk);
  px(g,12+A.hx,11+hb,3,3,"#bff2ff"); px(g,17+A.hx,11+hb,3,3,"#bff2ff");
  px(g,13+A.hx,12+hb,1,2,"#0e2a3a"); px(g,18+A.hx,12+hb,1,2,"#0e2a3a");
  px(g,12+A.hx,11+hb,1,1,"#fff"); px(g,17+A.hx,11+hb,1,1,"#fff");
  px(g,11+A.hx,9+hb,4,1,dk); px(g,17+A.hx,9+hb,4,1,dk);
  px(g,12+A.hx,14+hb,2,1,"#4a5a4a"); px(g,18+A.hx,14+hb,2,1,"#4a5a4a");
  px(g,14+A.hx,15+hb,4,1,dk);
  px(g,10+A.hx,8+hb,3,2,"#4a7a3a"); px(g,19+A.hx,10+hb,2,2,"#4a7a3a");
  px(g,10+A.hx,5+hb,12,3,gold); px(g,10+A.hx,5+hb,12,1,goldL);
  px(g,15+A.hx,5+hb,2,3,"#7a1a1a"); px(g,15+A.hx,5+hb,1,1,"#ff8a8a");
};

/* ============ 13. DULLAHAN HERALD v9 (FIX: stump JOINS torso; head cradled, not floating) ============ */
D.dullahan_herald = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const plate=tint&&tint!=="#ffffff"?tint:"#2a2a3a";
  const dk=shade(plate,-30), deep="#0c0c12", lite=shade(plate,34);
  const bone="#e8e4d8", gold="#d9a91e", goldL="#ffe37a", steel="#9aa0a8";
  aura(g,hb,"rgba(120,140,220,0.26)","rgba(127,212,255,0.14)");
  spark(g,[3,16,"#7fd4ff"],[28,12,"#fff"],[26,33,"#7fd4ff"]);
  px(g,10+A.lx,28+A.ld,4,7,plate); px(g,18+A.rx,28+A.rd,4,7,plate);
  px(g,10+A.lx,28+A.ld,1,7,lite); px(g,21+A.rx,28+A.rd,1,7,deep);
  px(g,10+A.lx,30+A.ld,4,1,"#7a4ae0"); px(g,18+A.rx,30+A.rd,4,1,"#7a4ae0");
  px(g,9+A.lx,34+A.ld,6,2,"#0c0c12"); px(g,17+A.rx,34+A.rd,6,2,"#0c0c12");
  px(g,9+A.lx,34+A.ld,6,1,steel); px(g,9+A.lx,34+A.ld,1,1,"#fff");
  // torso: tall black plate + violet sash + spine jewel + gold belt + skull clasp
  px(g,8,16,16,14,plate); px(g,8,16,16,2,lite); px(g,8,28,16,2,deep);
  px(g,8,16,2,14,deep); px(g,22,16,2,14,deep);
  px(g,10,18,12,9,"#1a1a24"); px(g,11,19,10,7,"#2e2e40");
  px(g,13,20,2,5,"#7a4ae0"); px(g,17,20,2,5,"#7a4ae0"); px(g,15,21,2,2,"#d08aff"); px(g,15,21,1,1,"#fff");
  px(g,10,24,12,2,gold); px(g,10,24,12,1,goldL);
  px(g,9,27,14,3,gold); px(g,9,27,14,1,goldL); px(g,9,29,14,1,"#8a6410");
  px(g,14,27,4,3,bone); px(g,15,28,2,1,"#111"); px(g,15,27,1,1,"#fff");
  // NECK STUMP: ragged flesh + soul-fire, EXTENDED DOWN INTO the gorget (no gap)
  px(g,13+A.hx,7+hb,6,10,"#5a1a2a");
  px(g,13+A.hx,7+hb,6,1,"#2a0a14"); px(g,13+A.hx,15+hb,6,2,"#2a0a14");
  px(g,14+A.hx,9+hb,4,6,"#8a2a3a"); px(g,14+A.hx,12+hb,4,2,"#ff6a8a");
  px(g,14+A.hx,5+hb,2,4,"#a04aff"); px(g,15+A.hx,4+hb,1,2,"#fff");
  px(g,12+A.hx,14+hb,8,3,plate); px(g,12+A.hx,14+hb,8,1,lite);
  g.fillStyle="rgba(160,74,255,0.35)"; g.beginPath(); g.arc(16+A.hx,5+hb,4,0,7); g.fill();
  // cape + clasp
  px(g,4,15,4,17,"#1a0a14"); px(g,4,15,1,17,"#3a1a2a"); px(g,4,31,4,1,"#7a4ae0");
  px(g,24,15,4,17,"#1a0a14"); px(g,27,15,1,17,"#3a1a2a"); px(g,24,31,4,1,"#7a4ae0");
  px(g,6,15,2,2,gold); px(g,24,15,2,2,gold);
  // RIGHT arm + long herald sword (raises on atk)
  const sw2=P.atk?-5:0;
  px(g,25+A.rax,19+A.ra+sw2,4,7,plate); px(g,25+A.rax,19+A.ra+sw2,1,7,lite);
  px(g,25+A.rax,11+A.ra+sw2,2,13,steel); px(g,25+A.rax,11+A.ra+sw2,1,13,"#fff");
  px(g,25+A.rax,11+A.ra+sw2,2,1,"#fff"); px(g,25+A.rax,22+A.ra+sw2,2,1,"#5a5e66");
  px(g,23+A.rax,9+A.ra+sw2,6,3,gold); px(g,23+A.rax,9+A.ra+sw2,6,1,goldL); px(g,24+A.rax,16+A.ra+sw2,3,2,"#5a3a22");
  // LEFT arm + HANDS cradle the severed head: fingers OVERLAP the skull (attached)
  px(g,3+A.lax,18+A.la,4,8,plate); px(g,3+A.lax,18+A.la,1,8,lite);
  px(g,2+A.lax,25+A.la,7,3,"#3a2a1a");
  px(g,1+A.lax,22+A.la,8,8,"#d9c9a0"); px(g,1+A.lax,22+A.la,8,1,"#f2e0c0"); px(g,1+A.lax,29+A.la,8,1,"#a08a6a");
  px(g,1+A.lax,22+A.la,1,8,"#8a7a6a"); px(g,8+A.lax,22+A.la,1,8,"#8a7a6a");
  px(g,2+A.lax,20+A.la,6,3,"#3a2a1a"); px(g,2+A.lax,20+A.la,6,1,"#5a3a22");
  px(g,1+A.lax,26+A.la,3,3,"#c99878"); px(g,7+A.lax,26+A.la,2,3,"#c99878");
  g.fillStyle="#0a2a3a"; g.fillRect(2+A.lax,24+A.la,3,4); g.fillRect(6+A.lax,24+A.la,3,4);
  g.fillStyle="#7fd4ff"; g.fillRect(3+A.lax,25+A.la,1,3); g.fillRect(7+A.lax,25+A.la,1,3);
  g.fillStyle="#fff"; g.fillRect(3+A.lax,25+A.la,1,1); g.fillRect(7+A.lax,25+A.la,1,1);
  g.fillStyle="#111"; g.fillRect(3+A.lax,26+A.la,1,1);
  px(g,3+A.lax,28+A.la,5,1,"#5a1a1a"); px(g,4+A.lax,28+A.la,3,1,"#2a0a0a");
  px(g,2+A.lax,23+A.la,2,1,"#f0a090"); px(g,7+A.lax,23+A.la,1,1,"#f0a090");
};

/* ============ 14. EXSANGUINATOR v2 — tall drainer with blood-tank ============ */
D.exsanguinator = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin=tint&&tint!=="#ffffff"?tint:"#d42a4a", dk=shade(skin,-45), deep="#480e18";
  aura(g,hb,"rgba(255,60,80,0.20)","rgba(255,60,80,0.08)");
  spark(g,[3,20,"#ff8a9a"],[28,16,"#fff"],[26,33,"#ff8a9a"]);
  px(g,11+A.lx,30+A.ld,4,6,dk); px(g,17+A.rx,30+A.rd,4,6,dk);
  px(g,10+A.lx,34+A.ld,6,2,"#2a0408"); px(g,16+A.rx,34+A.rd,6,2,"#2a0408");
  px(g,10+A.lx,34+A.ld,6,1,"#ff6a8a");
  // torso: drainer coat + ribbed tank window + blood gauge + hoses to arms
  px(g,9,19,14,12,skin); px(g,9,19,3,12,"#ff6a8a"); px(g,20,19,3,12,dk);
  px(g,9,19,14,2,shade(skin,30)); px(g,9,29,14,2,dk);
  px(g,13,22,6,6,"#5a040c"); px(g,14,23,4,4,"#ff2a4a"); px(g,15,24,2,2,"#fff");
  px(g,14,22,1,4,"#fff"); px(g,18,23,1,3,"#ffd0d8");
  px(g,9,19,14,1,"#ffd0d8");
  px(g,7,21,2,8,"#5a040c"); px(g,23,21,2,8,"#5a040c");
  px(g,7,22,2,6,"#ff2a4a"); px(g,23,22,2,6,"#ff2a4a");
  // blood-tank backpack + pressure needle
  px(g,6,14,4,10,"#7a0a20"); px(g,6,14,4,2,"#ff4a6a"); px(g,7,16,2,2,"#fff");
  px(g,7,24,2,3,"#ffd93d"); px(g,7,24,2,1,"#fff");
  // arms: syringe claws (extend on atk) with drip tips
  px(g,4+A.lax,20+A.la,3,8,skin); px(g,25+A.rax,20+A.ra-(P.atk?4:0),3,8,skin);
  px(g,3+A.lax,27+A.la,5,2,"#c9ccd4"); px(g,3+A.lax,28+A.la,1,3,"#ff2a4a");
  px(g,5+A.lax,28+A.la,1,2,"#fff");
  px(g,25+A.rax,27+A.ra-(P.atk?4:0),2,5,"#c9ccd4"); px(g,25+A.rax,30+A.ra-(P.atk?4:0),2,2,"#ff2a4a");
  px(g,25+A.rax,27+A.ra-(P.atk?4:0),1,3,"#fff");
  // neck + white death-mask with visor slits + horned brow
  px(g,13+A.hx,15+hb,6,3,deep);
  px(g,10+A.hx,7+hb,12,12,"#e8e0d0"); px(g,11+A.hx,8+hb,10,2,"#fff");
  px(g,10+A.hx,7+hb,1,12,"#9a968a"); px(g,21+A.hx,7+hb,1,12,"#9a968a");
  px(g,12+A.hx,11+hb,8,5,"#1a0a0c");
  g.fillStyle="#fff"; g.fillRect(13+A.hx,12+hb,2,2); g.fillRect(17+A.hx,12+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,12+hb,1,2); g.fillRect(17+A.hx,12+hb,1,2);
  px(g,14+A.hx,15+hb,4,1,"#7a0a20");
  px(g,12+A.hx,17+hb,8,1,"#c9401e"); px(g,14+A.hx,17+hb,1,2,"#fff");
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(11+A.hx,8+hb); g.lineTo(8+A.hx,2+hb); g.lineTo(12+A.hx,7+hb); g.fill();
  g.beginPath(); g.moveTo(21+A.hx,8+hb); g.lineTo(24+A.hx,2+hb); g.lineTo(20+A.hx,7+hb); g.fill();
  px(g,8+A.hx,2+hb,2,2,"#ff2a4a"); px(g,22+A.hx,2+hb,2,2,"#ff2a4a");
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="M27A|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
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
