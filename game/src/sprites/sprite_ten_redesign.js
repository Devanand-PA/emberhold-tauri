/* src/sprites/sprite_ten_redesign.js — TEN MOB REDESIGN v2 (user request).
 * Overrides the 10 user-listed kinds with goddess-bar density (~90+ rects):
 * aura + spark + pose-aware limbs (Anim) + 1px hi/shade + texture rows +
 * props/weapons + detailed faces. Loads AFTER sprite_mob10_redesign, BEFORE
 * sprite_ink_outline, so these get smooth vector ink automatically.
 * Kinds: flesh_oracle, gnoll_hunter (BIPED fix), mire_lurker, muscle_brute,
 * nurikabe (living wall w/ talismans), scroll_angel, seraph_guard,
 * striga, tide_turtle (SYNC PADDLE flippers), tidecaller.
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
function Flap(P){ try{ return (window.Anim&&window.Anim.flap?window.Anim.flap(P):0); }catch(e){ return 0; } }
const D = {};

/* ============ 1. FLESH ORACLE v2 — many-eyed gut-seer ============ */
D.flesh_oracle = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin=(tint&&tint!=="#ffffff")?tint:"#b06a7a";
  const dk=shade(skin,-44), deep=shade(skin,-74), lite=shade(skin,34), pale="#f2d8dc";
  const gore="#7a1a2a", goreL="#ff6a8a", vein="#8a2a4a", eyeW="#fff", iris="#111", glow="#c77dff";
  aura(g,hb,"rgba(200,80,110,0.24)","rgba(122,43,255,0.12)");
  spark(g,[3,10,glow],[28,6,"#fff"],[26,33,goreL]);
  // floating runes orbit (t-driven)
  const orb = P.moving ? (P.f&3) : (P.idle?1:0);
  px(g,2+orb,4,2,2,glow); px(g,2+orb,4,1,1,"#fff");
  px(g,28-orb,7,2,2,glow); px(g,28-orb,7,1,1,"#fff");
  px(g,4,33,24,2,"#2a0a12"); px(g,6,34,4,1,gore); px(g,22,34,4,1,gore);
  // legs: dark flesh pillars + bare splayed feet + ankle rune bands
  px(g,10+A.lx,29+A.ld,4,6,dk); px(g,18+A.rx,29+A.rd,4,6,dk);
  px(g,10+A.lx,29+A.ld,1,6,lite); px(g,21+A.rx,29+A.rd,1,6,deep);
  px(g,10+A.lx,31+A.ld,4,1,vein); px(g,18+A.rx,31+A.rd,4,1,vein);
  px(g,9+A.lx,34+A.ld,6,2,"#3a0e14"); px(g,17+A.rx,34+A.rd,6,2,"#3a0e14");
  px(g,9+A.lx,34+A.ld,2,1,pale); px(g,21+A.rx,34+A.rd,2,1,pale);
  px(g,11+A.lx,32+A.ld,1,2,goreL); px(g,20+A.rx,32+A.rd,1,2,goreL);
  // robe: tattered flesh gown + ribs + gut folds + hem tatters
  px(g,8,18,16,13,skin); px(g,8,18,16,2,lite); px(g,8,29,16,2,dk);
  px(g,8,18,2,13,deep); px(g,22,18,2,13,deep);
  for(let y=19;y<28;y+=3) px(g,9,y,14,1,"rgba(0,0,0,0.25)");
  px(g,11,21,2,7,gore); px(g,19,21,2,7,gore); // side gashes
  px(g,11,21,2,1,goreL); px(g,19,21,2,1,goreL);
  px(g,7,28,3,5,skin); px(g,22,28,3,5,skin); // tattered hem flaps
  px(g,7,32,3,1,dk); px(g,22,32,3,1,dk);
  // CHEST MAW: vertical gut-eye with violet core + teeth ring
  px(g,12,20,8,9,"#1a050a");
  px(g,12,20,8,1,goreL); px(g,12,28,8,1,deep);
  px(g,13,21,6,6,gore); px(g,14,22,4,4,glow); px(g,15,23,2,2,"#fff");
  px(g,12,20,2,2,eyeW); px(g,18,20,2,2,eyeW); px(g,13,27,1,2,eyeW); px(g,18,27,1,2,eyeW);
  px(g,13,22,6,1,"rgba(0,0,0,0.3)");
  // LEFT arm cradles dangling entrails (gut rope + drips)
  px(g,4+A.lax,19+A.la,4,7,skin); px(g,4+A.lax,19+A.la,1,7,lite);
  px(g,3+A.lax,25+A.la,4,3,dk);
  px(g,2+A.lax,27+A.la,6,5,gore); px(g,2+A.lax,27+A.la,6,1,goreL);
  px(g,3+A.lax,28+A.la,4,3,"#d94a6a"); px(g,4+A.lax,29+A.la,1,1,"#fff");
  px(g,3+A.lax,32+A.la,1,2,gore); px(g,6+A.lax,32+A.la,1,1,gore);
  // RIGHT arm raises bone staff (skull on top glows on atk)
  const up=P.atk?-5:0;
  px(g,24+A.rax,20+A.ra+up,4,7,skin); px(g,27+A.rax,20+A.ra+up,1,7,lite);
  px(g,25+A.rax,10+A.ra+up,2,14,"#e8e0d0"); px(g,25+A.rax,10+A.ra+up,1,14,"#fff");
  px(g,26+A.rax,12+A.ra+up,1,8,"#8a7a6a");
  px(g,23+A.rax,5+A.ra+up,6,6,"#e8e0d0"); px(g,23+A.rax,5+A.ra+up,6,1,"#fff");
  g.fillStyle="#111"; g.fillRect(24+A.rax,7+A.ra+up,2,2); g.fillRect(27+A.rax,7+A.ra+up,1,2);
  g.fillStyle=glow; g.fillRect(24+A.rax,7+A.ra+up,1,1);
  px(g,24+A.rax,9+A.ra+up,4,1,gore);
  if(P.atk){ px(g,22+A.rax,4+A.ra+up,2,2,glow); px(g,28+A.rax,4+A.ra+up,2,2,glow); px(g,22+A.rax,4+A.ra+up,1,1,"#fff"); }
  // NECK + head: broad seer skull
  px(g,13+A.hx,15+hb,6,4,deep);
  px(g,9+A.hx,6+hb,14,11,skin); px(g,9+A.hx,6+hb,14,2,lite); px(g,9+A.hx,15+hb,14,2,dk);
  px(g,9+A.hx,6+hb,2,11,deep); px(g,21+A.hx,6+hb,2,11,deep);
  // bone brow horns
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(10+A.hx,7+hb); g.lineTo(7+A.hx,1+hb); g.lineTo(11+A.hx,6+hb); g.fill();
  g.beginPath(); g.moveTo(22+A.hx,7+hb); g.lineTo(25+A.hx,1+hb); g.lineTo(21+A.hx,6+hb); g.fill();
  px(g,7+A.hx,1+hb,2,2,pale); px(g,24+A.hx,1+hb,2,2,pale);
  // THREE BROW EYES: white + big black slit pupils + violet glints + blood rims
  for(let i=0;i<3;i++){ const ex=11+i*4+A.hx;
    px(g,ex,8+hb,3,4,eyeW); px(g,ex,8+hb,3,1,"#ffd0d8"); px(g,ex,11+hb,3,1,"#ffb0c0");
    g.fillStyle=iris; g.fillRect(ex+1,9+hb,1,2);
    g.fillStyle=glow; g.fillRect(ex+1,10+hb,1,1);
    g.fillStyle="#fff"; g.fillRect(ex,8+hb,1,1);
    px(g,ex,12+hb,3,1,gore);
  }
  px(g,11+A.hx,7+hb,10,1,deep);
  // blood tears drip from outer eyes
  px(g,11+A.hx,12+hb,1,3,gore); px(g,20+A.hx,12+hb,1,3,gore);
  px(g,11+A.hx,14+hb,1,1,goreL); px(g,20+A.hx,14+hb,1,1,goreL);
  // oracle mouth: vertical gut-slit with violet glow teeth
  if(!P.atk){ px(g,14+A.hx,14+hb,4,3,"#1a050a"); px(g,15+A.hx,15+hb,2,1,glow); px(g,15+A.hx,15+hb,1,1,"#fff"); }
  else{ px(g,13+A.hx,13+hb,6,5,"#1a050a"); px(g,14+A.hx,14+hb,4,3,gore); px(g,15+A.hx,15+hb,2,2,glow); px(g,15+A.hx,15+hb,1,1,"#fff"); px(g,14+A.hx,14+hb,1,3,eyeW); px(g,17+A.hx,14+hb,1,3,eyeW); }
  // TENTACLE BEARD: 4 dangling flesh tendrils with dark tips
  px(g,11+A.hx,17+hb,2,5,skin); px(g,15+A.hx,17+hb,2,6,skin); px(g,19+A.hx,17+hb,2,5,skin);
  px(g,11+A.hx,17+hb,1,5,lite); px(g,15+A.hx,17+hb,1,6,lite);
  px(g,11+A.hx,21+hb,2,1,gore); px(g,15+A.hx,22+hb,2,1,gore); px(g,19+A.hx,21+hb,2,1,gore);
  px(g,12+A.hx,16+hb,1,2,goreL); px(g,16+A.hx,16+hb,1,3,goreL);
};

