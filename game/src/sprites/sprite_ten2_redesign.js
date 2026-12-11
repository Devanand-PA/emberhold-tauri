/* src/sprites/sprite_ten2_redesign.js — TEN2 MOB REDESIGN (user request).
 * Overrides: fenrir_pup, gravewing, hell_beast, rime_wolf, skin_thief,
 * sobek_spawn, soot_bat, glasswing (+volcanic_glasswing alias), yeti, yuki_onna.
 * Same bar as TEN: goddess density (~90+ rects), aura+spark+Anim pose limbs,
 * 1px hi/shade, texture rows, props, detailed faces. Loads AFTER
 * sprite_ten_redesign, BEFORE sprite_ink_outline.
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

/* ============ 1. FENRIR PUP — chained apocalypse cub ============ */
D.fenrir_pup = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const fur=(tint&&tint!=="#ffffff")?tint:"#3a3a4a";
  const dk=shade(fur,-38), deep="#14141c", lite=shade(fur,38), warm="#6a6a7a";
  const chain="#9adcff", chainD="#2a6a9a", ember="#ffd93d", blood="#7a1f1f";
  aura(g,hb,"rgba(60,60,80,0.30)","rgba(255,120,40,0.10)");
  spark(g,[3,10,ember],[28,6,"#fff"],[26,33,chain]);
  const sw=Sg(P,0,1);
  // brush tail with pale tip, lashes
  px(g,1+sw,21,5,6,fur); px(g,1+sw,21,5,1,lite); px(g,1+sw,26,5,2,dk);
  px(g,0+sw,19,3,3,fur); px(g,0+sw,19,3,1,"#8a8a9a"); px(g,0+sw,19,1,3,warm);
  px(g,1+sw,22,3,3,deep);
  // 4 legs trot + dark paws + ember claws
  px(g,7+Q.x1,29+Q.d1,3,6,fur); px(g,12+Q.x2,29+Q.d2,3,6,fur); px(g,17+Q.x1,29+Q.d1,3,6,fur); px(g,21+Q.x2,29+Q.d2,3,6,fur);
  px(g,7+Q.x1,29+Q.d1,1,6,lite); px(g,21+Q.x2,29+Q.d2,1,6,dk);
  px(g,6+Q.x1,34+Q.d1,5,2,deep); px(g,11+Q.x2,34+Q.d2,5,2,deep); px(g,16+Q.x1,34+Q.d1,5,2,deep); px(g,20+Q.x2,34+Q.d2,5,2,deep);
  px(g,6+Q.x1,34+Q.d1,5,1,warm); px(g,7+Q.x1,35+Q.d1,1,1,ember); px(g,21+Q.x2,35+Q.d2,1,1,ember);
  // body: low cub barrel + back ridge + belly + fur rows
  px(g,5,23,20,8,fur); px(g,5,23,20,2,lite); px(g,5,29,20,2,dk);
  px(g,5,23,2,8,deep); px(g,23,23,2,8,deep);
  px(g,7,21,3,3,deep); px(g,12,20,3,4,deep); px(g,17,20,3,4,deep); // ridge spikes
  px(g,7,21,3,1,lite); px(g,12,20,3,1,warm);
  px(g,8,25,3,2,deep); px(g,13,26,3,2,deep); px(g,18,25,3,2,deep);
  px(g,8,27,10,2,"#2a2a34"); px(g,9,27,8,1,"#4a4a5a");
  // chain collar: cyan links + broken dangling link + rune
  px(g,21,22,6,3,chainD); px(g,21,22,6,1,chain); px(g,22,23,1,1,"#fff"); px(g,24,23,1,1,chainD);
  px(g,25,24,2,4,chain); px(g,25,24,2,1,"#fff"); px(g,25,27,2,1,blood);
  px(g,23,23,2,1,"#1a3a4a");
  // neck + head: broad cub skull CONNECTED
  px(g,21,20,4,5,fur); px(g,21,20,1,5,deep);
  px(g,20,13+hb,10,12,fur); px(g,20,13+hb,10,2,lite); px(g,20,23+hb,10,2,dk);
  px(g,20,13+hb,2,12,deep); px(g,28,13+hb,2,12,deep);
  px(g,21,14+hb,8,2,warm);
  // tall dark ears with pink inner
  px(g,20,7+hb,4,8,deep); px(g,20,7+hb,4,1,lite); px(g,21,9+hb,2,5,blood);
  px(g,26,7+hb,4,8,deep); px(g,26,7+hb,4,1,lite); px(g,27,9+hb,2,5,blood);
  // scar over left eye
  px(g,22,16+hb,3,1,blood); px(g,23,15+hb,1,3,blood);
  // ember eyes: gold + red glow + glint + heavy brow
  px(g,21,15+hb,8,1,deep);
  g.fillStyle=ember; g.fillRect(22,16+hb,3,3); g.fillStyle="#111"; g.fillRect(23,17+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(22,16+hb,1,1);
  g.fillStyle="#ff5a2a"; g.fillRect(26,16+hb,2,3); g.fillStyle="#111"; g.fillRect(26,17+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(26,16+hb,1,1);
  if(P.atk){ px(g,21,15+hb,2,1,"#ff5a2a"); px(g,27,15+hb,2,1,"#ff5a2a"); }
  // muzzle + nose + fanged snarl (gapes on atk)
  px(g,25,21+hb,6,4,"#8a7a80"); px(g,25,21+hb,6,1,"#d9c9c9"); px(g,29,22+hb,2,2,"#111");
  if(!P.atk){ px(g,25,24+hb+(0),6,1,"#4a2a2a"); px(g,26,24+hb,1,2,"#fff"); px(g,29,24+hb,1,2,"#fff"); }
  else{ px(g,24,23+hb,7,4,"#4a0a0a"); px(g,25,23+hb,1,3,"#fff"); px(g,28,23+hb,1,3,"#fff"); px(g,25,25+hb,5,1,blood); px(g,27,26+hb,1,2,"#ff8a7a"); }
  px(g,24,21+hb,1,2,chain); px(g,24,22+hb,1,1,"#fff");
};

/* ============ 2. RIME WOLF — blizzard wolf ============ */
D.rime_wolf = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const fur=(tint&&tint!=="#ffffff")?tint:"#cfe0ea";
  const dk="#7a9ab0", deep="#2a4a5a", lite="#ffffff", ice="#7fd4ff", iceL="#d8f4ff";
  aura(g,hb,"rgba(160,220,255,0.30)","rgba(255,255,255,0.12)");
  spark(g,[3,10,iceL],[28,6,"#fff"],[26,33,ice]);
  const sw=Sg(P,0,1);
  // brush tail with frost tip, lashes high
  px(g,1+sw,20,5,7,fur); px(g,1+sw,20,5,1,lite); px(g,1+sw,25,5,2,ice);
  px(g,0+sw,18,3,3,iceL); px(g,0+sw,18,3,1,"#fff"); px(g,1+sw,19,1,1,ice);
  px(g,2+sw,22,2,3,dk);
  // 4 legs trot + snow paws
  px(g,7+Q.x1,29+Q.d1,3,6,fur); px(g,12+Q.x2,29+Q.d2,3,6,fur); px(g,17+Q.x1,29+Q.d1,3,6,fur); px(g,21+Q.x2,29+Q.d2,3,6,fur);
  px(g,7+Q.x1,29+Q.d1,1,6,lite); px(g,21+Q.x2,29+Q.d2,1,6,dk);
  px(g,6+Q.x1,34+Q.d1,5,2,lite); px(g,11+Q.x2,34+Q.d2,5,2,lite); px(g,16+Q.x1,34+Q.d1,5,2,lite); px(g,20+Q.x2,34+Q.d2,5,2,lite);
  px(g,6+Q.x1,34+Q.d1,5,1,"#fff"); px(g,7+Q.x1,35+Q.d1,1,1,ice); px(g,21+Q.x2,35+Q.d2,1,1,ice);
  // body: lean frost barrel + ice mane + belly + snow rows
  px(g,5,23,20,8,fur); px(g,5,23,20,2,lite); px(g,5,29,20,2,dk);
  px(g,5,23,2,8,deep); px(g,23,23,2,8,deep);
  px(g,7,19,4,5,iceL); px(g,7,19,4,1,"#fff"); px(g,8,20,2,4,ice); // ice mane chunks
  px(g,12,19,3,4,iceL); px(g,12,19,3,1,"#fff");
  px(g,16,20,3,3,ice); px(g,16,20,3,1,iceL);
  px(g,8,25,3,2,ice); px(g,14,26,3,2,dk); px(g,19,25,3,2,ice);
  px(g,8,27,10,2,iceL); px(g,9,27,3,1,"#fff");
  px(g,20,18,3,3,iceL); px(g,20,18,3,1,"#fff"); // shoulder frost crystal
  // neck + head
  px(g,21,20,4,5,fur); px(g,21,20,4,1,lite);
  px(g,20,13+hb,10,12,fur); px(g,20,13+hb,10,2,lite); px(g,20,23+hb,10,2,dk);
  px(g,20,13+hb,2,12,dk); px(g,28,13+hb,2,12,dk);
  px(g,21,14+hb,8,1,"#fff");
  // tall frost ears
  px(g,20,7+hb,4,8,fur); px(g,20,7+hb,4,1,lite); px(g,21,8+hb,2,5,ice);
  px(g,26,7+hb,4,8,fur); px(g,26,7+hb,4,1,lite); px(g,27,8+hb,2,5,ice);
  // cyan eyes + brow + blizzard glint
  px(g,21,15+hb,8,1,deep);
  g.fillStyle="#0a1a24"; g.fillRect(22,16+hb,3,3); g.fillRect(26,16+hb,2,3);
  g.fillStyle=ice; g.fillRect(23,17+hb,1,2); g.fillStyle="#fff"; g.fillRect(22,16+hb,1,1);
  g.fillStyle=ice; g.fillRect(26,17+hb,1,1); g.fillStyle="#fff"; g.fillRect(26,16+hb,1,1);
  // ice ruff beard
  px(g,20,22+hb,3,5,lite); px(g,20,22+hb,1,5,"#fff"); px(g,21,26+hb,2,2,ice);
  // snout + nose + fangs + breath mist on atk
  px(g,25,21+hb,6,4,"#d9e8f2"); px(g,25,21+hb,6,1,"#fff"); px(g,29,22+hb,2,2,deep);
  px(g,26,22+hb,1,2,"#fff"); px(g,30,22+hb,1,2,"#fff");
  if(!P.atk){ px(g,25,24+hb,6,1,deep); }
  else{ px(g,24,23+hb,7,4,deep); px(g,25,23+hb,1,3,"#fff"); px(g,28,23+hb,1,3,"#fff"); px(g,31,24+hb,3,1,iceL); px(g,32,23+hb,2,1,"rgba(127,212,255,0.6)"); }
  px(g,26,20+hb,2,1,iceL); px(g,28,20+hb,1,1,"#fff");
};

