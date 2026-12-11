/* src/sprites/sprite_boss_hd14.js — HD ORGANIC PASS v004 (14 bosses).
 * Rebuilt so large masses are CURVED, not boxes: hourglass female torsos
 * (bust/waist/hip bezier), tapered ribbon serpent coils/tails, flared gown
 * panels with wavy hems, round-cap limbs, oval faces, distinct snake heads.
 * Still 3x (96x144, logical 32x48). Loaded AFTER proportion_fix, BEFORE ink —
 * ink_outline is outermost for these 14, so they get the same vector rim as
 * every other boss (96x144 is in the ink gate).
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
// DRAMATIC BOSSES: amplify the shared limb/segment/flap/bob outputs for
// these 14 painters only (mobs/players using window.Anim directly keep
// their calmer motion). Walk swings ×1.5, attack/hurt poses ×1.7.
function A_of(P){ try{
  const a=window.Anim.limb(P), k=(P.atk||P.hurt)?1.7:1.5, o={};
  for(const key in a) o[key]=a[key]*k;
  return o;
}catch(e){ return {lx:0,rx:0,ld:0,rd:0,lax:0,rax:0,la:0,ra:0,hx:0}; } }
function Hb_of(P){ try{ return window.Anim.hbob(P)*2; }catch(e){ return 0; } }
function Sg(P,i,a){ try{ return window.Anim.seg(P,i,a||1)*1.5; }catch(e){ return 0; } }
function Wflap(P){ try{ return (window.Anim&&window.Anim.flap?window.Anim.flap(P):0)*1.5; }catch(e){ return 0; } }
function auraHD(g,hb,c1,c2){
  g.fillStyle=c1; g.beginPath(); g.ellipse(16*S,26*S+hb*S,10*S,13*S,0,0,7); g.fill();
  g.fillStyle=c2; g.beginPath(); g.ellipse(16*S,28*S+hb*S,6.5*S,9*S,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16*S,45.5*S,8*S,1.6*S,0,0,7); g.fill();
}
function ELL(g,cx,cy,rx,ry,c){ g.fillStyle=c; g.beginPath(); g.ellipse(cx*S,cy*S,Math.max(rx*S,0.1),Math.max(ry*S,0.1),0,0,7); g.fill(); }
function STROKE(g,pts,w,c){ g.strokeStyle=c; g.lineWidth=Math.max(w*S,0.75); g.lineCap="round"; g.lineJoin="round"; g.beginPath(); g.moveTo(pts[0][0]*S,pts[0][1]*S); for(let i=1;i<pts.length;i++) g.lineTo(pts[i][0]*S,pts[i][1]*S); g.stroke(); }
function QSTROKE(g,x0,y0,cx,cy,x1,y1,w,c){ g.strokeStyle=c; g.lineWidth=Math.max(w*S,0.75); g.lineCap="round"; g.beginPath(); g.moveTo(x0*S,y0*S); g.quadraticCurveTo(cx*S,cy*S,x1*S,y1*S); g.stroke(); }
function RIBBON(g,pts,ws,c){
  // tapered curved ribbon through spine pts with widths ws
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
/* hourglass female torso: curved bust->waist->hip silhouette */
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
  // side shade + center light (curved, not boxes)
  g.fillStyle=shadow; g.beginPath();
  g.moveTo((cx-wTop/2)*S,yTop*S);
  g.bezierCurveTo((cx-wBust/2-0.6)*S,yBust*S,(cx-wWaist/2-0.3)*S,yWaist*S,(cx-wHip/2)*S,yHip*S);
  g.lineTo((cx-wHip/2+1.1)*S,yHip*S);
  g.bezierCurveTo((cx-wWaist/2+0.7)*S,yWaist*S,(cx-wBust/2+0.4)*S,yBust*S,(cx-wTop/2+1.1)*S,yTop*S);
  g.closePath(); g.fill();
  g.fillStyle=light; g.beginPath();
  g.ellipse((cx+0.5)*S,((yBust+yWaist)/2)*S,0.55*S,(yWaist-yBust+1.5)*S,0.08,0,7); g.fill();
}
/* oval feminine face with jaw taper */
function FACEOVAL(g,cx,cy,w,h,skin,shd,lite){
  g.fillStyle=skin; g.beginPath(); g.ellipse(cx*S,cy*S,(w/2)*S,(h/2)*S,0,0,7); g.fill();
  // tapered chin
  g.fillStyle=skin; g.beginPath();
  g.moveTo((cx-w/2+0.8)*S,(cy+1)*S); g.quadraticCurveTo(cx*S,(cy+h/2+1.6)*S,(cx+w/2-0.8)*S,(cy+1)*S);
  g.quadraticCurveTo(cx*S,(cy+2.6)*S,(cx-w/2+0.8)*S,(cy+1)*S); g.fill();
  ELL(g,cx-w/2+0.4,cy-0.5,0.5,2.2,shd); ELL(g,cx+w/2-0.4,cy-0.5,0.5,2.2,shd);
  ELL(g,cx,cy-h/2+0.5,w/2-0.6,0.7,lite);
}
function EYEPAIR(g,cx,cy,dx,y,iris,angry){
  for(const s of [-1,1]){
    const ex=cx+s*dx;
    // almond sclera
    g.fillStyle="#f6f1e8"; g.beginPath(); g.ellipse(ex*S,y*S,1.35*S,1.0*S,s*0.15,0,7); g.fill();
    // upper lash line (curved)
    g.strokeStyle="rgba(20,10,15,0.85)"; g.lineWidth=0.55*S; g.beginPath();
    g.moveTo((ex-1.3)*S,(y-0.4)*S); g.quadraticCurveTo(ex*S,(y-1.3)*S,(ex+1.3)*S,(y-0.5)*S); g.stroke();
    ELL(g,ex,y+0.1,0.75,0.85,iris);
    ELL(g,ex,y+0.15,0.38,0.6,"#0a0a0e");
    ELL(g,ex-0.25,y-0.25,0.28,0.28,"#fff");
    ELL(g,ex+0.4,y+0.55,0.16,0.16,"rgba(255,255,255,0.9)");
  }
  // brows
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
  else { PX(g,cx-w/4,y-0.15,w/2,0.25,"rgba(255,255,255,0.5)"); }
}
/* one serpent head with real face: hood + skull + both eyes + jaw + tongue */
function SERPENT_HEAD(g,x,y,w,h,base,belly,eyeC,tilt,tongueOut){
  g.save(); g.translate(x*S,y*S); g.rotate(tilt||0); g.translate(-x*S,-y*S);
  ELL(g,x,y,w/2+0.7,h/2+0.9,shade(base,-30));       // hood flare
  ELL(g,x,y,w/2,h/2,base);                            // skull
  ELL(g,x,y+h/2-0.4,w/2-0.4,0.7,belly);               // snout light
  for(const s of [-1,1]){
    ELL(g,x+s*w/4,y-0.3,0.62,0.72,"#ffe14d");
    ELL(g,x+s*w/4,y-0.25,0.3,0.5,"#111");
    ELL(g,x+s*w/4-0.12,y-0.4,0.12,0.12,"#fff");
  }
  // nostrils + jaw
  ELL(g,x-0.4,y+h/2-0.3,0.14,0.14,"rgba(0,0,0,0.6)"); ELL(g,x+0.4,y+h/2-0.3,0.14,0.14,"rgba(0,0,0,0.6)");
  g.strokeStyle="rgba(0,0,0,0.5)"; g.lineWidth=0.35*S;
  g.beginPath(); g.moveTo((x-w/2+0.5)*S,(y+h/2-0.1)*S); g.quadraticCurveTo(x*S,(y+h/2+0.6)*S,(x+w/2-0.5)*S,(y+h/2-0.1)*S); g.stroke();
  if(tongueOut){
    g.strokeStyle="#ff5a6a"; g.lineWidth=0.35*S; g.lineCap="round";
    g.beginPath(); g.moveTo(x*S,(y+h/2+0.4)*S); g.lineTo(x*S,(y+h/2+1.8)*S); g.stroke();
    g.beginPath(); g.moveTo(x*S,(y+h/2+1.8)*S); g.lineTo((x-0.5)*S,(y+h/2+2.4)*S); g.stroke();
    g.beginPath(); g.moveTo(x*S,(y+h/2+1.8)*S); g.lineTo((x+0.5)*S,(y+h/2+2.4)*S); g.stroke();
  }
  g.restore();
}
function GEM(g,x,y,r,c,hi){ ELL(g,x,y,r,r*0.85,c); ELL(g,x-r*0.25,y-r*0.25,r*0.35,r*0.3,hi||"#fff"); }
/* connected hair: back mass BEHIND face (draw before FACEOVAL), top overlaps
   forehead by ~1px so no gap, side locks touch temples and run to shoulders */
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
function HAIRTOP(g,cx,baseY,c,hi,hx,hb){
  // volumetric top overlapping forehead (no flat cap gap)
  const x0=cx+(hx||0), y0=baseY+hb;
  ELL(g,x0,y0-1.6,6.4,2.2,c);
  ELL(g,x0,y0-1.9,5.2,1.2,hi||c);
  // spiky tuft ridge on the crown
  g.fillStyle=c; g.beginPath();
  g.moveTo((x0-4.2)*S,(y0-2.2)*S);
  g.lineTo((x0-3.2)*S,(y0-4.2)*S); g.lineTo((x0-1.8)*S,(y0-2.6)*S);
  g.lineTo((x0-0.4)*S,(y0-4.6)*S); g.lineTo((x0+1.0)*S,(y0-2.6)*S);
  g.lineTo((x0+2.4)*S,(y0-4.2)*S); g.lineTo((x0+3.6)*S,(y0-2.4)*S);
  g.lineTo((x0+4.2)*S,(y0-2.2)*S); g.closePath(); g.fill();
}
function SIDELOCK(g,x0,y0,x1,y1,x2,y2,w,c,hi){
  QSTROKE(g,x0,y0,(x0+x1)/2,(y0+y1)/2-0.5,x1,y1,w,c);
  QSTROKE(g,x0,y0,(x0+x2)/2,(y0+y2)/2-0.5,x2,y2,w*0.85,c);
  if(hi) QSTROKE(g,x0,y0,(x0+x1)/2,(y0+y1)/2-0.6,x1,y1,w*0.32,hi);
}
const D = {};
window.__HD14_D = D;

