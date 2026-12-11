/* src/sprites/sprite_dragons_fearsome.js — FEARSOME DRAGONS at NATIVE 64x80.
 * Outermost override (loads AFTER sprite_ink_outline.js). Replaces 13 kinds:
 *   lesser_wyvern, wyvern_fledgling, peak_dragon, frostwyrm, umbral_wyrm,
 *   divine_dragon, wyvern_matriarch (original 7) + black_dragon, bone_dragon,
 *   void_dragon, cloud_dragon, ground_dragon (second-wave ancients)
 *   + petal_drake (orchard wyvern, shadows the older chibi painters).
 * FRONT-FACING BUILD: all 7 look TOWARD the observer — symmetric broad
 * skull with two forward eyes, foreshortened snout + fangs, horns sweeping
 * out both sides, wide chest with belly plates, wings spread left+right,
 * tails curling out to the viewer's right. Wyverns = hind legs only;
 * true dragons = fore + hind legs; wyrms = coil base + forelegs + wings.
 * Poses: walk = alternating leg lift + body sway + wing beat + tail lash;
 * atk = lunge + jaw gape; hurt = recoil + droop. Same 64x80 canvas,
 * bossScale untouched. Tier-scaled dark rim baked (1/2/3px, bakeOutline).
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
function cv(w,h){ const c=document.createElement("canvas"); c.width=(w||64); c.height=(h||80); return c; }
/* Ground shadow ONLY (no halo wash). */
function auraShadow(g,hb,c1,c2){
  g.fillStyle="rgba(0,0,0,0.38)"; g.beginPath(); g.ellipse(32,73,19,5,0,0,7); g.fill();
  try{
    g.fillStyle=c1; g.beginPath(); g.ellipse(32,70,15,4,0,0,7); g.fill();
  }catch(e){}
}
function spark(g,list){ for(const s of list) px(g,s[0],s[1],2,2,s[2]); }
function ln(g,x0,y0,x1,y1,c){
  const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1)|0;
  for(let i=0;i<=n;i++){ const t=n?i/n:0;
    px(g,Math.round(x0+(x1-x0)*t),Math.round(y0+(y1-y0)*t),2,2,c); }
}
/* Bold 3px spar line. */
function spar(g,x0,y0,x1,y1,c){
  const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1)|0;
  for(let i=0;i<=n;i++){ const t=n?i/n:0;
    px(g,Math.round(x0+(x1-x0)*t)-1,Math.round(y0+(y1-y0)*t)-1,3,3,c); }
}
function bakeOutline(c,r,gg,b){
  try{
    const g=c.getContext("2d"), W=c.width, H=c.height;
    const img=g.getImageData(0,0,W,H), d=img.data;
    const edge=new Uint8Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=(y*W+x)*4;
      if(d[i+3]<128) continue;
      const l=x>0?d[i-1]:0, rr=x<W-1?d[i+7]:0;
      const u=y>0?d[i-W*4+3]:0, dn=y<H-1?d[i+W*4+3]:0;
      if(l<128||rr<128||u<128||dn<128) edge[y*W+x]=1;
    }
    for(let k=0;k<W*H;k++) if(edge[k]){ const i=k*4; d[i]=r; d[i+1]=gg; d[i+2]=b; }
    g.putImageData(img,0,0);
  }catch(e){}
  return c;
}
function P_of(ph){ try{ return window.Anim.normP(ph); }catch(e){ return {f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; } }
function Q_of(P){ try{ const q=window.Anim.quad(P); if(P.moving||P.atk){ q.d1*=1.5; q.d2*=1.5; q.x1*=1.5; q.x2*=1.5; } return q; }catch(e){ return {d1:0,d2:0,x1:0,x2:0}; } }
function Hb2(P){ try{ if(P.hurt) return (P.f&1)?-4:2; const h=window.Anim.hbob(P); return P.moving?h*2:(P.idle?h*4:h*2); }catch(e){ return 0; } }
function Sg2(P,i,a){ try{ const s=window.Anim.seg(P,i,a||1); if(P.hurt) return s*2+((P.f&1)?4:-4); return s*(P.moving?3:2); }catch(e){ return 0; } }
function lift2(P){ return P.hurt?((P.f&1)?12:6):P.atk?18:P.moving?[-8,2,16,2][P.f&3]:(P.idle?2:-1); }
/* walk head-sway [x,y] per stride frame (side-view legacy; front uses lean). */
function headSway(P){ return P.moving?[[1,0],[-1,-1],[-1,0],[1,-1]][P.f&3]:[0,0]; }
/* Stepped neck band (works for vertical front necks too). */
function neckTo(g,x0,y0,x1,y1,w0,w1,c,hi){
  const n=Math.max(Math.abs(y1-y0),Math.abs(x1-x0),1)|0;
  for(let i=0;i<=n;i++){ const t=n?i/n:0;
    const x=Math.round(x0+(x1-x0)*t), y=Math.round(y0+(y1-y0)*t);
    const w=Math.max(3,Math.round(w0+(w1-w0)*t));
    px(g,x-(w>>1),y,w,3,c);
    if(hi&&i%2===0) px(g,x-(w>>1),y,2,3,hi);
  }
}
const D = {};

/* ============ FRONT-VIEW SHARED HELPERS ============ */
// single forward eye with socket gutter + brow shade. Pupil centered = staring at YOU.
function eyeFront(g,x,y,w,h,glow,pupil){
  px(g,x-1,y-1,w+2,h+2,"#0a0808");
  px(g,x,y,w,h,"#1a0e08");
  px(g,x,y+1,w-1,h-2,glow);
  px(g,x+((w/2)|0)-1,y+1,2,h-2,pupil||"#111");
  px(g,x,y,2,2,"#fff");
  px(g,x-1,y-2,w+2,2,"rgba(0,0,0,0.55)");
}
// front leg column + fan foot with 3 toes facing the viewer. y1 = ankle.
function legFront(g,x,y0,y1,wd,cUp,cLow,clawC){
  const gut="rgba(0,0,0,0.55)";
  px(g,x-1,y0-1,wd+2,y1-y0+4,gut);
  px(g,x,y0,wd,y1-y0,cUp);
  px(g,x,y0,2,y1-y0,cLow);
  px(g,x,y0,wd,2,"rgba(255,255,255,0.35)");
  px(g,x-3,y1-2,wd+6,4,cUp); px(g,x-3,y1+2,wd+6,2,shade(cUp,-45));
  const tw=((wd+6)/3)|0;
  for(let i=0;i<3;i++){ const tx=x-3+i*tw;
    px(g,tx,y1+2,tw,2,cUp); px(g,tx,y1+4,tw-1,2,clawC); px(g,tx,y1+4,tw-1,1,"#fff");
  }
}
// symmetric front wing sweeping up-out. m=-1 left, +1 right.
// Broad membrane: leading spar to the tip, 4 finger spars, deep scallops,
// wide trailing root tucked behind the torso/legs (painters draw wings first).
function wingFront(g,sx,sy,m,off,spread,W,o){
  let tx=Math.round(sx+m*(off+spread*0.5));
  tx=Math.max(4,Math.min(59,tx));
  let ty=Math.round(sy-30+W*0.6);
  ty=Math.max(2,ty);
  const ax=sx+m*11, ay=sy+12;
  const F=[0.25,0.45,0.65,0.85].map(t=>[tx+(ax-tx)*t, ty+(ay-ty)*t]);
  g.fillStyle=o.edge;
  g.beginPath();
  g.moveTo(sx,sy); g.lineTo(tx,ty);
  g.lineTo(F[0][0],F[0][1]);
  for(let i=0;i<3;i++){
    g.lineTo((F[i][0]+F[i+1][0])/2-m*4,(F[i][1]+F[i+1][1])/2+5);
    g.lineTo(F[i+1][0],F[i+1][1]);
  }
  g.lineTo(ax,ay);
  g.closePath(); g.fill();
  g.fillStyle=o.mid;
  g.beginPath();
  g.moveTo(sx+m*2,sy+1); g.lineTo(tx-m*4,ty+5);
  g.lineTo(F[0][0],F[0][1]);
  for(let i=0;i<3;i++){
    g.lineTo((F[i][0]+F[i+1][0])/2-m*4,(F[i][1]+F[i+1][1])/2+5);
    g.lineTo(F[i+1][0],F[i+1][1]);
  }
  g.lineTo(ax,ay);
  g.closePath(); g.fill();
  if(o.lead) spar(g,sx,sy,tx,ty,o.lead);
  for(const Fp of F) spar(g,sx,sy,Fp[0],Fp[1],o.vein||o.edge);
  if(o.clawC){ px(g,tx-2,ty-3,5,4,o.clawC); px(g,tx-2,ty-3,5,1,"#fff"); }
}
// wide front torso with center belly-plate column. cx = center x.
function torsoFront(g,cx,y,w,h,flank,dark,deep,lite,belly){
  const x=cx-(w>>1);
  px(g,x-1,y-1,w+2,h+2,"rgba(0,0,0,0.55)");
  px(g,x,y,w,h,flank);
  px(g,x,y,w,3,lite);
  px(g,x,y+h-3,w,3,dark);
  px(g,x,y,3,h,dark); px(g,x+w-3,y,3,h,deep);
  const bw=Math.min(12,w>>1), bx=cx-(bw>>1), by=y+4, bh=h-8;
  px(g,bx,by,bw,bh,belly); px(g,bx,by,bw,1,"#fff");
  for(let yy=by+4;yy<by+bh-1;yy+=4) px(g,bx,yy,bw,1,shade(belly,-40));
  px(g,bx,by,1,bh,shade(belly,-40)); px(g,bx+bw-1,by,1,bh,shade(belly,-40));
}
/* Slim tapering tail curling out to the viewer's right, fully on-canvas. */
function tailLong(g,x,y,len,cMid,cTop,cDark,cTip){
  for(let i=0;i<len;i+=2){
    const w=Math.max(3,7-((i/len)*4|0));
    const yy=y+(i>>2);
    px(g,x+i,yy,w,4,cMid);
    px(g,x+i,yy,w,1,cTop);
  }
  for(let bx=x+3;bx<x+len-1;bx+=4) px(g,bx,y+1,1,3,cDark);
  const tx=x+len, ty=y+(len>>2);
  if(tx+4<=64){ px(g,tx,ty-1,4,5,cTip); px(g,tx+1,ty-2,2,2,"#fff"); }
}
/* Chunky spikes. */
function spikes(g,list,horn,deep){
  for(const s of list){ px(g,s[0],s[1],5,4,deep); px(g,s[0]+1,s[1]-5,3,6,horn); px(g,s[0]+1,s[1]-5,3,1,"#fff"); }
}

/* ============ PEAK DRAGON — volcanic apex quadruped, FRONT ============ */
D.peak_dragon = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const R=tint||"#c02828", mid=shade(R,-14), dk="#5e0e0e", deep="#2e0505", lite="#ff8a6a";
  const belly="#f2dd9e", horn="#f2e8d0", fire="#ff7b2e", ember="#ffd93d";
  auraShadow(g,hb,"rgba(255,110,40,0.30)","rgba(255,60,20,0.15)");
  const WO={edge:"#3a0707",mid:"#b03028",vein:"#5e0e0e",lead:"#ff9a7a",clawC:horn};
  wingFront(g,22+lean,40,-1,18,spread,W,WO);
  wingFront(g,42+lean,40, 1,18,spread,W,WO);
  tailLong(g,46+lean,56+Math.round(sw/2),14,mid,lite,dk,horn);
  legFront(g,10+lean,50,64-liftR,6,dk,deep,horn);
  legFront(g,48+lean,50,64-liftL,6,dk,deep,horn);
  torsoFront(g,cx,36,28,22,R,dk,deep,lite,belly);
  px(g,cx-3,44,6,7,fire); px(g,cx-2,45,4,5,ember); px(g,cx-2,45,3,1,"#fff");
  spikes(g,[[20+lean,32],[39+lean,32]],horn,deep);
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,50,yF-liftL,6,mid,dk,horn);
  legFront(g,36+lean+atkB,50,yF-liftR,6,mid,dk,horn);
  px(g,cx-10,42,4,3,"#e8e8e8"); // ash scar
  neckTo(g,cx,22+hyH,cx,38,12,16,R,lite);
  px(g,cx-3,24+hyH,6,10,belly); px(g,cx-3,24+hyH,6,1,"#fff");
  const hx=cx, hy=8+hyH;
  px(g,hx-15,hy-1,5,5,horn); px(g,hx-20,hy-5,6,4,horn); px(g,hx-20,hy-5,6,1,"#fff");
  px(g,hx+10,hy-1,5,5,horn); px(g,hx+14,hy-5,6,4,horn); px(g,hx+14,hy-5,6,1,"#fff");
  px(g,hx-2,hy-4,4,4,horn);
  px(g,hx-14,hy+7,4,3,horn); px(g,hx+10,hy+7,4,3,horn); // cheek spikes
  px(g,hx-11,hy,22,11,R); px(g,hx-11,hy,22,2,lite); px(g,hx-11,hy+9,22,2,dk);
  px(g,hx-11,hy+2,22,2,dk);
  eyeFront(g,hx-9,hy+3,6,6,fire,"#111"); eyeFront(g,hx+3,hy+3,6,6,fire,"#111");
  px(g,hx-2,hy+6,4,5,horn); px(g,hx-2,hy+6,4,1,"#fff"); // nasal horn at YOU
  px(g,hx-7,hy+9,14,7,mid); px(g,hx-7,hy+9,14,2,lite);
  px(g,hx-4,hy+11,2,2,"#0a0a0a"); px(g,hx+2,hy+11,2,2,"#0a0a0a");
  if(!P.atk){
    px(g,hx-7,hy+14,14,2,"#200606");
    for(let i=0;i<4;i++) px(g,hx-6+i*3,hy+14,2,3,"#fff");
  } else {
    px(g,hx-8,hy+12,16,10,"#5a0e0e");
    for(let i=0;i<5;i++) px(g,hx-7+i*3,hy+12,2,4,"#fff");
    for(let i=0;i<3;i++) px(g,hx-5+i*5,hy+19,2,3,"#fff");
    px(g,hx-4,hy+16,8,4,fire); px(g,hx-3,hy+17,6,2,ember);
    px(g,hx-8,hy+20,16,3,dk);
  }
};

