/* src/sprites/sprite_mistress.js — THE SEVEN MISTRESSES OF SIN (v3: detailed).
 * One bespoke painter per sin (see src/dims/hell/sin.js), all sharing only
 * the helper kit + actor-override boilerplate below. v3 detail pass: every
 * major surface carries 3 tones (base/shadow/rim), speculars, texture
 * (embroidery, veins, warts, knotwork, cracks, dither), jewelry, defined
 * faces (lashes, blush, gloss), hair strands, and a per-sin ground effect
 * (candle-glow, wisps, sheen, slime, petals, fog, embers).
 *   pride    — NO wings. Moonlit goth queen: double-ring halo, tall ridged
 *              horns + circlet, lace-edged high collar, boned corset, layered
 *              gown with fold pairs + hem embroidery, torn veil panels,
 *              candle-glow at her feet. Teal aura.
 *   envy     — wings (veined, torn) + SIX gradient-clawed arms + spiked tail
 *              coils, chitin plates, etched corset, strand-split hair,
 *              shadow wisps. Purple aura.
 *   greed    — ONLY horns. Modern woman: shine-banded hair, lashed eyes +
 *              blush + gloss, layered necklaces + choker + bracelet + ring,
 *              seamed sheen dress, manicured nails, stilettoes. Green aura.
 *   gluttony — tentacles everywhere + kimono: grafted maw-beast, warted wet
 *              flesh with speculars, double tooth rows, glowing gullet,
 *              drool strands, wave-pattern kimono, frayed sleeves, slime pool.
 *              Dark blue aura.
 *   lust     — barely clothed: glossy pink skin, knotwork tattoo sleeve +
 *              thigh piece, lace-trim bikini + strap lines, two gems, shine-
 *              banded hair, blush + gloss lips, drifting petals. Pink aura.
 *   sloth    — gaunt armored sister, upright and hunched: MASSIVE up-swept
 *              ridged horns, spiked pauldron + chain skirt, scarred dragging
 *              forelimb ending in an oversized claw near the ground, red eyes,
 *              hair tendrils, jewel pendant, ground fog. Grey-green aura.
 *   wrath    — golden skull queen: curled ram horns, huge framed wings with
 *              curled tips, long dark mane with fire-gold rims, filigree
 *              ribcage over ember glow, raised palm fireball, skeletal
 *              attendants + skulls, swirling flame ring. Red aura.
 * Auras ALSO shimmer live: Sin.auraShimmer (game.js bossTick hook, calm and
 * hostile alike) rains tinted particles over every standing Mistress.
 * Loaded AFTER sprite_boss_hd16.js, BEFORE the mob redesigns + ink —
 * outermost for these 7 kinds, so the ink pass still rims them.
 */
(function(){
"use strict";
const S = 3;
function PX(g,x,y,w,h,c){ g.fillStyle=c; g.fillRect(x*S,y*S,w*S,h*S); }
function ELL(g,cx,cy,rx,ry,c){ g.fillStyle=c; g.beginPath(); g.ellipse(cx*S,cy*S,Math.max(rx*S,0.1),Math.max(ry*S,0.1),0,0,7); g.fill(); }
function STROKE(g,pts,w,c){ g.strokeStyle=c; g.lineWidth=Math.max(w*S,0.75); g.lineCap="round"; g.lineJoin="round"; g.beginPath(); g.moveTo(pts[0][0]*S,pts[0][1]*S); for(let i=1;i<pts.length;i++) g.lineTo(pts[i][0]*S,pts[i][1]*S); g.stroke(); }
function QSTROKE(g,x0,y0,cx,cy,x1,y1,w,c){ g.strokeStyle=c; g.lineWidth=Math.max(w*S,0.75); g.lineCap="round"; g.beginPath(); g.moveTo(x0*S,y0*S); g.quadraticCurveTo(cx*S,cy*S,x1*S,y1*S); g.stroke(); }
function RIBBON(g,pts,ws,c){
  const n=pts.length; if(n<2) return;
  const L=[],R=[];
  for(let i=0;i<n;i++){
    const p=pts[i];
    const a=pts[Math.max(0,i-1)], b=pts[Math.min(n-1,i+1)];
    let dx=b[0]-a[0], dy=b[1]-a[1]; const m=Math.hypot(dx,dy)||1; dx/=m; dy/=m;
    const hw=ws[i]/2;
    L.push([p[0]-dy*hw, p[1]+dx*hw]); R.push([p[0]+dy*hw, p[1]-dx*hw]);
  }
  g.fillStyle=c; g.beginPath();
  g.moveTo(L[0][0]*S,L[0][1]*S);
  for(let i=1;i<n;i++) g.lineTo(L[i][0]*S,L[i][1]*S);
  for(let i=n-1;i>=0;i--) g.lineTo(R[i][0]*S,R[i][1]*S);
  g.closePath(); g.fill();
}
function GEM(g,cx,cy,r,c){ ELL(g,cx,cy,r,r*1.25,c); ELL(g,cx-r*0.25,cy-r*0.3,r*0.35,r*0.4,"#fff"); }
function P_of(ph){ try{ return window.Anim.normP(ph); }catch(e){ return {f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; } }
function A_of(P){ try{
  const a=window.Anim.limb(P), k=(P.atk||P.hurt)?1.7:1.5, o={};
  for(const key in a) o[key]=a[key]*k;
  return o;
}catch(e){ return {lx:0,rx:0,ld:0,rd:0,lax:0,rax:0,la:0,ra:0,hx:0}; } }
function Hb_of(P){ try{ return window.Anim.hbob(P)*2; }catch(e){ return 0; } }
function Wflap(P){ try{ return (window.Anim&&window.Anim.flap?window.Anim.flap(P):0)*1.5; }catch(e){ return 0; } }
function cvHD(){ const c=document.createElement("canvas"); c.width=32*S; c.height=48*S; return c; }
function shade(hex,amt){
  const n=parseInt(String(hex).slice(1),16); if(isNaN(n)) return hex;
  let r=(n>>16)+amt, gg=((n>>8)&255)+amt, b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r)); gg=Math.max(0,Math.min(255,gg)); b=Math.max(0,Math.min(255,b));
  return "#"+((r<<16)|(gg<<8)|b).toString(16).padStart(6,"0");
}
function hexA(hex,a){
  try{
    const n=parseInt(String(hex).slice(1),16);
    const r=(n>>16)&255, gg=(n>>8)&255, b=n&255;
    return "rgba("+r+","+gg+","+b+","+a+")";
  }catch(e){ return hex; }
}
// dithered texture rect (checker of c1/c2 at 1px)
function DITH(g,x,y,w,h,c1,c2){
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) PX(g,x+i,y+j,1,1,((i+j)%2)?c1:c2);
}
// bead chain along points
function CHAIN(g,pts,r,c){
  for(const [cx,cy] of pts){ ELL(g,cx,cy,r,r,c); ELL(g,cx-r*0.3,cy-r*0.3,r*0.35,r*0.35,"#fff"); }
}
// fold pair: shadow line + adjacent light line
function FOLD(g,x0,y0,x1,y1,x2,y2,dk,lt){
  QSTROKE(g,x0,y0,(x0+x2)/2,(y0+y2)/2,x2,y2,0.5,dk);
  QSTROKE(g,x0+0.55,y0,x1+0.55,y1,x2+0.55,y2,0.3,lt);
}
// small 4-point sparkle
function SPARK(g,cx,cy,r,c){
  PX(g,cx-r,cy-0.25,r*2,0.5,c); PX(g,cx-0.25,cy-r,0.5,r*2,c);
  ELL(g,cx,cy,0.3,0.3,"#fff");
}
const AURA = {
  pride:"#35e0d0", envy:"#a04dff", greed:"#3ddc5f", gluttony:"#4a6aff",
  lust:"#ff4da6", sloth:"#b9cfb0", wrath:"#ff3300",
};