/* ============ 2. GNOLL HUNTER v2 — BIPED hyena stalker (not a dog) ============ */
D.gnoll_hunter = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const fur=(tint&&tint!=="#ffffff")?tint:"#7a5a3a";
  const dk="#4a3018", deep="#2a1c0e", lite="#c99868", cream="#efe0c0";
  const leaf="#2a6a3a", leafL="#7ac97a", bone="#e8e0d0", blood="#c93b3b";
  aura(g,hb,"rgba(216,184,120,0.22)","rgba(122,201,122,0.10)");
  spark(g,[3,20,lite],[28,14,"#fff"],[26,33,leafL]);
  // tail tuft lashes
  px(g,2+Sg(P,0,1),19,4,6,fur); px(g,2+Sg(P,0,1),19,4,1,lite); px(g,1+Sg(P,0,1),24,5,2,dk);
  // legs: digitigrade hunter + wraps + clawed feet
  px(g,10+A.lx,28+A.ld,4,6,fur); px(g,18+A.rx,28+A.rd,4,6,fur);
  px(g,10+A.lx,28+A.ld,1,6,lite); px(g,21+A.rx,28+A.rd,1,6,dk);
  px(g,10+A.lx,30+A.ld,4,2,leaf); px(g,18+A.rx,30+A.rd,4,2,leaf);
  px(g,9+A.lx,34+A.ld,6,2,dk); px(g,17+A.rx,34+A.rd,6,2,dk);
  px(g,9+A.lx,34+A.ld,2,1,cream); px(g,21+A.rx,34+A.rd,2,1,cream);
  px(g,10+A.lx,31+A.ld,1,2,dk); px(g,19+A.rx,31+A.rd,1,2,dk);
  // torso: spotted hide + leather vest + bone necklace + hunter sash
  px(g,9,19,14,11,fur); px(g,9,19,14,2,lite); px(g,9,28,14,2,dk);
  px(g,9,19,2,11,dk); px(g,21,19,2,11,dk);
  px(g,12,21,2,2,dk); px(g,16,22,2,2,dk); px(g,19,21,2,2,dk); px(g,13,26,2,2,dk); px(g,18,26,2,2,dk);
  px(g,11,20,10,4,"#5a3a22"); px(g,11,20,10,1,"#7a5230");
  px(g,12,23,8,3,cream); px(g,13,23,6,1,"#fff");
  px(g,14,24,1,1,dk); px(g,17,24,1,1,dk); px(g,15,24,2,1,blood);
  px(g,9,27,14,2,leaf); px(g,9,27,14,1,leafL);
  px(g,14,27,3,2,"#1e4a28"); px(g,15,28,1,1,cream);
  // quiver on back with 3 arrows (behind right shoulder)
  px(g,20,14,5,9,"#5a3a22"); px(g,20,14,5,1,"#8a5a33");
  px(g,21,11,2,4,bone); px(g,22,11,3,4,blood); px(g,24,11,2,4,leafL);
  px(g,21,11,2,1,"#fff"); px(g,22,11,3,1,"#ff8a8a");
  // LEFT arm holds SHORT BOW (curved + string, bends on atk)
  px(g,5+A.lax,20+A.la,4,6,fur); px(g,5+A.lax,20+A.la,1,6,lite);
  px(g,3+A.lax,19+A.la,2,12,"#8a5a33"); px(g,3+A.lax,19+A.la,1,12,"#c9a06a");
  px(g,2+A.lax,18+A.la,4,2,"#8a5a33"); px(g,2+A.lax,30+A.la,4,2,"#8a5a33");
  px(g,4+A.lax,20+A.la,1,10,cream);
  px(g,3+A.lax,25+A.la,3,3,fur); px(g,3+A.lax,25+A.la,3,1,cream);
  // RIGHT arm draws arrow (arrow + string pull on atk)
  const dr=P.atk?-3:0;
  px(g,23+A.rax,20+A.ra,4,6,fur); px(g,26+A.rax,20+A.ra,1,6,dk);
  px(g,24+A.rax,25+A.ra,3,3,fur);
  if(P.atk){ px(g,5+A.lax,24+A.la,20+dr,1,cream); px(g,23+dr,23,3,2,bone); px(g,23+dr,23,1,1,blood); }
  else{ px(g,5+A.lax,24+A.la,18,1,"rgba(240,220,190,0.5)"); }
  // NECK bridge — head CONNECTED
  px(g,13+A.hx,15+hb,6,5,fur); px(g,13+A.hx,15+hb,1,5,dk); px(g,18+A.hx,15+hb,1,5,dk);
  px(g,14+A.hx,16+hb,4,2,"#6a4a2a");
  // hyena head: broad skull + laughing muzzle
  px(g,10+A.hx,7+hb,12,9,fur);
  px(g,10+A.hx,7+hb,12,2,lite); px(g,10+A.hx,14+hb,12,2,cream);
  px(g,10+A.hx,7+hb,2,9,dk); px(g,20+A.hx,7+hb,2,9,dk);
  // round hyena ears
  px(g,8+A.hx,4+hb,4,5,fur); px(g,8+A.hx,4+hb,4,1,lite); px(g,9+A.hx,5+hb,2,3,dk);
  px(g,20+A.hx,4+hb,4,5,fur); px(g,20+A.hx,4+hb,4,1,lite); px(g,21+A.hx,5+hb,2,3,dk);
  // mohawk ridge
  px(g,14+A.hx,2+hb,4,4,dk); px(g,15+A.hx,1+hb,2,2,"#7a5a33");
  // tracker eyes: amber + glint + war-paint stripe
  px(g,11+A.hx,10+hb,9,2,dk);
  px(g,12+A.hx,10+hb,3,2,"#2a1c0e"); px(g,17+A.hx,10+hb,3,2,"#2a1c0e");
  px(g,12+A.hx,10+hb,1,1,"#fff"); px(g,17+A.hx,10+hb,1,1,"#fff");
  px(g,13+A.hx,11+hb,1,1,"#111"); px(g,18+A.hx,11+hb,1,1,"#111");
  px(g,11+A.hx,9+hb,4,1,dk); px(g,17+A.hx,9+hb,4,1,dk);
  // muzzle + nose + laughing grin with fangs
  px(g,13+A.hx,13+hb,6,3,cream); px(g,14+A.hx,13+hb,4,2,"#3a2018");
  px(g,15+A.hx,13+hb,2,1,"#111");
  px(g,13+A.hx,15+hb,6,2,"#4a1a1a"); px(g,14+A.hx,15+hb,1,2,eyeW0()); px(g,17+A.hx,15+hb,1,2,eyeW0());
  function eyeW0(){ return "#fff"; }
  px(g,11+A.hx,12+hb,1,1,"#f0a090"); px(g,20+A.hx,12+hb,1,1,"#f0a090");
};

