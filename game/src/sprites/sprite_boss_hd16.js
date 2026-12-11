/* src/sprites/sprite_boss_hd16.js — HD REDESIGN v16 (10 bosses).
 * Paints each boss at 3x (96x144, logical 32x48) with curved organic forms,
 * and returns the HD canvas directly. Loaded AFTER sprite_boss_hd14.js,
 * BEFORE sprite_ink_outline.js — outermost for these 10 kinds.
 * Targets: pyre_queen, celestial_messenger, doom_tyrant, infernal_overlord,
 * jotunn_jarl, leviathan, reservoir_leviathan, wraith_sovereign,
 * draugr_king, peter_the_fallen.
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
function P_of(ph){ try{ return window.Anim.normP(ph); }catch(e){ return {f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; } }
function A_of(P){ try{
  const a=window.Anim.limb(P), k=(P.atk||P.hurt)?1.7:1.5, o={};
  for(const key in a) o[key]=a[key]*k;
  return o;
}catch(e){ return {lx:0,rx:0,ld:0,rd:0,lax:0,rax:0,la:0,ra:0,hx:0}; } }
function Hb_of(P){ try{ return window.Anim.hbob(P)*2; }catch(e){ return 0; } }
function Sg(P,i,a){ try{ return window.Anim.seg(P,i,a||1)*1.5; }catch(e){ return 0; } }
function Wflap(P){ try{ return (window.Anim&&window.Anim.flap?window.Anim.flap(P):0)*1.5; }catch(e){ return 0; } }
function Stride(P){
  // Alternating walk cycle for front-view striders. Idle (not moving) returns
  // zeros so the stance matches the old idle pose exactly.
  // f0: passing (L fwd / R back)  f1: L plants, R swings through
  // f2: passing (L back / R fwd)   f3: R plants, L swings through
  if(!P.moving) return {lfx:0,lfy:0,rfx:0,rfy:0,roll:0,plant:0};
  const f=((P.f%4)+4)%4;
  return [
    {lfx:2.2,lfy:0,rfx:-2.2,rfy:0,roll:0.6,plant:0},
    {lfx:0.6,lfy:0,rfx:1.4,rfy:-2.0,roll:-0.4,plant:-1},
    {lfx:-2.2,lfy:0,rfx:2.2,rfy:0,roll:-0.6,plant:0},
    {lfx:-1.4,lfy:-2.0,rfx:-0.6,rfy:0,roll:0.4,plant:1},
  ][f];
}
function LegSeg(g,hx,hy,fx,fy,knee,w,c1,c2){
  // Two-segment leg: fixed hip -> forward knee -> foot. The hip end never
  // moves, so legs can't detach from the torso mid-stride. Returns knee.
  const kx=(hx+fx)/2+knee, ky=(hy+fy)/2+0.4;
  STROKE(g,[[hx,hy],[kx,ky]],w,c1);
  STROKE(g,[[kx,ky],[fx,fy]],w*0.92,c2);
  ELL(g,kx,ky,w*0.55,w*0.6,c1);
  return [kx,ky];
}
function auraHD(g,hb,c1,c2){
  g.fillStyle=c1; g.beginPath(); g.ellipse(16*S,26*S+hb*S,10*S,13*S,0,0,7); g.fill();
  g.fillStyle=c2; g.beginPath(); g.ellipse(16*S,28*S+hb*S,6.5*S,9*S,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16*S,45.5*S,8*S,1.6*S,0,0,7); g.fill();
}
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
function FEMTORSO(g,cx,yTop,yBust,yWaist,yHip,yBot,wTop,wBust,wWaist,wHip,base,shadow,light){
  g.fillStyle=base; g.beginPath();
  g.moveTo((cx-wTop/2)*S,yTop*S);
  g.bezierCurveTo((cx-wBust/2-0.6)*S,yBust*S,(cx-wWaist/2-0.3)*S,yWaist*S,(cx-wHip/2)*S,yHip*S);
  g.quadraticCurveTo((cx-wHip/2+0.4)*S,(yHip+yBot)/2*S,(cx-wHip/2+0.3)*S,yBot*S);
  g.lineTo((cx+wHip/2-0.3)*S,yBot*S);
  g.quadraticCurveTo((cx+wHip/2-0.4)*S,(yHip+yBot)/2*S,(cx+wHip/2)*S,yHip*S);
  g.bezierCurveTo((cx+wWaist/2+0.3)*S,yWaist*S,(cx+wBust/2+0.6)*S,yBust*S,(cx+wTop/2)*S,yTop*S);
  g.quadraticCurveTo(cx*S,(yTop-1.2)*S,(cx-wTop/2)*S,yTop*S);
  g.closePath(); g.fill();
  g.fillStyle=shadow; g.beginPath();
  g.moveTo((cx-wTop/2)*S,yTop*S);
  g.bezierCurveTo((cx-wBust/2-0.6)*S,yBust*S,(cx-wWaist/2-0.3)*S,yWaist*S,(cx-wHip/2)*S,yHip*S);
  g.lineTo((cx-wHip/2+1.1)*S,yHip*S);
  g.bezierCurveTo((cx-wWaist/2+0.7)*S,yWaist*S,(cx-wBust/2+0.4)*S,yBust*S,(cx-wTop/2+1.1)*S,yTop*S);
  g.closePath(); g.fill();
  g.fillStyle=light; g.beginPath();
  g.ellipse((cx+0.5)*S,((yBust+yWaist)/2)*S,0.55*S,(yWaist-yBust+1.5)*S,0.08,0,7); g.fill();
}
function FACEOVAL(g,cx,cy,w,h,skin,shd,lite){
  g.fillStyle=skin; g.beginPath(); g.ellipse(cx*S,cy*S,(w/2)*S,(h/2)*S,0,0,7); g.fill();
  g.fillStyle=skin; g.beginPath();
  g.moveTo((cx-w/2+0.8)*S,(cy+1)*S); g.quadraticCurveTo(cx*S,(cy+h/2+1.6)*S,(cx+w/2-0.8)*S,(cy+1)*S);
  g.quadraticCurveTo(cx*S,(cy+2.6)*S,(cx-w/2+0.8)*S,(cy+1)*S); g.fill();
  ELL(g,cx-w/2+0.4,cy-0.5,0.5,2.2,shd); ELL(g,cx+w/2-0.4,cy-0.5,0.5,2.2,shd);
  ELL(g,cx,cy-h/2+0.5,w/2-0.6,0.7,lite);
}
function EYEPAIR(g,cx,cy,dx,y,iris,angry){
  for(const s of [-1,1]){
    const ex=cx+s*dx;
    g.fillStyle="#f6f1e8"; g.beginPath(); g.ellipse(ex*S,y*S,1.35*S,1.0*S,s*0.15,0,7); g.fill();
    g.strokeStyle="rgba(20,10,15,0.85)"; g.lineWidth=0.55*S; g.beginPath();
    g.moveTo((ex-1.3)*S,(y-0.4)*S); g.quadraticCurveTo(ex*S,(y-1.3)*S,(ex+1.3)*S,(y-0.5)*S); g.stroke();
    ELL(g,ex,y+0.1,0.75,0.85,iris);
    ELL(g,ex,y+0.15,0.38,0.6,"#0a0a0e");
    ELL(g,ex-0.25,y-0.25,0.28,0.28,"#fff");
    ELL(g,ex+0.4,y+0.55,0.16,0.16,"rgba(255,255,255,0.9)");
  }
  g.strokeStyle=angry||"rgba(40,20,25,0.8)"; g.lineWidth=0.5*S; g.lineCap="round";
  for(const s of [-1,1]){
    g.beginPath(); g.moveTo((cx+s*dx-1.3)*S,(y-1.9)*S); g.quadraticCurveTo((cx+s*dx)*S,(y-2.5)*S,(cx+s*dx+1.2)*S,(y-1.8)*S); g.stroke();
  }
}
function LIPS(g,cx,y,w,c,open){
  g.fillStyle=c; g.beginPath();
  g.moveTo((cx-w/2)*S,y*S); g.quadraticCurveTo(cx*S,(y+(open?1.4:0.5))*S,(cx+w/2)*S,y*S);
  g.quadraticCurveTo(cx*S,(y+(open?0.2:-0.5))*S,(cx-w/2)*S,y*S); g.fill();
  if(open){ ELL(g,cx,y+0.5,w/4,0.35,"#7a1020"); }
  else { PX(g,cx-w/4,y-0.15,w,0.25,"rgba(255,255,255,0.5)"); }
}
function GEM(g,x,y,r,c,hi){ ELL(g,x,y,r,r*0.85,c); ELL(g,x-r*0.25,y-r*0.25,r*0.35,r*0.3,hi||"#fff"); }
function HAIRBACK(g,cx,topY,shY,wTop,wBot,c,hx,hb){
  const x0=cx+(hx||0), T=topY+hb, B=shY+hb;
  g.fillStyle=c; g.beginPath();
  g.moveTo((x0-wTop/2)*S,T*S);
  g.bezierCurveTo((x0-wTop/2-1.2)*S,(T+4)*S,(x0-wBot/2)*S,(B-4)*S,(x0-wBot/2)*S,B*S);
  g.quadraticCurveTo(x0*S,(B+1.6)*S,(x0+wBot/2)*S,B*S);
  g.bezierCurveTo((x0+wBot/2)*S,(B-4)*S,(x0+wTop/2+1.2)*S,(T+4)*S,(x0+wTop/2)*S,T*S);
  g.quadraticCurveTo(x0*S,(T-1.6)*S,(x0-wTop/2)*S,T*S);
  g.closePath(); g.fill();
}
function SIDELOCK(g,x0,y0,x1,y1,x2,y2,w,c,hi){
  QSTROKE(g,x0,y0,(x0+x1)/2,(y0+y1)/2-0.5,x1,y1,w,c);
  QSTROKE(g,x0,y0,(x0+x2)/2,(y0+y2)/2-0.5,x2,y2,w*0.85,c);
  if(hi) QSTROKE(g,x0,y0,(x0+x1)/2,(y0+y1)/2-0.6,x1,y1,w*0.32,hi);
}
const D = {};
window.__HD16_D = D;

/* ============ 1. PYRE QUEEN — ember sovereign, redesigned ============ */
D.pyre_queen = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const flame="#ff5a1a", dk="#7a1e04", deep="#2e0b02", lite="#ff9a5a";
  const gold="#ffd93d", goldL="#fff2b0";
  const skin="#f2b898", skinD="#b06a4a", skinL="#ffe4cc";
  auraHD(g,hb,"rgba(255,110,30,0.30)","rgba(255,217,61,0.15)");
  const fl=P.atk?1.6:0, wv=Sg(P,0,1)*0.5;
  // fire train behind: two flickering ribbons
  RIBBON(g,[[13,30],[10+wv,35],[9+wv,40]], [3.2,2.4,1.2], deep);
  RIBBON(g,[[19,30],[22-wv,35],[23-wv,40]], [3.2,2.4,1.2], deep);
  RIBBON(g,[[13,30],[10.5+wv,35],[9.5+wv,39]], [1.8,1.2,0.5], flame);
  RIBBON(g,[[19,30],[21.5-wv,35],[22.5-wv,39]], [1.8,1.2,0.5], "#ff7a2a");
  ELL(g,9.5+wv,39,0.9,0.9,flame); ELL(g,22.5-wv,39,0.9,0.9,"#ff7a2a");
  // stride legs: fixed hips tucked under the torso, knees, planting feet —
  // high dramatic stride, plus a swaying front apron covering the hip joints
  const ST=Stride(P);
  const hY=27, gY=42.5;
  const hLX=13.5+ST.roll*0.5, hRX=18.5+ST.roll*0.5;
  const fLX=hLX+ST.lfx, fLY=gY+ST.lfy*1.2, fRX=hRX+ST.rfx, fRY=gY+ST.rfy*1.2;
  const apx=ST.roll*0.8;
  g.fillStyle=dk; g.beginPath();
  g.moveTo((13.5+apx)*S,24*S); g.lineTo((18.5+apx)*S,24*S);
  g.lineTo((18+apx)*S,31*S); g.lineTo((14+apx)*S,31*S); g.closePath(); g.fill();
  g.fillStyle="rgba(255,122,42,0.55)"; g.beginPath();
  g.moveTo((14.6+apx)*S,25*S); g.lineTo((17.4+apx)*S,25*S);
  g.lineTo((17.1+apx)*S,30*S); g.lineTo((14.9+apx)*S,30*S); g.closePath(); g.fill();
  g.strokeStyle=gold; g.lineWidth=0.8*S; g.beginPath();
  g.moveTo((14+apx)*S,31*S); g.quadraticCurveTo((16+apx)*S,31.6*S,(18+apx)*S,31*S); g.stroke();
  const kL=LegSeg(g,hLX,hY,fLX,fLY,-0.9,2.1,skin,skin);
  STROKE(g,[[hLX,hY],[kL[0],kL[1]]],0.6,skinL);
  const kR=LegSeg(g,hRX,hY,fRX,fRY,0.9,2.1,skin,skin);
  STROKE(g,[[kR[0],kR[1]],[fRX,fRY]],2.3,"#5a1408"); // right ember stocking on the shin
  QSTROKE(g,kR[0],kR[1]+0.5, (kR[0]+fRX)/2+0.4,(kR[1]+fRY)/2, fRX,fRY-0.5, 0.5, flame);
  ELL(g,fLX,fLY+1.1,2.5,1.0,deep); PX(g,fLX-1.2,fLY+0.7,2.4,0.4,gold);
  ELL(g,fRX,fRY+1.1,2.5,1.0,deep); PX(g,fRX-1.2,fRY+0.7,2.4,0.4,gold);
  // embers kicked up by whichever foot is swinging through
  if(P.moving){
    if(ST.lfy<0){ ELL(g,fLX,fLY-1.5,0.8,1.0,flame); ELL(g,fLX+0.8,fLY-2.5,0.5,0.6,gold); }
    if(ST.rfy<0){ ELL(g,fRX,fRY-1.5,0.8,1.0,"#ff7a2a"); ELL(g,fRX-0.8,fRY-2.5,0.5,0.6,gold); }
  }
  // gown: high-slit flare panels, charred outside / ember inside, gold wavy hem
  for(const s of [-1,1]){
    const cxm=(s<0?11:21)+ST.roll*0.6;
    g.fillStyle=dk; g.beginPath();
    g.moveTo((cxm-s*1.5)*S,24*S);
    g.bezierCurveTo((cxm-s*4.5)*S,28*S,(cxm-s*3.6)*S,33*S,(cxm-s*2.6)*S,38*S);
    g.quadraticCurveTo(cxm*S,37.2*S,(cxm+s*2.6)*S,38*S);
    g.bezierCurveTo((cxm+s*3.6)*S,33*S,(cxm+s*4.5)*S,28*S,(cxm+s*1.5)*S,24*S); g.fill();
    g.fillStyle="rgba(255,122,42,0.55)"; g.beginPath();
    g.moveTo((cxm-s*0.6)*S,25*S);
    g.bezierCurveTo((cxm-s*2.6)*S,29*S,(cxm-s*2.0)*S,33*S,(cxm-s*1.4)*S,37*S);
    g.lineTo((cxm+s*1.4)*S,37*S);
    g.bezierCurveTo((cxm+s*2.0)*S,33*S,(cxm+s*2.6)*S,29*S,(cxm+s*0.6)*S,25*S); g.fill();
    g.strokeStyle=gold; g.lineWidth=1.0*S; g.beginPath();
    g.moveTo((cxm-s*2.6)*S,38*S);
    g.quadraticCurveTo(cxm*S,38.8*S,(cxm+s*2.6)*S,38*S); g.stroke();
  }
  // corset torso: hourglass ember + blackened bodice + sunburst
  FEMTORSO(g,16,14,17,20,23,25, 9,10.4,7.2,10, flame, deep, lite);
  ELL(g,13.6,17.4,2.0,2.3,"#2e0b02"); ELL(g,18.4,17.4,2.0,2.3,"#2e0b02");
  ELL(g,13.6,16.9,2.0,0.9,"#ff8a3a"); ELL(g,18.4,16.9,2.0,0.9,"#ff8a3a");
  ELL(g,16,19.6,2.8,1.8,gold); ELL(g,16,19.5,1.8,1.0,flame); ELL(g,16,19.4,0.9,0.45,"#fff");
  for(let r=0;r<8;r++){ const a=r/8*Math.PI*2; QSTROKE(g,16,19.6, 16+Math.cos(a)*2.2, 19.6+Math.sin(a)*1.4, 16+Math.cos(a)*3.0, 19.6+Math.sin(a)*1.9, 0.35, gold); }
  STROKE(g,[[6.5+A.lax,17+A.la],[6+A.lax,24+A.la]],1.8,flame);
  ELL(g,6+A.lax,24.4+A.la,1.6,0.7,gold); STROKE(g,[[6+A.lax,25+A.la],[6+A.lax,27+A.la]],1.3,skin);
  // scepter arm: raised fan of flame on atk
  const fw=P.atk?3:-2;
  STROKE(g,[[24+A.rax,26+A.ra],[24+A.rax,14+A.ra+fw]],1.2,"#5a2a12");
  ELL(g,24+A.rax,9.5+A.ra+fw,4.4,4.4,"rgba(255,122,42,0.35)");
  ELL(g,24+A.rax,9.5+A.ra+fw,2.8,3.2,gold); ELL(g,24+A.rax,9.2+A.ra+fw,1.7,1.9,flame); ELL(g,24+A.rax,8.8+A.ra+fw,0.9,0.9,"#fff");
  QSTROKE(g,24+A.rax,12.5+A.ra+fw, 22+A.rax,11+A.ra+fw, 21+A.rax,9+A.ra+fw, 0.8, flame);
  // neck + face
  HAIRBACK(g,16,1.0,17,13.5,12,"#3a0e02",A.hx,hb);
  HAIRBACK(g,16,1.6,16,11.5,10.5,flame,A.hx,hb+wv*0.3);
  ELL(g,16+A.hx,14.2+hb,1.6,1.3,skinD);
  FACEOVAL(g,16+A.hx,9.6+hb,9,7,skin,skinD,skinL);
  ELL(g,13.4+A.hx,11.3+hb,1.1,0.45,"rgba(255,120,120,0.55)"); ELL(g,18.6+A.hx,11.3+hb,1.1,0.45,"rgba(255,120,120,0.55)");
  EYEPAIR(g,16+A.hx,9.2+hb,2.4,9.0+hb,"#ff5a1a","#5a1408");
  LIPS(g,16+A.hx,12.1+hb,2.6,"#c01a1a",P.atk);
  // living crown: ember band seated on scalp + tall flame tongues
  ELL(g,16+A.hx,5.2+hb-fl,6.4,1.6,deep);
  ELL(g,16+A.hx,4.8+hb-fl,5.6,0.9,"#8a2a08");
  for(const [dx,w,h,c] of [[-4.5,2.6,5,flame],[-1.5,3.2,7,flame],[1.5,3.2,7,"#ff7a2a"],[4.5,2.6,5,flame],[0,2.4,4.5,gold]]){
    g.fillStyle=c; g.beginPath();
    g.moveTo((16+dx-w/2+A.hx)*S,(5+hb-fl)*S);
    g.quadraticCurveTo((16+dx+A.hx)*S,((5-h)+hb-fl)*S,(16+dx+w/2+A.hx)*S,(5+hb-fl)*S);
    g.quadraticCurveTo((16+dx+A.hx)*S,(3+hb)*S,(16+dx-w/2+A.hx)*S,(5+hb-fl)*S); g.fill();
  }
  GEM(g,16+A.hx,5.0+hb-fl,1.0,gold);
  SIDELOCK(g,11.2+A.hx,6.2+hb, 9.6+A.hx,11+hb, 10.0+A.hx,16.5+hb, 2.0,flame,"#ff9a5a");
  SIDELOCK(g,20.8+A.hx,6.2+hb, 22.4+A.hx,11+hb, 22.0+A.hx,16.5+hb, 2.0,flame,"#ff9a5a");
};