/* ============ LESSER WYVERN — juvenile runt, FRONT (hind legs ONLY) ============
 * Juvenile read: ~30% smaller silhouette than the true dragons on this same
 * sheet (narrower torso/head, slimmer legs, lower stance, smaller wings) plus
 * a 2.0 world scale (vs 2.9 adults) in config/game.js. Still clearly bigger
 * than the fledgling baby. */
D.lesser_wyvern = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?16:(P.hurt?((P.f&1)?10:5):lift2(P));
  const spread=P.atk?6:(P.moving?[5,-3,-4,4][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?2:0, back=P.hurt?2:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const body=tint||"#46b355", dk="#1f6a2a", deep="#0f3a16", lite="#a8f0a8", pale="#f5e8c8";
  const horn="#f2e8d0", blood="#7a1f1f", ember="#ffb43d";
  auraShadow(g,hb,"rgba(90,200,110,0.28)","rgba(255,220,120,0.12)");
  const WO={edge:"#0f3a16",mid:"#2e9a4a",vein:"#0f3a16",lead:"#c8ffd0",clawC:horn};
  wingFront(g,24+lean,44,-1,15,spread,W,WO);
  wingFront(g,40+lean,44, 1,15,spread,W,WO);
  px(g,23+lean,42,3,3,dk); px(g,38+lean,42,3,3,dk); // smaller shoulder joints
  tailLong(g,40+lean,58+Math.round(sw/2),11,body,lite,dk,horn);
  legFront(g,15+lean,53,64-liftL,6,body,dk,horn);
  legFront(g,43+lean,53,64-liftR,6,body,dk,horn);
  torsoFront(g,cx,41,22,17,body,dk,deep,lite,pale);
  px(g,cx-8,46,4,2,blood); // scar
  neckTo(g,cx,26+hyH,cx,41,8,11,body,lite);
  px(g,cx-2,28+hyH,4,8,pale); px(g,cx-2,28+hyH,4,1,"#fff");
  const hx=cx, hy=13+hyH;
  px(g,hx-12,hy-1,4,4,horn); px(g,hx-15,hy-4,4,3,horn); px(g,hx-15,hy-4,4,1,"#fff");
  px(g,hx+8,hy-1,4,4,horn); px(g,hx+11,hy-4,4,3,horn); px(g,hx+11,hy-4,4,1,"#fff");
  px(g,hx-11,hy+5,2,2,horn); px(g,hx+9,hy+5,2,2,horn);
  px(g,hx-9,hy,18,9,body); px(g,hx-9,hy,18,2,lite); px(g,hx-9,hy+7,18,2,dk);
  px(g,hx-9,hy+2,18,2,deep);
  eyeFront(g,hx-7,hy+3,6,5,ember,"#111"); eyeFront(g,hx+1,hy+3,6,5,ember,"#111");
  px(g,hx-6,hy+7,11,5,body); px(g,hx-6,hy+7,11,2,lite);
  px(g,hx-3,hy+9,2,2,"#0a0a0a"); px(g,hx+1,hy+9,2,2,"#0a0a0a");
  if(!P.atk){
    px(g,hx-6,hy+11,11,2,"#2a0e0e");
    for(let i=0;i<3;i++) px(g,hx-5+i*3,hy+11,2,3,"#fff");
  } else {
    px(g,hx-7,hy+11,13,7,"#5a1414"); px(g,hx-5,hy+13,9,2,"#ff7b6a");
    for(let i=0;i<3;i++) px(g,hx-6+i*3,hy+11,2,3,"#fff");
    for(let i=0;i<2;i++) px(g,hx-4+i*4,hy+16,2,2,"#fff");
  }
};

/* ============ WYVERN FLEDGLING — fierce baby, FRONT (hind legs ONLY) ============
 * Smallest of the wyvern line: sits below the lesser wyvern (juvenile) which
 * sits below the true dragons. Big-eyed baby proportions kept, absolute
 * silhouette shrunk. */
D.wyvern_fledgling = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?14:(P.hurt?((P.f&1)?9:4):lift2(P));
  const spread=P.atk?5:(P.moving?[4,-2,-3,3][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?2:0, back=P.hurt?2:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const body=tint||"#62b45a", dk="#2a6a30", deep="#143a18", lite="#c8ffb8";
  const belly="#f2e4c0", horn="#f2e8d0";
  auraShadow(g,hb,"rgba(140,220,140,0.25)","rgba(255,240,200,0.12)");
  const WO={edge:"#143a18",mid:"#3a9a48",vein:"#143a18",lead:"#d8ffd0",clawC:horn};
  wingFront(g,24+lean,46,-1,12,spread,W,WO);
  wingFront(g,40+lean,46, 1,12,spread,W,WO);
  tailLong(g,40+lean,58+Math.round(sw/2),8,body,lite,dk,horn);
  legFront(g,16+lean,56,66-liftL,6,body,dk,horn);
  legFront(g,42+lean,56,66-liftR,6,body,dk,horn);
  torsoFront(g,cx,43,18,15,body,dk,deep,lite,belly);
  neckTo(g,cx,28+hyH,cx,43,8,10,body,lite);
  px(g,cx-2,30+hyH,5,8,belly);
  const hx=cx, hy=12+hyH;
  px(g,hx-11,hy,2,3,horn); px(g,hx+9,hy,2,3,horn); // nub horns
  px(g,hx-10,hy,20,10,body); px(g,hx-10,hy,20,2,lite); px(g,hx-10,hy+8,20,2,dk);
  px(g,hx-10,hy+3,20,2,deep); // heavy baby brow
  eyeFront(g,hx-8,hy+4,6,6,"#ffb43d","#111"); eyeFront(g,hx+2,hy+4,6,6,"#ffb43d","#111");
  px(g,hx-6,hy+8,11,5,body); px(g,hx-6,hy+8,11,2,lite);
  px(g,hx-2,hy+10,4,2,dk); // beak-tip shadow
  if(!P.atk){
    px(g,hx-6,hy+11,11,2,"#3a0e0e");
    for(let i=0;i<3;i++) px(g,hx-5+i*3,hy+11,2,3,"#fff");
  } else {
    px(g,hx-6,hy+10,11,6,"#5a1414"); px(g,hx-4,hy+13,7,2,"#ff7b6a");
    for(let i=0;i<3;i++) px(g,hx-5+i*3,hy+10,2,4,"#fff");
  }
};

/* ============ PETAL DRAKE — orchard tide-dragon, FRONT (hind legs ONLY) ============ */
// Docile blossom wyvern on the fearsome front-view body plan: petal-pink
// membranes, blossom frill + dew crown instead of war-horns, tide-blue
// eyes and tide breath on attack. (Shadows the older chibi petal_drake
// painters in sprite_goddess_parity15c.js / heaven_sprites.js — this file
// loads last, so this is the live one.)
D.petal_drake = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const body=tint||"#ffb0d0", dk="#a95e7e", deep="#6e2f47", lite="#ffd9e8";
  const belly="#fff4f8", cream="#ffffff", tide="#7ac8ff";
  auraShadow(g,hb,"rgba(255,176,208,0.28)","rgba(122,200,255,0.14)");
  const WO={edge:deep,mid:"#f27fa5",vein:dk,lead:cream,clawC:cream};
  wingFront(g,23+lean,40,-1,18,spread,W,WO);
  wingFront(g,41+lean,40, 1,18,spread,W,WO);
  px(g,21+lean,38,4,4,dk); px(g,39+lean,38,4,4,dk); // shoulder joints
  // dew drops beaded on the wing membranes
  spark(g,[[14+lean,34,tide],[50+lean,34,tide],[18+lean,44,cream],[46+lean,44,cream]]);
  tailLong(g,42+lean,56+Math.round(sw/2),16,body,lite,dk,cream);
  legFront(g,12+lean,50,64-liftL,8,body,dk,cream);
  legFront(g,44+lean,50,64-liftR,8,body,dk,cream);
  torsoFront(g,cx,38,24,20,body,dk,deep,lite,belly);
  px(g,cx-9,46,2,1,tide); px(g,cx+7,46,2,1,tide); // tide freckles
  neckTo(g,cx,22+hyH,cx,38,10,13,body,lite);
  px(g,cx-3,24+hyH,6,10,belly); px(g,cx-3,24+hyH,6,1,"#fff");
  const hx=cx, hy=8+hyH;
  // petal horns (swept back) + dew crown + cheek petals
  px(g,hx-14,hy-1,5,5,body); px(g,hx-19,hy-5,6,4,body); px(g,hx-19,hy-5,6,1,cream);
  px(g,hx+9,hy-1,5,5,body); px(g,hx+13,hy-5,6,4,body); px(g,hx+13,hy-5,6,1,cream);
  px(g,hx-3,hy-5,6,3,cream); px(g,hx-1,hy-5,2,2,tide);
  px(g,hx-13,hy+7,3,3,lite); px(g,hx+10,hy+7,3,3,lite);
  px(g,hx-10,hy,20,10,body); px(g,hx-10,hy,20,2,lite); px(g,hx-10,hy+8,20,2,dk);
  px(g,hx-10,hy+2,20,2,deep);
  eyeFront(g,hx-9,hy+3,7,6,tide,"#111"); eyeFront(g,hx+2,hy+3,7,6,tide,"#111");
  px(g,hx-9,hy+8,2,1,"#f08aa0"); px(g,hx+7,hy+8,2,1,"#f08aa0"); // blush
  px(g,hx-6,hy+8,12,6,body); px(g,hx-6,hy+8,12,2,lite);
  px(g,hx-3,hy+10,2,2,"#0a0a0a"); px(g,hx+1,hy+10,2,2,"#0a0a0a");
  if(!P.atk){
    px(g,hx-6,hy+13,12,2,dk); // closed gentle smile
    px(g,hx-5,hy+13,2,3,cream); px(g,hx+3,hy+13,2,3,cream); // tiny fangs
  } else {
    px(g,hx-7,hy+12,14,9,"#7a2f47");
    for(let i=0;i<4;i++) px(g,hx-6+i*3,hy+12,2,4,"#fff");
    for(let i=0;i<3;i++) px(g,hx-4+i*4,hy+18,2,2,"#fff");
    px(g,hx-4,hy+16,8,4,tide); px(g,hx-3,hy+17,6,2,cream); // tide breath
  }
};

/* ============ FROSTWYRM — glacier serpent, FRONT: coils + forelegs + wings ============ */
D.frostwyrm = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const ice=tint||"#cfeaff", dk="#5a8ab0", deep="#1e3a52", steel="#4a7a9e";
  const maw="#0a2030", glow="#4ad4ff";
  auraShadow(g,hb,"rgba(180,230,255,0.32)","rgba(127,212,255,0.16)");
  const w0=Sg2(P,0,1), sw=Sg2(P,1,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const WO={edge:"#1e3a52",mid:"#9ad4f0",vein:"#1e3a52",lead:"#ffffff",clawC:"#e8f4ff"};
  wingFront(g,23+lean,38,-1,18,spread,W,WO);
  wingFront(g,41+lean,38, 1,18,spread,W,WO);
  // coil base (stacked bands, travelling wave)
  px(g,6+w0,60,52,10,deep); px(g,8+w0,60,48,2,steel); px(g,8+w0,60,48,1,"#fff"); px(g,8+w0,68,48,2,dk);
  for(let x=10;x<52;x+=7) px(g,x+w0,62,3,5,steel);
  px(g,12+w0,62,5,4,glow); px(g,13+w0,63,3,2,"#fff");
  px(g,12+sw,52,40,9,dk); px(g,12+sw,52,40,2,"#fff"); px(g,12+sw,59,40,2,deep);
  px(g,12+sw,56,40,1,"rgba(0,0,0,0.5)");
  for(let x=15;x<49;x+=7) px(g,x+sw,53,3,4,steel);
  px(g,4+w0,60,6,5,dk); px(g,54+w0,60,6,5,dk); // side flippers
  px(g,48+sw,58,9,6,ice); px(g,55+sw,60,5,4,ice); px(g,56+sw,59,3,2,"#fff"); // tail taper right
  // forebody rising from the coils
  torsoFront(g,cx,34,22,20,ice,dk,deep,"#fff","#eef8ff");
  px(g,cx-2,38,4,8,steel); px(g,cx-2,38,4,1,"#fff"); // chest crystal
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,46,yF-liftL,6,dk,deep,"#fff");
  legFront(g,36+lean+atkB,46,yF-liftR,6,ice,dk,"#fff");
  for(let i=0;i<3;i++){ const yy=36+i*5; px(g,20+lean,yy,3,5,steel); px(g,41+lean,yy,3,5,steel); } // shoulder crystals
  neckTo(g,cx,22+hyH,cx,36,12,14,ice,"#fff");
  px(g,cx-3,24+hyH,6,10,"#eef8ff");
  const hx=cx, hy=6+hyH;
  // antlers both sides (facing you, rack spreads wide)
  px(g,hx-15,hy-4,3,10,steel); px(g,hx-15,hy-4,3,1,"#fff");
  px(g,hx-18,hy-1,3,3,steel); px(g,hx-18,hy+4,3,3,steel);
  px(g,hx+12,hy-4,3,10,steel); px(g,hx+12,hy-4,3,1,"#fff");
  px(g,hx+15,hy-1,3,3,steel); px(g,hx+15,hy+4,3,3,steel);
  px(g,hx-11,hy,22,12,ice); px(g,hx-11,hy,22,2,"#fff"); px(g,hx-11,hy+10,22,2,dk);
  px(g,hx-11,hy+3,22,2,deep);
  eyeFront(g,hx-9,hy+4,7,7,glow,"#111"); eyeFront(g,hx+2,hy+4,7,7,glow,"#111");
  px(g,hx-12,hy+9,3,5,steel); px(g,hx+9,hy+9,3,5,steel); // cheek fins
  px(g,hx-8,hy+10,15,6,ice); px(g,hx-8,hy+10,15,2,"#fff");
  px(g,hx-4,hy+12,2,2,deep); px(g,hx+2,hy+12,2,2,deep);
  if(!P.atk){
    px(g,hx-8,hy+14,15,3,maw); px(g,hx-5,hy+14,3,3,"#fff"); px(g,hx+2,hy+14,3,3,"#fff");
  } else {
    px(g,hx-9,hy+13,17,10,maw);
    px(g,hx-9,hy+13,17,2,"#fff"); px(g,hx-9,hy+21,17,2,"#fff");
    for(let i=0;i<4;i++) px(g,hx-7+i*4,hy+13,2,5,"#fff");
    px(g,hx-4,hy+18,8,3,glow); px(g,hx-11,hy+15,3,3,glow);
  }
};