/* ============ 3. SOBEK SPAWN — croc godling ============ */
D.sobek_spawn = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const skin=(tint&&tint!=="#ffffff")?tint:"#3a6a3a";
  const dk=shade(skin,-42), deep="#14240f", lite=shade(skin,34), belly="#c9d8a0", gold="#ffe14d";
  aura(g,hb,"rgba(120,200,120,0.24)","rgba(120,180,200,0.10)");
  spark(g,[3,16,lite],[28,10,"#fff"],[26,33,"#7ad9f0"]);
  // thick croc tail + ridge + tip
  const sw=Sg(P,0,1);
  px(g,0+sw,22,6,6,skin); px(g,0+sw,22,6,1,lite); px(g,0+sw,27,6,1,dk);
  px(g,1+sw,20,4,3,dk); px(g,1+sw,20,4,1,lite); px(g,2+sw,21,2,2,deep);
  px(g,2+sw,23,2,3,deep);
  // 4 stub legs paddle + webbed claws
  px(g,7+Q.x1,29+Q.d1,4,5,dk); px(g,12+Q.x2,29+Q.d2,4,5,dk); px(g,17+Q.x1,29+Q.d1,4,5,dk); px(g,21+Q.x2,29+Q.d2,4,5,dk);
  px(g,7+Q.x1,29+Q.d1,1,5,lite); px(g,21+Q.x2,29+Q.d2,1,5,lite);
  px(g,6+Q.x1,33+Q.d1,6,2,deep); px(g,11+Q.x2,33+Q.d2,6,2,deep); px(g,16+Q.x1,33+Q.d1,6,2,deep); px(g,20+Q.x2,33+Q.d2,6,2,deep);
  px(g,6+Q.x1,33+Q.d1,2,1,belly); px(g,20+Q.x2,33+Q.d2,2,1,belly);
  // low hull body + belly plates + back scutes + mud
  px(g,5,23,20,8,skin); px(g,5,23,20,2,lite); px(g,5,29,20,2,dk);
  px(g,5,23,3,8,deep); px(g,22,23,3,8,deep);
  px(g,8,20,3,4,dk); px(g,12,19,3,5,dk); px(g,16,19,3,5,dk); px(g,20,20,3,4,dk);
  px(g,8,20,3,1,lite); px(g,12,19,3,1,lite); px(g,16,19,3,1,lite);
  px(g,8,26,4,3,belly); px(g,14,26,4,3,belly); px(g,14,26,4,1,"#fff"); px(g,8,26,4,1,"#fff");
  px(g,9,28,3,1,"#8a9a6a"); px(g,15,28,3,1,"#8a9a6a");
  px(g,6,24,2,2,"#5a4a30"); px(g,18,24,2,2,"#5a4a30");
  // neck + long flat croc skull
  px(g,21,20,4,6,skin); px(g,21,20,1,6,deep);
  px(g,20,15+hb,8,11,skin); px(g,20,15+hb,8,2,lite); px(g,20,24+hb,8,2,dk);
  px(g,20,15+hb,2,11,deep);
  px(g,21,16+hb,6,2,lite); px(g,22,18+hb,2,2,dk);
  // gold croc eyes with slit + brow ridge
  px(g,21,17+hb,6,1,deep);
  g.fillStyle=gold; g.fillRect(22,18+hb,2,3); g.fillStyle="#111"; g.fillRect(22,19+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(22,18+hb,1,1);
  px(g,21,17+hb,3,1,dk); px(g,25,17+hb,2,1,dk);
  // LONG snout: flat + nostrils + full tooth row, GAPES on atk
  px(g,26,20+hb,6,4,lite); px(g,26,20+hb,6,1,"#fff"); px(g,27,20+hb,2,1,deep); px(g,30,20+hb,1,1,deep);
  if(!P.atk){
    px(g,26,23+hb,6,1,deep); px(g,27,21+hb,1,2,"#fff"); px(g,29,21+hb,1,2,"#fff"); px(g,31,21+hb,1,2,"#fff");
    px(g,27,23+hb,1,1,deep);
  }else{
    px(g,25,21+hb,7,5,deep); px(g,26,21+hb,1,3,"#fff"); px(g,28,21+hb,1,3,"#fff"); px(g,30,21+hb,1,3,"#fff");
    px(g,26,24+hb,6,2,"#7a2a2a"); px(g,27,24+hb,4,1,"#ff8a8a"); px(g,28,25+hb,1,2,"#7dff9b");
  }
  px(g,26,19+hb,2,1,skin); px(g,29,19+hb,1,1,dk);
};