/* ============ 2. CELESTIAL MESSENGER — dawn herald rebuilt HD ============ */
D.celestial_messenger = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#fffdf6", robeD="#ddd3bd", gold="#d8a018", goldL="#f6d34e", goldD="#8a6410";
  const sash="#2a4ad0", sashL="#7a9bff";
  const skin="#f6d3b3", skinD="#d89a72", skinL="#fff0dc";
  const hair="#e8b83e", hairD="#a07828", hairL="#ffe9a0";
  auraHD(g,hb,"rgba(255,230,160,0.30)","rgba(255,244,200,0.16)");
  ELL(g,5,16,0.5,0.5,goldL); ELL(g,27,12,0.5,0.5,"#fff");
  // tilted halo
  g.save(); g.translate(16*S,(1.8+hb)*S); g.rotate(-0.18);
  g.strokeStyle=gold; g.lineWidth=1.2*S; g.beginPath(); g.ellipse(0,0,6.5*S,2.2*S,0,0,7); g.stroke();
  g.strokeStyle="#fff"; g.lineWidth=0.5*S; g.beginPath(); g.ellipse(0,-0.4*S,6.5*S,2.0*S,0,Math.PI*1.1,Math.PI*1.9); g.stroke();
  g.restore();
  const WA=Wflap(P), W=P.atk?-3:(P.moving?[0,-2,0,2][P.f&3]:0);
  // grand swift wings: layered covert + long primaries, swept up-back
  for(const s of [-1,1]){
    g.save(); g.translate(16*S,(20+W)*S); g.rotate(s*(0.28+WA*0.18)); g.translate(-16*S,-(20+W)*S);
    const bx=s<0?1:31;
    // dark outline sail first so white reads on any background
    g.fillStyle="#8a7a5a"; g.beginPath();
    if(s<0){ g.moveTo(12*S,(12+W)*S); g.quadraticCurveTo(0*S,(7+W)*S,-0.5*S,(18+W)*S); g.quadraticCurveTo(3*S,(20+W)*S,12*S,(21+W)*S); }
    else { g.moveTo(20*S,(12+W)*S); g.quadraticCurveTo(32*S,(7+W)*S,32.5*S,(18+W)*S); g.quadraticCurveTo(29*S,(20+W)*S,20*S,(21+W)*S); }
    g.closePath(); g.fill();
    g.fillStyle="#fffdf6"; g.beginPath();
    if(s<0){ g.moveTo(11*S,(13.5+W)*S); g.quadraticCurveTo(1.5*S,(9+W)*S,1*S,(18+W)*S); g.quadraticCurveTo(4.5*S,(19.5+W)*S,11*S,(19.5+W)*S); }
    else { g.moveTo(21*S,(13.5+W)*S); g.quadraticCurveTo(30.5*S,(9+W)*S,31*S,(18+W)*S); g.quadraticCurveTo(27.5*S,(19.5+W)*S,21*S,(19.5+W)*S); }
    g.closePath(); g.fill();
    g.fillStyle="#e8ddc8"; g.beginPath();
    if(s<0){ g.moveTo(11*S,(16.5+W)*S); g.quadraticCurveTo(4*S,(14+W)*S,3*S,(18.5+W)*S); g.lineTo(11*S,(18.5+W)*S); }
    else { g.moveTo(21*S,(16.5+W)*S); g.quadraticCurveTo(28*S,(14+W)*S,29*S,(18.5+W)*S); g.lineTo(21*S,(18.5+W)*S); }
    g.closePath(); g.fill();
    for(let f=0;f<5;f++){
      const fx=s<0?1.2+f*1.9:30.8-f*1.9, fy=18.5+W+f*1.0;
      ELL(g,fx,fy,1.0,2.0,"#fffdf6");
      QSTROKE(g,fx,fy-1,fx,fy+1,fx,fy+2.6,0.28,robeD);
    }
    ELL(g,s<0?5.5:26.5,13.5+W,2.6,1.1,"#ffffff");
    g.restore();
  }
  // legs: running stride, bare + winged sandals
  for(const s of [-1,1]){
    const lx=s<0?12.6+A.lx:19.4+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,29+ld],[lx+(s*1.5),36+ld]],2.0,skin);
    STROKE(g,[[lx,29+ld],[lx,32+ld]],0.6,skinL);
    ELL(g,lx+s*0.7,40.5+ld,2.5,0.9,"#8a5a33");
    PX(g,lx+s*0.7-1.2,40.2+ld,2.4,0.4,"#c9a06a");
    ELL(g,lx-s*1.2,33+ld,1.2,1.6,robe); ELL(g,lx-s*1.8,32.2+ld,0.8,1.0,robe); // sandal wings
  }
  // courier tunic: short skirt above knee, gold hem, side slit
  g.fillStyle=robe; g.beginPath();
  g.moveTo(10.5*S,24*S); g.bezierCurveTo(8*S,27*S,7.5*S,30*S,8*S,33*S);
  g.quadraticCurveTo(12*S,33.8*S,16*S,33.4*S); g.quadraticCurveTo(20*S,33.8*S,24*S,33*S);
  g.bezierCurveTo(24.5*S,30*S,24*S,27*S,21.5*S,24*S);
  g.quadraticCurveTo(16*S,23*S,10.5*S,24*S); g.fill();
  QSTROKE(g,12,25,12,29,12,32,0.6,robeD); QSTROKE(g,20,25,20,29,20,32,0.6,robeD);
  STROKE(g,[[11,28],[13,28]],0.5,gold); STROKE(g,[[19,28],[21,28]],0.5,gold);
  g.strokeStyle=gold; g.lineWidth=1.2*S; g.beginPath();
  g.moveTo(8*S,33*S); g.quadraticCurveTo(16*S,34*S,24*S,33*S); g.stroke();
  g.strokeStyle=goldL; g.lineWidth=0.4*S; g.beginPath();
  g.moveTo(8*S,32.6*S); g.quadraticCurveTo(16*S,33.6*S,24*S,32.6*S); g.stroke();
  RIBBON(g,[[19.5,25],[19.8,29],[19.6,32]], [2.4,2.2,1.8], skin); // slit leg hint
  // torso + diagonal sash + belt + pouch + scroll
  FEMTORSO(g,16,14,16.5,19.5,22,24, 9,10,7.2,9.6, robe, robeD, "#fff");
  // sash: smooth diagonal band, not steps
  QSTROKE(g,11.5,15, 16,19.5, 20.5,24, 2.2, sash);
  QSTROKE(g,11.5,15, 16,19.5, 20.5,24, 0.7, sashL);
  ELL(g,15.2,20.2,2.2,1.4,gold); ELL(g,15.4,24.2,1.2,1.2,sash); GEM(g,15.2,20.2,0.8,goldL);
  STROKE(g,[[10.5,23.4],[21.5,23.4]],1.1,goldD);
  ELL(g,7.5+A.lax,25+A.la,2.0,2.6,"#8a5a33"); ELL(g,7.5+A.lax,24.6+A.la,2.0,0.7,"#c9a06a");
  ELL(g,24.5+A.rax,25+A.ra,1.7,3.2,"#e8dcc0"); ELL(g,24.5+A.rax,24.4+A.ra,1.7,0.7,"#8a7a5a");
  STROKE(g,[[8+A.lax,16+A.la],[6.5+A.lax,24+A.la]],1.7,skin);
  ELL(g,6.5+A.lax,24.6+A.la,1.5,0.8,robe);
  // olive branch in left hand
  QSTROKE(g,6+A.lax,24+A.la, 4+A.lax,23+A.la, 3+A.lax,21+A.la, 0.7, "#3a6a2a");
  ELL(g,2.6+A.lax,21+A.la,1.1,1.0,"#5da24a"); ELL(g,4.6+A.lax,22.6+A.la,1.1,1.0,"#5da24a");
  // trumpet raised right
  const up=P.atk?-4:0;
  STROKE(g,[[24+A.rax,24+A.ra],[24.5+A.rax,14+A.ra+up]],1.5,goldD);
  STROKE(g,[[24+A.rax,24+A.ra],[24.5+A.rax,14+A.ra+up]],0.5,goldL);
  ELL(g,24.5+A.rax,8.5+A.ra+up,4.2,2.6,gold); ELL(g,24.5+A.rax,8.5+A.ra+up,3.0,1.6,goldL); ELL(g,24.5+A.rax,8.5+A.ra+up,1.6,0.8,"#fff");
  ELL(g,25.5+A.rax,24.5+A.ra,1.6,1.0,skin);
  if(P.atk){ ELL(g,24.5+A.rax,4.5+A.ra+up,1.4,1.4,goldL); ELL(g,27+A.rax,3+A.ra+up,0.6,0.6,"#fff"); }
  // head + hair + headband with wing clasp
  HAIRBACK(g,16,3.5,12,11,8,hairD,A.hx,hb);
  FACEOVAL(g,16+A.hx,9.4+hb,8.8,7,skin,skinD,skinL);
  EYEPAIR(g,16+A.hx,9.2+hb,2.3,9.0+hb,"#2a9ad0","#5a3a10");
  ELL(g,13.6+A.hx,11.2+hb,1.0,0.4,"#f0a090"); ELL(g,18.4+A.hx,11.2+hb,1.0,0.4,"#f0a090");
  LIPS(g,16+A.hx,12+hb,2.2,"#c06060",P.atk);
  ELL(g,16+A.hx,5.6+hb,6.4,1.7,hair);
  ELL(g,16+A.hx,5.0+hb,5.2,0.9,hairL);
  STROKE(g,[[10+A.hx,6.0+hb],[22+A.hx,6.0+hb]],1.0,sash);
  STROKE(g,[[10+A.hx,5.7+hb],[22+A.hx,5.7+hb]],0.35,sashL);
  ELL(g,20.5+A.hx,5.2+hb,2.2,1.6,robe); ELL(g,21+A.hx,5.2+hb,1.0,1.0,sash);
  GEM(g,15.4,17.6,0.9,goldL);
};