/* ============ UMBRAL WYRM — void terror, FRONT: coils + forelegs + wings ============ */
D.umbral_wyrm = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const flank="#6a5aa8", back="#2a1e4a", deep="#0c0618", lite="#b8a8ff", pale="#e0d4ff", star="#ffffff";
  const horn="#f2e8d0", gold="#ffd93d", blood="#ff4a6a";
  auraShadow(g,hb,"rgba(140,110,255,0.34)","rgba(138,122,232,0.15)");
  const w0=Sg2(P,0,1), sw=Sg2(P,1,1), fwd=P.atk?3:0, backH=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-backH;
  const WO={edge:"#0c0618",mid:"#4a3670",vein:"#b8a8ff",lead:"#e0d4ff",clawC:horn};
  wingFront(g,23+lean,38,-1,18,spread,W,WO);
  wingFront(g,41+lean,38, 1,18,spread,W,WO);
  px(g,14,22,3,3,star); px(g,48,28,2,3,star); // sail stars
  px(g,6+w0,60,52,10,back); px(g,6+w0,60,52,2,lite); px(g,6+w0,60,52,1,"#fff"); px(g,6+w0,68,52,2,deep);
  for(let x=10;x<52;x+=7) px(g,x+w0,62,3,4,"#4a3a7a");
  px(g,12+w0,62,5,4,pale); px(g,26+w0,63,5,4,star);
  px(g,12+sw,52,40,9,back); px(g,12+sw,52,40,2,lite); px(g,12+sw,59,40,2,deep);
  px(g,12+sw,56,40,1,deep);
  px(g,45+sw,59,9,4,back); px(g,54+sw,60,5,4,back); px(g,55+sw,59,3,2,pale);
  torsoFront(g,cx,34,22,20,flank,back,deep,lite,pale);
  px(g,cx-3,44,6,4,star); // void cœur
  px(g,cx-7,50,14,4,gold); px(g,cx-3,50,6,4,"#fff"); // gold collar
  px(g,cx-6,40,1,4,lite); px(g,cx-3,40,2,1,lite); // flank rune
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,46,yF-liftL,6,"#3a2a6e",deep,"#fff");
  legFront(g,36+lean+atkB,46,yF-liftR,6,flank,back,"#fff");
  px(g,16,24,4,4,deep); px(g,44,24,5,3,deep); // tattered holes
  neckTo(g,cx,22+hyH,cx,36,12,14,flank,lite);
  const hx=cx, hy=6+hyH;
  px(g,hx-14,hy-4,4,9,horn); px(g,hx-14,hy-4,4,2,"#fff"); // tall crown horns
  px(g,hx+10,hy-4,4,9,horn); px(g,hx+10,hy-4,4,2,"#fff");
  px(g,hx-8,hy-2,3,6,horn); px(g,hx+5,hy-2,3,6,horn);
  px(g,hx-11,hy,22,12,flank); px(g,hx-11,hy,22,2,lite); px(g,hx-11,hy,22,1,"#fff");
  px(g,hx-11,hy,2,12,lite);
  px(g,hx-11,hy+3,22,2,deep);
  eyeFront(g,hx-9,hy+4,7,8,star,deep); eyeFront(g,hx+2,hy+4,7,8,star,deep);
  px(g,hx-8,hy+10,15,6,flank); px(g,hx-8,hy+10,15,1,lite);
  if(!P.atk){ px(g,hx-8,hy+14,15,3,deep); px(g,hx-5,hy+14,3,3,horn); px(g,hx+2,hy+14,3,3,horn); }
  else{
    px(g,hx-9,hy+13,17,10,deep);
    px(g,hx-6,hy+13,3,6,horn); px(g,hx+3,hy+13,3,6,horn);
    px(g,hx-4,hy+18,8,3,blood);
  }
};

