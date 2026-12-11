/* src/sprites/sprite_boss_hd15.js — HD REDESIGN (15 bosses).
 * Paints each boss at 3x (96x144) with sub-pixel detail (fractional coords,
 * 0.33px texture, soft rgba folds, gem facets, fabric weave), and returns
 * the 96x144 HD canvas directly. Loaded AFTER sprite_peter_final.js,
 * BEFORE ink_outline — outermost for these 15 kinds.
 * Targets: bandit_warlord, harpy_matriarch, baba_yaga, drowned_captain, joker,
 * cursed_pharaoh, hell_magus, ember_inquisitor, flesh_sculptor, umbral_matriarch,
 * organ_choirmaster, bile_cardinal, blood_evangel, skin_pope, mirror_abbot.
 */
(function(){
"use strict";
const S = 3;
function PX(g,x,y,w,h,c){ g.fillStyle=c; g.fillRect(x*S,y*S,w*S,h*S); }
function shade(hex,amt){
  const n=parseInt(String(hex).slice(1),16); if(isNaN(n)) return hex;
  let r=(n>>16)+amt, gg=((n>>8)&255)+amt, b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r)); gg=Math.max(0,Math.min(255,gg)); b=Math.max(0,Math.min(255,b));
  return "#"+((r<<16)|(gg<<8)|b).toString(16).padStart(6,"0");
}
function cvHD(){ const c=document.createElement("canvas"); c.width=32*S; c.height=48*S; return c; }
function cvFin(){ const c=document.createElement("canvas"); c.width=32; c.height=48; return c; }
function P_of(ph){ try{ return window.Anim.normP(ph); }catch(e){ return {f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; } }
function A_of(P){ try{ return window.Anim.limb(P); }catch(e){ return {lx:0,rx:0,ld:0,rd:0,lax:0,rax:0,la:0,ra:0,hx:0}; } }
function Hb_of(P){ try{ return window.Anim.hbob(P); }catch(e){ return 0; } }
function Sg(P,i,a){ try{ return window.Anim.seg(P,i,a||1); }catch(e){ return 0; } }
function Wflap(P){ try{ return (window.Anim&&window.Anim.flap?window.Anim.flap(P):0); }catch(e){ return 0; } }
function auraHD(g,hb,c1,c2){
  g.fillStyle=c1; g.beginPath(); g.ellipse(16*S,26*S+hb*S,13*S,16*S,0,0,7); g.fill();
  g.fillStyle=c2; g.beginPath(); g.ellipse(16*S,28*S+hb*S,8*S,11*S,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16*S,45.5*S,8*S,1.6*S,0,0,7); g.fill();
}
function sparkHD(g,pts){ for(const p of pts){ PX(g,p[0],p[1],p[3]||1,p[4]||1,p[2]); } }
function faceBaseHD(g,skin,skinL,skinD,hx,hb){
  PX(g,11+hx,6+hb,10,7,skin);
  PX(g,11+hx,6+hb,10,1,skinL);
  PX(g,11+hx,6+hb,10,0.5,"rgba(255,255,255,0.5)");
  PX(g,11+hx,12+hb,10,1,skinD);
  PX(g,11+hx,6+hb,1,7,skinD); PX(g,20+hx,6+hb,1,7,skinD);
  PX(g,12+hx,7+hb,8,0.6,"rgba(255,255,255,0.25)");
  PX(g,12+hx,11.5+hb,8,0.5,"rgba(0,0,0,0.18)");
}
function eyesHD(g,hx,hb,lx,rx,y,iris){
  // sclera 2.2x2.2 with soft edge, iris, pupil, catchlight, lash, brow shadow
  for(const ex of [lx,rx]){
    PX(g,ex+hx,y+hb,2.2,2.2,"#f4f0e8");
    PX(g,ex+hx,y+hb,2.2,0.5,"rgba(0,0,0,0.35)");
    PX(g,ex+hx+0.4,y+hb+0.4,1.4,1.6,iris);
    PX(g,ex+hx+0.8,y+hb+0.7,0.7,1.1,"#0a0a0e");
    PX(g,ex+hx+0.3,y+hb+0.3,0.6,0.6,"#fff");
    PX(g,ex+hx+1.3,y+hb+1.5,0.4,0.4,"rgba(255,255,255,0.9)");
  }
  PX(g,lx+hx-0.3,y+hb-1,2.6,0.7,"rgba(0,0,0,0.45)");
  PX(g,rx+hx-0.3,y+hb-1,2.6,0.7,"rgba(0,0,0,0.45)");
}
function browsHD(g,hx,hb,col){
  PX(g,11.7+hx,7.6+hb,2.8,0.8,col);
  PX(g,17.2+hx,7.6+hb,2.8,0.8,col);
  PX(g,11.7+hx,7.6+hb,2.8,0.3,"rgba(255,255,255,0.25)");
}
function bootsHD(g,P,A,top,sole){
  PX(g,10+A.lx,43+A.ld,5,2,top); PX(g,17+A.rx,43+A.rd,5,2,top);
  PX(g,10+A.lx,43+A.ld,5,0.6,"rgba(255,255,255,0.28)"); PX(g,17+A.rx,43+A.rd,5,0.6,"rgba(255,255,255,0.28)");
  PX(g,10+A.lx,44.2+A.ld,5,0.8,"rgba(0,0,0,0.4)");
  PX(g,10+A.lx,45+A.ld,5,1,sole); PX(g,17+A.rx,45+A.rd,5,1,sole);
}
function trousersHD(g,P,A,col,lite,dark){
  PX(g,10+A.lx,30+A.ld,5,13,col); PX(g,17+A.rx,30+A.rd,5,13,col);
  PX(g,10+A.lx,30+A.ld,1,13,lite); PX(g,17+A.rx,30+A.rd,1,13,lite);
  PX(g,10+A.lx,30+A.ld,0.5,13,"rgba(255,255,255,0.3)");
  PX(g,14+A.lx,30+A.ld,1,13,dark); PX(g,21+A.rx,30+A.rd,1,13,dark);
  PX(g,10+A.lx,36+A.ld,5,1,"rgba(0,0,0,0.25)"); PX(g,17+A.rx,36+A.rd,5,1,"rgba(0,0,0,0.25)");
  // weave
  for(let y=32;y<42;y+=2){ PX(g,11+A.lx,y+A.ld,3,0.4,"rgba(0,0,0,0.12)"); PX(g,18+A.rx,y+A.rd,3,0.4,"rgba(0,0,0,0.12)"); }
}
const D = {};

/* ============ 1. BANDIT WARLORD — dust-caked outlaw king ============ */
D.bandit_warlord = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const coat="#4a3628", coatD="#241a12", coatL="#8a6c4e";
  const skin="#d9a06b", skinD="#8a5a30", skinL="#f2c890";
  auraHD(g,hb,"rgba(200,120,60,0.20)","rgba(255,217,61,0.10)");
  sparkHD(g,[[3,32,"#ffe9a0"],[28,20,"#fff",0.7,0.7],[26,33,"#ffb35a",0.7,0.7],[5,18,"rgba(255,255,255,0.6)",0.5,0.5]]);
  trousersHD(g,P,A,"#5a4433","#8a6f52","#2e2118");
  bootsHD(g,P,A,"#1c1410","#0c0a08");
  PX(g,9+A.lx,44+A.ld,1,1,"#c9a227"); PX(g,23+A.rx,44+A.rd,1,1,"#c9a227");
  PX(g,10+A.lx,44.5+A.ld,1.5,0.5,"#8a6a1a"); PX(g,17+A.rx,44.5+A.rd,1.5,0.5,"#8a6a1a");
  // duster: panels, worn edges, dust, lining
  PX(g,9,15,14,16,coat); PX(g,9,15,2,16,coatL); PX(g,21,15,2,16,coatD);
  // double-breasted brass + piping + service medal
  PX(g,13,16,1.4,1.4,"#c9a227"); PX(g,17,16,1.4,1.4,"#c9a227");
  PX(g,13,20,1.4,1.4,"#c9a227"); PX(g,17,20,1.4,1.4,"#c9a227");
  PX(g,13.3,16.3,0.5,0.5,"#fff"); PX(g,17.3,20.3,0.5,0.5,"#fff");
  PX(g,10,15,0.7,16,"#c9a227"); PX(g,21.3,15,0.7,16,"#c9a227");
  PX(g,18,22,1.6,1.6,"#e8e0d0"); PX(g,18.4,22.4,0.8,0.8,"#a01212");
  PX(g,9,15,14,0.7,coatL); PX(g,9,15,14,0.35,"rgba(255,255,255,0.4)");
  PX(g,9,30,14,1,coatD); PX(g,9,30,14,0.5,"rgba(0,0,0,0.4)");
  PX(g,9,15,0.7,16,"rgba(255,255,255,0.20)"); PX(g,24.3,15,0.7,16,"rgba(0,0,0,0.4)");
  PX(g,12,15,2,5,"#1f1812"); PX(g,18,15,2,5,"#1f1812");
  PX(g,13,15,0.7,5,skinL); PX(g,18,15,0.7,5,skinL);
  for(let y=17;y<31;y+=2.5){ PX(g,10,y,1,0.5,"rgba(0,0,0,0.15)"); PX(g,21,y,1,0.5,"rgba(0,0,0,0.25)"); }
  // dust + wear
  PX(g,10,26,4,2,"rgba(190,170,130,0.25)"); PX(g,18,27,4,2,"rgba(190,170,130,0.22)");
  PX(g,11,28,2,1,"rgba(0,0,0,0.2)"); PX(g,19,28,2,1,"rgba(0,0,0,0.2)");
  // buttons + belt
  PX(g,15,17,1.6,1,"#c9a227"); PX(g,15,21,1.6,1,"#c9a227"); PX(g,15,25,1.6,1,"#c9a227");
  PX(g,15,17,0.6,1,"#fff"); PX(g,15,21,0.6,1,"#fff"); PX(g,15,25,0.6,1,"#fff");
  PX(g,10,28,12,2,"#3a2a1a"); PX(g,10,28,12,0.5,"#8a5a33"); PX(g,10,29.5,12,0.5,"rgba(0,0,0,0.5)");
  PX(g,14,28,3.4,2,"#c9a227"); PX(g,14,28,3.4,0.5,"#fff2b0"); PX(g,15,28.6,1.2,0.8,"#5a3a22");
  PX(g,9,30,2,3,coat); PX(g,21,30,2,3,coat);
  PX(g,9,30,0.6,3,coatL); PX(g,22.4,30,0.6,3,coatD);
  // flared duster skirt flanking the legs + shoulder cape (long-coat column)
  PX(g,7,28,3,14,coat); PX(g,22,28,3,14,coat);
  PX(g,7,28,1,14,coatD); PX(g,24,28,1,14,coatD); PX(g,7,28,3,0.7,coatL);
  PX(g,6,14,4,4,coatD); PX(g,22,14,4,4,coatD); PX(g,6,14,4,0.7,coatL);
  // duster vents + spur straps: forked tails, buckle glints
  PX(g,15,30,2,3,"#0c0806"); PX(g,9,32,2,1,coatD); PX(g,21,32,2,1,coatD);
  PX(g,11,40,3,0.8,"#8a5a33"); PX(g,18,40,3,0.8,"#8a5a33"); PX(g,12,40,1,0.8,"#c9a227");
  // live motion: feather flutters, spur buckle blinks
  const swyB=P.moving?[0,1,0,-1][P.f&3]:0, idlB=Sg(P,2,1);
  PX(g,24+A.hx+swyB*0.5,3.4+hb,2.2,0.8,"#c94a4a");
  PX(g,12+swyB,40,1,1, idlB>0?"#fff":"#c9a227");
  // bandolier + pin
  PX(g,11,16,1.6,2,"#3a2412"); PX(g,13,19,1.6,2,"#3a2412"); PX(g,15,22,1.6,2,"#3a2412"); PX(g,17,25,1.6,2,"#3a2412");
  PX(g,11,16,0.7,0.7,"#ffd93d"); PX(g,13,19,0.7,0.7,"#ffd93d"); PX(g,15,22,0.7,0.7,"#ffd93d"); PX(g,17,25,0.7,0.7,"#ffd93d");
  PX(g,14,22,2.6,2.6,"#a01212"); PX(g,14,22,2.6,0.5,"#ff8a8a"); PX(g,15,23,0.8,0.8,"#fff");
  // RIGHT arm + executioner blade UP
  PX(g,24+A.rax,17+A.ra,3,9,"#7a1f1f"); PX(g,24+A.rax,17+A.ra,0.7,9,"#ff8a8a"); PX(g,26.3+A.rax,17+A.ra,0.7,9,"rgba(0,0,0,0.4)");
  PX(g,24+A.rax,24+A.ra,3,2,"#3a2a1a"); PX(g,24+A.rax,28+A.ra,3,2,skin); PX(g,24+A.rax,28+A.ra,3,0.5,skinL);
  const sw=P.atk?-4:0;
  PX(g,24+A.rax,24+A.ra+sw,2.4,5,"#5a3a22"); PX(g,24+A.rax,24+A.ra+sw,0.8,5,"#a97648");
  PX(g,23+A.rax,22+A.ra+sw,4.4,1.6,"#8a5a33"); PX(g,23+A.rax,22+A.ra+sw,4.4,0.5,"#ffd93d");
  PX(g,24+A.rax,12+A.ra+sw,2.6,10,"#c9ccd4"); PX(g,24+A.rax,12+A.ra+sw,0.9,10,"#fff");
  PX(g,24+A.rax,20+A.ra+sw,2.6,1.6,"#5a5a66"); PX(g,25+A.rax,12+A.ra+sw,0.9,3,"#8a1f1f");
  PX(g,25.5+A.rax,13+A.ra+sw,0.5,2,"#fff");
  // LEFT arm + blunderbuss DOWN
  PX(g,6+A.lax,17+A.la,3,9,"#7a1f1f"); PX(g,6+A.lax,17+A.la,0.7,9,"#ff8a8a");
  PX(g,6+A.lax,26+A.la,3,2,"#3a2a1a"); PX(g,6+A.lax,28+A.la,3,2,skin); PX(g,6+A.lax,28+A.la,1,2,skinL);
  PX(g,3+A.lax,20+A.la,2,9,"#5a3a22"); PX(g,3+A.lax,20+A.la,0.7,9,"#c9a06a");
  PX(g,3+A.lax,18+A.la,2,3,"#c9a227"); PX(g,3+A.lax,18+A.la,2,0.5,"#fff2b0");
  PX(g,2+A.lax,28+A.la,3.4,2.6,"#5a3a22"); PX(g,2+A.lax,28+A.la,3.4,0.5,"#8a5a33");
  PX(g,5+A.lax,24+A.la,2.4,2.4,"#ffd93d"); PX(g,5.6+A.lax,24.6+A.la,0.8,0.8,"#fff");
  // neck + face
  PX(g,14+A.hx,13+hb,4,2,skinD); PX(g,14+A.hx,13+hb,4,0.5,"rgba(0,0,0,0.3)");
  faceBaseHD(g,skin,skinL,skinD,A.hx,hb);
  PX(g,11+A.hx,9+hb,0.7,2,"#8a2a2a"); PX(g,11+A.hx,9+hb,0.35,2,"#ff8a8a");
  // HARD-BITTEN: heavy scarred brow, steel eyes, stubble fields
  PX(g,11.4+A.hx,7.4+hb,3.2,1,"#1a0e06"); PX(g,17.4+A.hx,7.4+hb,3.2,1,"#1a0e06");
  PX(g,12+A.hx,8.8+hb,2.4,2,"#e8e0d0"); PX(g,17.4+A.hx,8.8+hb,2.4,2,"#e8e0d0");
  PX(g,12.4+A.hx,9.2+hb,1.6,1.4,"#3a5a7a"); PX(g,17.8+A.hx,9.2+hb,1.6,1.4,"#3a5a7a");
  PX(g,12.8+A.hx,9.5+hb,0.8,1,"#0a0a0e"); PX(g,18.2+A.hx,9.5+hb,0.8,1,"#0a0a0e");
  PX(g,12.3+A.hx,8.9+hb,0.5,0.5,"#fff");
  PX(g,11.6+A.hx,12.6+hb,8.8,1.2,"rgba(60,40,26,0.35)");
  for(let sx=12;sx<20;sx+=1){ PX(g,sx+A.hx,13+hb,0.5,0.5,"rgba(40,26,14,0.5)"); }
  PX(g,15+A.hx,10+hb,0.7,1.6,skinD);
  PX(g,12+A.hx,11.4+hb,3,0.7,"rgba(160,90,50,0.5)"); // eye bags
  PX(g,17+A.hx,11.4+hb,3,0.7,"rgba(160,90,50,0.5)");
  PX(g,19+A.hx,14+hb,0.7,3,"#c93b3b"); PX(g,19+A.hx,14+hb,0.35,3,"#ff8a8a");
  PX(g,12+A.hx,18+hb,1,1,"#7a4a3a"); PX(g,15+A.hx,18.6+hb,1,1,"#7a4a3a"); PX(g,18+A.hx,18+hb,1,1,"#7a4a3a");
  PX(g,12+A.hx,19+hb+(P.atk?1:0),5,0.8,"#5a1a1a");
  // hat: brim + crown + band + skull + feather
  PX(g,4+A.hx,4.4+hb,24,2.4,coat); PX(g,4+A.hx,4.4+hb,24,0.6,coatL); PX(g,4+A.hx,6.2+hb,24,0.6,coatD);
  PX(g,9+A.hx,0.6+hb,14,4,coat); PX(g,9+A.hx,0.6+hb,1.4,4,coatL); PX(g,21.6+A.hx,0.6+hb,1.4,4,coatD);
  PX(g,9+A.hx,0.6+hb,14,0.7,"rgba(255,255,255,0.2)");
  PX(g,9+A.hx,4.2+hb,14,1.4,"#c9a227"); PX(g,9+A.hx,4.2+hb,5,0.6,"#ffd93d"); PX(g,18+A.hx,4.2+hb,2,0.6,"#fff");
  PX(g,15+A.hx,4.4+hb,2.4,1.6,"#e8e0d0"); g.fillStyle="#111"; g.fillRect((15.2+A.hx)*S,(4.8+hb)*S,0.6*S,0.6*S); g.fillRect((16.4+A.hx)*S,(4.8+hb)*S,0.6*S,0.6*S);
  PX(g,24+A.hx,0.8+hb,2.2,3.4,"#7a1f1f"); PX(g,24+A.hx,0.8+hb,0.7,3.4,"#ff8a8a");
};