/* ==================== PRIDE — moonlit goth queen, NO wings ==================== */
function pPride(g, tint, ph){
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const acc=AURA.pride, skin="#eceff6", skinD="#aeb9cf", skinL="#ffffff";
  const hair="#0a0c16", hairL="#2e3a55", gown="#141624", gownL="#333c5c", gownD="#080a12", deep="#04060c";
  ELL(g,16,45.5,8,1.5,"rgba(0,0,0,0.38)");
  ELL(g,16,26+hb,8.6,12,hexA(acc,0.10));
  // candle-glow warming her hem (the cathedral candles below)
  ELL(g,16,43.5,7.5,1.6,"rgba(255,150,60,0.20)");
  ELL(g,10,43.5,0.9,1.1,"rgba(255,170,70,0.8)"); ELL(g,22,43.5,0.9,1.1,"rgba(255,170,70,0.8)");
  ELL(g,10,42.6,0.4,0.6,"#ffe9a0"); ELL(g,22,42.6,0.4,0.6,"#ffe9a0");
  // moon halo: double ring + inner glow + rim ticks
  ELL(g,16,9+hb,6.4,6.4,hexA(acc,0.30));
  ELL(g,16,9+hb,5.6,5.6,"#dceef6");
  ELL(g,16,9+hb,4.6,4.6,"#101018");
  ELL(g,16,9+hb,5.6,5.6,hexA(acc,0.25));
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2;
    ELL(g,16+Math.cos(a)*5.6,9+hb+Math.sin(a)*5.6,0.32,0.32,"#e8f6f2");
  }
  QSTROKE(g,10.5,9+hb, 10.5,3.5+hb, 16,3.4+hb, 0.5, "#e8f6f2");
  QSTROKE(g,21.5,9+hb, 21.5,3.5+hb, 16,3.4+hb, 0.5, "#e8f6f2");
  // tall ridged horns + circlet
  for(const s of [-1,1]){
    RIBBON(g,[[16+s*1.8,7.5+hb],[16+s*2.2,4.5+hb],[16+s*2.8,1.5+hb]],[1.6,1.2,0.5],deep);
    RIBBON(g,[[16+s*1.8,7.3+hb],[16+s*2.2,4.7+hb]],[0.5,0.35],gownL);
    for(let r2=0;r2<4;r2++) PX(g,16+s*(1.9+r2*0.15)-0.5,6.8-r2*1.3+hb,1,0.4,gownL);
    PX(g,16+s*2.4-0.3,2.4+hb,0.6,0.6,skinL); // horn tip glint
  }
  QSTROKE(g,13.2,6.8+hb, 16,6.3+hb, 18.8,6.8+hb, 0.45, "#8a92a8"); // circlet
  GEM(g,16,6.5+hb,0.55,acc);
  // long hair: mass + shine band + strand lines + moonlit rim
  ELL(g,16,13,5.6,6.4,hair);
  ELL(g,13.2,11,1.6,4.5,hairL); // shine band
  for(const s of [-1,1]){
    RIBBON(g,[[16+s*4.2,10],[16+s*5.2,16],[16+s*4.6,24]],[2.4,2.0,1.4],hair);
    QSTROKE(g,16+s*4.6,11, 16+s*5.2,16, 16+s*4.7,22, 0.28, hairL);
    QSTROKE(g,16+s*6.2,12, 16+s*6.6,18, 16+s*6.2,24, 0.3, skinL); // moonlit rim
    QSTROKE(g,16+s*3,9.5+hb, 16+s*3.6,13+hb, 16+s*2.9,18+hb, 0.9, hair);
    QSTROKE(g,16+s*3,9.8+hb, 16+s*3.5,13+hb, 16+s*2.9,17.5+hb, 0.3, hairL);
  }
  // lace-edged high collar
  PX(g,11.5,16.5,9,4,gown); PX(g,11.5,16.5,9,1,gownL);
  PX(g,11.5,16.5,1,5,gown); PX(g,19.5,16.5,1,5,gown);
  for(let l=0;l<5;l++){ PX(g,12+l*1.8,16.5,0.7,0.7,skinL); } // lace teeth
  PX(g,11.5,20.2,9,0.5,acc); // collar cord
  // face: lashed teal eyes, blush, dark lips with gloss
  ELL(g,16,12.8+hb*0.4,3.1,3.6,skin);
  ELL(g,16,11.4+hb*0.4,2.7,1.2,skinL);
  PX(g,13.7,12.2+hb*0.4,1.7,1.1,acc); PX(g,16.6,12.2+hb*0.4,1.7,1.1,acc);
  PX(g,14.0,12.2+hb*0.4,0.5,1.1,deep); PX(g,16.9,12.2+hb*0.4,0.5,1.1,deep);
  PX(g,13.5,11.9+hb*0.4,2.1,0.4,deep); PX(g,16.4,11.9+hb*0.4,2.1,0.4,deep); // lashes
  PX(g,13.2,13.4+hb*0.4,1,0.6,"rgba(215,120,140,0.6)"); PX(g,17.8,13.4+hb*0.4,1,0.6,"rgba(215,120,140,0.6)"); // blush
  PX(g,15.2,14.5+hb*0.4,1.6,0.6,"#5a1626");
  PX(g,15.5,14.5+hb*0.4,0.6,0.6,"#c96a7a"); // lip gloss
  GEM(g,16,15.8,0.55,acc); // choker gem
  CHAIN(g,[[14.2,15.9],[15.1,16.2],[16.9,16.2],[17.8,15.9]],0.3,"#8a92a8"); // choker
  // long sleeves with cuff lace + pale hands + rings
  for(const s of [-1,1]){
    STROKE(g,[[16+s*3.4,20],[16+s*4.6+A.lax*s,27+A.la]],1.9,gown);
    STROKE(g,[[16+s*3.4,20],[16+s*3.9+A.lax*s,24+A.la]],0.6,gownL); // sleeve sheen
    for(let l=0;l<3;l++) PX(g,16+s*4.6+A.lax*s-1+l*0.8,27.5+A.la,0.7,0.7,skinL); // cuff lace
    ELL(g,16+s*4.8+A.lax*s,28.8+A.la,1.1,1.4,skin);
    ELL(g,16+s*4.4+A.lax*s,28.4+A.la,0.5,0.7,skinL);
    PX(g,16+s*4.8+A.lax*s-0.3,29.3+A.la,0.6,0.6,acc); // ring
  }
  // boned corset bodice over the gown
  g.fillStyle=gown;
  g.beginPath();
  g.moveTo(12.4*S,20*S); g.quadraticCurveTo(16*S,19.2*S,19.6*S,20*S);
  g.lineTo(19*S,27*S); g.quadraticCurveTo(16*S,28*S,13*S,27*S);
  g.closePath(); g.fill();
  for(const bx of [14,16,18]) STROKE(g,[[bx,20.2],[bx,26.8]],0.35,gownL); // boning
  QSTROKE(g,12.6,20.5, 16,19.6, 19.4,20.5, 0.35, acc); // sweetheart trim
  GEM(g,16,22.5,0.8,acc);
  CHAIN(g,[[14,24.5],[16,25.2],[18,24.5]],0.32,acc); // bead swag
  // A-line gown: base + fold pairs + dithered damask + hem embroidery
  g.fillStyle=gown;
  g.beginPath();
  g.moveTo(12*S,27*S);
  g.quadraticCurveTo(16*S,26*S,20*S,27*S);
  g.lineTo(23*S,43*S); g.lineTo(9*S,43*S);
  g.closePath(); g.fill();
  FOLD(g,13,28, 12.4,36, 11.6,42, gownD, gownL);
  FOLD(g,19,28, 19.6,36, 20.4,42, gownD, gownL);
  FOLD(g,16,29, 16,36, 16,42.5, gownD, gownL);
  DITH(g,13,30,2,10,gown,gownL); DITH(g,17,30,2,10,gown,gownL); // damask
  for(let b=0;b<5;b++){ ELL(g,16,29.5+b*2.6,0.42,0.5,acc); }
  for(let e=0;e<7;e++){ PX(g,10.5+e*1.5,41.2,0.7,0.7,gownL); PX(g,10.5+e*1.5,42.1,0.7,0.5,acc); } // hem embroidery
  QSTROKE(g,10,42.6, 16,43.2, 22,42.6, 0.5, gownL);
  PX(g,13.6,41.5,1.2,0.5,"rgba(255,150,60,0.5)"); PX(g,17.2,41.5,1.2,0.5,"rgba(255,150,60,0.5)"); // candle kiss
  for(const s of [-1,1]){ // torn veil side panels
    RIBBON(g,[[16+s*4.4,22],[16+s*6.4,30],[16+s*6.8,40]],[2.2,2.6,3.0],"#0b0d18");
    QSTROKE(g,16+s*5.4,24, 16+s*6.6,31, 16+s*6.9,39, 0.3, gownL);
    for(let n=0;n<3;n++) PX(g,16+s*6.8-0.4,28+n*4,0.8,1.2,"#101018"); // tears
  }
  PX(g,13.5,43,2,1,deep); PX(g,16.5,43,2,1,deep);
}

