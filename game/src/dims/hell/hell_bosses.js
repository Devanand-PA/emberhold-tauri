/* Hell warlords + legacy hell kinds — bespoke boss painters (loads AFTER hell_sprites.js).
 * Outermost wrapper: handles boss/legacy kinds, falls through to previous chain (wilds).
 * Each boss: full-canvas silhouette, unique headgear/weapon, family palette, NEVER villager hair.
 */
(function(){
"use strict";
function px(g,x,y,w,h,c){ g.fillStyle=c; g.fillRect(x,y,w,h); }
function shade(hex,amt){
  const n=parseInt(String(hex).slice(1),16); if(isNaN(n)) return hex;
  let r=(n>>16)+amt, gg=((n>>8)&255)+amt, b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r)); gg=Math.max(0,Math.min(255,gg)); b=Math.max(0,Math.min(255,b));
  return "#"+((r<<16)|(gg<<8)|b).toString(16).padStart(6,"0");
}
function cv(){ const c=document.createElement("canvas"); c.width=32*(window.__ACTOR_SS||2); c.height=40*(window.__ACTOR_SS||2); return c; }
const D = {};
// ============ ASH WARLORDS (inferno) ============
// ASH TYRANT v5 REALISM (goddess/peter bar: ash aura+shadow, basalt plate+ember core, slab pauldrons, ashfall crown, ember greatsword, ~95 rects)
D.ash_tyrant = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#4a3430", dk="#1e1412", lite="#8a7068";
  g.fillStyle="rgba(200,120,60,0.15)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(255,122,42,0.10)"; g.beginPath(); g.ellipse(16,24+hb,8,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,20,1,1,"#ff7a2a"); px(g,28,16,1,1,"#fff"); px(g,26,32,1,1,"#ff7a2a");
  px(g,9+A.lx,29+A.ld,5,7,dk); px(g,18+A.rx,29+A.rd,5,7,dk);
  px(g,9+A.lx,29+A.ld,1,7,lite); px(g,22+A.rx,29+A.rd,1,7,"#000");
  px(g,8+A.lx,35+A.ld,7,2,"#0a0808"); px(g,17+A.rx,35+A.rd,7,2,"#0a0808");
  // ash cape: dark panels, ember hem, fold shading
  px(g,5,15,4,17,"#2e2220"); px(g,23,15,4,17,"#2e2220");
  px(g,5,15,1,17,"#4a3a34"); px(g,26,15,1,17,"#140e0c");
  px(g,5,15,4,2,"#ff7a2a"); px(g,23,15,4,2,"#ff7a2a"); px(g,5,15,4,1,"#ffd93d"); px(g,23,15,4,1,"#ffd93d");
  px(g,6,30,2,2,"#ff7a2a"); px(g,24,30,2,2,"#ff7a2a");
  // torso: basalt plate, ember core furnace, gold rivets
  px(g,8,16,16,14,skin); px(g,8,16,16,2,lite); px(g,8,28,16,2,dk);
  px(g,8,16,2,14,dk); px(g,22,16,2,14,dk);
  px(g,12,20,8,8,"#0e0a08"); px(g,13,21,6,6,"#ff7a2a"); px(g,14,22,4,4,"#ffd93d"); px(g,15,23,2,2,"#fff");
  px(g,12,20,8,1,"#ff9d5a"); px(g,12,27,8,1,"#7a2a0a");
  for(let i=0;i<3;i++){ px(g,9,18+i*3,3,1,lite); px(g,20,19+i*3,3,1,dk); }
  px(g,9,17,2,2,"#c9a227"); px(g,21,17,2,2,"#c9a227");
  // slab pauldrons: wide basalt, ash top, ember cracks
  px(g,1+A.lax,11+A.la,9,7,dk); px(g,1+A.lax,11+A.la,9,2,lite);
  px(g,3+A.lax,9+A.la,5,3,lite); px(g,3+A.lax,9+A.la,5,1,"#fff");
  px(g,2+A.lax,14+A.la,3,3,"#ff7a2a"); px(g,3+A.lax,15+A.la,1,1,"#fff");
  px(g,22+A.rax,11+A.ra,9,7,dk); px(g,22+A.rax,11+A.ra,9,2,"#ff7a2a");
  px(g,24+A.rax,9+A.ra,5,3,lite); px(g,25+A.rax,10+A.ra,3,1,"#ff7a2a");
  // left arm + ash bracer + fist
  px(g,2+A.lax,19+A.la,5,8,skin); px(g,2+A.lax,19+A.la,1,8,lite);
  px(g,2+A.lax,25+A.la,5,3,dk); px(g,2+A.lax,25+A.la,5,1,"#ff7a2a");
  px(g,2+A.lax,28+A.la,5,2,dk);
  // right arm + EMBER GREATSWORD (swings on atk)
  const sw=P.atk?-6:0;
  px(g,24+A.rax,19+A.ra+sw,4,8,skin); px(g,24+A.rax,25+A.ra+sw,4,2,dk);
  px(g,24+A.rax,13+A.ra+sw,3,15,"#8a8078"); px(g,24+A.rax,13+A.ra+sw,1,15,"#fff");
  px(g,24+A.rax,15+A.ra+sw,1,10,"#ff7a2a"); px(g,26+A.rax,15+A.ra+sw,1,8,"#5a4a42");
  px(g,22+A.rax,11+A.ra+sw,7,3,"#5a4a42"); px(g,22+A.rax,11+A.ra+sw,7,1,"#ffd93d");
  px(g,24+A.rax,26+A.ra+sw,3,3,"#ff7a2a"); px(g,25+A.rax,27+A.ra+sw,1,1,"#fff");
  // head: basalt helm-face, ember eyes, grim mouth
  px(g,10+A.hx,6+hb,12,11,skin); px(g,10+A.hx,6+hb,12,2,lite); px(g,10+A.hx,15+hb,12,2,dk);
  px(g,10+A.hx,6+hb,2,11,dk); px(g,20+A.hx,6+hb,2,11,dk);
  g.fillStyle="#ffd93d"; g.fillRect(12+A.hx,11+hb,3,3); g.fillRect(18+A.hx,11+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,12+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,11+hb,1,1);
  px(g,13+A.hx,15+hb,6,1,dk); px(g,14+A.hx,16+hb,4,1,"#ff7a2a");
  // ashfall crown: 5 basalt spikes, ember tips, gold roots
  for(let i=0;i<5;i++){ const cx=8+i*3+A.hx; px(g,cx,0+hb,3,7,"#5a4a42"); px(g,cx,0+hb,3,1,"#fff"); px(g,cx,0+hb,2,2,"#ff7a2a"); }
  px(g,9+A.hx,6+hb,14,1,"#c9a227");
};
// CINDER EMPEROR v5 REALISM (ember court: tall gold crown+red gems, orb + scepter, red cape w/ gold trim, ember cuirass, ~95 rects)
D.cinder_emperor = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#6a2a10", dk="#2a0e04", lite="#a05a2a";
  g.fillStyle="rgba(255,90,26,0.16)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(255,217,61,0.09)"; g.beginPath(); g.ellipse(16,24+hb,8,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,22,1,1,"#ff5a1a"); px(g,28,18,1,1,"#fff"); px(g,26,32,1,1,"#ff5a1a");
  px(g,10+A.lx,29+A.ld,4,7,dk); px(g,18+A.rx,29+A.rd,4,7,dk);
  px(g,10+A.lx,29+A.ld,1,7,lite); px(g,21+A.rx,29+A.rd,1,7,"#000");
  px(g,9+A.lx,35+A.ld,6,2,"#140802"); px(g,17+A.rx,35+A.rd,6,2,"#140802");
  // red cape: deep panels, gold top trim, fold shading, ember hem
  px(g,4,15,4,18,"#8a0a1a"); px(g,24,15,4,18,"#8a0a1a");
  px(g,4,15,1,18,"#c92a3a"); px(g,27,15,1,18,"#4a0410");
  px(g,4,15,4,2,"#ffd93d"); px(g,24,15,4,2,"#ffd93d"); px(g,4,15,4,1,"#fff2b0"); px(g,24,15,4,1,"#fff2b0");
  px(g,5,31,2,2,"#ff5a1a"); px(g,25,31,2,2,"#ff5a1a");
  // torso: ember skin + gold-banded cuirass + furnace gem
  px(g,8,17,16,13,skin); px(g,8,17,16,2,lite); px(g,8,28,16,2,dk);
  px(g,8,17,2,13,dk); px(g,22,17,2,13,dk);
  px(g,11,21,10,8,"#2a0e04"); px(g,12,22,8,6,"#ff5a1a"); px(g,13,23,6,4,"#ffd93d"); px(g,15,24,2,2,"#fff");
  for(let i=0;i<3;i++){ px(g,11,21+i*3,10,1,"#ffd93d"); px(g,11,21+i*3,10,1,"#fff2b0"); }
  // LEFT arm + EMBER ORB (blazes on atk)
  px(g,5+A.lax,19+A.la,3,7,skin); px(g,5+A.lax,19+A.la,1,7,lite);
  const bl=P.atk?1:0;
  px(g,4+A.lax,24+A.la-bl,6,6,"#ff7a2a"); px(g,4+A.lax,24+A.la-bl,6,1,"#ffd93d");
  px(g,5+A.lax,25+A.la-bl,4,4,"#ffd93d"); px(g,6+A.lax,26+A.la-bl,2,2,"#fff");
  px(g,4+A.lax,24+A.la-bl,6,1,"#fff2b0"); px(g,4+A.lax,29+A.la-bl,6,1,"#7a2a0a");
  // RIGHT arm + scepter (raises on atk)
  const up=P.atk?-5:0;
  px(g,24+A.rax,19+A.ra+up,3,8,skin);
  px(g,24+A.rax,11+A.ra+up,2,14,"#c9a227"); px(g,24+A.rax,11+A.ra+up,1,14,"#fff2b0");
  px(g,22+A.rax,6+A.ra+up,7,6,"#ffd93d"); px(g,22+A.rax,6+A.ra+up,7,1,"#fff");
  px(g,23+A.rax,8+A.ra+up,5,4,"#ff5a1a"); px(g,24+A.rax,9+A.ra+up,3,2,"#fff");
  // head + TALL GOLD CROWN with red gems
  px(g,10+A.hx,7+hb,12,10,skin); px(g,10+A.hx,7+hb,12,2,lite);
  px(g,10+A.hx,7+hb,2,10,dk); px(g,20+A.hx,7+hb,2,10,dk);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,11+hb,3,2); g.fillRect(18+A.hx,11+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,11+hb,1,2); g.fillRect(18+A.hx,11+hb,1,2);
  px(g,14+A.hx,15+hb,4,1,"#ffd93d");
  px(g,9+A.hx,0+hb,14,8,"#ffd93d"); px(g,9+A.hx,0+hb,14,1,"#fff2b0"); px(g,9+A.hx,7+hb,14,1,"#8a6a1a");
  px(g,9+A.hx,0+hb,2,8,"#c9a227"); px(g,21+A.hx,0+hb,2,8,"#c9a227");
  px(g,12+A.hx,2+hb,2,4,"#ff5a1a"); px(g,12+A.hx,2+hb,1,1,"#fff");
  px(g,15+A.hx,2+hb,2,4,"#c92a0a"); px(g,15+A.hx,2+hb,1,1,"#ff8a8a");
  px(g,18+A.hx,2+hb,2,4,"#ff5a1a"); px(g,18+A.hx,2+hb,1,1,"#fff");
};
// MAGMA MAULER v5 REALISM (lava construct: chimney crown+ember vents, magma chest, twin hammer fists, cracked basalt, ~95 rects)
D.magma_mauler = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#3a1a08", dk="#120803", lite="#8a4a1a";
  g.fillStyle="rgba(255,90,26,0.17)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(255,60,20,0.10)"; g.beginPath(); g.ellipse(16,25+hb,8,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,37,10,2.8,0,0,7); g.fill();
  px(g,3,24,1,1,"#ff5a1a"); px(g,28,18,1,1,"#fff"); px(g,25,33,1,1,"#ff5a1a");
  px(g,8+A.lx,28+A.ld,5,8,dk); px(g,19+A.rx,28+A.rd,5,8,dk);
  px(g,8+A.lx,28+A.ld,2,8,lite); px(g,22+A.rx,28+A.rd,2,8,"#000");
  px(g,7+A.lx,35+A.ld,7,2,"#000"); px(g,18+A.rx,35+A.rd,7,2,"#000");
  // torso: boxy basalt, magma core with crust bars, rivets
  px(g,6,14,20,15,skin); px(g,6,14,20,2,lite); px(g,6,27,20,2,dk);
  px(g,6,14,2,15,dk); px(g,24,14,2,15,dk);
  px(g,10,18,12,9,"#0e0502"); px(g,11,19,10,7,"#ff5a1a"); px(g,12,20,8,5,"#ffd93d"); px(g,15,21,2,3,"#fff");
  for(let i=0;i<3;i++) px(g,11,20+i*3,10,1,"#7a1f1f");
  px(g,7,15,3,2,"#c9a227"); px(g,22,15,3,2,"#c9a227");
  // twin HAMMER FISTS (slam on atk)
  const sm=P.atk?-5:0;
  px(g,1+A.lax,16+A.la+sm,5,9,skin); px(g,1+A.lax,16+A.la+sm,1,9,lite);
  px(g,0+A.lax,24+A.la+sm,8,6,dk); px(g,0+A.lax,24+A.la+sm,8,1,"#8a4a1a");
  px(g,1+A.lax,25+A.la+sm,6,2,"#ff5a1a"); px(g,2+A.lax,25+A.la+sm,2,1,"#fff");
  px(g,26+A.rax,16+A.ra+sm,5,9,skin); px(g,26+A.rax,16+A.ra+sm,1,9,lite);
  px(g,24+A.rax,24+A.ra+sm,8,6,dk); px(g,24+A.rax,24+A.ra+sm,8,1,"#8a4a1a");
  px(g,25+A.rax,25+A.ra+sm,6,2,"#ff5a1a"); px(g,28+A.rax,25+A.ra+sm,2,1,"#fff");
  // head + CHIMNEY CROWN with ember vents
  px(g,9,5+hb,14,11,skin); px(g,9,5+hb,14,2,lite); px(g,9,14+hb,14,2,dk);
  px(g,11,0+hb,4,6,dk); px(g,11,0+hb,4,1,lite); px(g,12,1+hb,2,4,"#ff5a1a"); px(g,12,1+hb,1,1,"#fff");
  px(g,17,0+hb,4,6,dk); px(g,17,0+hb,4,1,lite); px(g,18,1+hb,2,4,"#ff5a1a"); px(g,18,1+hb,1,1,"#fff");
  g.fillStyle="#ff3b3b"; g.fillRect(12,9+hb,3,3); g.fillRect(18,9+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13,10+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12,9+hb,1,1);
  px(g,12,14+hb,8,1,dk); px(g,13,15+hb,6,1,"#ff5a1a");
};
// SLAG COLOSSUS v5 REALISM (slab titan: offset slab shoulders, glowing seams, slab fists, basalt crown, ~95 rects)
D.slag_colossus = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#241a12", dk="#0a0603", lite="#5a4a34";
  g.fillStyle="rgba(255,106,26,0.15)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(255,217,61,0.08)"; g.beginPath(); g.ellipse(16,25+hb,8,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,37,10,2.8,0,0,7); g.fill();
  px(g,3,24,1,1,"#ff6a1a"); px(g,28,18,1,1,"#fff");
  px(g,7+A.lx,28+A.ld,6,8,dk); px(g,19+A.rx,28+A.rd,6,8,dk);
  px(g,7+A.lx,28+A.ld,2,8,lite); px(g,23+A.rx,28+A.rd,2,8,"#000");
  px(g,6+A.lx,35+A.ld,8,2,"#000"); px(g,18+A.rx,35+A.rd,8,2,"#000");
  // torso: wide basalt + glowing vertical seams + rivets
  px(g,5,13,22,16,skin); px(g,5,13,22,2,lite); px(g,5,27,22,2,dk);
  px(g,5,13,2,16,dk); px(g,25,13,2,16,dk);
  px(g,13,17,3,10,"#ff6a1a"); px(g,13,17,3,1,"#fff"); px(g,14,19,1,5,"#ffd93d");
  px(g,18,20,3,7,"#ff6a1a"); px(g,19,21,1,4,"#ffd93d");
  px(g,8,15,3,2,"#c9a227"); px(g,21,15,3,2,"#c9a227");
  for(let i=0;i<2;i++){ px(g,9,22+i*4,4,1,lite); px(g,20,21+i*4,3,1,dk); }
  // offset SLAB SHOULDERS + slab fists (slam on atk)
  px(g,0+A.lax,7+A.la,10,8,lite); px(g,0+A.lax,7+A.la,10,1,"#fff"); px(g,1+A.lax,9+A.la,8,2,"#ff6a1a");
  px(g,0+A.lax,7+A.la,2,8,"#8a7a5a"); px(g,8+A.lax,7+A.la,2,8,dk);
  px(g,22+A.rax,9+A.ra,10,8,lite); px(g,22+A.rax,9+A.ra,10,1,"#fff"); px(g,23+A.rax,11+A.ra,8,2,"#ff6a1a");
  px(g,22+A.rax,9+A.ra,2,8,dk); px(g,30+A.rax,9+A.ra,2,8,"#8a7a5a");
  const sm=P.atk?-5:0;
  px(g,1+A.lax,16+A.la+sm,6,9,skin); px(g,1+A.lax,16+A.la+sm,1,9,lite);
  px(g,0+A.lax,24+A.la+sm,8,5,dk); px(g,1+A.lax,25+A.la+sm,6,1,"#ff6a1a");
  px(g,25+A.rax,16+A.ra+sm,6,9,skin); px(g,25+A.rax,16+A.ra+sm,1,9,lite);
  px(g,24+A.rax,24+A.ra+sm,8,5,dk); px(g,25+A.rax,25+A.ra+sm,6,1,"#ff6a1a");
  // head: heavy basalt + amber eyes + slab crown horns
  px(g,10+A.hx,3+hb,12,11,skin); px(g,10+A.hx,3+hb,12,2,lite); px(g,10+A.hx,12+hb,12,2,dk);
  g.fillStyle="#ffd93d"; g.fillRect(12+A.hx,7+hb,3,3); g.fillRect(18+A.hx,7+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,8+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,7+hb,1,1);
  px(g,13+A.hx,12+hb,6,1,dk);
  px(g,7+A.hx,0+hb,4,5,"#5a4a34"); px(g,7+A.hx,0+hb,1,5,"#fff");
  px(g,21+A.hx,0+hb,4,5,"#5a4a34"); px(g,21+A.hx,0+hb,1,5,"#fff");
};
// CHAR KING v5 REALISM (blackened king: charred crown+red band, black greatsword w/ red fuller, furnace core, ~95 rects)
D.char_king = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#1e1410", dk="#000000", lite="#4a3c30";
  g.fillStyle="rgba(255,59,59,0.13)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(120,20,20,0.12)"; g.beginPath(); g.ellipse(16,25+hb,8,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,22,1,1,"#ff3b3b"); px(g,28,18,1,1,"#fff");
  px(g,9+A.lx,29+A.ld,5,7,dk); px(g,18+A.rx,29+A.rd,5,7,dk);
  px(g,8+A.lx,35+A.ld,7,2,"#000"); px(g,17+A.rx,35+A.rd,7,2,"#000");
  // tattered black cape
  px(g,4,15,4,18,"#0a0808"); px(g,24,15,4,18,"#0a0808");
  px(g,4,15,1,18,"#2a2a2a"); px(g,27,15,1,18,"#000");
  px(g,4,31,4,2,"#3a3a3a"); px(g,24,31,4,2,"#3a3a3a");
  // torso: charred plate, red seam core, gold clasp
  px(g,7,17,18,13,skin); px(g,7,17,18,2,lite); px(g,7,28,18,2,dk);
  px(g,7,17,2,13,dk); px(g,23,17,2,13,dk);
  px(g,11,21,10,7,"#0a0808"); px(g,12,22,8,2,"#ff3b3b"); px(g,12,24,8,2,"#7a1f1f"); px(g,13,22,2,1,"#fff");
  px(g,14,26,4,2,"#c9a227"); px(g,15,26,2,1,"#fff");
  // left arm + charred bracer
  px(g,3+A.lax,19+A.la,5,8,skin); px(g,3+A.lax,19+A.la,1,8,lite);
  px(g,3+A.lax,25+A.la,5,3,dk); px(g,3+A.lax,25+A.la,5,1,"#ff3b3b");
  px(g,3+A.lax,28+A.la,5,2,dk);
  // right arm + BLACK GREATSWORD (red fuller, gold guard)
  const sw=P.atk?-6:0;
  px(g,24+A.rax,19+A.ra+sw,4,8,skin);
  px(g,24+A.rax,12+A.ra+sw,3,15,"#0a0808"); px(g,24+A.rax,12+A.ra+sw,1,13,"#ff3b3b"); px(g,26+A.rax,13+A.ra+sw,1,12,"#3a3a3a");
  px(g,24+A.rax,12+A.ra+sw,1,2,"#fff");
  px(g,22+A.rax,10+A.ra+sw,7,3,"#ffd93d"); px(g,22+A.rax,10+A.ra+sw,7,1,"#fff2b0");
  px(g,24+A.rax,25+A.ra+sw,3,3,dk);
  // head + CHARRED CROWN (3 spikes, red band, ember tips)
  px(g,10+A.hx,6+hb,12,11,skin); px(g,10+A.hx,6+hb,12,2,lite); px(g,10+A.hx,15+hb,12,2,dk);
  g.fillStyle="#ff3b3b"; g.fillRect(12+A.hx,11+hb,3,3); g.fillRect(18+A.hx,11+hb,2,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,11+hb,1,1); g.fillRect(18+A.hx,11+hb,1,1);
  g.fillStyle="#111"; g.fillRect(13+A.hx,12+hb,1,2);
  px(g,13+A.hx,15+hb,6,1,dk);
  px(g,9+A.hx,1+hb,14,5,"#0a0808"); px(g,9+A.hx,1+hb,14,1,"#2a2a2a"); px(g,10+A.hx,5+hb,12,1,"#ff3b3b");
  for(let i=0;i<3;i++){ const cx=10+i*4+A.hx; px(g,cx,0+hb,3,4,"#4a3c30"); px(g,cx,0+hb,3,1,"#8a7a5a"); }
};
// GLOOM SOVEREIGN v5 REALISM (heavy plate+violet bands, slit visor w/ glow, greatblade, helm wings, ~95 rects)
D.gloom_sovereign = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#120a20", dk="#000000", lite="#3a2a5a";
  g.fillStyle="rgba(90,60,160,0.20)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(138,123,255,0.10)"; g.beginPath(); g.ellipse(16,25+hb,8,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,22,1,1,"#8a7bff"); px(g,28,18,1,1,"#fff");
  px(g,8+A.lx,28+A.ld,5,8,dk); px(g,19+A.rx,28+A.rd,5,8,dk);
  px(g,8+A.lx,28+A.ld,5,1,lite); px(g,19+A.rx,28+A.rd,5,1,lite);
  px(g,7+A.lx,35+A.ld,7,2,"#000"); px(g,18+A.rx,35+A.rd,7,2,"#000");
  // heavy plate + violet bands + rivets
  px(g,5,15,22,15,skin); px(g,5,15,22,2,lite); px(g,5,28,22,2,dk);
  px(g,5,15,2,15,dk); px(g,25,15,2,15,dk);
  px(g,8,19,16,3,"#8a7bff"); px(g,8,19,16,1,"#c9c2ff");
  px(g,9,23,14,3,"#2a1a44"); px(g,9,23,14,1,"#4a3a6a");
  px(g,7,16,3,3,lite); px(g,22,16,3,3,lite);
  // pauldrons + arms
  px(g,2+A.lax,14+A.la,6,9,lite); px(g,2+A.lax,14+A.la,6,1,"#8a7bff"); px(g,2+A.lax,14+A.la,1,9,"#fff");
  px(g,24+A.rax,14+A.ra,6,9,lite); px(g,24+A.rax,14+A.ra,6,1,"#8a7bff"); px(g,29+A.rax,14+A.ra,1,9,"#fff");
  px(g,2+A.lax,21+A.la,5,7,skin); px(g,25+A.rax,21+A.ra,5,7,skin);
  // GREATBLADE (sweeps on atk) + hilt
  const sw=P.atk?-6:0;
  px(g,1+A.lax,20+A.la+sw,2,14,"#0a0812"); px(g,1+A.lax,20+A.la+sw,1,14,"#8a7bff"); px(g,1+A.lax,20+A.la+sw,1,2,"#fff");
  px(g,0+A.lax,18+A.la+sw,4,3,"#8a7bff"); px(g,0+A.lax,18+A.la+sw,4,1,"#fff");
  px(g,2+A.lax,21+A.la+sw,3,3,"#c9a227");
  // helm: slit visor glow, wings, crest
  px(g,9,5+hb,14,12,skin); px(g,9,5+hb,14,2,lite); px(g,9,15+hb,14,2,dk);
  px(g,10,8+hb,12,4,"#000"); g.fillStyle="#8a7bff"; g.fillRect(11,9+hb,10,1); g.fillStyle="#fff"; g.fillRect(12,9+hb,2,1);
  px(g,7,1+hb,5,6,lite); px(g,7,1+hb,5,1,"#fff"); px(g,7,1+hb,1,6,"#8a7bff");
  px(g,20,1+hb,5,6,lite); px(g,20,1+hb,5,1,"#fff"); px(g,24,1+hb,1,6,"#8a7bff");
  px(g,14,0+hb,4,3,"#8a7bff"); px(g,15,1+hb,2,1,"#fff");
};
// RIFT EATER v5 REALISM (serpent maw: teeth ring, rift tongue, rift rings, needle crown+glow, coiled tail, ~95 rects)
D.rift_eater = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), hb=window.Anim.hbob(P);
  const sw0=window.Anim.seg(P,0,1), sw1=window.Anim.seg(P,2,1);
  const skin="#22103a", dk="#0a0414", lite="#5a3a9a";
  g.fillStyle="rgba(122,43,255,0.20)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,10,2.6,0,0,7); g.fill();
  px(g,3,24,1,1,"#8a3aff"); px(g,28,18,1,1,"#fff");
  // coiled tail mound + rift rings
  px(g,2+sw0,28,25,8,dk); px(g,2+sw0,28,25,2,lite);
  px(g,4+sw0,30,7,3,skin); px(g,18+sw0,30,7,3,skin);
  px(g,6+sw0,26,3,3,"#8a3aff"); px(g,6+sw0,26,3,1,"#fff");
  px(g,14+sw1,26,3,3,"#c9c2ff"); px(g,14+sw1,26,3,1,"#fff");
  px(g,22+sw0,26,3,3,"#8a3aff");
  // neck + head block
  px(g,18,14+hb,8,15,skin); px(g,18,14+hb,2,15,lite); px(g,24,14+hb,2,15,dk);
  const open=P.atk?6:2;
  px(g,16,9+hb,13,11+open,skin); px(g,16,9+hb,13,2,lite); px(g,16,18+hb,13,1,dk);
  px(g,17,16+hb,11,4+open,"#0a0414");
  for(let i=0;i<5;i++){ px(g,17+i*2,16+hb,1,2,"#fff"); px(g,17+i*2,19+hb+open,1,2,"#fff"); }
  px(g,20,19+hb,5,2+open,"#8a3aff"); px(g,21,19+hb,3,1+open,"#c9c2ff"); px(g,21,19+hb,1,1,"#fff");
  // eyes: red + catchlight, brow ridge
  g.fillStyle="#ff3b3b"; g.fillRect(18,12+hb,3,3); g.fillRect(24,12+hb,2,2);
  g.fillStyle="#fff"; g.fillRect(18,12+hb,1,1); g.fillRect(24,12+hb,1,1);
  g.fillStyle="#111"; g.fillRect(19,13+hb,1,2);
  px(g,17,11+hb,11,1,lite);
  // NEEDLE CROWN + glow tips
  px(g,14,4+hb,3,6,lite); px(g,14,4+hb,1,2,"#8a3aff"); px(g,14,4+hb,3,1,"#fff");
  px(g,25,4+hb,3,6,lite); px(g,26,4+hb,1,2,"#8a3aff"); px(g,25,4+hb,3,1,"#fff");
  px(g,19,2+hb,4,5,lite); px(g,20,2+hb,2,2,"#8a3aff"); px(g,20,2+hb,1,1,"#fff");
};
// EVENTIDE HORROR v5 REALISM (dusk gradient torso, sunset core, twin dusk blades, horned dusk crown, ~95 rects)
D.eventide_horror = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#0e0a18", dk="#000000", lite="#4a3a7a";
  g.fillStyle="rgba(200,107,74,0.18)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(90,58,138,0.14)"; g.beginPath(); g.ellipse(16,25+hb,8,10,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,24,1,1,"#ff8a5a"); px(g,28,18,1,1,"#c9a0ff");
  px(g,8+A.lx,28+A.ld,5,8,dk); px(g,19+A.rx,28+A.rd,5,8,dk);
  px(g,8+A.lx,28+A.ld,5,1,lite);
  px(g,7+A.lx,35+A.ld,7,2,"#000"); px(g,18+A.rx,35+A.rd,7,2,"#000");
  // torso: dusk bands sunset->violet, core sun, rivets
  px(g,5,14,22,16,skin); px(g,5,14,22,2,"#c96b4a"); px(g,5,28,22,2,dk);
  px(g,5,18,22,3,"#5a3a8a"); px(g,5,22,22,3,lite); px(g,5,25,22,2,"#3a2a5a");
  px(g,11,19,10,8,"#000"); px(g,12,20,8,6,"#ff8a5a"); px(g,13,21,6,4,"#ffd93d"); px(g,15,22,2,2,"#fff");
  px(g,7,15,3,2,"#c9a227"); px(g,22,15,3,2,"#c9a227");
  // TWIN DUSK BLADES (rise on atk)
  const sw=P.atk?-5:0;
  px(g,1+A.lax,15+A.la+sw,4,10,"#3a2a5a"); px(g,1+A.lax,15+A.la+sw,1,10,"#8a7bbf");
  px(g,0+A.lax,23+A.la+sw,5,5,"#c96b4a"); px(g,0+A.lax,23+A.la+sw,5,1,"#ffd93d");
  px(g,27+A.rax,15+A.ra+sw,4,10,"#3a2a5a"); px(g,30+A.rax,15+A.ra+sw,1,10,"#8a7bbf");
  px(g,27+A.rax,23+A.ra+sw,5,5,"#c96b4a"); px(g,27+A.rax,23+A.ra+sw,5,1,"#ffd93d");
  px(g,1+A.lax,21+A.la+sw,5,7,skin); px(g,26+A.rax,21+A.ra+sw,5,7,skin);
  // face + DUSK CROWN HORNS
  px(g,9,4+hb,14,12,skin); px(g,9,4+hb,14,2,"#ff8a5a"); px(g,9,14+hb,14,2,dk);
  g.fillStyle="#c9a0ff"; g.fillRect(11,8+hb,3,3); g.fillRect(18,8+hb,2,3);
  g.fillStyle="#111"; g.fillRect(12,9+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(11,8+hb,1,1);
  px(g,12,13+hb,8,1,dk);
  px(g,7,0+hb,4,6,"#4a3a7a"); px(g,7,0+hb,4,1,"#8a7bbf"); px(g,7,0+hb,1,6,"#c9a0ff");
  px(g,21,0+hb,4,6,"#4a3a7a"); px(g,21,0+hb,4,1,"#8a7bbf"); px(g,24,0+hb,1,6,"#c9a0ff");
};