/* ============ DIVINE DRAGON — seraphic quadruped terror, FRONT ============ */
D.divine_dragon = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const cream="#fff6e0", cDark="#b8905a", cDeep="#5e3a1a", gold="#f6d34e", goldD="#9a701e";
  const rose="#e89ab8", eye="#1a2a6a";
  auraShadow(g,hb,"rgba(255,230,160,0.30)","rgba(255,240,200,0.16)");
  const WO={edge:"#8a6a3a",mid:"#fffdf6",vein:"#9a701e",lead:"#ffffff",clawC:gold};
  wingFront(g,22+lean,40,-1,18,spread,W,WO);
  wingFront(g,42+lean,40, 1,18,spread,W,WO);
  tailLong(g,46+lean,56+Math.round(sw/2),12,cream,"#fff",cDark,gold);
  legFront(g,10+lean,50,64-liftR,6,cDark,cDeep,gold);
  legFront(g,48+lean,50,64-liftL,6,cDark,cDeep,gold);
  torsoFront(g,cx,36,28,22,cream,cDark,cDeep,"#ffffff","#ffe9b0");
  px(g,cx+8,44,4,3,rose); // war scar
  spikes(g,[[20+lean,32],[39+lean,32]],gold,cDeep);
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,50,yF-liftL,6,cream,cDark,gold);
  legFront(g,36+lean+atkB,50,yF-liftR,6,cream,cDark,gold);
  neckTo(g,cx,22+hyH,cx,38,12,16,cream,"#fff");
  for(let i=0;i<3;i++){ const yy=26+i*6+hyH; px(g,cx-13,yy,4,4,rose); px(g,cx+9,yy,4,4,rose); } // mane both sides
  px(g,cx-6,34+hyH,12,3,gold); px(g,cx-5,34+hyH,10,1,"#fff"); // torc
  const hx=cx, hy=8+hyH;
  // halo ringing the head (behind)
  px(g,hx-13,hy-2,26,3,gold); px(g,hx-13,hy+10,26,2,gold);
  px(g,hx-13,hy,3,10,gold); px(g,hx+10,hy,3,10,gold);
  px(g,hx-13,hy-2,26,1,"#fff");
  px(g,hx-11,hy-5,4,9,gold); px(g,hx-11,hy-5,4,1,"#fff"); // tall crown blades
  px(g,hx+7,hy-5,4,9,goldD); px(g,hx+7,hy-5,2,9,"#fff");
  px(g,hx-11,hy,22,11,cream); px(g,hx-11,hy,22,2,"#fff"); px(g,hx-11,hy+9,22,2,cDark);
  px(g,hx-11,hy+2,22,2,cDark);
  eyeFront(g,hx-9,hy+3,6,6,eye,"#0a0a18"); eyeFront(g,hx+3,hy+3,6,6,eye,"#0a0a18");
  px(g,hx-1,hy+6,2,6,gold); // nasal blade at YOU
  px(g,hx-7,hy+9,14,6,cream); px(g,hx-7,hy+9,14,2,"#fff");
  if(!P.atk){
    px(g,hx-7,hy+14,14,2,"#7a2a3a");
    for(let i=0;i<4;i++) px(g,hx-6+i*3,hy+14,2,3,"#fff");
  } else {
    px(g,hx-8,hy+12,16,10,"#7a2a3a"); px(g,hx-5,hy+16,10,3,"#ffd9e8");
    for(let i=0;i<4;i++) px(g,hx-6+i*3,hy+12,2,4,"#fff");
    for(let i=0;i<3;i++) px(g,hx-4+i*4,hy+19,2,2,"#fff");
  }
};

