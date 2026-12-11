/* src/sprites/sprite_mob10_redesign.js — MOB 10 REDESIGN v3 (requested 10).
 * Outermost before ink: loads AFTER sprite_mob27b_redesign, BEFORE sprite_ink_outline,
 * so these get smooth vector ink automatically. Goddess-bar (~100+ rects each):
 * aura + shadow + spark + pose-aware limbs (Anim) + 1px hi/shade + texture rows +
 * jewelry/weapons/props + detailed face. Targets: banshee, bleed_mother,
 * centaur_foal, cloud_lamb, crimson_bat, cumulus_manta, lamassu_cub,
 * magma_eel, magma_tortoise, oni_imp.
 * v3 fixes silhouettes: banshee floats (no legs, tapered shroud, triangle tatters);
 * crimson_bat wide membranes (low flap); manta full diamond-ray rebuild;
 * eel S-coil + cobra neck; tortoise high dome; foal true junction; lamb puffs.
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
function Q_of(P){ try{ return window.Anim.quad(P); }catch(e){ return {d1:0,d2:0,x1:0,x2:0}; } }
const D = {};

/* ============ 1. BANSHEE v10 — DARK-HAIR WAILER, arms up ============ */
D.banshee = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const shroud="#b8cce0";
  const dk="#6a7e96", deep="#3a4a5a", lite="#ffffff", steel="#8a9ab0";
  const hair="#2e3a4a", hairL="#5a6a80";
  aura(g,hb,"rgba(180,220,255,0.26)","rgba(180,220,255,0.12)");
  spark(g,[3,18,"#bfe8ff"],[28,14,"#fff"],[26,33,"#bfe8ff"]);
  const fl=Sg(P,0,1), gl=P.moving?[0,1,0,-1][P.f&3]:0;
  const fy=hb*0.5;
  // mist pool
  px(g,7,34,18,3,"rgba(190,230,255,0.35)"); px(g,10,35,12,2,"rgba(190,230,255,0.55)");
  // gown: wide A-line, dark sides for contrast
  px(g,11+gl,17+fy,10,4,shroud); px(g,11+gl,17+fy,10,1,lite);
  px(g,11+gl,17+fy,2,4,deep); px(g,19+gl,17+fy,2,4,deep);
  px(g,10+gl,21+fy,12,6,shroud); px(g,10+gl,21+fy,2,6,dk); px(g,20+gl,21+fy,2,6,dk);
  px(g,10+gl,21+fy,12,1,lite);
  px(g,8+gl,27+fy,16,6,shroud); px(g,8+gl,27+fy,2,6,dk); px(g,22+gl,27+fy,2,6,dk);
  px(g,8+gl,27+fy,16,1,lite); px(g,8+gl,31+fy,16,2,dk);
  // hem fangs: 5 dark-tipped tatters
  for(let i=0;i<5;i++){ const tx=8+i*3+gl+((i%2)?fl:-fl);
    g.fillStyle=shroud; g.beginPath(); g.moveTo(tx,33+fy); g.lineTo(tx+3,33+fy); g.lineTo(tx+1.5,38+fy); g.fill();
    px(g,tx+1,36+fy,1,2,deep);
  }
  // waist sash + locket
  px(g,10+gl,23+fy,12,2,steel); px(g,11+gl,23+fy,10,1,"#e8f2ff");
  px(g,14+gl,23+fy,4,3,steel); px(g,15+gl,24+fy,2,2,"#7fd4ff"); px(g,15+gl,24+fy,1,1,"#fff");
  // RAISED ARMS up-out (W silhouette), detached
  // left: shoulder (10,18) -> elbow (7,14) -> hand (4,10)
  px(g,8+fl,14+fy,3,5,shroud); px(g,8+fl,14+fy,1,5,lite);
  px(g,6+fl,10+fy,3,5,shroud); px(g,6+fl,10+fy,1,5,lite);
  px(g,4+fl,7+fy,4,4,"#e8e0d0"); px(g,4+fl,7+fy,4,1,"#fff");
  px(g,4+fl,6+fy,1,2,"#fff"); px(g,7+fl,6+fy,1,2,"#fff");
  // right mirrored
  px(g,21-fl,14+fy,3,5,shroud); px(g,23-fl,14+fy,1,5,dk);
  px(g,23-fl,10+fy,3,5,shroud); px(g,25-fl,10+fy,1,5,dk);
  px(g,24-fl,7+fy,4,4,"#e8e0d0"); px(g,24-fl,7+fy,4,1,"#fff");
  px(g,24-fl,6+fy,1,2,"#fff"); px(g,27-fl,6+fy,1,2,"#fff");
  // DARK HAIR frames pale face (high contrast)
  px(g,9+gl,2+fy,14,5,hair); px(g,9+gl,2+fy,14,1,hairL); px(g,9+gl,6+fy,14,1,"#111");
  px(g,8+gl,6+fy,3,13,hair); px(g,21+gl,6+fy,3,13,hair);
  px(g,8+gl,6+fy,1,13,hairL); px(g,9+gl,7+fy,1,10,hairL);
  px(g,5+gl,9+fy,3,8,hair); px(g,24+gl,9+fy,3,8,hair);
  // face: pale oval
  px(g,11+gl,7+fy,10,10,"#f4f8ff"); px(g,11+gl,7+fy,10,1,"#fff"); px(g,11+gl,15+fy,10,2,dk);
  px(g,11+gl,7+fy,1,10,dk); px(g,20+gl,7+fy,1,10,dk);
  // big hollow eyes + cyan glow
  px(g,12+gl,10+fy,3,4,"#0a0a14"); px(g,17+gl,10+fy,3,4,"#0a0a14");
  px(g,13+gl,11+fy,1,2,"#bfe8ff"); px(g,18+gl,11+fy,1,2,"#bfe8ff");
  px(g,13+gl,11+fy,1,1,"#fff"); px(g,18+gl,11+fy,1,1,"#fff");
  px(g,12+gl,9+fy,3,1,"#222"); px(g,17+gl,9+fy,3,1,"#222");
  // tear streaks + blush
  px(g,13+gl,14+fy,1,2,"#7fb8d8"); px(g,18+gl,14+fy,1,2,"#7fb8d8");
  px(g,11+gl,14+fy,2,1,"#ffb0c0"); px(g,19+gl,14+fy,2,1,"#ffb0c0");
  // HUGE wail mouth
  if(!P.atk){ px(g,13+gl,15+fy,6,4,"#0a0a12"); px(g,14+gl,16+fy,4,3,"#5a1a2a"); px(g,15+gl,17+fy,2,1,"#ff8a9a"); }
  else{ px(g,12+gl,14+fy,8,6,"#0a0a12"); px(g,13+gl,15+fy,6,4,"#7a1a2a"); px(g,15+gl,17+fy,2,2,"#ff8a9a"); px(g,15+gl,17+fy,1,1,"#fff"); px(g,11+gl,13+fy,1,5,"#bfe8ff"); px(g,20+gl,13+fy,1,5,"#bfe8ff"); }
};