/* ============ 1. SUCCUBUS MATRIARCH ============ */
D.succubus_matriarch = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#ff9ab8", skinL="#ffd8e2", skinD="#a01848", deep="#4a0a20";
  const gown="#8a1a44", gownD="#3a0a20", gownL="#c0406a";
  const gold="#ffd93d", goldL="#fff2b0", goldD="#8a6410";
  const wing="#6a1230", wingD="#3a0a1c", wingL="#a02850";
  auraHD(g,hb,"rgba(255,42,106,0.26)","rgba(255,42,106,0.12)");
  ELL(g,5,18,0.5,0.5,"#ff2a6a"); ELL(g,26,14,0.5,0.5,"#fff");
  const WA=Wflap(P);
  for(const s of [-1,1]){ // curved bat wing, scalloped edge
    const bx=s<0?9:23;
    g.save(); g.translate(16*S,20*S); g.rotate(s*WA*0.6); g.translate(-16*S,-20*S);
    g.fillStyle=wing; g.beginPath();
    if(s<0){ g.moveTo(10*S,8*S); g.quadraticCurveTo(2*S,10*S,1*S,20*S);
      for(let k=0;k<4;k++){ const yy=(20+k*1.4)*S; g.quadraticCurveTo((3+k*1.5)*S,yy,(1.5+k*1.7)*S,(yy+1.2*S)); }
      g.quadraticCurveTo(6*S,20*S,10*S,22*S); g.closePath();
    } else { g.moveTo(22*S,8*S); g.quadraticCurveTo(30*S,10*S,31*S,20*S);
      for(let k=0;k<4;k++){ const yy=(20+k*1.4)*S; g.quadraticCurveTo((29-k*1.5)*S,yy,(30.5-k*1.7)*S,(yy+1.2*S)); }
      g.quadraticCurveTo(26*S,20*S,22*S,22*S); g.closePath();
    }
    g.fill();
    for(let r=0;r<3;r++) QSTROKE(g,bx+s*r*1.8,9,bx+s*r*1.8,15,bx+s*r*1.5,20,0.45,wingD);
    ELL(g,bx-s*3,5.2,0.9,0.9,gold); ELL(g,bx-s*3,5.2,0.3,0.3,"#fff");
    g.restore();
  }
  // curved legs (tapered strokes) + heels
  for(const s of [-1,1]){
    const lx=s<0?12.5+A.lx:19.5+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,30+ld],[lx,37+ld]],2.6,skin);
    STROKE(g,[[lx,30+ld],[lx,34+ld]],0.7,skinL);
    ELL(g,lx,33.2+ld,1.45,0.6,gown); ELL(g,lx,33.6+ld,1.45,0.28,gold); // garter ring
    // heel: curved pump
    g.fillStyle=deep; g.beginPath();
    g.moveTo((lx-1.6)*S,(43.5+ld)*S); g.quadraticCurveTo(lx*S,(45.5+ld)*S,(lx+1.8)*S,(44.5+ld)*S);
    g.lineTo((lx+1.4)*S,(43.5+ld)*S); g.quadraticCurveTo(lx*S,(44.2+ld)*S,(lx-1.6)*S,(43.5+ld)*S); g.fill();
    PX(g,lx-1.2,43.4+ld,2.4,0.35,gold);
  }
  // spaded tail: S-curve ribbon
  const sw=Sg(P,0,1);
  RIBBON(g,[[16,30],[19+sw,33],[21+sw,36],[20+sw,39]], [1.6,1.4,1.1,0.8], skin);
  ELL(g,20.5+sw,39.5,1.7,1.7,deep); ELL(g,20.5+sw,39.4,1.0,1.0,"#ff2a6a"); ELL(g,20.7+sw,39.5,0.3,0.3,"#fff");
  // split gown: two curved flared panels, wavy gold hem
  for(const s of [-1,1]){
    const cxm=s<0?11:21;
    g.fillStyle=gown; g.beginPath();
    g.moveTo((cxm-3.2)*S,27*S);
    g.bezierCurveTo((cxm-3.8)*S,32*S,(cxm-3.2)*S,37*S,(cxm-2.6)*S,42*S);
    g.quadraticCurveTo(cxm*S,42.6*S,(cxm+2.6)*S,42*S);
    g.bezierCurveTo((cxm+3.2)*S,37*S,(cxm+3.8)*S,32*S,(cxm+3.2)*S,27*S);
    g.quadraticCurveTo(cxm*S,26.2*S,(cxm-3.2)*S,27*S); g.fill();
    g.fillStyle="rgba(0,0,0,0.22)"; g.beginPath();
    g.moveTo((cxm-3.2)*S,27*S); g.bezierCurveTo((cxm-3.6)*S,32*S,(cxm-3)*S,37*S,(cxm-2.5)*S,42*S);
    g.lineTo((cxm-1.4)*S,42*S); g.bezierCurveTo((cxm-1.8)*S,37*S,(cxm-2.2)*S,32*S,(cxm-2.1)*S,27*S); g.closePath(); g.fill();
    // wavy gold hem
    g.strokeStyle=gold; g.lineWidth=1.1*S; g.beginPath();
    g.moveTo((cxm-2.6)*S,42*S);
    g.quadraticCurveTo((cxm-1.3)*S,42.8*S,cxm*S,42*S);
    g.quadraticCurveTo((cxm+1.3)*S,41.2*S,(cxm+2.6)*S,42*S); g.stroke();
  }
  // bare slit thighs between panels
  RIBBON(g,[[15,30],[14.6,34],[14.8,37]], [2.2,2.0,1.8], skin);
  RIBBON(g,[[17,30],[17.4,34],[17.2,37]], [2.2,2.0,1.8], skin);
  // corset torso: true hourglass over skin
  FEMTORSO(g,16,15,18,21,24,27, 9,10.5,7.2,10, gown, gownD, gownL);
  ELL(g,13.2,18.6,2.0,2.6,"#ff8ac0"); ELL(g,18.8,18.6,2.0,2.6,"#ff8ac0"); // bust cups
  ELL(g,13.2,18.2,2.0,0.8,"#ffd0e0"); ELL(g,18.8,18.2,2.0,0.8,"#ffd0e0");
  ELL(g,16,17.6,1.1,2.0,"#5a0a24"); STROKE(g,[[16,17],[16,23]],0.7,skin);
  for(let y=18.4;y<24;y+=1.8){ GEM(g,16,y,0.7,gold,"#fff"); }
  GEM(g,16,23.2,1.5,"#c93b3b","#ff8a8a");
  STROKE(g,[[11,25.6],[21,25.6]],1.1,gold);
  // arms: tapered curved strokes + cuffs
  STROKE(g,[[8+A.lax,18+A.la],[7+A.lax,26+A.la]],1.9,skin);
  STROKE(g,[[24+A.rax,18+A.ra],[25+A.rax,26+A.ra]],1.9,skin);
  ELL(g,7+A.lax,26.4+A.la,1.7,0.8,gold); ELL(g,25+A.rax,24.4+A.ra,1.7,0.8,gold);
  // staff orb
  const up=P.atk?-4:0;
  STROKE(g,[[24+A.rax,26+A.ra],[24+A.rax,13+A.ra+up]],1.1,"#8a6a2a");
  ELL(g,24+A.rax,8+A.ra+up,4.2,4.2,"rgba(255,42,106,0.3)");
  ELL(g,24+A.rax,8+A.ra+up,3.0,3.0,"#ff2a6a"); ELL(g,24+A.rax,8+A.ra+up,1.9,1.9,"#fff");
  ELL(g,24+A.rax,8.2+A.ra+up,0.9,0.9,"#ff2a6a");
  // neck + oval face + horns/tiara/hair waves
  // back hair mass FIRST so face/neck overlap it (no detachment gap)
  HAIRBACK(g,16,1.2,16.5,14.5,12.5,"#2a0a18",A.hx,hb);
  ELL(g,16+A.hx,14.2+hb,1.6,1.4,skinD);
  FACEOVAL(g,16+A.hx,9.6+hb,9.4,7.2,skin,skinD,skinL);
  ELL(g,13.4+A.hx,11.4+hb,1.2,0.5,"rgba(255,120,150,0.5)"); ELL(g,18.6+A.hx,11.4+hb,1.2,0.5,"rgba(255,120,150,0.5)");
  EYEPAIR(g,16+A.hx,9.4+hb,2.5,9.2+hb,"#ff2a6a","#4a1020");
  LIPS(g,16+A.hx,12.2+hb+(P.atk?0.6:0),2.8,"#7a0a20",P.atk);
  QSTROKE(g,13+A.hx,16+hb,14.5+A.hx,17+hb,16+A.hx,16+hb,0.8,gold);
  GEM(g,14.2+A.hx,16.4+hb,0.9,gold); GEM(g,17.8+A.hx,16.4+hb,0.9,gold);
  for(const s of [-1,1]){ // curved horns
    QSTROKE(g,16+s*5.4+A.hx,5+hb,16+s*7.4+A.hx,2.5+hb,16+s*6.4+A.hx,0.8+hb,1.5,"#e8e0d0");
    QSTROKE(g,16+s*5.4+A.hx,4+hb,16+s*6.6+A.hx,2.6+hb,16+s*6.2+A.hx,1.4+hb,0.5,"#ff2a6a");
  }
  ELL(g,16+A.hx,5.8+hb,6.8,1.8,"#2a0a18");
  ELL(g,16+A.hx,5.2+hb,5.6,1.0,"#5a1a30");
  for(let i=0;i<3;i++) GEM(g,13+i*3+A.hx,1.2+hb,1.0,gold);
  // shoulder-length side locks starting AT the temples (touching head, not floating)
  SIDELOCK(g,11.4+A.hx,6+hb, 9.8+A.hx,11+hb, 10.2+A.hx,16.5+hb, 2.0,"#2a0a18","#5a1a30");
  SIDELOCK(g,20.6+A.hx,6+hb, 22.2+A.hx,11+hb, 21.8+A.hx,16.5+hb, 2.0,"#2a0a18","#5a1a30");
};

/* ============ 2. NETHER ABBESS ============ */
D.nether_abbess = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#4a2472", dk="#2a1440", deep="#150820", lite="#7a4ab0";
  const gold="#ffd93d", goldL="#fff2b0";
  const skin="#e8d8e8", skinL="#fff2ff", skinD="#a898b8";
  auraHD(g,hb,"rgba(150,80,255,0.32)","rgba(122,43,255,0.16)");
  ELL(g,5,20,0.4,0.4,"#c9a0ff"); ELL(g,26,16,0.45,0.45,"#fff");
  // A-line habit: curved flare, wavy hem
  g.fillStyle=robe; g.beginPath();
  g.moveTo(11*S,27*S);
  g.bezierCurveTo(7*S,32*S,6*S,37*S,6.5*S,42*S);
  g.quadraticCurveTo(10*S,42.8*S,16*S,42.4*S);
  g.quadraticCurveTo(22*S,42.8*S,25.5*S,42*S);
  g.bezierCurveTo(26*S,37*S,25*S,32*S,21*S,27*S);
  g.quadraticCurveTo(16*S,26*S,11*S,27*S); g.fill();
  g.strokeStyle="rgba(0,0,0,0.28)"; g.lineWidth=0.9*S;
  for(const fx of [10.5,15,21.5]){ g.beginPath(); g.moveTo(fx*S,29*S); g.quadraticCurveTo((fx+0.4)*S,35*S,fx*S,41*S); g.stroke(); }
  g.strokeStyle=gold; g.lineWidth=1.2*S; g.beginPath();
  g.moveTo(6.5*S,42*S); g.quadraticCurveTo(11*S,42.9*S,16*S,42.3*S);
  g.quadraticCurveTo(21*S,42.9*S,25.5*S,42*S); g.stroke();
  STROKE(g,[[13.4+A.lx,32+A.ld],[13.4+A.lx,38+A.ld]],1.6,skin);
  STROKE(g,[[18.6+A.rx,32+A.rd],[18.6+A.rx,38+A.rd]],1.6,skin);
  // torso habit over hourglass
  FEMTORSO(g,16,15,18,21,24,27, 10,11,8,10.5, robe, dk, lite);
  ELL(g,16,20,3.0,3.4,"#0e0616"); ELL(g,16,20.2,2.0,2.4,"#a080ff"); ELL(g,16,20.3,1.2,1.3,"#e0d0ff");
  GEM(g,16,20.2,0.5,"#fff");
  QSTROKE(g,11,18,11,22,11,26,0.8,"#2a1a4a"); QSTROKE(g,21,18,21,22,21,26,0.8,"#2a1a4a");
  STROKE(g,[[12,25.8],[20,25.8]],0.9,gold);
  // bell sleeves: flared
  for(const s of [-1,1]){
    const bx=s<0?8+A.lax:24+A.rax, by=18+A.la;
    g.fillStyle=robe; g.beginPath();
    g.moveTo(bx*S,by*S); g.lineTo((bx+s*1.5)*S,by*S);
    g.quadraticCurveTo((bx+s*2.4)*S,(by+5)*S,(bx+s*1.8)*S,(by+8.5)*S);
    g.lineTo((bx-s*1.2)*S,(by+8.5)*S); g.quadraticCurveTo((bx-s*0.6)*S,(by+5)*S,bx*S,by*S); g.fill();
    STROKE(g,[[bx+s*0.3,by+8.5],[bx+s*0.3,by+10]],1.4,skin);
  }
  // censer arm swinging
  const sw=Sg(P,1,1);
  STROKE(g,[[24+A.rax,18+A.ra],[22.5+A.rax+sw,26+A.ra]],0.8,gold);
  ELL(g,22+A.rax+sw,29+A.ra,4,4,"rgba(170,140,255,0.4)");
  ELL(g,22+A.rax+sw,28+A.ra,2.0,2.2,gold); ELL(g,22+A.rax+sw,27.6+A.ra,1.0,1.1,"#c9a0ff");
  // wimple arch + oval face
  ELL(g,16+A.hx,4.6+hb,7,2.4,"#1a0a2e");
  QSTROKE(g,10+A.hx,5+hb,10+A.hx,10+hb,11+A.hx,14+hb,1.4,"#1a0a2e");
  QSTROKE(g,22+A.hx,5+hb,22+A.hx,10+hb,21+A.hx,14+hb,1.4,"#1a0a2e");
  FACEOVAL(g,16+A.hx,9.6+hb,8.6,6.8,skin,skinD,skinL);
  EYEPAIR(g,16+A.hx,9.2+hb,2.3,9.0+hb,"#9a4aff","#2a1230");
  QSTROKE(g,11.8+A.hx,6.8+hb, 16+A.hx,5.6+hb, 20.2+A.hx,6.8+hb, 1.1, "#1a0a2e");
  LIPS(g,16+A.hx,12+hb,2.4,"#8a2a4a",false);
  GEM(g,16+A.hx,1.6+hb,1.0,"#c9a0ff");
  STROKE(g,[[11+A.hx,4.6+hb],[21+A.hx,4.6+hb]],0.5,gold);
};