/* ============ 4. YETI v8 — mountain shy apex ============ */
D.yeti = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const fur=(tint&&tint!=="#ffffff")?tint:"#dfe9f2";
  const dk=shade(fur,-52), shag=shade(fur,-22), lite="#ffffff", deep=shade(fur,-72);
  const skin="#9ab8cc", skinD="#5a7a8a", ice="#7fc4ff", iceL="#d8f4ff";
  aura(g,hb,"rgba(200,230,255,0.26)","rgba(255,255,255,0.12)");
  spark(g,[3,14,lite],[28,10,"#fff"],[26,33,ice]);
  // stompy legs + fur cuffs + ice claws + wraps
  px(g,9+A.lx,30+A.ld,5,5,shag); px(g,9+A.lx,30+A.ld,5,1,lite); px(g,9+A.lx,30+A.ld,1,5,"#fff");
  px(g,18+A.rx,30+A.rd,5,5,shag); px(g,18+A.rx,30+A.rd,5,1,lite);
  px(g,9+A.lx,33+A.ld,5,1,skin); px(g,18+A.rx,33+A.rd,5,1,skin);
  px(g,8+A.lx,34+A.ld,7,2,"#3a3a44"); px(g,17+A.rx,34+A.rd,7,2,"#3a3a44");
  px(g,8+A.lx,34+A.ld,7,1,lite); px(g,9+A.lx,34+A.ld,2,1,ice); px(g,20+A.rx,34+A.rd,2,1,ice);
  px(g,10+A.lx,32+A.ld,3,1,dk); px(g,19+A.rx,32+A.rd,3,1,dk);
  // torso: wide shoulders + taper + shag rows + snow + chest ice sigil
  px(g,6,15,20,7,fur); px(g,6,15,20,1,lite); px(g,6,15,20,1,"#fff"); px(g,6,20,20,2,dk);
  px(g,6,15,2,16,shag); px(g,24,15,2,16,dk); px(g,6,15,2,16,"#fff");
  px(g,9,21,14,10,fur); px(g,9,21,14,1,"#fff"); px(g,9,29,14,2,dk);
  px(g,9,21,2,10,shag); px(g,21,21,2,10,dk);
  px(g,10,16,2,10,lite); px(g,14,16,2,9,shade(fur,12)); px(g,18,16,2,10,lite); px(g,12,18,2,5,"#fff"); px(g,17,18,2,5,"#fff");
  px(g,13,23,6,4,skin); px(g,14,24,4,3,iceL); px(g,14,24,4,1,"#fff"); px(g,15,25,2,1,skinD);
  px(g,13,23,6,1,ice); // sigil top glint
  // arms: separated + shag + heavy fists + ice claws
  px(g,5,16,1,13,dk); px(g,26,16,1,13,dk);
  px(g,1+A.lax,16+A.la,4,12,shag); px(g,1+A.lax,16+A.la,4,2,lite); px(g,1+A.lax,16+A.la,1,12,"#fff");
  px(g,27+A.rax,16+A.ra,4,12,shag); px(g,27+A.rax,16+A.ra,4,2,lite);
  px(g,1+A.lax,27+A.la,5,3,lite); px(g,26+A.rax,27+A.ra,5,3,lite);
  px(g,1+A.lax,27+A.la,5,1,"#fff");
  px(g,1+A.lax,30+A.la,1,2,skinD); px(g,3+A.lax,30+A.la,1,2,"#fff"); px(g,27+A.rax,30+A.ra,1,2,skinD); px(g,29+A.rax,30+A.ra,1,2,"#fff");
  // head: snowcap + shag sides + pale face + stern brow
  px(g,10+A.hx,3+hb,12,2,lite); px(g,10+A.hx,3+hb,12,1,"#fff");
  px(g,9+A.hx,4+hb,14,3,shag); px(g,9+A.hx,4+hb,14,1,lite);
  px(g,9+A.hx,4+hb,2,10,shag); px(g,21+A.hx,4+hb,2,10,dk);
  px(g,11+A.hx,5+hb,10,9,fur); px(g,11+A.hx,5+hb,10,1,"#fff");
  px(g,11+A.hx,7+hb,10,3,dk); px(g,11+A.hx,7+hb,10,1,skinD);
  g.fillStyle="#0a1a24"; g.fillRect(12+A.hx,8+hb,3,4); g.fillRect(17+A.hx,8+hb,3,4);
  g.fillStyle=ice; g.fillRect(13+A.hx,9+hb,2,2); g.fillRect(18+A.hx,9+hb,2,2);
  g.fillStyle="#fff"; g.fillRect(13+A.hx,9+hb,1,1); g.fillRect(18+A.hx,9+hb,1,1);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,8+hb,3,1); g.fillRect(17+A.hx,8+hb,3,1);
  px(g,13+A.hx,12+hb,6,2,skin); px(g,15+A.hx,13+hb,2,1,skinD);
  px(g,10+A.hx,5+hb,2,2,"#fff"); px(g,20+A.hx,5+hb,2,2,"#fff"); // snow flecks
  // fanged jaw shuts, GAPES on atk + breath mist
  if(!P.atk){ px(g,12+A.hx,13+hb,8,3,"#3a2a34"); px(g,13+A.hx,13+hb,2,3,"#fff"); px(g,17+A.hx,13+hb,2,3,"#fff"); px(g,15+A.hx,14+hb,2,1,"#ffb0a0"); }
  else{ px(g,11+A.hx,13+hb,10,5,"#2a1a24"); px(g,12+A.hx,13+hb,2,4,"#fff"); px(g,18+A.hx,13+hb,2,4,"#fff"); px(g,15+A.hx,13+hb,1,4,"#fff"); px(g,14+A.hx,16+hb,4,1,"#ff8a8a"); px(g,8+A.hx,14+hb,2,2,iceL); px(g,22+A.hx,14+hb,2,2,iceL); }
  px(g,8+A.hx,13+hb,4,2,dk); px(g,20+A.hx,13+hb,4,2,dk);
};