/* ============ 2. BLEED MOTHER v9 ============ */
D.bleed_mother = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#5a0f1c", dk="#2a040a", lite="#a03a4a", pale="#ff8ac0", skin="#e8b8a8", skinD="#a87868";
  const blood="#d02040", bloodD="#6a0a1c";
  aura(g,hb,"rgba(220,40,70,0.28)","rgba(255,138,192,0.14)");
  spark(g,[3,20,pale],[28,18,"#fff"],[26,33,pale]);
  px(g,7,33,18,3,blood); px(g,7,33,18,1,pale); px(g,9,35,3,2,bloodD); px(g,20,35,2,2,bloodD);
  px(g,10+A.lx,30+A.ld,4,5,dk); px(g,18+A.rx,30+A.rd,4,5,dk);
  px(g,9+A.lx,34+A.ld,6,2,"#1a0208"); px(g,17+A.rx,34+A.rd,6,2,"#1a0208");
  px(g,8,20,16,13,robe); px(g,8,20,16,2,lite); px(g,8,31,16,2,dk);
  px(g,8,20,2,13,dk); px(g,22,20,2,13,"#1a0208");
  for(let y=22;y<30;y+=3) px(g,14,y,1,2,"rgba(0,0,0,0.28)");
  px(g,10,22,3,8,"#7a1626"); px(g,19,22,3,8,"#7a1626"); px(g,10,22,3,1,pale); px(g,19,22,3,1,pale);
  px(g,8,30,16,3,bloodD); px(g,8,30,16,1,blood); px(g,10,30,2,1,"#fff"); px(g,20,30,2,1,pale);
  // chest wound-maw: bigger, toothed, glowing heart
  px(g,12,19,8,8,"#1a0208");
  px(g,12,19,8,1,blood); px(g,12,26,8,2,bloodD);
  px(g,13,20,6,5,blood); px(g,14,21,4,4,"#ff4a6a"); px(g,15,22,2,2,pale); px(g,15,22,1,1,"#fff");
  px(g,12,19,2,2,"#fff"); px(g,18,19,2,2,"#fff"); px(g,13,25,1,2,"#fff"); px(g,18,25,1,2,"#fff");
  px(g,15,27,2,2,bloodD);
  // arms cradling wailing bundle left, knife right on atk
  px(g,4+A.lax,20+A.la,4,7,robe); px(g,4+A.lax,20+A.la,1,7,lite);
  px(g,24+A.rax,20+A.ra,4,7,robe); px(g,27+A.rax,20+A.ra,1,7,lite);
  px(g,3+A.lax,26+A.la,4,3,skin); px(g,25+A.rax,26+A.ra,4,3,skin);
  px(g,2+A.lax,27+A.la,7,6,"#d8a898"); px(g,2+A.lax,27+A.la,7,1,"#fff");
  px(g,3+A.lax,28+A.la,3,3,"#5a1a1a"); g.fillStyle="#fff"; g.fillRect(4+A.lax,29,1,1); g.fillRect(6+A.lax,29,1,1);
  px(g,4+A.lax,31+A.la,5,1,blood); px(g,5+A.lax,32+A.la,2,1,bloodD);
  if(P.atk){ px(g,26+A.rax,24+A.ra,2,7,"#c9ccd4"); px(g,26+A.rax,24+A.ra,1,7,"#fff"); px(g,25+A.rax,22+A.ra,4,3,blood); }
  // torn veil + hair
  px(g,7+A.hx,3+hb,18,4,dk); px(g,7+A.hx,3+hb,18,1,"#5a1a2a");
  px(g,5+A.hx,7+hb,3,11,dk); px(g,24+A.hx,7+hb,3,11,dk); px(g,5+A.hx,7+hb,1,11,"#5a1a2a");
  px(g,8+A.hx,6+hb,3,4,"#3a1a1a"); px(g,21+A.hx,6+hb,3,4,"#3a1a1a");
  px(g,5+A.hx,17+hb,3,1,blood); px(g,24+A.hx,17+hb,3,1,blood);
  // face: blood tears, knotted brows, wail
  px(g,10+A.hx,7+hb,12,9,skin); px(g,10+A.hx,7+hb,12,1,"#fff0e8"); px(g,10+A.hx,14+hb,12,2,skinD);
  px(g,10+A.hx,7+hb,1,9,skinD); px(g,21+A.hx,7+hb,1,9,skinD);
  g.fillStyle="#7a1a2a"; g.fillRect(12+A.hx,10+hb,3,2); g.fillRect(18+A.hx,10+hb,3,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,11+hb,1,1); g.fillRect(19+A.hx,11+hb,1,1);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,10+hb,1,1); g.fillRect(18+A.hx,10+hb,1,1);
  px(g,12+A.hx,9+hb,4,1,"#4a0a14"); px(g,17+A.hx,9+hb,4,1,"#4a0a14");
  px(g,13+A.hx,12+hb,1,4,blood); px(g,18+A.hx,12+hb,1,4,blood);
  px(g,12+A.hx,13+hb,2,1,"#c06070"); px(g,18+A.hx,13+hb,2,1,"#c06070");
  if(!P.atk){ px(g,14+A.hx,15+hb,4,2,"#4a0a10"); px(g,15+A.hx,16+hb,2,1,"#fff"); }
  else{ px(g,13+A.hx,15+hb,6,3,"#4a0a10"); px(g,14+A.hx,16+hb,4,2,"#ff6a8a"); px(g,15+A.hx,16+hb,2,1,"#fff"); }
  px(g,9+A.hx,1+hb,14,3,"#8a6a3a"); px(g,9+A.hx,1+hb,14,1,pale);
  px(g,11+A.hx,0+hb,3,3,blood); px(g,18+A.hx,0+hb,3,3,blood); px(g,11+A.hx,0+hb,1,1,"#fff");
  px(g,15+A.hx,2+hb,2,1,dk); px(g,20+A.hx,4+hb,1,3,blood);
};