/* ============ 3. VOID PRELATE ============ */
D.void_prelate = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#2a1448", dk="#140a24", deep="#05030c", lite="#6a4ab0";
  const eye="#a080ff", eyeL="#e0d0ff", gold="#ffd93d";
  auraHD(g,hb,"rgba(150,100,255,0.34)","rgba(138,123,255,0.18)");
  ELL(g,6,20,0.35,0.35,eye); ELL(g,26,16,0.45,0.45,"#fff");
  // floating eyes
  for(const ex of [10,22]){ ELL(g,ex,2+hb,2.0,1.0,"#3a2a5a"); ELL(g,ex,5.4+hb,1.0,1.5,eye); ELL(g,ex,5.2+hb,0.3,0.3,"#fff"); }
  // robe flare
  g.fillStyle=robe; g.beginPath();
  g.moveTo(11*S,27*S); g.bezierCurveTo(7*S,32*S,6*S,37*S,6.5*S,42*S);
  g.quadraticCurveTo(16*S,43*S,25.5*S,42*S);
  g.bezierCurveTo(26*S,37*S,25*S,32*S,21*S,27*S);
  g.quadraticCurveTo(16*S,26*S,11*S,27*S); g.fill();
  // glowing void piping: curved strokes
  QSTROKE(g,11,28,10.4,35,11,41,0.5,lite); QSTROKE(g,21,28,21.6,35,21,41,0.5,lite);
  QSTROKE(g,16,28,16,34,16,40,0.35,"rgba(180,140,255,0.35)");
  g.strokeStyle=gold; g.lineWidth=1.1*S; g.beginPath();
  g.moveTo(6.5*S,42*S); g.quadraticCurveTo(16*S,43*S,25.5*S,42*S); g.stroke();
  // torso
  FEMTORSO(g,16,15,18,21,24,27, 10,11,8,10.5, robe, dk, lite);
  QSTROKE(g,12,17,12,21,12,25,1.1,eye); QSTROKE(g,20,17,20,21,20,25,1.1,"#3a2a7a");
  ELL(g,16,20.5,2.0,2.8,"#0a0616"); ELL(g,16,20.5,1.0,1.6,eye); ELL(g,16,20,0.5,0.5,"#fff");
  // tome arm
  STROKE(g,[[8+A.lax,18+A.la],[7+A.lax,27+A.la]],1.8,robe);
  ELL(g,6.5+A.lax,29.5+A.la,2.5,2.6,"#2a1a4a"); ELL(g,6.5+A.lax,29.3+A.la,1.4,1.5,eye);
  // beam staff
  const up=P.atk?-4:0;
  STROKE(g,[[24+A.rax,18+A.ra],[24+A.rax,26+A.ra]],1.8,robe);
  ELL(g,24+A.rax,7+A.ra+up,4.5,4.5,"rgba(138,123,255,0.32)");
  STROKE(g,[[24+A.rax,26+A.ra],[24+A.rax,12+A.ra+up]],1.1,"#0a0812");
  ELL(g,24+A.rax,7+A.ra+up,3.0,4.2,"#0a0812"); ELL(g,24+A.rax,7.4+A.ra+up,1.9,2.8,eye);
  ELL(g,24+A.rax,7.2+A.ra+up,1.1,1.5,"#fff");
  if(P.atk) QSTROKE(g,24+A.rax,12+A.ra,24+A.rax,17,24+A.rax,22,1.2,eye);
  // hooded void face: dark oval + big glow eyes
  ELL(g,16+A.hx,4.4+hb,6,1.8,robe);
  FACEOVAL(g,16+A.hx,9.2+hb,8.2,7.4,"#0a0812","#000","#2a2a3a");
  QSTROKE(g,12+A.hx,6.6+hb, 16+A.hx,5.4+hb, 20+A.hx,6.6+hb, 1.2, robe);
  for(const s of [-1,1]){
    const ex=16+s*2.2+A.hx;
    ELL(g,ex,9.4+hb,1.35,1.5,eyeL);
    ELL(g,ex,9.7+hb,0.45,0.8,"#111"); ELL(g,ex-0.2,9.1+hb,0.25,0.25,"#fff");
  }
  LIPS(g,16+A.hx,12.4+hb,1.8,"#3a2a7a",P.atk);
};

/* ============ 4. INFERNAL OVERLORD ============ */
D.infernal_overlord = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#ff5a1a", dk="#5a1500", deep="#1e0600", lite="#ff9d5e";
  const gold="#d9a91e", goldL="#ffe37a";
  auraHD(g,hb,"rgba(255,90,20,0.30)","rgba(255,90,20,0.14)");
  const WA=Wflap(P);
  for(const s of [-1,1]){
    g.save(); g.translate(16*S,20*S); g.rotate(s*WA*0.5); g.translate(-16*S,-20*S);
    g.fillStyle="#1a0500"; g.beginPath();
    if(s<0){ g.moveTo(10*S,10*S); g.quadraticCurveTo(2*S,12*S,2*S,24*S); g.quadraticCurveTo(6*S,23*S,10*S,22*S); g.closePath(); }
    else { g.moveTo(22*S,10*S); g.quadraticCurveTo(30*S,12*S,30*S,24*S); g.quadraticCurveTo(26*S,23*S,22*S,22*S); g.closePath(); }
    g.fill();
    ELL(g,s<0?6:26,17,3.0,5.0,skin); ELL(g,s<0?6:26,16,2.2,3.2,"#ff9d2e");
    g.restore();
  }
  // pillar legs tapered
  for(const s of [-1,1]){
    const lx=s<0?12.5+A.lx:19.5+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,30+ld],[lx,38+ld]],3.2,skin);
    STROKE(g,[[lx,37+ld],[lx,42+ld]],2.8,deep);
    ELL(g,lx,43.8+ld,2.8,1.0,"#140400");
  }
  // barrel torso rounded: stacked ellipses
  ELL(g,16,21,8,6.5,deep);
  ELL(g,16,20,6.5,5.2,skin); ELL(g,16,18.6,5.5,2.2,lite);
  ELL(g,16,21.5,4.2,2.8,"#ff9d2e"); ELL(g,16,21.3,3.2,1.6,"#fff");
  ELL(g,16,23.4,3.6,1.2,"#d0ff2a");
  GEM(g,11,17.6,0.8,gold); GEM(g,21,17.6,0.8,gold);
  // arms bulky curved
  const sm=P.atk?-4:0;
  STROKE(g,[[7+A.lax,18+A.la+sm],[6+A.lax,27+A.la+sm]],2.6,deep);
  STROKE(g,[[6+A.lax,25+A.la+sm],[6+A.lax,29+A.la+sm]],2.2,skin);
  ELL(g,6+A.lax,29+A.la+sm,1.9,0.9,gold);
  STROKE(g,[[25+A.rax,18+A.ra+sm],[26+A.rax,27+A.ra+sm]],2.6,deep);
  STROKE(g,[[26+A.rax,25+A.ra+sm],[26+A.rax,29+A.ra+sm]],2.2,"#d0ff2a");
  FACEOVAL(g,16+A.hx,9.6+hb,9,7,"#e89a68","#a05a38","#ffd0a0");
  EYEPAIR(g,16+A.hx,9.4+hb,2.4,9.2+hb,"#ff2a00","#3a1808");
  ELL(g,14.8+A.hx,12.4+hb,0.8,1,"#fff"); ELL(g,17.2+A.hx,12.4+hb,0.8,1,"#fff");
  ELL(g,16+A.hx,5.6+hb,6.6,1.6,"#3a0e02");
  ELL(g,16+A.hx,5.0+hb,5.2,0.9,"#5a1500");
  for(const fx of [11,16,21]){ ELL(g,fx+A.hx,1.6+hb,2.0,2.6,fx===16?"#ff3a00":gold); ELL(g,fx+A.hx,1.2+hb,1.2,1.0,fx===16?goldL:"#fff"); }
};

/* ============ 5. JOTUNN JARL ============ */
D.jotunn_jarl = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const ice="#9ab8d9", dk="#3a5a7a", deep="#1e2e44", lite="#d0e8ff", fur="#e8e4d8";
  const gold="#ffd93d";
  auraHD(g,hb,"rgba(140,190,240,0.24)","rgba(255,255,255,0.12)");
  for(const s of [-1,1]){
    const lx=s<0?12.5+A.lx:19.5+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,30+ld],[lx,37+ld]],2.8,"#5a6a7a");
    STROKE(g,[[lx,37+ld],[lx,42+ld]],3.0,fur);
    ELL(g,lx,44+ld,2.6,1.2,"#3a2a1a");
  }
  // glacier plate: rounded cuirass
  ELL(g,16,21,8,6.2,dk); ELL(g,16,20,6.4,4.8,ice); ELL(g,16,18.8,5.4,1.6,lite);
  ELL(g,16,20.5,1.7,2.4,"#2a6a9a"); ELL(g,16,20.4,0.9,1.2,"#7fd4ff");
  // fur collar: wavy ring
  g.strokeStyle=fur; g.lineWidth=2.2*S; g.beginPath();
  g.moveTo(8*S,16*S); g.quadraticCurveTo(16*S,14*S,24*S,16*S); g.stroke();
  // crystal shoulders: faceted ellipses
  for(const s of [-1,1]){
    ELL(g,16+s*10+A.lax*0,13.5+A.la,2.6,3.0,ice);
    ELL(g,16+s*10,10.5,1.6,1.4,"#7fd4ff"); ELL(g,16+s*10,10.3,0.4,0.4,"#fff");
  }
  STROKE(g,[[7+A.lax,18+A.la],[6.5+A.lax,25+A.la]],1.9,"#d9b98a");
  const ax2=P.atk?-5:0;
  STROKE(g,[[25+A.rax,18+A.ra+ax2],[25.5+A.rax,25+A.ra+ax2]],1.9,"#d9b98a");
  STROKE(g,[[25+A.rax,24+A.ra+ax2],[25+A.rax,10+A.ra+ax2]],1.1,"#5a3a22");
  ELL(g,24+A.rax,8+A.ra+ax2,4,3,ice); ELL(g,24+A.rax,7.6+A.ra+ax2,3,1,"#fff");
  FACEOVAL(g,16+A.hx,9.6+hb,8.8,7,"#d9c9b8","#8a7a6a","#f2e8d8");
  EYEPAIR(g,16+A.hx,9.4+hb,2.3,9.2+hb,"#2a6aba","#3a2e22");
  ELL(g,16+A.hx,13+hb,3,1.0,"#5a4a3a"); ELL(g,16+A.hx,13.8+hb,2.6,0.7,lite);
  // horned helm: curved horns
  // horned helm: seated ON the scalp (overlaps forehead, no float gap)
  ELL(g,16+A.hx,5.2+hb,6.2,1.8,dk);
  ELL(g,16+A.hx,4.6+hb,5.4,1.0,"#5a7a9a");
  for(const s of [-1,1]) QSTROKE(g,16+s*5+A.hx,4+hb,16+s*9+A.hx,1+hb,16+s*10+A.hx,-0.5+hb,1.1,"#e8e0d0");
};