/* ============ WYVERN MATRIARCH — broodmother, FRONT (hind legs ONLY) ============ */
D.wyvern_matriarch = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const scale=tint||"#4a9a44", dk="#1e4a1e", deep="#0f2a0f", lite="#a8e8a0";
  const belly="#e8c87a", gold="#d9a91e", blood="#c93b3b", horn="#f2e8d0";
  auraShadow(g,hb,"rgba(90,200,110,0.28)","rgba(255,180,60,0.10)");
  const WO={edge:"#0f2a0f",mid:"#2e7a2e",vein:"#0f2a0f",lead:"#c8f0c0",clawC:horn};
  wingFront(g,23+lean,40,-1,18,spread,W,WO);
  wingFront(g,41+lean,40, 1,18,spread,W,WO);
  px(g,16,22,6,2,blood); px(g,42,28,4,5,"#5a0e0e"); // sail scars
  tailLong(g,44+lean,57+Math.round(sw/2),13,dk,lite,deep,horn);
  legFront(g,12+lean,50,64-liftL,8,dk,deep,horn);
  legFront(g,44+lean,50,64-liftR,8,dk,deep,horn);
  torsoFront(g,cx,38,26,20,scale,dk,deep,lite,belly);
  px(g,cx-9,44,5,2,"#5a0e0e"); // old wound
  // egg mound at her feet, FRONT AND CENTER
  px(g,18,64,28,7,"#4a3018"); px(g,20,62,24,4,"#5e4020");
  px(g,23,58,6,7,"#f2e8d0"); px(g,29,57,7,8,"#f2d0a0"); px(g,37,58,6,7,"#f2e8d0");
  px(g,24,58,3,1,"#fff"); px(g,38,58,3,1,"#fff");
  neckTo(g,cx,22+hyH,cx,38,12,14,scale,lite);
  px(g,cx-3,24+hyH,6,10,belly);
  px(g,cx-6,32+hyH,12,3,gold); // torc
  const hx=cx, hy=8+hyH;
  px(g,hx-15,hy-2,4,8,horn); px(g,hx-15,hy-2,4,1,"#fff"); // horn crown, bloody bases
  px(g,hx+11,hy-2,4,8,horn); px(g,hx+11,hy-2,4,1,"#fff");
  px(g,hx-15,hy+4,4,2,blood); px(g,hx+11,hy+4,4,2,blood);
  px(g,hx-9,hy-4,4,7,horn); px(g,hx-9,hy-4,4,1,"#fff");
  px(g,hx+5,hy-4,4,7,horn); px(g,hx+5,hy-4,4,1,"#fff");
  px(g,hx-2,hy-5,4,5,horn);
  px(g,hx-11,hy,22,12,scale); px(g,hx-11,hy,22,2,lite); px(g,hx-11,hy+10,22,2,dk);
  px(g,hx-11,hy+2,22,2,deep);
  eyeFront(g,hx-9,hy+4,7,6,"#ffe14d","#111"); eyeFront(g,hx+2,hy+4,7,6,"#ffe14d","#111");
  px(g,hx-7,hy+10,14,6,scale); px(g,hx-7,hy+10,14,2,lite);
  if(!P.atk){
    px(g,hx-7,hy+14,14,3,"#0c1a10");
    for(let i=0;i<5;i++) px(g,hx-6+i*2,hy+14,2,3,"#fff");
    for(let i=0;i<3;i++) px(g,hx-4+i*4,hy+16,2,2,"#fff");
  } else {
    px(g,hx-8,hy+13,16,9,"#5a0e0e"); px(g,hx-5,hy+17,10,3,"#ff7b6a");
    for(let i=0;i<5;i++) px(g,hx-6+i*2,hy+13,2,4,"#fff");
  }
};