/* ============ 2. HARPY MATRIARCH — storm-crowned vulture queen ============ */
D.harpy_matriarch = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const feather=(tint&&tint!=="#ffffff")?tint:"#9a6ac9";
  const dk=shade(feather,-45), deep=shade(feather,-75), lite=shade(feather,30);
  const skin="#f2c9a0", skinD="#a86a42", skinL="#fff2e0";
  const gold="#ffd93d", goldL="#fff2b0", goldD="#8a6410";
  auraHD(g,hb,"rgba(170,120,230,0.24)","rgba(201,167,255,0.14)");
  sparkHD(g,[[3,22,lite],[28,18,"#fff",0.7,0.7],[2,10,"rgba(255,255,255,0.7)",0.5,0.5]]);
  // wings: broad layered fans, fully in-canvas (no rotation clip)
  const W=P.atk?-4:(P.moving?[0,-3,0,2][P.f&3]:0);
  const Widle=P.atk?-4:(P.moving?[0,-3,0,2][P.f&3]:(P.idle?0:-1));
  for(const s of [-1,1]){
    const bx=s<0?2:24;
    PX(g,bx,9+W,6,12,deep);
    PX(g,bx+(s<0?1:0),10+W,4,10,feather);
    PX(g,bx+(s<0?1:3),10+W,1,10,lite);
    PX(g,bx+(s<0?1:3),10+W,0.5,10,"rgba(255,255,255,0.5)");
    for(let f=0;f<4;f++){ const fx=s<0?bx+0.5+f*1.2:bx+4.3-f*1.2; PX(g,fx,18+W+f*1.1,1.2,3.2,feather); PX(g,fx,20+W+f*1.1,1.2,0.5,deep); PX(g,fx,18+W+f*1.1,1.2,0.4,lite); }
    PX(g,bx+(s<0?0.5:4.5),11+W,1,2.5,"rgba(255,255,255,0.55)");
    PX(g,bx+2,13+W,2,2,deep); PX(g,bx+2.4,13.4+W,0.8,0.8,gold); // wing eye-spot
  }
  // talon legs: scaled shins + knee + ankle bands + talons
  PX(g,10+A.lx,30+A.ld,4,13,skin); PX(g,18+A.rx,30+A.rd,4,13,skin);
  // raised primary arcs beside the head (tall silhouette) + slim tail fan
  // FLAP: primaries stretch tall on the upbeat, fold short on the downbeat
  let pT,pH;
  if(P.atk){ pT=0; pH=6; }
  else{ const L=P.moving?[3,1,-3,-1][P.f&3]:(P.idle?1:-1); pT=Math.max(0.5,2+Widle+L*0.5); pH=Math.max(4,8+L); }
  PX(g,3,pT,3,pH,deep); PX(g,26,pT,3,pH,deep);
  PX(g,3.6,pT,1.8,pH,feather); PX(g,26.6,pT,1.8,pH,feather);
  PX(g,3.6,pT,0.6,pH,"rgba(255,255,255,0.4)");
  for(let wy=0;wy<pH-1;wy+=2){ PX(g,3,pT+wy,3,0.5,"rgba(0,0,0,0.3)"); PX(g,26,pT+wy,3,0.5,"rgba(0,0,0,0.3)"); }
  PX(g,15.4,37,1.2,7,deep); PX(g,15.4,37,0.5,7,feather);
  PX(g,10+A.lx,30+A.ld,1,13,skinL); PX(g,18+A.rx,30+A.rd,1,13,skinL);
  PX(g,10+A.lx,30+A.ld,0.5,13,"rgba(255,255,255,0.4)");
  PX(g,13+A.lx,30+A.ld,1,13,"#8a5a30"); PX(g,21+A.rx,30+A.rd,1,13,"#8a5a30");
  for(let y=33;y<41;y+=2){ PX(g,10+A.lx,y+A.ld,4,0.5,"rgba(140,90,40,0.35)"); PX(g,18+A.rx,y+A.rd,4,0.5,"rgba(140,90,40,0.35)"); }
  PX(g,10+A.lx,35+A.ld,4,1,"rgba(160,90,40,0.45)"); PX(g,18+A.rx,35+A.rd,4,1,"rgba(160,90,40,0.45)");
  PX(g,10+A.lx,41+A.ld,4,1,goldD); PX(g,18+A.rx,41+A.rd,4,1,goldD);
  PX(g,10+A.lx,41+A.ld,4,0.4,goldL);
  PX(g,9+A.lx,43+A.ld,6,1.6,"#3a2a1a"); PX(g,17+A.rx,43+A.rd,6,1.6,"#3a2a1a");
  PX(g,8+A.lx,44+A.ld,1.4,1,"#1a1410"); PX(g,13+A.lx,44+A.ld,1.4,1,"#1a1410");
  PX(g,18+A.rx,44+A.rd,1.4,1,"#1a1410"); PX(g,22+A.rx,44+A.rd,1.4,1,"#1a1410");
  // feather skirt + gold sash + jewel
  PX(g,10,24,12,7,feather); PX(g,10,24,12,1,lite); PX(g,10,24,12,0.5,"rgba(255,255,255,0.5)"); PX(g,10,29,12,2,dk);
  // layered feather tips over thighs
  for(let fx=10;fx<22;fx+=2.4){ PX(g,fx,29.6,1.4,2,feather); PX(g,fx,30.8,1.4,0.8,dk); PX(g,fx,29.6,1.4,0.4,lite); }
  PX(g,10,24,1,7,deep); PX(g,21,24,1,7,deep);
  PX(g,12,26,1.6,4,dk); PX(g,15,26,1.6,4,dk); PX(g,18,26,1.6,4,dk);
  PX(g,12,26,0.6,4,lite);
  PX(g,12,25,8,1.6,gold); PX(g,12,25,8,0.5,goldL); PX(g,15,25,1.6,1.6,"#c93b3b"); PX(g,15,25,0.6,0.6,"#fff");
  // torso + bodice + neck
  PX(g,14+A.hx,13+hb,4,2,skinD);
  PX(g,11,15,10,10,skin); PX(g,11,15,1,10,skinD); PX(g,20,15,1,10,skinD);
  PX(g,11,15,10,0.7,skinL); PX(g,11,23,10,1.6,skinD);
  PX(g,11,17,10,3.4,feather); PX(g,11,17,10,0.6,lite); PX(g,11,19.8,10,0.6,dk);
  // beaded neckline + bodice clasps
  for(let bx=12;bx<20;bx+=2){ PX(g,bx,17.2,1,1,gold); PX(g,bx,17.2,0.5,0.5,"#fff"); }
  PX(g,15,18.4,1.6,1.6,"#c93b3b"); PX(g,15.4,18.8,0.6,0.6,"#fff");
  PX(g,11,17,1,3.4,deep); PX(g,20,17,1,3.4,deep);
  // arms + hands; RIGHT holds birdcage staff
  PX(g,7+A.lax,17+A.la,3,9,feather); PX(g,7+A.lax,17+A.la,0.7,9,lite);
  PX(g,7+A.lax,26+A.la,3,2,skin); PX(g,7+A.lax,28+A.la,2,1.4,"#e8e0d0");
  PX(g,22+A.rax,17+A.ra,3,9,feather); PX(g,24+A.rax,17+A.ra,0.7,9,lite);
  PX(g,22+A.rax,26+A.ra,3,2,skin);
  const st=P.atk?-4:0;
  PX(g,24+A.rax,14+A.ra+st,1.8,13,"#5a3a22"); PX(g,24+A.rax,14+A.ra+st,0.6,13,"#a97648");
  PX(g,22+A.rax,10+A.ra+st,5.4,4.4,"#8a5a33"); PX(g,22+A.rax,10+A.ra+st,5.4,0.6,"#c9a06a");
  PX(g,22+A.rax,10+A.ra+st,0.6,4.4,"rgba(255,255,255,0.3)");
  PX(g,23+A.rax,11+A.ra+st,3.4,2.6,gold); PX(g,23+A.rax,11+A.ra+st,3.4,0.5,goldL);
  PX(g,24+A.rax,12+A.ra+st,1.2,1.2,"#7a5a10");
 faceBaseHD(g,skin,skinL,skinD,A.hx,hb);
  // FIERCE avian gaze: slanted shadow, amber eyes, brow feathers, hooked nose
  PX(g,11.2+A.hx,7+hb,3.6,1.6,"#5a2a5a"); PX(g,17.2+A.hx,7+hb,3.6,1.6,"#5a2a5a");
  PX(g,11.2+A.hx,8.2+hb,3.6,0.5,"rgba(0,0,0,0.4)");
  PX(g,11.8+A.hx,8.8+hb,2.4,2,"#f4f0e8"); PX(g,17.8+A.hx,8.8+hb,2.4,2,"#f4f0e8");
  PX(g,12.4+A.hx,9.2+hb,1.6,1.6,"#c9860a"); PX(g,18.4+A.hx,9.2+hb,1.6,1.6,"#c9860a");
  PX(g,12.8+A.hx,9.5+hb,0.8,1.1,"#0a0a0e"); PX(g,18.8+A.hx,9.5+hb,0.8,1.1,"#0a0a0e");
  PX(g,12.3+A.hx,8.9+hb,0.6,0.6,"#fff"); PX(g,18.3+A.hx,8.9+hb,0.6,0.6,"#fff");
  PX(g,11+A.hx,6.4+hb,3.4,1,"#7a4a8a"); PX(g,11.6+A.hx,6.4+hb,0.7,1,"#e8d8ff"); PX(g,13+A.hx,6.4+hb,0.7,1,"#e8d8ff");
  PX(g,17.6+A.hx,6.4+hb,3.4,1,"#7a4a8a"); PX(g,18.2+A.hx,6.4+hb,0.7,1,"#e8d8ff"); PX(g,19.6+A.hx,6.4+hb,0.7,1,"#e8d8ff");
  PX(g,14.8+A.hx,9.6+hb,2.4,1.8,"#d9a06b"); PX(g,15.2+A.hx,10.6+hb,1.6,0.8,"#8a5a30");
  PX(g,14+A.hx,12+hb+(P.atk?1:0),3,0.8,"#8a1a2a"); PX(g,15+A.hx,12+hb,1,0.8,"#fff");
  PX(g,8+A.hx,9+hb,2,4,"#3a2a1a"); PX(g,22+A.hx,9+hb,2,4,"#3a2a1a");
  PX(g,8+A.hx,9+hb,0.6,4,"rgba(255,255,255,0.2)");
  // nest crown: twigs + 3 eggs
  PX(g,11+A.hx,4+hb,10,1.6,"#5a3a22"); PX(g,11+A.hx,4+hb,10,0.5,"#8a5a33");
  PX(g,12+A.hx,2.4+hb,2.4,1.8,"#e8e0d0"); PX(g,12+A.hx,2.4+hb,2.4,0.5,"#fff");
  PX(g,14.8+A.hx,2.2+hb,2.6,2,"#7fd4ff"); PX(g,14.8+A.hx,2.2+hb,2.6,0.5,"#fff");
  PX(g,17.8+A.hx,2.4+hb,2.4,1.8,"#e8c9a0"); PX(g,18.4+A.hx,2.6+hb,0.6,0.6,"#8a5a33");
  // egg glint bobs on idle
  const idlH=Sg(P,3,1);
  PX(g,15.8,3+hb+idlH*0.5,0.7,0.7,"#fff");
};