/* ============ 6. MEDUSA QUEEN — fully curved serpent ============ */
D.medusa_queen = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const coil="#2e8a4a", dk=shade(coil,-42), deep=shade(coil,-72), lite=shade(coil,32);
  const gold="#ffd93d", goldL="#fff2b0";
  const skin="#f2d3b3", skinL="#fff2e0", skinD="#c9986a";
  auraHD(g,hb,"rgba(80,220,120,0.28)","rgba(255,217,61,0.12)");
  // SLITHER: the S-curve rocks over into its horizontal mirror and back —
  // S, to straight-ish halfway, to mirrored S, and back — like real
  // slithering. Walk frames step a quarter-cycle each (f*PI/2). The waist
  // point mirrors onto itself so she stays planted; the tip travels widest.
  const slT=P.moving?P.f*(Math.PI/2):P.t*1.2;
  const tailBase=[[16,27],[10,29],[7.5,32],[10,35],[15,36.5],[21,36],[24.5,38.5],[22,41.5],[16,43],[10,42.5]];
  const spine=tailBase.map((p,k)=>{ const m=(1-Math.cos(slT-k*0.08))/2;
    return [p[0]+(32-p[0]*2)*m,p[1]]; });
  const widths=[7.5,7.0,6.2,5.6,5.0,4.4,3.8,3.0,2.2,1.2];
  RIBBON(g,spine,widths,coil);
  // belly highlight: thinner lighter ribbon along same spine (offset up)
  const belly=spine.map(p=>[p[0],p[1]-1.2]);
  RIBBON(g,belly,widths.map(w=>w*0.45),shade(coil,26));
  // dorsal dark edge
  const back=spine.map(p=>[p[0]+0.8,p[1]+1.0]);
  RIBBON(g,back,widths.map(w=>w*0.3),deep);
  // scale arcs along coil
  g.strokeStyle="rgba(0,0,0,0.25)"; g.lineWidth=0.35*S;
  for(let i=1;i<spine.length-1;i++){
    const [sx,sy]=spine[i];
    g.beginPath(); g.arc(sx*S,sy*S,widths[i]*0.28*S,0.3,Math.PI-0.3); g.stroke();
  }
  GEM(g,spine[2][0],spine[2][1],1.0,gold); GEM(g,spine[6][0],spine[6][1],1.0,gold);
  ELL(g,spine[4][0],spine[4][1],2.5,1.2,"#c93b3b"); ELL(g,spine[4][0],spine[4][1]-0.2,1.6,0.5,"#ff8a8a");
  // cobra hood: two big curved flares flanking torso
  ELL(g,7.5,19,2.8,7,coil); ELL(g,24.5,19,2.8,7,coil);
  ELL(g,7.0,19,1.0,6.2,lite); ELL(g,25.0,19,1.0,6.2,lite);
  ELL(g,8.4,16.5,0.8,1.2,gold); ELL(g,23.6,20,0.8,1.2,gold);
  // FEMALE TORSO (hourglass, scale-clad)
  FEMTORSO(g,16,14,17,20.5,23.5,27, 8.5,10,7,9.5, coil, deep, lite);
  ELL(g,13.4,17.4,1.9,2.3,"#d9b96a"); ELL(g,18.6,17.4,1.9,2.3,"#d9b96a"); // bust in gold cloth
  ELL(g,16,20,1.7,1.7,"#0e5a3a"); ELL(g,16,20,0.9,0.9,"#7dff9b");
  STROKE(g,[[11,25.4],[21,25.4]],1.0,gold);
  // arms: curved serpent-skin strokes
  STROKE(g,[[9+A.lax,17+A.la],[6.5+A.lax,24+A.la]],1.8,coil);
  STROKE(g,[[23+A.rax,17+A.ra],[24.5+A.rax,24+A.ra]],1.8,coil);
  // mirror shield: oval
  ELL(g,5.5+A.lax,23+A.la,2.6,5.2,"#8a6a1a"); ELL(g,5.5+A.lax,23+A.la,1.6,4.0,"#dfe9f2");
  ELL(g,5.5+A.lax,21.5+A.la,1.6,0.8,"#fff"); ELL(g,6+A.lax,23+A.la,0.5,2.0,"#7fd4ff");
  // scepter with orb
  const sw2=P.atk?-5:0;
  ELL(g,24+A.rax,8+A.ra+sw2,3.5,3.5,"rgba(125,255,155,0.22)");
  STROKE(g,[[24+A.rax,24+A.ra],[24+A.rax,12+A.ra+sw2]],1.2,"#5a3a22");
  ELL(g,24+A.rax,8+A.ra+sw2,2.4,2.8,"#7fd4ff"); ELL(g,24+A.rax,9+A.ra+sw2,1.2,1.3,"#0e5a3a");
  // neck + oval face
  ELL(g,16+A.hx,13.6+hb,1.5,1.2,skinD);
  FACEOVAL(g,16+A.hx,9.6+hb,8.8,7,skin,skinD,skinL);
  EYEPAIR(g,16+A.hx,9.2+hb,2.3,9.0+hb,"#2a8a2a","#4a2010");
  ELL(g,13.6+A.hx,11.2+hb,1.0,0.4,"rgba(255,150,150,0.4)"); ELL(g,18.4+A.hx,11.2+hb,1.0,0.4,"rgba(255,150,150,0.4)");
  LIPS(g,16+A.hx,12+hb+(P.atk?0.5:0),2.6,"#a02040",P.atk);
  // scalp dome connecting snakes to skull (snakes emerge FROM it, no floating gap)
  ELL(g,16+A.hx,5.2+hb,6.6,2.0,"#1e5a30");
  ELL(g,16+A.hx,4.6+hb,5.4,1.2,"#2e8a4a");
  ELL(g,16+A.hx,6.2+hb,4,0.9,gold);
  // SNAKE MANE: 6 living stalks, each curved + distinct head/face
  const mane=[[-6.5,-0.6,-0.5],[-4,-1.4,-0.25],[-1.4,-1.8,0],[1.4,-1.8,0],[4,-1.4,0.25],[6.5,-0.6,0.5]];
  mane.forEach((m,i)=>{
    const wob=Sg(P,i,1)*0.9;
    const bx=16+m[0]*0.8+wob, by=4.2+m[1]*0.5, tx=16+m[0]*1.15+wob*1.6, ty=-0.5+((i%2)?0.6:0);
    QSTROKE(g,bx,by, (bx+tx)/2+m[2]*2, (by+ty)/2, tx,ty, 1.1, "#2e7d46");
    QSTROKE(g,bx,by, (bx+tx)/2+m[2]*2, (by+ty)/2, tx,ty, 0.4, "#7ac97a");
    SERPENT_HEAD(g,tx,ty+0.8,3.0,2.6,"#2e7d46","#bfe8b0","#ffe14d",m[2],true);
  });
};