/* ============ BLACK DRAGON — ironhide fortress, FRONT quadruped ============ */
D.black_dragon = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const R=tint||"#16161f", mid=shade(R,14), dk="#050508", deep="#000000", lite="#7a7a9a";
  const belly="#3d3d4e", horn="#0a0a0c", ember="#ff5a1a", fire="#ffb52e";
  auraShadow(g,hb,"rgba(20,20,30,0.5)","rgba(255,90,26,0.10)");
  const WO={edge:"#000000",mid:mid,vein:dk,lead:"#9a9ab8",clawC:"#d8d0c0"};
  wingFront(g,22+lean,40,-1,18,spread,W,WO);
  wingFront(g,42+lean,40, 1,18,spread,W,WO);
  tailLong(g,46+lean,56+Math.round(sw/2),14,mid,lite,dk,horn);
  legFront(g,10+lean,50,64-liftR,6,dk,deep,horn);
  legFront(g,48+lean,50,64-liftL,6,dk,deep,horn);
  torsoFront(g,cx,36,28,22,R,dk,deep,lite,belly);
  px(g,cx-4,42,8,6,dk); px(g,cx-3,43,6,4,ember); px(g,cx-2,44,4,2,fire); // ember heart-crack
  px(g,cx-8,48,4,5,ember); px(g,cx+4,48,4,5,ember); // flank cracks
  spikes(g,[[19+lean,32],[40+lean,32]],horn,deep);
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,50,yF-liftL,6,mid,dk,horn);
  legFront(g,36+lean+atkB,50,yF-liftR,6,mid,dk,horn);
  neckTo(g,cx,22+hyH,cx,38,12,16,R,lite);
  px(g,cx-3,24+hyH,6,10,belly); px(g,cx-3,24+hyH,6,1,lite);
  const hx=cx, hy=8+hyH;
  px(g,hx-16,hy-2,5,7,horn); px(g,hx-22,hy-6,6,5,horn); px(g,hx-22,hy-6,6,1,lite); // great swept horns
  px(g,hx+11,hy-2,5,7,horn); px(g,hx+16,hy-6,6,5,horn); px(g,hx+16,hy-6,6,1,lite);
  px(g,hx-11,hy-2,22,4,dk); px(g,hx-11,hy-2,22,1,lite); // iron brow plate
  px(g,hx-11,hy,22,12,R); px(g,hx-11,hy,22,2,lite); px(g,hx-11,hy+10,22,2,dk);
  px(g,hx-11,hy+3,22,2,deep);
  eyeFront(g,hx-9,hy+4,6,6,ember,"#1a0000"); eyeFront(g,hx+3,hy+4,6,6,ember,"#1a0000");
  px(g,hx-2,hy+6,4,6,dk); px(g,hx-2,hy+8,4,1,ember); // snout crack
  px(g,hx-7,hy+10,14,6,mid); px(g,hx-7,hy+10,14,2,lite);
  px(g,hx-3,hy+12,2,2,"#0a0a0a"); px(g,hx+1,hy+12,2,2,"#0a0a0a");
  if(!P.atk){
    px(g,hx-7,hy+14,14,2,"#000");
    for(let i=0;i<4;i++) px(g,hx-6+i*3,hy+14,2,3,"#d8d0c0");
  } else {
    px(g,hx-8,hy+12,16,10,"#3a0a0a");
    for(let i=0;i<5;i++) px(g,hx-7+i*3,hy+12,2,4,"#d8d0c0");
    px(g,hx-4,hy+16,8,4,ember); px(g,hx-3,hy+17,6,2,fire);
    px(g,hx-8,hy+20,16,3,dk);
  }
};