/* ============ 3. CENTAUR FOAL v10 — true junction ============ */
D.centaur_foal = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const Q=Q_of(P);
  const coat=(tint&&tint!=="#ffffff")?tint:"#8a5a33";
  const dk=shade(coat,-38), deep=shade(coat,-70), lite=shade(coat,32);
  const skin="#f2c9a0", skinD="#b87a4a", skinL="#fff2e0";
  aura(g,hb,"rgba(200,160,100,0.22)","rgba(255,217,61,0.08)");
  spark(g,[3,22,lite],[28,16,"#fff"],[26,33,lite]);
  px(g,1+Sg(P,0,1),20,3,7,"#e8d9a0"); px(g,1+Sg(P,0,1),20,3,1,"#fff"); px(g,1+Sg(P,0,1),25,3,1,"#8a7a5a");
  px(g,1+Sg(P,0,1),23,3,2,"#c93b3b");
  // HORSE BARREL long + dapple + belly + girth
  px(g,2,25,18,6,coat); px(g,2,25,18,2,lite); px(g,2,29,18,2,dk);
  px(g,2,25,3,6,deep); px(g,17,25,3,6,deep);
  for(let x=4;x<18;x+=3){ px(g,x,26,2,2,dk); px(g,x,26,1,1,lite); }
  px(g,6,25,9,1,"rgba(255,255,255,0.28)");
  px(g,7,27,6,2,"#3a6a9a"); px(g,7,27,6,1,"#7fb0ff"); px(g,8,28,4,1,"#fff");
  // 4 foal legs
  px(g,2+Q.x1,30+Q.d1,3,4,coat); px(g,7+Q.x2,30+Q.d2,3,4,coat); px(g,13+Q.x1,30+Q.d1,3,4,coat); px(g,17+Q.x2,30+Q.d2,3,4,coat);
  px(g,2+Q.x1,33+Q.d1,3,2,"#f2ede2"); px(g,7+Q.x2,33+Q.d2,3,2,"#f2ede2"); px(g,13+Q.x1,33+Q.d1,3,2,"#f2ede2"); px(g,17+Q.x2,33+Q.d2,3,2,"#f2ede2");
  px(g,2+Q.x1,34+Q.d1,3,2,"#2a2018"); px(g,7+Q.x2,34+Q.d2,3,2,"#2a2018"); px(g,13+Q.x1,34+Q.d1,3,2,"#2a2018"); px(g,17+Q.x2,34+Q.d2,3,2,"#2a2018");
  // withers mound blending horse->human
  px(g,14,23,6,4,coat); px(g,14,23,6,1,lite); px(g,15,22,4,2,skinD);
  // HUMAN TORSO rising at front (slim)
  px(g,14,18,6,6,skin); px(g,14,18,6,1,skinL); px(g,14,22,6,2,skinD);
  px(g,14,18,1,6,skinD); px(g,19,18,1,6,skinD);
  px(g,14,15,6,4,"#3a6a3a"); px(g,14,15,6,1,"#6a9a4a");
  px(g,14,19,6,2,"#c9a227"); px(g,14,19,6,1,"#fff2b0"); px(g,16,19,2,2,"#7a5a10");
  px(g,20,13,4,7,"#5a3a22"); px(g,21,12,2,2,"#fff"); px(g,23,12,1,3,"#e8e0d0");
  // arms + short bow bending on atk (high contrast limbs + stave + string)
  px(g,11,16,3,6,skin); px(g,11,16,1,6,skinL); px(g,11,16,3,1,"#fff2e0");
  px(g,20,16-(P.atk?2:0),3,6,skin); px(g,20,16-(P.atk?2:0),3,1,"#fff2e0");
  px(g,23,9,2,15,"#3a2410"); px(g,23,9,1,15,"#a97648"); px(g,24,10,1,13,"#fff");
  px(g,21,9,4,2,"#3a2410"); px(g,21,23,4,2,"#3a2410");
  px(g,22,12,3,1,"#ffd93d");
  if(P.atk){ px(g,24,13,1,3,"#ffd93d"); px(g,26,15,2,1,"#fff"); } else { px(g,24,15,1,3,"#e8e0d0"); }
  // foal mane forelock on withers
  px(g,15,20,5,2,"#e8d9a0"); px(g,15,20,5,1,"#fff");
  // head: SMALLER foal face (7x7) + forelock + ears + gold eyes
  px(g,15,8,6,7,skin); px(g,15,8,6,1,skinL); px(g,15,13,6,2,skinD);
  px(g,15,5,6,4,"#e8d9a0"); px(g,15,5,6,1,"#fff"); px(g,16,6,4,1,"#b8a888");
  px(g,13,9,2,4,"#e8d9a0"); px(g,21,9,2,4,"#e8d9a0");
  g.fillStyle="#ffe14d"; g.fillRect(16,10,2,2); g.fillRect(19,10,2,2);
  g.fillStyle="#111"; g.fillRect(16,10,1,2); g.fillStyle="#fff"; g.fillRect(16,10,1,1); g.fillRect(19,10,1,1);
  px(g,15,9,4,1,"#5a3a10"); px(g,19,9,1,1,"#5a3a10");
  px(g,16,12,1,1,"#f0a090"); px(g,19,12,1,1,"#f0a090");
  px(g,17,12,2,2,"#d9a06b"); px(g,17,13,1,1,"#8a5a33");
  if(P.atk){ px(g,17,14,2,2,"#7a3a2a"); px(g,17,14,1,1,"#fff"); } else px(g,17,14,2,1,"#7a3a2a");
};