/* ==================== ENVY — winged six-armed demoness ==================== */
function pEnvy(g, tint, ph){
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P), flap=Wflap(P);
  const acc=AURA.envy;
  const skin="#e2e6f2", skinD="#a2abd0", hair="#0a0c14", hairL="#3a3060";
  const blk="#101320", blkL="#2c2c50", deep="#05070c";
  const corset="#181826", corsetL="#44446a", claw="#5a0f16", clawL="#e06a9a";
  const atk = !!(P.atk||P.hurt), lift = atk?-2.2:0, spread = atk?1.6:0;
  ELL(g,16,45.5,8.5,1.6,"rgba(0,0,0,0.38)");
  ELL(g,16,26+hb,9.2,12.2,hexA(acc,0.12));
  // shadow wisps curling off the ground
  for(const s of [-1,1]){
    QSTROKE(g,16+s*6,44, 16+s*8,42.5, 16+s*9.5,43.5, 0.6, hexA(acc,0.35));
    ELL(g,16+s*9.5,43.5,0.5,0.4,hexA(acc,0.3));
  }
  for(const s of [-1,1]){
    const tipY = 1.0 - Math.abs(flap)*0.9 + hb*0.4;
    const tipX = 16+s*15.5+spread*s;
    g.fillStyle=blk;
    g.beginPath();
    g.moveTo((16+s*5)*S,(15+hb)*S);
    g.quadraticCurveTo((16+s*11)*S,(7+hb)*S,tipX*S,(tipY)*S);
    g.quadraticCurveTo((16+s*16.5+spread*s)*S,(13)*S,(16+s*15.5)*S,(21)*S);
    g.lineTo((16+s*16.2)*S,(26)*S); g.lineTo((16+s*13.6)*S,(26.5)*S);
    g.lineTo((16+s*14.2)*S,(30.5)*S); g.lineTo((16+s*11.6)*S,(30)*S);
    g.lineTo((16+s*11)*S,(33.5)*S); g.lineTo((16+s*8.8)*S,(31)*S);
    g.quadraticCurveTo((16+s*6)*S,(26+hb)*S,(16+s*5)*S,(15+hb)*S);
    g.fill();
    g.fillStyle=blkL;
    g.beginPath();
    g.moveTo((16+s*6)*S,(16+hb)*S);
    g.quadraticCurveTo((16+s*10.5)*S,(9+hb)*S,(16+s*14+spread*s)*S,(tipY+2)*S);
    g.quadraticCurveTo((16+s*14.5)*S,(17)*S,(16+s*12)*S,(24)*S);
    g.quadraticCurveTo((16+s*8)*S,(22+hb)*S,(16+s*6)*S,(16+hb)*S);
    g.fill();
    // membrane veins
    for(let v=0;v<4;v++){
      QSTROKE(g,16+s*6,16+hb+v*2, 16+s*10,13+hb+v*2.6, 16+s*13.5+spread*s*0.5,15+hb+v*2.4, 0.28, deep);
    }
    // torn holes (membrane missing -> dark)
    ELL(g,16+s*10.5,20+hb,0.9,1.2,deep);
    ELL(g,16+s*12.5,24,0.6,0.9,deep);
    for(let f=0;f<3;f++){
      const bx=16+s*(6.5+f*2.4), by=15+hb-f*1.2;
      QSTROKE(g,bx,by, bx+s*2.6,by-4.5, bx+s*(4.0+f*1.0)+spread*s*0.4,tipY+2+f*2.2, 0.85, deep);
      QSTROKE(g,bx,by, bx+s*2.4,by-4.2, bx+s*(3.8+f*1.0)+spread*s*0.4,tipY+2.2+f*2.2, 0.3, hairL);
    }
    for(let c=0;c<3;c++){
      const cxp=16+s*(14.5+c*0.6)+spread*s, cyp=tipY+c*1.1;
      QSTROKE(g,16+s*13.5+spread*s,tipY+1.5, cxp,cyp, cxp+s*1.6,cyp-1.8, 0.8, deep);
      ELL(g,cxp+s*1.6,cyp-1.8,0.5,0.8,blkL);
    }
    QSTROKE(g,16+s*5,15+hb, 16+s*10,8+hb, 16+s*14.5+spread*s,tipY+1, 0.35, shade(acc,-40));
    ELL(g,16+s*13.5,tipY+2.5,0.5,0.5,hexA(acc,0.6)); // rim jewel
  }
  // spiked tail coils with segment bands + barbs
  for(const s of [-1,1]){
    const sway = Math.sin((P.t||0)*1.3 + (s>0?2:0))*0.5;
    RIBBON(g,[[16+s*4.5,30],[16+s*10.5,31.5+sway],[16+s*11.5,36.5],[16+s*7.5,41.5]], [2.4,2.0,1.6,1.0], blk);
    RIBBON(g,[[16+s*4.5,30.2],[16+s*10.3,31.7+sway],[16+s*11.2,36.3]], [1.2,1.0,0.7], blkL);
    for(let sg=0;sg<4;sg++) PX(g,16+s*(6+sg*1.3)-0.4,31.5+sg*2.2+sway*0.4,0.8,0.4,deep); // segments
    for(const [bx,by] of [[10.8,31.6],[11.8,33.8],[11.4,36.4],[9.4,39.2],[7.4,41.2]]){
      const px2=16+s*bx, py2=by+sway*0.4;
      g.fillStyle=deep;
      g.beginPath();
      g.moveTo((px2)*S,(py2)*S); g.lineTo((px2+s*1.7)*S,(py2-0.6)*S); g.lineTo((px2+s*0.5)*S,(py2+1.1)*S);
      g.closePath(); g.fill();
      ELL(g,px2+s*1.2,py2-0.4,0.3,0.3,blkL);
    }
    QSTROKE(g,16+s*7.5,41.5, 16+s*5,43, 16+s*3.2,42+sway, 0.8, blk);
  }
  // legs: chitin thigh plates + tattoo + armored boots with buckles
  for(const s of [-1,1]){
    const lx=s<0?13.4+A.lx:18.6+A.rx, ld=s<0?A.ld:A.rd;
    PX(g,lx-1.3,30+ld,2.6,6,skin);
    PX(g,lx-1.3,30+ld,0.8,6,skinD);
    PX(g,lx-1.3,30+ld,2.6,1,blk); // plate band
    QSTROKE(g,lx-0.9,32+ld, lx+0.6,34+ld, lx-0.8,35+ld, 0.28, "#5a6a86");
    QSTROKE(g,lx+0.8,33+ld, lx-0.4,35+ld, lx+0.7,36.2+ld, 0.28, "#5a6a86");
    PX(g,lx-1.5,36+ld,3,6,deep);
    PX(g,lx-1.5,36+ld,3,1,corsetL);
    PX(g,lx-1.5,38.5+ld,3,0.6,acc); // boot buckle glow
    PX(g,lx-1.5,41+ld,3,1.2,blkL);
    PX(g,lx-1.1,42.2+ld,0.8,0.8,clawL); PX(g,lx+0.3,42.2+ld,0.8,0.8,clawL);
  }
  // gown side panels with fold pairs
  g.fillStyle=blk;
  g.beginPath();
  g.moveTo((11.5)*S,(25)*S);
  g.quadraticCurveTo((10.5)*S,(33)*S,(9.5)*S,(42)*S);
  g.lineTo((13)*S,(42)*S); g.quadraticCurveTo((13.5)*S,(34)*S,(14)*S,(26)*S);
  g.closePath(); g.fill();
  g.beginPath();
  g.moveTo((20.5)*S,(25)*S);
  g.quadraticCurveTo((21.5)*S,(33)*S,(22.5)*S,(42)*S);
  g.lineTo((19)*S,(42)*S); g.quadraticCurveTo((18.5)*S,(34)*S,(18)*S,(26)*S);
  g.closePath(); g.fill();
  FOLD(g,11,28, 10.4,35, 10,41, deep, blkL);
  FOLD(g,21,28, 21.6,35, 22,41, deep, blkL);
  PX(g,15,25,2,17,corset);
  for(let b=0;b<5;b++){ PX(g,15.3,26.5+b*3.2,1.4,1.8,"#2c2c44"); PX(g,15.3,26.5+b*3.2,1.4,0.5,"#6a6a9a"); }
  PX(g,14.6,25,2.8,1,acc);
  DITH(g,15.3,27,1.4,12,corset,corsetL); // boned texture
  for(const hx of [9.8,11.4,20.6,22.2]){
    g.fillStyle=deep;
    g.beginPath(); g.moveTo(hx*S,42*S); g.lineTo((hx+0.9)*S,42*S); g.lineTo((hx+0.45)*S,44*S); g.closePath(); g.fill();
  }
  // torso: skin + etched corset
  ELL(g,16,22,4.6,4.6,skin);
  ELL(g,16,21.2,3.4,2.2,"#f4f6fc");
  PX(g,12.5,20.5,7,1.6,skinD);
  g.fillStyle=corset;
  g.beginPath();
  g.moveTo(12*S,22.5*S);
  g.quadraticCurveTo(16*S,21*S,20*S,22.5*S);
  g.lineTo(19*S,29*S); g.quadraticCurveTo(16*S,30*S,13*S,29*S);
  g.closePath(); g.fill();
  QSTROKE(g,13,24, 14.5,25.5, 13.2,27.5, 0.3, corsetL);
  QSTROKE(g,19,24, 17.5,25.5, 18.8,27.5, 0.3, corsetL);
  QSTROKE(g,14.5,23.5, 16,24.5, 17.5,23.5, 0.3, shade(acc,-30));
  QSTROKE(g,13.4,26.2, 16,27.2, 18.6,26.2, 0.28, corsetL); // etch swirl
  ELL(g,13.6,25.4,0.35,0.35,acc); ELL(g,18.4,25.4,0.35,0.35,acc); // etch dots
  for(let l=0;l<4;l++){ PX(g,15.4,23.6+l*1.4,1.2,0.5,acc); }
  GEM(g,16,21.6,0.9,acc);
  SPARK(g,16,19.8,0.7,acc);
  PX(g,12,22.4,1,4,hair); PX(g,19,22.4,1,4,hair);
  // chitin shoulder plates
  for(const s of [-1,1]){
    ELL(g,16+s*3.6,19.5,1.6,1.2,deep);
    ELL(g,16+s*3.6,19.2,1.1,0.7,blkL);
  }
  // SIX arms with gradient claws
  const armSets=[{y:19,out:7.5,up:-3.5+lift},{y:22,out:8.5,up:-0.5},{y:25,out:6.5,up:2.0}];
  for(const s of [-1,1]){
    armSets.forEach((a,i)=>{
      const sx=16+s*3.2, sy=a.y+hb*0.5;
      const ex=16+s*a.out, ey=sy+a.up;
      const hx2=16+s*(a.out+2.2), hy2=ey+(i===0?-1.8:1.4);
      STROKE(g,[[sx,sy],[ex,ey]],1.7,blk);
      STROKE(g,[[sx,sy],[ex,ey]],0.6,blkL);
      STROKE(g,[[ex,ey],[hx2,hy2]],1.2,skin);
      ELL(g,ex,ey,0.5,0.5,skinD); // elbow knuckle
      for(let c=0;c<3;c++){
        const spread2=(c-1)*1.0;
        const cy2=hy2+(i===0?-3.4:3.4);
        QSTROKE(g,hx2,hy2, hx2+s*1.0+spread2*0.4,hy2+(i===0?-2.0:1.8), hx2+s*2.0+spread2*0.5,cy2, 0.55, c===1?clawL:claw);
        ELL(g,hx2+s*2.0+spread2*0.5,cy2,0.32,0.32,"#ff8aa8"); // claw tip light
      }
      ELL(g,hx2+s*0.8,hy2+(i===0?-2.2:2.2),0.4,0.4,acc);
    });
  }
  PX(g,14.8,17.5,2.4,3,skin);
  PX(g,14.8,17.5,0.7,3,skinD);
  // hair mass + split strands + shine
  ELL(g,16,12,6.4,6.0,hair);
  ELL(g,16,10.5,5.2,4.2,hair);
  ELL(g,13.6,9,1.8,3,hairL);
  for(const s of [-1,1]){
    RIBBON(g,[[16+s*4.5,10],[16+s*5.5,15],[16+s*4.8,20+hb*0.5]],[2.2,1.8,1.2],hair);
    QSTROKE(g,16+s*4.7,10.5, 16+s*5.4,15, 16+s*4.9,19.5, 0.28, hairL);
    RIBBON(g,[[16+s*4.5,10.5],[16+s*5.2,14.5]],[0.8,0.6],hairL);
  }
  ELL(g,16,12.6+hb*0.5,3.3,3.9,skin);
  ELL(g,16,11.2+hb*0.5,2.8,1.4,"#f4f6fc");
  // glowing eyes with lashes
  if(atk){ ELL(g,14.4,12.6+hb*0.5,1.7,1.2,hexA(acc,0.55)); ELL(g,17.6,12.6+hb*0.5,1.7,1.2,hexA(acc,0.55)); }
  PX(g,13.6,12.2+hb*0.5,1.6,1.1,acc); PX(g,16.8,12.2+hb*0.5,1.6,1.1,acc);
  PX(g,13.9,12.2+hb*0.5,0.5,1.1,"#0a0a0c"); PX(g,17.1,12.2+hb*0.5,0.5,1.1,"#0a0a0c");
  PX(g,13.4,11.9+hb*0.5,2,0.4,deep); PX(g,16.6,11.9+hb*0.5,2,0.4,deep);
  PX(g,13.4,13.4+hb*0.5,0.9,0.5,"rgba(190,120,150,0.55)"); PX(g,17.7,13.4+hb*0.5,0.9,0.5,"rgba(190,120,150,0.55)");
  PX(g,15.2,14.6+hb*0.5,1.6,0.6,"#6a1a34");
  PX(g,15.5,14.6+hb*0.5,0.6,0.6,"#e08aa0");
  GEM(g,16,10.3+hb*0.5,0.45,acc);
  CHAIN(g,[[14.6,15.9],[16,16.3],[17.4,15.9]],0.28,"#6a6a8a"); // choker
  for(const s of [-1,1]){
    QSTROKE(g,16+s*3.1,9+hb*0.5, 16+s*3.8,13+hb*0.5, 16+s*3.0,17.5+hb*0.5, 0.9, hair);
    QSTROKE(g,16+s*3.1,9.5+hb*0.5, 16+s*3.6,13+hb*0.5, 16+s*3.0,17+hb*0.5, 0.3, hairL);
  }
  // ridged ram horns with glints
  for(const s of [-1,1]){
    QSTROKE(g,16+s*2.2,8+hb*0.5, 16+s*5.2,4.5+hb*0.5, 16+s*5.8,1.8+hb*0.5, 1.7, "#0c0e16");
    QSTROKE(g,16+s*2.2,8+hb*0.5, 16+s*5.0,4.8+hb*0.5, 16+s*5.6,2.2+hb*0.5, 0.6, "#3a3450");
    for(let r2=0;r2<4;r2++){
      const t2=r2/3, hx3=16+s*(2.2+3.2*t2), hy3=8-5.4*t2+hb*0.5;
      PX(g,hx3-0.6,hy3-0.3,1.2,0.5,"#3a3450");
    }
    PX(g,16+s*5.4,2.0+hb*0.5,0.5,0.5,"#cfc4f2");
    QSTROKE(g,16+s*5.8,1.8+hb*0.5, 16+s*4.6,1.2+hb*0.5, 16+s*3.6,2.2+hb*0.5, 0.8, "#0c0e16");
    PX(g,16+s*3.4,13.5+hb*0.5,0.9,1.6,"#0c0e16");
  }
  if(atk){ ELL(g,16,7+hb*0.5,6.5,4.5,hexA(acc,0.16)); }
}