/* ============ 3. DOOM TYRANT — obsidian end-tyrant ============ */
D.doom_tyrant = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const iron="#2b1414", dk="#0d0606", lite="#5c3232", edge="#8a4a4a";
  const vio="#a04aff", vioL="#d08aff", deep="#2a0f4a", bone="#e8e0d0", gold="#c9a227";
  auraHD(g,hb,"rgba(150,80,255,0.30)","rgba(50,20,90,0.16)");
  ELL(g,4,18,0.45,0.45,vio); ELL(g,28,14,0.5,0.5,"#fff");
  const rage=P.atk?1:0;
  // dorsal back-spikes: jagged silhouette behind the shoulders
  for(const s of [-1,1]){
    for(let k=0;k<4;k++){
      const sx=16+s*(8.5+k*2.4), sy=9+k*2.2, sh=4.5-k*0.5;
      g.fillStyle=dk; g.beginPath();
      g.moveTo((sx-1.1)*S,(sy+1.6)*S); g.lineTo(sx*S,(sy-sh)*S); g.lineTo((sx+1.1)*S,(sy+1.6)*S); g.closePath(); g.fill();
      ELL(g,sx,sy-sh+0.8,0.35,0.55,vio);
    }
  }
  // stomping stride legs: fixed hips under an iron pelvis block, knees riding
  // with the stride, clawed boots planting + dust bursting on each plant
  const ST=Stride(P);
  PX(g,11.5,26.5,9,4.5,iron); PX(g,11.5,26.5,9,1.2,lite); PX(g,11.5,30,9,1,dk);
  PX(g,15.3,27.5,1.4,2.5,vio); PX(g,15.3,27.5,1.4,0.7,"#fff");
  PX(g,10.5,29.5,11,1.0,gold);
  for(const s of [-1,1]){
    const L=s<0;
    const hx=(L?11:21)+ST.roll*0.5;
    const fx=hx+(L?ST.lfx:ST.rfx)*1.2, fy=37.5+(L?ST.lfy:ST.rfy)*1.3;
    const k=LegSeg(g,hx,28,fx,fy,s*1.0,3.0,iron,iron);
    STROKE(g,[[hx-0.9,29],[k[0]-0.9,k[1]]],0.9,lite);
    STROKE(g,[[k[0]+0.6,k[1]],[fx+0.6,fy]],0.7,vio);
    g.fillStyle=dk; g.beginPath(); // knee spike rides the knee
    g.moveTo((k[0]+s*0.9-0.9)*S,(k[1]+1)*S); g.lineTo((k[0]+s*0.9+0.1)*S,(k[1]+1)*S);
    g.lineTo((k[0]+s*0.9-0.4)*S,(k[1]-1.4)*S); g.closePath(); g.fill();
    ELL(g,k[0]+s*0.9-0.4,k[1]-1.0,0.3,0.4,vioL);
    PX(g,fx-2.5,fy-0.5,5,2.0,"#000"); PX(g,fx-2.5,fy-0.5,5,0.7,"#4a3a4a");
    for(let c=0;c<3;c++) PX(g,fx-1.9+c*1.5,fy+1.2,1.0,1.2,bone); // boot talons
    PX(g,fx-0.7,fy-0.9,1.4,1.0,vio);
  }
  // stomp dust on the planted foot + core heartbeat with each step
  if(P.moving&&ST.plant!==0){
    const px=(ST.plant<0?11:21)+ST.roll*0.5+(ST.plant<0?ST.lfx:ST.rfx)*1.2;
    ELL(g,px-2,39.5,2.2,1.0,"rgba(140,110,110,0.55)"); ELL(g,px+2,39.5,2.6,1.2,"rgba(140,110,110,0.45)");
    ELL(g,px,39.5,3.6,1.4,"rgba(160,74,255,0.30)");
    ELL(g,16,22.4,5.0,3.8,"rgba(160,74,255,0.30)");
  }
  // violet ground-cracks at the feet (flare on atk)
  QSTROKE(g,6,44, 10,43, 14,44, 0.4, rage?vio:"#3a1a5a");
  QSTROKE(g,18,44, 22,43, 26,44, 0.4, rage?vio:"#3a1a5a");
  if(rage){ ELL(g,16,43.6,8,1.0,"rgba(160,74,255,0.4)"); }
  // colossus torso: massive pixel block + inner plate + rivets
  PX(g,6,15,20,14,iron);
  PX(g,6,15,20,2.4,lite); PX(g,6,27,20,2,dk);
  PX(g,6,15,2,14,dk); PX(g,24,15,2,14,dk);
  PX(g,8.5,17.5,15,9.5,"#3a1818"); PX(g,8.5,17.5,15,1.6,"#522626");
  PX(g,8.5,25.5,15,1.5,dk);
  for(const rx of [9.5,15.5,21.5]){ PX(g,rx,16.2,1,1,edge); PX(g,rx,26.5,1,1,edge); }
  // pectoral shard-lines + violet cracks
  QSTROKE(g,11,19, 13,21.5, 11.5,24.5, 0.45, vio);
  QSTROKE(g,21,19, 19,21.5, 20.5,24.5, 0.45, vio);
  QSTROKE(g,16,18.5, 16,21, 16,24.5, 0.4, vioL);
  // hanging war-chains across the chest + hook
  QSTROKE(g,8.5,17.5, 16,21, 23.5,17.5, 0.55, "#0a0a0a");
  QSTROKE(g,8.5,18.6, 16,22.1, 23.5,18.6, 0.3, "#5a4a4a");
  for(let k=0;k<5;k++){ const cx=10+k*3; ELL(g,cx,17.9+k%2*2.6,0.4,0.4,"#3a3a4a"); }
  ELL(g,21.5,20.5,1.0,1.4,iron); ELL(g,21.5,20.4,0.4,0.5,vio); // hook charm
  // chest void core: fanged socket ring + violet furnace + white spark
  for(let k=0;k<8;k++){
    const a=k/8*Math.PI*2;
    const fx=16+Math.cos(a)*4.2, fy=22.4+Math.sin(a)*3.2;
    g.fillStyle=dk; g.beginPath();
    g.moveTo((fx-0.7)*S,fy*S); g.lineTo((fx+Math.cos(a)*1.3)*S,(fy+Math.sin(a)*1.3)*S); g.lineTo((fx+0.7)*S,fy*S); g.closePath(); g.fill();
  }
  ELL(g,16,22.4,4.4,3.4,"#070203");
  ELL(g,16,22.4,3.2+rage*0.6,2.4+rage*0.5,vio); ELL(g,16,22.2,1.8,1.2,deep); ELL(g,15.6,21.8,0.55,0.55,"#fff");
  ELL(g,16,22.4,4.4,0.9,vio);
  if(rage){ ELL(g,16,22.4,5.6,4.2,"rgba(160,74,255,0.45)"); }
  PX(g,10.5,25.8,11,1.1,gold); PX(g,10.5,25.8,11,0.4,"#ffe9a0");
  // colossal shoulder blocks: square pixel masses + spike crowns + watching eyes + underglow
  for(const s of [-1,1]){
    const bx=s<0?0.5:23.5;
    PX(g,bx,8,8,9,iron); PX(g,bx,8,8,2,lite); PX(g,bx,15,8,2,dk);
    PX(g,bx+(s<0?0:6.8),8,1.2,9,edge); PX(g,bx+(s<0?6.8:0),8,1.2,9,dk);
    PX(g,bx+1.5,10,5,5,"#3a1c1c"); PX(g,bx+1.5,10,5,1,edge);
    // watching eye set into the pauldron
    ELL(g,bx+4,12.2,1.7,1.4,"#070203");
    ELL(g,bx+4,12.2,1.1+rage*0.3,0.9,vio); ELL(g,bx+4,12.3,0.45,0.55,dk); ELL(g,bx+3.8,11.9,0.3,0.3,"#fff");
    for(let k=0;k<3;k++){
      const sx=bx+1.3+k*2.2, sh=3.4+k*0.9;
      PX(g,sx,7.5-sh,1.3,sh,vio); PX(g,sx,7.5-sh,1.3,0.8,"#fff");
    }
    ELL(g,bx+4,17.3,2.4,0.9,vio);
    PX(g,bx+1.5,13.6,5,0.8,vioL);
    // skull trophy dangling from the pauldron on a chain
    const chx=bx+4+(A.lax*0.3);
    QSTROKE(g,chx,17, chx,19.5, chx,21, 0.35, "#0a0a0a");
    PX(g,chx-1.1,21,2.2,2.0,bone); PX(g,chx-1.1,21,2.2,0.7,"#fff");
    PX(g,chx-0.6,21.7,0.5,0.6,dk); PX(g,chx+0.3,21.7,0.5,0.6,dk);
    PX(g,chx-0.4,22.4,0.8,0.5,"#3a0a0a");
  }
  // left arm: iron slab + elbow spike + doom claw fist (blocky talons)
  STROKE(g,[[4.5+A.lax,18+A.la],[4+A.lax,27+A.la]],2.6,iron);
  g.fillStyle=dk; g.beginPath();
  g.moveTo((2.2+A.lax)*S,(22+A.la)*S); g.lineTo((4.6+A.lax)*S,(22+A.la)*S); g.lineTo((2.2+A.lax)*S,(19.6+A.la)*S); g.closePath(); g.fill();
  ELL(g,2.4+A.lax,20+A.la,0.35,0.5,vio);
  PX(g,2.3+A.lax,27+A.la,3.6,3.6,dk); PX(g,2.3+A.lax,27+A.la,3.6,0.9,edge);
  for(let c=0;c<3;c++) PX(g,2.5+c*1.1+A.lax,30.4+A.la,0.9,1.8,bone);
  PX(g,2.5+A.lax,29+A.la,3.2,1.0,vio);
  // right arm hefts void cleaver (broad pixel blade, violet edge)
  const sw=P.atk?-6:0;
  STROKE(g,[[27.5+A.rax,18+A.ra+sw],[27.5+A.rax,26+A.ra+sw]],2.6,iron);
  PX(g,25.8+A.rax,8+A.ra+sw,3.6,15,"#8a8a9a");
  PX(g,25.8+A.rax,8+A.ra+sw,3.6,1.6,"#fff");
  PX(g,28.2+A.rax,8+A.ra+sw,1.2,15,vio); PX(g,28.2+A.rax,8+A.ra+sw,1.2,2,"#fff");
  PX(g,25.8+A.rax,20+A.ra+sw,3.6,1.2,"#3a3a4a");
  QSTROKE(g,26.5+A.rax,16+A.ra+sw, 26.8+A.rax,19+A.ra+sw, 26.5+A.rax,22+A.ra+sw, 0.4, "#fff");
  PX(g,24.5+A.rax,23+A.ra+sw,6,2.6,gold); PX(g,24.5+A.rax,23+A.ra+sw,6,0.7,"#ffe9a0");
  if(P.atk){ ELL(g,27.5+A.rax,6+A.ra+sw,3.2,3.2,"rgba(160,74,255,0.5)"); ELL(g,27.5+A.rax,4+A.ra+sw,1.2,1.2,"#fff"); }
  // helm: square colossus helm + pale visor slit + FANGED GRILL maw + horns
  PX(g,9,4+hb,14,11,iron); PX(g,9,4+hb,14,2.2,lite); PX(g,9,13+hb,14,2,dk);
  PX(g,9,4+hb,2,11,dk); PX(g,21,4+hb,2,11,dk);
  PX(g,11,8+hb,10,2.2,rage?"#ffffff":"#e8ffe8");
  PX(g,11,7.2+hb,4.5,1.0,dk); PX(g,16.5,7.2+hb,4.5,1.0,dk); // angled helm-brow shadow
  PX(g,12.3,8+hb,2.2,2.2,"#0a0a0a"); PX(g,17.5,8+hb,2.2,2.2,"#0a0a0a");
  PX(g,12.3,8+hb,1,1,vioL); PX(g,17.5,8+hb,1,1,vioL);
  PX(g,13.4,9.2+hb,1.1,1,"#0a0a0a"); PX(g,17.5,9.2+hb,1.1,1,"#0a0a0a");
  if(rage){ ELL(g,12.8+hb*0,8.6+hb,3.4,1.8,"rgba(208,138,255,0.5)"); ELL(g,19.2,8.6+hb,3.4,1.8,"rgba(208,138,255,0.5)"); }
  // fanged grill: dark maw block + upper/lower teeth + violet gullet
  PX(g,11.5,11+hb,9,3.2,"#0a0202");
  ELL(g,16,12.6+hb,2.6,1.0,vio);
  for(let x=0;x<6;x++){ PX(g,12+x*1.4,11+hb,0.8,1.2,"#e8e0d0"); }
  for(let x=0;x<5;x++){ PX(g,12.7+x*1.4,13.2+hb,0.8,1.0,"#b8aca0"); }
  PX(g,11,2.6+hb,10,1.8,dk); PX(g,12,2.6+hb,8,0.7,vio);
  // brow spikes above the visor
  for(const bx of [11.5,15.2,19]){ PX(g,bx+A.hx,5.6+hb,1.2,1.8,iron); PX(g,bx+A.hx,5.6+hb,1.2,0.6,vio); }
  for(const s of [-1,1]){
    QSTROKE(g,16+s*6.5+A.hx,7+hb, 16+s*9.5+A.hx,4+hb, 16+s*10.5+A.hx,0.5+hb, 1.6, bone);
    QSTROKE(g,16+s*6.5+A.hx,6.2+hb, 16+s*9+A.hx,4+hb, 16+s*10+A.hx,1+hb, 0.5, vio);
    ELL(g,16+s*10.5+A.hx,0.5+hb,0.7,1.0,vio); ELL(g,16+s*10.5+A.hx,0.2+hb,0.35,0.4,"#fff");
    // second smaller horn + violet ring bands
    QSTROKE(g,16+s*5.2+A.hx,7.5+hb, 16+s*7.5+A.hx,5+hb, 16+s*8.4+A.hx,2.6+hb, 0.9, bone);
    PX(g,16+s*7.2+A.hx-0.5,4.6+hb,1.4,0.7,vio);
  }
  GEM(g,16+A.hx,3.4+hb,0.9,vio);
};