/* ============ 3. BABA YAGA — hut-witch grandmother ============ */
D.baba_yaga = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const shawl="#4a2a4a", shawlD="#241224", shawlL="#8a5a8a";
  const skirt="#2a1a2e", skin="#d9b898", skinD="#8a5f45", skinL="#f2d8bc";
  const hair="#8a8078", hairL="#d9d2c4";
  auraHD(g,hb,"rgba(150,110,160,0.22)","rgba(255,217,61,0.10)");
  sparkHD(g,[[3,26,"#e8d8ff"],[28,20,"#fff",0.7,0.7]]);
  PX(g,9,15,14,25,skirt); PX(g,9,15,2,25,shawlD); PX(g,21,15,2,25,shawlD);
  PX(g,9,15,14,0.7,shawl); PX(g,9,15,14,0.35,"rgba(255,255,255,0.15)");
  for(let y=19;y<37;y+=3){ PX(g,11,y,3,0.5,"#3a2a3a"); PX(g,17,y,2,0.5,"#3a2a3a"); }
  PX(g,12,18,8,12,"#a89878"); PX(g,12,18,8,0.7,"#e8dcc0"); PX(g,12,29,8,1,"#6a5a48");
  PX(g,12,18,0.7,12,"rgba(255,255,255,0.3)"); PX(g,19.3,18,0.7,12,"rgba(0,0,0,0.3)");
  PX(g,14,20,4,5,"#8a2a2a"); PX(g,15,21,2,4,"#e8d9b8"); PX(g,15,21,0.7,4,"rgba(0,0,0,0.2)");
  PX(g,13,24,1.6,1.6,"#7a1f1f"); PX(g,17,24,1.6,1.6,"#7a1f1f");
  PX(g,10,40,12,1.6,"#14101a");
  // apron hanging ties + patched knee
  PX(g,12,40.6,1,3,"#c9a227"); PX(g,19,40.6,1,3,"#c9a227"); PX(g,12,42.6,1,0.6,"#8a6410"); PX(g,19,42.6,1,0.6,"#8a6410");
  PX(g,17,32,2.6,2.6,"#3a2a3a"); PX(g,17,32,2.6,0.5,"#8a5a8a"); PX(g,18,33,0.6,0.6,"#c9a227");
  bootsHD(g,P,A,"#14101a","#0c0a10");
  PX(g,10,15,12,3.4,shawl); PX(g,10,15,12,0.7,shawlL); PX(g,10,15,12,0.35,"rgba(255,255,255,0.3)");
  PX(g,12,16,8,0.7,"#c9a227"); PX(g,13,17,1.6,1.6,"#e8e0d0"); PX(g,13.3,17.3,0.6,0.6,"#111");
  // fringe
  for(let x=10;x<22;x+=2){ PX(g,x,18,0.6,1,"#c9a227"); }
  // ties sway on walk, knot glints on idle
  const swyBa=P.moving?[0,1,0,-1][P.f&3]:0, idlBa=Sg(P,2,1);
  PX(g,12+swyBa,42.6,1,1,"#ffd93d"); PX(g,19-swyBa,42.6,1,1,"#ffd93d");
  PX(g,12+A.hx,3.4+hb+idlBa*0.5,1.6,0.7,"#ffd93d");
  // bead row under the fringe + shawl edge stitch
  for(let ex=11;ex<21;ex+=2.5){ PX(g,ex,19.4,1,1,"#7a1f1f"); PX(g,ex,19.4,0.5,0.5,"#e8d9b8"); }
  PX(g,13,20,3,1.2,"#a89878"); PX(g,14,20.4,1,0.6,"#6a5a48"); PX(g,17,20.4,1,0.6,"#6a5a48");
  // crone hump + ground-flared hem (walking triangle)
  PX(g,5,12,5,5,shawlD); PX(g,5,12,5,0.7,shawl); PX(g,5,12,1,5,"rgba(255,255,255,0.15)");
  PX(g,7,38,18,3,skirt); PX(g,7,38,18,0.7,"#3a2a3a");
  PX(g,6+A.lax,17+A.la,3,9,hair); PX(g,6+A.lax,17+A.la,0.7,9,hairL);
  PX(g,6+A.lax,26+A.la,3,2.4,skin); PX(g,6+A.lax,26+A.la,3,0.5,skinL); PX(g,6+A.lax,28+A.la,2,1.6,skinD);
  PX(g,23+A.rax,17+A.ra,3,9,hair); PX(g,25+A.rax,17+A.ra,0.7,9,hairL);
  const up=P.atk?-5:0;
  PX(g,23+A.rax,13+A.ra+up,1.8,16,"#8a5a33"); PX(g,23+A.rax,13+A.ra+up,0.6,16,"#c9a06a");
  PX(g,21+A.rax,7+A.ra+up,6.4,5.4,"#6b4226"); PX(g,21+A.rax,7+A.ra+up,6.4,0.7,"#a97648");
  PX(g,21+A.rax,7+A.ra+up,0.7,5.4,"rgba(255,255,255,0.25)");
  // tiny hut on staff: log walls + thatch + legs + window glow
  PX(g,22+A.rax,8+A.ra+up,4.4,3,"#5a3a22"); PX(g,22+A.rax,8+A.ra+up,4.4,0.5,"#8a5a33");
  PX(g,21.4+A.rax,7+A.ra+up,5.6,1.4,"#8a7a3a"); PX(g,21.4+A.rax,7+A.ra+up,5.6,0.5,"#e8d9a0");
  PX(g,23+A.rax,8.8+A.ra+up,1.2,1.2,"#ffd93d"); PX(g,23.3+A.rax,9.1+A.ra+up,0.5,0.5,"#fff");
  PX(g,22.4+A.rax,11+A.ra+up,0.7,1.4,"#3a2a1a"); PX(g,25+A.rax,11+A.ra+up,0.7,1.4,"#3a2a1a");
 PX(g,14+A.hx,13+hb,4,2,skinD);
 faceBaseHD(g,skin,skinL,skinD,A.hx,hb);
  // crone wrinkles: forehead lines, crowfeet, nasolabial folds
  PX(g,12+A.hx,6.6+hb,8,0.4,"rgba(120,70,40,0.55)"); PX(g,13+A.hx,7.4+hb,6,0.4,"rgba(120,70,40,0.45)");
  PX(g,10.8+A.hx,9.4+hb,1.6,0.4,"rgba(120,70,40,0.5)"); PX(g,19.6+A.hx,9.4+hb,1.6,0.4,"rgba(120,70,40,0.5)");
  PX(g,13.4+A.hx,11+hb,1,1.6,"rgba(120,70,40,0.5)"); PX(g,17.6+A.hx,11+hb,1,1.6,"rgba(120,70,40,0.5)");
  PX(g,12+A.hx,7.6+hb,3,0.8,"#3a2a28"); PX(g,17+A.hx,7.6+hb,3,0.8,"#3a2a28");
  eyesHD(g,A.hx,hb,12,17,9,"#6a6a10");
  // hooked nose with wart + chin mole
  PX(g,14.6+A.hx,9.4+hb,2.2,2.4,skinD); PX(g,15+A.hx,9.4+hb,1.2,2.4,"#c99878"); PX(g,15+A.hx,9.4+hb,0.5,2.4,"rgba(255,255,255,0.35)");
  PX(g,16.4+A.hx,10.6+hb,0.8,0.8,"#3a5a2a"); PX(g,16.6+A.hx,10.8+hb,0.3,0.5,"#1a2a10");
  PX(g,13+A.hx,12.8+hb,0.7,0.7,"#3a2a28");
  PX(g,13+A.hx,12+hb+(P.atk?1:0),6,0.9,"#5a5a5a"); PX(g,14+A.hx,12+hb,0.7,0.9,"#222"); PX(g,16+A.hx,12+hb,0.7,0.9,"#222"); PX(g,18+A.hx,12+hb,0.7,0.9,"#222");
  // headscarf + knot + tails + gray streaks
  PX(g,10+A.hx,2.6+hb,12,2.8,"#7a1f1f"); PX(g,10+A.hx,2.6+hb,12,0.6,"#c05a5a"); PX(g,10+A.hx,2.6+hb,12,0.35,"rgba(255,255,255,0.35)");
  PX(g,15+A.hx,2.8+hb,2.6,2.6,"#4a1010"); PX(g,12+A.hx,3.4+hb,1.6,0.7,"#ffd93d");
  PX(g,12+A.hx,3.6+hb,0.6,0.6,"#fff");
  PX(g,9+A.hx,5+hb,1.8,7,hair); PX(g,21.2+A.hx,5+hb,1.8,7,hair);
  PX(g,9+A.hx,5+hb,0.6,7,hairL);
  for(let y=6;y<11;y+=1.5){ PX(g,9.6+A.hx,y+hb,0.5,1,"rgba(255,255,255,0.3)"); }
};

/* ============ 4. DROWNED CAPTAIN — barnacled terror of the wreck ============ */
D.drowned_captain = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const coat="#24506a", dark="#0a161e", gold="#c9a227";
  const skin="#8aa89a", skinD="#4a6a5a", skinL="#c8e0d0";
  g.fillStyle="rgba(127,212,255,0.16)"; g.beginPath(); g.ellipse(16*S,26*S,13*S,16*S,0,0,7); g.fill();
  PX(g,11+A.lx,30+A.ld,3.6,13,"#9a9a9a"); PX(g,11+A.lx,30+A.ld,0.8,13,"#e8e8e8"); PX(g,14+A.lx,30+A.ld,0.8,13,"#5a5a5a");
  PX(g,18+A.rx,30+A.rd,3.6,13,"#3a2e22"); PX(g,18+A.rx,30+A.rd,0.8,13,"#8a6a4a"); PX(g,21+A.rx,30+A.rd,0.8,13,"#1a1410");
  // rot + weed on peg
  PX(g,11+A.lx,34+A.ld,3.6,2,"rgba(42,90,58,0.5)"); PX(g,18+A.rx,34+A.rd,3.6,1,"rgba(42,90,58,0.4)");
  bootsHD(g,P,A,"#1a1410","#0c0a08");
  PX(g,9,15,14,16,coat); PX(g,9,15,1.6,16,"#2a6a7a"); PX(g,9,15,1.6,16,"rgba(255,255,255,0.15)"); PX(g,21,15,1.6,16,dark);
  PX(g,9,15,14,0.8,gold); PX(g,9,15,14,0.4,"#fff2b0"); PX(g,9,29,14,1.4,dark);
  PX(g,12,24,2.6,2.6,"#5a3a22"); PX(g,13,25,1.4,1.4,gold); PX(g,13.3,25.3,0.5,0.5,"#fff");
  PX(g,13,17,1.6,0.8,gold); PX(g,15,17,1.2,0.8,gold);
  // barnacle clusters
  PX(g,10,20,1.4,1.4,"#e8e4d8"); PX(g,10.4,20.4,0.5,0.5,"#8a8a8a"); PX(g,20,26,1.2,1.2,"#e8e4d8"); PX(g,20,19,0.8,0.8,"#e8e4d8");
  // double-breasted gold + white piping + service medal (dress uniform)
  PX(g,13,17,1.4,1.4,gold); PX(g,17,17,1.4,1.4,gold); PX(g,13,21,1.4,1.4,gold); PX(g,17,21,1.4,1.4,gold);
  PX(g,13.3,17.3,0.5,0.5,"#fff"); PX(g,17.3,21.3,0.5,0.5,"#fff");
  PX(g,10.6,15,0.7,16,"#c8e0d0"); PX(g,20.7,15,0.7,16,"#c8e0d0");
  PX(g,18,24,1.6,2.4,"#7a1f1f"); PX(g,18.4,25.4,0.8,0.8,gold);
  PX(g,9,31,1.6,2.6,coat); PX(g,21,31,1.6,2.6,coat);
  // tarred flared skirts + shoulder bulk (heavy top, thin peg below)
  PX(g,7,26,3,12,coat); PX(g,22,26,3,12,coat);
  PX(g,7,26,1,12,"#2a6a7a"); PX(g,24,26,1,12,dark);
  PX(g,7,36,3,2,dark); PX(g,22,36,3,2,dark);
  // rope belt + weed-fringed hem
  PX(g,9,30,14,1,"#5a3a22"); PX(g,9,30,14,0.4,"#c9a06a");
  PX(g,10,31,2,1.6,"rgba(42,120,70,0.65)"); PX(g,20,32,2,1.2,"rgba(42,120,70,0.6)"); PX(g,15,31,1.4,1,"rgba(42,120,70,0.5)");
  // crab epaulette + rope pad
  PX(g,4,14,5.4,3.6,"#c94a3a"); PX(g,4,14,5.4,0.6,"#ff8a7a"); PX(g,5,15,3.4,1.8,"#e06a5a");
  g.fillStyle="#111"; g.fillRect((5+A.hx)*S,(15)*S,0.6*S,0.8*S); g.fillRect((8)*S,(15)*S,0.6*S,0.8*S);
  PX(g,4,14,1,1,"#fff"); PX(g,7,14,1,1,"#fff");
  PX(g,23,14,4.4,2.6,"#2a4a5a"); PX(g,23,14,4.4,0.6,"#7fd4ff");
  // LEFT lantern arm
  PX(g,6+A.lax,17+A.la,3,9,coat);
  PX(g,4+A.lax,25+A.la,2.6,2.6,skin);
  PX(g,2+A.lax,20+A.la,4.4,4.4,"#1a2a3a"); PX(g,2+A.lax,20+A.la,4.4,0.6,gold);
  PX(g,3+A.lax,21+A.la,2.6,2.6,"#7fd4ff"); PX(g,3.6+A.lax,21.6+A.la,1,1,"#fff"); PX(g,4+A.lax,22+A.la,1.4,1.4,"#bfe8ff");
  PX(g,2+A.lax,20+A.la,4.4,0.5,gold);
  g.fillStyle="rgba(127,212,255,0.25)"; g.beginPath(); g.arc((4+A.lax)*S,(22+A.la)*S,4*S,0,7); g.fill();
  const cs=P.atk?-4:0;
  PX(g,23+A.rax,17+A.ra+cs,3,9,coat); PX(g,23+A.rax,26+A.ra+cs,2.6,1.8,skin);
  PX(g,23+A.rax,28+A.ra+cs,1.8,6,"#8a5a33"); PX(g,23+A.rax,28+A.ra+cs,0.6,6,"#c9a06a");
  PX(g,22+A.rax,27+A.ra+cs,3.4,1.6,gold); PX(g,22+A.rax,27+A.ra+cs,3.4,0.5,"#fff2b0");
  PX(g,24+A.rax,32+A.ra+cs,1.8,8,"#c9ccd4"); PX(g,24+A.rax,32+A.ra+cs,0.6,8,"#fff"); PX(g,25.2+A.rax,34+A.ra+cs,0.6,4,"#5a6a7a");
  PX(g,24.2+A.rax,32.2+A.ra+cs,0.5,1,"#fff");
  PX(g,14+A.hx,13+hb,4,2,skinD);
  faceBaseHD(g,skin,skinL,skinD,A.hx,hb);
  // drowned glow eyes
  for(const ex of [12,17]){
    PX(g,ex+A.hx,9+hb,2.2,2,"#7fd4ff"); PX(g,ex+A.hx,9+hb,2.2,0.5,"#fff");
    PX(g,ex+A.hx+0.7,9.7+hb,0.8,1.2,"#0a2a3a"); PX(g,ex+A.hx+0.3,9+hb,0.5,0.5,"#fff");
  }
  PX(g,15+A.hx,10+hb,0.7,1,skinD);
  PX(g,13+A.hx,12+hb,4.4,0.9,"#2a5a3a"); PX(g,14+A.hx,12+hb+(P.atk?1:0),0.9,0.9,gold);
  // bloated drowned flesh: puffy lower lids, cheek barnacle, blue drip lip
  PX(g,11.8+A.hx,10.8+hb,2.6,0.5,"rgba(20,40,40,0.5)"); PX(g,17.6+A.hx,10.8+hb,2.6,0.5,"rgba(20,40,40,0.5)");
  PX(g,18.8+A.hx,10.6+hb,1.4,1.4,"#e8e4d8"); PX(g,19.2+A.hx,11+hb,0.5,0.5,"#8a8a8a"); PX(g,18.8+A.hx,10.6+hb,1.4,0.4,"#fff");
  PX(g,15+A.hx,12.4+hb,1.4,0.9,"#1a2a3a"); PX(g,15.6+A.hx,13.2+hb,0.4,1.2,"#7fd4ff");
  PX(g,10+A.hx,11+hb,0.8,1.6,"#2a5a3a"); PX(g,20.2+A.hx,11+hb,0.8,1.6,"#2a5a3a");
  // tricorn
  PX(g,9+A.hx,3+hb,14,1.8,"#1a2a3a"); PX(g,9+A.hx,3+hb,14,0.5,gold);
  PX(g,12+A.hx,0.6+hb,8,2.6,"#1a2a3a"); PX(g,12+A.hx,0.6+hb,8,0.5,gold);
  PX(g,15+A.hx,1+hb,1.6,1.4,"#e8e4d8"); g.fillStyle="#111"; g.fillRect((15.4+A.hx)*S,(1.8+hb)*S,0.5*S,0.5*S);
  PX(g,6+A.hx,3+hb,1.2,1.2,"#e8e4d8"); PX(g,24+A.hx,3+hb,1.2,1.2,"#e8e4d8"); PX(g,2+A.hx,5+hb,0.7,0.7,"#e8e4d8");
  // rope end swings, lantern halo breathes
  const swyD=P.moving?[0,1,0,-1][P.f&3]:0, idlD=Sg(P,2,1);
  PX(g,16+swyD,31,1,2,"#5a3a22");
  g.fillStyle=`rgba(127,212,255,${0.20+idlD*0.05})`; g.beginPath(); g.arc((4+A.lax)*S,(22+A.la)*S,(3.5+idlD*0.5)*S,0,7); g.fill();
};