/* ============ 3. MIRE LURKER v4 — bog ambusher with lure ============ */
D.mire_lurker = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const skin=(tint&&tint!=="#ffffff")?tint:"#3a5a2a", dk=shade(skin,-38), deep="#1e2e18", lite=shade(skin,32);
  const moss="#5da24a", mossL="#9adc9a", lure="#d9ff9d", mud="#3a2a1a", belly="#8aa86a";
  aura(g,hb,"rgba(140,200,120,0.22)","rgba(140,200,120,0.10)");
  spark(g,[4,16,mossL],[28,10,"#fff"],[26,33,lure]);
  // mud bank + ripples + bubbles
  px(g,3,32,26,4,mud); px(g,5,31,8,2,"#5a4a30"); px(g,19,31,7,2,"#5a4a30");
  px(g,6,32,6,1,"#7ad9f0"); px(g,18,33,6,1,"#7ad9f0");
  if(P.moving&&(P.f&1)){ px(g,2,30,2,2,mossL); px(g,29,31,1,2,mossL); }
  // 4 paddle legs with webbed feet ride the trot
  px(g,5+Q.x1,28+Q.d1,4,5,dk); px(g,11+Q.x2,29+Q.d2,4,5,dk); px(g,16+Q.x1,28+Q.d1,4,5,dk); px(g,21+Q.x2,29+Q.d2,4,5,dk);
  px(g,5+Q.x1,28+Q.d1,1,5,lite); px(g,21+Q.x2,29+Q.d2,1,5,lite);
  px(g,4+Q.x1,32+Q.d1,6,2,mud); px(g,20+Q.x2,32+Q.d2,6,2,mud);
  px(g,4+Q.x1,32+Q.d1,2,1,mossL);
  // body: low murk hull + moss back + reeds + belly plates + warts
  px(g,5,23,20,8,skin); px(g,5,23,20,2,"#a8d89a"); px(g,5,29,20,2,dk);
  px(g,5,23,3,8,deep); px(g,22,23,3,8,deep);
  px(g,7,20,11,4,"#2a4a3a"); px(g,8,19,3,3,lure); px(g,13,19,2,2,moss); px(g,16,20,2,2,lure);
  px(g,6,21,2,6,moss); px(g,10,20,2,6,moss); px(g,15,20,2,6,"#2e5a22"); px(g,19,21,2,5,moss);
  px(g,6,21,1,6,mossL); px(g,10,20,1,6,mossL); px(g,15,20,1,6,"#7ac97a");
  px(g,8,25,4,3,belly); px(g,14,25,4,3,belly); px(g,8,25,4,1,"#fff"); px(g,14,25,4,1,"#fff");
  px(g,8,27,4,1,"#5a7a4a"); px(g,14,27,4,1,"#5a7a4a");
  px(g,11,24,2,2,"#6a8a4a"); px(g,18,24,2,2,"#6a8a4a");
  // lure stalk NODS + glow bulb + jaw filaments
  const nod=P.atk?2:(P.moving?((P.f&1)?1:-1):0);
  px(g,22,11+nod,4,7,mossL); px(g,22,11+nod,4,2,lure);
  px(g,23,11+nod,2,5,deep);
  px(g,20,9+nod,7,5,lure); px(g,20,9+nod,7,1,"#fff"); px(g,21,12+nod,5,2,"#8ac86a");
  px(g,23,10+nod,2,2,"#3a6a2a"); px(g,23,10+nod,1,1,"#fff");
  if(P.atk){ px(g,19,8+nod,2,2,lure); px(g,27,8+nod,2,2,"#fff"); }
  // neck + head: blunt ambusher skull with pale snout bridge
  px(g,21,20,4,5,skin);
  px(g,21,15+hb,9,11,skin); px(g,21,15+hb,9,2,"#d9f2c9"); px(g,21,24+hb,9,2,dk);
  px(g,21,15+hb,2,11,deep); px(g,28,15+hb,2,11,deep);
  px(g,22,16+hb,7,2,lite);
  // murk eyes: BIG white + green glow + slit pupils + heavy brow
  px(g,22,17+hb,4,1,deep);
  px(g,23,18+hb,3,3,"#fff"); px(g,23,18+hb,3,1,"#fff");
  g.fillStyle=mossL; g.fillRect(23,19+hb,3,2); g.fillStyle="#111"; g.fillRect(24,19+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(23,18+hb,1,1);
  px(g,27,18+hb,3,3,"#fff"); g.fillStyle=moss; g.fillRect(27,19+hb,2,2); g.fillStyle="#111"; g.fillRect(28,19+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(27,18+hb,1,1);
  // fanged jaw: shut grin, GAPES on atk with teeth + tongue + drool
  if(!P.atk){ px(g,23,22+hb,6,2,mud); px(g,24,22+hb,1,2,"#fff"); px(g,27,22+hb,1,2,"#fff"); px(g,25,23+hb,2,1,"#7dff9b"); }
  else{ px(g,22,21+hb,8,5,mud); px(g,23,21+hb,1,3,"#fff"); px(g,26,21+hb,1,3,"#fff"); px(g,28,21+hb,1,3,"#fff"); px(g,23,24+hb,6,2,"#7dff9b"); px(g,24,25+hb,2,1,mud); px(g,25,26+hb,1,2,"#7dff9b"); }
  px(g,22,21+hb,1,2,moss); px(g,29,21+hb,1,2,moss);
};

/* ============ 4. MUSCLE BRUTE v2 — fiber mountain ============ */
D.muscle_brute = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin=(tint&&tint!=="#ffffff")?tint:"#8a2a2a";
  const dk=shade(skin,-44), deep=shade(skin,-74), lite=shade(skin,32);
  const fiber="#c94a4a", fiberD="#5a0a0a", vein="#ff8a8a", bone="#e8e0d0";
  aura(g,hb,"rgba(255,70,70,0.26)","rgba(255,70,70,0.12)");
  spark(g,[3,18,vein],[28,12,"#fff"],[26,33,"#ffd93d"]);
  // legs: pillar thighs + bone feet + war paint
  px(g,8+A.lx,28+A.ld,6,7,dk); px(g,18+A.rx,28+A.rd,6,7,dk);
  px(g,8+A.lx,28+A.ld,2,7,lite); px(g,22+A.rx,28+A.rd,2,7,deep);
  px(g,8+A.lx,30+A.ld,6,1,fiberD); px(g,18+A.rx,30+A.rd,6,1,fiberD);
  px(g,7+A.lx,34+A.ld,8,2,bone); px(g,17+A.rx,34+A.rd,8,2,bone);
  px(g,7+A.lx,34+A.ld,8,1,"#fff"); px(g,7+A.lx,35+A.ld,8,1,"#8a7a6a");
  // torso: ULTRA-WIDE fiber wall + 3 strand columns + veins + navel scar + belt
  px(g,5,16,22,14,skin); px(g,5,16,22,2,lite); px(g,5,28,22,2,dk);
  px(g,5,16,3,14,deep); px(g,24,16,3,14,deep);
  px(g,9,18,4,9,fiber); px(g,14,18,4,9,fiberD); px(g,19,18,4,9,fiber);
  px(g,9,18,4,1,"#ff8a8a"); px(g,14,18,4,1,fiber); px(g,19,18,4,1,"#ff8a8a");
  px(g,10,19,1,7,vein); px(g,20,19,1,7,vein); px(g,15,19,1,7,"#ff6a6a");
  px(g,9,22,4,1,"rgba(0,0,0,0.3)"); px(g,14,24,4,1,"rgba(0,0,0,0.3)"); px(g,19,22,4,1,"rgba(0,0,0,0.3)");
  // shoulder muscle mounds
  px(g,3,14,6,6,skin); px(g,3,14,6,1,lite); px(g,3,18,6,2,dk);
  px(g,23,14,6,6,skin); px(g,23,14,6,1,lite); px(g,23,18,6,2,dk);
  px(g,4,15,2,3,fiber); px(g,24,15,2,3,fiber);
  // war belt + skull buckle
  px(g,6,27,20,3,"#2a1a0e"); px(g,6,27,20,1,"#5a3a22");
  px(g,14,27,4,3,bone); px(g,15,28,2,1,"#111"); px(g,14,27,1,1,"#fff");
  // arms: HUGE + bone knuckle plates (slam down on atk)
  const sl=P.atk?3:0;
  px(g,2+A.lax,18+A.la+sl,6,9,skin); px(g,2+A.lax,18+A.la+sl,2,9,lite);
  px(g,24+A.rax,18+A.ra+sl,6,9,skin); px(g,28+A.rax,18+A.ra+sl,2,9,lite);
  px(g,3+A.lax,20+A.la+sl,4,5,fiber); px(g,25+A.rax,20+A.ra+sl,4,5,fiber);
  px(g,1+A.lax,26+A.la+sl,8,4,bone); px(g,23+A.rax,26+A.ra+sl,8,4,bone);
  px(g,1+A.lax,26+A.la+sl,8,1,"#fff"); px(g,1+A.lax,29+A.la+sl,8,1,"#8a7a6a");
  for(let i=0;i<4;i++){ px(g,1+i*2+A.lax,26+A.la+sl,1,4,deep); px(g,23+i*2+A.rax,26+A.ra+sl,1,4,deep); }
  // neck + tiny head (bulk contrast) + brow horns
  px(g,13+A.hx,13+hb,6,4,dk);
  px(g,10+A.hx,5+hb,12,10,skin); px(g,10+A.hx,5+hb,12,2,lite); px(g,10+A.hx,13+hb,12,2,dk);
  px(g,10+A.hx,5+hb,2,10,deep); px(g,20+A.hx,5+hb,2,10,deep);
  g.fillStyle=bone; g.beginPath(); g.moveTo(11+A.hx,6+hb); g.lineTo(8+A.hx,1+hb); g.lineTo(12+A.hx,5+hb); g.fill();
  g.beginPath(); g.moveTo(21+A.hx,6+hb); g.lineTo(24+A.hx,1+hb); g.lineTo(20+A.hx,5+hb); g.fill();
  // fierce yellow eyes under heavy brow + jawless grin with teeth
  px(g,11+A.hx,8+hb,10,2,deep);
  g.fillStyle="#ffe14d"; g.fillRect(12+A.hx,9+hb,3,3); g.fillRect(18+A.hx,9+hb,2,3);
  g.fillStyle="#111"; g.fillRect(13+A.hx,10+hb,1,2); g.fillRect(18+A.hx,10+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,9+hb,1,1); g.fillRect(18+A.hx,9+hb,1,1);
  if(!P.atk){ px(g,13+A.hx,13+hb,6,2,"#2a0408"); for(let i=0;i<3;i++) px(g,14+i*2+A.hx,13+hb,1,2,eyeW1()); }
  else{ px(g,12+A.hx,13+hb,8,3,"#2a0408"); for(let i=0;i<4;i++) px(g,12+i*2+A.hx,13+hb,1,3,eyeW1()); px(g,14+A.hx,15+hb,4,1,fiber); }
  function eyeW1(){ return "#fff"; }
  px(g,12+A.hx,12+hb,2,1,vein); px(g,18+A.hx,12+hb,2,1,vein);
};