/* ============ 5. YUKI-ONNA v9 — human snow woman ============ */
D.yuki_onna = (g,tint,ph)=>{
  // ICE-MOTH SPIRIT: reed-tall and floating — white hood-head with a
  // ringed ice horn leaning viewer-left, gold eyes with messenger-style
  // lashed lids + blush, slender pale arms, a rust-red obi, and a tapering periwinkle skirt with
  // a snowflake sigil, drifting on a bank of mist. atk = snow burst
  // flung wide from her sleeves.
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const robe=(tint&&tint!=="#ffffff")?tint:"#eef3fb";
  const dk=shade(robe,-30), deep=shade(robe,-62), lite="#ffffff";
  const skirtT="#ccd6f2", skirtM="#a9b6e6", skirtB="#8b8fd0", skirtD="#5f5fae";
  const ice="#a8dcf0", iceD="#3a6ac0", iceL="#e2f4ff";
  const mask="#4a3a5e", gold="#ffd93d", pupil="#1a1a22";
  const obi="#b8443c", obiL="#e08a7a", obiD="#7a2a24";
  const skin="#f6f2fa", skinD="#c9c2dc";
  const cloud="#d8ecff", cloudD="#9fc4e8";
  aura(g,hb,"rgba(180,220,255,0.26)","rgba(180,220,255,0.12)");
  spark(g,[3,14,iceL],[28,10,"#fff"],[26,33,iceL]);
  const fl=Sg(P,0,1);
  const orb=P.moving?(P.f&3):(P.idle?1:0);
  if(orb!==2) px(g,2+orb,6,1,1,iceL);
  if(orb!==0) px(g,29-orb,12,1,1,"#fff");
  if(orb===1||orb===3) px(g,4,28,1,1,iceL);
  // mist bank she floats on (stays grounded while she bobs)
  px(g,9,35,14,2,cloud); px(g,7,36,18,2,cloud);
  px(g,9,35,14,1,lite); px(g,7,36,18,1,"#f2f9ff");
  px(g,8,36,2,1,cloudD); px(g,22,36,2,1,cloudD);
  px(g,10,38,12,1,cloudD);
  // long tapering snow-kimono skirt: pale crown → periwinkle → deep point
  px(g,11+fl,19+hb,10,3,skirtT);
  px(g,12+fl,22+hb,8,3,skirtT);
  px(g,12+fl,25+hb,7,3,skirtM);
  px(g,13+fl,28+hb,6,3,skirtM);
  px(g,13+fl,31+hb,5,2,skirtB);
  px(g,14+fl,33+hb,3,1,skirtD);
  px(g,15+fl,34+hb,1,1,skirtD);
  // skirt side shade + center light
  px(g,11+fl,19+hb,1,3,skirtM); px(g,20+fl,19+hb,1,3,skirtM);
  px(g,12+fl,22+hb,1,6,skirtM); px(g,19+fl,22+hb,1,6,skirtB);
  px(g,12+fl,25+hb,1,3,skirtB); px(g,18+fl,25+hb,1,3,skirtB);
  px(g,13+fl,28+hb,1,6,skirtD); px(g,18+fl,28+hb,1,3,skirtD);
  px(g,15+fl,19+hb,2,12,"rgba(255,255,255,0.5)");
  // snowflake sigil low on the skirt + scattered ice dots
  px(g,15+fl,27+hb,1,5,iceL); px(g,13+fl,29+hb,5,1,iceL);
  px(g,15+fl,29+hb,1,1,"#fff"); px(g,14+fl,28+hb,1,1,iceD); px(g,16+fl,30+hb,1,1,iceD);
  px(g,12+fl,24+hb,1,1,iceL); px(g,18+fl,25+hb,1,1,iceL); px(g,14+fl,31+hb,1,1,"#fff");
  // rust-red obi band at the waist
  px(g,11,16+hb,10,3,obi); px(g,11,16+hb,10,1,obiL); px(g,11,18+hb,10,1,obiD);
  px(g,15,16+hb,2,3,obiD); px(g,15,16+hb,2,1,obiL);
  // torso: white, narrow, collar V of skin at the throat
  px(g,11,11+hb,10,5,robe); px(g,11,11+hb,10,1,lite);
  px(g,11,11+hb,2,5,dk); px(g,19,11+hb,2,5,deep);
  px(g,14,11+hb,4,2,skin); px(g,13,11+hb,1,3,lite); px(g,18,11+hb,1,3,lite);
  px(g,14,11+hb,1,2,skinD);
  if(P.atk){ // snow burst flung wide from her sleeves
    px(g,4+fl,12+hb,2,2,"#fff"); px(g,3+fl,14+hb,1,1,iceL);
    px(g,26-fl,12+hb,2,2,"#fff"); px(g,28-fl,14+hb,1,1,iceL);
  }
  // arms: slender pale limbs — viewer-right hand raised to her cheek,
  // viewer-left one long line down to a small hand (limbs read white
  // like the rest of her, hands a touch warmer)
  px(g,10+fl,10+hb,1,14,robe);
  px(g,10+fl,24+hb,2,2,skin); px(g,10+fl,24+hb,1,1,lite);
  px(g,20-fl,10+hb,1,4,robe);
  px(g,19-fl,8+hb,2,2,skin); px(g,19-fl,8+hb,1,1,lite);
  // HEAD: white hood-mass, rounded
  px(g,14+A.hx,3+hb,4,2,lite);
  px(g,13+A.hx,5+hb,6,1,robe);
  px(g,12+A.hx,6+hb,8,4,robe);
  px(g,13+A.hx,5+hb,6,1,lite); px(g,19+A.hx,6+hb,1,4,dk);
  px(g,13+A.hx,10+hb,6,1,skin);
  px(g,13+A.hx,10+hb,1,1,skinD); px(g,18+A.hx,10+hb,1,1,skinD);
  // ringed ice horn leaning viewer-left
  px(g,15+A.hx,0+hb,1,1,iceL);
  px(g,14+A.hx,1+hb,2,1,ice);
  px(g,14+A.hx,2+hb,3,1,ice); px(g,14+A.hx,2+hb,1,1,iceD);
  px(g,13+A.hx,3+hb,4,1,ice); px(g,14+A.hx,3+hb,2,1,iceD);
  px(g,13+A.hx,4+hb,4,1,robe);
  // messenger-style face on pale spirit skin: slim plum brows, dark lash
  // lines, gold irises with slit pupils + glints, peach blush, tiny nose,
  // soft lips (atk = open wail)
  const blush="#f0a090", lip="#c06060";
  px(g,13+A.hx,7+hb,2,1,mask); px(g,17+A.hx,7+hb,2,1,mask);
  px(g,13+A.hx,8+hb,1,1,pupil); px(g,18+A.hx,8+hb,1,1,pupil);
  px(g,14+A.hx,8+hb,1,1,gold); px(g,17+A.hx,8+hb,1,1,gold);
  px(g,13+A.hx,9+hb,2,1,gold); px(g,17+A.hx,9+hb,2,1,gold);
  px(g,14+A.hx,9+hb,1,1,pupil); px(g,17+A.hx,9+hb,1,1,pupil);
  px(g,13+A.hx,9+hb,1,1,"#fff"); px(g,18+A.hx,9+hb,1,1,"#fff");
  px(g,13+A.hx,10+hb,1,1,gold); px(g,18+A.hx,10+hb,1,1,gold);
  px(g,12+A.hx,9+hb,1,1,blush); px(g,19+A.hx,9+hb,1,1,blush);
  px(g,16+A.hx,9+hb,1,1,skinD);
  if(!P.atk){ px(g,15+A.hx,10+hb,2,1,lip); }
  else{ px(g,15+A.hx,10+hb,2,1,"#0a0a12"); px(g,15+A.hx,10+hb,1,1,"#7a2a3a"); }
};