/* ============ 4. CLOUD LAMB v6 — BLACK-FACE SHEEP ============ */
D.cloud_lamb = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P);
  const wool="#ffffff", sh="#b8ad9a", shD="#7a6a58", legD="#2a2a33";
  const eye="#111", gold="#f6d34e", goldD="#c9982e";
  aura(g,Hb_of(P),"rgba(240,240,255,0.26)","rgba(255,255,255,0.16)");
  spark(g,[4,11,gold],[28,7,"#fff"],[26,33,gold]);
  // BIG halo: thick ring + rays
  px(g,11,1,10,3,gold); px(g,12,0,8,1,"#fff"); px(g,13,2,6,1,"#fff2b0");
  px(g,11,4,10,1,goldD); px(g,9,1,1,4,goldD); px(g,22,1,1,4,goldD);
  px(g,15,0,2,1,"#fff");
  // 4 BLACK legs (high contrast) + hooves
  px(g,8+Q.x1,28+Q.d1,3,6,legD); px(g,20+Q.x2,28+Q.d2,3,6,legD);
  px(g,12,29,3,5,legD); px(g,17,29,3,5,legD);
  px(g,8+Q.x1,34+Q.d1,3,2,"#111"); px(g,20+Q.x2,34+Q.d2,3,2,"#111");
  px(g,12,34,3,2,"#111"); px(g,17,34,3,2,"#111");
  px(g,8+Q.x1,28+Q.d1,1,2,sh);
  // SHEEP BODY: wide rectangle + scalloped wool edge
  px(g,5,19,22,10,wool); px(g,5,19,22,2,"#fff"); px(g,5,27,22,2,sh);
  px(g,5,19,2,10,sh); px(g,25,19,2,10,sh);
  // wool bumps top + sides (popcorn silhouette)
  px(g,6,16,5,4,wool); px(g,12,15,5,5,wool); px(g,18,15,5,5,wool); px(g,22,17,4,3,wool);
  px(g,6,16,5,1,"#fff"); px(g,12,15,5,1,"#fff"); px(g,18,15,5,1,"#fff");
  px(g,4,20,2,5,wool); px(g,4,20,2,1,"#fff"); px(g,26,21,2,4,wool);
  // fleece pits (dark dots = wool depth)
  px(g,8,22,2,2,sh); px(g,13,23,2,2,sh); px(g,18,22,2,2,sh); px(g,22,24,2,2,shD);
  px(g,10,25,2,1,shD); px(g,16,26,2,1,gold); px(g,16,26,1,1,"#fff");
  // tail puff
  px(g,2,21,3,5,"#fff"); px(g,2,21,3,1,wool); px(g,2,25,3,1,sh);
  // RED collar + GOLD bell (front)
  px(g,15,26,8,2,"#c9401e"); px(g,15,26,8,1,"#ff6a4a"); px(g,18,26,3,3,gold); px(g,19,27,1,2,"#fff");
  // NECK bridge wool
  px(g,20,20,5,5,wool);
  // BLACK FACE (Shaun-style): distinct from wool
  px(g,20,11,9,10,"#2e2e3a"); px(g,20,11,9,1,"#4a4a5a"); px(g,20,19,9,2,"#111");
  px(g,20,11,1,10,"#111"); px(g,28,11,1,10,"#111");
  // wool cap + cheeks + ears
  px(g,19,8,11,4,wool); px(g,19,8,11,1,"#fff"); px(g,19,11,11,1,sh);
  px(g,16,12,4,5,wool); px(g,16,12,4,1,"#fff"); px(g,27,12,4,5,wool); px(g,27,12,4,1,"#fff");
  px(g,17,15,2,2,"#ffb0c0"); px(g,27,15,2,2,"#4a4a5a");
  // big white eyes on black + pink nose + smile
  px(g,21,13,3,4,"#fff"); px(g,25,13,3,4,"#fff");
  px(g,22,14,2,3,eye); px(g,26,14,2,3,eye);
  px(g,22,14,1,1,"#fff"); px(g,26,14,1,1,"#fff");
  px(g,23,18,3,2,"#c98a6a"); px(g,24,19,1,1,"#111");
  if(P.atk){ px(g,22,20,5,2,"#111"); px(g,23,20,3,1,"#ff9a9a"); } else px(g,22,20,5,1,"#111");
  if(P.atk){ px(g,8,30,1,3,"#7ac8ff"); px(g,22,31,1,2,"#7ac8ff"); }
  px(g,5,35,5,2,"#fff"); px(g,22,35,5,2,"#fff");
};

/* ============ 5. CRIMSON BAT v9 — wide membranes ============ */
D.crimson_bat = (g,tint,ph)=>{
  const P=P_of(ph);
  const blood=(tint&&tint!=="#ffffff")?tint:"#c01a3a";
  const dk=shade(blood,-44), deep=shade(blood,-74), lite=shade(blood,36);
  const WA=Flap(P)*0.18;
  aura(g,Hb_of(P),"rgba(255,60,80,0.26)","rgba(255,60,80,0.12)");
  spark(g,[3,10,"#ff6a8a"],[28,6,"#fff"],[26,33,"#ff6a8a"]);
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?12:20,20); g.rotate(s<0?WA:-WA); g.translate(s<0?-12:-20,-20);
    g.fillStyle="#6a0818"; g.beginPath();
    if(s<0){ g.moveTo(12,18); g.lineTo(0,13); g.lineTo(2,17); g.lineTo(5,15); g.lineTo(7,19); g.lineTo(12,22); }
    else { g.moveTo(20,18); g.lineTo(32,13); g.lineTo(30,17); g.lineTo(27,15); g.lineTo(25,19); g.lineTo(20,22); }
    g.fill();
    // finger spars + veins
    px(g,s<0?5:24,15,1,5,deep); px(g,s<0?8:23,16,1,4,deep);
    px(g,s<0?3:26,16,3,2,"#3a0408"); px(g,s<0?3:26,16,3,1,"#ff6a8a");
    g.restore();
    px(g,s<0?1:28,12,2,4,"#6a0818"); px(g,s<0?1:29,12,1,2,"#ff6a8a"); px(g,s<0?1:29,12,1,1,"#fff");
    px(g,s<0?2:28,13,2,3,"#ff8a9a"); px(g,s<0?0:30,5,2,2,lite); px(g,s<0?0:30,5,1,1,"#fff");
  }
  px(g,3,9,2,3,"#ff6a8a"); px(g,27,9,2,3,"#ff6a8a");
  px(g,11,17,10,11,blood); px(g,11,17,10,1,lite); px(g,11,26,10,2,deep);
  px(g,11,17,2,11,deep); px(g,19,17,2,11,deep);
  px(g,13,19,6,7,"#ff2a4a"); px(g,13,19,6,1,"#ff8a8a"); px(g,14,20,4,5,"#ff6a8a"); px(g,15,21,2,2,"#fff");
  for(let y=19;y<25;y+=2) px(g,13,y,6,1,"rgba(0,0,0,0.22)");
  px(g,12,16,8,2,"#5a040c"); px(g,14,16,4,2,"#ffd93d"); px(g,15,16,2,1,"#fff");
  px(g,10,7,4,9,blood); px(g,18,7,4,9,blood); px(g,10,7,4,1,lite); px(g,18,7,4,1,lite);
  px(g,11,9,2,5,"#ff8a9a"); px(g,19,9,2,5,"#ff8a9a");
  px(g,10,6,2,2,lite); px(g,20,6,2,2,lite);
  g.fillStyle="#fff06a"; g.fillRect(13,13,3,3); g.fillRect(17,13,2,3);
  g.fillStyle="#111"; g.fillRect(14,14,1,2);
  g.fillStyle="#fff"; g.fillRect(13,13,1,1); g.fillRect(17,13,1,1);
  px(g,12,12,4,1,deep); px(g,16,12,4,1,deep);
  px(g,15,15,2,2,"#7a0a1a"); px(g,15,16,2,1,"#ff8a9a");
  if(!P.atk){ px(g,13,17,6,2,"#2a0408"); px(g,14,17,1,2,"#fff"); px(g,17,17,1,2,"#fff"); }
  else{ px(g,12,17,8,4,"#2a0408"); px(g,13,17,1,3,"#fff"); px(g,16,17,1,3,"#fff"); px(g,18,17,1,3,"#fff"); px(g,14,19,4,2,"#ff2a4a"); }
  px(g,12,28,2,4,deep); px(g,18,28,2,4,deep);
  px(g,12,31,2,1,"#ff6a8a"); px(g,18,31,2,1,"#ff6a8a");
};