/* ============ 5. NURIKABE v2 — grumbling living wall ============ */
D.nurikabe = (g,tint,ph)=>{
  const P=P_of(ph);
  const wall=(tint&&tint!=="#ffffff")?tint:"#8a8a92";
  const dk=shade(wall,-34), deep=shade(wall,-62), lite=shade(wall,30);
  const moss="#5a7a3a", mossL="#9adc9a", paper="#f2ede2", seal="#c93b3b", eye="#111", glowR="#ff3b3b";
  aura(g,Hb_of(P),"rgba(160,160,180,0.22)","rgba(160,160,180,0.10)");
  spark(g,[3,14,"#e8e8f0"],[28,10,"#fff"],[26,33,mossL]);
  // SHUFFLE: whole slab lurches side to side as it closes in
  const sh=P.moving?[0,2,-1,1][P.f&3]:0, nHu=P.hurt?2:0, nAtk=P.atk?1:0;
  g.save(); g.translate(sh+nAtk,nHu);
  // stubby stone feet
  px(g,8,33,6,3,deep); px(g,18,33,6,3,deep);
  px(g,8,33,6,1,lite); px(g,18,33,6,1,lite);
  px(g,9,35,4,1,"#3a3a44");
  // WALL BODY: 3x3 plaster blocks + joints + cracks + moss + shading
  px(g,4,7,24,27,wall); px(g,4,7,24,2,lite); px(g,4,32,24,2,dk);
  px(g,4,7,2,27,deep); px(g,26,7,2,27,deep);
  px(g,4,15,24,1,deep); px(g,4,24,24,1,deep);
  px(g,12,7,1,27,deep); px(g,20,7,1,27,deep);
  px(g,5,8,6,2,"rgba(255,255,255,0.35)"); px(g,14,8,5,1,"rgba(255,255,255,0.25)");
  px(g,6,17,3,4,deep); px(g,22,26,2,3,deep); px(g,15,25,1,3,deep);
  px(g,5,28,4,3,moss); px(g,5,28,4,1,mossL); px(g,23,9,4,3,moss); px(g,23,9,4,1,mossL);
  px(g,24,28,3,2,moss); px(g,24,10,2,2,mossL);
  // paper talismans with red seals (warding slips stuck to the wall)
  px(g,5,12,5,7,paper); px(g,5,12,5,1,"#fff"); px(g,5,17,5,1,"#b8b0a0");
  px(g,6,13,3,2,seal); px(g,7,14,1,2,"#fff"); px(g,6,16,3,1,deep);
  px(g,22,22,5,7,paper); px(g,22,22,5,1,"#fff"); px(g,22,28,5,1,"#b8b0a0");
  px(g,23,23,3,2,seal); px(g,24,24,1,2,"#fff");
  // tiny stone hands at the sides
  px(g,1,20,3,6,wall); px(g,1,20,3,1,lite); px(g,1,25,3,1,dk);
  px(g,28,20,3,6,wall); px(g,29,20,1,6,deep); px(g,28,25,3,1,dk);
  // FACE PANEL: pale plaster + heavy stone brow
  px(g,10,11,12,10,paper); px(g,10,11,12,1,"#fff"); px(g,10,19,12,2,"#b8b0a0");
  px(g,10,11,1,10,deep); px(g,21,11,1,10,deep);
  px(g,10,9,12,3,dk); px(g,10,9,12,1,lite);
  // big hollow eyes (glow red on atk) + stone nose ridge
  if(!P.atk){
    px(g,12,13,4,4,eye); px(g,18,13,4,4,eye);
    px(g,12,13,1,1,"#fff"); px(g,18,13,1,1,"#fff");
    px(g,13,14,2,2,"#3a3a44"); px(g,19,14,2,2,"#3a3a44");
  }else{
    px(g,11,13,5,4,glowR); px(g,17,13,5,4,glowR);
    g.fillStyle="#fff"; g.fillRect(12,14,2,1); g.fillRect(18,14,2,1);
    g.fillStyle="#111"; g.fillRect(13,14,1,2); g.fillRect(19,14,1,2);
  }
  px(g,15,13,2,5,deep);
  // WIDE grinding mouth with stone teeth (OPENS on atk)
  if(!P.atk){ px(g,12,18,8,2,deep); px(g,13,18,2,2,"#e8e0d0"); px(g,17,18,2,2,"#e8e0d0"); }
  else{ px(g,11,17,10,5,deep); px(g,12,17,2,2,"#fff"); px(g,15,17,2,2,"#fff"); px(g,18,17,2,2,"#fff"); px(g,12,20,2,2,"#fff"); px(g,17,20,2,2,"#fff"); px(g,13,19,6,2,"#5a5a62"); }
  g.restore();
};