/* ============ 4. INFERNAL OVERLORD — true magma sovereign ============ */
D.infernal_overlord = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const hide="#1c0f08", dk="#0a0503", lite="#4a2a18";
  const grn="#39ff6a", grnL="#c8ffd8", grnD="#0e5a22", gold="#8a6410";
  auraHD(g,hb,"rgba(57,255,106,0.26)","rgba(10,60,25,0.16)");
  ELL(g,4,16,0.5,0.5,grn); ELL(g,28,12,0.5,0.5,"#fff");
  const fl=(P.f%2===0);
  // green flame mane behind: dark smoke + layered flame tongues
  HAIRBACK(g,16,8,30,17,14,hide,0,0);
  for(const [dx,w,h] of [[-6,3,7],[-3,3.6,9],[0,4,10],[3,3.6,9],[6,3,7]]){
    g.fillStyle=grnD; g.beginPath();
    g.moveTo((16+dx-w/2)*S,(12)*S); g.quadraticCurveTo((16+dx)*S,((12-h))*S,(16+dx+w/2)*S,(12)*S);
    g.quadraticCurveTo((16+dx)*S,(10)*S,(16+dx-w/2)*S,(12)*S); g.fill();
  }
  for(const [dx,w,h] of [[-4,2,5],[-1.4,2.4,7],[1.4,2.4,7],[4,2,5]]){
    g.fillStyle=grn; g.beginPath();
    g.moveTo((16+dx-w/2)*S,(12)*S); g.quadraticCurveTo((16+dx)*S,((12-h))*S,(16+dx+w/2)*S,(12)*S);
    g.quadraticCurveTo((16+dx)*S,(10.5)*S,(16+dx-w/2)*S,(12)*S); g.fill();
  }
  ELL(g,16,9.5,3.2,2.4,"rgba(57,255,106,0.4)");
  // side flame-jets flanking the skull
  for(const s of [-1,1]){
    g.fillStyle=grnD; g.beginPath();
    g.moveTo((16+s*6.5)*S,(12)*S); g.quadraticCurveTo((16+s*8)*S,(6)*S,(16+s*7)*S,(1.5)*S);
    g.quadraticCurveTo((16+s*6)*S,(6)*S,(16+s*5)*S,(12)*S); g.fill();
    g.fillStyle=grn; g.beginPath();
    g.moveTo((16+s*6.5)*S,(11)*S); g.quadraticCurveTo((16+s*7.4)*S,(6.5)*S,(16+s*6.9)*S,(3)*S);
    g.quadraticCurveTo((16+s*6.2)*S,(6.5)*S,(16+s*5.7)*S,(11)*S); g.fill();
  }
  // fire tail: barbed tail curling from behind the hip, flame-tipped
  RIBBON(g,[[22,30],[26,32],[28.5,29]], [2.2,1.8,1.2], dk);
  g.fillStyle=dk; g.beginPath();
  g.moveTo((28.5)*S,(29)*S); g.lineTo((30.5)*S,(28)*S); g.lineTo((29.5)*S,(30.5)*S); g.closePath(); g.fill();
  ELL(g,30.5,26.5,1.8,2.2,grnD); ELL(g,30.5,26.0,1.0,1.3,grn); ELL(g,30.4,25.6,0.4,0.5,grnL);
  ELL(g,30.5,26.5,2.8,3.2,"rgba(57,255,106,0.3)");
  // digitigrade legs: charred thigh, green cracks, cloven hooves
  for(const s of [-1,1]){
    const lx=s<0?12.3+A.lx:19.7+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,29+ld],[lx+s*0.8,34+ld]],2.8,hide);
    STROKE(g,[[lx+s*0.8,34+ld],[lx,39+ld]],2.6,dk);
    QSTROKE(g,lx,31+ld, lx+s*0.5,33+ld, lx+s*0.8,35+ld, 0.5, grn);
    ELL(g,lx-1.0,42.5+ld,1.5,1.2,dk); ELL(g,lx+1.0,42.5+ld,1.5,1.2,dk);
    ELL(g,lx,41.8+ld,0.9,0.5,grn);
    // green fire licking up from each hoof
    g.fillStyle=grnD; g.beginPath();
    g.moveTo((lx-1.2)*S,(42+ld)*S); g.quadraticCurveTo((lx-0.6)*S,(39.5+ld)*S,(lx)*S,(42+ld)*S);
    g.quadraticCurveTo((lx+0.2)*S,(40.8+ld)*S,(lx+1.2)*S,(42+ld)*S); g.closePath(); g.fill();
    ELL(g,lx,41.2+ld,0.6,0.9,grn); ELL(g,lx,40.9+ld,0.25,0.35,grnL);
  }
  // hulking torso: cracked obsidian hide + rib ridges + furnace heart
  ELL(g,16,21,8.6,6.6,dk);
  ELL(g,16,20,7.4,5.2,hide); ELL(g,16,18.8,6.2,1.8,lite);
  for(let r=0;r<3;r++){ QSTROKE(g,10.5,19+r*2.2, 16,20+r*2.2, 21.5,19+r*2.2, 0.4, "#0a0503"); }
  QSTROKE(g,11.5,18.5, 13,21, 11.8,24, 0.5, grn);
  QSTROKE(g,20.5,18.5, 19,21, 20.2,24, 0.5, grn);
  ELL(g,16,21.8,4.6,3.0,"#04140a");
  ELL(g,16,21.8,3.6,2.0,grnD); ELL(g,16,21.6,2.4,1.2,grn); ELL(g,16,21.4,1.2,0.6,grnL);
  if(P.atk){ ELL(g,16,21.8,5.4,3.6,"rgba(57,255,106,0.4)"); }
  // flame eruption behind the shoulders on attack
  if(P.atk){
    for(const [dx,w,h] of [[-8,2.4,6],[8,2.4,6],[-5,2,4.4],[5,2,4.4]]){
      g.fillStyle=grn; g.beginPath();
      g.moveTo((16+dx-w/2)*S,(16)*S); g.quadraticCurveTo((16+dx)*S,((16-h))*S,(16+dx+w/2)*S,(16)*S);
      g.quadraticCurveTo((16+dx)*S,(14)*S,(16+dx-w/2)*S,(16)*S); g.fill();
    }
    ELL(g,16,13,7,5,"rgba(57,255,106,0.3)");
  }
  // orbiting green embers
  for(let i=0;i<4;i++){
    const a=P.t*2.2+i*1.57;
    const ex=16+Math.cos(a)*10.5, ey=24+Math.sin(a)*9;
    ELL(g,ex,ey,0.7,0.9,grnD); ELL(g,ex,ey-0.2,0.35,0.4,grn);
  }
  // jagged pauldrons: broken obsidian + green molten rim
  for(const s of [-1,1]){
    const px=16+s*9;
    g.fillStyle=dk; g.beginPath();
    g.moveTo((px-3.6)*S,13*S); g.lineTo((px-1)*S,10.5*S); g.lineTo((px+1)*S,12*S); g.lineTo((px+3.6)*S,11*S);
    g.lineTo((px+3)*S,16*S); g.lineTo((px-3)*S,16*S); g.closePath(); g.fill();
    QSTROKE(g,px-3,15.6, px,16.2, px+3,15.6, 0.6, grn);
    ELL(g,px,17.8,1.6,0.8,grn);
    // green flame erupting from the pauldron top
    g.fillStyle=grnD; g.beginPath();
    g.moveTo((px-1.6)*S,(12)*S); g.quadraticCurveTo(px*S,(8.5)*S,(px+1.6)*S,(12)*S);
    g.quadraticCurveTo(px*S,(10.8)*S,(px-1.6)*S,(12)*S); g.fill();
    ELL(g,px,10.2,0.8,1.2,grn); ELL(g,px,9.8,0.35,0.45,grnL);
  }
  // arms: heavy + clawed; right hefts slag maul wreathed in green flame
  const sm=P.atk?-5:0;
  STROKE(g,[[7+A.lax,18+A.la+sm],[6+A.lax,26+A.la+sm]],2.6,hide);
  STROKE(g,[[6+A.lax,26+A.la+sm],[6+A.lax,30+A.la+sm]],2.2,dk);
  ELL(g,6+A.lax,29+A.la+sm,1.6,1.6,"rgba(57,255,106,0.45)"); // flaming left fist
  ELL(g,6+A.lax,28.6+A.la+sm,0.9,1.1,grn); ELL(g,6+A.lax,28.3+A.la+sm,0.4,0.45,grnL);
  for(let c=0;c<3;c++) STROKE(g,[[5.4+c*0.9+A.lax,30+A.la+sm],[5.2+c*0.9+A.lax,32.5+A.la+sm]],0.55,"#e8e0d0");
  STROKE(g,[[25+A.rax,18+A.ra+sm],[25.5+A.rax,26+A.ra+sm]],2.6,hide);
  STROKE(g,[[25.5+A.rax,26+A.ra+sm],[25.5+A.rax,13+A.ra+sm]],1.3,"#3a2412");
  ELL(g,25.5+A.rax,9+A.ra+sm,3.4,4.4,"rgba(57,255,106,0.45)");
  PX(g,23.5+A.rax,6+A.ra+sm,4,5,hide); PX(g,23.5+A.rax,6+A.ra+sm,4,1,grn);
  ELL(g,25.5+A.rax,6.5+A.ra+sm,2.6,2.6,grnD); ELL(g,25.5+A.rax,6.5+A.ra+sm,1.6,1.6,grn); ELL(g,25.5+A.rax,6.2+A.ra+sm,0.7,0.7,grnL);
  // bestial head: heavy muzzle, fanged grill, scarred brow — no pretty face
  ELL(g,16+A.hx,9.6+hb,6.6,5.6,hide);
  ELL(g,16+A.hx,8.2+hb,5.6,2.2,lite);
  // muzzle block
  PX(g,12.5+A.hx,10.5+hb,7,4,dk); PX(g,12.5+A.hx,10.5+hb,7,1,hide);
  // burning green slit eyes (no whites)
  for(const s of [-1,1]){
    const ex=16+s*2.6+A.hx;
    ELL(g,ex,8.8+hb,1.9,1.0,"#04140a");
    ELL(g,ex,8.9+hb,1.3,0.55,grn); ELL(g,ex,8.9+hb,0.5,0.4,grnL);
    QSTROKE(g,ex-2,7.6+hb, ex,7.0+hb, ex+2,7.6+hb, 0.7, dk);
  }
  // fanged maw: shut grill, gaping green throat on atk
  if(!P.atk){
    PX(g,13+A.hx,12.6+hb,6,1.2,"#04140a");
    for(let x=0;x<5;x++){ PX(g,13.4+x*1.1+A.hx,12.2+hb,0.5,0.8,"#e8e0d0"); PX(g,13.4+x*1.1+A.hx,13.4+hb,0.5,0.6,"#e8e0d0"); }
  } else {
    ELL(g,16+A.hx,13.6+hb,3.6,2.6,"#04140a");
    for(let x=0;x<7;x++){ ELL(g,13.4+x*0.85+A.hx,11.8+hb,0.35,0.7,"#fff"); ELL(g,13.4+x*0.85+A.hx,15.2+hb,0.35,0.6,"#e8e0d0"); }
    ELL(g,16+A.hx,14+hb,1.8,1.2,grn); ELL(g,16+A.hx,13.8+hb,0.8,0.5,grnL);
    ELL(g,16+A.hx,10+hb,4.4,3.4,"rgba(57,255,106,0.4)");
  }
  QSTROKE(g,11+A.hx,9+hb, 10+A.hx,10.5+hb, 11+A.hx,12+hb, 0.4, "#3a1a0a");
  // great curling ram horns
  for(const s of [-1,1]){
    QSTROKE(g,16+s*5+A.hx,8+hb, 16+s*9+A.hx,5+hb, 16+s*8+A.hx,1+hb, 1.8, "#241410");
    QSTROKE(g,16+s*5+A.hx,8+hb, 16+s*9+A.hx,5+hb, 16+s*8+A.hx,1+hb, 0.6, lite);
    ELL(g,16+s*8+A.hx,1+hb,1.0,1.4,grn); ELL(g,16+s*8+A.hx,0.7+hb,0.4,0.5,grnL);
  }
};