/* ============ 5. THE JOKER — smiling ledger-keeper ============ */
D.joker = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const lav="#7a4a9a", lavD="#2e1c44", lavL="#b07ac9";
  const cream="#e8e0d0", creamD="#8a7a68", cap="#4a2e1c";
  const skin="#d9a06b", skinD="#8a5a30", skinL="#f0c090";
  auraHD(g,hb,"rgba(150,90,190,0.22)","rgba(200,60,60,0.12)");
  sparkHD(g,[[3,24,lavL],[28,30,"#fff",0.7,0.7]]);
  trousersHD(g,P,A,lav,lavL,lavD);
  // pinstripes
  for(let y=32;y<42;y+=3){ PX(g,11+A.lx,y+A.ld,0.5,2,"rgba(255,255,255,0.25)"); PX(g,18+A.rx,y+A.rd,0.5,2,"rgba(255,255,255,0.25)"); }
  bootsHD(g,P,A,"#2e1c10","#1a1008");
  PX(g,9,15,14,16,lav); PX(g,9,15,1,16,lavD); PX(g,22,15,1,16,lavD);
  // vest V + bow tie + suit embroidery
  PX(g,14,16,4,3,cream); PX(g,15,17,2,4,lavD);
  PX(g,13.4,15,1.6,1.6,"#c93b3b"); PX(g,17,15,1.6,1.6,"#c93b3b"); PX(g,15,15.4,2,1,"#c93b3b");
  PX(g,11,20,1.2,1.6,"#e8e0d0"); PX(g,19.8,24,1.2,1.6,"#c93b3b");
  PX(g,16,19,0.8,0.8,"#ffd93d"); PX(g,16,23,0.8,0.8,"#ffd93d");
  PX(g,9,15,14,0.7,lavL); PX(g,9,15,14,0.35,"rgba(255,255,255,0.35)"); PX(g,9,29,14,1.4,lavD);
  // pinstripe coat
  for(let x=11;x<21;x+=2.5){ PX(g,x,16,0.4,12,"rgba(255,255,255,0.14)"); }
  PX(g,15,16,1.6,12,lavD); PX(g,16,18,0.8,0.8,"#ffd93d"); PX(g,16,22,0.8,0.8,"#ffd93d"); PX(g,16,26,0.8,0.8,"#ffd93d");
  PX(g,10,28,12,1.6,"#3a2412"); PX(g,10,28,12,0.5,"#8a5a33"); PX(g,14,28,2.6,1.6,"#8a6410");
  PX(g,9,30,1.8,2.6,lav); PX(g,21.2,30,1.8,2.6,lav);
  // floor-length swallowtails (lanky column with tails)
  PX(g,8,33,3,10,lav); PX(g,21,33,3,10,lav); PX(g,8,33,3,0.5,"rgba(255,255,255,0.14)");
  PX(g,8,41,3,2,lavD); PX(g,21,41,3,2,lavD);
  // swallowtail points + waist diamond
  PX(g,9,32,1.8,1.6,lavD); PX(g,21.2,32,1.8,1.6,lavD); PX(g,9.6,32,0.6,1.6,"rgba(255,255,255,0.2)");
  PX(g,12.4,29.6,2.4,2.4,cap); PX(g,12.4,29.6,2.4,0.5,"#8a5a33"); PX(g,13.2,30.4,0.8,0.8,"#e8d9b0");
  PX(g,11,30,3.4,2.6,cap); PX(g,12,31,0.8,1.6,cream); PX(g,11.6,30.4,0.5,0.5,"#c93b3b");
  // ruff
  PX(g,9,14,14,1.6,cream); PX(g,9,14,14,0.5,"#fff"); PX(g,9,15,14,0.6,creamD);
  for(let x=10;x<22;x+=3){ PX(g,x,15.4,1,0.6,creamD); }
  PX(g,6+A.lax,17+A.la,3,9,lav); PX(g,6+A.lax,26+A.la,3,1.6,cream); PX(g,6+A.lax,28+A.la,3,1.6,skin);
  const lb=P.atk?-2:0;
  PX(g,3+A.lax,24+A.la+lb,3.6,4.4,"#241a2e"); PX(g,3+A.lax,24+A.la+lb,3.6,0.5,"#fff");
  PX(g,4+A.lax,25+A.la+lb,1.6,1.8,"#c93b3b"); PX(g,4+A.lax,27+A.la+lb,1.6,0.9,"#e8e0d0");
  PX(g,5.8+A.lax,25.4+A.la+lb,0.5,0.5,"#fff");
  PX(g,3+A.lax,28+A.la,0.8,1.6,"#ffd93d");
  const cs=P.atk?-5:0;
  PX(g,23+A.rax,17+A.ra+cs,3,9,lav); PX(g,23+A.rax,26+A.ra+cs,3,1.4,cream); PX(g,23+A.rax,28+A.ra+cs,3,1.6,skin);
  PX(g,23+A.rax,21+A.ra+cs,3.4,6,cap); PX(g,23+A.rax,21+A.ra+cs,3.4,0.5,"#8a5a33");
  PX(g,24+A.rax,22+A.ra+cs,1.6,4,"#ffd93d"); PX(g,24+A.rax,22+A.ra+cs,0.6,4,"#fff"); PX(g,24.4+A.rax,22.6+A.ra+cs,0.5,0.5,"#fff");
  g.fillStyle="rgba(255,217,61,0.25)"; g.beginPath(); g.arc((25+A.rax)*S,(23+A.ra+cs)*S,3*S,0,7); g.fill();
 PX(g,14+A.hx,13+hb,4,2,skinD);
 faceBaseHD(g,skin,skinL,skinD,A.hx,hb);
 browsHD(g,A.hx,hb,cap);
 eyesHD(g,A.hx,hb,12,17,9,"#2e1c4a");
 PX(g,15+A.hx,10+hb,0.7,1.6,"#b08050");
 if(!P.atk){ PX(g,14+A.hx,12+hb,2.6,0.7,"#8a2a2a"); PX(g,16+A.hx,11+hb,0.8,0.8,"#8a2a2a"); }
 else{ PX(g,14+A.hx,12+hb,3.4,0.9,"#5a1a1a"); PX(g,15+A.hx,12+hb,1.6,0.9,"#fff"); }
  // CLOWN PAINT OVERLAY: whiteface, diamond eyes, red nose, wide grin
  PX(g,11+A.hx,6+hb,10,7,"#f2ede2"); PX(g,11+A.hx,6+hb,10,0.6,"#fff"); PX(g,11+A.hx,12+hb,10,0.8,"#c9b8a8");
  PX(g,11.6+A.hx,8+hb,2.8,2.8,"#2e1c44"); PX(g,16.6+A.hx,8+hb,2.8,2.8,"#2e1c44");
  PX(g,12.2+A.hx,8.6+hb,1.6,1.6,"#fff"); PX(g,17.2+A.hx,8.6+hb,1.6,1.6,"#fff");
  PX(g,12.6+A.hx,9+hb,0.8,1,"#0a0a0e"); PX(g,17.6+A.hx,9+hb,0.8,1,"#0a0a0e");
  PX(g,12+A.hx,8.6+hb,0.5,0.5,"#fff"); PX(g,17+A.hx,8.6+hb,0.5,0.5,"#fff");
  PX(g,11.4+A.hx,7.2+hb,3.2,0.6,"#2e1c44"); PX(g,16.4+A.hx,7.2+hb,3.2,0.6,"#2e1c44");
  PX(g,14.8+A.hx,10+hb,2.4,2,"#c93b3b"); PX(g,15.4+A.hx,10.4+hb,0.8,0.8,"#ff8a8a"); PX(g,15.4+A.hx,10.4+hb,0.8,0.4,"#fff");
  PX(g,15.6+A.hx,11+hb,0.8,1.2,"#8a1a1a");
  if(!P.atk){ PX(g,12.4+A.hx,12.4+hb,7.2,1.2,"#a01212"); PX(g,13+A.hx,12.4+hb,6,0.4,"#fff"); PX(g,12.4+A.hx,12.4+hb,1,1.8,"#a01212"); PX(g,18.6+A.hx,12.4+hb,1,1.8,"#a01212"); PX(g,15+A.hx,13+hb,2,0.6,"#5a0808"); }
  else{ PX(g,12+A.hx,12.2+hb,8,2,"#5a0808"); PX(g,13+A.hx,12.6+hb,6,0.8,"#fff"); PX(g,14+A.hx,13.2+hb,4,0.6,"#a01212"); }
  PX(g,11.4+A.hx,11.8+hb,1.2,1.2,"#c93b3b"); PX(g,19.4+A.hx,11.8+hb,1.2,1.2,"#c93b3b");
  PX(g,11+A.hx,11.6+hb,2,0.5,"rgba(200,120,80,0.4)"); PX(g,18+A.hx,11.6+hb,2,0.5,"rgba(200,120,80,0.4)");
  // flat cap + card + feather
  PX(g,10+A.hx,3+hb,12,1.8,cap); PX(g,10+A.hx,3+hb,12,0.5,"#a97648"); PX(g,10+A.hx,4.2+hb,12,0.4,"rgba(0,0,0,0.4)");
  PX(g,19+A.hx,1+hb,1.8,1.8,"#e8d9b0"); PX(g,19+A.hx,1+hb,1.8,0.5,"#8a6a30"); PX(g,19.4+A.hx,1.4+hb,0.5,0.5,"#c93b3b");
  PX(g,9+A.hx,4.4+hb,2,0.8,"#7a1f1f");
  // tails sway on walk, shoe buckle blinks on idle
  const swyJ=P.moving?[0,1,0,-1][P.f&3]:0, idlJ=Sg(P,1,1);
  PX(g,8+swyJ,41,3,2,lavD); PX(g,21-swyJ,41,3,2,lavD);
  PX(g,12,43,1,1, idlJ>0?"#fff":"#8a6410");
};

/* ============ 6. CURSED PHARAOH — gilded undying king ============ */
D.cursed_pharaoh = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const gold="#c9981e", goldL="#ffe37a", goldD="#7a5a10", lapis="#2a6a9a";
  const linen="#ddd2b8", linenD="#8a7a58";
  auraHD(g,hb,"rgba(220,180,80,0.24)","rgba(42,106,154,0.16)");
  sparkHD(g,[[3,24,goldL],[28,30,"#7fd4ff",0.7,0.7]]);
  trousersHD(g,P,A,"#8a6a45","#c9a878","#4a3520");
  PX(g,10+A.lx,43+A.ld,5,1.6,"#8a6a3a"); PX(g,17+A.rx,43+A.rd,5,1.6,"#8a6a3a");
  PX(g,10+A.lx,45+A.ld,5,0.8,goldD); PX(g,17+A.rx,45+A.rd,5,0.8,goldD);
  PX(g,9,15,14,16,linen); PX(g,9,15,1,16,"#fff"); PX(g,9,15,0.6,16,"rgba(255,255,255,0.6)"); PX(g,22,15,1,16,linenD);
  PX(g,9,29,14,1.6,linenD);
  // broad gold hem + front pleat shadow
  PX(g,9,28,14,1.6,"#c9981e"); PX(g,9,28,14,0.5,"#ffe37a");
  // pleated kilt triangle over the legs (pillar + kilt)
  PX(g,11,29,10,9,"#ddd2b8"); PX(g,11,29,10,0.7,"#fff");
  for(let kx=12;kx<20;kx+=2){ PX(g,kx,30,0.5,7,"rgba(0,0,0,0.14)"); }
  PX(g,11,36,10,1.6,"#c9981e"); PX(g,11,36,10,0.5,"#ffe37a");
  PX(g,15.2,29,1.6,3,"#8a6a45"); PX(g,15.2,29,0.6,3,"rgba(255,255,255,0.25)");
  // pleats
  for(let x=11;x<21;x+=2){ PX(g,x,18,0.5,10,"rgba(0,0,0,0.12)"); }
  PX(g,11,15,10,2.6,gold); PX(g,11,15,10,0.6,goldL); PX(g,11,17,10,0.6,goldD);
  PX(g,14,19,3.4,2.6,lapis); PX(g,14,19,3.4,0.5,"#7fb0ff"); PX(g,15,20,0.8,0.8,"#fff");
  PX(g,14,23,3.4,3.4,"#1a5a2a"); PX(g,15,24,1.6,1.6,gold); PX(g,15.4,24.4,0.5,0.5,"#fff");
  PX(g,12,28,8,1.6,lapis); PX(g,13,28,6,0.5,"#7fb0ff");
  // sash ends + kilt top jewels
  PX(g,11,29,1.6,4,lapis); PX(g,19.4,29,1.6,4,lapis);
  PX(g,12,30,8,0.8,gold); PX(g,14,30,1,0.8,"#c93b3b"); PX(g,17,30,1,0.8,"#7fb0ff");
  PX(g,6+A.lax,17+A.la,3,9,linen); PX(g,6+A.lax,26+A.la,3,1.6,linenD);
  PX(g,4+A.lax,12+A.la,2.4,15,gold); PX(g,4+A.lax,12+A.la,0.8,15,goldL);
  PX(g,3+A.lax,10+A.la,4.4,2.6,gold); PX(g,3+A.lax,10+A.la,4.4,0.5,goldL);
  const fl=P.atk?-5:0;
  PX(g,23+A.rax,17+A.ra+fl,3,9,linen); PX(g,23+A.rax,26+A.ra+fl,3,1.6,linenD);
  PX(g,25+A.rax,12+A.ra+fl,1.8,15,"#5a3a22"); PX(g,25+A.rax,12+A.ra+fl,0.6,15,"#a97648");
  PX(g,23+A.rax,8+A.ra+fl,4.4,3.4,gold); PX(g,24+A.rax,11+A.ra+fl,0.8,1.6,gold); PX(g,23+A.rax,8+A.ra+fl,4.4,0.5,goldL);
  // gold mask face
  PX(g,14+A.hx,13+hb,4,2,"#8a6a2a");
  faceBaseHD(g,"#d9b96a","#f2dc9a","#8a6a2a",A.hx,hb);
  // FUNERARY MASK: brow band replaces brows, kohl-elongated eyes, gold lips, false beard
  PX(g,11.4+A.hx,7.2+hb,9.2,1.2,"#1a3a6a"); PX(g,11.4+A.hx,7.2+hb,9.2,0.4,"#7fb0ff");
  PX(g,11.4+A.hx,8.8+hb,3.2,2.4,"#f2ede0"); PX(g,16.6+A.hx,8.8+hb,3.2,2.4,"#f2ede0");
  PX(g,11+A.hx,9.2+hb,3.8,0.5,"#0a0a0a"); PX(g,17.2+A.hx,9.2+hb,3.8,0.5,"#0a0a0a");
  PX(g,12.4+A.hx,9.4+hb,1.4,1.4,"#0a0a0a"); PX(g,17.2+A.hx,9.4+hb,1.4,1.4,"#0a0a0a");
  PX(g,12.7+A.hx,9.7+hb,0.5,0.5,"#7fd4ff"); PX(g,17.5+A.hx,9.7+hb,0.5,0.5,"#7fd4ff");
  PX(g,14.4+A.hx,12.2+hb,3.2,1,"#c9981e"); PX(g,14.4+A.hx,12.2+hb,3.2,0.4,"#ffe37a");
  PX(g,14.8+A.hx,13.2+hb,2.4,2.6,"#1a3a6a"); PX(g,14.8+A.hx,13.2+hb,2.4,0.5,"#7fb0ff"); PX(g,15.6+A.hx,14.6+hb,0.8,0.8,gold);
  // nemes + cobra
  PX(g,9+A.hx,3+hb,14,1.6,lapis); PX(g,9+A.hx,3+hb,14,0.5,"#7fb0ff");
  PX(g,9+A.hx,5+hb,2.6,8,gold); PX(g,20.4+A.hx,5+hb,2.6,8,gold);
  PX(g,9+A.hx,7+hb,2.6,0.6,lapis); PX(g,20.4+A.hx,7+hb,2.6,0.6,lapis); PX(g,9+A.hx,10+hb,2.6,0.6,lapis); PX(g,20.4+A.hx,10+hb,2.6,0.6,lapis);
  PX(g,9+A.hx,5+hb,0.7,8,"rgba(255,255,255,0.4)");
  PX(g,15+A.hx,1+hb,1.8,1.8,gold); PX(g,15+A.hx,1+hb,1.8,0.5,"#c93b3b"); PX(g,15.4+A.hx,1.4+hb,0.5,0.5,"#fff");
  // cobra sways, jewel blinks
  const swyP=P.moving?[0,1,0,-1][P.f&3]:0, idlP=Sg(P,2,1);
  PX(g,15+A.hx+swyP*0.5,2.2+hb,1.8,0.6,"#ffe37a");
  PX(g,15.4+A.hx,1.4+hb+idlP*0.5,0.5,0.5,"#fff");
};