/* ============ 6. HELL BEAST — pit brute ============ */
D.hell_beast = (g,tint,ph)=>{
  const P=P_of(ph), Q=Q_of(P), hb=Hb_of(P);
  const skin="#8a1a1a", dk="#2e0606", lite="#c94a4a", ember="#ff5a1a", emberL="#ffd93d", bone="#e8e0d0";
  aura(g,hb,"rgba(255,90,26,0.26)","rgba(255,90,26,0.12)");
  spark(g,[3,18,ember],[28,10,"#fff"],[26,33,emberL]);
  const sw=Sg(P,0,1);
  // barbed tail + ember club
  px(g,1+sw,21,4,4,dk); px(g,1+sw,21,1,4,lite); px(g,0+sw,19,3,3,dk); px(g,0+sw,19,3,1,ember);
  px(g,2+sw,22,2,2,ember); px(g,2+sw,22,1,1,emberL);
  // 4 pillar legs + black hooves + ember fetlocks, trot
  px(g,7+Q.x1,30+Q.d1,3,6,dk); px(g,12+Q.x2,30+Q.d2,3,6,dk); px(g,17+Q.x1,30+Q.d1,3,6,dk); px(g,21+Q.x2,30+Q.d2,3,6,dk);
  px(g,7+Q.x1,30+Q.d1,1,6,lite); px(g,21+Q.x2,30+Q.d2,1,6,"#5a0a0a");
  px(g,8+Q.x1,31+Q.d1,2,2,ember); px(g,18+Q.x1,31+Q.d1,2,2,ember);
  px(g,6+Q.x1,35+Q.d1,5,2,"#0c0202"); px(g,11+Q.x2,35+Q.d2,5,2,"#0c0202"); px(g,16+Q.x1,35+Q.d1,5,2,"#0c0202"); px(g,21+Q.x2,35+Q.d2,5,2,"#0c0202");
  px(g,6+Q.x1,35+Q.d1,5,1,"#3a0a0a");
  // barrel body + armor plates + lava cracks + spine ridge
  px(g,4,22,21,9,skin); px(g,4,22,21,2,lite); px(g,4,29,21,2,dk);
  px(g,4,22,2,9,dk); px(g,23,22,2,9,dk);
  px(g,6,24,5,5,"#5a0a0a"); px(g,7,25,3,3,dk); px(g,13,24,5,5,"#5a0a0a"); px(g,20,24,4,3,"#5a0a0a");
  px(g,8,20,2,4,ember); px(g,8,20,2,1,emberL); px(g,13,19,2,5,ember); px(g,13,19,2,1,emberL); px(g,18,20,2,4,ember); px(g,23,20,2,3,dk);
  px(g,9,25,2,3,dk); px(g,15,25,2,3,dk);
  px(g,6,25,4,2,dk); px(g,14,26,4,1,ember); px(g,22,25,4,2,dk);
  // neck + horned head
  px(g,20,18,4,6,skin); px(g,20,18,1,6,dk);
  px(g,20,11+hb,10,13,skin); px(g,20,11+hb,10,2,lite); px(g,20,22+hb,10,2,dk);
  px(g,20,11+hb,2,13,dk); px(g,28,11+hb,2,13,dk);
  px(g,21,12+hb,8,1,"#ff8a7a");
  // twin bone horns with ember tips
  g.fillStyle=bone; g.beginPath(); g.moveTo(22,12+hb); g.lineTo(17,5+hb); g.lineTo(23,10+hb); g.fill();
  g.beginPath(); g.moveTo(28,12+hb); g.lineTo(31,5+hb); g.lineTo(28,10+hb); g.fill();
  px(g,17,5+hb,2,2,ember); px(g,17,5+hb,1,1,emberL); px(g,30,5+hb,2,2,ember); px(g,30,5+hb,1,1,emberL);
  px(g,22,10+hb,2,2,bone); px(g,27,10+hb,2,2,bone);
  // ember eyes + brow
  px(g,21,14+hb,8,1,dk);
  g.fillStyle=emberL; g.fillRect(22,15+hb,3,3); g.fillStyle="#111"; g.fillRect(23,16+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(22,15+hb,1,1);
  g.fillStyle=emberL; g.fillRect(26,15+hb,2,3); g.fillStyle="#111"; g.fillRect(26,16+hb,1,2);
  // fanged maw: shut, GAPES + drool on atk
  if(!P.atk){ px(g,24,20+hb,6,2,"#2a0408"); px(g,25,20+hb,1,2,"#fff"); px(g,28,20+hb,1,2,"#fff"); px(g,26,21+hb,2,1,"#ff5a1a"); }
  else{ px(g,23,19+hb,7,5,"#2a0408"); px(g,24,19+hb,1,3,"#fff"); px(g,26,19+hb,1,3,"#fff"); px(g,28,19+hb,1,3,"#fff"); px(g,24,22+hb,6,2,"#ff5a1a"); px(g,25,23+hb,2,1,emberL); px(g,26,24+hb,1,2,ember); }
  px(g,23,19+hb,1,2,ember); px(g,29,19+hb,1,2,ember);
};

/* ============ 7. GRAVEWING — shroud grave bat ============ */
D.gravewing = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const WA=Flap(P)*0.9;
  const skin=(tint&&tint!=="#ffffff")?tint:"#9a9080";
  const dk=shade(skin,-42), deep=shade(skin,-68), lite=shade(skin,32);
  const shroud="#4a443c", shroudL="#7a736a", bone="#e8e0d0", bell="#c9a227", glow="#7a2bff";
  aura(g,hb,"rgba(140,130,110,0.24)","rgba(122,43,255,0.10)");
  spark(g,[3,10,bone],[28,6,"#fff"],[26,33,bell]);
  // tattered shroud wings FLAP about shoulders
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?11:21,20); g.rotate(s<0?WA:-WA); g.translate(s<0?-11:-21,-20);
    g.fillStyle=shroud; g.beginPath();
    if(s<0){ g.moveTo(11,20); g.lineTo(0,7); g.lineTo(2,13); g.lineTo(5,11); g.lineTo(7,18); g.lineTo(4,19); }
    else { g.moveTo(21,20); g.lineTo(32,7); g.lineTo(30,13); g.lineTo(27,11); g.lineTo(25,18); g.lineTo(28,19); }
    g.fill();
    px(g,s<0?2:26,10,4,5,shroud); px(g,s<0?2:26,10,4,1,shroudL);
    px(g,s<0?3:25,12,3,2,bone); px(g,s<0?3:26,16,2,2,deep); // shroud patch + stitch
    px(g,s<0?1:28,8,2,2,bone); px(g,s<0?1:28,8,1,1,"#fff");
    px(g,s<0?4:26,14,2,1,deep); // tear
    g.restore();
  }
  // dangling clawed feet
  px(g,12,28,2,5,dk); px(g,18,28,2,5,dk);
  px(g,12,32,2,2,deep); px(g,18,32,2,2,deep); px(g,12,32,2,1,bone);
  // body: burial shroud + folds + grave dirt + stitches
  px(g,11,18,10,11,skin); px(g,11,18,10,1,lite); px(g,11,27,10,2,dk);
  px(g,11,18,2,11,deep); px(g,19,18,2,11,deep);
  px(g,12,19,8,3,bone); px(g,13,20,6,1,"#fff");
  px(g,13,22,2,4,deep); px(g,17,22,2,4,deep);
  px(g,12,24,3,1,deep); px(g,17,24,3,1,deep); px(g,14,25,1,1,bone);
  px(g,12,26,2,2,"#5a4f40"); px(g,18,26,2,2,"#5a4f40"); // grave dirt
  // neck bell + chain
  px(g,13,18,6,2,"#3a352e"); px(g,14,19,4,1,bone);
  px(g,15,20,2,3,bell); px(g,15,20,2,1,"#fff2b0"); px(g,15,23,3,2,glow); px(g,16,23,1,1,"#fff");
  // skull face: white mask + hollow violet eyes + slit nose + stitched mouth
  px(g,11,8,10,11,bone); px(g,11,8,10,1,"#fff"); px(g,11,17,10,2,"#b8b0a0");
  px(g,11,8,1,11,"#8a8078"); px(g,20,8,1,11,"#8a8078");
  g.fillStyle="#1a1a1f"; g.fillRect(13,11,2,4); g.fillRect(17,11,2,4);
  g.fillStyle=glow; g.fillRect(13,11,1,1); g.fillRect(17,11,1,1);
  g.fillStyle="#fff"; g.fillRect(13,11,1,1);
  if(P.atk){ g.fillStyle="#fff"; g.fillRect(13,12,2,1); g.fillRect(17,12,2,1); }
  px(g,15,13,2,3,"#8a8078"); px(g,15,15,2,1,deep);
  if(!P.atk){ px(g,14,16,4,1,"#1a1a1f"); px(g,15,16,1,1,deep); }
  else{ px(g,13,16,6,2,"#1a1a1f"); px(g,14,16,1,2,"#fff"); px(g,17,16,1,2,"#fff"); }
};