/* ============ 6. SCROLL ANGEL v2 — archivist of the dawn ============ */
D.scroll_angel = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe="#f2eee4", robeD="#c9c2b2", trim="#2a8a8a", trimL="#7ad9c9", gold="#d8a018", goldL="#f6d34e";
  const skin="#f6d3b3", skinD="#c99878", hair="#8a7a5a", hairD="#5a4a33";
  aura(g,hb,"rgba(180,240,220,0.22)","rgba(255,240,200,0.10)");
  spark(g,[3,12,goldL],[28,8,"#fff"],[26,33,trimL]);
  // layered wings: covert + 2 rows + dark trailing, beat on atk
  const W2=P.atk?2:(P.moving?(P.f%2):0);
  for(const s of [-1,1]){
    const bx=s<0?1-W2:23+W2;
    px(g,bx,12+hb,8,4,"#f4f0e8"); px(g,bx,12+hb,8,1,"#ffffff");
    px(g,bx,16+hb,8,4,"#d9d4c4"); px(g,bx,16+hb,8,1,"#8a8578");
    px(g,bx+(s<0?0:3),20+hb,5,4,"#b8b3a2"); px(g,bx+(s<0?0:3),20+hb,2,4,"#f4f0e8");
  }
  // halo: thin gold ring + glint
  px(g,11,1,10,2,gold); px(g,12,0,8,1,goldL); px(g,12,3,8,1,"#8a6410");
  px(g,15,0,2,1,"#fff");
  // legs + sandals
  px(g,12+A.lx,30+A.ld,3,5,skin); px(g,17+A.rx,30+A.rd,3,5,skin);
  px(g,11+A.lx,34+A.ld,5,2,"#8a5a33"); px(g,16+A.rx,34+A.rd,5,2,"#8a5a33");
  // robe skirt: cream + teal hem + folds + gold
  px(g,9,23,14,12,robe); px(g,9,23,14,1,"#fff"); px(g,9,33,14,2,trim); px(g,9,33,14,1,trimL);
  px(g,9,23,1,12,robeD); px(g,22,23,1,12,robeD);
  px(g,12,24,1,9,robeD); px(g,16,24,1,9,robeD); px(g,20,24,1,9,robeD);
  px(g,11,30,3,1,gold); px(g,18,30,3,1,gold);
  // torso: scholar robe + teal stole + gold clasp + ink pot
  px(g,11,15,10,9,robe); px(g,11,15,10,1,"#fff"); px(g,11,15,1,9,robeD); px(g,20,15,1,9,robeD);
  px(g,13,15,2,9,trim); px(g,17,15,2,9,trim); px(g,13,15,2,1,trimL); px(g,17,15,2,1,trimL);
  px(g,14,19,4,2,gold); px(g,15,19,2,1,"#fff");
  px(g,18,20,4,4,"#2a3a4a"); px(g,19,20,2,2,trimL); // ink pot at waist
  // LEFT arm unfurls OPEN SCROLL (script lines, longer + glowing on atk)
  px(g,6+A.lax,20+A.la,3,6,robe); px(g,6+A.lax,20+A.la,1,6,robeD);
  const sl2=P.atk?10:7;
  px(g,4+A.lax,22+A.la,sl2,7,"#e8dcc0"); px(g,4+A.lax,22+A.la,sl2,1,"#fff"); px(g,4+A.lax,28+A.la,sl2,1,"#8a7a5a");
  px(g,4+A.lax,22+A.la,1,7,"#8a7a5a"); px(g,3+A.lax+sl2,22+A.la,1,7,"#8a7a5a");
  for(let r=0;r<3;r++) px(g,5+A.lax,24+r*2+A.la,sl2-2,1,"#5a5a62");
  px(g,5+A.lax,24+A.la,2,1,gold); px(g,8+A.lax,26+A.la,2,1,trim);
  if(P.atk){ px(g,5+A.lax,23+A.la,sl2-2,1,goldL); px(g,2+A.lax,21+A.la,2,2,goldL); }
  // RIGHT arm raises FEATHER QUILL
  const up=P.atk?-4:0;
  px(g,23+A.rax,20+A.ra+up,3,6,robe); px(g,25+A.rax,20+A.ra+up,1,6,robeD);
  px(g,24+A.rax,24+A.ra+up,3,3,skin);
  px(g,25+A.rax,16+A.ra+up,3,8,"#fff"); px(g,25+A.rax,16+A.ra+up,3,1,"#e8e8f0");
  px(g,26+A.rax,17+A.ra+up,1,5,"#8a8a9a"); px(g,25+A.rax,22+A.ra+up,1,2,"#111");
  // neck + serene scholar face + SPECTACLES with glint
  px(g,14,13,4,3,skin); px(g,14,14,4,1,skinD);
  px(g,11,5,10,9,skin); px(g,11,5,10,1,"#ffe8c8"); px(g,11,12,10,1,skinD);
  px(g,9,4,14,3,hair); px(g,9,4,14,1,"#b8a888"); px(g,9,6,2,9,hair); px(g,21,6,2,9,hair);
  px(g,13,2,6,3,hairD); px(g,14,1,4,2,gold); // topknot + hairpin
  px(g,11,7,4,4,"#222"); px(g,18,7,4,4,"#222"); // spectacle frames
  px(g,11,7,4,1,"#fff"); px(g,18,7,4,1,"#fff");
  px(g,12,8,2,2,skin); px(g,19,8,2,2,skin);
  g.fillStyle="#111"; g.fillRect(12,8,2,2); g.fillRect(19,8,2,2);
  g.fillStyle="#fff"; g.fillRect(12,8,1,1); g.fillRect(19,8,1,1);
  px(g,15,7,3,1,"#888"); // bridge
  px(g,12,11,2,1,"#f0a090"); px(g,19,11,2,1,"#f0a090");
  if(!P.atk) px(g,14,12,4,1,"#8a5a5a");
  else{ px(g,13,12,6,2,"#5a2a3a"); px(g,14,12,4,1,"#ff8a9a"); }
};