/* ============ 5. JOTUNN JARL — true frost giant ============ */
D.jotunn_jarl = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#a8c0d4", dk="#4a6076", deep="#2a3a4a", lite="#e8f4ff", fur="#ded5c2", furD="#8a7a62";
  const gold="#d8a018", ice="#7fd4ff";
  auraHD(g,hb,"rgba(140,190,240,0.30)","rgba(220,245,255,0.14)");
  ELL(g,4,16,0.45,0.45,"#fff"); ELL(g,28,20,0.4,0.4,ice);
  const sn=(P.f%4);
  ELL(g,6+sn,8+((P.f*2)%20),0.35,0.35,"#fff"); ELL(g,24-sn,12+((P.f*3)%18),0.35,0.35,lite);
  // stride legs: fixed hips under a fur war-skirt, knees, planting fur boots —
  // the skirt keeps the hip joints covered so the legs can't detach
  const ST=Stride(P);
  g.fillStyle=fur; g.beginPath();
  g.moveTo(10*S,26*S); g.lineTo(22*S,26*S); g.lineTo(21*S,32*S); g.lineTo(11*S,32*S); g.closePath(); g.fill();
  STROKE(g,[[12.5,26.5],[12.5,31.5]],0.5,furD); STROKE(g,[[16,26.8],[16,31.8]],0.5,furD); STROKE(g,[[19.5,26.5],[19.5,31.5]],0.5,furD);
  GEM(g,16,27.2,0.9,ice);
  for(const s of [-1,1]){
    const L=s<0;
    const hx=(L?12.5:19.5)+ST.roll*0.5;
    const fx=hx+(L?ST.lfx:ST.rfx)*0.9, fy=42.5+(L?ST.lfy:ST.rfy)*0.9;
    const k=LegSeg(g,hx,26.5,fx,fy,s*1.0,3.4,skin,skin);
    STROKE(g,[[hx-0.9,28],[k[0]-0.9,k[1]]],0.8,lite);
    STROKE(g,[[hx+s,29.5],[k[0]+s,k[1]]],0.35,dk); // war paint down the thigh
    STROKE(g,[[fx,fy-4],[fx,fy-0.5]],3.4,fur); // fur boot rides the foot
    QSTROKE(g,fx,fy-3.5, fx,fy-2, fx,fy-0.5, 0.4, furD);
    ELL(g,fx,fy+1,3.0,1.2,"#241a12");
    PX(g,fx-2,fy+0.6,1.2,0.8,ice); PX(g,fx+0.8,fy+0.6,1.2,0.8,ice); // ice cleats
  }
  if(P.moving&&ST.plant!==0){ // snow kicked up by the planted boot
    const px=(ST.plant<0?12.5:19.5)+ST.roll*0.5+(ST.plant<0?ST.lfx:ST.rfx)*0.9;
    ELL(g,px-2,43.5,1.8,0.8,"rgba(232,244,255,0.6)"); ELL(g,px+2,43.5,2.2,1.0,"rgba(232,244,255,0.5)");
    ELL(g,px,42.2,0.7,0.9,lite);
  }
  // barrel torso: bare glacier skin, rune scars, fur mantle, war belt + skull trophy
  ELL(g,16,21.5,8.8,6.4,skin);
  ELL(g,16,20,7.4,4.6,lite); ELL(g,16,22.5,6.6,4.2,"#8aa8c0");
  QSTROKE(g,12,19.5, 12.5,22, 12,24.5, 0.4, dk);
  QSTROKE(g,20,19.5, 19.5,22, 20,24.5, 0.4, dk);
  ELL(g,13.5,20.5,0.9,1.3,ice); ELL(g,13.5,20.3,0.35,0.4,"#fff"); // ice rune scar
  ELL(g,18.8,22.8,0.7,1.0,"#5a2a2a"); // old wound
  STROKE(g,[[10.5,25.8],[21.5,25.8]],1.5,"#3a2a1a");
  PX(g,14.5,25.2,3,1.6,gold); GEM(g,16,26.0,0.9,ice);
  ELL(g,11,25.6,1.4,1.4,"#e8e0d0"); ELL(g,11,25.6,0.4,0.4,dk); // skull trophy on belt
  g.strokeStyle=fur; g.lineWidth=2.6*S; g.beginPath();
  g.moveTo(7*S,16*S); g.quadraticCurveTo(16*S,13.2*S,25*S,16*S); g.stroke();
  g.strokeStyle="#fff"; g.lineWidth=0.7*S; g.beginPath();
  g.moveTo(7.5*S,15.2*S); g.quadraticCurveTo(16*S,12.6*S,24.5*S,15.2*S); g.stroke();
  for(let k=0;k<5;k++) ELL(g,10+k*3,16.4,0.7,0.9,furD);
  // slab pauldrons: split glacier ice
  for(const s of [-1,1]){
    g.fillStyle="#5a7a9a"; g.beginPath();
    g.moveTo((16+s*6.4)*S,11*S); g.lineTo((16+s*12.4)*S,12*S); g.lineTo((16+s*11)*S,17*S); g.lineTo((16+s*6.8)*S,16*S); g.closePath(); g.fill();
    ELL(g,16+s*9.2,13.4,2.4,2.0,skin); ELL(g,16+s*9.2,12.8,1.6,1.0,lite);
    QSTROKE(g,16+s*9.2,14, 16+s*9.2,16, 16+s*9.2,18, 0.4, dk);
  }
  // left arm: bare + fur bracer + ice knuckles
  STROKE(g,[[7+A.lax,18+A.la],[6.5+A.lax,25+A.la]],2.4,skin);
  STROKE(g,[[6.5+A.lax,25+A.la],[6.5+A.lax,29+A.la]],2.0,fur);
  ELL(g,6.5+A.lax,30.5+A.la,1.7,1.4,skin);
  PX(g,5.5+A.lax,29.6+A.la,2,0.8,ice);
  // right arm hefts colossal ice maul
  const ax2=P.atk?-6:0;
  STROKE(g,[[25+A.rax,18+A.ra+ax2],[25.5+A.rax,25+A.ra+ax2]],2.4,skin);
  STROKE(g,[[25.5+A.rax,25+A.ra+ax2],[25.5+A.rax,10+A.ra+ax2]],1.3,"#3a2a1a");
  g.fillStyle="#9ab8d9"; g.beginPath();
  g.moveTo((21.5+A.rax)*S,(5+A.ra+ax2)*S); g.lineTo((29.5+A.rax)*S,(5+A.ra+ax2)*S);
  g.lineTo((28.5+A.rax)*S,(11+A.ra+ax2)*S); g.lineTo((22.5+A.rax)*S,(11+A.ra+ax2)*S); g.closePath(); g.fill();
  ELL(g,25.5+A.rax,6.5+A.ra+ax2,4.0,1.4,lite); ELL(g,25.5+A.rax,8+A.ra+ax2,3.4,1.6,"#5a7a9a");
  QSTROKE(g,22.5+A.rax,8+A.ra+ax2, 25.5+A.rax,8+A.ra+ax2, 28.5+A.rax,8+A.ra+ax2, 0.5, "#fff");
  PX(g,24+A.rax,5+A.ra+ax2,1,6,ice); PX(g,26.5+A.rax,5+A.ra+ax2,1,6,"#fff");
  // brutal head: heavy brow, deep eyes, snarling fanged mouth, scar
  ELL(g,16+A.hx,9.4+hb,6.2,5.4,skin);
  ELL(g,16+A.hx,7.6+hb,5.4,1.8,lite);
  PX(g,11.5+A.hx,7.8+hb,9,2.2,dk); // brow ridge shadow
  for(const s of [-1,1]){
    const ex=16+s*2.4+A.hx;
    ELL(g,ex,9.8+hb,1.5,1.3,"#0e2a3a");
    ELL(g,ex,9.9+hb,0.8,0.9,ice); ELL(g,ex,10.0+hb,0.4,0.55,"#061018"); ELL(g,ex-0.2,9.6+hb,0.28,0.28,"#fff");
  }
  QSTROKE(g,11+A.hx,7.4+hb, 13.5+A.hx,6.8+hb, 16+A.hx,6.8+hb, 0.8, "#c9bfae"); // brow fur
  QSTROKE(g,21+A.hx,7.4+hb, 18.5+A.hx,6.8+hb, 16+A.hx,6.8+hb, 0.8, "#c9bfae");
  QSTROKE(g,12.5+A.hx,8.5+hb, 13.5+A.hx,10+hb, 12.8+A.hx,11.5+hb, 0.4, "#7a2a2a"); // scar over left eye
  ELL(g,16+A.hx,11.2+hb,1.6,1.2,"#8a6a5a"); // broad nose
  // snarling mouth: broad grimace with teeth, open fanged maw on atk
  if(!P.atk){
    ELL(g,16+A.hx,13.6+hb,2.6,1.0,"#2a1a12");
    for(let x=0;x<5;x++){ ELL(g,14.2+x*0.9+A.hx,13.0+hb,0.32,0.6,"#fff"); }
    QSTROKE(g,13.6+A.hx,14.2+hb, 16+A.hx,14.6+hb, 18.4+A.hx,14.2+hb, 0.5, "#2a1a12");
  } else {
    ELL(g,16+A.hx,13.8+hb,2.6,1.8,"#2a1a12");
    for(let x=0;x<5;x++){ ELL(g,14+x*0.9+A.hx,12.6+hb,0.32,0.6,"#fff"); ELL(g,14+x*0.9+A.hx,14.9+hb,0.32,0.5,"#e8e0d0"); }
    ELL(g,16+A.hx,14.2+hb,1.0,0.6,"#8a2a2a");
  }
  // full frozen beard mass: hangs from the jaw (mouth stays visible), braided, gold rings, ice tips
  g.fillStyle="#dfe8ee"; g.beginPath();
  g.moveTo((12.5+A.hx)*S,(14.6+hb)*S);
  g.bezierCurveTo((11+A.hx)*S,(19+hb)*S,(12+A.hx)*S,(24+hb)*S,(13+A.hx)*S,(28.5+hb)*S);
  g.lineTo((19+A.hx)*S,(28.5+hb)*S);
  g.bezierCurveTo((20+A.hx)*S,(24+hb)*S,(21+A.hx)*S,(19+hb)*S,(19.5+A.hx)*S,(14.6+hb)*S);
  g.quadraticCurveTo((16+A.hx)*S,(16.2+hb)*S,(12.5+A.hx)*S,(14.6+hb)*S); g.fill();
  ELL(g,16+A.hx,15.2+hb,3.0,1.2,"#c9b6a4"); // chin shadow above the beard
  RIBBON(g,[[14+A.hx,15+hb],[13.6+A.hx,20+hb],[13.8+A.hx,25+hb]], [2.2,1.8,1.2], "#b8c8d8");
  RIBBON(g,[[18+A.hx,15+hb],[18.4+A.hx,20+hb],[18.2+A.hx,25+hb]], [2.2,1.8,1.2], "#b8c8d8");
  for(const by of [19,22.5,26]){ STROKE(g,[[12.8+A.hx,by+hb],[15+A.hx,by+hb]],0.55,gold); STROKE(g,[[17+A.hx,by+hb],[19.2+A.hx,by+hb]],0.55,gold); }
  ELL(g,14+A.hx,28.4+hb,1.0,0.9,ice); ELL(g,18+A.hx,28.4+hb,1.0,0.9,ice);
  // iron war-helm with nasal guard + mammoth tusk horns, fur trim
  ELL(g,16+A.hx,4.6+hb,6.4,2.0,"#3a3a42");
  ELL(g,16+A.hx,3.8+hb,5.6,1.1,"#5a5a62");
  PX(g,15.2+A.hx,4.5+hb,1.6,5,dk);
  ELL(g,16+A.hx,5.6+hb,6.4,0.7,fur);
  GEM(g,16+A.hx,4.2+hb,0.9,ice);
  for(const s of [-1,1]){
    QSTROKE(g,16+s*5.6+A.hx,4+hb, 16+s*9.5+A.hx,2+hb, 16+s*10.5+A.hx,-0.5+hb, 1.4, "#e8e0d0");
    QSTROKE(g,16+s*5.6+A.hx,3.4+hb, 16+s*9+A.hx,1.8+hb, 16+s*10+A.hx,-0.2+hb, 0.45, ice);
  }
};