/* ============ 7. HELL MAGUS — bizarre-rite archmage ============ */
D.hell_magus = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#5a1a8a", dk=shade(robe,-44), deep=shade(robe,-76), lite=shade(robe,34);
  const gold="#ffd93d", goldL="#fff2b0", eye="#c05aff";
  const skin="#d8b8c8", skinD="#7a5a72", skinL="#f2e0ea";
  auraHD(g,hb,"rgba(192,90,255,0.26)","rgba(192,90,255,0.14)");
  sparkHD(g,[[3,22,lite],[28,18,"#fff",0.7,0.7],[26,33,eye,0.7,0.7]]);
  PX(g,9,15,14,24,robe); PX(g,9,15,1.6,24,deep); PX(g,21.4,15,1.6,24,deep);
  PX(g,9,15,14,0.8,lite); PX(g,9,15,14,0.4,"rgba(255,255,255,0.3)");
  for(let y=20;y<36;y+=2.5){ PX(g,14,y,3,0.5,"rgba(0,0,0,0.28)"); PX(g,11,y,1.6,1.6,"#6a2a9a"); }
  PX(g,9,37,14,1.6,gold); PX(g,9,37,14,0.5,goldL);
  for(let x=10;x<22;x+=3){ PX(g,x,37.4,1,0.6,"#8a6410"); }
  PX(g,15,33,1.6,5,"#12041a"); PX(g,15,36,1.6,2,deep);
  // flared violet hem + vertical rune seams
  PX(g,8,37,16,2,"#2a0a40"); PX(g,8,37,16,0.5,"#c05aff");
  // hovering tattered cone + void glow (no feet: it floats)
  PX(g,11,39,3,3,deep); PX(g,18,39,3,3,deep); PX(g,14,39,4,5,"#0c0416");
  g.fillStyle="rgba(192,90,255,0.35)"; g.beginPath(); g.ellipse(16*S,43*S,7*S,1.6*S,0,0,7); g.fill();
  for(let hx=9;hx<23;hx+=3){ PX(g,hx,33,0.6,2,"#c05aff"); }
  // amulet + belt skull clasp
  PX(g,14,18,4,2.6,gold); PX(g,15,19,2,1.4,"#12041a"); PX(g,15.6,19.4,0.7,0.7,eye);
  PX(g,15,33,1.6,1.6,"#e8e0d0"); PX(g,15.5,33.5,0.6,0.6,"#12041a");
  PX(g,13,20,6,6.4,"#12041a"); PX(g,14,21,4,4.4,eye); PX(g,15,22,1.6,1.6,"#fff"); PX(g,14,22,0.6,0.6,"#fff");
  PX(g,13,20,6,0.6,gold); PX(g,13,25.4,6,0.6,"#8a6410");
  PX(g,6+A.lax,17+A.la,3,9,robe); PX(g,6+A.lax,17+A.la,0.7,9,lite);
  PX(g,6+A.lax,26+A.la,3,2.4,skin); PX(g,5+A.lax,29+A.la,1.6,0.6,gold);
  const up=P.atk?-4:0;
  PX(g,23+A.rax,17+A.ra+up,3,9,robe); PX(g,23+A.rax,26+A.ra+up,3,2.4,skin);
  g.fillStyle="rgba(192,90,255,0.30)"; g.beginPath(); g.arc((26+A.rax)*S,(8+A.ra+up)*S,4*S,0,7); g.fill();
  PX(g,25+A.rax,12+A.ra+up,1.8,15,"#2a1a3a"); PX(g,25+A.rax,12+A.ra+up,0.6,15,"#8a6a9a");
  PX(g,23+A.rax,4+A.ra+up,5.4,5.4,"#2a1a3a"); PX(g,23+A.rax,4+A.ra+up,5.4,0.6,eye);
  PX(g,24+A.rax,5+A.ra+up,3.4,3.4,eye); PX(g,25+A.rax,6+A.ra+up,1.6,1.6,"#fff"); PX(g,25+A.rax,7+A.ra+up,1,1.4,eye);
  PX(g,23+A.rax,9+A.ra+up,5,0.8,gold);
  PX(g,14+A.hx,13+hb,4,2,skinD);
  faceBaseHD(g,skin,skinL,skinD,A.hx,hb);
  // ARCHMAGE: high thin arches, slanted violet eyes, third-eye slit, rune cheeks, sneer
  PX(g,11.6+A.hx,7+hb,3,0.6,"#1a0a20"); PX(g,17.4+A.hx,7+hb,3,0.6,"#1a0a20");
  PX(g,12+A.hx,8.8+hb,2.4,2,"#f2e8ff"); PX(g,17.6+A.hx,8.8+hb,2.4,2,"#f2e8ff");
  PX(g,12.2+A.hx,9.2+hb,2,1.4,"#6a1ab0"); PX(g,17.8+A.hx,9.2+hb,2,1.4,"#6a1ab0");
  PX(g,12.6+A.hx,9.5+hb,1,1,"#0a0414"); PX(g,18.2+A.hx,9.5+hb,1,1,"#0a0414");
  PX(g,12.2+A.hx,8.8+hb,0.5,0.5,"#fff"); PX(g,17.4+A.hx,8.8+hb,0.5,0.5,"#fff");
  PX(g,15.4+A.hx,6+hb,1.2,2,"#2a0a40"); PX(g,15.6+A.hx,6.4+hb,0.8,1.2,"#c05aff"); PX(g,15.8+A.hx,6.8+hb,0.4,0.4,"#fff");
  PX(g,11.4+A.hx,11+hb,1,1.6,eye); PX(g,11.4+A.hx,11+hb,1,0.4,"#fff");
  PX(g,19.6+A.hx,11+hb,1,1.6,eye); PX(g,19.6+A.hx,11+hb,1,0.4,"#fff");
  PX(g,13.6+A.hx,12.2+hb+(P.atk?1:0),3.8,0.8,"#3a0a20"); PX(g,16+A.hx,12.2+hb,1,0.8,"#c05aff");
  // wide archmage brim + peaked crown + horn tips + brim gems
  PX(g,6+A.hx,3+hb,20,1.8,"#2a0a40"); PX(g,6+A.hx,3+hb,20,0.5,gold);
  PX(g,6+A.hx,3+hb,1.4,1.8,eye); PX(g,24.6+A.hx,3+hb,1.4,1.8,eye);
  PX(g,6.3+A.hx,3.3+hb,0.5,0.5,"#fff");
  PX(g,12+A.hx,0+hb,8,3.4,"#2a0840"); PX(g,12+A.hx,0+hb,8,0.6,"#c05aff");
  PX(g,15+A.hx,0.2+hb,2,1.4,gold); PX(g,15.4+A.hx,0.5+hb,0.6,0.6,"#fff");
  PX(g,9+A.hx,0.6+hb,2,2.6,"#e8e0d0"); PX(g,21+A.hx,0.6+hb,2,2.6,"#e8e0d0");
  PX(g,9+A.hx,0.6+hb,2,0.6,"#fff");
  // orb core blinks, hem edge and hover glow breathe
  const swyH2=P.moving?[0,1,0,-1][P.f&3]:0, idlH2=Sg(P,0,1);
  PX(g,25+A.rax,6+A.ra+up,1.6,1.6, idlH2>0?"#fff":"#c05aff");
  PX(g,8+swyH2,39,2,1,deep);
  g.fillStyle=`rgba(192,90,255,${0.25+idlH2*0.08})`; g.beginPath(); g.ellipse(16*S,43*S,(6+idlH2)*S,1.6*S,0,0,7); g.fill();
};

/* ============ 8. EMBER INQUISITOR — confession pyre ============ */
D.ember_inquisitor = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#7a2a0c", dk=shade(robe,-42), deep=shade(robe,-74), lite=shade(robe,32);
  const gold="#ffd93d", goldL="#fff2b0", skin="#e8a878", skinD="#7a4a28", skinL="#ffe0b8";
  auraHD(g,hb,"rgba(255,122,42,0.26)","rgba(255,217,61,0.14)");
  sparkHD(g,[[3,22,"#ff7a2a"],[28,18,"#fff",0.7,0.7],[26,33,"#ffd93d",0.7,0.7]]);
  PX(g,9,15,14,24,robe); PX(g,9,15,1.6,24,deep); PX(g,21.4,15,1.6,24,deep);
  PX(g,9,15,14,0.8,lite);
  PX(g,12,18,8,9,"#2e1204"); PX(g,13,19,6,7,"#ff7a2a"); PX(g,14,20,4,5,"#ffd93d"); PX(g,15,21,1.6,2.4,"#fff");
  PX(g,14,19,0.7,8,"#7a1f0e"); PX(g,17.3,19,0.7,8,"#7a1f0e");
  // sun seal + tabard stitch
  PX(g,10.6,19,3,3,gold); PX(g,11.4,19.8,1.4,1.4,"#c93b3b"); PX(g,11.9,20.3,0.5,0.5,"#fff");
  PX(g,13,28,6,0.6,"rgba(255,217,61,0.4)");
  // ember pauldrons + scorched tabard (bulky top)
  PX(g,5,14,5,4,deep); PX(g,22,14,5,4,deep);
  PX(g,5,14,5,0.7,"#ff7a2a"); PX(g,22,14,5,0.7,"#ff7a2a");
  PX(g,13,28,6,10,"#2e1204"); PX(g,13,28,6,0.7,"#ff7a2a"); PX(g,15,30,2,6,"#5a2410");
  for(let y=22;y<29;y+=2.5){ PX(g,11,y,1.6,0.6,"#ff9d5a"); }
  PX(g,15,19,1.6,1.6,"#c93b3b"); PX(g,15.3,19.3,0.5,0.5,"#fff");
  PX(g,9,37,14,1.6,gold); PX(g,9,37,14,0.5,goldL);
  PX(g,5+A.lax,18+A.la,3,8,robe);
  PX(g,4+A.lax,24+A.la,4.4,4.4,"#5a3a22"); PX(g,5+A.lax,25+A.la,2.6,2.6,"#e8d9b8"); PX(g,5+A.lax,25+A.la,0.7,2.6,"#ff5a1a");
  const up=P.atk?-5:0;
  PX(g,24+A.rax,18+A.ra+up,3,8,robe); PX(g,24+A.rax,26+A.ra+up,3,1.6,skin);
  // manacle + chain with ember drop
  PX(g,24+A.rax,26+A.ra+up,3,1,"#2a2a2a"); PX(g,25+A.rax,27+A.ra+up,0.6,4,"#8a8a8a");
  PX(g,25+A.rax,31+A.ra+up,1.2,1.2,"#ff7a2a"); PX(g,25.3+A.rax,31.3+A.ra+up,0.5,0.5,"#fff");
  g.fillStyle="rgba(255,122,42,0.30)"; g.beginPath(); g.arc((26+A.rax)*S,(8+A.ra+up)*S,4*S,0,7); g.fill();
  PX(g,25+A.rax,12+A.ra+up,1.8,15,"#5a4a42"); PX(g,25+A.rax,12+A.ra+up,0.6,15,"#c9a68a");
  PX(g,23+A.rax,6+A.ra+up,4.4,4.4,"#ff7a2a"); PX(g,23+A.rax,6+A.ra+up,4.4,0.6,"#fff");
  PX(g,24+A.rax,7+A.ra+up,2.6,2.6,"#fff"); PX(g,25+A.rax,8+A.ra+up,0.9,0.9,"#ff5a1a");
  PX(g,23+A.rax,10+A.ra+up,4.4,0.8,gold);
  PX(g,14+A.hx,13+hb,4,2,skinD);
  faceBaseHD(g,skin,skinL,skinD,A.hx,hb);
  // PYRE-SCARRED: one singed brow, ember eyes, left burn scar, cheek brand, grim mouth
  PX(g,11.6+A.hx,7.6+hb,2.8,0.8,"#2a0e04"); PX(g,17.4+A.hx,7.6+hb,2.4,0.5,"#5a2a12");
  PX(g,12+A.hx,8.8+hb,2.4,2,"#fff2e0"); PX(g,17.2+A.hx,8.8+hb,2.4,2,"#fff2e0");
  PX(g,12.4+A.hx,9.2+hb,1.6,1.4,"#c95a0a"); PX(g,17.6+A.hx,9.2+hb,1.6,1.4,"#c95a0a");
  PX(g,12.8+A.hx,9.5+hb,0.8,1,"#1a0800"); PX(g,18+A.hx,9.5+hb,0.8,1,"#1a0800");
  PX(g,12.3+A.hx,9+hb,0.5,0.5,"#ffd93d"); PX(g,17.5+A.hx,9+hb,0.5,0.5,"#ffd93d");
  PX(g,11.2+A.hx,9.6+hb,2,3,"#7a2a0c"); PX(g,11.6+A.hx,10+hb,1.2,0.6,"#ff7a2a"); PX(g,11.6+A.hx,11.4+hb,1.2,0.6,"#ff7a2a");
  PX(g,18.8+A.hx,11+hb,1.2,1.2,"#5a1a0a"); PX(g,19.1+A.hx,11.3+hb,0.5,0.5,"#ff7a2a");
  PX(g,14+A.hx,12.4+hb,4,0.8,"#4a1408");
  // steeple crown of the pyre + scorched brim
  PX(g,8+A.hx,4+hb,16,1.6,"#2e1204"); PX(g,8+A.hx,4+hb,16,0.5,gold);
  PX(g,12+A.hx,0+hb,8,4.4,"#5a2410"); PX(g,12+A.hx,0+hb,8,0.6,"#ff7a2a");
  PX(g,12+A.hx,0+hb,1.2,4.4,"#7a3418"); PX(g,15+A.hx,0+hb,2,1.6,"#ffd93d"); PX(g,15.4+A.hx,0.4+hb,0.6,0.6,"#fff");
  PX(g,9+A.hx,5+hb,14,0.8,deep);
  // censer ember swings, flame tip flickers
  const swyE=P.moving?[0,1,0,-1][P.f&3]:0, idlE=Sg(P,1,1);
  PX(g,24+A.rax+swyE*0.5,31+A.ra+up,1.2,1.2,"#ff7a2a");
  PX(g,24+A.rax,6+A.ra+up,2.6,1, idlE>0?"#fff":"#ffd93d");
};