/* ============ 6. CUMULUS MANTA v6 — FLAT RAY, big eyes ============ */
D.cumulus_manta = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const top="#e8f2f8", sh="#8fb4cc", deep="#4a6a8a", eye="#0a1a2a", drop="#6ac4ff";
  aura(g,hb,"rgba(200,230,245,0.28)","rgba(255,255,255,0.16)");
  spark(g,[4,10,drop],[28,8,"#fff"],[25,33,drop]);
  const glide=P.moving?[0,1,0,-1][P.f&3]:0;
  const tw=P.moving?[0,1,0,-1][P.f&3]:0;
  // sun glint
  px(g,14,3,4,2,"#fff2b0"); px(g,15,3,2,1,"#fff");
  // FLAT WINGS: horizontal bar, pointed tips at same height as body
  for(const s of [-1,1]){
    g.fillStyle=top; g.beginPath();
    if(s<0){ g.moveTo(16,16+glide); g.lineTo(1,17+glide); g.lineTo(1,21+glide); g.lineTo(5,20+glide); g.lineTo(9,22+glide); g.lineTo(14,21+glide); g.closePath(); }
    else { g.moveTo(16,16+glide); g.lineTo(31,17+glide); g.lineTo(31,21+glide); g.lineTo(27,20+glide); g.lineTo(23,22+glide); g.lineTo(18,21+glide); g.closePath(); }
    g.fill();
    // dark trailing edge + top highlight + spots
    if(s<0){ px(g,1,17+glide,5,1,"#fff"); px(g,1,20+glide,8,1,sh); px(g,4,18+glide,5,2,sh); px(g,6,18+glide,1,1,deep); }
    else { px(g,26,17+glide,5,1,"#fff"); px(g,23,20+glide,8,1,sh); px(g,23,18+glide,5,2,sh); px(g,25,18+glide,1,1,deep); }
    px(g,s<0?8:22,19+glide,2,2,drop); px(g,s<0?8:22,19+glide,1,1,"#fff");
  }
  // head lobes (two horns front)
  px(g,10,18,4,5,top); px(g,18,18,4,5,top); px(g,10,22,4,1,sh); px(g,18,22,4,1,sh);
  px(g,10,18,4,1,"#fff"); px(g,18,18,4,1,"#fff");
  // BODY: wide kite 10..22, white belly panel
  px(g,10,14,12,13,top); px(g,10,14,12,1,"#fff");
  px(g,10,14,2,13,sh); px(g,20,14,2,13,sh); px(g,10,25,12,2,sh);
  px(g,13,16,6,9,"#fff"); px(g,13,16,6,1,"#fff");
  // back spots + gills
  px(g,12,15,2,2,sh); px(g,18,15,2,2,sh); px(g,15,14,2,1,deep);
  px(g,13,23,2,1,deep); px(g,17,23,2,1,deep);
  // BIG FACE: 3x4 black eyes + glints + smile
  px(g,12,19,3,4,eye); px(g,17,19,3,4,eye);
  px(g,12,19,1,1,"#fff"); px(g,17,19,1,1,"#fff");
  px(g,13,20,1,2,"#fff");
  px(g,12,18,3,1,"#3a5a6a"); px(g,17,18,3,1,"#3a5a6a");
  px(g,14,24,4,2,"#3a6a7a"); px(g,15,25,2,1,drop);
  px(g,11,22,1,2,"#ffb0c0"); px(g,20,22,1,2,"#ffb0c0");
  // whip tail from body bottom
  px(g,15+tw,27,2,7,top); px(g,15+tw,27,1,7,sh);
  px(g,14+tw,33,4,3,deep); px(g,15+tw,33,2,1,"#fff");
  if(P.atk||P.moving){ px(g,8,29,1,3,drop); px(g,23,29,1,3,drop); px(g,13,30,1,2,drop); px(g,18,30,1,2,drop); }
};