/* ============ 6. LEVIATHAN — menacing abyssal king ============ */
D.leviathan = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const aby="#16324e", dk="#0a1826", deep="#050e18", lite="#4a7a9a", belly="#cfe4ee", glow="#7ff3ff";
  const maw="#4a0d12";
  auraHD(g,hb,"rgba(70,150,210,0.30)","rgba(20,60,110,0.16)");
  ELL(g,4,12,0.4,0.4,glow); ELL(g,28,8,0.5,0.5,"#fff");
  const sw0=Sg(P,0,1), sw1=Sg(P,2,1)*0.7;
  const pad=P.moving?[0,-1.4,0,1.4][P.f&3]:(P.atk?-1.6:Math.sin(P.t*1.5)*0.4);
  // ===== ONE fused whale mass: head + torso, no neck =====
  const cx=16+sw0;
  g.fillStyle=dk; g.beginPath();
  g.moveTo(cx*S,4.5*S);
  g.bezierCurveTo((cx-8.2)*S,5*S,(cx-8.6)*S,12*S,(cx-7.6)*S,20*S);
  g.bezierCurveTo((cx-6.8)*S,27*S,(cx-3.6)*S,31.5*S,(cx-1.6)*S,35.5*S);
  g.lineTo((cx+1.6)*S,35.5*S);
  g.bezierCurveTo((cx+3.6)*S,31.5*S,(cx+6.8)*S,27*S,(cx+7.6)*S,20*S);
  g.bezierCurveTo((cx+8.6)*S,12*S,(cx+8.2)*S,5*S,cx*S,4.5*S);
  g.closePath(); g.fill();
  g.fillStyle=aby; g.beginPath();
  g.moveTo(cx*S,5.5*S);
  g.bezierCurveTo((cx-7)*S,6*S,(cx-7.4)*S,12.5*S,(cx-6.5)*S,20*S);
  g.bezierCurveTo((cx-5.8)*S,26.5*S,(cx-3)*S,30.5*S,(cx-1.2)*S,34.5*S);
  g.lineTo((cx+1.2)*S,34.5*S);
  g.bezierCurveTo((cx+3)*S,30.5*S,(cx+5.8)*S,26.5*S,(cx+6.5)*S,20*S);
  g.bezierCurveTo((cx+7.4)*S,12.5*S,(cx+7)*S,6*S,cx*S,5.5*S);
  g.closePath(); g.fill();
  // pale crown + belly front
  ELL(g,cx,8.5,5.2,2.6,lite);
  g.fillStyle=belly; g.beginPath();
  g.moveTo((cx-3.4)*S,16*S);
  g.bezierCurveTo((cx-3.8)*S,22*S,(cx-2.6)*S,28*S,(cx-1.0)*S,32.5*S);
  g.lineTo((cx+1.0)*S,32.5*S);
  g.bezierCurveTo((cx+2.6)*S,28*S,(cx+3.8)*S,22*S,(cx+3.4)*S,16*S);
  g.quadraticCurveTo(cx*S,14.5*S,(cx-3.4)*S,16*S); g.closePath(); g.fill();
  // battle scars + glow spots + barnacles on the mass
  QSTROKE(g,cx-5.5,20, cx-4,22, cx-4.5,24.5, 0.4, "#8a2a2a");
  ELL(g,cx-5,21.5,0.6,0.6,glow); ELL(g,cx+5.2,22,0.6,0.6,glow);
  ELL(g,cx-4.5,18.5,0.5,0.5,belly); ELL(g,cx+4.8,19,0.5,0.5,belly);
  // dorsal fin: single swept triangle on the flank
  g.fillStyle=dk; g.beginPath();
  g.moveTo((cx+6.2)*S,24*S); g.lineTo((cx+10.5)*S,20.5*S); g.lineTo((cx+7.4)*S,26*S); g.closePath(); g.fill();
  ELL(g,cx+8.6,22.2,0.35,0.5,lite);
  // ===== proper flippers: TWO pairs — long pectoral paddles + smaller pelvic fins =====
  const pad2=P.moving?[0,1.4,0,-1.4][P.f&3]:(P.atk?1.4:-Math.sin(P.t*1.5)*0.4);
  for(const s of [-1,1]){
    const bx=cx+s*6.2, by=24+pad*(s<0?1:-1)*0.5;
    g.fillStyle=dk; g.beginPath();
    g.moveTo(bx*S,(by-2.2)*S);
    g.quadraticCurveTo((bx+s*5.5)*S,(by+1)*S,(bx+s*7.5)*S,(by+7.5)*S);
    g.quadraticCurveTo((bx+s*4.5)*S,(by+5)*S,(bx+s*1.5)*S,(by+3)*S);
    g.quadraticCurveTo(bx*S,(by+1)*S,bx*S,(by-2.2)*S);
    g.closePath(); g.fill();
    g.fillStyle=lite; g.beginPath();
    g.moveTo(bx*S,(by-1)*S);
    g.quadraticCurveTo((bx+s*4)*S,(by+1.5)*S,(bx+s*5.8)*S,(by+6)*S);
    g.quadraticCurveTo((bx+s*3.4)*S,(by+3.8)*S,(bx+s*1.2)*S,(by+2)*S);
    g.quadraticCurveTo(bx*S,(by+0.5)*S,bx*S,(by-1)*S);
    g.closePath(); g.fill();
    // second pair: smaller pelvic fins lower on the mass, stroking opposite
    const px2=cx+s*5.0, py2=29.5+pad2*(s<0?1:-1)*0.5;
    g.fillStyle=dk; g.beginPath();
    g.moveTo(px2*S,(py2-1.6)*S);
    g.quadraticCurveTo((px2+s*4)*S,(py2+0.8)*S,(px2+s*5.4)*S,(py2+5.4)*S);
    g.quadraticCurveTo((px2+s*3.2)*S,(py2+3.6)*S,(px2+s*1.0)*S,(py2+2.2)*S);
    g.quadraticCurveTo(px2*S,(py2+0.6)*S,px2*S,(py2-1.6)*S);
    g.closePath(); g.fill();
    g.fillStyle=lite; g.beginPath();
    g.moveTo(px2*S,(py2-0.6)*S);
    g.quadraticCurveTo((px2+s*2.8)*S,(py2+1.2)*S,(px2+s*4.2)*S,(py2+4.4)*S);
    g.quadraticCurveTo((px2+s*2.4)*S,(py2+2.8)*S,(px2+s*0.8)*S,(py2+1.4)*S);
    g.quadraticCurveTo(px2*S,(py2+0.2)*S,px2*S,(py2-0.6)*S);
    g.closePath(); g.fill();
  }
  // ===== proper tail: narrow peduncle + ONE notched fluke crescent =====
  RIBBON(g,[[cx-1.4+sw1*0.4,33],[cx+sw1*0.6,35.5],[cx+sw1*0.8,37.5]], [2.6,2.2,1.8], dk);
  g.fillStyle=dk; g.beginPath();
  const fy=38.5+sw1*0.3;
  g.moveTo((cx-9)*S,(fy+2.5)*S);
  g.quadraticCurveTo((cx-5)*S,(fy-0.5)*S,cx*S,(fy+0.8)*S);
  g.quadraticCurveTo((cx+5)*S,(fy-0.5)*S,(cx+9)*S,(fy+2.5)*S);
  g.quadraticCurveTo((cx+5)*S,(fy+1.8)*S,cx*S,(fy+3.2)*S);
  g.quadraticCurveTo((cx-5)*S,(fy+1.8)*S,(cx-9)*S,(fy+2.5)*S);
  g.closePath(); g.fill();
  g.strokeStyle=lite; g.lineWidth=0.5*S; g.beginPath();
  g.moveTo((cx-9)*S,(fy+2.5)*S);
  g.quadraticCurveTo((cx-5)*S,(fy-0.5)*S,cx*S,(fy+0.8)*S);
  g.quadraticCurveTo((cx+5)*S,(fy-0.5)*S,(cx+9)*S,(fy+2.5)*S);
  g.stroke();
  ELL(g,cx-8.2,fy+2.2,0.6,0.5,lite); ELL(g,cx+8.2,fy+2.2,0.6,0.5,lite);
  // cruel face on the upper mass: heavy brow + slanted glow eyes
  for(const s of [-1,1]){
    ELL(g,cx+s*3.6,11.8,2.4,1.1,dk);
    ELL(g,cx+s*3.4,12.8,1.6,0.8,glow); ELL(g,cx+s*3.6,12.9,0.6,0.6,deep); ELL(g,cx+s*3.0,12.6,0.3,0.3,"#fff");
    QSTROKE(g,cx+s*5.6,10.8, cx+s*3.4,10.2, cx+s*1.4,10.8, 0.8, dk);
  }
  // blowhole + spout
  ELL(g,cx,4.6,1.2,0.7,dk);
  if(P.atk||P.moving){ ELL(g,cx,2.6,1.0,1.4,lite); ELL(g,cx,1.2,1.5,1.1,"rgba(191,232,255,0.6)"); ELL(g,cx+1.8,0.8,0.6,0.6,"#fff"); }
  // maw across the mass: grim shut line, or gaping toothed whale-maw on atk
  if(!P.atk){
    QSTROKE(g,cx-5.5,15.5, cx,16.4, cx+5.5,15.5, 0.7, maw);
    PX(g,cx-2.5,15.8,1,0.9,"#fff"); PX(g,cx+1.5,15.8,1,0.9,"#fff");
  } else {
    ELL(g,cx,16.5,5.2,3.6,maw);
    for(let x=0;x<8;x++){ ELL(g,cx-4.4+x*1.25,14.2,0.4,0.8,"#fff"); ELL(g,cx-4.4+x*1.25,18.8,0.4,0.7,"#e8e0d0"); }
    ELL(g,cx,17.2,2.4,1.4,"#ff5a5a"); ELL(g,cx,17.0,1.2,0.6,"#7a1020");
    ELL(g,cx,12,6.0,4.4,"rgba(127,243,255,0.35)");
  }
};

/* ============ 7. RESERVOIR LEVIATHAN — gentle guardian ============ */
D.reservoir_leviathan = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const mid="#5aa8d8", dk="#2a6a9a", deep="#174a72", lite="#cfeeff", belly="#f4fbff";
  const gold="#d8a018", goldL="#f6d34e", pearl="#ffffff";
  auraHD(g,hb,"rgba(140,210,245,0.30)","rgba(220,245,255,0.16)");
  ELL(g,4,14,0.5,0.5,lite); ELL(g,28,10,0.5,0.5,"#fff"); ELL(g,26,32,0.4,0.4,goldL);
  ELL(g,16,44,9,1.2,"rgba(191,232,255,0.5)"); ELL(g,16,44,6,0.7,"#fff");
  const sw0=Sg(P,0,1)*0.6, sw1=Sg(P,2,1)*0.5;
  const pad=P.moving?[0,-1,0,1][P.f&3]*0.7:Math.sin(P.t*1.5)*0.5;
  // ===== ONE fused gentle whale mass: head + torso, no neck =====
  const cx=16+sw0;
  g.fillStyle=dk; g.beginPath();
  g.moveTo(cx*S,5*S);
  g.bezierCurveTo((cx-8.4)*S,5.5*S,(cx-8.8)*S,13*S,(cx-7.8)*S,21*S);
  g.bezierCurveTo((cx-7)*S,28*S,(cx-3.8)*S,32*S,(cx-1.6)*S,36*S);
  g.lineTo((cx+1.6)*S,36*S);
  g.bezierCurveTo((cx+3.8)*S,32*S,(cx+7)*S,28*S,(cx+7.8)*S,21*S);
  g.bezierCurveTo((cx+8.8)*S,13*S,(cx+8.4)*S,5.5*S,cx*S,5*S);
  g.closePath(); g.fill();
  g.fillStyle=mid; g.beginPath();
  g.moveTo(cx*S,6*S);
  g.bezierCurveTo((cx-7.2)*S,6.5*S,(cx-7.6)*S,13.5*S,(cx-6.7)*S,21*S);
  g.bezierCurveTo((cx-6)*S,27*S,(cx-3.2)*S,31*S,(cx-1.2)*S,35*S);
  g.lineTo((cx+1.2)*S,35*S);
  g.bezierCurveTo((cx+3.2)*S,31*S,(cx+6)*S,27*S,(cx+6.7)*S,21*S);
  g.bezierCurveTo((cx+7.6)*S,13.5*S,(cx+7.2)*S,6.5*S,cx*S,6*S);
  g.closePath(); g.fill();
  // pale crown + round pearl belly
  ELL(g,cx,9,5.4,2.8,lite);
  g.fillStyle=belly; g.beginPath();
  g.moveTo((cx-3.6)*S,17*S);
  g.bezierCurveTo((cx-4)*S,23*S,(cx-2.8)*S,29*S,(cx-1.0)*S,33*S);
  g.lineTo((cx+1.0)*S,33*S);
  g.bezierCurveTo((cx+2.8)*S,29*S,(cx+4)*S,23*S,(cx+3.6)*S,17*S);
  g.quadraticCurveTo(cx*S,15.5*S,(cx-3.6)*S,17*S); g.closePath(); g.fill();
  ELL(g,cx-3.5,20,0.7,0.7,pearl); ELL(g,cx+3.5,20,0.7,0.7,pearl);
  // small rounded dorsal nub on the flank
  ELL(g,cx+6.8,23,1.4,1.8,lite); ELL(g,cx+6.8,22.6,0.5,0.5,"#fff");
  // ===== TWO flipper pairs: short paddle fins + smaller pelvic fins stroking opposite =====
  const pad2=P.moving?[0,1,0,-1][((P.f+2)&3)]*0.7:-Math.sin(P.t*1.5)*0.5;
  for(const s of [-1,1]){
    const bx=cx+s*6.4, by=25+pad*(s<0?1:-1)*0.5;
    g.fillStyle=mid; g.beginPath();
    g.moveTo(bx*S,(by-2)*S);
    g.quadraticCurveTo((bx+s*4.2)*S,(by+0.5)*S,(bx+s*5.6)*S,(by+5)*S);
    g.quadraticCurveTo((bx+s*3)*S,(by+3.6)*S,(bx+s*1.2)*S,(by+2.4)*S);
    g.quadraticCurveTo(bx*S,(by+0.6)*S,bx*S,(by-2)*S);
    g.closePath(); g.fill();
    ELL(g,bx+s*2.6,by+1.2,1.2,1.6,lite);
    // second pair: smaller pelvic paddles lower on the mass
    const qx=cx+s*5.2, qy=30+pad2*(s<0?1:-1)*0.5;
    g.fillStyle=mid; g.beginPath();
    g.moveTo(qx*S,(qy-1.4)*S);
    g.quadraticCurveTo((qx+s*3)*S,(qy+0.4)*S,(qx+s*4)*S,(qy+3.6)*S);
    g.quadraticCurveTo((qx+s*2.2)*S,(qy+2.6)*S,(qx+s*0.9)*S,(qy+1.7)*S);
    g.quadraticCurveTo(qx*S,(qy+0.4)*S,qx*S,(qy-1.4)*S);
    g.closePath(); g.fill();
    ELL(g,qx+s*1.8,qy+0.9,0.8,1.1,lite);
  }
  // ===== broad rounded tail: peduncle + ONE soft fluke crescent =====
  RIBBON(g,[[cx-1.4+sw1*0.4,33.5],[cx+sw1*0.6,36],[cx+sw1*0.8,38]], [2.8,2.4,2.0], mid);
  g.fillStyle=mid; g.beginPath();
  const fy=39+sw1*0.3;
  g.moveTo((cx-8.5)*S,(fy+2.2)*S);
  g.quadraticCurveTo((cx-4.5)*S,(fy-0.8)*S,cx*S,(fy+0.6)*S);
  g.quadraticCurveTo((cx+4.5)*S,(fy-0.8)*S,(cx+8.5)*S,(fy+2.2)*S);
  g.quadraticCurveTo((cx+4.5)*S,(fy+1.6)*S,cx*S,(fy+2.8)*S);
  g.quadraticCurveTo((cx-4.5)*S,(fy+1.6)*S,(cx-8.5)*S,(fy+2.2)*S);
  g.closePath(); g.fill();
  ELL(g,cx-6,fy+1.2,2.6,1.0,lite); ELL(g,cx+6,fy+1.2,2.6,1.0,lite);
  // kind face on the upper mass: closed happy eyes + blush + smile
  for(const s of [-1,1]){
    const ex=cx+s*3.2;
    QSTROKE(g,ex-1.3,12.6, ex,13, ex+1.3,12.6, 0.55, "#0e4a6a");
    ELL(g,ex-s*1.6,13.8,0.9,0.4,"rgba(255,150,170,0.6)");
  }
  if(!P.atk){ QSTROKE(g,cx-2,16.4, cx,17.2, cx+2,16.4, 0.6, "#0e4a6a"); }
  else { ELL(g,cx,16.8,2.2,1.5,"#0e4a6a"); ELL(g,cx,17.1,1.1,0.7,"#ff9a9a"); }
  // blowhole + joyful droplet spout
  ELL(g,cx,5.2,1.2,0.7,dk);
  if(P.atk||P.moving){
    ELL(g,cx-1.5,3.2,0.8,1.2,lite); ELL(g,cx+1.5,3.2,0.8,1.2,lite); ELL(g,cx,1.8,1.2,1.4,lite);
    ELL(g,cx,1.4,0.5,0.5,"#fff");
  } else { ELL(g,cx,3.4,0.7,0.9,lite); }
  // lotus crown: soft petals, not horns
  for(const [dx,w,c] of [[-3,2.4,"#ffd9e8"],[-1,2.8,"#fff"],[1,2.8,"#ffd9e8"],[3,2.4,"#fff"]]){
    ELL(g,cx+dx,6.4,1.4,2.0,c);
    ELL(g,cx+dx,5.9,0.5,0.6,pearl);
  }
  ELL(g,cx,8.2,4.4,1.1,gold); GEM(g,cx,8.2,0.9,goldL);
  // pearl of the reservoir cradled against the flank
  ELL(g,cx-6.5,26+pad,2.2,2.2,"rgba(255,255,255,0.4)");
  ELL(g,cx-6.5,26+pad,1.4,1.4,pearl); ELL(g,cx-6.8,25.7+pad,0.5,0.5,"#fff");
};