/* ==================== GREED — modern woman, ONLY horns ==================== */
function pGreed(g, tint, ph){
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const acc=AURA.greed, skin="#eec09a", skinD="#b57e5a", skinL="#ffe2c4";
  const hair="#14141c", hairL="#3d3d55", dress="#0e0e14", dressL="#3a3a4e", deep="#05070c";
  ELL(g,16,45.5,7.5,1.5,"rgba(0,0,0,0.35)");
  ELL(g,16,26+hb,8.2,12,hexA(acc,0.12));
  // polished floor sheen (penthouse marble)
  ELL(g,16,44.5,9,1.1,"rgba(200,200,220,0.10)");
  // small swept horns — the ONLY inhuman trait
  for(const s of [-1,1]){
    QSTROKE(g,16+s*2.6,6.5+hb, 16+s*4.4,4.2+hb, 16+s*5.6,2.0+hb, 1.1, deep);
    QSTROKE(g,16+s*2.6,6.5+hb, 16+s*4.2,4.4+hb, 16+s*5.2,2.6+hb, 0.4, "#3a3a48");
    ELL(g,16+s*5.6,2.0+hb,0.3,0.4,"#cfc4d8");
  }
  // sleek hair with shine band + loose strands
  ELL(g,16,11,5.8,5.6,hair);
  ELL(g,13.8,9.5,2.0,3.6,hairL);
  for(const s of [-1,1]){
    RIBBON(g,[[16+s*4.4,8],[16+s*5.4,14],[16+s*5.0,22]],[2.6,2.4,1.8],hair);
    QSTROKE(g,16+s*4.8,9, 16+s*5.4,15, 16+s*5.0,21, 0.28, hairL);
    RIBBON(g,[[16+s*5.6,12],[16+s*5.0,16]],[0.7,0.5],"#3d3d55");
    QSTROKE(g,16+s*3.4,8+hb, 16+s*4.0,13+hb, 16+s*3.2,18+hb, 0.7, hair); // face-framing lock
  }
  // composed face: lashed green eyes, blush, gloss lips
  ELL(g,16,11.6+hb*0.4,3.1,3.7,skin);
  ELL(g,16,10.4+hb*0.4,2.6,1.3,skinL);
  PX(g,13.9,11.2+hb*0.4,1.5,1.1,acc); PX(g,16.6,11.2+hb*0.4,1.5,1.1,acc);
  PX(g,14.2,11.2+hb*0.4,0.5,1.1,deep); PX(g,16.9,11.2+hb*0.4,0.5,1.1,deep);
  PX(g,13.7,10.9+hb*0.4,1.9,0.4,deep); PX(g,16.4,10.9+hb*0.4,1.9,0.4,deep); // liner
  QSTROKE(g,13.9,10.6+hb*0.4, 14.6,10.3+hb*0.4, 15.4,10.6+hb*0.4, 0.25, deep); // brows
  QSTROKE(g,16.6,10.6+hb*0.4, 17.4,10.3+hb*0.4, 18.1,10.6+hb*0.4, 0.25, deep);
  PX(g,13.3,12.6+hb*0.4,1,0.6,"rgba(220,120,120,0.55)"); PX(g,17.7,12.6+hb*0.4,1,0.6,"rgba(220,120,120,0.55)");
  PX(g,15.3,13.6+hb*0.4,1.4,0.5,"#8a2432");
  PX(g,15.6,13.6+hb*0.4,0.6,0.5,"#f08a9a"); // gloss
  for(const s of [-1,1]){
    PX(g,16+s*3.6,12.2+hb*0.4,0.5,1.8,"#d01a3a"); // earrings
    ELL(g,16+s*3.6,14.1+hb*0.4,0.35,0.35,"#ff8aa0");
  }
  // layered necklaces + lace choker
  CHAIN(g,[[14.6,15.6],[16,16.2],[17.4,15.6]],0.3,"#8a8a9a");
  GEM(g,16,16.4,0.45,"#d01a3a");
  for(let l=0;l<4;l++) PX(g,13.2+l*1.7,15.0,0.9,0.5,"#1c1c26"); // choker lace
  // bare arms with sheen + tattoo sleeve + jewelry
  for(const s of [-1,1]){
    const bend=(s<0)?1.6:-0.6;
    STROKE(g,[[16+s*3.4,18],[16+s*5.2,23],[16+s*4.2+bend,28+A.la]],1.5,skin);
    STROKE(g,[[16+s*3.4,18],[16+s*4.6,21]],0.5,skinL); // shoulder sheen
    ELL(g,16+s*(4.2+bend),28.5+A.la,1,1.3,skin);
    ELL(g,16+s*(4.2+bend)-0.3,28.2+A.la,0.4,0.6,skinL);
    for(let n=0;n<3;n++) PX(g,16+s*4.2+bend-0.4+n*0.4,29.4+A.la,0.35,0.5,"#c93b5a"); // nails
    if(s<0){
      QSTROKE(g,16+s*4.6,20, 16+s*5.4,23, 16+s*4.8,26, 0.3, "#3a2a3a");
      QSTROKE(g,16+s*4.2,21.5, 16+s*5.0,24, 16+s*4.6,26.5, 0.3, "#3a2a3a");
      ELL(g,16+s*5.0,22.5,0.4,0.4,"#3a2a3a");
    } else {
      QSTROKE(g,16+s*4.4,24, 16+s*5.0,25, 16+s*4.6,26, 0.35, "#c9a24a"); // bracelet
      ELL(g,16+s*4.6,26.2,0.35,0.35,acc);
      PX(g,16+s*4.0,27.6+A.la,0.6,0.6,"#c9a24a"); // ring
    }
  }
  // cocktail dress: straps + seamed sheen bodice + flared skirt
  PX(g,13.4,17.5,0.8,2.5,dress); PX(g,17.8,17.5,0.8,2.5,dress);
  g.fillStyle=dress;
  g.beginPath();
  g.moveTo(12.5*S,20*S); g.quadraticCurveTo(16*S,19*S,19.5*S,20*S);
  g.lineTo(19*S,30*S); g.lineTo(13*S,30*S);
  g.closePath(); g.fill();
  STROKE(g,[[13.2,20.5],[13.2,29.5]],0.4,dressL); STROKE(g,[[18.8,20.5],[18.8,29.5]],0.4,dressL); // seams
  ELL(g,14.2,23,1.2,3.4,"rgba(255,255,255,0.10)"); // satin sheen
  QSTROKE(g,13,22, 16,23, 19,22, 0.4, dressL);
  GEM(g,16,20.5,0.55,acc);
  CHAIN(g,[[14.2,22.5],[16,23.2],[17.8,22.5]],0.28,acc);
  g.fillStyle=dress;
  g.beginPath();
  g.moveTo(13*S,30*S); g.lineTo(19*S,30*S);
  g.lineTo(20.5*S,35*S); g.lineTo(11.5*S,35*S);
  g.closePath(); g.fill();
  FOLD(g,13.5,31, 13,33, 12.6,34.6, "#05060c", dressL);
  FOLD(g,18.5,31, 19,33, 19.4,34.6, "#05060c", dressL);
  PX(g,11.5,34.4,9,0.6,"#d01a3a");
  DITH(g,13,31,1.6,2.6,dress,dressL);
  // bare legs with sheen + stilettos
  for(const s of [-1,1]){
    const lx=s<0?13.8+A.lx:18.2+A.rx, ld=s<0?A.ld:A.rd;
    PX(g,lx-1.1,35+ld,2.2,7,skin);
    PX(g,lx-1.1,35+ld,0.7,7,skinD);
    PX(g,lx-0.7,35.5+ld,0.5,6,skinL); // leg sheen
    PX(g,lx-1.3,42+ld,2.6,1,deep);
    PX(g,lx-1.3,42+ld,2.6,0.4,"#d01a3a"); // red sole
    PX(g,lx+0.6,42.8+ld,0.7,1.2,deep);
  }
}