/* ============ 9. FLESH SCULPTOR — opening artist ============ */
D.flesh_sculptor = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#a05a6a", dk=shade(skin,-38), deep="#221016", lite="#d08a9a";
  const gold="#d9a91e", goldL="#ffe37a";
  auraHD(g,hb,"rgba(255,90,122,0.26)","rgba(255,90,122,0.14)");
  sparkHD(g,[[3,24,"#ff8aaa"],[28,20,"#fff",0.7,0.7]]);
  PX(g,9,15,14,24,skin); PX(g,9,15,1,24,lite); PX(g,9,15,1,24,"rgba(255,255,255,0.2)"); PX(g,21,15,1,24,deep);
  PX(g,11,17,10,11,"#5a3d34"); PX(g,11,17,10,0.7,"#e8d9b8"); PX(g,11,28,10,0.8,"#3a2428");
  // apron straps + buckles + stitch rows + blood vial
  PX(g,11,17,1.2,11,"#2a1a12"); PX(g,19.8,17,1.2,11,"#2a1a12");
  PX(g,11,22,1.2,1.6,gold); PX(g,19.8,22,1.2,1.6,gold);
  for(let sy=18;sy<27;sy+=2){ PX(g,14,sy,4,0.4,"rgba(0,0,0,0.25)"); }
  PX(g,20,24,1.4,2.4,"#c92a4a"); PX(g,20.3,24.3,0.5,0.5,"#fff");
  for(let y=20;y<27;y+=2){ PX(g,15,y,0.7,2.4,"rgba(0,0,0,0.25)"); }
  PX(g,12,18,1.6,9,"#c92a4a"); PX(g,15,18,1.6,9,gold); PX(g,18,18,1.6,9,"#c92a4a");
  PX(g,12,18,1.6,0.6,"#ff8aaa"); PX(g,15,18,1.6,0.6,"#fff2b0");
  PX(g,13,22,1.6,1.6,"#7a1a2a"); PX(g,17,23,1,1,"#7a1a2a");
  PX(g,11,30,10,0.8,"#8a6410");
  // tool belt: cleaver + hook + suture spool
  PX(g,11,30,10,1.6,"#2a1a12"); PX(g,11,30,10,0.4,"#8a6a4a");
  PX(g,13,31,1.4,2.4,"#c9ccd4"); PX(g,13,31,1.4,0.4,"#fff"); PX(g,17,31,1.4,3,"#8a1a2a"); PX(g,17,33.6,2,1,"#c9ccd4");
  PX(g,6+A.lax,18+A.la,3,8,skin); PX(g,5+A.lax,26+A.la,3.4,3,"#c9ccd4"); PX(g,5+A.lax,26+A.la,3.4,0.5,"#fff");
  PX(g,5.6+A.lax,28+A.la,0.7,2,"#c92a4a");
  const up=P.atk?-5:0;
  PX(g,23+A.rax,18+A.ra+up,3,8,skin); PX(g,23+A.rax,26+A.ra+up,3,1.6,skin);
  // graft-hulk: swollen right arm + shoulder hump (asymmetric bulk)
  PX(g,22+A.rax,16+A.ra+up,5,10,"#7a3a44"); PX(g,22+A.rax,16+A.ra+up,5,0.7,"#d08a9a");
  PX(g,26+A.rax,20+A.ra+up,1.6,4,"#4a0a14"); PX(g,22+A.rax,30+A.ra+up,4,2.6,deep);
  PX(g,23+A.rax,14+A.ra+up,4,3,"#4a2e22"); PX(g,23+A.rax,14+A.ra+up,4,0.6,"#8a6a4a");
  PX(g,24+A.rax,11+A.ra+up,1.8,16,"#8a6a4a"); PX(g,24+A.rax,11+A.ra+up,0.6,16,"#d9b98a");
  PX(g,23+A.rax,6+A.ra+up,4.4,4.4,"#c9ccd4"); PX(g,23+A.rax,6+A.ra+up,4.4,0.6,"#fff");
  PX(g,24+A.rax,8+A.ra+up,2.6,1.8,"#ff5a7a"); PX(g,24.6+A.rax,8.4+A.ra+up,0.6,0.6,"#fff");
 PX(g,14+A.hx,13+hb,4,2,deep);
 faceBaseHD(g,skin,lite,dk,A.hx,hb);
  // leather strap harness across scalp + cheek studs
  PX(g,10+A.hx,5+hb,12,1,"#3a2418"); PX(g,10+A.hx,5+hb,12,0.4,"#8a6a4a"); PX(g,15+A.hx,5+hb,1.2,1,"#c9ccd4");
  PX(g,10.4+A.hx,9+hb,0.8,3,"#3a2418"); PX(g,20.8+A.hx,9+hb,0.8,3,"#3a2418");
  PX(g,10+A.hx,11.6+hb,1,1,"#c9ccd4"); PX(g,21+A.hx,11.6+hb,1,1,"#c9ccd4");
 PX(g,11+A.hx,7+hb,2.6,2.6,deep); PX(g,18.4+A.hx,7+hb,2.6,2.6,deep);
  // BIGGER goggles: brass rims, teal lenses, cross glint
  PX(g,10.6+A.hx,6.6+hb,3.4,3.4,"#8a6410"); PX(g,18+A.hx,6.6+hb,3.4,3.4,"#8a6410");
  PX(g,10.6+A.hx,6.6+hb,3.4,0.6,"#ffe37a"); PX(g,11+A.hx,7+hb,2.6,2.6,"#7dffd4");
  PX(g,18.4+A.hx,7+hb,2.6,2.6,"#7dffd4"); PX(g,18+A.hx,6.6+hb,3.4,0.6,"#ffe37a");
  PX(g,11.4+A.hx,7.4+hb,1.8,0.5,"#fff"); PX(g,18.8+A.hx,7.4+hb,1.8,0.5,"#fff");
  PX(g,13.6+A.hx,6.6+hb,0.6,3.4,"#8a6410"); PX(g,17.8+A.hx,6.6+hb,0.6,3.4,"#8a6410");
 PX(g,13+A.hx,12+hb,5.4,1.4,deep); PX(g,14+A.hx,12+hb,0.7,1.4,"#fff"); PX(g,17+A.hx,12+hb,0.7,1.4,"#7a1a1a");
  // stitched mouth: vertical sutures + blood beads
  PX(g,13+A.hx,12+hb,5.4,1.6,"#4a0a14"); PX(g,13.6+A.hx,12+hb,0.5,1.6,"#e8e0d0"); PX(g,15.4+A.hx,12+hb,0.5,1.6,"#e8e0d0"); PX(g,17.2+A.hx,12+hb,0.5,1.6,"#e8e0d0");
  PX(g,13.6+A.hx,11.6+hb,1.4,0.5,"#e8e0d0"); PX(g,15.4+A.hx,13.4+hb,1.4,0.5,"#e8e0d0");
  PX(g,16.4+A.hx,13.8+hb,0.6,0.6,"#c92a4a");
  PX(g,9+A.hx,5+hb,2.6,8,"#4a2e22"); PX(g,20.4+A.hx,5+hb,2.6,8,"#4a2e22");
  PX(g,9+A.hx,5+hb,0.7,8,"#8a6a4a"); PX(g,20.4+A.hx,5+hb,0.7,8,"#8a6a4a");
  PX(g,10+A.hx,10+hb,10,0.6,"#8a6a4a");
  // hook sways, goggle glint bobs
  const swyF=P.moving?[0,1,0,-1][P.f&3]:0, idlF=Sg(P,2,1);
  PX(g,24+A.rax+swyF*0.5,11+A.ra+up,1.8,2,"#8a6a4a");
  PX(g,11.4+A.hx,7.4+hb+idlF*0.5,1.8,0.5,"#fff");
};

/* ============ 10. UMBRAL MATRIARCH — dark embrace ============ */
D.umbral_matriarch = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#2a1040", dk=shade(robe,-22), deep="#0c0416", lite="#5a3a8a";
  const eye="#7a2bff";
  const gold="#d9a91e", goldL="#ffe37a";
  auraHD(g,hb,"rgba(122,43,255,0.30)","rgba(200,180,255,0.16)");
  sparkHD(g,[[3,24,"#8a7bff"],[28,20,"#fff",0.7,0.7],[26,30,"#c9c2ff",0.6,0.6]]);
  PX(g,10,15,12,9,robe); PX(g,10,15,12,0.7,lite); PX(g,10,22,12,1.4,dk);
  PX(g,14,17,3.4,3.4,"#1a0a2e"); PX(g,15,18,1.6,1.6,eye); PX(g,15.3,18.3,0.5,0.5,"#fff");
  PX(g,12,22,8,0.8,gold); PX(g,12,22,8,0.4,goldL);
  // tattered veil fork over skirt
  PX(g,9,31,2,3,"#1a0a2e"); PX(g,21,31,2,3,"#1a0a2e"); PX(g,13,31,2,4,"#0c0416"); PX(g,17,31,2,4,"#0c0416");
  PX(g,9,31,2,0.5,"#5a3a8a"); PX(g,21,31,2,0.5,"#5a3a8a");
  PX(g,9,24,14,9,lite); PX(g,9,24,14,0.7,"#8a7bff"); PX(g,9,31,14,1.4,dk);
  // starry sequins + jeweled neckline
  PX(g,11,25,1,1,"#c9c2ff"); PX(g,18,27,1,1,"#8a7bff"); PX(g,14,29,1,1,"#fff"); PX(g,20,25.4,0.7,0.7,"#c9c2ff");
  PX(g,12,15.4,8,0.8,"#1a0a2e"); PX(g,13,15.4,1,0.8,"#8a7bff"); PX(g,16,15.4,1,0.8,"#8a7bff"); PX(g,19,15.4,1,0.8,"#8a7bff");
  PX(g,11,26,10,4.4,robe);
  PX(g,13,26,0.8,4.4,deep); PX(g,18,26,0.8,4.4,deep); PX(g,15,26,1.6,4.4,dk);
  for(let x=12;x<22;x+=2){ PX(g,x,30,0.6,1.6,"rgba(0,0,0,0.25)"); }
  PX(g,12,27,1.6,2.4,deep); PX(g,16,27,1.6,2.4,deep); PX(g,12,27,0.6,0.6,lite);
  bootsHD(g,P,A,"#000000","#000000");
  // bell gown over legs and boots (she glides: hem pools at the ground)
  PX(g,8,30,16,12,robe); PX(g,8,30,2,12,deep); PX(g,22,30,2,12,deep);
  PX(g,8,30,16,0.7,lite);
  for(let gy=33;gy<40;gy+=2.5){ PX(g,12,gy,1,1.6,"rgba(0,0,0,0.3)"); PX(g,19,gy,1,1.6,"rgba(0,0,0,0.3)"); }
  PX(g,7,40,18,4,"#0c0416"); PX(g,7,40,18,0.5,"#5a3a8a");
  // waist cinch + front moon panel + glinting hem (shape the bell)
  PX(g,10,29,12,1.6,deep); PX(g,10,29,12,0.5,"#5a3a8a");
  PX(g,14,31,4,9,"#1a0a2e"); PX(g,14,31,4,0.6,"#8a7bff");
  PX(g,15,32,2,2,"#5a1ac9"); PX(g,15.5,32.5,0.7,0.7,"#c9c2ff");
  PX(g,7,42,18,1.2,"#5a3a8a"); PX(g,7,42,18,0.4,"#c9c2ff");
  const sw=P.atk?-3:0;
  PX(g,6+A.lax,17+A.la+sw,3,9,robe); PX(g,5+A.lax,26+A.la+sw,2.6,2.6,"#c9c2ff"); PX(g,5+A.lax,26+A.la+sw,2.6,0.5,"#fff");
  PX(g,5+A.lax,28+A.la+sw,0.7,2.4,"#c9c2ff"); PX(g,6.6+A.lax,28+A.la+sw,0.7,2.4,"#c9c2ff"); PX(g,8.2+A.lax,28+A.la+sw,0.7,2.4,"#c9c2ff");
  PX(g,23+A.rax,17+A.ra-sw,3,9,robe); PX(g,23+A.rax,26+A.ra-sw,2.6,2.6,"#c9c2ff"); PX(g,23+A.rax,26+A.ra-sw,2.6,0.5,"#fff");
  PX(g,23+A.rax,28+A.ra-sw,0.7,2.4,"#c9c2ff"); PX(g,24.6+A.rax,28+A.ra-sw,0.7,2.4,"#c9c2ff"); PX(g,26.2+A.rax,28+A.ra-sw,0.7,2.4,"#c9c2ff");
  PX(g,14+A.hx,13+hb,4,2,"#8a6a8a");
  faceBaseHD(g,"#d8b8d8","#fff","#8a789a",A.hx,hb);
  // VOID VEIL: shadowed brow absent, huge void eyes, dark lips, veil shadow
  PX(g,11.4+A.hx,7.4+hb,9.2,1.4,"rgba(10,4,20,0.55)");
  PX(g,11.6+A.hx,8.6+hb,2.8,2.6,"#0a0414"); PX(g,17.6+A.hx,8.6+hb,2.8,2.6,"#0a0414");
  PX(g,12.2+A.hx,9.2+hb,1.6,1.4,"#5a1ac9"); PX(g,18.2+A.hx,9.2+hb,1.6,1.4,"#5a1ac9");
  PX(g,12.6+A.hx,9.5+hb,0.8,0.8,"#c9c2ff"); PX(g,18.6+A.hx,9.5+hb,0.8,0.8,"#c9c2ff");
  PX(g,14.4+A.hx,12.2+hb,3.2,0.9,"#2a0a30"); PX(g,15+A.hx,12.2+hb,2,0.4,"#7a2bff");
  PX(g,11+A.hx,6.8+hb,10,0.8,"rgba(138,123,255,0.35)");
  // veil hood: dark drapes framing the face, widow's-peak hair, small diadem
  PX(g,9+A.hx,2+hb,3,10.4,"#160a28"); PX(g,20+A.hx,2+hb,3,10.4,"#160a28");
  PX(g,9+A.hx,2+hb,1,10.4,"#5a3a8a"); PX(g,22+A.hx,2+hb,1,10.4,"#5a3a8a");
  PX(g,11+A.hx,2.2+hb,10,2,"#160a28"); PX(g,13+A.hx,4+hb,6,1.4,"#0c0416");
  PX(g,15+A.hx,4.2+hb,2,1.4,"#2a1040"); PX(g,15+A.hx,4.2+hb,2,0.4,"#5a3a8a");
  PX(g,12+A.hx,2.4+hb,8,0.8,"#8a7bff"); PX(g,12+A.hx,2.4+hb,8,0.4,"#fff");
  PX(g,15+A.hx,1.2+hb,2,1.2,"#c9c2ff"); PX(g,15.4+A.hx,1.5+hb,0.6,0.6,"#fff");
  // veil edges sway, moon glint bobs
  const swyU=P.moving?[0,1,0,-1][P.f&3]:0, idlU=Sg(P,1,1);
  PX(g,9+swyU,8+hb,1,4,"#5a3a8a"); PX(g,22-swyU,8+hb,1,4,"#5a3a8a");
  PX(g,15.5,32.5+idlU*0.5,0.7,0.7,"#fff");
};