/* ============ BONE DRAGON — skeletal gravelord, FRONT quadruped ============ */
D.bone_dragon = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const bone=tint||"#e8e0cc", dk="#a89a80", deep="#5a5040", lite="#ffffff";
  const soul="#7affc9", belly="#d8cdb4";
  auraShadow(g,hb,"rgba(200,190,170,0.30)","rgba(122,255,201,0.08)");
  const WO={edge:"#5a5040",mid:"#cfc4ae",vein:"#5a5040",lead:"#ffffff",clawC:bone};
  wingFront(g,22+lean,40,-1,18,spread,W,WO);
  wingFront(g,42+lean,40, 1,18,spread,W,WO);
  px(g,14+lean,26,4,4,deep); px(g,46+lean,30,5,3,deep); // membrane rot-patches
  px(g,50+lean,22,3,3,deep);
  for(let i=0;i<8;i+=2) tailLong(g,46+lean,56+Math.round(sw/2),14,bone,lite,deep,bone); // knobbed vertebrae tail
  legFront(g,10+lean,50,64-liftR,5,dk,deep,bone);
  legFront(g,48+lean,50,64-liftL,5,dk,deep,bone);
  torsoFront(g,cx,36,26,22,bone,dk,deep,lite,belly);
  for(let yy=40;yy<54;yy+=4) px(g,cx-6,yy,12,1,deep); // exposed rib slats
  px(g,cx-2,42,4,6,deep); px(g,cx-1,43,2,4,soul); // soul caged in ribs
  spikes(g,[[20+lean,32],[39+lean,32]],bone,deep);
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,50,yF-liftL,5,bone,dk,bone);
  legFront(g,36+lean+atkB,50,yF-liftR,5,bone,dk,bone);
  neckTo(g,cx,22+hyH,cx,38,10,14,bone,lite);
  for(let yy=24+hyH;yy<36;yy+=4) px(g,cx-5,yy,10,1,deep); // neck vertebrae
  const hx=cx, hy=8+hyH;
  px(g,hx-14,hy-3,4,8,bone); px(g,hx-14,hy-3,4,1,lite); // skull spikes
  px(g,hx+10,hy-3,4,8,bone); px(g,hx+10,hy-3,4,1,lite);
  px(g,hx-10,hy,20,11,bone); px(g,hx-10,hy,20,2,lite); px(g,hx-10,hy+9,20,2,dk);
  px(g,hx-12,hy+4,2,4,deep); px(g,hx+10,hy+4,2,4,deep); // cheek gaps
  eyeFront(g,hx-8,hy+3,6,7,soul,"#062a1a"); eyeFront(g,hx+2,hy+3,6,7,soul,"#062a1a");
  px(g,hx-2,hy+4,4,3,deep); // nasal hole
  px(g,hx-6,hy+10,12,5,bone);
  if(!P.atk){
    px(g,hx-6,hy+13,12,2,deep);
    for(let i=0;i<4;i++) px(g,hx-5+i*3,hy+13,2,3,lite);
  } else {
    px(g,hx-7,hy+12,14,9,deep);
    for(let i=0;i<4;i++) px(g,hx-6+i*3,hy+12,2,4,lite);
    px(g,hx-4,hy+17,8,3,soul);
  }
  spark(g,[[hx-8,hy-6,soul],[hx+8,hy-6,soul]]);
};

/* ============ VOID DRAGON — hungering abyss, FRONT quadruped ============ */
D.void_dragon = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const R=tint||"#2a0a4a", mid="#4a1a72", dk="#160626", deep="#08030f", lite="#b04aff";
  const belly="#1e0b38", horn="#0c0416", teal="#4affd4", star="#ffffff";
  auraShadow(g,hb,"rgba(120,40,220,0.30)","rgba(80,20,160,0.14)");
  const WO={edge:"#08030f",mid:"#3a1060",vein:"#b04aff",lead:"#d0a0ff",clawC:horn};
  wingFront(g,22+lean,40,-1,18,spread,W,WO);
  wingFront(g,42+lean,40, 1,18,spread,W,WO);
  px(g,14,22,3,3,star); px(g,48,28,2,3,star); px(g,52,16,2,2,teal); // sail stars
  tailLong(g,46+lean,56+Math.round(sw/2),14,mid,lite,dk,teal);
  legFront(g,10+lean,50,64-liftR,6,dk,deep,horn);
  legFront(g,48+lean,50,64-liftL,6,dk,deep,horn);
  torsoFront(g,cx,36,28,22,R,dk,deep,lite,belly);
  px(g,cx-4,42,8,2,star); px(g,cx-2,46,5,4,teal); px(g,cx-1,47,3,2,star); // hungering core
  px(g,cx-6,50,2,4,teal); px(g,cx+4,50,2,4,teal); // void cracks
  spikes(g,[[19+lean,32],[40+lean,32]],horn,deep);
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,50,yF-liftL,6,mid,dk,horn);
  legFront(g,36+lean+atkB,50,yF-liftR,6,mid,dk,horn);
  neckTo(g,cx,22+hyH,cx,38,12,16,R,lite);
  px(g,cx-3,24+hyH,6,10,belly); px(g,cx-2,26+hyH,4,2,teal);
  const hx=cx, hy=8+hyH;
  px(g,hx-13,hy-8,3,10,horn); px(g,hx-13,hy-8,3,2,teal); // needle horns
  px(g,hx+10,hy-8,3,10,horn); px(g,hx+10,hy-8,3,2,teal);
  px(g,hx-2,hy-4,4,4,teal); px(g,hx-1,hy-3,2,2,star); // third eye
  px(g,hx-11,hy,22,12,R); px(g,hx-11,hy,22,2,lite); px(g,hx-11,hy+10,22,2,dk);
  px(g,hx-11,hy+3,22,2,deep);
  eyeFront(g,hx-9,hy+4,6,6,star,"#1a0630"); eyeFront(g,hx+3,hy+4,6,6,star,"#1a0630");
  px(g,hx-8,hy+10,15,6,R); px(g,hx-8,hy+10,15,1,lite);
  if(!P.atk){
    px(g,hx-8,hy+14,15,3,deep);
    px(g,hx-5,hy+14,3,3,horn); px(g,hx+2,hy+14,3,3,horn);
  } else {
    px(g,hx-9,hy+13,17,10,deep);
    px(g,hx-6,hy+13,3,6,horn); px(g,hx+3,hy+13,3,6,horn);
    px(g,hx-4,hy+18,8,3,teal);
  }
  spark(g,[[hx-10,hy-5,teal],[hx+10,hy-5,teal]]);
};