// ============ FLESH/BLOOD WARLORDS ============
// GORE PATRIARCH v5 REALISM (blood plate+rivets, meat-cleaver w/ blood edge, trophy skulls, horned helm, ~95 rects)
D.gore_patriarch = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#5a0812", dk="#1c0206", lite="#a02a3a";
  g.fillStyle="rgba(255,42,74,0.18)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,22,1,1,"#ff2a4a"); px(g,28,18,1,1,"#fff");
  px(g,9+A.lx,29+A.ld,5,7,dk); px(g,18+A.rx,29+A.rd,5,7,dk);
  px(g,8+A.lx,35+A.ld,7,2,"#0a0102"); px(g,17+A.rx,35+A.rd,7,2,"#0a0102");
  // torso: blood plate, dark core seam, rivets, gold clasp
  px(g,6,16,20,14,skin); px(g,6,16,20,2,lite); px(g,6,28,20,2,dk);
  px(g,6,16,2,14,dk); px(g,24,16,2,14,dk);
  px(g,10,20,12,7,"#2a0408"); px(g,11,21,10,2,"#ff2a4a"); px(g,11,23,10,2,"#7a0a1a"); px(g,12,21,2,1,"#fff");
  px(g,8,17,3,2,"#c9a227"); px(g,21,17,3,2,"#c9a227");
  for(let i=0;i<3;i++){ px(g,9,18+i*4,2,1,lite); px(g,21,19+i*4,2,1,dk); }
  // trophy skulls on belt + belt
  px(g,8,28,16,3,"#3a0a0e"); px(g,8,28,16,1,"#c9a227");
  px(g,9,28,3,3,"#e8e0d0"); px(g,9,28,3,1,"#fff"); g.fillStyle="#111"; g.fillRect(10,29,1,1);
  px(g,22,28,3,3,"#e8e0d0"); px(g,22,28,3,1,"#fff"); g.fillStyle="#111"; g.fillRect(23,29,1,1);
  px(g,14,28,4,3,"#c9a227"); px(g,15,29,2,1,"#7a0a1a");
  // left arm + bracer + fist
  px(g,3+A.lax,18+A.la,5,9,skin); px(g,3+A.lax,18+A.la,1,9,lite);
  px(g,3+A.lax,25+A.la,5,3,dk); px(g,3+A.lax,25+A.la,5,1,"#ff2a4a");
  px(g,3+A.lax,28+A.la,5,2,dk);
  // right arm + MEAT-CLEAVER (chops on atk)
  const sw=P.atk?-6:0;
  px(g,24+A.rax,17+A.ra+sw,4,8,skin);
  px(g,24+A.rax,15+A.ra+sw,3,9,"#5a3a2a"); px(g,24+A.rax,15+A.ra+sw,1,9,"#a97648");
  px(g,21+A.rax,21+A.ra+sw,9,7,"#c9ccd4"); px(g,21+A.rax,21+A.ra+sw,9,1,"#fff"); px(g,21+A.rax,27+A.ra+sw,9,1,"#5a5a66");
  px(g,21+A.rax,21+A.ra+sw,9,1,"#ff2a4a"); px(g,22+A.rax,22+A.ra+sw,2,2,"#fff");
  // head: horned helm + glowing eyes + fanged maw
  px(g,10+A.hx,6+hb,12,11,skin); px(g,10+A.hx,6+hb,12,2,lite); px(g,10+A.hx,15+hb,12,2,dk);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,10+hb,3,3); g.fillRect(18+A.hx,10+hb,2,3);
  g.fillStyle="#111"; g.fillRect(13+A.hx,11+hb,1,2); g.fillRect(18+A.hx,11+hb,1,2);
  g.fillStyle="#ff2a4a"; g.fillRect(12+A.hx,10+hb,1,1);
  px(g,13+A.hx,14+hb,6,2,"#2a0408"); px(g,14+A.hx,14+hb,1,2,"#ff2a4a"); px(g,17+A.hx,14+hb,1,2,"#ff2a4a");
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(11+A.hx,7+hb); g.lineTo(7+A.hx,1+hb); g.lineTo(12+A.hx,6+hb); g.fill();
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(21+A.hx,7+hb); g.lineTo(25+A.hx,1+hb); g.lineTo(20+A.hx,6+hb); g.fill();
  px(g,7+A.hx,1+hb,2,2,"#ff2a4a"); px(g,23+A.hx,1+hb,2,2,"#ff2a4a");
};
// MAW PRIMOGENITOR v5 REALISM (giant maw: teeth rings, inner tongues, horn crown+eyes, coiled mass, ~90 rects)
D.maw_primogenitor = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), hb=window.Anim.hbob(P);
  const skin="#7a1020", dk="#28060c", lite="#c94a5a";
  const sq=P.hurt?2:0, open=P.atk?4:0;
  // stride rock: the whole coiled mass sways side to side while travelling
  // (rest keeps the old wall-clock bob via hb).
  const sw=P.moving?([0,2,0,-2][P.f&3]):0;
  g.fillStyle="rgba(255,42,74,0.16)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,34+sq,13,4,0,0,7); g.fill();
  g.save(); g.translate(sw,0);
  px(g,3,24,1,1,"#ff5a7a"); px(g,28,20,1,1,"#fff");
  // coiled base mass
  g.fillStyle=dk; g.beginPath(); g.ellipse(16,26+sq,14,10,0,0,7); g.fill();
  g.fillStyle=skin; g.beginPath(); g.ellipse(16,24+sq,13,9,0,0,7); g.fill();
  g.fillStyle=lite; g.beginPath(); g.ellipse(11,19+sq,5,3,-0.4,0,7); g.fill();
  px(g,6,28+sq,4,2,dk); px(g,22,28+sq,4,2,dk);
  // gullet + teeth rings + tongues
  px(g,6,19+sq,20,9+open,"#1a0206");
  px(g,6,19+sq,20,1,"#c94a5a"); px(g,6,27+sq+open,20,1,"#7a1020");
  for(let i=0;i<6;i++){ px(g,7+i*3,19+sq,2,3,"#fff"); px(g,7+i*3,19+sq,2,1,"#ffd0d0"); px(g,7+i*3,25+sq+open,2,3,"#fff"); px(g,7+i*3,27+sq+open,2,1,"#c94a5a"); }
  px(g,12,22+sq,3,5+open,"#ff5a7a"); px(g,12,22+sq,1,2,"#fff");
  px(g,17,22+sq,3,4+open,"#ff8aaa"); px(g,18,22+sq,1,2,"#fff");
  // stalk eyes + horn crown
  g.fillStyle="#ffe14d"; g.fillRect(7,11+sq,3,3); g.fillRect(22,11+sq,3,3);
  g.fillStyle="#111"; g.fillRect(8,12+sq,1,2); g.fillRect(23,12+sq,1,2);
  g.fillStyle="#fff"; g.fillRect(7,11+sq,1,1); g.fillRect(22,11+sq,1,1);
  px(g,6,14+sq,5,2,dk); px(g,21,14+sq,5,2,dk);
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(10,10+sq); g.lineTo(6,3+sq); g.lineTo(11,9+sq); g.fill();
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(22,10+sq); g.lineTo(26,3+sq); g.lineTo(21,9+sq); g.fill();
  px(g,6,3+sq,2,2,"#ff2a4a"); px(g,24,3+sq,2,2,"#ff2a4a");
  g.restore();
};
// SINEW DESPOT v5 REALISM (beast tyrant: spiked harness+gold girth, whip tail+barb, crown spikes, drooling maw, ~90 rects)
D.sinew_despot = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), Q=window.Anim.quad(P), hb=window.Anim.hbob(P);
  const skin="#93302e", dk="#380e0e", lite="#c96a5a";
  g.fillStyle="rgba(255,80,60,0.15)"; g.beginPath(); g.ellipse(16,24+hb,13,12,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,10,2.4,0,0,7); g.fill();
  px(g,3,26,1,1,"#ff8a6a"); px(g,28,22,1,1,"#fff");
  // WHIP TAIL + barb (lashes)
  const sw=window.Anim.seg(P,1,1);
  px(g,1+sw,18,3,9,dk); px(g,1+sw,18,1,9,lite); px(g,0+sw,26,5,3,"#c9ccd4"); px(g,0+sw,26,5,1,"#fff");
  // barrel + harness spikes + gold girth + belly shading
  px(g,4,22,21,9,skin); px(g,4,22,21,2,lite); px(g,4,29,21,2,dk);
  px(g,7,20,3,3,"#c9ccd4"); px(g,7,20,3,1,"#fff"); px(g,12,20,3,3,"#c9ccd4"); px(g,17,20,3,3,"#c9ccd4"); px(g,17,20,3,1,"#fff");
  px(g,7,25,17,3,"#ffd93d"); px(g,7,25,17,1,"#fff2b0"); px(g,7,27,17,1,"#8a6a1a");
  px(g,6,26,3,3,dk); px(g,22,26,3,3,dk);
  // legs (quadruped)
  px(g,7+Q.x1,30+Q.d1,3,6,dk); px(g,12+Q.x2,30+Q.d2,3,6,dk); px(g,17+Q.x1,30+Q.d1,3,6,dk); px(g,21+Q.x2,30+Q.d2,3,6,dk);
  px(g,7+Q.x1,35+Q.d1,4,2,"#140404"); px(g,20+Q.x2,35+Q.d2,4,2,"#140404");
  // head + CROWN SPIKES + glowing eye + drooling maw
  px(g,20,13+hb,10,12,skin); px(g,20,13+hb,10,2,lite); px(g,20,23+hb,10,2,dk);
  for(let i=0;i<3;i++){ const cx=22+i*3; px(g,cx,8+hb,2,6,"#ffd93d"); px(g,cx,8+hb,2,1,"#fff2b0"); px(g,cx,12+hb,2,1,"#8a6a1a"); }
  g.fillStyle="#fff06a"; g.fillRect(22,17+hb,3,3);
  g.fillStyle="#111"; g.fillRect(23,18+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(22,17+hb,1,1);
  px(g,24,21+hb,6,4,"#380e0e"); px(g,25,22+hb,1,2,"#fff"); px(g,28,22+hb,1,2,"#fff");
  px(g,26,25+hb+(P.atk?1:0),1,2,"#ff5a7a");
};
// DREAD MASTICATOR v5 REALISM (jaw construct: twin grinder plates, grinder teeth, throat glow, crest+eyes, ~90 rects)
D.dread_masticator = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#4a0e18", dk="#120309", lite="#8a2a3a";
  g.fillStyle="rgba(255,42,74,0.15)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,22,1,1,"#ff2a4a"); px(g,28,18,1,1,"#fff");
  px(g,8+A.lx,28+A.ld,5,8,dk); px(g,19+A.rx,28+A.rd,5,8,dk);
  px(g,7+A.lx,35+A.ld,7,2,"#000"); px(g,18+A.rx,35+A.rd,7,2,"#000");
  // torso plates
  px(g,5,14,22,16,skin); px(g,5,14,22,2,lite); px(g,5,28,22,2,dk);
  px(g,5,14,2,16,dk); px(g,25,14,2,16,dk);
  // JAW GRINDERS (chomp on atk)
  const ch=P.atk?3:0;
  px(g,9,18,14,5,"#0a0204"); px(g,9,18,14,1,"#8a2a3a");
  for(let i=0;i<6;i++){ px(g,9+i*2,19,1,3,"#e8e0d0"); px(g,9+i*2,19,1,1,"#fff"); }
  px(g,12,21,8,2+ch,"#ff2a4a"); px(g,13,21,6,1,"#ff8a8a");
  px(g,9,23+ch,14,5,"#0a0204"); px(g,9,23+ch,14,1,"#8a2a3a");
  for(let i=0;i<6;i++){ px(g,9+i*2,23+ch,1,3,"#e8e0d0"); }
  // arms
  const sm=P.atk?-4:0;
  px(g,0+A.lax,16+A.la+sm,6,9,skin); px(g,0+A.lax,16+A.la+sm,1,9,lite); px(g,0+A.lax,23+A.la+sm,6,3,dk);
  px(g,26+A.rax,16+A.ra+sm,6,9,skin); px(g,31+A.rax,16+A.ra+sm,1,9,lite); px(g,26+A.rax,23+A.ra+sm,6,3,dk);
  // head + CREST + eyes
  px(g,9,3+hb,14,12,skin); px(g,9,3+hb,14,2,lite); px(g,9,13+hb,14,2,dk);
  g.fillStyle="#ffd93d"; g.fillRect(11,7+hb,3,3); g.fillRect(18,7+hb,3,3);
  g.fillStyle="#111"; g.fillRect(12,8+hb,1,2); g.fillRect(19,8+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(11,7+hb,1,1); g.fillRect(18,7+hb,1,1);
  px(g,7,0+hb,4,5,lite); px(g,7,0+hb,4,1,"#ff8a8a"); px(g,21,0+hb,4,5,lite); px(g,21,0+hb,4,1,"#ff8a8a");
};