/* ============ 7. NINE-TAILED KITSUNE — proper body + flowing tails ============ */
D.kitsune_ninetails = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const coat="#ef8c1e", coatD="#7a3f10", lite="#ffb54e";
  const blue="#2456d6", blueD="#162e7a", blueL="#6f96f5";
  const obi="#242130", gold="#e8a81c", goldL="#ffe37a", cord="#e84a80";
  const skin="#ffe2c6", skinD="#e8a87e";
  auraHD(g,hb,"rgba(245,154,46,0.28)","rgba(255,232,200,0.15)");
  // NINE TAILS: long flowing S-spirals bursting outward, each tapering
  // to ONE sharp flicked point (no blobs) — like the references.
  // Layering: tails stay BEHIND the body — spine routed around (not
  // through) the arm columns, tips landing outside the sleeves.
  // Tail sway: a travelling ripple across the fan while she moves
  // (per-tail phase so they cascade, not just shift), gentle drift at rest.
  const flare=P.atk?-3:0;
  const swayAmp=P.moving?1.8:0.5;
  const order=[4,-4,3,-3,2,-2,1,-1,0]; // outer first so inner plumes layer on top
  for(const i of order){
    const ax=Math.abs(i), sg=i<0?-1:1;
    const bx=16+i*0.6, by=31.5;
    // radial targets — all nine tips land OUTSIDE the body silhouette so
    // every tail is individually countable: top corners / upper sides /
    // low sides (below the cuffs) / dropped lows (below the skirt hem,
    // outside the legs) / centre (hanging below the hem between the legs).
    const spread = ax===2 ? 5.2 : ax===1 ? 9.5 : 4.4;
    const tipX=Math.max(0.5,Math.min(31.5,16+i*spread+Math.sin(P.f*1.1+i*0.85)*swayAmp*(ax>1?1:0.35)));
    const tipY=(ax===4?5 : ax===3?12.5 : ax===2?26 : ax===1?37 : 40)+flare+(P.moving?Math.cos(P.f*0.8+i*0.7)*1.0:Math.sin(P.f*0.5+i)*0.6);
    // Spine routing: gated arcs — down behind the skirt first, then out —
    // so no tail ribbon ever enters the arm columns, and every tip lands
    // outside the body silhouette (individually countable).
    let spine, W;
    if(ax>=1){
      const d1x=16+sg*4.5, d1y=33.0;                    // behind skirt hem
      let d2x=16+sg*(ax===1?8.0:9.5), d2y=(ax===1?35.2:29.5); // out / down
      const hasD3=ax>=2;
      let d3x=16+sg*11.5, d3y=(ax===4?12 : ax===3?18 : 25.5); // outside sleeve column
      if(P.moving){ // whole-shaft sway so the motion reads in every frame
        const gsw=Math.sin(P.f*1.1+i*0.85)*1.2;
        d2x+=gsw*(ax===1?0.7:0.5); if(hasD3)d3x+=gsw;
      }
      const gx=hasD3?d3x:d2x, gy=hasD3?d3y:d2y;
      // approach the tip from the outer point so the neck never cuts inward
      let ux=tipX-gx, uy=tipY-gy; const ul=Math.hypot(ux,uy)||1; ux/=ul; uy/=ul;
      const p2x=tipX-ux*3.5, p2y=tipY-uy*3.5;
      // open spiral loop at the tip: arc ~200° tightening inward (fiddlehead)
      const fl=(ax>=3?1:-1)*(i%2?1:-1);
      const hR=2.7, ccx=tipX+(-uy)*fl*hR, ccy=tipY+(ux)*fl*hR;
      const a0=Math.atan2(tipY-ccy, tipX-ccx);
      const loop=[[p2x,p2y],[tipX,tipY]];
      for(let k=1;k<=5;k++){
        const a=a0+fl*(k/5)*4.2, rr=hR*(1-k*0.12);
        loop.push([ccx+Math.cos(a)*rr, ccy+Math.sin(a)*rr]);
      }
      spine=hasD3?[[bx,by],[d1x,d1y],[d2x,d2y],[d3x,d3y]].concat(loop):[[bx,by],[d1x,d1y],[d2x,d2y]].concat(loop);
      W=[5.6,5.0,4.2,3.4,2.8,2.1,1.5,0.95,0.55,0.3,0.2].slice(0,spine.length);
      while(W.length<spine.length)W.push(0.2);
      RIBBON(g,spine,W,"#7a3f10");
      RIBBON(g,spine,W.map(w=>Math.max(w*0.82,0.22)),"#ef8c2a");
      QSTROKE(g,bx,by,(bx+d1x)/2,(by+d1y)/2,d1x,d1y,1.2,"#ffb54e");
      QSTROKE(g,d1x,d1y,(d1x+d2x)/2,(d1y+d2y)/2,d2x,d2y,1.1,"#ffb54e");
      if(hasD3)QSTROKE(g,d2x,d2y,(d2x+d3x)/2,(d2y+d3y)/2,d3x,d3y,1.0,"#ffb54e");
      // cream-to-white underside wrapping round the spiral loop
      const tail5=loop.slice(2); // 5 loop points: arc + curl-in
      RIBBON(g,tail5,[2.4,1.7,1.1,0.6,0.3],"#fdecc8");
      RIBBON(g,tail5,[1.7,1.1,0.65,0.35,0.15],"#fff3dc");
      continue;
    }
    // CENTRE tail (ax==0 only reaches here): hangs straight down behind
    // the body, tip peeking out below the skirt hem between the legs —
    // the visible ninth tip. Small loop (hR 1.3) so the curl fits the gap
    // between the legs instead of tucking behind them.
    const p2x=16, p2y=36.5;
    // open spiral loop at the tip: arc ~200° tightening inward (fiddlehead)
    let tx=tipX-p2x, ty=tipY-p2y; const m=Math.hypot(tx,ty)||1; tx/=m; ty/=m;
    const fl=1;
    const hR=1.3, ccx=tipX+(-ty)*fl*hR, ccy=tipY+(tx)*fl*hR;
    const a0=Math.atan2(tipY-ccy, tipX-ccx);
    const loop=[[p2x,p2y],[tipX,tipY]];
    for(let k=1;k<=5;k++){
      const a=a0+fl*(k/5)*4.2, rr=hR*(1-k*0.12);
      loop.push([ccx+Math.cos(a)*rr, ccy+Math.sin(a)*rr]);
    }
    spine=[[bx,by],[16,33.5],[16,35.5]].concat(loop);
    W=[5.6,5.0,4.2,3.4,2.8,2.1,1.5,0.95,0.55,0.3];
    RIBBON(g,spine,W,"#7a3f10");
    RIBBON(g,spine,W.map(w=>Math.max(w*0.82,0.22)),"#ef8c2a");
    QSTROKE(g,bx,by,(bx+16)/2,(by+33.5)/2,16,33.5,1.2,"#ffb54e");
    QSTROKE(g,16,33.5,16,34.5,16,35.5,1.0,"#ffb54e");
    // cream-to-white underside wrapping round the spiral loop (slim: fits leg gap)
    const tail5=loop.slice(2); // 5 loop points: arc + curl-in
    RIBBON(g,tail5,[1.6,1.1,0.7,0.4,0.2],"#fdecc8");
    RIBBON(g,tail5,[1.1,0.7,0.45,0.25,0.12],"#fff3dc");
  }
  // legs: tapered + tabi + geta
  for(const s of [-1,1]){
    const lx=s<0?13.5+A.lx:18.5+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,30+ld],[lx,38+ld]],2.0,skin);
    STROKE(g,[[lx,37+ld],[lx,42+ld]],2.2,"#fff");
    ELL(g,lx,44+ld,2.4,0.9,"#222");
  }
  // kimono skirt: curved wrap panels (orange + blue), wavy hem
  for(const s of [-1,1]){
    const cxm=s<0?12:20;
    g.fillStyle=s<0?coat:blue; g.beginPath();
    g.moveTo(cxm*S,24*S);
    g.bezierCurveTo((cxm-2.4)*S,28*S,(cxm-2.0)*S,31*S,(cxm-1.6)*S,34*S);
    g.quadraticCurveTo(cxm*S,34.6*S,(cxm+1.6)*S,34*S);
    g.bezierCurveTo((cxm+2.0)*S,31*S,(cxm+2.4)*S,28*S,(cxm)*S,24*S); g.fill();
  }
  // FEMALE TORSO in kimono: hourglass, bust curve, collar V
  FEMTORSO(g,16,15,17.5,20.5,23,25, 9,10.5,7.4,10, coat, coatD, lite);
  ELL(g,13.6,17.8,1.8,2.0,blue); ELL(g,18.4,17.8,1.8,2.0,coat); // bust folds
  QSTROKE(g,16,15,14.5,18,14,21,0.9,"#fff"); QSTROKE(g,16,15,17.5,18,18,21,0.9,blueL); // collar V
  ELL(g,14.6,15.6,1.0,1.0,skin); GEM(g,15.6,16.2,0.6,"#1fae3e");
  // obi: cinched waist ring + cord bow (curved loops)
  ELL(g,16,24.2,5.2,1.5,obi);
  ELL(g,14,24.6,1.4,1.0,cord); ELL(g,18,24.6,1.4,1.0,cord); ELL(g,16,25.2,1.2,0.9,cord);
  // wide sleeves: flared curves (dark rim first so they pop off the tails)
  // arms held CLOSE to the torso (sleeve caps overlap the shoulders;
  // bridges painted over the tails so they never read detached)
  for(const s of [-1,1]){
    const bx=s<0?10.5+A.lax:21.5+A.rax;
    const sh=-s*1.8; // lower sleeve swings inward to rest against the waist
    const rim=s<0?coatD:blueD;
    // shoulder bridge: upper-arm + puff from the torso into the sleeve cap
    // (painted over the tails so the arm reads attached, not floating)
    STROKE(g,[[s<0?11.6+A.lax:20.4+A.rax,16.2],[bx+s*1.2,16.6]],2.6,s<0?coat:blue);
    ELL(g,s<0?10.8+A.lax:21.2+A.rax,15.9,2.2,1.7,s<0?coat:blue);
    ELL(g,s<0?10.8+A.lax:21.2+A.rax,15.5,1.4,0.9,s<0?lite:blueL);
    g.fillStyle=rim; g.beginPath();
    g.moveTo((bx-0.5)*S,15.4*S); g.lineTo((bx+s*2.6+0.5)*S,15.4*S);
    g.quadraticCurveTo((bx+s*3.2+0.6+sh*0.5)*S,20*S,(bx+s*2.0+0.5+sh)*S,24.1*S);
    g.lineTo((bx-s*0.6-0.5+sh)*S,24.1*S); g.quadraticCurveTo((bx-s*0.2-0.5+sh*0.5)*S,20*S,(bx-0.5)*S,15.4*S); g.fill();
    g.fillStyle=s<0?coat:blue; g.beginPath();
    g.moveTo(bx*S,16*S); g.lineTo((bx+s*2.6)*S,16*S);
    g.quadraticCurveTo((bx+s*3.2+sh*0.5)*S,20*S,(bx+s*2.0+sh)*S,23.5*S);
    g.lineTo((bx-s*0.6+sh)*S,23.5*S); g.quadraticCurveTo((bx-s*0.2+sh*0.5)*S,20*S,bx*S,16*S); g.fill();
    ELL(g,bx+s*0.7+sh,23.6,1.6,0.6,gold);
    STROKE(g,[[bx+s*0.7+sh,24],[bx+s*0.7+sh,26.5]],1.3,skin);
  }
  // foxfire orb floating by her left hand (like the reference's glowing ball)
  ELL(g,7.5+A.lax,22.5+A.la,2.6,2.6,"rgba(255,240,210,0.35)");
  ELL(g,7.5+A.lax,22.5+A.la,1.7,1.7,"#fff6e0");
  ELL(g,7.5+A.lax,22.5+A.la,1.0,1.0,"#ffffff");
  // back hair to shoulders FIRST (face + ears overlap it, never floats)
  // slim: frames the face instead of swallowing it
  HAIRBACK(g,16,1.0,16.5,11.0,8.5,"#c25e10",A.hx,hb);
  HAIRBACK(g,16,1.6,15.5,9.5,7.2,"#f07d1a",A.hx,hb);
  // fox ears: rooted IN the hair, not floating beside the skull
  for(const s of [-1,1]){
    const ex=16+s*4.0+A.hx;
    g.fillStyle="#c25e10"; g.beginPath();
    g.moveTo((ex-2.2)*S,(5.8+hb)*S); g.quadraticCurveTo(ex*S,(-0.2+hb)*S,(ex+2.2)*S,(5.8+hb)*S); g.closePath(); g.fill();
    g.fillStyle="#f07d1a"; g.beginPath();
    g.moveTo((ex-1.8)*S,(5.2+hb)*S); g.quadraticCurveTo(ex*S,(-0.4+hb)*S,(ex+1.8)*S,(5.2+hb)*S); g.closePath(); g.fill();
    ELL(g,ex,3.4+hb,0.9,1.2,"#fff");
    ELL(g,ex,3.6+hb,0.45,0.6,"#ffb54e");
    GEM(g,ex-s*1.2,9.8+hb,0.8,gold);
  }
  // neck + feminine oval face
  ELL(g,16+A.hx,14.2+hb,1.5,1.2,skinD);
  FACEOVAL(g,16+A.hx,9.4+hb,8.8,7,skin,"#fff2e2",skinD);
  // spiky forelock TUFT on the crown centre (not a full-width skull repaint)
  g.fillStyle="#f07d1a"; g.beginPath();
  g.moveTo((13.4+A.hx)*S,(6.6+hb)*S);
  g.lineTo((13.8+A.hx)*S,(4.4+hb)*S); g.lineTo((14.8+A.hx)*S,(5.9+hb)*S);
  g.lineTo((15.6+A.hx)*S,(3.9+hb)*S); g.lineTo((16.5+A.hx)*S,(5.7+hb)*S);
  g.lineTo((17.5+A.hx)*S,(4.3+hb)*S); g.lineTo((18.2+A.hx)*S,(5.9+hb)*S);
  g.lineTo((18.8+A.hx)*S,(6.6+hb)*S);
  g.quadraticCurveTo((16+A.hx)*S,(7.6+hb)*S,(13.4+A.hx)*S,(6.6+hb)*S); g.fill();
  ELL(g,16+A.hx,6.2+hb,2.2,0.6,"#ffb54e");
  // thin shoulder locks at the face EDGES (cheeks stay clear)
  SIDELOCK(g,11.9+A.hx,6.6+hb, 10.6+A.hx,11+hb, 11.0+A.hx,16+hb, 1.5,"#f07d1a","#ffb54e");
  SIDELOCK(g,20.1+A.hx,6.6+hb, 21.4+A.hx,11+hb, 21.0+A.hx,16+hb, 1.5,"#f07d1a","#ffb54e");
  EYEPAIR(g,16+A.hx,9.0+hb,2.4,8.8+hb,"#2f8fff","#5a2010");
  ELL(g,13.4+A.hx,10.8+hb,1.0,0.4,"rgba(255,150,150,0.5)"); ELL(g,18.6+A.hx,10.8+hb,1.0,0.4,"rgba(255,150,150,0.5)");
  LIPS(g,16+A.hx,11.8+hb,2.2,"#c02020",false);
};