/* ============ 7. SERAPH GUARD v2 — dawn-forged bulwark ============ */
D.seraph_guard = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const plate="#f2e2a0", plateD="#b89a4a", deep="#7a6410", gold="#d8a018", goldL="#f6d34e";
  const skin="#e8b893", skinD="#c98a6a", cape="#c9401e", steel="#d8e8f0";
  aura(g,hb,"rgba(255,220,120,0.26)","rgba(255,217,61,0.12)");
  spark(g,[3,12,goldL],[28,8,"#fff"],[26,33,goldL]);
  // 6-WING HINT: 2 big + 2 small upper + glow
  const W2=P.atk?2:(P.moving?(P.f%2):0);
  for(const s of [-1,1]){
    const bx=s<0?0-W2:22+W2;
    px(g,bx,12+hb,10,4,"#fffdf6"); px(g,bx,12+hb,10,1,"#ffffff");
    px(g,bx,16+hb,10,4,"#e8d9a0"); px(g,bx,16+hb,10,1,plateD);
    px(g,bx+(s<0?0:5),20+hb,5,4,plateD); px(g,bx+(s<0?0:5),20+hb,2,4,"#fffdf6");
  }
  px(g,5,7+hb,5,3,"#fffdf6"); px(g,22,7+hb,5,3,"#fffdf6"); // small upper pair
  px(g,5,7+hb,5,1,"#fff"); px(g,22,7+hb,5,1,"#fff");
  // halo: thick gold ring
  px(g,10,0,12,3,gold); px(g,11,0,10,1,goldL); px(g,10,2,12,1,deep);
  px(g,15,0,2,1,"#fff");
  // legs: heavy greaves + sabatons + cape back
  px(g,10+A.lx,28+A.ld,5,7,plateD); px(g,17+A.rx,28+A.rd,5,7,plateD);
  px(g,10+A.lx,28+A.ld,1,7,goldL); px(g,21+A.rx,28+A.rd,1,7,deep);
  px(g,9+A.lx,34+A.ld,7,2,"#4a3a1a"); px(g,16+A.rx,34+A.rd,7,2,"#4a3a1a");
  px(g,9+A.lx,34+A.ld,7,1,gold); px(g,9+A.lx,34+A.ld,1,1,"#fff");
  px(g,6,15,3,18,cape); px(g,6,15,1,18,"#e06a4a"); // cape edge behind shield
  // torso: heavy plate + vertical flutes + dawn sun sigil + belt
  px(g,8,16,16,13,plate); px(g,8,16,16,2,goldL); px(g,8,27,16,2,plateD);
  px(g,8,16,2,13,deep); px(g,22,16,2,13,deep);
  px(g,11,18,2,8,deep); px(g,15,18,2,8,deep); px(g,19,18,2,8,deep);
  px(g,13,20,6,6,"#2a4ad0"); px(g,14,21,4,4,goldL); px(g,15,22,2,2,"#fff");
  px(g,8,26,16,2,gold); px(g,8,26,16,1,goldL); px(g,8,28,16,1,deep);
  px(g,14,26,4,2,"#fff"); px(g,15,27,2,1,deep);
  // LEFT: TOWER SHIELD with dawn sigil + steel rim
  px(g,0+A.lax,17+A.la,6,15,gold); px(g,1+A.lax,18+A.la,4,13,plate); px(g,1+A.lax,18+A.la,4,1,goldL);
  px(g,2+A.lax,21+A.la,2,6,"#2a4ad0"); px(g,2+A.lax,22+A.la,2,2,goldL); px(g,2+A.lax,22+A.la,1,1,"#fff");
  px(g,0+A.lax,17+A.la,6,1,"#fff"); px(g,0+A.lax,31+A.la,6,1,deep);
  px(g,1+A.lax,24+A.la,4,1,"#8a6410");
  // RIGHT: HOLY LONGSWORD (raises + glows on atk)
  const sw=P.atk?-6:0;
  px(g,25+A.rax,20+A.ra+sw,4,7,skin); px(g,25+A.rax,20+A.ra+sw,1,7,skinD);
  px(g,25+A.rax,8+A.ra+sw,2,13,steel); px(g,25+A.rax,8+A.ra+sw,1,13,"#fff");
  px(g,25+A.rax,8+A.ra+sw,2,1,"#fff");
  if(P.atk){ px(g,24+A.rax,7+A.ra+sw,4,2,goldL); px(g,24+A.rax,20+A.ra+sw,4,1,goldL); px(g,27+A.rax,5+A.ra+sw,1,2,"#fff"); }
  px(g,23+A.rax,20+A.ra+sw,6,2,gold); px(g,23+A.rax,20+A.ra+sw,6,1,goldL); px(g,25+A.rax,22+A.ra+sw,2,4,"#4a3a1a");
  // gorget + stern helm + plume + blue eyes
  px(g,13+A.hx,14+hb,6,3,plateD);
  px(g,10+A.hx,6+hb,12,9,skin); px(g,10+A.hx,6+hb,12,1,"#f6d0b0");
  px(g,9+A.hx,3+hb,14,4,plate); px(g,9+A.hx,3+hb,14,1,goldL); px(g,9+A.hx,6+hb,14,1,deep);
  px(g,14+A.hx,1+hb,4,3,cape); px(g,14+A.hx,1+hb,4,1,"#ff8a7a"); // plume
  px(g,11+A.hx,4+hb,3,1,deep); px(g,18+A.hx,4+hb,3,1,deep);
  g.fillStyle="#1a2a4a"; g.fillRect(12+A.hx,9+hb,3,3); g.fillRect(18+A.hx,9+hb,2,3);
  g.fillStyle="#7fd4ff"; g.fillRect(13+A.hx,10+hb,1,1);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,9+hb,1,1);
  px(g,12+A.hx,8+hb,3,1,deep); px(g,17+A.hx,8+hb,3,1,deep);
  px(g,14+A.hx,13+hb,4,1,skinD);
};