/* ============ CLOUD DRAGON — serene mist-drake, FRONT quadruped ============ */
D.cloud_dragon = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const R=tint||"#f0f6ff", mid="#d8e6f5", dk="#9ab8d8", deep="#4a6a8a", lite="#ffffff";
  const belly="#fff8ee", horn="#e8f0fa", eye="#3a7ac9";
  auraShadow(g,hb,"rgba(240,246,255,0.45)","rgba(220,235,255,0.20)");
  const WO={edge:"#9ab8d8",mid:"#e4f0fc",vein:"#9ab8d8",lead:"#ffffff",clawC:horn};
  wingFront(g,22+lean,40,-1,18,spread,W,WO);
  wingFront(g,42+lean,40, 1,18,spread,W,WO);
  tailLong(g,46+lean,56+Math.round(sw/2),14,mid,lite,dk,horn);
  legFront(g,10+lean,50,64-liftR,6,dk,deep,horn);
  legFront(g,48+lean,50,64-liftL,6,dk,deep,horn);
  torsoFront(g,cx,36,28,22,R,dk,deep,lite,belly);
  px(g,cx-10,44,4,3,"rgba(255,255,255,0.8)"); px(g,cx+6,48,5,3,"rgba(255,255,255,0.8)"); // mist wisps
  spikes(g,[[20+lean,32],[39+lean,32]],horn,deep);
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,50,yF-liftL,6,R,dk,horn);
  legFront(g,36+lean+atkB,50,yF-liftR,6,R,dk,horn);
  neckTo(g,cx,22+hyH,cx,38,12,16,R,lite);
  px(g,cx-3,24+hyH,6,10,belly);
  const hx=cx, hy=8+hyH;
  px(g,hx-13,hy-2,4,5,horn); px(g,hx+9,hy-2,4,5,horn); // small nubs
  px(g,hx-11,hy,22,11,R); px(g,hx-11,hy,22,2,lite); px(g,hx-11,hy+9,22,2,dk);
  px(g,hx-11,hy+3,22,2,dk);
  eyeFront(g,hx-9,hy+4,6,6,eye,"#0a1a30"); eyeFront(g,hx+3,hy+4,6,6,eye,"#0a1a30");
  px(g,hx-7,hy+10,14,6,R); px(g,hx-7,hy+10,14,2,lite);
  if(!P.atk){
    px(g,hx-7,hy+14,14,2,"#5a7a9a");
    for(let i=0;i<4;i++) px(g,hx-6+i*3,hy+14,2,3,"#fff");
  } else {
    px(g,hx-8,hy+13,16,9,"#3a5a7a");
    for(let i=0;i<4;i++) px(g,hx-6+i*3,hy+13,2,4,"#fff");
    px(g,hx-5,hy+17,10,3,eye);
  }
  spark(g,[[hx-12,hy+2,"#ffffff"],[hx+12,hy+2,"#ffffff"],[cx-14,52,"#ffffff"],[cx+14,52,"#ffffff"]]);
};

/* ============ GROUND DRAGON — burrowing stone ancient, FRONT quadruped ============ */
D.ground_dragon = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb2(P);
  const W=P.atk?18:(P.hurt?((P.f&1)?12:6):lift2(P));
  const spread=P.atk?8:(P.moving?[6,-4,-5,5][P.f&3]:0);
  const lean=P.moving?Math.round((Q.x2-Q.x1)/2):0;
  const liftL=P.moving?Math.max(0,Math.round(-Q.d1*2)):0;
  const liftR=P.moving?Math.max(0,Math.round(-Q.d2*2)):0;
  const sw=Sg2(P,0,1), fwd=P.atk?3:0, back=P.hurt?3:0;
  const cx=32+lean, hyH=Math.round(hb/2)+fwd-back;
  const R=tint||"#8a6a3a", mid="#a8843e", dk="#4a3018", deep="#241608", lite="#d9b96a";
  const belly="#c9a86a", horn="#e8d8b0", dust="#b08a4a";
  auraShadow(g,hb,"rgba(140,110,60,0.35)","rgba(176,138,74,0.14)");
  const WO={edge:"#241608",mid:"#7a5a2e",vein:"#241608",lead:"#d9b96a",clawC:horn};
  wingFront(g,22+lean,40,-1,18,spread,W,WO);
  wingFront(g,42+lean,40, 1,18,spread,W,WO);
  tailLong(g,46+lean,56+Math.round(sw/2),14,mid,lite,dk,horn);
  legFront(g,10+lean,50,64-liftR,7,dk,deep,horn);
  legFront(g,48+lean,50,64-liftL,7,dk,deep,horn);
  torsoFront(g,cx,36,28,22,R,dk,deep,lite,belly);
  px(g,cx-8,42,3,6,dk); px(g,cx+5,42,3,6,dk); // stone flank plates
  spikes(g,[[19+lean,32],[40+lean,32]],horn,deep);
  px(g,19+lean,27,4,3,dk); px(g,41+lean,27,4,3,dk);
  const atkB=P.atk?2:0, yF=P.atk?66:64;
  legFront(g,22+lean-atkB,50,yF-liftL,7,mid,dk,horn); // broad digging foreclaws
  legFront(g,36+lean+atkB,50,yF-liftR,7,mid,dk,horn);
  neckTo(g,cx,22+hyH,cx,38,12,16,R,lite);
  px(g,cx-3,24+hyH,6,10,belly);
  const hx=cx, hy=8+hyH;
  px(g,hx-14,hy-3,5,5,dk); px(g,hx+9,hy-3,5,5,dk); // stone brow bosses
  px(g,hx-15,hy-6,4,4,horn); px(g,hx+11,hy-6,4,4,horn); // rock nubs
  px(g,hx-11,hy,22,12,R); px(g,hx-11,hy,22,2,lite); px(g,hx-11,hy+10,22,2,dk);
  px(g,hx-11,hy+2,22,3,dk); // heavy brow shadow
  eyeFront(g,hx-9,hy+4,6,5,"#ffb52e","#1a0e04"); eyeFront(g,hx+3,hy+4,6,5,"#ffb52e","#1a0e04");
  px(g,hx-8,hy+10,16,7,mid); px(g,hx-8,hy+10,16,2,lite); // wide crushing jaw
  px(g,hx-4,hy+12,2,3,"#2a1808"); px(g,hx+2,hy+12,2,3,"#2a1808");
  if(!P.atk){
    px(g,hx-8,hy+15,16,2,"#1a0e04");
    for(let i=0;i<5;i++) px(g,hx-7+i*3,hy+15,2,3,"#fff");
  } else {
    px(g,hx-9,hy+13,18,10,"#3a1c08");
    for(let i=0;i<5;i++) px(g,hx-8+i*3,hy+13,2,5,"#fff");
    for(let i=0;i<3;i++) px(g,hx-5+i*5,hy+20,2,2,"#fff");
  }
  spark(g,[[cx-16,64,dust],[cx+16,64,dust],[cx-12,68,dk],[cx+12,68,dk]]);
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    // resolution tier: T1 keeps native 64x80, T2 rasterizes the 64x80
    // painters at 2x (128x160), T3 at 3x (192x240) for retina/4K screens.
    const __t=(window.__sprTier||2)>=3?3:((window.__sprTier||2)>=2?2:1);
    const ck="DRG"+(__t>=3?"192F":(__t>=2?"128F":"64F"))+"|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
    let hit=null; try{ hit=cache.get(ck); }catch(e){}
    if(hit) return hit;
    const c=cv(__t>=3?192:(__t>=2?128:64),__t>=3?240:(__t>=2?160:80)); const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    if(__t>=2){ try{ g.setTransform(__t,0,0,__t,0,0); }catch(__eSS){} }
    g.clearRect(0,0,64,80);
    try{ D[kind](g,tint||"#fff",P); }catch(e){}
    // tier-scaled baked rim (1/2/3px at T1/T2/T3): T2+ dragons skip the ink
    // pass (128x160+ isn't in its gate), so the bake alone must read at
    // gameplay size — matches the ~1.3-native-px inked silhouette weight.
    var __rim=__t>=3?3:(__t>=2?2:1);
    for(var __ri=0;__ri<__rim;__ri++) bakeOutline(c,8,6,12);
    let out=c;
    try{ out=window.Sprites.genderFX(c,gen); }catch(e){}
    try{ cache.set(ck,out); if(cache.size>400) cache.delete(cache.keys().next().value); }catch(e){}
    return out;
  }
  return prev.call(this,kind,tint,seed,gear,app,gen,ph);
};
})();