/* ============ 8. WRAITH SOVEREIGN — detailed pale king ============ */
D.wraith_sovereign = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const ash="#17171e", dk="#0a0a0e", fold="#2e2e38", pale="#c9c9d4", bone="#e8e4d8";
  const soul="#9ae6a0", soulD="#2a5a34", rust="#6a4a2a";
  auraHD(g,hb,"rgba(160,170,180,0.22)","rgba(154,230,160,0.10)");
  ELL(g,4,16,0.4,0.4,pale); ELL(g,28,12,0.45,0.45,soul);
  const gl=P.moving?([0,1,0,-1][P.f&3]):0;
  const drift=Sg(P,0,1), drift2=Sg(P,2,1);
  // hovering: no legs — ragged shroud with PIXEL torn hem
  RIBBON(g,[[9+gl,20],[8.4+drift,28],[8+drift*1.3,36]], [7.6,6.4,4.6], ash);
  RIBBON(g,[[23+gl,20],[23.6+drift2,28],[24+drift2*1.3,36]], [7.6,6.4,4.6], ash);
  RIBBON(g,[[16+gl,21],[16+gl*0.5,29],[16+gl*0.5,37]], [9.5,8.0,5.5], ash);
  RIBBON(g,[[16+gl,21],[16+gl*0.5,28]], [4.5,3.6], fold);
  QSTROKE(g,12+gl,22, 12+gl,27, 12+gl,32, 0.5, dk);
  QSTROKE(g,20+gl,22, 20+gl,27, 20+gl,32, 0.5, dk);
  // pixel tears along the hem (crisp steps, not smooth tails)
  for(const [tx,tw,th] of [[6,2.4,3],[10,1.8,4.4],[14,2.2,3.2],[18,1.8,4.2],[22,2.4,3]]){
    PX(g,tx+gl+drift*0.4,37,tw,th,ash);
    PX(g,tx+gl+drift*0.4,37+th-0.8,tw,0.8,dk);
  }
  PX(g,9+gl,36,2,1,soul); PX(g,21+gl,35,1.4,1,soul);
  // waist: rusted chain belt + grave lock
  STROKE(g,[[11+gl,25],[21+gl,25]],0.9,rust);
  for(let k=0;k<6;k++) ELL(g,12+k*1.8+gl,25,0.45,0.45,"#3a2a1a");
  ELL(g,16+gl,25.6,1.2,1.4,"#3a3a42"); ELL(g,16+gl,25.5,0.5,0.6,dk);
  // high tattered collar
  g.fillStyle=ash; g.beginPath();
  g.moveTo(8*S,15*S); g.quadraticCurveTo(16*S,12.5*S,24*S,15*S);
  g.lineTo(23*S,19*S); g.quadraticCurveTo(16*S,16.5*S,9*S,19*S); g.closePath(); g.fill();
  ELL(g,9.5+gl,15,1.8,1.3,fold); ELL(g,22.5+gl,15,1.8,1.3,fold);
  // skeletal arms: bone + claws; left holds soul lantern, right rusted scythe
  STROKE(g,[[8.5+gl+A.lax,19+A.la],[7.5+gl+A.lax,25+A.la]],1.1,bone);
  for(let c=0;c<3;c++) STROKE(g,[[7.5+gl+A.lax,25+A.la],[6.8+c*0.8+gl+A.lax,27.5+A.la]],0.4,pale);
  ELL(g,7.5+gl+A.lax,28.5+A.la,2.2,2.6,"#1e1e26"); // lantern cage
  STROKE(g,[[7.5+gl+A.lax,26.5+A.la],[7.5+gl+A.lax,30.5+A.la]],0.3,rust);
  ELL(g,7.5+gl+A.lax,28.8+A.la,1.2,1.4,soulD); ELL(g,7.5+gl+A.lax,28.8+A.la,0.7,0.9,soul); ELL(g,7.4+gl+A.lax,28.5+A.la,0.3,0.3,"#fff");
  ELL(g,7.5+gl+A.lax,28.8+A.la,2.0,2.0,"rgba(154,230,160,0.35)");
  const up=P.atk?-6:0;
  STROKE(g,[[23.5+gl+A.rax,19+A.ra],[24+gl+A.rax,28+A.ra+up]],1.1,bone);
  for(let c=0;c<3;c++) STROKE(g,[[24+gl+A.rax,22+A.ra+up],[24.6+c*0.6+gl+A.rax,24+A.ra+up]],0.35,pale);
  STROKE(g,[[24+gl+A.rax,28+A.ra+up],[24+gl+A.rax,12+A.ra+up]],1.0,"#2a2018");
  // rusted scythe: heavy pitted blade, soul-honed edge
  g.fillStyle="#4a4a55"; g.beginPath();
  g.moveTo((24+gl+A.rax)*S,(12+A.ra+up)*S);
  g.quadraticCurveTo((30+gl+A.rax)*S,(10+A.ra+up)*S,(30.5+gl+A.rax)*S,(4.5+A.ra+up)*S);
  g.lineTo((29+gl+A.rax)*S,(4.8+A.ra+up)*S);
  g.quadraticCurveTo((28+gl+A.rax)*S,(9+A.ra+up)*S,(24+gl+A.rax)*S,(9.5+A.ra+up)*S);
  g.closePath(); g.fill();
  QSTROKE(g,24+gl+A.rax,11.5+A.ra+up, 27.5+gl+A.rax,9.5+A.ra+up, 30+gl+A.rax,5+A.ra+up, 0.45, soul);
  for(const ny of [7,9]){ PX(g,27.5+gl+A.rax,ny+A.ra+up,1,0.7,dk); }
  // deep hood + void face: no skin, two cold pin eyes, soul wisps
  ELL(g,16+gl+A.hx,9.6+hb,7.4,6.8,ash);
  ELL(g,16+gl+A.hx,8.2+hb,6.6,2.4,fold);
  ELL(g,16+gl+A.hx,10.6+hb,5.2,4.6,dk);
  for(const s of [-1,1]){
    const ex=16+s*1.9+gl+A.hx;
    ELL(g,ex,10.4+hb,0.9,1.2,pale); ELL(g,ex,10.5+hb,0.4,0.6,dk); ELL(g,ex-0.15,10.1+hb,0.2,0.2,"#fff");
    QSTROKE(g,ex,11.8+hb, ex+s*0.3,13+hb, ex+s*0.5,14.5+hb, 0.35, soul);
  }
  ELL(g,16+gl+A.hx,13.2+hb,1.6,0.5,"#050508");
  // rusted iron circlet (not a gold crown) + single grave-gem
  STROKE(g,[[10.5+gl+A.hx,6.2+hb],[21.5+gl+A.hx,6.2+hb]],0.9,rust);
  for(let k=0;k<4;k++) PX(g,11.5+k*2.6+gl+A.hx,5.8+hb,0.9,0.9,"#2a2018");
  GEM(g,16+gl+A.hx,6.2+hb,0.9,soulD,soul);
  // orbiting grave-shards: grey slabs with runes
  for(let i=0;i<3;i++){
    const a=P.t*1.5+i*2.1;
    const ox=16+gl+Math.cos(a)*8.5, oy=18+Math.sin(a)*5;
    PX(g,ox-0.7,oy-1,1.4,2,"#3a3a42"); PX(g,ox-0.7,oy-1,1.4,0.5,pale);
    ELL(g,ox,oy,0.3,0.5,soul);
  }
};

