// Genera el material gráfico de la ficha de Google Play en store/.
// Uso: node build.mjs && (cd app/www && python3 -m http.server 8765 &) && node tools/generar-arte.cjs
// Requiere Playwright con Chromium: npm i -D playwright && npx playwright install chromium
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..', 'store');
const URL = 'http://localhost:8765/index.html';

const ICON = (size) => `<!doctype html><html><body style="margin:0;background:transparent"><canvas id="c" width="${size}" height="${size}"></canvas><script>
const c=document.getElementById('c'),x=c.getContext('2d'),S=${size},k=S/512;
let g=x.createRadialGradient(S*.5,S*.42,0,S*.5,S*.5,S*.72);g.addColorStop(0,'#16283a');g.addColorStop(.55,'#0a131d');g.addColorStop(1,'#020407');x.fillStyle=g;x.fillRect(0,0,S,S);
// haz de linterna
x.save();x.globalCompositeOperation='lighter';g=x.createLinearGradient(0,S,S*.6,S*.35);g.addColorStop(0,'rgba(255,236,200,.0)');g.addColorStop(.6,'rgba(255,236,200,.16)');g.addColorStop(1,'rgba(255,236,200,0)');
x.fillStyle=g;x.beginPath();x.moveTo(S*.05,S*1.02);x.lineTo(S*.78,S*.18);x.lineTo(S*.98,S*.5);x.closePath();x.fill();x.restore();
// espora: núcleo y nódulos con brillo
const R=(a)=>{let s=a;return()=>{s=(s*16807)%2147483647;return s/2147483647}},r=R(7);
x.save();x.translate(S*.5,S*.47);x.shadowColor='rgba(255,120,30,.95)';x.shadowBlur=60*k;
for(let i=0;i<9;i++){const a=i/9*Math.PI*2+.2,d=(118+r()*22)*k,rr=(22+r()*14)*k;x.strokeStyle='rgba(255,140,50,.55)';x.lineWidth=7*k;x.beginPath();x.moveTo(Math.cos(a)*60*k,Math.sin(a)*60*k);x.lineTo(Math.cos(a)*d,Math.sin(a)*d);x.stroke();
 g=x.createRadialGradient(Math.cos(a)*d,Math.sin(a)*d,0,Math.cos(a)*d,Math.sin(a)*d,rr);g.addColorStop(0,'#fff0c0');g.addColorStop(.35,'#ffa040');g.addColorStop(1,'rgba(200,60,10,.0)');x.fillStyle=g;x.beginPath();x.arc(Math.cos(a)*d,Math.sin(a)*d,rr,0,7);x.fill();}
g=x.createRadialGradient(-14*k,-16*k,0,0,0,92*k);g.addColorStop(0,'#fff4d0');g.addColorStop(.25,'#ffb050');g.addColorStop(.7,'#d0500e');g.addColorStop(1,'#5a1a04');x.fillStyle=g;x.beginPath();x.arc(0,0,86*k,0,7);x.fill();
x.shadowBlur=0;for(let i=0;i<26;i++){const a=r()*7,d=r()*70*k;x.fillStyle='rgba(90,25,4,.55)';x.beginPath();x.arc(Math.cos(a)*d,Math.sin(a)*d,(3+r()*7)*k,0,7);x.fill();}
x.restore();
// retícula de mira
x.strokeStyle='rgba(240,180,76,.9)';x.lineWidth=6*k;x.beginPath();x.arc(S*.5,S*.47,170*k,0,7);x.stroke();
x.lineWidth=7*k;[[0,-1],[0,1],[-1,0],[1,0]].forEach(([a,b])=>{x.beginPath();x.moveTo(S*.5+a*150*k,S*.47+b*150*k);x.lineTo(S*.5+a*200*k,S*.47+b*200*k);x.stroke();});
</script></body></html>`;