// ============ MARROW SOVEREIGN (marrow_ossuary warlord) ============
// Bone-white sovereign: ribcage cuirass with marrow-glow heart, skull helm
// under a four-horn crown, grave-shroud cape, ossuary scepter (raises on
// atk). Skulls drift in its wake.
D.marrow_sovereign = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const bone="#e8e0cc", dk="#6a6252", lite="#fff8e8", shroud="#8a8478", glow="#ffd93d";
  g.fillStyle="rgba(232,224,204,0.16)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  // drifting skull motes
  px(g,2,14+hb,2,2,bone); px(g,3,14+hb,1,1,dk); px(g,29,10+hb,2,2,bone); px(g,29,10+hb,1,1,"#7a2bff");
  px(g,27,26,1,1,lite); px(g,4,26,1,1,glow);
  // grave-shroud cape
  px(g,4,15,4,17,shroud); px(g,24,15,4,17,shroud);
  px(g,4,15,1,17,lite); px(g,27,15,1,17,dk);
  px(g,4,30,4,2,dk); px(g,24,30,4,2,dk);
  // legs + bone sabatons
  px(g,10+A.lx,29+A.ld,5,7,dk); px(g,17+A.rx,29+A.rd,5,7,dk);
  px(g,9+A.lx,35+A.ld,7,2,bone); px(g,16+A.rx,35+A.rd,7,2,bone);
  // ribcage cuirass + marrow-glow heart
  px(g,8,16,16,14,bone); px(g,8,16,16,2,lite); px(g,8,28,16,2,dk);
  for(let i=0;i<3;i++){ px(g,9,19+i*4,14,2,dk); px(g,9,19+i*4,14,1,lite); }
  px(g,13,21,6,6,"#3a3428"); px(g,14,22,4,4,glow); px(g,15,23,2,2,"#fff");
  // pauldrons: stacked vertebrae
  px(g,2+A.lax,12+A.la,7,5,bone); px(g,2+A.lax,12+A.la,7,1,lite); px(g,3+A.lax,10+A.la,5,3,lite);
  px(g,23+A.rax,12+A.ra,7,5,bone); px(g,23+A.rax,12+A.ra,7,1,lite); px(g,24+A.rax,10+A.ra,5,3,lite);
  // LEFT arm + femur club
  px(g,3+A.lax,18+A.la,4,8,bone); px(g,3+A.lax,25+A.la,4,2,dk);
  px(g,2+A.lax,27+A.la,6,4,lite); px(g,2+A.lax,27+A.la,6,1,"#fff"); px(g,2+A.lax,30+A.la,6,1,dk);
  // RIGHT arm + OSSUARY SCEPTER (skull head, raises on atk)
  const up=P.atk?-6:0;
  px(g,25+A.rax,18+A.ra+up,4,8,bone); px(g,25+A.rax,24+A.ra+up,4,2,dk);
  px(g,24+A.rax,8+A.ra+up,6,11,lite); px(g,24+A.rax,8+A.ra+up,6,1,"#fff");
  px(g,25+A.rax,9+A.ra+up,4,5,bone); px(g,26+A.rax,10+A.ra+up,2,2,dk); px(g,28+A.rax,10+A.ra+up,1,2,dk);
  px(g,26+A.rax,12+A.ra+up,2,1,glow);
  // skull helm + FOUR-HORN crown
  px(g,10+A.hx,7+hb,12,10,lite); px(g,10+A.hx,7+hb,12,1,"#fff"); px(g,10+A.hx,15+hb,12,2,dk);
  g.fillStyle="#7a2bff"; g.fillRect(12+A.hx,10+hb,3,3); g.fillRect(17+A.hx,10+hb,3,3);
  g.fillStyle="#111"; g.fillRect(13+A.hx,11+hb,1,2); g.fillRect(18+A.hx,11+hb,1,2);
  px(g,14+A.hx,14+hb,4,2,dk); px(g,15+A.hx,14+hb,2,1,bone);
  px(g,8+A.hx,2+hb,4,6,bone); px(g,8+A.hx,2+hb,4,1,"#fff");
  px(g,20+A.hx,2+hb,4,6,bone); px(g,20+A.hx,2+hb,4,1,"#fff");
  px(g,12+A.hx,0+hb,3,4,dk); px(g,17+A.hx,0+hb,3,4,dk);
  px(g,12+A.hx,0+hb,3,1,lite); px(g,17+A.hx,0+hb,3,1,lite);
};