/* ============ GLUTTONY — tentacled maw-beast in a kimono ============ */
function pGluttony(g, tint, ph){
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const acc=AURA.gluttony;
  const flesh="#9890b0", fleshD="#57506e", fleshL="#c9c2e8";
  const robe="#1e2440", robeL="#4a5a96", deep="#0a0c18";
  const atk = !!(P.atk||P.hurt), gape = atk?1.6:0;
  ELL(g,16,45.5,10,1.8,"rgba(0,0,0,0.4)");
  ELL(g,16,26+hb,10,12.5,hexA(acc,0.14));
  // slime pool sheen under her bulk
  ELL(g,16,43.5,8.6,1.6,"rgba(90,110,255,0.16)");
  ELL(g,11,43.2,1.6,0.5,"rgba(200,210,255,0.35)"); ELL(g,21,43.8,1.2,0.4,"rgba(200,210,255,0.3)");
  // wild pale mane with strand splits
  for(let i=0;i<7;i++){
    const a=Math.PI*(0.15+i*0.117);
    QSTROKE(g,16,12+hb, 16+Math.cos(a)*7,5+Math.sin(a)*6+hb, 16+Math.cos(a)*9,Math.sin(a)*9+hb, 1.1, "#c9c2e8");
    QSTROKE(g,16,12+hb, 16+Math.cos(a)*5.5,6+Math.sin(a)*5+hb, 16+Math.cos(a)*7.5,Math.sin(a)*7.5+hb, 0.35, "#7a7298");
  }
  // thick neck mass grafting the head onto the bulk
  ELL(g,16,15.5+hb,4.4,3.6,flesh);
  ELL(g,16,14.5+hb,3.6,2.4,fleshD);
  // warted skin texture on the neck
  for(const [wx,wy] of [[13.5,14.5],[18.5,14.8],[14.8,16.5],[17.5,16.2]]){ ELL(g,wx,wy+hb*0.3,0.32,0.32,fleshD); }
  ELL(g,16,12+hb,4.4,4.0,flesh);
  ELL(g,14.5,10.8+hb,1.8,1.2,fleshL); // brow shine
  // small hungry eyes with glow
  if(atk){ ELL(g,14.3,11.4+hb,1.5,1.1,hexA(acc,0.5)); ELL(g,17.7,11.4+hb,1.5,1.1,hexA(acc,0.5)); }
  PX(g,13.6,11+hb,1.4,1.2,acc); PX(g,17.0,11+hb,1.4,1.2,acc);
  PX(g,13.9,11.2+hb,0.5,0.8,deep); PX(g,17.3,11.2+hb,0.5,0.8,deep);
  PX(g,13.4,10.7+hb,1.8,0.4,deep); PX(g,16.8,10.7+hb,1.8,0.4,deep); // heavy brow
  // wet speculars on cheeks
  ELL(g,13.2,13+hb,0.5,0.7,"rgba(255,255,255,0.5)"); ELL(g,18.8,13.2+hb,0.4,0.6,"rgba(255,255,255,0.45)");
  // bulky crouching body with wart texture + wet shine
  ELL(g,16,30,8.8,9,flesh);
  ELL(g,13,26,3,5,fleshL);
  for(const [wx,wy] of [[11,27],[20.5,28],[12.5,33],[19,33.5],[15,36],[21,25.5]]){ ELL(g,wx,wy,0.4,0.4,fleshD); }
  ELL(g,12.2,28.5,0.6,1.0,"rgba(255,255,255,0.35)"); // flank shine
  ELL(g,16,28,7.4,6.6,robe);
  // kimono wave pattern (seigaiha arcs)
  for(let r2=0;r2<3;r2++){
    QSTROKE(g,12.5,25+r2*2, 16,26.5+r2*2, 19.5,25+r2*2, 0.3, robeL);
    QSTROKE(g,12.5,25.6+r2*2, 16,27.1+r2*2, 19.5,25.6+r2*2, 0.25, shade(acc,-20));
  }
  QSTROKE(g,11,23, 16,28, 21,23, 1.0, robeL);
  QSTROKE(g,11,23, 13,25.5, 12,28, 0.4, "#7a8ac9"); // collar sheen
  QSTROKE(g,21,23, 16,29, 11,25, 0.8, deep);
  PX(g,10.5,30.5,11,2.6,"#6a1a3a");
  PX(g,10.5,30.5,11,0.7,"#c95a7a");
  DITH(g,11,31,3,1.4,"#6a1a3a","#8a2a4a"); // obi weave
  GEM(g,16,31.8,0.7,acc);
  // THE MAW: wide gape, double tooth rows, glowing gullet, drool
  ELL(g,16,26.5+gape*0.5,3.8,4.6+gape,"#0c0408");
  ELL(g,16,26.5+gape*0.5,2.9,3.8+gape,"#3a0a18");
  for(let t2=0;t2<5;t2++){
    PX(g,13.4+t2*1.1,22.6+gape*0.3,0.7,1.2,"#efe8dc");
    PX(g,13.4+t2*1.1,22.6+gape*0.3,0.7,0.4,"#fff");
    PX(g,13.6+t2*1.1,29.6+gape*0.9,0.7,1.1,"#b8aca0");
  }
  ELL(g,16,28.5+gape,1.5,1.2,acc);
  ELL(g,16,28.5+gape,0.7,0.6,"#fff");
  if(atk){ ELL(g,16,27+gape,4.4,5.2,hexA(acc,0.25)); }
  QSTROKE(g,14.2,30.5+gape, 13.9,33+gape, 13.5,35+gape, 0.4, "#9adcff");
  ELL(g,13.5,35.2+gape,0.4,0.5,"#9adcff");
  QSTROKE(g,17.8,30.5+gape, 18.1,32.5+gape, 18.3,34+gape, 0.3, "#9adcff"); // second drool
  // stubby arms with claws
  for(const s of [-1,1]){
    STROKE(g,[[16+s*7.5,26],[16+s*9.0,30+A.la]],1.6,flesh);
    STROKE(g,[[16+s*7.5,26],[16+s*8.6,29+A.la]],0.5,fleshL);
    ELL(g,16+s*9.2,31+A.la,1.2,1.2,fleshD);
    for(let c=0;c<2;c++) QSTROKE(g,16+s*9.2,31.5+A.la, 16+s*(9.8+c*0.5),33+A.la, 16+s*(10+c*0.5),34+A.la, 0.35, "#d8d0e8");
  }
  // wide frayed kimono sleeves
  for(const s of [-1,1]){
    PX(g,16+s*7.0-2,22.5,4,7,robe);
    PX(g,16+s*7.0-2,22.5,4,1,robeL);
    for(let f=0;f<3;f++) PX(g,16+s*7.0-2+f*1.3,28.9,0.7,1.2,robe); // fray
    PX(g,16+s*7.0-2,28.5,4,1.0,robeL);
  }
  ELL(g,16,39,9.5,3.4,robe);
  ELL(g,16,38.4,7.5,2.2,robeL);
  FOLD(g,12,38, 11.5,40, 11,41.5, deep, robeL);
  FOLD(g,20,38, 20.5,40, 21,41.5, deep, robeL);
  // TENTACLE ring with segment rings + glowing tips
  const n=8;
  for(let i=0;i<n;i++){
    const a2=Math.PI*(0.08+i*(0.84/n)) + Math.sin((P.t||0)*2+i)*0.05;
    const bx=16+Math.cos(a2)*7, by=28+Math.sin(a2)*8+hb*0.3;
    const tx=16+Math.cos(a2)*11.5, ty=28+Math.sin(a2)*12;
    QSTROKE(g,bx,by, (bx+tx)/2+Math.sin((P.t||0)*3+i)*0.8,(by+ty)/2, tx,ty, 0.8, fleshD);
    QSTROKE(g,bx,by, (bx+tx)/2,(by+ty)/2, (bx+tx*2)/3,(by+ty*2)/3, 0.35, fleshL); // wet ridge
    ELL(g,(bx+tx)/2,(by+ty)/2,0.3,0.3,fleshD); // segment ring
    ELL(g,tx,ty,0.55,0.55,acc);
    ELL(g,tx,ty,0.25,0.25,"#fff");
  }
}

/* ==================== LUST — pink pinup, barely clothed ==================== */
function pLust(g, tint, ph){
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const acc=AURA.lust, skin="#f4c2d4", skinD="#cf7f9e", skinL="#ffe8f2", skinS="#c05a80";
  const hair="#1c0f1e", hairL="#5a2a4a", cloth="#14141c", clothL="#4a4a5c", deep="#05070c";
  ELL(g,16,45.5,7.5,1.5,"rgba(0,0,0,0.35)");
  ELL(g,16,26+hb,8.4,12,hexA(acc,0.14));
  // drifting petals
  for(const [px2,py2,pp] of [[7,12,0.5],[25,18,0.4],[9,32,0.45],[23,36,0.5],[12,6,0.35]]){
    const drift = Math.sin((P.t||0)*1.2+px2)*1.2;
    ELL(g,px2+drift,py2,pp,pp*0.7,"rgba(255,150,190,0.7)");
    ELL(g,px2+drift,py2,pp*0.4,pp*0.3,"#fff");
  }
  // curved horns with glints
  for(const s of [-1,1]){
    QSTROKE(g,16+s*2.4,7.5+hb, 16+s*4.6,5.0+hb, 16+s*4.2,2.2+hb, 1.5, deep);
    QSTROKE(g,16+s*2.4,7.5+hb, 16+s*4.4,5.2+hb, 16+s*4.0,2.6+hb, 0.5, "#5a2a44");
    ELL(g,16+s*4.2,2.2+hb,0.4,0.5,"#ffd0e0");
    for(let r2=0;r2<2;r2++) PX(g,16+s*(2.8+r2*0.8)-0.4,6.4-r2*1.4+hb,0.8,0.4,"#5a2a44");
  }
  // voluminous hair with shine + strands + pink tips
  ELL(g,16,11,5.6,5.8,hair);
  ELL(g,13.8,9.5,2.2,3.8,hairL);
  for(const s of [-1,1]){
    RIBBON(g,[[16+s*4.2,9],[16+s*5.4,15],[16+s*4.6,23]],[2.4,2.2,1.6],hair);
    QSTROKE(g,16+s*4.6,10, 16+s*5.3,15, 16+s*4.7,21, 0.28, hairL);
    QSTROKE(g,16+s*4.1,10.5, 16+s*4.9,15.5, 16+s*4.4,21.5, 0.22, "#7a3a5c");
    ELL(g,16+s*4.6,23,0.9,1.2,acc);
    ELL(g,16+s*4.6,23,0.4,0.5,"#ffd0e0");
  }
  // face: glowing red eyes, blush, gloss lips, beauty mark
  ELL(g,16,11.8+hb*0.4,3.1,3.6,skin);
  ELL(g,16,10.5+hb*0.4,2.7,1.2,skinL);
  PX(g,13.8,11.3+hb*0.4,1.6,1.2,"#c01a2a"); PX(g,16.6,11.3+hb*0.4,1.6,1.2,"#c01a2a");
  ELL(g,14.2,11.0+hb*0.4,0.5,0.4,"#fff"); ELL(g,17.0,11.0+hb*0.4,0.5,0.4,"#fff"); // catchlights
  PX(g,14.1,11.3+hb*0.4,0.5,1.2,deep); PX(g,16.9,11.3+hb*0.4,0.5,1.2,deep);
  PX(g,13.6,11.0+hb*0.4,2,0.4,deep); PX(g,16.4,11.0+hb*0.4,2,0.4,deep); // liner
  PX(g,13.2,12.6+hb*0.4,1.1,0.7,"rgba(255,120,160,0.6)"); PX(g,17.7,12.6+hb*0.4,1.1,0.7,"rgba(255,120,160,0.6)");
  PX(g,15.1,13.8+hb*0.4,1.8,0.8,"#c01a4a");
  PX(g,15.4,13.8+hb*0.4,0.8,0.8,"#ff8ab0"); // gloss
  PX(g,17.9,13.0+hb*0.4,0.35,0.35,"#7a2a3a"); // beauty mark
  GEM(g,12.9,12.4+hb*0.4,0.4,acc); // ear gem
  // neck + choker + bare shoulders with sheen
  PX(g,14.8,15.5,2.4,2.4,skin);
  PX(g,14.8,15.5,0.7,2.4,skinD);
  CHAIN(g,[[14.3,16.2],[16,16.7],[17.7,16.2]],0.32,"#2c2c3a");
  GEM(g,16,16.9,0.5,acc);
  ELL(g,12.6,18.5,1.8,1.4,skin); ELL(g,19.4,18.5,1.8,1.4,skin);
  ELL(g,12.2,18.2,0.9,0.7,skinL); ELL(g,19.0,18.2,0.9,0.7,skinL);
  // bikini top: lace trim + cups with shine + straps + gem
  STROKE(g,[[13,19.5],[12.4,17.8]],0.5,cloth); STROKE(g,[[19,19.5],[19.6,17.8]],0.5,cloth); // straps
  PX(g,12.2,19.5,7.6,3.2,cloth);
  ELL(g,13.6,21,1.9,2.2,cloth); ELL(g,18.4,21,1.9,2.2,cloth);
  ELL(g,13.1,20.2,0.9,1.0,"rgba(255,255,255,0.16)"); ELL(g,17.9,20.2,0.9,1.0,"rgba(255,255,255,0.16)");
  for(let l=0;l<6;l++){ PX(g,12.4+l*1.2,22.4,0.6,0.6,clothL); } // lace scallops
  PX(g,12.2,19.5,7.6,0.7,clothL);
  GEM(g,16,21.2,0.7,acc);
  CHAIN(g,[[13.8,20.2],[16,21.0],[18.2,20.2]],0.25,acc);
  // glossy midriff + navel jewel
  PX(g,13.6,24,4.8,5,skin);
  ELL(g,14.2,25,1.2,2.2,skinL);
  GEM(g,16,26.5,0.45,acc);
  // bikini bottom + curvy hips with gloss
  ELL(g,16,31.5,5.4,3.6,skin);
  ELL(g,12.6,30.2,1.6,2.0,skinL); ELL(g,18.9,33.0,1.4,1.6,skinL);
  PX(g,11.8,29.5,8.4,3.4,cloth);
  PX(g,11.8,29.5,8.4,0.7,clothL);
  QSTROKE(g,11.8,31, 16,32.2, 20.2,31, 0.35, clothL); // leg-line trim
  // knotwork tattoo sleeve (left arm on hip)
  STROKE(g,[[12.4,19],[10.6,24],[12.6,28+A.la]],1.6,skin);
  STROKE(g,[[12.4,19],[11.4,23]],0.5,skinL);
  ELL(g,12.9,28.6+A.la,1.1,1.3,skin);
  for(let k=0;k<3;k++){
    QSTROKE(g,11.8,20.5+k*1.8, 10.9,21.4+k*1.8, 11.8,22.3+k*1.8, 0.3, "#4a1a3a");
    QSTROKE(g,11.0,20.9+k*1.8, 11.9,21.6+k*1.8, 11.0,22.5+k*1.8, 0.3, "#7a2a5c");
  }
  ELL(g,11.3,24,0.45,0.45,"#4a1a3a");
  STROKE(g,[[19.6,19],[21.0,24],[20.2,29+A.ra]],1.6,skin);
  STROKE(g,[[19.6,19],[20.4,23]],0.5,skinL);
  ELL(g,20.2,30+A.ra,1.1,1.3,skin);
  PX(g,19.9,30.6+A.ra,0.7,0.7,"#c93b6a"); // nail
  // long legs + thigh knotwork
  for(const s of [-1,1]){
    const lx=s<0?13.6+A.lx:18.4+A.rx, ld=s<0?A.ld:A.rd;
    PX(g,lx-1.4,34+ld,2.8,8,skin);
    PX(g,lx-1.4,34+ld,0.8,8,skinD);
    PX(g,lx-0.6,35+ld,0.6,6,skinL);
    PX(g,lx-1.6,42+ld,3.2,1,skinD);
  }
  for(let k=0;k<4;k++){
    QSTROKE(g,19.4,35+k*1.6, 18.4,35.8+k*1.6, 19.4,36.6+k*1.6, 0.3, "#4a1a3a");
    QSTROKE(g,18.4,35.4+k*1.6, 19.4,36.0+k*1.6, 18.4,36.8+k*1.6, 0.3, "#7a2a5c");
  }
  // toe gems
  PX(g,13.0,42.4+A.ld,0.5,0.5,acc); PX(g,18.2,42.4+A.rd,0.5,0.5,acc);
  for(const s of [-1,1]){
    QSTROKE(g,16+s*3.1,9+hb*0.4, 16+s*3.6,14+hb*0.4, 16+s*2.8,20+hb*0.4, 1.0, hair);
    QSTROKE(g,16+s*3.1,9.5+hb*0.4, 16+s*3.5,14+hb*0.4, 16+s*2.9,19.5+hb*0.4, 0.3, hairL);
  }
}