/* ============ 8. MIRAGE DANCER — proper dancer body ============ */
D.mirage_dancer = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin="#d99a6a", skinD="#a86a42", skinL="#f0c090";
  const hair="#1a0f24", hairL="#4a2a5a";
  const rose="#e88bb0", roseD="#b05a7a", gold="#ffd93d", goldL="#fff2b0", ivory="#fff2c8";
  const sway=Sg(P,0,1), lift=P.atk?3:0;
  const gl=P.moving?([0,1,0,-1][P.f&3]):0;
  auraHD(g,hb,"rgba(232,139,176,0.24)","rgba(255,217,61,0.12)");
  // legs: long tapered dancer legs
  for(const s of [-1,1]){
    const lx=s<0?13+A.lx+gl:19+A.rx+gl, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,29+ld],[lx+(s*sway*0.4),38+ld]],2.2,skin);
    STROKE(g,[[lx,29+ld],[lx,33+ld]],0.6,skinL);
    ELL(g,lx,41.4+ld,2.4,0.8,gold); // anklet
    ELL(g,lx,44+ld,2.0,1.0,skin);   // bare foot arch
  }
  // sheer overskirt: two translucent curved panels, wavy coin hem
  for(const s of [-1,1]){
    const cxm=16+s*4.5+gl;
    g.fillStyle="rgba(232,139,176,0.85)"; g.beginPath();
    g.moveTo((16+s*1.5+gl)*S,25*S);
    g.bezierCurveTo((cxm+s*2)*S,29*S,(cxm+s*1.6)*S,32*S,(cxm+s*1.2)*S,35*S);
    g.quadraticCurveTo((16+s*4.5+gl)*S,36*S,(16+s*1.2+gl)*S,35*S);
    g.bezierCurveTo((16+s*0.8+gl)*S,32*S,(16+s*1.0+gl)*S,29*S,(16+s*1.5+gl)*S,25*S); g.fill();
    for(let k=0;k<3;k++) GEM(g,cxm+s*(k-1)*1.6,34.4,0.8,k%2?gold:"#c9962e");
  }
  // hips + midriff: hourglass bare skin
  FEMTORSO(g,16+gl,21,22,23.5,25,27, 7,8.4,6.2,8.6, skin, skinD, skinL);
  GEM(g,16+gl,24,0.8,gold); // navel jewel
  // bodice: two curved cups + straps (not a box)
  ELL(g,13.8+gl,17.6,2.1,2.4,rose); ELL(g,18.2+gl,17.6,2.1,2.4,rose);
  ELL(g,13.8+gl,17.0,2.1,0.9,ivory); ELL(g,18.2+gl,17.0,2.1,0.9,ivory);
  ELL(g,16+gl,18.2,0.8,1.6,"#7a2e4e");
  GEM(g,13.4+gl,17.8,0.7,gold); GEM(g,18.6+gl,17.8,0.7,gold);
  QSTROKE(g,12+gl,15.4,14+gl,14.2,16+gl,14.6,0.7,roseD); QSTROKE(g,20+gl,15.4,18+gl,14.2,16+gl,14.6,0.7,roseD);
  STROKE(g,[[11+gl,21.4],[21+gl,21.4]],0.8,gold);
  // arms raised: curved strokes + bangles + veils
  QSTROKE(g,10+gl+A.lax,16+A.la-lift, 6+gl+A.lax,12+A.la-lift*2, 5+gl+A.lax,9+A.la-lift*2, 1.5, skin);
  QSTROKE(g,22+gl+A.rax,16+A.ra-lift, 26+gl+A.rax,12+A.ra-lift*2, 27+gl+A.rax,9+A.ra-lift*2, 1.5, skin);
  ELL(g,8.4+gl+A.lax,17.4+A.la-lift,1.4,0.7,gold); ELL(g,23.6+gl+A.rax,17.4+A.ra-lift,1.4,0.7,gold);
  g.fillStyle="rgba(255,217,236,0.45)"; g.beginPath();
  g.moveTo((5+gl+A.lax)*S,(9+A.la-lift*2)*S);
  g.quadraticCurveTo((2+gl)*S,(15)*S,(4+gl+A.lax)*S,(22+A.la)*S);
  g.lineTo((6+gl+A.lax)*S,(22+A.la)*S); g.quadraticCurveTo((5+gl)*S,15*S,(5+gl+A.lax)*S,(9+A.la-lift*2)*S); g.fill();
  g.beginPath();
  g.moveTo((27+gl+A.rax)*S,(9+A.ra-lift*2)*S);
  g.quadraticCurveTo((30+gl)*S,15*S,(28+gl+A.rax)*S,(22+A.ra)*S);
  g.lineTo((26+gl+A.rax)*S,(22+A.ra)*S); g.quadraticCurveTo((27+gl)*S,15*S,(27+gl+A.rax)*S,(9+A.ra-lift*2)*S); g.fill();
  // back hair mass behind everything (face overlaps it)
  HAIRBACK(g,16+gl,1.0,21,13.5,11.5,hair,A.hx,hb);
  // neck + face
  ELL(g,16+A.hx,14+hb,1.5,1.2,skinD);
  FACEOVAL(g,16+A.hx,9.6+hb,8.8,7,skin,skinD,skinL);
  EYEPAIR(g,16+A.hx,9.2+hb,2.3,9.0+hb,"#e89a1a","#4a2010");
  ELL(g,13.4+A.hx,11.2+hb,1.1,0.45,"#ff9ab0"); ELL(g,18.6+A.hx,11.2+hb,1.1,0.45,"#ff9ab0");
  LIPS(g,16+A.hx,12+hb+(P.atk?0.5:0),2.6,"#a02040",P.atk);
  GEM(g,10+A.hx,10.6+hb,0.8,gold); GEM(g,22+A.hx,10.6+hb,0.8,gold);
  // hair: volumetric top overlapping forehead + shoulder locks (rooted at temples)
  ELL(g,16+A.hx,5.6+hb,6.6,1.9,hair);
  ELL(g,16+A.hx,5.0+hb,5.4,1.0,hairL);
  SIDELOCK(g,11.6+A.hx,6.2+hb, 9.0+gl,12+hb, 9.2+gl,20+hb, 2.3,hair,hairL);
  SIDELOCK(g,20.4+A.hx,6.2+hb, 23.0+gl,12+hb, 22.8+gl,20+hb, 2.3,hair,hairL);
  STROKE(g,[[11+A.hx,4+hb],[21+A.hx,4+hb]],0.7,gold);
  GEM(g,16+A.hx,5.4+hb,1.0,rose);
};

/* ============ 9. RUSALKA QUEEN (kept curvy, smoothed) ============ */
D.rusalka_queen = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const drift=Sg(P,0,1), lift=P.atk?3:0;
  const gl=P.moving?([0,1,0,-1][P.f&3]):0;
  const skin="#e8f0e8", hair="#2a9a8a", hairD="#1a5a4a", glow="#bfe8ff";
  auraHD(g,hb,"rgba(122,217,201,0.22)","rgba(122,217,201,0.12)");
  ELL(g,5,10,0.8,0.8,glow); ELL(g,25,6,0.8,0.8,glow);
  // tail: curved ribbon + fluke
  RIBBON(g,[[16+gl,28],[13+gl,32+drift],[14+gl,36],[16+gl,39]], [7,5.6,3.6,1.6], hair);
  RIBBON(g,[[16+gl,28],[14.5+gl,32+drift],[15+gl,35]], [3.2,2.4,1.4], hairD);
  ELL(g,14.5+gl,31.5+drift,1.5,0.8,glow);
  ELL(g,12+gl,34+drift,1.2,2.2,hair); ELL(g,20+gl,34-drift,1.2,2.2,hair); // side fins
  // torso: hourglass gown
  FEMTORSO(g,16+gl,15,17,20,23,28, 8,9.6,6.6,9.4, "#1a4a5a", "#0e2a34", "#2a6a7a");
  ELL(g,13.8+gl,17.6,1.8,2.0,skin); ELL(g,18.2+gl,17.6,1.8,2.0,skin); // bust
  QSTROKE(g,14+gl,19,14+gl,22,14+gl,24,0.8,"#7ad9c9"); QSTROKE(g,18+gl,19,18+gl,22,18+gl,24,0.8,"#7ad9c9");
  ELL(g,16+gl,28.4,5,0.8,glow);
  // veil wings + arms: curved
  QSTROKE(g,8+gl,16-lift, 5+gl,18-lift, 5+gl,24-lift, 1.6, hair);
  QSTROKE(g,24+gl,16-lift, 27+gl,18-lift, 27+gl,24-lift, 1.6, hair);
  STROKE(g,[[8.5+gl,17-lift],[8+gl,24-lift]],1.4,skin);
  STROKE(g,[[23.5+gl,17-lift],[24+gl,24-lift]],1.4,skin);
  HAIRBACK(g,16+gl,0.6,24,12,9.5,hairD,0,0);
  HAIRBACK(g,16+gl,1.2,23,10.5,8,hair,0,0);
  FACEOVAL(g,16+gl,9.4,8.4,7,skin,"#b8c8c8","#fff");
  for(const s of [-1,1]){ ELL(g,16+s*2.4+gl,9.2,1.2,1.1,"#7fd4ff"); ELL(g,16+s*2.4+gl,9.4,0.45,0.65,"#0a2a34"); }
  LIPS(g,16+gl,12.2,2.2,"#a02040",false);
  ELL(g,13+gl,11.2,0.5,0.8,glow); ELL(g,19+gl,11.2,0.5,0.8,glow); // weeping glow
  // parted crown: two sweeps leave forehead skin visible (not a hood cap)
  ELL(g,13.0+gl,4.8,2.4,1.8,hair);
  ELL(g,19.0+gl,4.8,2.4,1.8,hair);
  ELL(g,12.6+gl,4.4,1.4,0.8,glow);
  ELL(g,19.4+gl,4.4,1.4,0.8,glow);
  ELL(g,16+gl,6.1,2.4,1.2,skin); // centre part shows forehead skin
  SIDELOCK(g,12.2+gl,6.4, 9.8+gl,14, 10.2+gl,24, 1.7,hair,glow);
  SIDELOCK(g,19.8+gl,6.4, 22.2+gl,14, 21.8+gl,24, 1.7,hair,glow);
  ELL(g,16+gl,0.8,6,1.2,glow); // pearl crown
  for(const cx of [11,16,21]) ELL(g,cx+gl,0.4,1.2,1.6,glow);
  ELL(g,25+gl,9-lift,3.5,3.5,"rgba(191,232,255,0.3)");
  STROKE(g,[[25+gl,26-lift],[25+gl,11-lift]],1.0,"#8a5a33");
  ELL(g,25+gl,7.5-lift,2.4,2.4,glow); ELL(g,25+gl,7.8-lift,1.3,1.3,"#fff");
};