/* ============ 8. SOOT BAT — chimney bat ============ */
D.soot_bat = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const WA=Flap(P)*0.9;
  const skin=(tint&&tint!=="#ffffff")?tint:"#3a3230";
  const dk=shade(skin,-26), deep="#141112", lite=shade(skin,42), ash="#6a6560";
  const ember="#ff7a2a", emberL="#ffd93d", eye="#ff3b3b";
  aura(g,hb,"rgba(80,70,70,0.30)","rgba(255,122,42,0.12)");
  spark(g,[3,10,ember],[28,6,"#fff"],[26,33,ash]);
  // soot puffs trail while moving
  if(P.moving&&(P.f&1)){ px(g,2,26,2,2,ash); px(g,29,27,1,2,ash); }
  // wings beat about shoulders, ember holes glow
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?12:20,20); g.rotate(s<0?WA:-WA); g.translate(s<0?-12:-20,-20);
    g.fillStyle=dk; g.beginPath();
    if(s<0){ g.moveTo(12,20); g.lineTo(0,6); g.lineTo(3,14); g.lineTo(6,12); g.lineTo(9,19); }
    else { g.moveTo(20,20); g.lineTo(32,6); g.lineTo(29,14); g.lineTo(26,12); g.lineTo(23,19); }
    g.fill();
    px(g,s<0?4:26,10,2,2,ember); px(g,s<0?4:26,10,2,1,emberL);
    px(g,s<0?6:24,14,1,1,emberL);
    if(P.atk){ px(g,s<0?3:27,9,2,2,emberL); px(g,s<0?3:27,9,1,1,"#fff"); }
    px(g,s<0?1:29,6,2,3,dk); px(g,s<0?1:29,6,2,1,lite);
    g.restore();
  }
  // dangling feet with claws
  px(g,12,28,2,4,deep); px(g,18,28,2,4,deep);
  px(g,12,31,2,2,ash); px(g,18,31,2,2,ash); px(g,12,31,1,1,lite);
  // body: sooty + pale ashy belly + soot texture
  px(g,11,18,10,11,skin); px(g,11,18,10,1,lite); px(g,11,27,10,2,deep);
  px(g,11,18,2,11,deep); px(g,19,18,2,11,deep);
  px(g,13,20,6,6,"#5a4a42"); px(g,13,20,6,1,ash);
  px(g,13,22,2,2,deep); px(g,17,24,2,2,deep); px(g,14,25,2,1,ash);
  // big soot ears with ash inner
  px(g,10,8,4,8,skin); px(g,10,8,4,1,lite); px(g,11,9,2,5,ash);
  px(g,18,8,4,8,skin); px(g,18,8,4,1,lite); px(g,19,9,2,5,ash);
  px(g,11,9,2,1,deep); px(g,19,9,2,1,deep);
  // red eyes + glint
  g.fillStyle=eye; g.fillRect(13,14,3,3); g.fillRect(17,14,2,3);
  g.fillStyle="#111"; g.fillRect(14,15,1,2); g.fillStyle="#fff"; g.fillRect(13,14,1,1);
  // fanged snout: shut, GAPES on atk
  if(!P.atk){ px(g,13,18,6,3,"#241e1a"); px(g,14,18,1,2,"#fff"); px(g,17,18,1,2,"#fff"); px(g,15,19,2,1,ember); }
  else{ px(g,12,18,8,4,"#241e1a"); px(g,13,18,1,3,"#fff"); px(g,16,18,1,3,"#fff"); px(g,18,18,1,3,"#fff"); px(g,14,20,4,1,ember); px(g,10,19,2,1,ember); px(g,20,19,2,1,ember); }
  px(g,13,13,2,1,deep); px(g,17,13,2,1,deep);
};