/* ============ 8. STRIGA v3 — night-owl blood-drinker ============ */
D.striga = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P);
  const WA=Flap(P)*0.9;
  const body=(tint&&tint!=="#ffffff")?tint:"#5a3a5a";
  const dk=shade(body,-42), deep=shade(body,-72), lite=shade(body,30);
  const disc="#c9b8d0", discD="#8a7a92", gold="#ffe14d", blood="#c93b3b";
  aura(g,Hb_of(P),"rgba(160,100,200,0.24)","rgba(160,100,200,0.12)");
  spark(g,[3,10,"#d0a0ff"],[28,6,"#fff"],[26,33,gold]);
  // moon glint
  px(g,14,1,4,2,"#fff2b0"); px(g,15,1,2,1,"#fff");
  // LARGE barred wings FLAP about the shoulders
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?11:21,20); g.rotate(s<0?WA:-WA); g.translate(s<0?-11:-21,-20);
    g.fillStyle=dk; g.beginPath();
    if(s<0){ g.moveTo(11,20); g.lineTo(0,7); g.lineTo(2,13); g.lineTo(5,11); g.lineTo(7,18); }
    else { g.moveTo(21,20); g.lineTo(32,7); g.lineTo(30,13); g.lineTo(27,11); g.lineTo(25,18); }
    g.fill();
    px(g,s<0?2:26,10,4,5,body); px(g,s<0?2:26,10,4,1,lite);
    px(g,s<0?3:25,12,3,2,disc); px(g,s<0?4:26,16,2,2,gold);
    px(g,s<0?1:28,8,2,2,lite); px(g,s<0?1:28,8,1,1,"#fff");
    g.restore();
  }
  // taloned feet stamp below + leg feathers
  px(g,11+A.lx,29+A.ld,3,5,dk); px(g,18+A.rx,29+A.rd,3,5,dk);
  px(g,10+A.lx,33+A.ld,5,2,"#e8e0d0"); px(g,17+A.rx,33+A.rd,5,2,"#e8e0d0");
  px(g,10+A.lx,33+A.ld,1,2,blood); px(g,13+A.lx,33+A.ld,1,2,blood); px(g,19+A.rx,33+A.rd,1,2,blood);
  // small fierce body with feather chevrons + belly
  px(g,11,18,10,12,body); px(g,11,18,10,2,lite); px(g,11,28,10,2,dk);
  px(g,11,18,2,12,deep); px(g,19,18,2,12,deep);
  px(g,13,20,2,3,disc); px(g,17,20,2,3,disc); px(g,14,24,4,3,"#3a2040"); px(g,15,25,2,2,blood);
  // ear tufts (horned silhouette)
  px(g,8,5,4,5,dk); px(g,8,5,4,1,lite); px(g,20,5,4,5,dk); px(g,20,5,4,1,lite);
  px(g,9,4,2,2,"#fff"); px(g,21,4,2,2,"#fff");
  // facial disc: pale ring around huge night eyes
  px(g,10,8,12,11,disc); px(g,10,8,12,1,"#fff"); px(g,10,17,12,2,discD);
  px(g,10,8,1,11,discD); px(g,21,8,1,11,discD);
  g.fillStyle=gold; g.fillRect(12,11,4,5); g.fillRect(17,11,3,5);
  g.fillStyle="#111"; g.fillRect(13,12,2,4); g.fillRect(18,12,1,4);
  g.fillStyle="#fff"; g.fillRect(12,11,1,1); g.fillRect(17,11,1,1);
  px(g,12,10,4,1,deep); px(g,17,10,3,1,deep);
  // hooked beak: shut, GAPES on atk with fangs + blood
  if(!P.atk){ px(g,14,16,4,4,"#e8a020"); px(g,15,18,2,2,"#7a4a10"); px(g,14,16,4,1,"#fff2b0"); }
  else{ px(g,13,16,6,5,"#e8a020"); px(g,14,17,1,3,"#fff"); px(g,17,17,1,3,"#fff"); px(g,14,20,4,2,blood); px(g,15,20,2,1,"#fff"); }
  px(g,11,15,2,1,"#ffb0c0"); px(g,19,15,2,1,"#ffb0c0");
};

/* ============ 9. TIDE TURTLE v10 — GREEN SEA TURTLE rebuild ============ */
// Photo-faithful side view: long low oval carapace (tapers to a rear point),
// SMALL blunt head low on a wrinkled neck (never a tower), one LONG tapered
// near-side front flipper sweeping glide->catch->power->recovery over the
// body, stub rear flipper + tail nub, cream plastron peek, dark eye.
D.tide_turtle = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const f=P.f&3;
  const shell=(tint&&tint!=="#ffffff")?tint:"#3a7a5a";
  const dk=shade(shell,-42), deep=shade(shell,-72), lite=shade(shell,32), pale=shade(shell,58);
  const skin="#8f8a5a", skinD="#4a442a", skinL="#d8d0a0", plas="#e8dfc0", ink="#141410";
  const tide="#7ad9f0", tideL="#d8f4ff", cream="#e8e4c0";
  aura(g,hb,"rgba(90,180,140,0.26)","rgba(127,217,240,0.14)");
  spark(g,[3,16,lite],[28,12,"#fff"],[26,33,tide]);
  // water ripple bed + travelling foam
  px(g,2,33,28,3,"rgba(127,217,240,0.4)");
  if(P.moving){ const fo=[4,8,22,12][f]; px(g,fo,33,6,1,tideL); px(g,30-fo,34,4,1,tide); }
  else { px(g,4,33,6,1,tideL); px(g,22,33,5,1,tideL); }
  // body bob with the stroke (whole animal rides the water, shell stays level)
  const by = P.hurt?2:(P.moving?[0,-1,1,0][f]:(P.idle?-1:0));
  // far-flipper hint: dark sliver over the shell back, lifts on the catch
  if(P.moving&&f===1){ px(g,8,12+by,6,2,deep); px(g,8,12+by,6,1,lite); }
  else { px(g,9,14+by,5,2,deep); }
  // rear flipper (short stub) + tail nub
  const rr = P.moving?[0,1,0,-1][f]:0;
  px(g,4,28+by+rr,4,2,skin); px(g,4,28+by+rr,4,1,skinL);
  px(g,3,26+by,2,2,skinD);
  if(P.moving&&f===2){ px(g,0,29,2,2,tide); px(g,1,31,1,2,tideL); } // power wash
  if(P.moving&&(f===1||f===3)){ px(g,1,30,2,1,tideL); px(g,29,32,2,1,tideL); }
  // ---- carapace: LONG low oval, rear point, pale rim, scutes + mottling ----
  px(g,2,22+by,3,3,shell); px(g,2,22+by,3,1,lite);           // rear point
  px(g,4,18+by,20,8,lite);                                   // light carapace
  px(g,7,16+by,14,3,lite); px(g,7,16+by,14,1,pale);          // dome crown
  px(g,10,14+by,8,1,pale);
  px(g,4,18+by,2,8,deep);                                     // rear shade
  px(g,4,24+by,20,2,dk); px(g,4,24+by,20,1,pale);             // rim shade + edge
  for(let i=0;i<3;i++){ const sx=7+i*5;                       // 3 scutes + seams
    px(g,sx,19+by,4,5,dk); px(g,sx,19+by,4,1,lite);
    px(g,sx+1,20+by,2,4,deep); px(g,sx+4,19+by,1,5,deep);
  }
  px(g,9,21+by,2,1,deep); px(g,14,20+by,2,1,deep); px(g,19,22+by,2,1,deep); // mottle
  px(g,11,23+by,2,1,deep); px(g,16,22+by,2,1,deep);
  px(g,10,20+by,1,1,"#fff"); px(g,15,23+by,1,1,lite); px(g,20,20+by,1,1,"#fff"); // flecks
  px(g,9,26+by,11,2,plas); px(g,9,27+by,11,1,"#c9bd9a");      // plastron peek
  // ---- neck: thick, wrinkled, merges shell front into the head ----
  px(g,21,22+by,5,5,skin);
  px(g,21,22+by,5,1,skinL);
  px(g,21,24+by,5,1,skinD); px(g,22,26+by,4,1,skinD);
  px(g,24,23+by,1,1,cream); px(g,22,25+by,1,1,cream);
  // ---- head: blunt knob with a readable dark eye (top stays below crown) ----
  const HX=A.hx+(P.moving?[0,1,1,0][f]:0);
  const HY=by+(P.moving?(f===2?1:(f===1?-1:0)):0);
  px(g,24+HX,19+HY,6,4,skin);                                 // skull
  px(g,24+HX,19+HY,6,1,deep);                                 // crown scales
  px(g,25+HX,19+HY,1,2,deep); px(g,27+HX,19+HY,1,2,deep);     // scale seams
  px(g,24+HX,19+HY,1,4,skinD); px(g,24+HX,22+HY,2,2,skinD);   // back of head shade
  px(g,25+HX,22+HY,5,3,"#d9cfa8");                             // pale jaw/beak
  px(g,27+HX,20+HY,2,2,ink);                                  // dark eye
  px(g,27+HX,20+HY,1,1,"#fff");                               // glint
  px(g,26+HX,22+HY,4,1,cream);                                // pale eye-ring/jaw top
  px(g,29+HX,21+HY,1,1,skinD);                                // nostril
  if(!P.atk){ px(g,26+HX,24+HY,4,1,"#4a4030"); }               // shut mouth
  else{ px(g,26+HX,23+HY,5,3,"#2a2018");                       // open bite
    px(g,27+HX,23+HY,1,2,"#fff"); px(g,29+HX,23+HY,1,2,"#fff");
    px(g,27+HX,25+HY,3,1,tide); }
  // ---- near front flipper: LONG tapered blade over the body ----
  // glide (level trail) / catch (raised) / power (pressed down) / recovery (tuck)
  const BL = (P.hurt||P.atk) ? [[17,28,3,3],[15,31,3,3],[13,34,2,2]]
    : [[[10,28,4,2],[14,28,4,2],[18,29,3,2]],
       [[16,24,3,3],[13,21,3,3],[10,18,2,3]],
       [[17,28,3,3],[15,31,3,3],[13,34,2,2]],
       [[17,28,3,2],[18,30,4,2],[20,32,3,1]]][f];
  for(const r of BL){ px(g,r[0],r[1]+by,r[2],r[3],skin); }
  for(const r of BL){ px(g,r[0],r[1]+by,r[2],1,skinL); px(g,r[0],r[1]+by+r[3]-1,Math.min(r[2],3),1,skinD); }
  px(g,BL[1][0],BL[1][1]+by,1,BL[1][3],cream); px(g,BL[1][0]+1,BL[1][1]+by+1,1,2,skinD); // scale-row dashes
  px(g,BL[2][0],BL[2][1]+by,1,BL[2][3],cream); px(g,BL[2][0]+1,BL[2][1]+by+1,1,2,skinD);
  px(g,BL[0][0]+1,BL[0][1]+by+1,2,1,skinD);                    // shoulder joint
};