/* ============ 11. ORGAN CHOIRMASTER — choir of guts ============ */
D.organ_choirmaster = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const gl=P.moving?([0,1,0,-1][P.f&3]):Sg(P,0,1);
  const robe="#6a2a3a", dk=shade(robe,-36), deep=shade(robe,-68), lite=shade(robe,34);
  const gold="#d9a91e", goldL="#ffe37a";
  const fl=Sg(P,0,1);
  auraHD(g,hb,"rgba(200,120,140,0.30)","rgba(200,120,140,0.16)");
  sparkHD(g,[[3,24,"#ff8aaa"],[28,20,"#fff",0.7,0.7],[6,10,"#ffd93d",0.6,0.6],[26,8,"#ff8aaa",0.6,0.6]]);
  // TALL organ-pipe collar: 5 pipes y9-16 with caps, gaps, glints
  for(let i=0;i<5;i++){ const cc=i%2?gold:"#a8a8b2"; PX(g,8+i*3+gl,9+hb,1.8,7,cc); PX(g,8+i*3+gl,9+hb,1.8,0.6,"#fff"); PX(g,8+i*3+gl,9+hb,0.6,7,"rgba(255,255,255,0.45)"); PX(g,8+i*3+gl,15.2+hb,1.8,0.8,"#3a2a30"); PX(g,8.4+i*3+gl,10+hb,0.5,4,"rgba(0,0,0,0.3)"); }
  PX(g,7.4+gl,8.4+hb,16.2,1,gold); PX(g,7.4+gl,8.4+hb,16.2,0.4,goldL);
  // outer bombard pipes (full organ wall, wider than the body)
  PX(g,4.4+gl,11+hb,2.6,6,lite); PX(g,4.4+gl,11+hb,2.6,0.6,"#fff"); PX(g,4.4+gl,16.2+hb,2.6,0.8,deep);
  PX(g,24+gl,11+hb,2.6,6,lite); PX(g,24+gl,11+hb,2.6,0.6,"#fff"); PX(g,24+gl,16.2+hb,2.6,0.8,deep);
  PX(g,7.4+gl,16+hb,16.2,0.8,"#3a2a30");
  PX(g,13+gl,10+hb,6,1.4,"#1a0a12"); PX(g,14+gl,10.4+hb,4,0.6,"#c98a9a");
  // robe with deep folds + song-heart with ribs
  PX(g,8+gl,18+hb,16,14,robe); PX(g,8+gl,18+hb,1.6,14,lite); PX(g,8+gl,18+hb,1.6,14,"rgba(255,255,255,0.2)"); PX(g,22+gl,18+hb,1.6,14,deep);
  // key-buttons + gold braid + note embroidery
  for(let ky=20;ky<30;ky+=2.5){ PX(g,15+gl,ky+hb,1.6,1.2,"#e8e0d0"); PX(g,15+gl,ky+hb,1.6,0.4,"#3a2a30"); }
  PX(g,8+gl,18+hb,16,0.6,gold);
  PX(g,11+gl,24+hb,1.2,1.2,gold); PX(g,19+gl,26+hb,1,1,"#ff8aaa");
  PX(g,8+gl,18+hb,16,0.7,lite); PX(g,8+gl,30+hb,16,1.4,deep);
  for(let y=21+hb;y<29+hb;y+=2){ PX(g,12+gl,y,1,1.6,"rgba(0,0,0,0.3)"); PX(g,17+gl,y,1,1.6,"rgba(0,0,0,0.3)"); PX(g,15+gl,y,0.7,1.6,"rgba(255,255,255,0.12)"); }
  PX(g,14+gl,21+hb,3.4,4,"#3a1a24"); PX(g,15+gl,22+hb,1.6,2.4,"#ff5a7a"); PX(g,15.4+gl,22.6+hb,0.5,0.5,"#fff");
  PX(g,13+gl,21+hb,0.7,4,"#c98a9a"); PX(g,18.3+gl,21+hb,0.7,4,"#c98a9a");
  PX(g,9,33+fl,2.6,7,robe); PX(g,9,33+fl,0.7,7,lite); PX(g,14,34-fl,2.6,6,robe); PX(g,19,34+fl,2.6,7,robe); PX(g,21,34+fl,0.7,7,lite);
  bootsHD(g,{f:0,moving:false},{lx:0,rx:0,ld:0,rd:0},"#140a10","#0c0608");
  // score with notation + baton with trail
  PX(g,4+gl,20+hb,2.6,5,robe); PX(g,3+gl,25+hb,4.4,3.4,"#e8e0d0"); PX(g,4+gl,26+hb,2.6,0.8,"#3a1a24");
  // candle stub + hem root fringe
  PX(g,2+gl,23+hb,1.2,2,"#e8d9b8"); PX(g,2.4+gl,22.4+hb,0.5,0.8,"#ffd93d"); PX(g,2.4+gl,22.4+hb,0.5,0.4,"#fff");
  PX(g,9,38,2,2,deep); PX(g,21,38,2,2,deep); PX(g,14,38,4,2,"#241016");
  PX(g,3.6+gl,26+hb,3.2,0.5,"#3a1a24"); PX(g,4.4+gl,27+hb,0.5,0.5,"#3a1a24"); PX(g,5.6+gl,26.4+hb,0.5,0.5,"#3a1a24");
  const wv=P.atk?3:0;
  PX(g,23+gl,17+hb+wv,2.6,5,robe); PX(g,22+gl,15+hb+wv,5.4,1.4,"#e8e0d0"); PX(g,25+gl,12+hb+wv,1.6,2.6,gold);
  g.fillStyle="rgba(255,217,61,0.30)"; g.beginPath(); g.arc((27+gl)*S,(13+hb+wv)*S,3*S,0,7); g.fill();
  PX(g,26+gl,14+hb+wv,0.6,3,"rgba(255,217,61,0.5)");
  // larger choir mask + open song mouth with teeth + floating notes
  PX(g,11+gl,2+hb,10,7.4,"#e8c8c8"); PX(g,11+gl,2+hb,10,0.7,"#fff"); PX(g,11+gl,8.4+hb,10,1.2,"#b898a8");
  // choir wimples framing the mask
  PX(g,9+gl,3+hb,2,7,"#b898a8"); PX(g,21+gl,3+hb,2,7,"#b898a8");
  PX(g,9+gl,3+hb,0.6,7,"#fff"); PX(g,22.4+gl,3+hb,0.6,7,"#fff");
  PX(g,13+gl,5.4+hb,1.8,1.8,"#1a0a12"); PX(g,17+gl,5.4+hb,1.8,1.8,"#1a0a12");
  PX(g,13+gl,5.4+hb,0.6,0.6,"#ff8aaa"); PX(g,18+gl,5.4+hb,0.6,0.6,"#ff8aaa");
  PX(g,12.4+gl,4.6+hb,2.6,0.7,"#3a1a24"); PX(g,17+gl,4.6+hb,2.6,0.7,"#3a1a24");
  if(!P.atk){ PX(g,14+gl,7.6+hb,2,1.8,"#2a0a12"); PX(g,14.4+gl,8+hb,1.2,1,"#ff8aaa"); }
  else{ PX(g,13+gl,7.6+hb,4,2.8,"#2a0a12"); PX(g,14+gl,8.4+hb,2,1,"#ff8aaa"); PX(g,13.4+gl,7.8+hb,0.6,0.6,"#fff"); PX(g,15.6+gl,7.8+hb,0.6,0.6,"#fff"); }
  PX(g,5+gl,6+hb,1.2,1.2,"#ff8aaa"); PX(g,5.4+gl,6.4+hb,0.5,0.5,"#fff");
  PX(g,25+gl,5+hb,1,1,"#ff8aaa");
  // heart and notes breathe on idle (pipes glide with the body)
  const idlO=Sg(P,1,1);
  PX(g,15+gl,22+hb+idlO*0.5,1.6,1.2,"#ff5a7a");
  PX(g,5+gl,6+hb+idlO*0.5,1.2,1.2,"#ff8aaa");
};

/* ============ 12. BILE CARDINAL — hurling prince ============ */
D.bile_cardinal = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#4a5a12", dk=shade(robe,-36), deep="#1e2406", lite="#8aa02a";
  const gold="#d9a91e", goldL="#ffe37a", bile="#7dff9b";
  auraHD(g,hb,"rgba(125,255,155,0.26)","rgba(125,255,155,0.14)");
  sparkHD(g,[[3,24,bile],[28,20,"#fff",0.7,0.7]]);
  // cardinal galero: wide flat + hanging cords with bile tassels
  PX(g,5+A.hx,3.4+hb,22,1.4,"#2e3a08"); PX(g,5+A.hx,3.4+hb,22,0.5,"#7a8a3a");
  PX(g,13+A.hx,0.6+hb,6,3,"#3a4a0a"); PX(g,13+A.hx,0.6+hb,6,0.5,"#7a8a3a"); PX(g,13+A.hx,3+hb,6,0.6,gold);
  PX(g,8+A.hx,4.6+hb,1,3,"#7a8a3a"); PX(g,23+A.hx,4.6+hb,1,3,"#7a8a3a");
  PX(g,8+A.hx,7.4+hb,1.6,1.6,bile); PX(g,23+A.hx,7.4+hb,1.6,1.6,bile);
  PX(g,11+A.hx,4.6+hb,1,2,"#7a8a3a"); PX(g,20+A.hx,4.6+hb,1,2,"#7a8a3a");
  PX(g,11+A.hx,6.4+hb,1.4,1.4,bile); PX(g,20+A.hx,6.4+hb,1.4,1.4,bile);
  PX(g,9,15,14,24,robe); PX(g,9,15,1.4,24,deep); PX(g,21.6,15,1.4,24,deep);
  PX(g,9,15,14,0.7,lite);
  PX(g,13,18,6,7.4,bile); PX(g,14,19,4,5.4,"#c9e86a"); PX(g,15,20,1.6,1.6,"#fff");
  // gut-frame rivets + sash + spare buttons
  PX(g,13,18,0.8,0.8,gold); PX(g,18.2,18,0.8,0.8,gold); PX(g,13,24.6,0.8,0.8,gold); PX(g,18.2,24.6,0.8,0.8,gold);
  PX(g,9,32,14,1.6,"#2e3a08"); PX(g,9,32,14,0.4,"#7a8a3a");
  PX(g,11,26,1.2,1.2,"#c9e86a"); PX(g,11,28.4,1.2,1.2,"#c9e86a");
  PX(g,13,18,6,0.5,"#fff"); PX(g,13,24.6,6,0.6,"#3a4a0a");
  for(let y=19;y<29;y+=2.5){ PX(g,15,y,0.6,1.6,"rgba(0,0,0,0.28)"); }
  // side girth flanking the arms + straining gut (round silhouette)
  PX(g,4,22,3,12,robe); PX(g,4,22,1,12,deep);
  PX(g,26,24,3,12,robe); PX(g,28,24,1,12,deep);
  PX(g,14,24,4,0.7,"#2e3a08"); PX(g,15.4,26,1.2,1.2,gold);
  // vomit stains + rot patches above hem
  PX(g,11,30,2,4,"rgba(125,255,155,0.35)"); PX(g,19,31,2,3,"rgba(125,255,155,0.3)");
  PX(g,10,36,3,1,"#3a4a0a"); PX(g,19,36,3,1,"#3a4a0a");
  PX(g,9,37,14,1.6,gold); PX(g,9,37,14,0.5,goldL);
  bootsHD(g,P,A,"#0c0e02","#080a02");
  PX(g,6+A.lax,18+A.la,3,8,robe); PX(g,6+A.lax,26+A.la,3,1.6,robe); PX(g,6+A.lax,28+A.la,3,1.6,"#c9b088");
  const up=P.atk?-4:0;
  PX(g,24+A.rax,17+A.ra+up,3,9,robe); PX(g,24+A.rax,26+A.ra+up,3,1.6,"#c9b088");
  PX(g,24+A.rax,11+A.ra+up,1.8,14,"#5a4a3a"); PX(g,24+A.rax,11+A.ra+up,0.6,14,"#c9b896");
  PX(g,22+A.rax,5+A.ra+up,5.4,5.4,"#c9e86a"); PX(g,22+A.rax,5+A.ra+up,5.4,0.6,"#fff");
  PX(g,23+A.rax,6+A.ra+up,3.4,3.4,bile); PX(g,24+A.rax,7+A.ra+up,1.4,1.4,"#fff");
  PX(g,22+A.rax,10+A.ra+up,5.4,0.8,gold);
  if(P.atk){ PX(g,24+A.rax,14+A.ra,0.8,3,bile); PX(g,24+A.rax,18+A.ra,1.6,1.6,bile); }
  PX(g,14+A.hx,13+hb,4,2,"#8a7058");
  faceBaseHD(g,"#c9b088","#e8d0a0","#6a5842",A.hx,hb);
  // BILIOUS: jaundiced puffy eyes, brow boils, drooling guttermouth
  PX(g,11.6+A.hx,7.4+hb,3,0.7,"#3a4a0a"); PX(g,17.4+A.hx,7.4+hb,3,0.7,"#3a4a0a");
  PX(g,12+A.hx,8.4+hb,0.9,0.9,"#7dff9b"); PX(g,18.6+A.hx,8+hb,0.9,0.9,"#7dff9b"); PX(g,12.3+A.hx,8.6+hb,0.4,0.4,"#fff");
  PX(g,11.8+A.hx,8.8+hb,2.6,2.2,"#e8e4c9"); PX(g,17.6+A.hx,8.8+hb,2.6,2.2,"#e8e4c9");
  PX(g,12.4+A.hx,9.2+hb,1.5,1.5,"#4a5a0a"); PX(g,18.2+A.hx,9.2+hb,1.5,1.5,"#4a5a0a");
  PX(g,12.8+A.hx,9.6+hb,0.7,0.9,"#0a0a06"); PX(g,18.6+A.hx,9.6+hb,0.7,0.9,"#0a0a06");
  PX(g,13.6+A.hx,12+hb,4.4,1.2,"#2a2406"); PX(g,14.4+A.hx,12.4+hb,2.4,0.5,"#7dff9b");
  PX(g,16+A.hx,13+hb,0.5,1.2,"#7dff9b"); PX(g,16+A.hx,14+hb,0.9,0.9,"#7dff9b");
  // tassels swing on walk, drip grows on idle
  const swyBi=P.moving?[0,1,0,-1][P.f&3]:0, idlBi=Sg(P,3,1);
  PX(g,8+swyBi,7.4+hb,1.6,1.6,bile); PX(g,23-swyBi,7.4+hb,1.6,1.6,bile);
  PX(g,16+A.hx,14+hb,0.9,0.9+idlBi*0.5,"#7dff9b");
};

/* ============ 13. BLOOD EVANGEL — red gospel ============ */
D.blood_evangel = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#8a0e20", dk=shade(robe,-38), deep="#2e040c", lite="#d03a4a";
  const gold="#ffd93d", goldL="#fff2b0";
  const skin="#e8c9b8", skinD="#7a5a62", skinL="#fff2e2";
  auraHD(g,hb,"rgba(255,42,74,0.30)","rgba(255,42,74,0.16)");
  g.fillStyle="rgba(255,42,74,0.30)"; g.beginPath(); g.ellipse(16*S,4*S+hb*S,10*S,4*S,0,0,7); g.fill();
  PX(g,11+A.hx,1+hb,1.6,1.6,"#ff2a4a"); PX(g,19+A.hx,1+hb,1.6,1.6,"#ff2a4a");
  PX(g,11+A.hx,1+hb,0.6,0.6,"#fff"); PX(g,19+A.hx,1+hb,0.6,0.6,"#fff");
  PX(g,9,15,14,24,robe); PX(g,9,15,1.4,24,deep); PX(g,21.6,15,1.4,24,deep);
  PX(g,9,15,14,0.7,lite);
  for(let y=19;y<29;y+=2.5){ PX(g,9,y,0.8,2.4,"rgba(0,0,0,0.25)"); }
  PX(g,12,18,8,8,"#5a040c"); PX(g,13,19,6,6,gold); PX(g,13,19,6,0.6,goldL);
  // cord sash knots + cross stitch + cassock buttons
  PX(g,9,29,14,1.2,"#ffd93d"); PX(g,14,29,1.6,1.6,"#a01212"); PX(g,17,29,1.6,1.6,"#a01212");
  PX(g,15.2,20,1.6,3,"#ff2a4a"); PX(g,14.4,21,3.2,1,"#ff2a4a");
  PX(g,10.6,18,1,1,"#fff2b0"); PX(g,10.6,22,1,1,"#fff2b0");
  PX(g,14,20,3.4,3.4,"#ff2a4a"); PX(g,14,20,0.6,3.4,"#fff"); PX(g,15,21,1.2,0.8,"#fff");
  PX(g,9,37,14,1.6,gold); PX(g,9,37,14,0.5,goldL);
  bootsHD(g,P,A,"#12020a","#0c0106");
  PX(g,6+A.lax,18+A.la,3,8,robe); PX(g,5+A.lax,26+A.la,4.4,3.4,gold); PX(g,6+A.lax,27+A.la,2.6,1.8,"#ff2a4a");
  // pooling cascade + flared preaching sleeves
  PX(g,7,38,18,5,robe); PX(g,7,38,18,0.7,lite); PX(g,7,41,18,1.4,deep);
  PX(g,4+A.lax,20+A.la,3,6,"#5a040c"); PX(g,23+A.rax,18+A.ra,3,6,"#5a040c");
  // reliquary glint + thorn hem
  PX(g,5+A.lax,26+A.la,4.4,0.5,"#fff2b0");
  PX(g,9,36,14,1,"#5a040c"); PX(g,12,36,1.4,2,"#ff2a4a"); PX(g,18,36,1.4,2,"#ff2a4a");
  PX(g,6.4+A.lax,27.4+A.la,0.6,0.6,"#fff");
  const up=P.atk?-5:0;
  PX(g,23+A.rax,19+A.ra+up,3,8,robe);
  PX(g,22+A.rax,14+A.ra+up,5.4,5.4,"#e8d9b8"); PX(g,22+A.rax,14+A.ra+up,5.4,0.6,"#fff"); PX(g,22+A.rax,18.6+A.ra+up,5.4,1,"#5a040c");
  PX(g,23+A.rax,15+A.ra+up,3.4,2.6,robe); PX(g,24+A.rax,16+A.ra+up,1.6,1.2,"#ff2a4a");
  PX(g,14+A.hx,13+hb,4,2,skinD);
  faceBaseHD(g,skin,skinL,skinD,A.hx,hb);
  // MARTYR: crimson war-paint band, weeping blood eyes, fanged sermon mouth
  PX(g,11.2+A.hx,7.8+hb,9.6,2,"#a01212"); PX(g,11.2+A.hx,7.8+hb,9.6,0.4,"#ff5a6a");
  PX(g,11.8+A.hx,8.8+hb,2.6,2.2,"#f2e8e0"); PX(g,17.6+A.hx,8.8+hb,2.6,2.2,"#f2e8e0");
  PX(g,12.4+A.hx,9.2+hb,1.5,1.5,"#1a0a0e"); PX(g,18.2+A.hx,9.2+hb,1.5,1.5,"#1a0a0e");
  PX(g,12.4+A.hx,9.2+hb,0.5,0.5,"#ff2a4a"); PX(g,18.2+A.hx,9.2+hb,0.5,0.5,"#ff2a4a");
  PX(g,13+A.hx,11+hb,0.6,1.2,"#a01212"); PX(g,18.4+A.hx,11+hb,0.6,1.2,"#a01212");
  PX(g,13.6+A.hx,12.2+hb,4.4,1.2,"#2a0208"); PX(g,14.4+A.hx,12.2+hb,0.7,1.2,"#fff"); PX(g,16.8+A.hx,12.2+hb,0.7,1.2,"#fff");
  PX(g,15.4+A.hx,12.8+hb,1.2,0.5,"#a01212");
  PX(g,10+A.hx,3+hb,12,1.6,"#5a040c"); PX(g,10+A.hx,3+hb,12,0.5,"#7a1020"); PX(g,10+A.hx,4.2+hb,12,0.5,gold);
  PX(g,14+A.hx,2+hb,1.6,1.6,gold); PX(g,14.4+A.hx,2.4+hb,0.5,0.5,"#fff");
  // cascade hem sways, reliquary swings, weep lengthens
  const swyBl=P.moving?[0,1,0,-1][P.f&3]:0, idlBl=Sg(P,2,1);
  PX(g,7+swyBl,41,4,1.4,deep);
  PX(g,5+A.lax+swyBl*0.5,27+A.la,4.4,1,"#ffd93d");
  PX(g,13+A.hx,11.6+hb,0.6,0.6+idlBl*0.5,"#a01212");
};