// ============ LEGACY HELL KINDS (distinct from generic fallback) ============
// HELL BEAST v5 REALISM (two-horned brute: spine ridge+embers, armored barrel, horned head, fanged maw, ~90 rects)
D.hell_beast = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), Q=window.Anim.quad(P), hb=window.Anim.hbob(P);
  const skin="#8a1a1a", dk="#2e0606", lite="#c94a4a";
  const sw=window.Anim.seg(P,0,1);
  g.fillStyle="rgba(255,90,26,0.15)"; g.beginPath(); g.ellipse(16,24+hb,13,12,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,10,2.4,0,0,7); g.fill();
  px(g,3,26,1,1,"#ff5a1a"); px(g,28,22,1,1,"#fff");
  px(g,1+sw,21,4,4,dk); px(g,1+sw,21,1,4,lite); px(g,0+sw,19,3,3,dk); px(g,0+sw,19,3,1,"#ff5a1a");
  px(g,4,22,21,9,skin); px(g,4,22,21,2,lite); px(g,4,29,21,2,dk);
  for(let i=0;i<3;i++){ px(g,8+i*5,20,2,4,"#ff5a1a"); px(g,8+i*5,20,2,1,"#ffd93d"); px(g,8+i*5,23,2,1,"#7a1f1f"); }
  px(g,6,25,4,2,dk); px(g,22,25,4,2,dk);
  px(g,7+Q.x1,30+Q.d1,3,6,dk); px(g,12+Q.x2,30+Q.d2,3,6,dk); px(g,17+Q.x1,30+Q.d1,3,6,dk); px(g,21+Q.x2,30+Q.d2,3,6,dk);
  px(g,6+Q.x1,35+Q.d1,4,2,"#0c0202"); px(g,20+Q.x2,35+Q.d2,4,2,"#0c0202");
  px(g,20,13+hb,10,12,skin); px(g,20,13+hb,10,2,lite); px(g,20,23+hb,10,2,dk);
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(22,14+hb); g.lineTo(17,7+hb); g.lineTo(23,12+hb); g.fill();
  g.beginPath(); g.moveTo(28,14+hb); g.lineTo(31,7+hb); g.lineTo(28,12+hb); g.fill();
  px(g,17,7+hb,2,2,"#ff5a1a"); px(g,30,7+hb,2,2,"#ff5a1a");
  g.fillStyle="#ffd93d"; g.fillRect(22,17+hb,3,3); g.fillStyle="#111"; g.fillRect(23,18+hb,1,2); g.fillStyle="#fff"; g.fillRect(22,17+hb,1,1);
  px(g,24,21+hb,6,4,dk); px(g,25,22+hb,1,2,"#fff"); px(g,28,22+hb,1,2,"#fff");
  px(g,26,25+hb+(P.atk?1:0),2,1,"#ff5a1a");
};
D.succubus = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#d42a3a", dk="#4a0a12", lite="#ff6a7a";
  g.fillStyle="rgba(255,42,106,0.16)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.28)"; g.beginPath(); g.ellipse(16,37,9,2.4,0,0,7); g.fill();
  px(g,3,20,1,1,"#ff5a7a"); px(g,28,24,1,1,"#fff");
  const WA=window.Anim.flap(P);
  g.save(); g.translate(11,20); g.rotate(WA); g.translate(-11,-20);
  g.fillStyle="#7a0a1a"; g.beginPath(); g.moveTo(11,20); g.lineTo(0,4); g.lineTo(4,13); g.fill();
  g.fillStyle="#a01a2a"; g.beginPath(); g.moveTo(10,19); g.lineTo(3,9); g.lineTo(6,14); g.fill(); g.restore();
  g.save(); g.translate(21,20); g.rotate(-WA); g.translate(-21,-20);
  g.fillStyle="#7a0a1a"; g.beginPath(); g.moveTo(21,20); g.lineTo(32,4); g.lineTo(28,13); g.fill();
  g.fillStyle="#a01a2a"; g.beginPath(); g.moveTo(22,19); g.lineTo(29,9); g.lineTo(26,14); g.fill(); g.restore();
  px(g,0,4,2,2,"#ff2a6a"); px(g,30,4,2,2,"#ff2a6a");
  const sw=window.Anim.seg(P,0,1);
  px(g,24,24+sw,2,7,skin); px(g,24,24+sw,1,7,lite); px(g,23,30+sw,4,3,"#ff2a4a"); px(g,24,31+sw,2,1,"#fff");
  px(g,11+A.lx,29+A.ld,4,7,"#8a1a24"); px(g,17+A.rx,29+A.rd,4,7,"#8a1a24");
  px(g,10+A.lx,35+A.ld,5,2,"#2a0408"); px(g,17+A.rx,35+A.rd,5,2,"#2a0408");
  px(g,9,18,14,13,skin); px(g,9,18,14,2,lite); px(g,9,29,14,2,dk);
  px(g,9,18,2,13,dk); px(g,21,18,2,13,dk);
  px(g,12,20,8,6,"#ff5a7a"); px(g,12,20,8,1,"#ffc0d0"); px(g,14,22,4,3,"#ffd93d"); px(g,15,23,2,1,"#fff");
  px(g,5+A.lax,19+A.la,3,7,skin); px(g,5+A.lax,19+A.la,1,7,lite);
  px(g,24+A.rax,19+A.ra-(P.atk?4:0),3,7,skin); px(g,24+A.rax,19+A.ra-(P.atk?4:0),1,7,lite);
  px(g,5+A.lax,25+A.la,3,2,"#ffd93d"); px(g,25+A.rax,25+A.ra-(P.atk?4:0),3,2,"#ffd93d");
  px(g,10+A.hx,6+hb,12,11,"#e8b098"); px(g,10+A.hx,6+hb,12,1,"#fff2e0"); px(g,10+A.hx,15+hb,12,2,"#c98878");
  g.fillStyle="#e8e0d0"; g.beginPath(); g.moveTo(11+A.hx,7+hb); g.lineTo(7+A.hx,1+hb); g.lineTo(12+A.hx,6+hb); g.fill();
  g.beginPath(); g.moveTo(21+A.hx,7+hb); g.lineTo(25+A.hx,1+hb); g.lineTo(20+A.hx,6+hb); g.fill();
  px(g,7+A.hx,1+hb,2,2,"#ff2a6a"); px(g,23+A.hx,1+hb,2,2,"#ff2a6a");
  g.fillStyle="#ffe14d"; g.fillRect(12+A.hx,10+hb,3,3); g.fillStyle="#111"; g.fillRect(13+A.hx,11+hb,1,2); g.fillStyle="#fff"; g.fillRect(12+A.hx,10+hb,1,1);
  g.fillStyle="#ffe14d"; g.fillRect(18+A.hx,10+hb,2,2); g.fillStyle="#111"; g.fillRect(19+A.hx,11+hb,1,2);
  px(g,14+A.hx,14+hb,4,2,"#7a0a1a"); px(g,15+A.hx,14+hb,2,1,"#fff");
};
D.doom_lord = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#3a0a0a", dk="#000000", lite="#6a2a2a";
  g.fillStyle="rgba(138,42,255,0.16)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,22,1,1,"#8a2aff"); px(g,28,18,1,1,"#fff");
  px(g,9+A.lx,29+A.ld,5,7,dk); px(g,18+A.rx,29+A.rd,5,7,dk);
  px(g,8+A.lx,35+A.ld,7,2,"#000"); px(g,17+A.rx,35+A.rd,7,2,"#000");
  px(g,7,17,18,14,skin); px(g,7,17,18,2,lite); px(g,7,28,18,2,dk);
  px(g,7,17,2,14,dk); px(g,23,17,2,14,dk);
  px(g,11,21,10,7,"#0a0202"); px(g,12,22,8,2,"#8a2aff"); px(g,12,24,8,2,"#3a1a6a"); px(g,13,22,2,1,"#fff");
  px(g,3+A.lax,19+A.la,5,8,skin); px(g,3+A.lax,19+A.la,1,8,lite);
  px(g,3+A.lax,25+A.la,5,3,dk);
  const sw=P.atk?-6:0;
  px(g,24+A.rax,19+A.ra+sw,4,8,skin);
  px(g,24+A.rax,12+A.ra+sw,3,15,"#8a8a9a"); px(g,24+A.rax,12+A.ra+sw,1,15,"#fff"); px(g,26+A.rax,14+A.ra+sw,1,11,"#3a3a4a");
  px(g,22+A.rax,10+A.ra+sw,7,3,"#c9ccd4"); px(g,22+A.rax,10+A.ra+sw,7,1,"#fff");
  px(g,9+A.hx,6+hb,14,11,skin); px(g,9+A.hx,6+hb,14,2,lite); px(g,9+A.hx,15+hb,14,2,dk);
  px(g,4+A.hx,7+hb,5,5,lite); px(g,4+A.hx,7+hb,5,1,"#fff"); px(g,4+A.hx,7+hb,1,5,"#8a2aff");
  px(g,23+A.hx,7+hb,5,5,lite); px(g,23+A.hx,7+hb,5,1,"#fff"); px(g,27+A.hx,7+hb,1,5,"#8a2aff");
  px(g,11+A.hx,2+hb,10,5,dk); px(g,12+A.hx,3+hb,8,1,"#8a2aff"); px(g,12+A.hx,4+hb,8,1,"#3a1a6a");
  g.fillStyle="#8affc9"; g.fillRect(12+A.hx,10+hb,3,2); g.fillRect(18+A.hx,10+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13+A.hx,10+hb,1,2); g.fillRect(18+A.hx,10+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12+A.hx,10+hb,1,1);
};
D.infernal = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#ff5a1a", dk="#4a1502", lite="#ff9d2e";
  g.fillStyle="rgba(255,120,30,0.18)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.28)"; g.beginPath(); g.ellipse(16,37,9,2.4,0,0,7); g.fill();
  px(g,3,24,1,1,"#ffd93d"); px(g,28,20,1,1,"#fff");
  px(g,9+A.lx,28+A.ld,4,7,dk); px(g,19+A.rx,28+A.rd,4,7,dk);
  px(g,7,16,18,13,"#5a1e04"); px(g,9,18,14,9,skin); px(g,10,19,12,7,"#ff9d2e"); px(g,11,20,10,2,"#fff");
  px(g,7,16,18,2,lite); px(g,7,27,18,2,dk);
  const sm=P.atk?-4:0;
  px(g,2+A.lax,18+A.la+sm,5,8,dk); px(g,1+A.lax,24+A.la+sm,7,5,"#ff5a1a"); px(g,2+A.lax,25+A.la+sm,5,1,"#ffd93d"); px(g,2+A.lax,25+A.la+sm,2,1,"#fff");
  px(g,25+A.rax,18+A.ra+sm,5,8,dk); px(g,24+A.rax,24+A.ra+sm,7,5,"#ff5a1a"); px(g,25+A.rax,25+A.ra+sm,5,1,"#ffd93d");
  px(g,9,3+hb,4,6,"#ff5a1a"); px(g,9,3+hb,4,1,"#ffd93d"); px(g,19,3+hb,4,6,"#ff5a1a");
  px(g,13,0+hb,6,5,"#ffd93d"); px(g,13,0+hb,6,1,"#fff"); px(g,15,1+hb,2,3,"#fff");
  px(g,10,5+hb,12,12,skin); px(g,10,5+hb,12,2,"#ff9d2e"); px(g,10,14+hb,12,2,dk);
  g.fillStyle="#fff06a"; g.fillRect(12,9+hb,3,3); g.fillRect(18,9+hb,2,2);
  g.fillStyle="#111"; g.fillRect(13,10+hb,1,2); g.fillRect(18,10+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(12,9+hb,1,1);
  px(g,12,13+hb,8,3,dk); px(g,13,14+hb,6,1,"#ff5a1a");
};
D.hell_hound = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), Q=window.Anim.quad(P), hb=window.Anim.hbob(P);
  const skin="#5a0a0a", dk="#1c0303", lite="#8a1e1e";
  const sw=window.Anim.seg(P,0,1);
  g.fillStyle="rgba(255,60,20,0.15)"; g.beginPath(); g.ellipse(16,24+hb,13,12,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.30)"; g.beginPath(); g.ellipse(16,37,10,2.4,0,0,7); g.fill();
  px(g,2,24,1,1,"#ff5a1a"); px(g,29,20,1,1,"#fff");
  px(g,1+sw,21,4,3,dk); px(g,0+sw,19,3,3,dk); px(g,0+sw,19,3,1,"#ff5a1a");
  px(g,4,23,21,8,skin); px(g,4,23,21,2,lite); px(g,4,29,21,2,dk);
  for(let i=0;i<5;i++){ px(g,7+i*4,21,2,3,"#ff5a1a"); px(g,7+i*4,21,2,1,"#ffd93d"); }
  px(g,7+Q.x1,30+Q.d1,3,6,dk); px(g,12+Q.x2,30+Q.d2,3,6,dk); px(g,17+Q.x1,30+Q.d1,3,6,dk); px(g,21+Q.x2,30+Q.d2,3,6,dk);
  px(g,6+Q.x1,35+Q.d1,4,2,"#0c0101"); px(g,20+Q.x2,35+Q.d2,4,2,"#0c0101");
  px(g,20,13+hb,3,6,"#ff5a1a"); px(g,20,13+hb,3,1,"#ffd93d"); px(g,27,13+hb,3,6,"#ff5a1a"); px(g,27,13+hb,3,1,"#ffd93d");
  px(g,20,14+hb,11,12,skin); px(g,20,14+hb,11,2,lite); px(g,20,24+hb,11,2,dk);
  px(g,24,20+hb,7,5,dk);
  g.fillStyle="#ffd93d"; g.fillRect(22,17+hb,3,3); g.fillStyle="#111"; g.fillRect(23,18+hb,1,2); g.fillStyle="#fff"; g.fillRect(22,17+hb,1,1);
  px(g,24,21+hb,1,3,"#fff"); px(g,28,21+hb,1,3,"#fff");
  px(g,24,24+hb,6,1,"#ff5a1a"); px(g,25,25+hb+(P.atk?1:0),2,1,"#7a0a0a");
  for(let i=0;i<5;i++){ px(g,7+i*4,21,2,1,"#fff"); }
};
D.doom_tyrant = (g,tint,ph)=>{
  const P=window.Anim.normP(ph), A=window.Anim.limb(P), hb=window.Anim.hbob(P);
  const skin="#1a0505", dk="#000000", lite="#4a1a1a";
  g.fillStyle="rgba(160,74,255,0.16)"; g.beginPath(); g.ellipse(16,22+hb,13,14,0,0,7); g.fill();
  g.fillStyle="rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(16,37,9,2.6,0,0,7); g.fill();
  px(g,3,22,1,1,"#a04aff"); px(g,28,18,1,1,"#fff");
  px(g,8+A.lx,29+A.ld,5,7,dk); px(g,19+A.rx,29+A.rd,5,7,dk);
  px(g,7+A.lx,35+A.ld,7,2,"#000"); px(g,18+A.rx,35+A.rd,7,2,"#000");
  px(g,6,15,20,15,skin); px(g,6,15,20,2,lite); px(g,6,28,20,2,dk);
  px(g,11,21,10,7,"#0a0202"); px(g,12,22,8,2,"#a04aff"); px(g,12,24,8,2,"#3a1a6a");
  px(g,9,14,14,3,lite); px(g,9,14,14,1,"#8a4a4a");
  px(g,2+A.lax,9+A.la,8,9,lite); px(g,2+A.lax,9+A.la,8,1,"#fff");
  px(g,3+A.lax,7+A.la,2,6,"#a04aff"); px(g,3+A.lax,7+A.la,2,1,"#fff"); px(g,7+A.lax,7+A.la,2,6,"#a04aff"); px(g,7+A.lax,7+A.la,2,1,"#fff");
  px(g,22+A.rax,9+A.ra,8,9,lite); px(g,22+A.rax,9+A.ra,8,1,"#fff");
  px(g,23+A.rax,7+A.ra,2,6,"#a04aff"); px(g,23+A.rax,7+A.ra,2,1,"#fff"); px(g,27+A.rax,7+A.ra,2,6,"#a04aff"); px(g,27+A.rax,7+A.ra,2,1,"#fff");
  const sw=P.atk?-6:0;
  px(g,1+A.lax,20+A.la+sw,2,14,"#0a0a0a"); px(g,1+A.lax,20+A.la+sw,1,14,"#a04aff"); px(g,1+A.lax,20+A.la+sw,1,2,"#fff");
  px(g,0+A.lax,18+A.la+sw,4,3,"#a04aff"); px(g,0+A.lax,18+A.la+sw,4,1,"#fff");
  px(g,2+A.lax,21+A.la+sw,4,3,"#c9a227");
  px(g,25+A.rax,20+A.ra,5,8,skin); px(g,25+A.rax,20+A.ra,1,8,lite);
  px(g,9,4+hb,14,12,skin); px(g,9,4+hb,14,2,lite); px(g,9,14+hb,14,2,dk);
  g.fillStyle="#c9ffd9"; g.fillRect(11,8+hb,10,2);
  g.fillStyle="#111"; g.fillRect(13,8+hb,2,2); g.fillRect(18,8+hb,1,2);
  g.fillStyle="#fff"; g.fillRect(11,8+hb,1,1);
  px(g,9,0+hb,4,6,lite); px(g,9,0+hb,4,1,"#8a4a4a"); px(g,19,0+hb,4,6,lite); px(g,19,0+hb,4,1,"#8a4a4a");
};

