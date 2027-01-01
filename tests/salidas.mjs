// Ninguna sala sin salida: desde cada entrada y con las habilidades que se tienen en cada momento. node tests/salidas.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage();
await page.goto('file://' + path.join(root, 'tests/build/prueba.html')); await page.waitForFunction(() => window.G && G.__ready);
// 1) grafo de saltos del piloto automático (no cuenta anillas)
const list = await page.evaluate(()=>{const g=G.game,A=G.Auto,TT=G.TT,out=[];g.newGame();g.respawnAtBell();
const order=['','dash','djump','slam','hook','deep','key'],rooms=G.world.rooms,seen=new Set();
for(let n=0;n<order.length;n++){const ab={};for(const a of order.slice(1,n+1))ab[a]=1;
 const open=l=>!l.gate||ab[l.gate];const R=new Set(['V1']);let ch=1;while(ch){ch=0;for(const l of G.world.links)if(open(l)){if(R.has(l.a)!==R.has(l.b)){R.add(l.a);R.add(l.b);ch=1}}}
 for(const r of G.world.list)delete r.gen,delete r._nav;G.clearRenderCaches();
 g.save=G.newSave();g.save.ab=ab;for(const l of G.world.links)if(open(l))g.save.gates[l.key]=1;
 for(const id of R){g.save.flags['b:'+id]=1}
 for(const id of R){g.loadRoom(id);const r=g.room,gen=r.gen,nav=A.graph(r),W=gen.W;
  const doors=r.doors.filter(d=>open(d.link));
  const starts=d=>{const s=[];const add=(x,y)=>{const q=nav.nodes.get(y*W+x);if(q)s.push(q.id)};if(d.side==='L'||d.side==='R'){const fy=(d.idx+1)*G.CH-2;for(let k=1;k<=4;k++)add(d.side==='L'?k:W-1-k,fy)}else if(d.side==='U'){const ox=d.idx*G.CW+10;for(let x=ox;x<ox+3;x++)for(let y=2;y<gen.H;y++)if(nav.nodes.get(y*W+x)){add(x,y);break}}else{const ox=d.idx*G.CW+10;for(const x of[ox-2,ox-1,ox+3,ox+4])add(x,gen.floorRow)}return s};
  const reach=ss=>{const D=new Set(ss),q=[...ss];while(q.length)for(const e of nav.nodes.get(q.pop()).e)if(!D.has(e.to)){D.add(e.to);q.push(e.to)}return D};
  for(const d of doors){const s=starts(d);const D=reach(s);const ok=[],no=[];for(const e of doors){if(e===d&&doors.length>1&&0)continue;const gs=A.goalSet(nav,{kind:'door',d:e});([...gs].some(i=>D.has(i))?ok:no).push(e.side+':'+e.to)}
   const bad=no.length;const k=id+d.side+d.to+no.join();if(bad&&!seen.has(k)){seen.add(k);out.push((ok.length?'     ':'TRAMPA')+' '+(order[n]||'nada')+' '+id+' entra '+d.side+':'+d.to+' (inicios '+s.length+') llega ['+ok+'] no ['+no+']'+(gen.rings.length?' anillas':''))}}
 }}
return out});
// 2) cruce real con anillas en S7, en los dos sentidos
const cross = await page.evaluate(() => [-1, 1].map(dir => {
  const g = G.game; g.save = G.newSave(); g.save.ab = { dash: 1, djump: 1, slam: 1, hook: 1 }; g.save.flags['b:S7'] = 1; g.state = 'play'; g.loadRoom('S7'); const gen = g.room.gen, p = g.player, K = G.Input.keys = {};
  p.place((dir < 0 ? 22 : 2) * 32, gen.floorRow * 32 - 40); p.vx = p.vy = 0; p.hook = p.hang = null; let spikes = 0, was = 0;
  for (let f = 0; f < 60 * 15; f++) {
    g.enemies = []; p.hp = 5; if (g.dialog) g.dialog.onEnd(); K.left = dir < 0; K.right = dir > 0; K.jump = false; K.hook = f % 12 === 0;
    const last = gen.rings.reduce((a, r) => dir < 0 ? Math.min(a, r.x) : Math.max(a, r.x), dir < 0 ? 1e9 : 0);
    if (p.hang && p.hang.x === last) { K.hook = false; K.jump = true; was = 1; } else if (was) { K.hook = false; K.jump = p.vy < 0; }
    if (p.spikeCD > 0.55) spikes++; g.update(1 / 60); const c = p.x / 32; if (g.room.id !== 'S7' || (p.onGround && (dir < 0 ? c < 4 : c > 20.5))) { G.Input.keys = {}; return { dir, ok: true, t: +(f / 60).toFixed(1), spikes }; }
  }
  G.Input.keys = {}; return { dir, ok: false, x: p.x / 32, spikes };
}));
const known = list.filter(s => !/ S7 entra .*anillas$/.test(s)); let bad = known.length; for (const s of known) console.log('FALLO', s);
for (const c of cross) { if (!c.ok) bad++; console.log(c.ok ? 'OK ' : 'FALLO', 'S7 con anillas', JSON.stringify(c)); }
console.log(bad ? bad + ' problemas' : 'OK  todas las salas tienen salida'); await b.close(); process.exit(bad ? 1 : 0);