/* ============ 9. GLASSWING (Volcanic Glasswing) — stained-glass wasp ============ */
D.glasswing = (g,tint,ph)=>{
  const P=P_of(ph), hb=Hb_of(P);
  const WA=Flap(P)*0.9;
  const skin=(tint&&tint!=="#ffffff")?tint:"#4a3a5a";
  const dk=shade(skin,-40), deep="#181222", lite=shade(skin,36);
  const glass="rgba(176,166,255,0.85)", lead="#2a2438", ember="#ff7a2a", emberL="#ffd93d", gold="#ffe14d";
  aura(g,hb,"rgba(176,166,255,0.22)","rgba(255,122,42,0.12)");
  spark(g,[3,8,"#d0c8ff"],[28,6,"#fff"],[26,33,ember]);
  // glass wings with lead frame, flap
  for(const s of [-1,1]){
    g.save(); g.translate(s<0?12:20,20); g.rotate(s<0?WA:-WA); g.translate(s<0?-12:-20,-20);
    g.fillStyle=glass; g.beginPath();
    if(s<0){ g.moveTo(12,20); g.lineTo(1,5); g.lineTo(5,13); g.lineTo(9,11); }
    else { g.moveTo(20,20); g.lineTo(31,5); g.lineTo(27,13); g.lineTo(23,11); }
    g.fill();
    // lead veins + prism glints + bright outer edge
    px(g,s<0?3:26,8,2,5,lead); px(g,s<0?5:24,11,3,1,lead);
    px(g,s<0?1:29,5,2,2,"#fff"); px(g,s<0?1:29,7,2,4,"#d0c8ff");
    px(g,s<0?3:27,7,2,2,"#fff"); px(g,s<0?6:24,9,1,1,"#7ff3ff");
    px(g,s<0?2:28,10,1,3,"rgba(255,255,255,0.7)");
    if(P.atk){ px(g,s<0?2:28,6,1,2,"#fff"); }
    g.restore();
  }
  // stinger tail with ember venom, curls on atk
  const curl=P.atk?-2:0;
  px(g,22,24+curl,3,6,dk); px(g,22,24+curl,3,1,lite); px(g,23,29+curl,1,3,emberL); px(g,23,29+curl,1,1,"#fff");
  px(g,21,25+curl,1,3,dk);
  // dangling legs
  px(g,12,28,2,4,dk); px(g,18,28,2,4,dk);
  px(g,12,31,2,1,ember); px(g,18,31,2,1,ember);
  // body: ember thorax + lava core + bands + fuzz
  px(g,11,18,10,11,skin); px(g,11,18,10,1,lite); px(g,11,27,10,2,deep);
  px(g,11,18,2,11,deep); px(g,19,18,2,11,deep);
  px(g,13,20,6,6,ember); px(g,14,21,4,3,emberL); px(g,15,22,2,1,"#fff");
  px(g,13,20,6,1,"#fff2b0");
  px(g,11,24,10,1,deep); px(g,11,26,10,1,deep);
  px(g,12,19,1,3,lite); px(g,19,19,1,3,lite);
  // head + antennae + gold eyes
  px(g,11,10,10,9,skin); px(g,11,10,10,1,lite); px(g,11,17,10,2,dk);
  px(g,12,6,2,5,deep); px(g,18,6,2,5,deep); px(g,12,6,2,1,ember); px(g,18,6,2,1,ember);
  g.fillStyle=gold; g.fillRect(13,13,3,3); g.fillRect(17,13,2,3);
  g.fillStyle="#111"; g.fillRect(14,14,1,2); g.fillStyle="#fff"; g.fillRect(13,13,1,1);
  px(g,13,12,3,1,deep); px(g,17,12,2,1,deep);
  px(g,14,17,4,1,deep); px(g,15,17,1,1,"#fff");
};
D.volcanic_glasswing = D.glasswing;