const prev = window.Sprites.actor;
const cache = new Map();
try { (window.__spriteCacheResets = window.__spriteCacheResets || []).push(()=>cache.clear()); } catch(e){}
window.Sprites.actor = function(kind,tint,seed,gear,app,gen,ph){
  if (D[kind]){
    gen = (gen==="male"||gen==="female")?gen:"";
    let P=null, bk="";
    try {
      if (window.Anim){ if(ph){ P=window.Anim.normP(ph); bk="|"+window.Anim.bucket(ph);} else P=window.Anim.normP(null); }
    } catch(e){ P={f:0,moving:false,hurt:false,atk:false,atkKind:"melee",idle:0,t:0}; }
    const ck=kind+"|"+(tint||"#fff")+"|"+gen+bk;
    let hit=null; try{ hit=cache.get(ck); }catch(e){}
    if(hit) return hit;
    const c=cv(); const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    try{g.setTransform((window.__ACTOR_SS||2),0,0,(window.__ACTOR_SS||2),0,0);}catch(__eSS){}g.clearRect(0,0,32,40);
    g.fillStyle="rgba(0,0,0,0.3)"; g.beginPath(); g.ellipse(16,37,9,3,0,0,7); g.fill();
    try{ D[kind](g,tint||"#fff",P); }catch(e){}
    let out=c;
    try{ out=window.Sprites.genderFX(c,gen); }catch(e){}
    try{ cache.set(ck,out); if(cache.size>700) cache.delete(cache.keys().next().value); }catch(e){}
    return out;
  }
  return prev.call(this,kind,tint,seed,gear,app,gen,ph);
};
})();