/* ============ 10. NAGA RAJA — coiled king, 5 real heads ============ */
D.naga_raja = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const coil=tint&&tint!=="#ffffff"?tint:"#2a8a5a";
  const dk=shade(coil,-42), deep=shade(coil,-72), lite=shade(coil,32);
  const gold="#ffd93d", goldL="#fff2b0";
  const skin="#e8c9a0", skinD="#b88a5a";
  auraHD(g,hb,"rgba(60,200,120,0.24)","rgba(255,217,61,0.10)");
  const sw=Sg(P,0,1), sw2=Sg(P,2,1);
  // SLITHER (same rhythm as the medusa): coils + rising torso morph S
  // into its horizontal mirror and back each stride — S, straight-ish,
  // mirror-S, straight-ish. Shoulders/head fan stay put while the serpent
  // half slithers beneath them. Rest-S tier centres, top to bottom:
  const slT=P.moving?P.f*(Math.PI/2):P.t*1.2;
  const slM=(1-Math.cos(slT))/2;
  const mir=x=>x+(32-x*2)*slM; // lerp a centre to its mirror around x=16
  // GRAND COILS: two stacked elliptical loops (curved!)
  ELL(g,mir(13.5),38,10.5,5.2,deep);
  ELL(g,mir(13.5),37.4,9.4,4.4,coil);
  ELL(g,mir(13.5),37.0,7.6,3.2,shade(coil,14));
  ELL(g,mir(13.5),36.6,5.6,2.0,deep);
  ELL(g,mir(18.5),32.5,7.5,3.4,coil); ELL(g,mir(18.5),32.1,6.2,2.4,shade(coil,18));
  ELL(g,mir(18.5),32.0,4.0,1.2,deep);
  for(let k=0;k<10;k++){ const a=k/10*Math.PI*2; ELL(g,mir(13.5)+Math.cos(a)*8.6,37.4+Math.sin(a)*4.0+sw*0.3,0.6,0.5,dk); }
  ELL(g,mir(18.5)-7.5,34.4,2.0,1.1,gold); ELL(g,mir(18.5)+7.5,34.4,2.0,1.1,gold);
  // rising torso: S-curve ribbon from coils to shoulders
  RIBBON(g,[[mir(18.5),32],[mir(17.0),28],[mir(15.2),24],[mir(16.5),20],[16,17]], [7.2,6.6,6.0,5.4,4.6], coil);
  RIBBON(g,[[mir(18.5),31],[mir(16.8),27],[mir(15.6),23]], [3.0,2.8,2.4], lite);
  // cuirass: rounded gold-chased breastplate
  ELL(g,16,20,4.6,3.4,"#d9b96a"); ELL(g,16,19.6,3.8,2.4,"#8a6a2a");
  ELL(g,16,20,2.6,1.6,"#c93b3b"); ELL(g,15.6,19.8,0.5,0.5,"#fff");
  STROKE(g,[[11.5,22.6],[20.5,22.6]],0.8,gold);
  // 4 arms: curved, upper holds khanda, lower in mudra
  STROKE(g,[[9.5,18+sw],[7,24+sw]],1.6,coil);
  ELL(g,7,25+sw,1.6,1.0,gold); ELL(g,7,26.5+sw,1.2,1.0,"#c9ccd4");
  STROKE(g,[[22.5,18+sw2],[25,24+sw2]],1.6,coil);
  STROKE(g,[[25,24+sw2],[25,20+sw2]],1.3,"#8a5a33"); ELL(g,25,19+sw2,2.0,0.8,"#d9c27f");
  STROKE(g,[[10.5,21+sw2],[8.5,26+sw2]],1.3,coil); ELL(g,8.5,26.6+sw2,1.2,0.6,gold);
  STROKE(g,[[21.5,21+sw],[23.5,26+sw]],1.3,coil); ELL(g,23.5,26.6+sw,1.2,0.6,"#7fd4ff");
  // HOOD FAN: big curved cobra fan behind heads
  g.fillStyle=coil; g.beginPath();
  g.moveTo(5*S,12*S);
  g.quadraticCurveTo(16*S,0*S,27*S,12*S);
  g.quadraticCurveTo(26*S,14*S,16*S,13*S);
  g.quadraticCurveTo(6*S,14*S,5*S,12*S); g.fill();
  g.strokeStyle=deep; g.lineWidth=0.7*S; g.beginPath();
  g.moveTo(6*S,11*S); g.quadraticCurveTo(16*S,2*S,26*S,11*S); g.stroke();
  // 5 HEADS: each a full SERPENT_HEAD face across the fan
  const heads=[[-8.6,7.5,-0.45],[-4.4,5.8,-0.22],[0,5.2,0],[4.4,5.8,0.22],[8.6,7.5,0.45]];
  heads.forEach((h,i)=>{
    const wob=((i&1)?sw:sw2)*0.6;
    SERPENT_HEAD(g,16+h[0]+wob,h[1],3.6,3.0,coil,shade(coil,30),"#ffe14d",h[2],true);
    ELL(g,16+h[0]+wob,h[1]+1.8,1.7,0.35,gold);
  });
  // central human-royal face below fan (oval, not box)
  FACEOVAL(g,16,14.6,8.4,6.6,skin,skinD,"#fff2e0");
  for(const s of [-1,1]){ ELL(g,16+s*2.4,14.2,1.3,1.3,"#ffe14d"); ELL(g,16+s*2.4,14.3,0.6,0.8,"#111"); }
  LIPS(g,16,17.4,2.4,"#7a1f1f",false);
  ELL(g,16,12.2,5,0.8,gold); GEM(g,16,11.4,0.9,"#c93b3b");
};

/* ============ 11. PYRE QUEEN ============ */
D.pyre_queen = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const flame="#ff5a1a", dk="#7a1e04", deep="#3a0e02", lite="#ff9a5a";
  const gold="#ffd93d";
  const skin="#e8a080", skinD="#b06a4a", skinL="#ffe0c0";
  auraHD(g,hb,"rgba(255,110,30,0.28)","rgba(255,217,61,0.14)");
  const fl=P.atk?1.5:0, wv=Sg(P,0,1)*0.6;
  // flame hair: scalp dome overlapping forehead (connects flames to skull) + tongues
  ELL(g,16+A.hx+wv,5.4+hb-fl,6.4,1.8,flame);
  ELL(g,16+A.hx+wv,4.8+hb-fl,4.8,1.0,"#ff7a2a");
  for(const [dx,w,h,c] of [[0,9,5,flame],[-3,3,8,flame],[3,3,8,"#ff7a2a"],[0,4,4,"#ffd93d"]]){
    g.fillStyle=c; g.beginPath();
    g.moveTo((11+dx+A.hx+wv)*S,(4+hb-fl)*S);
    g.quadraticCurveTo((16+dx+A.hx+wv)*S,(-1+hb-fl)*S,(21+dx+A.hx+wv)*S,(4+hb-fl)*S);
    g.quadraticCurveTo((16+dx+A.hx+wv)*S,(2+hb)*S,(11+dx+A.hx+wv)*S,(4+hb-fl)*S); g.fill();
  }
  for(const s of [-1,1]){
    const lx=s<0?13.2+A.lx:18.8+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,30+ld],[lx,38+ld]],2.2,skin);
    STROKE(g,[[lx,30+ld],[lx,34+ld]],0.6,skinL);
    ELL(g,lx,44+ld,2.6,1.0,dk);
  }
  // flame gown: flickering curved panels
  for(const s of [-1,1]){
    const cxm=s<0?12:20;
    g.fillStyle=dk; g.beginPath();
    g.moveTo((cxm-1)*S,24*S);
    g.bezierCurveTo((cxm-4)*S,28*S,(cxm-3)*S,32*S,(cxm-2.4)*S,36*S);
    g.quadraticCurveTo(cxm*S,35*S,(cxm+2.4)*S,36*S);
    g.bezierCurveTo((cxm+3)*S,32*S,(cxm+4)*S,28*S,(cxm+1)*S,24*S); g.fill();
    QSTROKE(g,cxm,26,cxm+s*0.6,31,cxm+s*0.3,35,0.9,flame);
  }
  FEMTORSO(g,16,14,17,20,23,25, 9,10.4,7.2,10, flame, deep, lite);
  ELL(g,13.6,17.4,1.9,2.2,dk); ELL(g,18.4,17.4,1.9,2.2,dk);
  ELL(g,16,19.4,2.6,1.6,gold); ELL(g,16,19.2,1.6,0.8,flame);
  STROKE(g,[[6+A.lax,17+A.la],[6+A.lax,24+A.la]],1.8,flame);
  ELL(g,6+A.lax,24.4+A.la,1.6,0.7,gold); STROKE(g,[[6+A.lax,25+A.la],[6+A.lax,27+A.la]],1.3,skin);
  const fw=P.atk?2:-2;
  g.fillStyle=gold; g.beginPath(); g.moveTo(22*S,21*S); g.lineTo((27+A.rax)*S,(12+fw)*S); g.lineTo(26*S,21*S); g.fill();
  g.fillStyle=flame; g.beginPath(); g.moveTo(23*S,21*S); g.lineTo(26*S,(14+fw)*S); g.lineTo(26*S,21*S); g.fill();
  FACEOVAL(g,16+A.hx,9.6+hb,9,7,skin,skinD,skinL);
  EYEPAIR(g,16+A.hx,9.2+hb,2.4,9.0+hb,"#ff5a1a","#5a1408");
  LIPS(g,16+A.hx,12+hb,2.6,"#c01a1a",false);
  STROKE(g,[[10+A.hx,4.6+hb],[22+A.hx,4.6+hb]],0.8,gold);
};

/* ============ 12. VOLCANO PONTIFF ============ */
D.volcano_pontiff = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#5a1e04", dk="#2e0e02", deep="#140602", lite="#8a4a1a";
  const gold="#ffd93d";
  const skin="#c98a5a", skinD="#8a5a33", skinL="#f2c090";
  auraHD(g,hb,"rgba(255,122,42,0.28)","rgba(255,217,61,0.12)");
  g.fillStyle=robe; g.beginPath();
  g.moveTo(11*S,27*S); g.bezierCurveTo(7*S,32*S,6*S,37*S,6.5*S,42*S);
  g.quadraticCurveTo(16*S,43*S,25.5*S,42*S);
  g.bezierCurveTo(26*S,37*S,25*S,32*S,21*S,27*S);
  g.quadraticCurveTo(16*S,26*S,11*S,27*S); g.fill();
  QSTROKE(g,12,29,12,35,12,41,0.7,deep); QSTROKE(g,20,29,20,35,20,41,0.7,deep);
  g.strokeStyle=gold; g.lineWidth=1.1*S; g.beginPath();
  g.moveTo(6.5*S,42*S); g.quadraticCurveTo(16*S,43*S,25.5*S,42*S); g.stroke();
  FEMTORSO(g,16,15,18,21,24,27, 10,11,8,10.5, robe, deep, lite);
  ELL(g,16,19.5,3.0,3.6,gold); ELL(g,16,19.8,1.7,2.6,"#ff5a1a"); ELL(g,16,19.6,0.9,1.4,"#fff");
  STROKE(g,[[8+A.lax,17+A.la],[7+A.lax,26+A.la]],1.8,robe);
  STROKE(g,[[7+A.lax,26+A.la],[7+A.lax,28+A.la]],1.3,skin);
  const up=P.atk?-4:0;
  STROKE(g,[[24+A.rax,17+A.ra],[24+A.rax,25+A.ra]],1.8,robe);
  ELL(g,24+A.rax,7+A.ra+up,4.5,4.5,"rgba(255,122,42,0.32)");
  STROKE(g,[[24+A.rax,25+A.ra],[24+A.rax,12+A.ra+up]],1.1,"#3a2a1a");
  ELL(g,24+A.rax,7+A.ra+up,2.8,3.6,gold); ELL(g,24+A.rax,7.2+A.ra+up,1.8,2.2,"#ff5a1a"); ELL(g,24+A.rax,7+hb*0+A.ra+up,1.0,1.2,"#fff");
  // split mitre: two curved peaks
  for(const s of [-1,1]){
    g.fillStyle=gold; g.beginPath();
    g.moveTo(16*S,(6+hb)*S); g.quadraticCurveTo((16+s*5)*S,(0+hb)*S,(16+s*3.4)*S,(6+hb)*S); g.closePath(); g.fill();
  }
  ELL(g,16,6.4+hb,6,0.8,"#ff5a1a");
  FACEOVAL(g,16+A.hx,9.6+hb,9,7,skin,skinD,skinL);
  for(const s of [-1,1]){ ELL(g,16+s*2.4+A.hx,9.2+hb,1.2,1.1,"#1a0a04"); ELL(g,16+s*2.4+A.hx,9.3+hb,0.55,0.6,"#ff7a2a"); }
  LIPS(g,16+A.hx,12.2+hb,2.4,"#7a2a10",false);
  GEM(g,16+A.hx,1.6+hb,1.0,"#ff5a1a");
};