/* ============ 14. SKIN POPE — sunday best ============ */
D.skin_pope = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#c09a8a", dk=shade(skin,-42), deep=shade(skin,-72), lite="#e8c9b8";
  const gold="#d9a91e", goldL="#ffe37a";
  auraHD(g,hb,"rgba(255,179,90,0.26)","rgba(255,217,61,0.14)");
  sparkHD(g,[[3,24,"#ffb35a"],[28,20,"#fff",0.7,0.7]]);
  PX(g,9,15,14,24,lite); PX(g,9,15,14,0.7,"#fff"); PX(g,9,15,1,24,"#fff"); PX(g,21,15,1,24,skin);
  PX(g,12,18,8,9,"#a06a5a"); PX(g,12,18,8,0.6,lite);
  // pallium crosses + cassock buttons
  PX(g,12,18,8,1.4,"#e8d9c9");
  PX(g,13,20,1.2,2.4,"#7a1a1a"); PX(g,17,23,1.2,2,"#7a1a1a"); PX(g,14.6,20.8,2.4,0.7,"#7a1a1a");
  PX(g,15.4,24,0.8,0.8,gold); PX(g,15.4,26.4,0.8,0.8,gold);
  // stole ends + hem shadow
  PX(g,12,27,8,1,"#7a4a3a"); PX(g,13,28,1,2,"#d9a91e"); PX(g,18,28,1,2,"#d9a91e");
  // gaunt taper: dark side columns + floor-length stole (thin column)
  PX(g,9,16,1.6,20,"rgba(40,20,16,0.45)"); PX(g,21.4,16,1.6,20,"rgba(40,20,16,0.45)");
  PX(g,13,28,1.4,12,"#a06a5a"); PX(g,18,28,1.4,12,"#a06a5a"); PX(g,13,28,1.4,0.6,lite);
  PX(g,12,39,8,1.6,"#7a4a3a");
  PX(g,9,36,14,1,"#8a6a5a");
  PX(g,14,20,3.4,4.4,"#7a1a1a"); PX(g,15,21,1.6,2.6,"#ff8a8a"); PX(g,15.4,21.4,0.5,0.5,"#fff");
  PX(g,14,26,3.4,1.4,gold);
  for(let y=19;y<36;y+=3){ PX(g,10,y,1,1.4,"rgba(0,0,0,0.10)"); PX(g,21,y,1,1.4,"rgba(0,0,0,0.12)"); }
  PX(g,9,37,14,1.6,gold); PX(g,9,37,14,0.5,goldL);
  bootsHD(g,P,A,"#1c1210","#100c0a");
  PX(g,6+A.lax,18+A.la,3,8,lite); PX(g,6+A.lax,26+A.la,3,1.6,lite); PX(g,6+A.lax,28+A.la,3,1.6,skin);
  const up=P.atk?-4:0;
  g.fillStyle="rgba(255,179,90,0.30)"; g.beginPath(); g.arc((26+A.rax)*S,(8+A.ra+up)*S,4*S,0,7); g.fill();
  PX(g,24+A.rax,12+A.ra+up,1.8,15,"#8a6a4a"); PX(g,24+A.rax,12+A.ra+up,0.6,15,"#e8c9a8");
  PX(g,22+A.rax,5+A.ra+up,5.4,5.4,"#e8d9c9"); PX(g,22+A.rax,5+A.ra+up,5.4,0.6,"#fff");
  PX(g,23+A.rax,6+A.ra+up,3.4,3.4,"#ffb35a"); PX(g,24+A.rax,7+A.ra+up,1.6,1,"#fff");
  PX(g,22+A.rax,10+A.ra+up,5.4,0.8,gold);
  PX(g,14+A.hx,13+hb,4,2,"#8a6a5a");
  faceBaseHD(g,lite,"#fff",skin,A.hx,hb);
  // FLAWED VELLUM: shaved brows, pale blind eyes, cheek suture, thin cut mouth
  PX(g,11.4+A.hx,7.4+hb,3.2,0.5,"#8a7a6a"); PX(g,17.4+A.hx,7.4+hb,3.2,0.5,"#8a7a6a");
  PX(g,11.8+A.hx,8.8+hb,2.6,2,"#e8e0d4"); PX(g,17.6+A.hx,8.8+hb,2.6,2,"#e8e0d4");
  PX(g,12.4+A.hx,9.4+hb,1.4,1,"#a09a90"); PX(g,18.2+A.hx,9.4+hb,1.4,1,"#a09a90");
  PX(g,11.2+A.hx,10.4+hb,0.6,2.2,"#7a5a4a"); PX(g,11.2+A.hx,10.8+hb,1.4,0.5,"#7a5a4a"); PX(g,11.2+A.hx,11.8+hb,1.4,0.5,"#7a5a4a");
  PX(g,13.6+A.hx,12.4+hb,4.4,0.7,"#5a1a1a"); PX(g,15.4+A.hx,12.2+hb,0.5,1,"#5a1a1a");
  PX(g,12+A.hx,3+hb,8,1.6,"#fff"); PX(g,12+A.hx,4+hb,8,0.5,gold);
  PX(g,13+A.hx,0.4+hb,6,2.6,"#e8d9c9"); PX(g,13+A.hx,0.4+hb,6,0.5,"#fff");
  PX(g,15+A.hx,1+hb,1.4,1.4,"#c93b3b"); PX(g,15.3+A.hx,1.3+hb,0.5,0.5,"#fff");
  // stole sways, jewel blinks, lantern staff sways
  const swyS=P.moving?[0,1,0,-1][P.f&3]:0, idlS=Sg(P,1,1);
  PX(g,13+swyS,36,1.4,4,"#a06a5a"); PX(g,18-swyS,36,1.4,4,"#a06a5a");
  PX(g,15.3+A.hx,1.3+hb+idlS*0.5,0.5,0.5,"#fff");
  PX(g,24+A.rax+swyS*0.5,20+A.ra+up,1.8,2,"#8a6a4a");
};

/* ============ 15. MIRROR ABBOT — every you ============ */
D.mirror_abbot = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#4a4a6a", dk=shade(robe,-36), deep="#1e1e2e", lite="#9aa0c8";
  const gold="#d9a91e", goldL="#ffe37a";
  auraHD(g,hb,"rgba(200,210,255,0.30)","rgba(200,210,255,0.16)");
  sparkHD(g,[[3,24,"#d0d8ff"],[28,20,"#fff",0.7,0.7]]);
  g.fillStyle="rgba(200,210,255,0.30)"; g.beginPath(); g.ellipse(16*S,4*S+hb*S,11*S,5*S,0,0,7); g.fill();
  PX(g,7+A.hx,1+hb,2.6,4.4,"#d0d8ff"); PX(g,7+A.hx,1+hb,0.8,4.4,"#fff");
  PX(g,14+A.hx,0+hb,3.4,5.4,"#fff"); PX(g,14+A.hx,0+hb,0.8,5.4,"#d0d8ff"); PX(g,15+A.hx,1+hb,1.6,1.6,"#8a9ab8");
  PX(g,22+A.hx,1+hb,2.6,4.4,"#d0d8ff"); PX(g,24+A.hx,1+hb,0.8,4.4,"#fff");
  PX(g,9,15,14,24,robe); PX(g,9,15,1.4,24,deep); PX(g,21.6,15,1.4,24,deep);
  PX(g,9,15,14,0.7,lite);
  for(let y=19;y<29;y+=2.5){ PX(g,9,y,0.8,2.4,"rgba(0,0,0,0.22)"); }
  PX(g,11,18,10,9,"#d0d8ff"); PX(g,11,18,10,0.6,"#fff"); PX(g,11,26,10,1,"#8a9ab8");
  // frame bolts + glass facets + waist plates
  PX(g,11,18,0.9,0.9,gold); PX(g,20.1,18,0.9,0.9,gold); PX(g,11,26.1,0.9,0.9,gold); PX(g,20.1,26.1,0.9,0.9,gold);
  PX(g,13,19,2,3,"#fff"); PX(g,17,22,2,2,"rgba(90,106,138,0.5)");
  PX(g,12,30,3,2,"#8a9ab8"); PX(g,17,30,3,2,"#8a9ab8");
  // frame rails + dark hem
  PX(g,11,18,1,9,"#8a9ab8"); PX(g,20,18,1,9,"#8a9ab8"); PX(g,11.4,20,0.5,0.5,"#fff");
  // jagged shard pauldrons + orbiting splinters (spiked frame)
  PX(g,5,14,3,5,"#8a9ab8"); PX(g,5,14,3,0.6,"#fff");
  PX(g,24,14,3,5,"#8a9ab8"); PX(g,24,14,3,0.6,"#fff");
  PX(g,3.4,22,1.6,1.6,"#d0d8ff"); PX(g,3.7,22.3,0.5,0.5,"#fff");
  PX(g,27,25,1.4,1.4,"#8a9ab8"); PX(g,27.3,25.3,0.4,0.4,"#fff");
  PX(g,9,36,14,1,"#2a3448");
  PX(g,12,19,8,6,"#8a9ab8"); PX(g,13,20,6,4,"#e8ecff"); PX(g,14,21,0.8,0.8,"#fff");
  PX(g,15,19,0.8,6,"#8a9ab8"); PX(g,13,24,6,0.6,"#5a6a8a");
  PX(g,12,22,2.4,2.4,"#1a1622"); PX(g,18,22,1.6,1.6,"#1a1622"); PX(g,12,22,0.6,0.6,"#fff");
  PX(g,9,37,14,1.6,gold); PX(g,9,37,14,0.5,goldL);
  bootsHD(g,P,A,"#101018","#0a0a10");
  const sw=P.atk?-5:0;
  PX(g,5+A.lax,17+A.la+sw,2.6,10,"#8a86a8"); PX(g,5+A.lax,17+A.la+sw,0.8,10,"#fff");
  PX(g,4+A.lax,27+A.la+sw,3.4,2.6,"#d0d8ff"); PX(g,4+A.lax,27+A.la+sw,3.4,0.5,"#fff");
  PX(g,24+A.rax,17+A.ra+sw,2.6,10,"#8a86a8"); PX(g,26+A.rax,17+A.ra+sw,0.8,10,"#fff");
  PX(g,23+A.rax,27+A.ra+sw,3.4,2.6,"#d0d8ff"); PX(g,23+A.rax,27+A.ra+sw,3.4,0.5,"#fff");
  PX(g,14+A.hx,13+hb,4,2,deep);
  faceBaseHD(g,"#d0d8ff","#fff","#6a7288",A.hx,hb);
  // CRACKED GLASS: faceted eyes, fracture lines, seam mouth (no flesh lips)
  PX(g,11.6+A.hx,8.6+hb,2.8,2.4,"#5a6a8a"); PX(g,17.6+A.hx,8.6+hb,2.8,2.4,"#5a6a8a");
  PX(g,12+A.hx,9+hb,2,1.6,"#0e1420"); PX(g,18+A.hx,9+hb,2,1.6,"#0e1420");
  PX(g,12+A.hx,9+hb,2,0.5,"#d0d8ff"); PX(g,18+A.hx,9+hb,2,0.5,"#d0d8ff");
  PX(g,12.4+A.hx,9.6+hb,0.5,0.5,"#fff"); PX(g,18.4+A.hx,9.6+hb,0.5,0.5,"#fff");
  PX(g,13.4+A.hx,6.6+hb,0.5,3,"rgba(255,255,255,0.7)"); PX(g,16.4+A.hx,10.4+hb,2.4,0.5,"rgba(255,255,255,0.5)");
  PX(g,19.4+A.hx,6.8+hb,0.5,2.4,"rgba(20,30,50,0.5)");
  PX(g,14+A.hx,12.4+hb,4,0.5,"#3a4a6a");
  // splinters orbit, glint sweeps the glass
  const swyM=P.moving?[0,1,0,-1][P.f&3]:0, idlM=Sg(P,0,1);
  PX(g,3.4+swyM,22,1.6,1.6,"#d0d8ff"); PX(g,27-swyM,25,1.4,1.4,"#8a9ab8");
  PX(g,13+A.hx+idlM,19,2,1,"rgba(255,255,255,0.6)");
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="HD15|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
    let hit=null; try{ hit=cache.get(ck); }catch(e){}
    if(hit) return hit;
    const hd=cvHD(); const hg=hd.getContext("2d"); hg.imageSmoothingEnabled=false;
    hg.clearRect(0,0,hd.width,hd.height);
    try{ D[kind](hg,tint||"#fff",P||ph); }catch(e){}
    // Return the 96x144 HD canvas directly — the renderer scales it to the
    // same on-screen box as 32x48 (aspect is identical), so hitboxes,
    // portraits and codex are untouched, but the GPU downsamples 3x pixels
    // instead of magnifying 1x pixels: finer detail, smoother shading.
    let out=hd; try{ out=window.Sprites.genderFX(hd,gen); }catch(e){}
    try{ cache.set(ck,out); if(cache.size>700) cache.delete(cache.keys().next().value); }catch(e){}
    return out;
  }
  return prev.call(this,kind,tint,seed,gear,app,gen,ph);
};
window.__bossHD15Loaded = true;
})();