/* ============ SLOTH — gaunt horned crawler w/ armor, dragging claw (ref image 1) ============ */
function pSloth(g, tint, ph){
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const acc=AURA.sloth;
  const hide="#a8b09a", hideD="#565d4e", hideL="#d6dcc4", bone="#c9cdb8", deep="#1c1f18";
  const armor="#151a20", armorL="#3d4a5c", armorD="#05070a", chain="#0c0e12", chainL="#2e3540";
  const scar="#a01818", eyeR="#c01a1a";
  ELL(g,16,45.5,9.5,1.6,"rgba(0,0,0,0.42)");
  ELL(g,16,26+hb,9.5,12,hexA(acc,0.12));
  // swamp fog + reflective wet ground
  ELL(g,16,43.8,9,1.2,"rgba(160,180,160,0.14)");
  for(const s of [-1,1]){
    QSTROKE(g,16+s*4,44.5, 16+s*7,43.3+Math.sin((P.t||0)+s)*0.5, 16+s*9.5,44.5, 0.7, "rgba(200,210,190,0.25)");
    ELL(g,16+s*9.5,44.5,0.8,0.4,"rgba(200,210,190,0.2)");
  }
  ELL(g,10,43.4,2.2,0.4,"rgba(200,215,195,0.18)");
  // ---- thin far-side arm (viewer left), hanging behind the torso ----
  STROKE(g,[[12.8+A.lax*0.5,20],[11.4,27+A.la*0.3],[10.8,33+A.la*0.3]],1.2,shade(hide,-18));
  // ---- bent legs, feet planted (chain hem overlaps the thighs) ----
  for(const s of [-1,1]){
    const lx=16+s*2.6+(s<0?A.lx:A.rx), ld=((s<0?A.ld:A.rd)||0);
    STROKE(g,[[lx,34+ld],[lx+s*0.8,38.5+ld],[lx+s*0.4,42.5+ld]],1.9,hide);
    STROKE(g,[[lx,34+ld],[lx+s*0.5,37.5+ld]],0.5,hideL);
    for(let sp2=0;sp2<3;sp2++) PX(g,lx+s*0.5-1.4-sp2*0.2,38.5+ld+sp2*0.9,0.5,0.5,hideD);
    ELL(g,lx+s*0.4,42.8+ld,1.7,0.9,hideD);
    for(let t3=0;t3<3;t3++) PX(g,lx+s*0.4-1.1+t3*0.7,43.1+ld,0.6,0.6,bone);
  }
  // ---- gaunt upright torso: narrow spine column, moss, cracks ----
  RIBBON(g,[[16,17],[16,23],[16,29],[16,34]],[4.6,4.0,3.4,3.0],hide);
  RIBBON(g,[[15.2,17.5],[15.2,24]],1.4,hideD);
  RIBBON(g,[[16.8,17.5],[16.8,24]],1.0,hideL);
  for(let v=0;v<5;v++){ ELL(g,16,19+v*3.2,0.55,0.7,hideD); ELL(g,16,19+v*3.2,0.28,0.35,bone); }
  for(const [mx,my] of [[14.2,22],[17.8,25.5],[14.5,29.5],[17.5,32]]){ ELL(g,mx,my,0.9,0.7,"rgba(90,110,70,0.5)"); DITH(g,mx-0.8,my-0.5,1.6,1,"rgba(90,110,70,0.5)",hide); }
  for(let r2=0;r2<4;r2++){ QSTROKE(g,13.8,21+r2*2.4, 15,21.6+r2*2.4, 16.4,21+r2*2.4, 0.32, hideD); }
  QSTROKE(g,14.2,22, 13.8,28, 14.2,33, 0.3, "#3e4436");
  // ---- ARMORED SHOULDER: dark pauldron + spikes (viewer left) ----
  ELL(g,12.3,18.5,3.2,2.6,armor);
  ELL(g,11.4,17.7,2.0,1.4,armorL);
  ELL(g,11.0,17.3,0.9,0.55,"rgba(200,220,230,0.35)"); // steel sheen
  for(let sp=0;sp<4;sp++){
    const sx=10.2+sp*1.3, sy=16.4-sp*0.4;
    g.fillStyle=armorD;
    g.beginPath(); g.moveTo(sx*S,sy*S); g.lineTo((sx+1.2)*S,(sy-1.6)*S); g.lineTo((sx+0.5)*S,(sy+0.4)*S); g.closePath(); g.fill();
    ELL(g,sx+0.7,sy-0.9,0.25,0.3,armorL);
  }
  PX(g,10.2,19.6,3.0,2.2,armor); // sideFauld plates down the ribs
  PX(g,10.2,19.6,3.0,0.5,armorL);
  PX(g,10.2,21.3,3.0,0.4,armorD);
  // ---- CHAINMAIL skirt over the hips: dark mail, column seams, banded hem ----
  PX(g,11.9,27,8.2,9,chain);
  for(let mc=0;mc<4;mc++) PX(g,12.9+mc*2.0,27,0.45,9,"#1c232c"); // mail columns
  PX(g,11.9,30.5,8.2,0.5,"#1c232c"); // woven band
  PX(g,11.9,34.8,8.2,0.5,chainL); // hem shadow line
  for(let fr=0;fr<6;fr++) PX(g,11.9+fr*1.4,35.6,0.8,1.6,chain); // frayed hem
  ELL(g,13.2,28,0.5,0.5,"rgba(180,200,210,0.25)");
  // ---- bare chest + red jewel pendant on cord ----
  ELL(g,16,21.5,2.6,2.2,hide);
  ELL(g,15.4,20.8,1.1,0.9,hideL);
  QSTROKE(g,14.6,19.6, 16,20.6, 17.4,19.8, 0.25, deep); // cord
  GEM(g,16,22.6,0.5,eyeR);
  // ---- THE dragging forelimb (viewer right): hugely long, scarred, big claw near the ground ----
  STROKE(g,[[19.4,20],[20.8,28],[21.4,36.5]],2.4,hide);
  STROKE(g,[[19.4,20],[20.2,24]],0.7,hideL); // upper sheen
  STROKE(g,[[20.8,28],[21.2,32.5]],0.5,hideD); // tendon shadow
  // vein lines down the forearm
  QSTROKE(g,20.4,27, 21.0,31, 21.3,35, 0.25, "#6a7260");
  QSTROKE(g,19.8,27.5, 20.4,31.5, 20.7,35.2, 0.22, "#6a7260");
  // red scratch sores along the forearm
  for(const [sx2,sy2] of [[20.2,26.5],[20.5,28.2],[20.8,29.8],[21.0,31.4],[21.2,33.0],[21.3,34.6]]){
    PX(g,sx2,sy2,0.55,0.55,scar);
    PX(g,sx2+0.1,sy2,0.25,0.25,"#ff6a6a");
  }
  QSTROKE(g,20.2,26.8, 20.6,29, 20.9,31, 0.2, scar);
  // oversized knuckled hand + long black claws — drawn AFTER the legs so it stays visible
  {
  const gx=21.4, gy=37.6+A.la*0.3;
  ELL(g,gx,gy,2.6,1.9,"#b8bda8");
  ELL(g,gx-0.8,gy-0.6,1.3,1.0,hideL);
  ELL(g,gx,gy+0.4,1.8,0.8,hideD);
  for(let kn=0;kn<4;kn++) ELL(g,gx-1.5+kn*1.0,gy-1.0,0.38,0.38,"#3e4436");
  for(let f=0;f<4;f++){
    const fx=gx-1.7+f*1.15;
    QSTROKE(g,fx,gy+1.0, fx+0.1,gy+2.6, fx-0.1+(f-1.5)*0.2,gy+4.0, 0.85, "#0a0c0a");
    ELL(g,fx-0.1+(f-1.5)*0.2,gy+4.0,0.32,0.4,"#2e3540");
  }
  }
  // ---- drooping head, hung LOW over the chest but facing YOU ----
  const hx=16, hy=13.2+hb*0.4;
  ELL(g,hx,hy,3.0,3.4,hide);
  ELL(g,hx,hy-1.4,2.5,1.3,hideL);
  // sunken sockets + glowing red eyes
  ELL(g,hx-1.25,hy-0.6,1.15,1.05,"#1c1f18"); ELL(g,hx+1.25,hy-0.6,1.15,1.05,"#1c1f18");
  PX(g,hx-2.0,hy-0.7,1.5,1.2,eyeR); PX(g,hx+0.5,hy-0.7,1.5,1.2,eyeR);
  PX(g,hx-1.6,hy-0.7,0.55,1.2,deep); PX(g,hx+0.9,hy-0.7,0.55,1.2,deep);
  ELL(g,hx-1.6,hy-0.9,0.4,0.3,"#fff"); ELL(g,hx+0.9,hy-0.9,0.4,0.3,"#fff");
  PX(g,hx-2.0,hy-1.1,1.9,0.45,hideD); PX(g,hx+0.1,hy-1.1,1.9,0.45,hideD); // heavy lids
  PX(g,hx-0.7,hy+1.8,1.4,0.5,deep); // slack mouth
  // thin dangling hair / tendril strands from the scalp + chin
  QSTROKE(g,hx+2.0,hy-1.2, hx+2.2,hy+3, hx+1.9,hy+7, 0.35, "rgba(210,215,195,0.55)");
  QSTROKE(g,hx-2.0,hy-1.2, hx-2.2,hy+3, hx-1.9,hy+7, 0.3, "rgba(210,215,195,0.45)");
  QSTROKE(g,hx-0.6,hy+2.0, hx-0.7,hy+4.5, hx-0.6,hy+7, 0.28, "rgba(210,215,195,0.4)");
  // ---- HORNS: MASSIVE up-swept ridged horns, symmetric over the shoulders ----
  for(const s of [-1,1]){
    const yb=hy-2.2;
    const edgeX=16+s*9.5, edgeY=6.0+hb*0.2;
    const tipX=16+s*11.4, tipY=3.0+hb*0.2;
    // main beam: thick at the base, sweeping up and out
    QSTROKE(g,hx+s*1.2,yb, hx+s*6.5,yb-2.5, edgeX,edgeY, 2.3, "#241d12");
    QSTROKE(g,edgeX,edgeY, (edgeX+tipX)/2,(edgeY+tipY)/2-0.8, tipX,tipY, 1.3, "#241d12");
    // top ridge highlight along the sweep
    QSTROKE(g,hx+s*1.2,yb-0.5, hx+s*6.5,yb-3.2, edgeX,edgeY-0.5, 0.5, "#6a5c40");
    QSTROKE(g,edgeX,edgeY-0.5, (edgeX+tipX)/2,(edgeY+tipY)/2-1.2, tipX,tipY-0.3, 0.32, "#a89568");
    // segment ridges across the beam (5 bands)
    for(let r2=0;r2<5;r2++){
      const tt=r2/4;
      const rx2=(hx+s*1.2)*(1-tt)+edgeX*tt;
      const ry2=yb*(1-tt)+edgeY*tt-0.2;
      PX(g,rx2-0.6,ry2-0.5,1.2,0.5,hideD);
      PX(g,rx2-0.6,ry2-0.7,1.2,0.25,"#8a7a58");
    }
    PX(g,tipX-0.3,tipY-0.3,0.6,0.6,"#d8ccb0"); // tip glint
    // short brow tine angled up and out over the face
    QSTROKE(g,hx+s*1.2,yb+0.6, hx+s*2.6,yb-0.6, hx+s*3.8,yb-1.8, 1.0, "#241d12");
    QSTROKE(g,hx+s*1.2,yb+0.4, hx+s*2.6,yb-0.8, hx+s*3.6,yb-2.0, 0.32, "#8a7a58");
  }
  // ragged feather stumps peeking past the shoulders
  for(const s of [-1,1]){
    ELL(g,16+s*6.2,21,1.2,2.2,hideD);
    for(let f=0;f<3;f++) ELL(g,16+s*(6.3+f*0.25),21.5+f*1.0,0.45,0.9,armorD);
  }
}