/* ============ 13. GODDESS OF DAWN — proper body like rusalka ============ */
D.goddess = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const hair="#f0c94e", hairD="#c9962e", hairL="#ffe9a0";
  const rib="#2a4ad0", ribD="#1a2a8a", ribL="#7a9bff";
  const skin="#f6d3b3", skinD="#e0a878";
  const dress="#f7f3ea", dressD="#d8cfc0", fold="#c9bda8", frill="#fffdf6";
  const gold="#d8a018", goldL="#f6d34e", goldD="#8a6410";
  g.fillStyle="rgba(255,214,120,0.24)"; g.beginPath(); g.ellipse(16*S,20*S+hb*S,11*S,15*S,0,0,7); g.fill();
  ELL(g,16,46,7,1.2,"rgba(0,0,0,0.28)");
  ELL(g,16,5+hb,8,3.2,"rgba(246,211,78,0.35)");
  STROKE(g,[[10,4.4+hb],[22,4.4+hb]],0.5,gold); STROKE(g,[[10,6.4+hb],[22,6.4+hb]],0.4,goldD);
  // legs: tapered, one stockinged
  STROKE(g,[[13.2+A.lx,30+A.ld],[13.2+A.lx,38+A.ld]],2.1,skin);
  STROKE(g,[[18.8+A.rx,30+A.rd],[18.8+A.rx,38+A.rd]],2.1,skin);
  STROKE(g,[[13.2+A.lx,35+A.ld],[13.2+A.lx,40+A.ld]],2.3,"#f4f0e8"); // stocking
  ELL(g,13.2+A.lx,33.6+A.ld,1.4,0.7,gold);
  ELL(g,12.8+A.lx,44+A.ld,2.4,0.9,"#8a5a33"); ELL(g,19.2+A.rx,44+A.rd,2.4,0.9,"#8a5a33");
  // skirt: flared curved drape with wavy frill hem
  g.fillStyle=dress; g.beginPath();
  g.moveTo(11.5*S,24*S);
  g.bezierCurveTo(8*S,28*S,7*S,32*S,7.5*S,36*S);
  g.quadraticCurveTo(9.5*S,36.8*S,11.5*S,36*S);
  g.quadraticCurveTo(13.5*S,36.9*S,16*S,36.2*S);
  g.quadraticCurveTo(18.5*S,36.9*S,20.5*S,36*S);
  g.quadraticCurveTo(22.5*S,36.8*S,24.5*S,36*S);
  g.bezierCurveTo(25*S,32*S,24*S,28*S,20.5*S,24*S);
  g.quadraticCurveTo(16*S,23*S,11.5*S,24*S); g.fill();
  QSTROKE(g,13,25,12.6,30,12.8,35,0.6,fold); QSTROKE(g,19,25,19.4,30,19.2,35,0.6,fold);
  for(let k=0;k<5;k++) ELL(g,9.5+k*3.4,35.8,1.1,1.0,frill);
  for(let k=0;k<3;k++){ GEM(g,11+k*2.6,29,0.6,gold); GEM(g,19-k*2.4,30,0.6,gold); }
  // FEMALE TORSO: hourglass bodice
  FEMTORSO(g,16,14,16.8,19.6,22,24, 8.6,10.2,7.0,9.6, dress, dressD, "#fff");
  ELL(g,13.8,16.8,1.9,2.0,dress); ELL(g,18.2,16.8,1.9,2.0,dress); // bust
  QSTROKE(g,16,15.4,16,18,16,21,0.7,fold);
  ELL(g,16,19,2.0,1.6,rib); ELL(g,16,18.8,1.2,0.9,ribL); GEM(g,16,19.2,0.6,goldL);
  STROKE(g,[[11,23.6],[21,23.6]],1.1,gold);
  // arms: bare shoulders + hanging sleeves (curved)
  STROKE(g,[[10+A.lax,16+A.la],[8+A.lax,19+A.la]],1.5,skin);
  STROKE(g,[[22+A.rax,16+A.ra],[24+A.rax,19+A.ra]],1.5,skin);
  for(const s of [-1,1]){
    const bx=s<0?7.5+A.lax:24.5+A.rax;
    g.fillStyle="#f2ede2"; g.beginPath();
    g.moveTo(bx*S,19*S); g.lineTo((bx+s*1.4)*S,19*S);
    g.quadraticCurveTo((bx+s*2)*S,24*S,(bx+s*1)*S,28*S);
    g.lineTo((bx-s*0.8)*S,28*S); g.quadraticCurveTo((bx-s*0.6)*S,24*S,bx*S,19*S); g.fill();
    STROKE(g,[[bx+s*0.1,28],[bx+s*0.1,29.6]],1.2,skin);
  }
  // dawnblade: leaf-shaped glow
  const swM=P.atk?-3:0;
  ELL(g,26+A.rax,20+swM,4,9,"rgba(246,211,78,0.35)");
  QSTROKE(g,26+A.rax,28+swM, 26+A.rax,21+swM, 26+A.rax,13+swM, 1.2, "#dfe8f2");
  // back hair behind shoulders (face overlaps it)
  HAIRBACK(g,16,1.0,16.5,14,11.5,hairD,A.hx,hb);
  HAIRBACK(g,16,1.6,15.5,12,9.5,hair,A.hx,hb);
  // neck + feminine face
  ELL(g,16+A.hx,13.6+hb,1.5,1.2,skinD);
  FACEOVAL(g,16+A.hx,9.4+hb,8.8,7,skin,skinD,"#fff2e2");
  EYEPAIR(g,16+A.hx,9.0+hb,2.4,8.8+hb,"#d8a018","#c9962e");
  ELL(g,13.4+A.hx,10.8+hb,1.0,0.4,"rgba(255,150,150,0.4)"); ELL(g,18.6+A.hx,10.8+hb,1.0,0.4,"rgba(255,150,150,0.4)");
  LIPS(g,16+A.hx,11.8+hb,2.4,"#c06060",false);
  // hair: volumetric crown overlapping forehead + shoulder locks + ribbon
  ELL(g,16+A.hx,5.6+hb,6.6,1.9,hair);
  ELL(g,16+A.hx,5.0+hb,5.2,1.0,hairL);
  SIDELOCK(g,11.6+A.hx,6.2+hb, 10.0+A.hx,11+hb, 10.4+A.hx,15.5+hb, 2.1,hair,hairL);
  SIDELOCK(g,20.4+A.hx,6.2+hb, 22.0+A.hx,11+hb, 21.6+A.hx,15.5+hb, 2.1,hair,hairL);
  QSTROKE(g,24+A.hx,2+hb, 25+A.hx,5+hb, 24.5+A.hx,8+hb, 1.2, rib);
};

/* ============ 14. PETER THE FALLEN ============ */
D.peter_the_fallen = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const WA=Wflap(P);
  const fl=(P.f%2===0), beat=(P.atk||(P.f%4<2));
  ELL(g,16,22+hb,12,15,"rgba(122,43,255,0.30)");
  ELL(g,16,24+hb,8,11,"rgba(255,42,90,0.14)");
  ELL(g,16,45,10,1.4,"rgba(0,0,0,0.35)");
  for(const s of [-1,1]){
    g.save(); g.translate(16*S,20*S); g.rotate(s*WA*0.5); g.translate(-16*S,-20*S);
    g.fillStyle="#0a0612"; g.beginPath();
    if(s<0){ g.moveTo(10*S,8*S); g.quadraticCurveTo(2*S,12*S,3*S,26*S); g.quadraticCurveTo(6*S,25*S,10*S,24*S); g.closePath(); }
    else { g.moveTo(22*S,8*S); g.quadraticCurveTo(30*S,12*S,29*S,26*S); g.quadraticCurveTo(26*S,25*S,22*S,24*S); g.closePath(); }
    g.fill();
    ELL(g,s<0?6:26,17,2.6,5,"#1e1030");
    g.restore();
  }
  for(const h of [[5,9,2,2],[7,5,2,4],[10,2,2,6],[18,2,2,6],[21,5,2,4],[25,9,2,2]]){
    QSTROKE(g,h[0]+A.hx+h[2]/2,h[1]+hb+h[3], h[0]+A.hx+h[2]/2,h[1]+hb, h[0]+A.hx+h[2]/2,h[1]+hb, 1.1, "#e8e0d0");
  }
  ELL(g,16,3+hb,7,1.6,"rgba(160,74,255,0.5)");
  for(const s of [-1,1]){
    const lx=s<0?12.5+A.lx:19.5+A.rx, ld=s<0?A.ld:A.rd;
    STROKE(g,[[lx,30+ld],[lx,38+ld]],2.8,"#14141c");
    QSTROKE(g,lx,32+ld,lx,35+ld,lx,38+ld,0.5,s<0?"#7a2bff":"#ff2a5a");
    ELL(g,lx,44+ld,2.6,1.1,"#050508");
  }
  ELL(g,16,21,7,6,"#101018");
  ELL(g,16,21.5,4,3,"#0d0312");
  ELL(g,16,beat?21.6:21.2,3,beat?1.2:0.8,"#ff2a5a"); ELL(g,16,21.4,1.6,0.5,"#fff");
  for(const s of [-1,1]){ ELL(g,16+s*5,15.5,3,2.5,"#14141c"); }
  STROKE(g,[[6.5+A.lax,19+A.la],[6+A.lax,28+A.la]],1.7,"#101018");
  STROKE(g,[[6+A.lax,28+A.la],[6+A.lax,31+A.la]],1.4,"#cfc4b8");
  const swM=P.atk?-4:0;
  ELL(g,26,20+swM,4,9,"rgba(160,74,255,0.40)");
  STROKE(g,[[24+A.rax,26+A.ra],[24+A.rax,18+A.ra+swM]],1.6,"#101018");
  QSTROKE(g,24,24+swM, 25,15+swM, 25.5,5+swM, 1.3, "#a04aff");
  QSTROKE(g,26,24+swM, 26.5,15+swM, 26,5+swM, 0.5, "#fff");
  FACEOVAL(g,16+A.hx,11.5+hb,9.4,10,"#06060c","#000","#14141c");
  for(const s of [-1,1]){
    const ex=16+s*2.6+A.hx;
    if(P.atk) ELL(g,ex,11+hb,2.0,1.0,"#fff");
    else { ELL(g,ex,11+hb,2.0,0.9,"#5a1ac8"); ELL(g,ex,11+hb,0.7,0.4,"#fff"); }
  }
  for(const s of [-1,1]) QSTROKE(g,16+s*3+A.hx,12+hb, 16+s*2+A.hx,14+hb, 16+s*2.4+A.hx,15.5+hb, 0.5, "#7a2bff");
  ELL(g,16+A.hx,13.4+hb,3,0.8,"#000");
  for(let x=0;x<3;x++){ ELL(g,(14.4+x*1.2)+A.hx,13.4+hb,0.35,0.4,"#fff"); }
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="HD14|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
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
window.__bossHD14Loaded = true;
window.__HD14_D = D;
})();