/* ============ 7. LAMASSU CUB v6 — wings BEHIND, bearded head ============ */
D.lamassu_cub = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const hide="#c9a86a", dark="#6a4a2a", lite="#f2e2b8";
  const wing="#ffffff", wingD="#d4c9b8", gold="#d8a018", goldL="#f6d34e";
  const skin="#e8b888", skinD="#8a4a34", beard="#4a2a1a";
  aura(g,hb,"rgba(220,190,140,0.26)","rgba(255,230,190,0.14)");
  spark(g,[3,13,goldL],[28,8,"#fff"],[26,33,goldL]);
  const W=P.atk?-2:0;
  // WINGS BEHIND BODY, low (never touch head): left 1-11, right 21-31, y14-24
  for(const s of [-1,1]){
    const bx=s<0?1:21;
    px(g,bx,14+W,10,7,wing); px(g,bx,14+W,10,1,"#fff"); px(g,bx,19+W,10,2,wingD);
    for(let fx=0;fx<10;fx+=2) px(g,bx+fx,15+W,1,3,"#e8e0d0");
    px(g,bx,21+W,10,2,wingD); px(g,bx,21+W,10,1,dark);
    px(g,bx+1,23+W,3,3,wing); px(g,bx+6,23+W,3,3,wing);
    px(g,bx+1,25+W,3,1,wingD); px(g,bx+6,25+W,3,1,wingD);
  }
  // BULL BODY low + belly + brand
  px(g,6,25,20,7,hide); px(g,6,25,20,1,lite); px(g,6,30,20,2,dark);
  px(g,6,25,2,7,dark); px(g,24,25,2,7,dark);
  px(g,10,27,3,2,lite); px(g,15,27,3,2,lite); px(g,20,27,2,2,lite);
  px(g,11,28,3,2,gold); px(g,11,28,1,1,"#fff");
  // 4 legs + hooves + anklets
  px(g,7+Q.x1,30+Q.d1,3,4,hide); px(g,12,30,3,4,hide); px(g,17,30,3,4,hide); px(g,22+Q.x2,30+Q.d2,3,4,hide);
  px(g,7+Q.x1,33+Q.d1,3,1,gold); px(g,22+Q.x2,33+Q.d2,3,1,gold);
  px(g,7+Q.x1,34+Q.d1,3,2,"#2a1a0e"); px(g,12,34,3,2,"#2a1a0e"); px(g,17,34,3,2,"#2a1a0e"); px(g,22+Q.x2,34+Q.d2,3,2,"#2a1a0e");
  // tail
  px(g,3,25,2,6,hide); px(g,2,30,4,3,dark); px(g,3,30,2,1,"#fff");
  // HUMAN TORSO center (skin distinct from hide)
  px(g,13,18,6,7,skin); px(g,13,18,6,1,"#f6d0b0"); px(g,13,23,6,2,skinD);
  px(g,13,18,1,7,skinD); px(g,18,18,1,7,skinD);
  // necklace + tablet
  px(g,13,19,6,1,gold); px(g,15,20,3,3,"#f2e8d0"); px(g,16,21,1,2,"#c93b3b");
  // NECK
  px(g,14,16,4,3,skin); px(g,14,16,4,1,"#f6d0b0");
  // HUMAN HEAD distinct + BEARD + horned cap (no wing overlap)
  px(g,12,7,8,8,skin); px(g,12,7,8,1,"#f6d0b0"); px(g,12,13,8,2,skinD);
  px(g,12,7,1,8,skinD); px(g,19,7,1,8,skinD);
  // beard (lamassu signature)
  px(g,13,13,6,4,beard); px(g,13,13,6,1,"#6a3a22"); px(g,15,14,2,2,"#6a3a22");
  px(g,16,16,1,1,skin);
  // horned cap
  px(g,12,4,8,4,dark); px(g,12,4,8,1,goldL); px(g,12,7,8,1,"#3a2410");
  px(g,11,2,3,4,gold); px(g,18,2,3,4,gold); px(g,11,2,3,1,"#fff"); px(g,18,2,3,1,"#fff");
  px(g,11,10,2,5,beard); px(g,19,10,2,5,beard);
  // face: brown eyes + brows + blush
  g.fillStyle="#3a2410"; g.fillRect(13,10,2,2); g.fillRect(17,10,2,2);
  g.fillStyle="#fff"; g.fillRect(13,10,1,1); g.fillRect(17,10,1,1);
  px(g,13,9,2,1,"#222"); px(g,17,9,2,1,"#222");
  px(g,12,12,2,1,"#d08070"); px(g,18,12,2,1,"#d08070");
  if(P.atk){ px(g,15,14,2,1,"#fff"); } else px(g,15,13,2,1,beard);
};

/* ============ 8. MAGMA EEL v9 — S-coil + cobra neck ============ */
D.magma_eel = (g,tint,ph)=>{
  const P=P_of(ph);
  const sw0=Sg(P,0,1), sw1=Sg(P,2,1);
  const hd=P.moving?sw1:0;
  const skin=(tint&&tint!=="#ffffff")?tint:"#c93a12";
  const dk=shade(skin,-48), crust="#2a1210", lite="#ff8a3a", hot="#ffd93d", white="#fff2b0", glow="#ff5a1a";
  aura(g,Hb_of(P),"rgba(255,110,30,0.30)","rgba(255,60,20,0.14)");
  spark(g,[3,16,hot],[28,10,"#fff"],[26,33,hot]);
  px(g,4,33,24,3,"#3a1210"); px(g,6,32,8,2,"#5a1e0e"); px(g,18,32,6,2,"#5a1e0e");
  px(g,8,33,3,1,hot); px(g,20,33,2,1,glow);
  // S-coils: rear + mid offset opposite + belly
  px(g,2+sw1,29,12,5,crust); px(g,3+sw1,29,10,1,skin); px(g,3+sw1,33,10,1,"#1a0806");
  px(g,16-sw1,29,13,5,crust); px(g,17-sw1,29,11,1,skin); px(g,17-sw1,33,11,1,"#1a0806");
  px(g,5+sw0,27,20,5,skin); px(g,5+sw0,27,20,1,lite); px(g,5+sw0,31,20,1,dk);
  for(let x=6;x<24;x+=4){ px(g,x+sw0,28,2,3,hot); px(g,x+sw0,28,1,1,white); }
  px(g,6+sw0,30,3,1,"#7a1e0a"); px(g,14+sw0,30,3,1,"#7a1e0a");
  // dorsal spines tall + ember membranes
  for(let i=0;i<5;i++){ const fx=6+i*4+sw0;
    px(g,fx,21,2,7,crust); px(g,fx,21,2,1,hot); px(g,fx+1,22,1,5,glow);
    if(i%2===0){ px(g,fx-1,23,2,3,glow); px(g,fx-1,23,2,1,hot); }
  }
  px(g,6+sw0,23,20,2,"rgba(255,120,40,0.4)");
  px(g,1+sw1,26,4,4,skin); px(g,1+sw1,26,4,1,hot);
  px(g,26-sw1,27,4,4,dk); px(g,27-sw1,27,4,1,hot);
  // tall cobra neck + throat furnace
  px(g,19+hd,19,6,10,skin); px(g,19+hd,19,2,10,crust); px(g,23+hd,19,2,10,crust);
  px(g,20+hd,21,4,7,hot); px(g,21+hd,22,2,5,glow); px(g,21+hd,22,1,1,white);
  px(g,19+hd,19,6,1,lite);
  // hooded head: basalt helm + horns + fierce gold eyes
  px(g,17+hd,10,11,10,skin); px(g,17+hd,10,11,1,lite); px(g,17+hd,18,11,2,dk);
  px(g,17+hd,10,2,10,crust); px(g,26+hd,10,2,10,crust);
  g.fillStyle=crust; g.beginPath(); g.moveTo(18+hd,11); g.lineTo(15+hd,5); g.lineTo(19+hd,10); g.fill();
  g.beginPath(); g.moveTo(26+hd,11); g.lineTo(29+hd,5); g.lineTo(25+hd,10); g.fill();
  px(g,15+hd,5,2,2,hot); px(g,27+hd,5,2,2,hot); px(g,15+hd,5,1,1,white);
  px(g,19+hd,8,7,2,hot); px(g,19+hd,8,7,1,white);
  g.fillStyle="#ffe14d"; g.fillRect(19+hd,11,3,3); g.fillRect(24+hd,11,3,3);
  g.fillStyle="#111"; g.fillRect(20+hd,12,1,2); g.fillRect(25+hd,12,1,2);
  g.fillStyle="#fff"; g.fillRect(19+hd,11,1,1); g.fillRect(24+hd,11,1,1);
  px(g,18+hd,10,5,1,crust); px(g,23+hd,10,5,1,crust);
  if(!P.atk){ px(g,19+hd,16,6,2,crust); px(g,20+hd,16,1,2,"#fff"); px(g,23+hd,16,1,2,"#fff"); px(g,21+hd,17,2,1,hot); }
  else{ px(g,18+hd,16,8,4,crust); px(g,19+hd,16,2,3,"#fff"); px(g,24+hd,16,2,3,"#fff"); px(g,20+hd,18,4,2,hot); px(g,21+hd,18,2,1,white); }
  px(g,17+hd,14,1,2,hot); px(g,27+hd,14,1,2,hot);
};