/* ============ 10. TIDECALLER EEL v4 — reef conductor ============ */
D.tidecaller = (g,tint,ph)=>{
  const P=P_of(ph);
  const sw0=Sg(P,0,1), sw1=Sg(P,2,1);
  const hd=P.moving?sw1:0;
  const teal=(tint&&tint!=="#ffffff")?tint:"#2a9a8a";
  const dk=shade(teal,-46), deep=shade(teal,-70), lite=shade(teal,42);
  const crest="#ff7a5e", crestL="#ffd0a8", song="#7ff3ff", belly="#d8f4e8";
  aura(g,Hb_of(P),"rgba(80,200,190,0.26)","rgba(80,200,190,0.12)");
  spark(g,[3,16,lite],[28,10,"#fff"],[26,33,song]);
  // S-coils: rear + mid + belly plates + drifting glow dots
  px(g,2+sw1,29,12,5,deep); px(g,3+sw1,29,10,1,teal); px(g,3+sw1,33,10,1,"#081a18");
  px(g,16-sw1,29,13,5,deep); px(g,17-sw1,29,11,1,teal); px(g,17-sw1,33,11,1,"#081a18");
  px(g,5+sw0,27,20,5,teal); px(g,5+sw0,27,20,1,lite); px(g,5+sw0,31,20,1,dk);
  for(let x=6;x<24;x+=4){ px(g,x+sw0,28,2,3,belly); px(g,x+sw0,28,1,1,"#fff"); }
  px(g,8+sw0,29,2,1,song); px(g,16+sw0,29,2,1,song); // glow dots drift with coil
  px(g,6+sw0,30,3,1,deep); px(g,14+sw0,30,3,1,deep);
  // dorsal finlets tall + ember membranes
  for(let i=0;i<5;i++){ const fx=6+i*4+sw0;
    px(g,fx,22,2,6,deep); px(g,fx,22,2,1,lite); px(g,fx+1,23,1,4,crest);
    if(i%2===0){ px(g,fx-1,24,2,3,song); px(g,fx-1,24,2,1,"#fff"); }
  }
  // side paddle flippers (stroke on the move)
  const pad=P.moving?[0,-2,0,2][P.f&3]:(P.idle?-1:1);
  px(g,9+sw0,24+pad,5,3,dk); px(g,10+sw0,24+pad,3,1,belly);
  px(g,18+sw0,24-pad,5,3,dk); px(g,19+sw0,24-pad,3,1,belly);
  // tall conductor neck + throat song-glow
  px(g,19+hd,19,6,10,teal); px(g,19+hd,19,2,10,deep); px(g,23+hd,19,2,10,deep);
  px(g,20+hd,21,4,7,song); px(g,21+hd,22,2,5,"#2a9a9a"); px(g,21+hd,22,1,1,"#fff");
  px(g,19+hd,19,6,1,lite);
  // head: reef helm + crest brow + fierce pearl eyes
  px(g,17+hd,10,11,10,teal); px(g,17+hd,10,11,1,lite); px(g,17+hd,18,11,2,dk);
  px(g,17+hd,10,2,10,deep); px(g,26+hd,10,2,10,deep);
  px(g,19+hd,8,7,2,crest); px(g,19+hd,8,7,1,crestL);
  // CREST FIN: 4 spikes waving out of phase
  for(let i=0;i<4;i++){
    const lift=P.moving?[0,-2,0,-1][(P.f+i)&3]:((((P.t*1.5)|0)+i)&1?-1:0);
    px(g,18+i*3+hd,3+lift,2,6-lift,crest); px(g,18+i*3+hd,3+lift,2,1,crestL);
  }
  g.fillStyle="#fff"; g.fillRect(19+hd,11,3,3); g.fillRect(24+hd,11,3,3);
  g.fillStyle="#062a3a"; g.fillRect(20+hd,12,2,2); g.fillStyle="#111"; g.fillRect(20+hd,12,1,2);
  g.fillStyle="#fff"; g.fillRect(19+hd,11,1,1); g.fillRect(24+hd,11,1,1);
  px(g,18+hd,10,5,1,deep); px(g,23+hd,10,5,1,deep);
  // singing mouth: shut line, OPENS on atk with song rings radiating
  if(!P.atk){ px(g,20+hd,16,6,1,deep); px(g,22+hd,16,1,1,"#fff"); px(g,25+hd,16,1,1,"#fff"); }
  else{
    px(g,19+hd,15,7,4,deep); px(g,20+hd,16,2,3,belly); px(g,24+hd,16,2,3,belly);
    px(g,28+hd,14,3,1,song); px(g,29+hd,12,3,1,"rgba(127,243,255,0.6)"); px(g,30+hd,10,2,1,"rgba(127,243,255,0.35)");
  }
  px(g,18+hd,14,1,2,song); px(g,26+hd,14,1,2,deep);
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="TEN10|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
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