/* ============ 10. SKIN THIEF — stitched face-thief ============ */
D.skin_thief = (g,tint,ph)=>{
  const P=P_of(ph), A=A_of(P), hb=Hb_of(P);
  const skin=(tint&&tint!=="#ffffff")?tint:"#c08a8a";
  const dk=shade(skin,-42), deep="#3a1e1e", lite=shade(skin,30), patch="#e8c9b8", patch2="#8a5a5a";
  const stitch="#5a1a1a", bone="#e8e0d0", blood="#c93b3b";
  aura(g,hb,"rgba(200,140,140,0.24)","rgba(200,140,140,0.10)");
  spark(g,[3,14,lite],[28,10,"#fff"],[26,33,bone]);
  // bare feet + ankle wraps
  px(g,11+A.lx,30+A.ld,4,6,dk); px(g,17+A.rx,30+A.rd,4,6,dk);
  px(g,11+A.lx,32+A.ld,4,2,patch2); px(g,17+A.rx,32+A.rd,4,2,patch2);
  px(g,10+A.lx,35+A.ld,6,2,deep); px(g,16+A.rx,35+A.rd,6,2,deep);
  px(g,10+A.lx,35+A.ld,6,1,lite);
  // skin coat: long patched coat + buttons + stolen trinkets (ear + fingers)
  px(g,9,19,14,13,skin); px(g,9,19,14,1,lite); px(g,9,30,14,2,dk);
  px(g,9,19,3,13,patch2); px(g,20,19,3,13,deep);
  px(g,11,21,4,4,patch); px(g,17,24,4,4,patch); px(g,12,22,2,3,stitch); px(g,18,25,2,3,stitch);
  px(g,11,21,4,1,"#fff"); px(g,17,24,4,1,"#fff");
  px(g,15,20,2,2,bone); px(g,15,23,2,2,deep); px(g,15,26,2,2,bone); // coat buttons
  px(g,9,28,14,2,dk); px(g,10,28,2,1,stitch); px(g,14,28,2,1,stitch);
  px(g,22,22,3,3,patch); px(g,23,23,1,2,blood); // trophy ear sewn on coat
  // LEFT arm + sack of faces (lumpy + tie)
  px(g,4+A.lax,20+A.la,3,8,patch); px(g,4+A.lax,20+A.la,1,8,lite);
  px(g,3+A.lax,26+A.la,5,6,skin); px(g,3+A.lax,26+A.la,5,1,lite); px(g,3+A.lax,30+A.la,5,1,dk);
  px(g,4+A.lax,27+A.la,3,2,stitch); px(g,5+A.lax,29+A.la,2,1,bone);
  // RIGHT arm raises BONE KNIFE (longer + blood on atk)
  const up=P.atk?-4:0;
  px(g,25+A.rax,20+A.ra+up,3,8,skin); px(g,25+A.rax,20+A.ra+up,1,8,lite);
  px(g,25+A.rax,26+A.ra+up,3,3,skin);
  px(g,27+A.rax,25+A.ra+up,2,8,bone); px(g,27+A.rax,25+A.ra+up,1,8,"#fff");
  px(g,27+A.rax,31+A.ra+up,2,1,"#8a7a6a");
  px(g,27+A.rax,26+A.ra+up,2,1,blood);
  if(P.atk){ px(g,27+A.rax,23+A.ra+up,2,2,blood); px(g,29+A.rax,24+A.ra+up,1,2,blood); }
  // neck + patchwork face: two-tone + stitches + mismatched eyes
  px(g,13+A.hx,15+hb,6,4,dk);
  px(g,10+A.hx,7+hb,12,12,skin); px(g,10+A.hx,7+hb,12,1,lite); px(g,10+A.hx,17+hb,12,2,dk);
  px(g,11+A.hx,8+hb,5,5,patch); px(g,11+A.hx,8+hb,5,1,"#fff"); // pale graft left
  px(g,16+A.hx,11+hb,5,4,patch2); // dark graft right
  px(g,13+A.hx,10+hb,1,8,stitch); px(g,14+A.hx,12+hb,2,1,stitch); px(g,18+A.hx,12+hb,1,5,stitch);
  px(g,16+A.hx,13+hb,2,1,stitch);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,11+hb,3,3); g.fillStyle="#111"; g.fillRect(13+A.hx,12+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,11+hb,1,1);
  g.fillStyle="#d9f4ff"; g.fillRect(18+A.hx,13+hb,2,2); g.fillStyle="#111"; g.fillRect(18+A.hx,13+hb,1,2);
  // thief hood + stolen gold earring
  px(g,9+A.hx,4+hb,14,4,deep); px(g,9+A.hx,4+hb,14,1,patch2);
  px(g,9+A.hx,4+hb,3,8,deep); px(g,20+A.hx,4+hb,3,8,deep);
  px(g,21+A.hx,12+hb,2,3,"#ffd93d"); px(g,21+A.hx,12+hb,1,1,"#fff");
  // grin: stitched shut, OPENS on atk with teeth
  if(!P.atk){ px(g,13+A.hx,16+hb,6,1,deep); px(g,14+A.hx,16+hb,1,2,"#fff"); px(g,16+A.hx,16+hb,1,1,stitch); }
  else{ px(g,12+A.hx,15+hb,8,3,deep); px(g,13+A.hx,15+hb,1,3,"#fff"); px(g,15+A.hx,15+hb,1,3,"#fff"); px(g,17+A.hx,15+hb,1,3,"#fff"); px(g,13+A.hx,17+hb,6,1,blood); }
};

const prev = window.Sprites.actor;
const cache = new Map();
try{ (window.__spriteCacheResets=window.__spriteCacheResets||[]).push(()=>cache.clear()); }catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if(D[kind]){
    gen=(gen==="male"||gen==="female")?gen:"";
    let P=null,bk="";
    try{ if(window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph); } else P=window.Anim.normP(null); } }catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck="TEN210|"+kind+"|"+(tint||"#fff")+"|"+gen+bk;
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