(async () => {
  const ONLY = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  if (ONLY === 'destacado') return destacado(b);
  // iconos
  for (const s of [512, 192, 432, 48, 72, 96, 144]) {
    const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(ICON(s)); await p.waitForTimeout(200);
    await p.locator('#c').screenshot({ path: path.join(OUT, `icono-${s}.png`) }); await p.close();
  }
  // capturas del juego en un móvil en horizontal (1920x1080) con titulares
  const ctx = await b.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.addInitScript(() => { try { localStorage.setItem('protocolo-ceniza-q', 'alta'); localStorage.setItem('protocolo-ceniza-set', JSON.stringify({ guide: true })); } catch (e) { } });
  await p.goto(URL); await p.waitForSelector('#title', { timeout: 90000 }); await p.waitForTimeout(3000);
  const caption = async (title, sub) => p.evaluate(([t, s]) => {
    let el = document.getElementById('cap'); if (!el) { el = document.createElement('div'); el.id = 'cap'; document.body.appendChild(el); }
    el.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:999;padding:16px 36px 18px;background:linear-gradient(180deg,rgba(2,4,7,.95),rgba(2,4,7,.75) 70%,rgba(2,4,7,0));font-family:"Saira Stencil One",sans-serif;color:#eef3f7;pointer-events:none';
    el.innerHTML = `<div style="font-size:40px;line-height:1">${t}</div><div style="font-family:'Chakra Petch',sans-serif;font-size:17px;color:#f0b44c;margin-top:4px;letter-spacing:.04em">${s}</div>`;
    document.querySelectorAll('.hud-tl,.hud-bl,#pauseBtn').forEach(e => e.style.visibility = 'hidden'); const t2 = document.getElementById('toast'); if (t2) t2.classList.remove('on'); const sb = document.getElementById('subs'); if (sb) sb.innerHTML = '';
  }, [title, sub]);
  const shot = async (name) => { await p.waitForTimeout(400); await p.screenshot({ path: path.join(OUT, name) }); };
  const near = (fn) => p.evaluate(fn);
  // 1. sigilo
  await p.evaluate(() => window.__PC.start(3)); await p.waitForTimeout(6000);
  await near(() => { const G = window.__PC.G, g = G.actors.find(a => a.kind === 'guard'); G.player.inv = 999; g.state = 'sentry'; g.baseYaw = 0; for (const [dx, dz] of [[0, -3], [3, 0], [-3, 0], [0, 3]]) { const i = Math.floor((g.x + dx) / 2), j = Math.floor((g.z + dz) / 2); if (G.level.map.g[j * G.level.map.W + i] === 0) { G.player.x = g.x + dx; G.player.z = g.z + dz; G.player.crouch = true; G.player.yaw = Math.atan2(-dx, -dz); break; } } G.subQ = []; });
  await p.waitForTimeout(4000); await caption('Infíltrate sin ser vista', 'Esquiva los conos de visión y neutraliza en silencio'); await shot('captura-1-sigilo.png');
  // 2. horror
  await p.evaluate(() => window.__PC.start(5)); await p.waitForTimeout(6000);
  await near(() => { const G = window.__PC.G, a = G.actors.find(x => x.kind === 'infected'); G.player.inv = 999; for (const [dx, dz] of [[0, 3.2], [3.2, 0], [-3.2, 0], [0, -3.2]]) { const i = Math.floor((a.x + dx) / 2), j = Math.floor((a.z + dz) / 2); if (G.level.map.g[j * G.level.map.W + i] === 0) { G.player.x = a.x + dx; G.player.z = a.z + dz; G.player.yaw = Math.atan2(-dx, -dz); a.yaw = Math.atan2(dx, dz); break; } } a.state = 'dormant'; a.rig.torso.rotation.x = 0.3; G.subQ = []; G.scares = []; });
  await p.waitForTimeout(2500); await near(() => { const G = window.__PC.G, a = G.actors.find(x => x.kind === 'infected'); a.state = 'chase'; a.target = G.player; }); await p.waitForTimeout(500); await caption('Sobrevive al horror', 'Un hongo militar ha convertido a todos en algo más'); await shot('captura-2-horror.png');
  // 3. esporas
  await p.evaluate(() => window.__PC.start(8)); await p.waitForTimeout(6000);
  await near(() => { const G = window.__PC.G, t = G.level.targets.find(x => x.type === 'valve') || G.level.targets[0]; G.player.inv = 999; G.actors.forEach(a => a.state = 'dormant'); for (const [dx, dz] of [[0, 2.6], [2.6, 0], [-2.6, 0], [0, -2.6]]) { const i = Math.floor((t.x + dx) / 2), j = Math.floor((t.z + dz) / 2); if (G.level.map.g[j * G.level.map.W + i] === 0) { G.player.x = t.x + dx; G.player.z = t.z + dz; G.player.yaw = Math.atan2(-dx, -dz); break; } } G.subQ = []; });
  await p.waitForTimeout(3500); await caption('Resuelve puzles', 'Llaves, códigos y mecanismos que hay que activar en orden'); await shot('captura-3-puzles.png');
  // 4. teclado
  await near(() => { const G = window.__PC.G; G.notes.push('Válvulas de ventilación B-2: ' + (G.level.seqOrder || 'ROJA → AMBAR → VERDE')); G.notes.push('Paso a barracones: 4817'); });
  await p.evaluate(() => window.__PC.start(3)); await p.waitForTimeout(6000);
  await near(() => { const G = window.__PC.G; G.stage = 1; G.notes = ['Paso a barracones: ' + G.level.code]; const t = G.level.targets.find(x => x.type === 'keypad'); G.player.inv = 999; G.actors.forEach(a => { if (a.kind === 'guard') a.state = 'sentry'; }); for (const [dx, dz] of [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]]) { const i = Math.floor((t.x + dx) / 2), j = Math.floor((t.z + dz) / 2); if (G.level.map.g[j * G.level.map.W + i] === 0) { G.player.x = t.x + dx; G.player.z = t.z + dz; break; } } });
  await p.waitForTimeout(1500); await p.keyboard.press('e'); await p.waitForTimeout(1200); await p.keyboard.type('48'); await caption('Descifra cada cerradura', 'Los códigos se esconden en documentos de la historia'); await shot('captura-4-codigos.png');
  await p.keyboard.press('Escape');
  // 5. jefe
  await p.evaluate(() => window.__PC.start(19)); await p.waitForTimeout(6000);
  await near(() => { const G = window.__PC.G; G.player.inv = 999; G.player.x = G.boss.x; G.player.z = G.boss.z + 6; G.player.yaw = Math.PI; G.subQ = []; });
  await p.waitForTimeout(3000); await caption('Enfréntate a Varek', 'El coronel que quiso controlar la plaga'); await shot('captura-5-jefe.png');
  // 6. exterior
  await p.evaluate(() => window.__PC.start(1)); await p.waitForTimeout(7000);
  await near(() => { window.__PC.G.subQ = []; window.__PC.G.player.inv = 999; });
  await p.waitForTimeout(2500); await caption('20 misiones de historia', 'Una isla helada. Un laboratorio que nunca debió existir'); await shot('captura-6-isla.png');
  // gráfico destacado 1024x500
  await p.close();
  await destacado(b);
})();
async function destacado(b) {
  const fctx = await b.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  const fp = await fctx.newPage();
  await fp.addInitScript(() => { try { localStorage.setItem('protocolo-ceniza-q', 'alta'); } catch (e) { } });
  await fp.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 }); await fp.waitForSelector('#title', { timeout: 90000 }); await fp.waitForTimeout(6000);
  await fp.evaluate(() => { document.querySelector('#title .menu').style.display = 'none'; document.querySelector('#title .foot').style.display = 'none'; const t = document.querySelector('#title .tag'); t.style.display = 'block'; t.textContent = 'Infiltración y supervivencia · 20 misiones'; t.style.fontSize = '20px'; t.style.color = '#f0b44c'; const h = document.querySelector('#title h1'); h.style.fontSize = '108px'; h.style.margin = '10px 0 14px'; document.querySelector('#title .eyebrow').style.fontSize = '13px'; });
  await fp.waitForTimeout(500); await fp.screenshot({ path: path.join(OUT, 'grafico-destacado-1024x500.png') });
  await b.close(); console.log('arte generado en store/');
}