/* ============ 9. MAGMA TORTOISE v9 — high dome ============ */
D.magma_tortoise = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P), Q=Q_of(P);
  const shell=(tint&&tint!=="#ffffff")?tint:"#7a2a1a";
  const dk="#2a0e08", crust="#3a1210", lite="#a04a2a", hot="#ff7b2e", gold="#ffd93d", white="#fff2b0";
  aura(g,hb,"rgba(255,110,30,0.28)","rgba(255,60,20,0.12)");
  spark(g,[3,18,hot],[28,12,"#fff"],[26,33,gold]);
  px(g,4,34,24,2,"rgba(255,120,40,0.4)"); px(g,6,35,5,1,hot); px(g,21,35,5,1,hot);
  px(g,5+Q.x1,27+Q.d1,4,7,dk); px(g,22+Q.x2,27+Q.d2,4,7,dk);
  px(g,5+Q.x1,27+Q.d1,1,7,lite); px(g,25+Q.x2,27+Q.d2,1,7,crust);
  px(g,5+Q.x1,30+Q.d1,4,1,hot); px(g,22+Q.x2,30+Q.d2,4,1,hot);
  px(g,4+Q.x1,33+Q.d1,6,2,dk); px(g,21+Q.x2,33+Q.d2,6,2,dk);
  px(g,4+Q.x1,33+Q.d1,2,1,"#e8e0d0"); px(g,21+Q.x2,33+Q.d2,2,1,"#e8e0d0");
  px(g,1+Sg(P,0,1),27,4,4,dk); px(g,0+Sg(P,0,1),29,3,3,hot); px(g,0+Sg(P,0,1),29,1,1,white);
  // HIGH DOME: base + crown + lava core + veins
  px(g,5,17,21,11,shell); px(g,5,17,21,2,lite); px(g,5,26,21,2,dk);
  px(g,5,17,2,11,dk); px(g,24,17,2,11,dk);
  px(g,9,13,13,5,shell); px(g,9,13,13,1,lite); px(g,9,17,13,1,dk);
  px(g,12,14,3,3,hot); px(g,16,13,4,5,gold); px(g,17,14,2,3,hot); px(g,12,14,3,1,white); px(g,16,13,4,1,white);
  px(g,21,15,2,4,hot); px(g,21,15,2,1,white);
  for(let x=7;x<24;x+=4){ px(g,x,19,1,7,dk); px(g,x,19,1,1,lite); }
  px(g,7,22,3,3,hot); px(g,15,22,3,3,gold); px(g,20,22,3,3,hot);
  px(g,5,26,21,1,hot);
  px(g,4,25,23,3,crust); px(g,4,25,23,1,hot);
  px(g,6,25,2,2,hot); px(g,15,25,2,2,gold); px(g,24,25,1,2,hot);
  if(P.moving&&(P.f&1)){ px(g,9,11,1,2,"rgba(255,255,255,0.6)"); px(g,22,10,1,2,"rgba(255,255,255,0.6)"); }
  px(g,9,28,13,2,"#d9b896"); px(g,10,28,11,1,"#fff");
  const eb=hb;
  // TORTOISE skin distinct from shell (leathery lava-hide, not shell brown)
  const tskin="#9a5a30", tskinD="#5a2e14", tskinL="#d89a5a", tbeak="#e8cf9a";
  // shell collar shadow BEHIND neck = separation gap so head pops
  px(g,20,20+eb,4,7,dk); px(g,20,20+eb,4,1,"#111");
  // THICK wrinkled neck
  px(g,21,21+eb,6,6,tskin); px(g,21,21+eb,6,1,tskinL); px(g,21,25+eb,6,2,tskinD);
  px(g,22,22+eb,4,1,tskinD); px(g,22,24+eb,4,1,"rgba(0,0,0,0.35)");
  px(g,22,23+eb,2,1,hot); // ember crack in neck folds
  // TORTOISE HEAD: blunt dome, NO horns/ears — round skull, skin not shell
  px(g,22,14+eb,9,9,tskin); px(g,22,14+eb,9,2,tskinL);
  px(g,23,13+eb,6,2,tskin); px(g,23,13+eb,6,1,tskinL);
  px(g,22,14+eb,2,9,tskinD); px(g,29,15+eb,2,8,tskinD);
  px(g,22,21+eb,9,2,tskinD);
  // dome highlight + scale pits + cracks
  px(g,24,14+eb,4,1,"#fff"); px(g,25,16+eb,1,1,tskinD); px(g,28,16+eb,1,1,tskinD);
  px(g,26,15+eb,1,2,hot);
  // heavy-lidded TORTOISE EYE: small dark + ember glint
  px(g,23+eb,17,4,1,tskinD);
  px(g,24+eb,18,2,2,"#1a0e06"); g.fillStyle="#ff9a4a"; g.fillRect(24+eb,18,1,1);
  px(g,26+eb,19,1,1,"#fff");
  px(g,23+eb,20,4,1,"rgba(0,0,0,0.3)");
  // SHORT HOOKED BEAK: wide blunt tortoise bill, downturned
  px(g,26,20+eb,5,3,tbeak); px(g,26,20+eb,5,1,"#fff");
  px(g,27,22+eb,4,1,"#8a6a4a"); px(g,29,22+eb,2,1,"#5a3a22");
  px(g,30,20+eb,1,2,"#5a3a22"); // hooked tip drops down
  px(g,27,20+eb,1,1,"#5a3a22"); // nostril dot
  px(g,26,23+eb,5,1,tskinD);
  // chin + throat scales
  px(g,24,24+eb,4,1,tskinD);
  if(P.atk){ px(g,26,22+eb,5,2,"#4a1a0e"); px(g,27,23+eb,3,1,hot); px(g,28,24+eb,2,1,hot); }
};