/* ============ 9. DRAUGR KING — keep shape, add detail ============ */
D.draugr_king = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const bone="#9aa09a", moss="#2a5a3a", mossL="#4a8a4a", rust="#6a5a3a";
  const gold="#ffd93d", glow="#7fd4ff", deep="#0e2a34";
  auraHD(g,hb,"rgba(120,180,160,0.26)","rgba(127,212,255,0.12)");
  ELL(g,4,18,0.4,0.4,glow); ELL(g,28,14,0.45,0.45,"#fff");
  // stride legs: fixed hips under a mail skirt, knees, planting boots —
  // the skirt keeps the hip joints covered so the legs can't detach
  const ST=Stride(P);
  PX(g,11.5,26,9,5,"#3a3a42"); PX(g,11.5,26,9,1.2,"#5a5a52");
  for(let r=0;r<2;r++){ for(let c=0;c<4;c++){ ELL(g,12.5+c*2,27.5+r*2,0.4,0.4,"#2e2e2a"); } } // skirt mail rings
  for(const s of [-1,1]){
    const L=s<0;
    const hx=(L?12.9:19.1)+ST.roll*0.5;
    const fx=hx+(L?ST.lfx:ST.rfx)*0.9, fy=40.5+(L?ST.lfy:ST.rfy)*0.8;
    const k=LegSeg(g,hx,27,fx,fy,s*0.8,2.6,bone,bone);
    STROKE(g,[[hx-0.7,28],[k[0]-0.7,k[1]]],0.6,"#c9c9c9");
    QSTROKE(g,k[0],k[1]+0.5, (k[0]+fx)/2,(k[1]+fy)/2, fx,fy-0.5, 0.5, moss); // seaweed shin wrap
    ELL(g,fx,fy+1,2.7,1.1,"#2e2a24");
    ELL(g,fx-1,fy+0.7,0.6,0.6,"#e8e4d8"); ELL(g,fx+1,fy+1.1,0.5,0.5,mossL); // barnacles
  }
  if(P.moving&&ST.plant!==0){ // brine kicked up by the planted boot
    const px=(ST.plant<0?12.9:19.1)+ST.roll*0.5+(ST.plant<0?ST.lfx:ST.rfx)*0.9;
    ELL(g,px-1.8,41.5,1.0,1.2,glow); ELL(g,px+1.8,41.5,0.8,1.0,"#bfe8ff");
  }
  // torso: rusted mail + seaweed drape + drowned gem
  ELL(g,16,22,7.8,6.2,"#3a3a42");
  ELL(g,16,20.6,6.6,4.6,"#5a5a52");
  ELL(g,16,19.4,5.6,1.6,"#8a8a7a");
  for(let r=0;r<4;r++){ for(let c=0;c<5;c++){ ELL(g,11.5+c*2+r%2,19+r*2.2,0.4,0.4,"#2e2e2a"); } } // mail rings
  RIBBON(g,[[10,20],[9,26],[9.5,31]], [2.2,1.8,1.0], moss);
  RIBBON(g,[[22,20],[23,26],[22.5,31]], [2.2,1.8,1.0], moss);
  ELL(g,16,22.5,2.2,2.4,deep); ELL(g,16,22.4,1.2,1.4,glow); ELL(g,15.8,22.0,0.4,0.4,"#fff");
  STROKE(g,[[11,26],[21,26]],0.9,rust);
  GEM(g,12,20,0.7,gold); GEM(g,20,20,0.7,glow);
  // kelp-mane pauldrons (signature): left kelp mass, right crab-shell
  ELL(g,7+A.lax,18+A.la,3.2,5.5,moss);
  ELL(g,6.5+A.lax,17+A.la,1.8,4.0,mossL);
  ELL(g,7+A.lax,15.5+A.la,1.6,1.2,"#7ac97a");
  ELL(g,25+A.rax,18+A.ra,3.2,4.6,"#5a3a2a");
  ELL(g,25+A.rax,17+A.ra,2.0,2.0,"#8a5a3a"); ELL(g,25+A.rax,16.6+A.ra,0.6,0.6,glow);
  // crab familiar on the shell shoulder
  ELL(g,25+A.rax,14.5+A.ra,1.8,1.4,"#c94a3a");
  ELL(g,24+A.rax,15.5+A.ra,0.9,0.7,"#e06a5a"); ELL(g,26+A.rax,15.5+A.ra,0.9,0.7,"#e06a5a");
  ELL(g,24.6+A.rax,14.3+A.ra,0.35,0.35,"#111"); ELL(g,25.4+A.rax,14.3+A.ra,0.35,0.35,"#111");
  // arms: drowned skin + kelp bracers; right hefts anchor blade
  STROKE(g,[[7+A.lax,24+A.la],[6.5+A.lax,29+A.la]],1.7,bone);
  STROKE(g,[[6.5+A.lax,25+A.la],[6.5+A.lax,28+A.la]],1.9,moss);
  ELL(g,6.5+A.lax,30+A.la,1.5,1.2,bone);
  const swm=P.atk?-5:0;
  STROKE(g,[[25+A.rax,24+A.ra+swm],[25.5+A.rax,29+A.ra+swm]],1.7,bone);
  STROKE(g,[[25.5+A.rax,27+A.ra+swm],[25.5+A.rax,13+A.ra+swm]],1.2,rust);
  ELL(g,25.5+A.rax,10.5+A.ra+swm,3.4,2.2,"#6a6a6a"); ELL(g,25.5+A.rax,10.0+A.ra+swm,3.4,0.7,"#c9c9c9");
  ELL(g,25.5+A.rax,13.5+A.ra+swm,1.0,1.6,rust);
  // crab-claw pommel
  ELL(g,26.5+A.rax,27+A.ra+swm,1.4,1.2,"#c94a3a"); ELL(g,26.5+A.rax,26.8+A.ra+swm,0.4,0.4,"#111");
  // head: drowned king, kelp crown, glowing eyes, weed beard
  HAIRBACK(g,16,2.5,14,13,10,moss,A.hx,hb);
  FACEOVAL(g,16+A.hx,9.6+hb,8.8,7,bone,"#6a6a62","#c9c9c9");
  for(const s of [-1,1]){
    const ex=16+s*2.3+A.hx;
    ELL(g,ex,9.6+hb,1.4,1.5,glow); ELL(g,ex,9.8+hb,0.55,0.8,deep); ELL(g,ex-0.2,9.3+hb,0.28,0.28,"#fff");
  }
  // kelp crown: low seaweed band + coral spikes + pearls
  ELL(g,16+A.hx,5.2+hb,6.2,1.5,moss);
  ELL(g,16+A.hx,4.8+hb,5.2,0.8,mossL);
  const corals=[[-4.5,"#4a8a4a"],[-1.5,"#ff8a7a"],[1.5,"#4a8a4a"],[4.5,"#ffb0a0"]];
  corals.forEach((cc,i)=>{
    const [dx,c]=cc;
    g.fillStyle=c; g.beginPath();
    g.moveTo((16+dx-1+A.hx)*S,(5+hb)*S);
    g.lineTo((16+dx+A.hx)*S,((2.5+(i%2))+hb)*S);
    g.lineTo((16+dx+1+A.hx)*S,(5+hb)*S); g.closePath(); g.fill();
  });
  GEM(g,13+A.hx,5.0+hb,0.7,gold); GEM(g,19+A.hx,5.0+hb,0.7,glow);
  QSTROKE(g,13.5+A.hx,12+hb, 13+A.hx,13.5+hb, 12.8+A.hx,15+hb, 0.8, moss); // weed beard locks
  QSTROKE(g,18.5+A.hx,12+hb, 19+A.hx,13.5+hb, 19.2+A.hx,15+hb, 0.8, moss);
  LIPS(g,16+A.hx,12.2+hb,2.4,"#3a4a42",P.atk);
  SIDELOCK(g,11.4+A.hx,6.2+hb, 10+A.hx,10+hb, 10.4+A.hx,14+hb, 1.7, moss, mossL);
  SIDELOCK(g,20.6+A.hx,6.2+hb, 22+A.hx,10+hb, 21.6+A.hx,14+hb, 1.7, moss, mossL);
};

/* ============ 10. PETER THE FALLEN — proper final god ============ */
D.peter_the_fallen = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const shroud="#d8d2c2", shd="#8a8478", deep="#3a372f", blood="#8a1e1e", bloodL="#c93b3b", rust="#6a4a2a", iron="#2a2a30";
  auraHD(g,hb,"rgba(200,190,170,0.25)","rgba(138,30,30,0.12)");
  ELL(g,16,45,9.5,1.5,"rgba(0,0,0,0.35)");
  const fl=(P.f%2===0);
  // charred wing-stumps: small ruined masses + crow feathers (not grand wings)
  for(const s of [-1,1]){
    ELL(g,16+s*7.5,20,2.6,5.0,"#241f1a");
    ELL(g,16+s*7.5,19,1.4,3.4,"#3a332c");
    for(let f=0;f<3;f++) ELL(g,16+s*(8.5+f*0.4),22+f*2.2,0.9,1.8,"#0e0c0a");
    ELL(g,16+s*6.5,16.5,1.0,1.0,blood); // weeping stump wound
  }
  // ring of rusted nails: broken thorn halo (no glow)
  for(let i=0;i<7;i++){
    const a=Math.PI*(1.08+i*0.14);
    const nx=16+Math.cos(a)*7.6, ny=3.2+Math.sin(a)*2.8+hb;
    if(i===3 && !P.atk) continue; // gap in the ring
    g.save(); g.translate(nx*S,ny*S); g.rotate(a+Math.PI/2);
    PX(g,-0.45,-1.8,0.9,3.6,rust); PX(g,-0.45,-1.8,0.9,0.9,"#2a1c10"); PX(g,-0.45,0.9,0.9,0.9,blood);
    g.restore();
    ELL(g,nx,ny,0.35,0.35,"#2a2018");
  }
  ELL(g,16,3.4+hb,7.2,0.5,"rgba(90,80,70,0.4)");
  // legs: shroud hem torn in pixel steps + bare penitent feet
  for(const s of [-1,1]){
    const lx=s<0?13.2+A.lx:18.8+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,32+ld],[lx,39+ld]],1.6,shd);
    ELL(g,lx,42.5+ld,1.8,0.9,"#caa87e");
    PX(g,lx-0.9,42.9+ld,1.8,0.5,"#8a6a4a");
  }
  // burial shroud: tall narrow drape, rope belt, chains, bleeding stigmata
  g.fillStyle=shd; g.beginPath();
  g.moveTo(9*S,16*S); g.bezierCurveTo(8*S,24*S,8.5*S,32*S,9*S,40*S);
  g.lineTo(23*S,40*S); g.bezierCurveTo(23.5*S,32*S,24*S,24*S,23*S,16*S);
  g.quadraticCurveTo(16*S,14*S,9*S,16*S); g.fill();
  g.fillStyle=shroud; g.beginPath();
  g.moveTo(10*S,16.5*S); g.bezierCurveTo(9.2*S,24*S,9.6*S,32*S,10*S,39*S);
  g.lineTo(22*S,39*S); g.bezierCurveTo(22.4*S,32*S,22.8*S,24*S,22*S,16.5*S);
  g.quadraticCurveTo(16*S,15*S,10*S,16.5*S); g.fill();
  // fold shadows
  QSTROKE(g,12,18, 12,28, 12,38, 0.6, shd);
  QSTROKE(g,20,18, 20,28, 20,38, 0.6, shd);
  // torn hem steps
  for(const [tx,tw] of [[10,2.5],[14,2],[18,2.5]]){ PX(g,tx,39,tw,2,shd); }
  // rope belt + chains + lock
  STROKE(g,[[10.5,26],[21.5,26]],0.8,"#5a4a33");
  QSTROKE(g,11,20, 16,23, 21,20, 0.5, "#4a4a52");
  QSTROKE(g,11,22, 16,25, 21,22, 0.5, "#4a4a52");
  for(let k=0;k<7;k++) ELL(g,11.5+k*1.7,21.2+(k%2)*2,0.35,0.35,"#2a2a30");
  ELL(g,16,26.4,1.3,1.5,iron); ELL(g,16,26.3,0.5,0.6,"#0a0a0c");
  // three weeping stigmata down the chest
  for(const wy of [19,22.5,26]){
    ELL(g,16,wy,1.1,1.4,blood); ELL(g,16,wy-0.2,0.5,0.6,bloodL);
    QSTROKE(g,16,wy+1, 16,wy+2.2, 16,wy+3.2, 0.4, blood);
    ELL(g,16,wy+3.4,0.4,0.5,blood);
  }
  // left hand: clasped in prayer, rope-bound wrist
  STROKE(g,[[9+A.lax,20+A.la],[8+A.lax,26+A.la]],1.4,shroud);
  ELL(g,8+A.lax,27+A.la,1.4,1.8,"#caa87e");
  STROKE(g,[[8+A.lax,25.5+A.la],[8+A.lax,27.5+A.la]],0.4,"#5a4a33");
  // right hand grips inverted-cross greatblade point-down
  const swM=P.atk?-5:0;
  STROKE(g,[[23+A.rax,20+A.ra],[24+A.rax,26+A.ra+swM]],1.4,shroud);
  ELL(g,24+A.rax,27+A.ra+swM,1.4,1.6,"#caa87e");
  STROKE(g,[[24+A.rax,25+A.ra+swM],[24+A.rax,14+A.ra+swM]],1.2,"#4a3626"); // rope-wrapped haft
  QSTROKE(g,24+A.rax,24+A.ra+swM, 24+A.rax,19+A.ra+swM, 24+A.rax,15+A.ra+swM, 0.3, "#6a5a44");
  // inverted cross guard + blackened blade
  PX(g,21+A.rax,13+A.ra+swM,6,1.6,iron); PX(g,21+A.rax,13+A.ra+swM,6,0.5,"#5a5a62");
  PX(g,23.2+A.rax,14.6+A.ra+swM,1.6,20,"#1e1e24");
  PX(g,23.2+A.rax,14.6+A.ra+swM,0.5,20,"#4a4a52");
  g.fillStyle="#3a3a42"; g.beginPath();
  g.moveTo((23+A.rax)*S,(34.6+A.ra+swM)*S); g.lineTo((25+A.rax)*S,(34.6+A.ra+swM)*S); g.lineTo((24+A.rax)*S,(37+A.ra+swM)*S); g.closePath(); g.fill();
  ELL(g,24+A.rax,13+A.ra+swM,1.0,0.8,rust);
  if(P.atk){ ELL(g,24+A.rax,37+A.ra+swM,1.4,1.0,blood); ELL(g,16,40,7,1.6,"rgba(138,30,30,0.25)"); }
  // bowed head: blindfolded penitent, tonsure fringe, lined sorrowful mouth
  ELL(g,16+A.hx,9.8+hb,5.6,5.2,"#caa87e");
  ELL(g,16+A.hx,8.0+hb,5.0,2.0,"#d9b896");
  // tonsure: brown fringe ring, bare crown
  ELL(g,16+A.hx,6.6+hb,5.4,1.8,"#4a3626");
  ELL(g,16+A.hx,6.0+hb,3.4,1.0,"#caa87e");
  // blood-stained blindfold across the eyes
  STROKE(g,[[11+A.hx,9.2+hb],[21+A.hx,9.2+hb]],1.8,"#cfc4b0");
  STROKE(g,[[11+A.hx,9.0+hb],[21+A.hx,9.0+hb]],0.5,"#e8e0d0");
  PX(g,13.5+A.hx,9.2+hb,1.6,1.2,blood); PX(g,18+A.hx,9.2+hb,1.2,1.6,blood);
  QSTROKE(g,21+A.hx,9.2+hb, 22.5+A.hx,10+hb, 22.8+A.hx,12+hb, 0.6, "#cfc4b0"); // knot tails
  // sorrow lines + downturned mouth
  QSTROKE(g,13+A.hx,11.5+hb, 12.6+A.hx,12.5+hb, 12.8+A.hx,13.5+hb, 0.3, "#8a6a52");
  QSTROKE(g,19+A.hx,11.5+hb, 19.4+A.hx,12.5+hb, 19.2+A.hx,13.5+hb, 0.3, "#8a6a52");
  QSTROKE(g,14.5+A.hx,14.2+hb, 16+A.hx,13.8+hb, 17.5+A.hx,14.2+hb, 0.5, "#5a3a2a");
  ELL(g,15+A.hx,12.4+hb,0.5,0.9,blood); // tear of blood under blindfold
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="HD16|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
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
window.__bossHD16Loaded = true;
window.__HD16_D = D;
})();