/* ============ WRATH — golden skull queen, flowing mane, attendants, flame ring (ref 2) ============ */
function pWrath(g, tint, ph){
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P), flap=Wflap(P);
  const acc=AURA.wrath, ember="#ff7a1a", gold="#f2c14e", goldL="#ffe9a8", hotw="#fff2d0";
  const skin="#2a120c", skinL="#7a3a22", bone="#e8c85a", boneD="#8a6a28", deep="#0e0503";
  const hair="#0d0908", hairL="#5a2a1a", hairG="#ff9a3d";
  const atk = !!(P.atk||P.hurt);
  ELL(g,16,45.5,9.5,1.6,"rgba(0,0,0,0.42)");
  ELL(g,16,26+hb,10,12.6,hexA(acc,0.16));
  // scorched ground + swirling flame ring around feet
  ELL(g,16,43.5,9,1.5,"rgba(255,60,0,0.25)");
  QSTROKE(g,6,42.5, 10,44.2, 16,43.8, 1.0, acc);
  QSTROKE(g,16,43.8, 22,44.2, 26,42.0, 1.0, ember);
  QSTROKE(g,7,41.5, 12,43.0, 17,42.4, 0.5, gold);
  QSTROKE(g,15,42.4, 20,43.0, 25,41.2, 0.5, gold);
  ELL(g,8,42.2,0.7,0.5,gold); ELL(g,24,41.8,0.6,0.5,ember);
  const et=(P.t||0);
  for(const [ex,ey2,es] of [[8,36,0.4],[24,33,0.5],[11,28,0.35],[21,25,0.4],[16,20,0.3]]){
    const rise=((et*3+ex)%10)/10;
    ELL(g,ex+Math.sin(et*2+ey2)*0.8,ey2-rise*8,es,es, rise>0.7?gold:ember);
  }
  // ---- HUGE framed bat wings with curled tips (ref: wings frame the circle) ----
  for(const s of [-1,1]){
    const tipY=2.2-Math.abs(flap)*1.2+hb*0.4;
    const tipX=16+s*14.6;
    g.fillStyle=deep;
    g.beginPath();
    g.moveTo((16+s*4.5)*S,(16+hb)*S);
    g.quadraticCurveTo((16+s*9)*S,(7+hb)*S,tipX*S,tipY*S);
    g.quadraticCurveTo((tipX+s*1.2)*S,(tipY+1.5)*S,(tipX-s*2.2)*S,(tipY+3.2)*S); // curled tip hook
    g.quadraticCurveTo((16+s*14)*S,(15)*S,(16+s*12.5)*S,(22)*S);
    g.lineTo((16+s*13)*S,(27)*S); g.lineTo((16+s*10.5)*S,(25.5)*S);
    g.lineTo((16+s*9.5)*S,(29)*S); g.lineTo((16+s*7)*S,(26)*S);
    g.quadraticCurveTo((16+s*5)*S,(22+hb)*S,(16+s*4.5)*S,(16+hb)*S);
    g.fill();
    // deep-red inner membrane + glow veins
    g.fillStyle="#3a0a0e";
    g.beginPath();
    g.moveTo((16+s*5.5)*S,(16+hb)*S);
    g.quadraticCurveTo((16+s*9.5)*S,(9+hb)*S,(16+s*12.8)*S,(tipY+3)*S);
    g.quadraticCurveTo((16+s*12.5)*S,(17)*S,(16+s*11)*S,(24)*S);
    g.quadraticCurveTo((16+s*8)*S,(22+hb)*S,(16+s*5.5)*S,(16+hb)*S);
    g.fill();
    for(let v=0;v<3;v++){
      QSTROKE(g,16+s*5.5,16+hb+v*3, 16+s*9,13+hb+v*3.4, 16+s*12.2,16+hb+v*3.2, 0.3, hexA(ember,0.75));
    }
    QSTROKE(g,16+s*4.8,16+hb, 16+s*9,9+hb, 16+s*12.6,tipY+3.2, 0.4, acc); // leading edge ember
    ELL(g,tipX-s*2.2,tipY+3.2,0.45,0.6,gold); // tip claw glint
  }
  // ---- SKELETON ATTENDANTS behind her hips (ref: skeletal courtiers + skulls) ----
  for(const s of [-1,1]){
    const ax=16+s*9.8, ay=32+hb*0.3, ss=s<0?1.0:0.9;
    ELL(g,ax,ay,2.2*ss,3.0*ss,"#1c1008"); // dark socket behind
    ELL(g,ax,ay-3.2*ss,1.5*ss,1.3*ss,bone); // attendant skull
    ELL(g,ax,ay-3.4*ss,1.1*ss,0.6*ss,goldL);
    ELL(g,ax-0.5*ss,ay-3.1*ss,0.4*ss,0.5*ss,deep); ELL(g,ax+0.5*ss,ay-3.1*ss,0.4*ss,0.5*ss,deep);
    PX(g,ax-0.3,ay-2.2*ss,0.6,0.5,boneD);
    for(let r2=0;r2<3;r2++) QSTROKE(g,ax-1.6*ss,ay-1.0*ss+r2*1.1, ax,ay-0.7*ss+r2*1.1, ax+1.6*ss,ay-1.0*ss+r2*1.1, 0.3, bone);
    STROKE(g,[[ax,ay+0.5*ss],[ax,ay+2.6*ss]],0.4,bone);
  }
  // ---- LONG flowing mane: black mass + gold fire rims (ref: huge wavy hair) ----
  ELL(g,16,14+hb*0.4,6.2,7.2,hair);
  for(const s of [-1,1]){
    RIBBON(g,[[16+s*4.0,9],[16+s*7.2,15],[16+s*8.4,22],[16+s*7.6,30],[16+s*5.8,36]],[2.6,2.8,2.6,2.0,1.2],hair);
    QSTROKE(g,16+s*4.2,9.5, 16+s*7.0,15, 16+s*8.0,22, 0.35, hairL);
    QSTROKE(g,16+s*5.0,10, 16+s*7.8,16, 16+s*8.6,24, 0.4, hairG); // fire-lit rim
    QSTROKE(g,16+s*6.6,17, 16+s*7.4,24, 16+s*6.4,31, 0.3, gold); // gold lock light
    RIBBON(g,[[16+s*3.0,10],[16+s*4.6,16],[16+s*4.2,23]],[1.4,1.2,0.9],hair);
    QSTROKE(g,16+s*3.2,10.5, 16+s*4.6,16, 16+s*4.2,22.5, 0.28, hairG);
  }
  // flame tongues licking off the crown (kept small so hair reads dark like ref)
  for(const [dx,w,h] of [[-2.5,1.6,3],[0,2,3.6],[2.5,1.6,3]]){
    g.fillStyle=ember;
    g.beginPath();
    g.moveTo((16+dx-w/2)*S,(9+hb)*S); g.quadraticCurveTo((16+dx)*S,(9-h)*S,(16+dx+w/2)*S,(9+hb)*S); g.fill();
    g.fillStyle=gold;
    g.beginPath();
    g.moveTo((16+dx-w/3)*S,(9+hb)*S); g.quadraticCurveTo((16+dx)*S,(9-h*0.6)*S,(16+dx+w/3)*S,(9+hb)*S); g.fill();
  }
  // ---- BIG ridged ram horns curling around the ears (ref signature) ----
  for(const s of [-1,1]){
    QSTROKE(g,16+s*2.0,8+hb*0.4, 16+s*5.2,4.2+hb*0.4, 16+s*4.6,1.2+hb*0.4, 1.9, "#170c06");
    QSTROKE(g,16+s*2.0,8+hb*0.4, 16+s*4.4,6.8+hb*0.4, 16+s*2.6,6.0+hb*0.4, 1.9, "#170c06"); // lower curl around ear
    QSTROKE(g,16+s*2.0,7.8+hb*0.4, 16+s*5.0,4.4+hb*0.4, 16+s*4.5,1.5+hb*0.4, 0.6, "#5a3418");
    QSTROKE(g,16+s*2.1,7.6+hb*0.4, 16+s*4.0,6.2+hb*0.4, 16+s*2.8,5.8+hb*0.4, 0.5, "#5a3418");
    for(let r2=0;r2<5;r2++){
      const tt=r2/4;
      const rx2=16+s*(2.0+2.6*tt), ry2=8-6.2*tt+hb*0.4;
      PX(g,rx2-0.6,ry2-0.3,1.2,0.5,"#7a4a22");
      PX(g,rx2-0.6,ry2+0.1,1.2,0.25,"#2a1408");
    }
    ELL(g,16+s*4.6,1.2+hb*0.4,0.35,0.4,gold);
    // small secondary tine below ear (ref has little hornlet)
    QSTROKE(g,16+s*2.6,10+hb*0.4, 16+s*3.6,11+hb*0.4, 16+s*4.0,12.2+hb*0.4, 0.7, "#170c06");
  }
  // ---- golden skull face ----
  ELL(g,16,11.8+hb*0.4,3.0,3.4,bone);
  ELL(g,16,10.6+hb*0.4,2.6,1.2,goldL);
  ELL(g,13.9,11.4+hb*0.4,1.7,1.9,deep); ELL(g,18.1,11.4+hb*0.4,1.7,1.9,deep); // big black sockets
  ELL(g,14.3,11.6+hb*0.4,0.8,0.8,acc); ELL(g,17.7,11.6+hb*0.4,0.8,0.8,acc);
  ELL(g,14.3,11.6+hb*0.4,0.35,0.35,hotw); ELL(g,17.7,11.6+hb*0.4,0.35,0.35,hotw);
  if(atk){ ELL(g,14.3,11.6+hb*0.4,1.5,1.2,hexA(ember,0.6)); ELL(g,17.7,11.6+hb*0.4,1.5,1.2,hexA(ember,0.6)); }
  PX(g,15.5,12.6+hb*0.4,1,1.2,deep); // nasal
  for(let t2=0;t2<4;t2++){ PX(g,14.2+t2*0.9,14.2+hb*0.4,0.6,0.9,boneD); PX(g,14.2+t2*0.9,14.2+hb*0.4,0.6,0.3,goldL); }
  QSTROKE(g,14.2,10.8+hb*0.4, 16,10.2+hb*0.4, 17.8,10.8+hb*0.4, 0.3, boneD); // brow crack
  // slender neck rings
  for(let nr=0;nr<3;nr++) QSTROKE(g,14.6,15.2+nr*0.8, 16,15.5+nr*0.8, 17.4,15.2+nr*0.8, 0.3, boneD);
  // ---- torso: golden filigree ribcage over dark flesh + ember heart-glow ----
  ELL(g,16,22,4.8,5,skin);
  ELL(g,16,20.5,3.6,2.4,skinL);
  ELL(g,16,23,3.4,3.8,"rgba(255,60,0,0.28)"); // inner fire shining between ribs
  // ornate breast cups with filigree dots
  for(const s of [-1,1]){
    ELL(g,16+s*1.8,21.6,1.6,1.5,bone);
    ELL(g,16+s*1.6,21.3,0.9,0.8,goldL);
    ELL(g,16+s*1.8,21.6,0.5,0.5,boneD);
    for(const [dx2,dy2] of [[-0.7,-0.6],[0.7,-0.6],[0,0.7]]){ ELL(g,16+s*1.8+dx2,21.6+dy2,0.22,0.22,boneD); }
    QSTROKE(g,16+s*1.8-0.9,21.0, 16+s*1.8,21.6, 16+s*1.8+0.9,21.0, 0.22, goldL);
  }
  for(let r2=0;r2<4;r2++){
    QSTROKE(g,12.4,20.5+r2*1.7, 16,21.5+r2*1.7, 19.6,20.5+r2*1.7, 0.45, bone);
    QSTROKE(g,12.4,20.8+r2*1.7, 16,21.8+r2*1.7, 19.6,20.8+r2*1.7, 0.2, goldL);
  }
  STROKE(g,[[16,19],[16,27]],0.55,bone);
  for(let k=0;k<3;k++){ ELL(g,16,19.8+k*2.4,0.5,0.5,goldL); PX(g,15.7,19.8+k*2.4,0.6,0.6,boneD); }
  GEM(g,16,22.2,0.7,acc);
  CHAIN(g,[[13.6,20.2],[16,21.0],[18.4,20.2]],0.25,gold); // collar swag
  // ---- arms: thin gold-boned, raised RIGHT palm up holding the fireball ----
  // raised arm (viewer left = her right)
  STROKE(g,[[13.0,20],[10.8+A.lax*0.5,17],[9.3+A.lax,13.5+A.la]],1.5,skin);
  STROKE(g,[[13.0,20],[11.2,17.2]],0.5,gold);
  ELL(g,9.3+A.lax,13.2+A.la,1.3,1.1,bone); // open palm
  for(let fn=0;fn<4;fn++){ // long spread fingers cradling flame
    QSTROKE(g,9.3+A.lax-0.8+fn*0.55,12.8+A.la, 8.6+A.lax-1.0+fn*0.6,11.4+A.la, 8.2+A.lax-1.2+fn*0.7,10.2+A.la, 0.35, bone);
  }
  { const fx=8.8+A.lax, fy=9.0+A.la;
    ELL(g,fx,fy,2.9,2.9,hexA(acc,0.30));
    ELL(g,fx,fy,2.1,2.2,hexA(ember,0.85));
    ELL(g,fx,fy,1.3,1.4,gold);
    ELL(g,fx,fy,0.6,0.7,hotw);
    for(let tg=0;tg<5;tg++){ const aa2=tg/5*Math.PI*2+et; ELL(g,fx+Math.cos(aa2)*2.2,fy+Math.sin(aa2)*1.8-0.5,0.35,0.45,ember); }
  }
  // low arm (viewer right) hanging with long claws
  STROKE(g,[[19.0,20],[20.6+A.rax*0.5,24],[21.4+A.rax,28+A.ra]],1.5,skin);
  STROKE(g,[[19.0,20],[20.2,23]],0.5,skinL);
  ELL(g,21.4+A.rax,28.6+A.ra,1.1,1.3,bone);
  for(let c=0;c<3;c++) QSTROKE(g,21.4+A.rax-0.5+c*0.5,29.2+A.ra, 21.6+A.rax-0.6+c*0.6,31+A.ra, 21.6+A.rax-0.6+c*0.6,32.2+A.ra, 0.3, bone);
  // ---- lower body dissolving into flame/smoke ----
  for(const s of [-1,1]){
    const lx=s<0?13.8+A.lx:18.2+A.rx, ld=s<0?A.ld:A.rd;
    PX(g,lx-1.3,30+ld,2.6,8,skin);
    QSTROKE(g,lx-1,32+ld, lx+0.5,34+ld, lx-1,36+ld, 0.35, bone);
    QSTROKE(g,lx+1,33+ld, lx-0.5,35+ld, lx+0.8,37+ld, 0.35, boneD);
    g.fillStyle=acc;
    g.beginPath();
    g.moveTo((lx-1.8)*S,(41+ld)*S); g.quadraticCurveTo((lx-0.8)*S,(37.5+ld)*S,lx*S,(41+ld)*S);
    g.quadraticCurveTo((lx+0.8)*S,(38+ld)*S,(lx+1.8)*S,(41+ld)*S);
    g.lineTo((lx+1.8)*S,(43+ld)*S); g.lineTo((lx-1.8)*S,(43+ld)*S);
    g.closePath(); g.fill();
    g.fillStyle=ember;
    g.beginPath();
    g.moveTo((lx-1)*S,(41.5+ld)*S); g.quadraticCurveTo(lx*S,(39.5+ld)*S,(lx+1)*S,(41.5+ld)*S);
    g.lineTo((lx+1)*S,(43+ld)*S); g.lineTo((lx-1)*S,(43+ld)*S);
    g.closePath(); g.fill();
  }
  // cracked + burning skulls at her feet
  for(const [sx2,sy2,ss] of [[10.2,41,0.9],[21.8,41,1.0],[16,42.6,0.7]]){
    ELL(g,sx2,sy2,1.6*ss,1.4*ss,bone);
    ELL(g,sx2-0.5*ss,sy2-0.3,0.9*ss,0.5*ss,goldL);
    ELL(g,sx2-0.6*ss,sy2-0.1,0.5*ss,0.6*ss,deep); ELL(g,sx2+0.6*ss,sy2-0.1,0.5*ss,0.6*ss,deep);
    ELL(g,sx2,sy2+0.4,0.4*ss,0.3*ss,hexA(acc,0.6));
    PX(g,sx2-0.5*ss,sy2+0.7,1.0*ss,0.5,deep);
  }
}

const D = {
  mistress_pride: pPride, mistress_envy: pEnvy, mistress_greed: pGreed,
  mistress_gluttony: pGluttony, mistress_lust: pLust, mistress_sloth: pSloth,
  mistress_wrath: pWrath,
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="MISTRESS|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
    let hit=null; try{ hit=cache.get(ck); }catch(e){}
    if(hit) return hit;
    const hd=cvHD(); const hg=hd.getContext("2d"); hg.imageSmoothingEnabled=false;
    hg.clearRect(0,0,hd.width,hd.height);
    try{ D[kind](hg,tint||"#fff",P||ph); }catch(e){}
    let out=hd; try{ out=window.Sprites.genderFX(hd,gen); }catch(e){}
    try{ cache.set(ck,out); if(cache.size>700) cache.delete(cache.keys().next().value); }catch(e){}
    return out;
  }
  return prev.call(this,kind,tint,seed,gear,app,gen,ph);
};
window.__mistressLoaded = true;
window.__MISTRESS_AURA = AURA;
})();