/* ============ 10. ONI IMP v9 ============ */
D.oni_imp = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin=(tint&&tint!=="#ffffff")?tint:"#c93b3b";
  const dk=shade(skin,-44), deep=shade(skin,-74), lite=shade(skin,34);
  const gold="#ffd93d", goldL="#fff2b0", iron="#5a5e66", cloth="#2a4a7a";
  aura(g,hb,"rgba(255,70,70,0.26)","rgba(255,217,61,0.12)");
  spark(g,[3,18,gold],[28,12,"#fff"],[26,33,gold]);
  px(g,9+A.lx,28+A.ld,5,6,skin); px(g,18+A.rx,28+A.rd,5,6,skin);
  px(g,9+A.lx,28+A.ld,1,6,lite); px(g,21+A.rx,28+A.rd,1,6,deep);
  px(g,9+A.lx,31+A.ld,5,2,dk); px(g,18+A.rx,31+A.rd,5,2,dk);
  px(g,8+A.lx,33+A.ld,7,3,"#f2e0b0"); px(g,17+A.rx,33+A.rd,7,3,"#f2e0b0");
  px(g,8+A.lx,33+A.ld,7,1,"#111"); px(g,17+A.rx,33+A.rd,7,1,"#111");
  px(g,9+A.lx,30+A.ld,5,1,"#f2e0b0");
  px(g,8,17,16,12,skin); px(g,8,17,16,2,lite); px(g,8,27,16,2,dk);
  px(g,8,17,2,12,deep); px(g,22,17,2,12,deep);
  px(g,12,19,8,6,"#f2e0b0"); px(g,12,19,8,1,"#fff"); px(g,14,20,1,5,"#111"); px(g,17,20,1,5,"#111");
  px(g,9,25,14,4,"#e8a020"); px(g,9,25,14,1,goldL); px(g,9,28,14,1,"#7a4a10");
  px(g,14,25,4,2,"#111"); px(g,15,25,2,1,cloth);
  px(g,4+A.lax,19+A.la,4,7,skin); px(g,4+A.lax,19+A.la,1,7,lite);
  px(g,24+A.rax,19+A.ra-(P.atk?3:0),4,7,skin); px(g,27+A.rax,19+A.ra-(P.atk?3:0),1,7,lite);
  px(g,3+A.lax,25+A.la,5,3,iron); px(g,3+A.lax,25+A.la,5,1,"#c9ccd4"); px(g,4+A.lax,26+A.la,1,1,gold);
  px(g,3+A.lax,28+A.la,2,2,"#e8e0d0"); px(g,6+A.lax,28+A.la,2,2,"#e8e0d0");
  const sw=P.atk?-5:0;
  px(g,25+A.rax,11+A.ra+sw,4,4,iron); px(g,25+A.rax,11+A.ra+sw,4,1,"#fff");
  px(g,25+A.rax,15+A.ra+sw,3,10,"#5a3a22"); px(g,25+A.rax,15+A.ra+sw,1,10,"#a97648");
  px(g,23+A.rax,14+A.ra+sw,7,5,"#7a7a88"); px(g,23+A.rax,14+A.ra+sw,7,1,"#fff"); px(g,23+A.rax,18+A.ra+sw,7,1,"#3a3a44");
  px(g,22+A.rax,13+A.ra+sw,2,2,iron); px(g,28+A.rax,13+A.ra+sw,2,2,iron);
  px(g,26+A.rax,14+A.ra+sw,2,2,gold); px(g,26+A.rax,14+A.ra+sw,1,1,"#fff");
  px(g,9+A.hx,8+hb,14,11,skin); px(g,9+A.hx,8+hb,14,2,lite); px(g,9+A.hx,17+hb,14,2,dk);
  px(g,9+A.hx,8+hb,2,11,deep); px(g,21+A.hx,8+hb,2,11,deep);
  px(g,8+A.hx,5+hb,16,4,"#111"); px(g,8+A.hx,5+hb,16,1,"#3a3a44"); px(g,10+A.hx,6+hb,3,2,"#5a5e66");
  g.fillStyle=gold; g.beginPath(); g.moveTo(10+A.hx,7+hb); g.lineTo(7+A.hx,1+hb); g.lineTo(11+A.hx,6+hb); g.fill();
  g.beginPath(); g.moveTo(22+A.hx,7+hb); g.lineTo(25+A.hx,1+hb); g.lineTo(21+A.hx,6+hb); g.fill();
  px(g,7+A.hx,1+hb,2,2,goldL); px(g,24+A.hx,1+hb,2,2,goldL);
  g.fillStyle="#ffe14d"; g.fillRect(11+A.hx,11+hb,4,3); g.fillRect(18+A.hx,11+hb,3,3);
  g.fillStyle="#111"; g.fillRect(12+A.hx,12+hb,1,2); g.fillRect(19+A.hx,12+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(11+A.hx,11+hb,1,1); g.fillRect(18+A.hx,11+hb,1,1);
  px(g,10+A.hx,10+hb,5,1,deep); px(g,17+A.hx,10+hb,5,1,deep);
  px(g,13+A.hx,14+hb,6,2,"#fff"); px(g,14+A.hx,14+hb,1,2,"#fff"); px(g,17+A.hx,14+hb,1,2,"#fff");
  if(P.atk){ px(g,12+A.hx,15+hb,8,3,"#5a0a0a"); px(g,13+A.hx,15+hb,2,3,"#fff"); px(g,18+A.hx,15+hb,2,3,"#fff"); }
  else px(g,13+A.hx,15+hb,6,1,"#5a0a0a");
  px(g,14+A.hx,13+hb,4,1,"#7a1f1f");
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="M10V10|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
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
