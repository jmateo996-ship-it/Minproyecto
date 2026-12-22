// Genera recursos para Google Play en store/: icono 512, gráfico destacado 1024x500 y capturas 1920x1080
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch();
const url = 'file://' + path.join(root, 'game/dist/index.html');
// capturas
const page = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2, locale: 'es-ES' }); // sin locale saldrían en inglés
await page.goto(url); await page.waitForFunction(() => window.G && G.__ready); await page.waitForTimeout(400);
await page.screenshot({ path: root + '/store/screenshot_1_titulo.png' });
const scenes = [['C7', 3.2, 'screenshot_2_pastor'], ['J2', 1.5, 'screenshot_3_jardines'], ['T7', 2.4, 'screenshot_4_oyama'], ['E2', 1.5, 'screenshot_5_entranas'], ['K2', 3.5, 'screenshot_6_campana'], ['S3', 1.5, 'screenshot_7_salar']];
await page.evaluate(() => { const g = G.game; g.newGame(); g.respawnAtBell(); Object.assign(g.save.ab, { dash: 1, djump: 1 }); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; g.save.maxHp = 8; G.Touch.enabled = false; });
for (const [id, secs, name] of scenes) {
  await page.evaluate(([id, secs]) => { const g = G.game; delete g.save.flags['b:' + id]; g.loadRoom(id); const gen = G.world.rooms[id].gen;
    const st = gen.stand.filter(s => s.floor && s.x > 5).sort((a, b) => Math.abs(a.x - gen.W / 3) - Math.abs(b.x - gen.W / 3))[0]; g.player.place(st.x * 32, gen.floorRow * 32 - 40); g.player.hp = 99; g.roomT = 1; g.player.res = 80;
    for (let i = 0; i < 90; i++) g.update(1 / 60); if (g.dialog) g.dialog.onEnd(); g.banner = null; g.toast = null;
    if (id === 'E2' || id === 'J2') g.echo(g.player);
    for (let i = 0; i < secs * 60; i++) { g.update(1 / 60); if (g.dialog) g.dialog.onEnd(); } g.player.hp = 7; g.toast = null; g.banner = null; g.player.atkT = 0.2; }, [id, secs]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${root}/store/${name}.png` });
}
// icono y gráfico destacado (lienzo propio)
const art = await b.newPage({ viewport: { width: 1024, height: 512 } });
await art.setContent(`<canvas id=c></canvas><script>${require_src()}</script>`);
function require_src() { return ''; }
await art.goto(url); await art.waitForFunction(() => window.G && G.__ready);
const mk = async (w, h, file, fn) => {
  const data = await art.evaluate(([w, h, fn]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d');
    const VW = G.VW, VH = G.VH; G.VW = w; G.VH = h;
    new Function('ctx', 'w', 'h', 'G', fn)(ctx, w, h, G);
    G.VW = VW; G.VH = VH; return c.toDataURL('image/png');
  }, [w, h, fn]);
  const fs = await import('fs'); fs.writeFileSync(`${root}/store/${file}`, Buffer.from(data.split(',')[1], 'base64'));
};
await mk(1024, 500, 'feature_graphic_1024x500.png', `
  const gr = ctx.createLinearGradient(0,0,0,h); gr.addColorStop(0,'#2b1b4a'); gr.addColorStop(0.55,'#b0587a'); gr.addColorStop(0.85,'#f0b07a'); gr.addColorStop(1,'#f6e6d0');
  ctx.fillStyle=gr; ctx.fillRect(0,0,w,h); G.glow(ctx,w*0.75,h*0.62,300,'rgba(255,220,160,1)',0.5);
  ctx.fillStyle='#f2e9dc'; ctx.fillRect(0,h*0.8,w,h);
  const kx=w*0.3, ky=h*0.78; ctx.fillStyle='#4a2a44';
  for(let i=0;i<4;i++){ctx.fillRect(kx-150+i*100-16,ky-40,32,80);}
  ctx.beginPath(); ctx.ellipse(kx,ky-50,240,90,0,Math.PI,0); ctx.fill();
  ctx.beginPath(); ctx.ellipse(kx+250,ky-50,50,32,-0.2,0,7); ctx.fill();
  for(let i=0;i<20;i++){const bx=kx-190+i*19,bh=24+((i*37)%50),by=ky-50-Math.sqrt(Math.max(0,1-((bx-kx)/240)**2))*90; ctx.fillRect(bx,by-bh,15,bh+6); if(i%3===0){ctx.beginPath();ctx.arc(bx+7.5,by-bh,7.5,Math.PI,0);ctx.fill();}}
  ctx.textAlign='center'; ctx.font='bold 92px Georgia, serif'; ctx.fillStyle='#120a14'; ctx.fillText('ECO DE SAL', w*0.66+3, 170);
  const g2=ctx.createLinearGradient(0,90,0,175); g2.addColorStop(0,'#fff3c8'); g2.addColorStop(1,'#ffb347'); ctx.fillStyle=g2; ctx.fillText('ECO DE SAL', w*0.66, 166);
  ctx.font='italic 24px Georgia, serif'; ctx.fillStyle='#fff3e8'; ctx.fillText('Nadie le preguntó adónde quería ir.', w*0.66, 214);`);
await mk(512, 512, 'icon_512.png', `
  const gr = ctx.createLinearGradient(0,0,0,h); gr.addColorStop(0,'#2b1b4a'); gr.addColorStop(0.6,'#b0587a'); gr.addColorStop(1,'#f0b07a'); ctx.fillStyle=gr; ctx.fillRect(0,0,w,h);
  G.glow(ctx,256,280,260,'rgba(255,211,107,1)',0.55);
  ctx.lineCap='round'; for(const [r,c,lw] of [[150,'#a8fff0',12],[200,'#5fe0d0',9]]){ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.beginPath();ctx.arc(256,270,r,Math.PI*0.75,Math.PI*1.25);ctx.stroke();ctx.beginPath();ctx.arc(256,270,r,-Math.PI*0.25,Math.PI*0.25);ctx.stroke();}
  ctx.fillStyle='#ffd36b'; ctx.strokeStyle='#120a14'; ctx.lineWidth=12; ctx.beginPath(); ctx.moveTo(156,360); ctx.quadraticCurveTo(156,150,256,140); ctx.quadraticCurveTo(356,150,356,360); ctx.quadraticCurveTo(256,390,156,360); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#fff3c8'; ctx.beginPath(); ctx.moveTo(196,320); ctx.lineTo(196,230); ctx.quadraticCurveTo(200,195,226,188); ctx.lineTo(226,320); ctx.fill();
  ctx.fillStyle='#120a14'; ctx.fillRect(238,110,36,32);
  ctx.fillStyle='#5a3a1a'; ctx.beginPath(); ctx.arc(256,378,26,0,7); ctx.fill(); ctx.stroke();`);
await b.close();
console.log('recursos de tienda generados en store/');
