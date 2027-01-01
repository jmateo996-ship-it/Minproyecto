/* Panel privado de entregas: una tarjeta por invitación, con a quién se dio y si ya se activó.
   Los enlaces se derivan del código del panel (HMAC), así que en KV no hay enlaces en claro.
   KV: "p:<huella panel>" -> { lotes: [[plataforma, n]], exp } · "d:<huella enlace>" -> { to, at, undo? } */
const enc = new TextEncoder();
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const NAME = { android: 'Android', iphone: 'iPhone' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fecha = ms => { const o = { timeZone: 'Europe/Madrid' }, d = new Date(ms); return d.toLocaleDateString('es-ES', { ...o, day: 'numeric', month: 'long' }) + ' a las ' + d.toLocaleTimeString('es-ES', { ...o, hour: '2-digit', minute: '2-digit' }); };

const mensaje = (plat, url, exp) => `🔔 ¡Te invito a probar MALA TINTA antes que nadie! (+18)

Es mi nuevo juego: un metroidvania noir donde eres Lía, una tatuadora que busca al asesino de su hermano en los bajos fondos de Puerto Carmín.

👉 Tu enlace personal (${NAME[plat]}):
${url}

Cómo entrar:
1. Mantén pulsado el enlace y ábrelo en ${plat === 'android' ? 'Chrome' : 'Safari'} (no dentro de WhatsApp).
2. Pulsa «Activar y jugar».
3. Pon el móvil en horizontal 📱↻

⚠️ El enlace es solo para ti: se queda ligado a tu móvil y no funcionará en otro.
⏳ Caduca el ${fecha(exp)}.

¡Cuéntame qué te parece! 🙏`;

async function tokens(code, lotes) {
  const k = await crypto.subtle.importKey('raw', enc.encode(code), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Promise.all(lotes.flatMap(([plat, n]) => Array.from({ length: n }, async (_, i) => {
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(`${plat}-${i + 1}`))).slice(0, 18);
    const t = btoa(String.fromCharCode(...mac)).replace(/\+/g, '-').replace(/\//g, '_');
    return { plat, n: i + 1, t, h: await sha(t) };
  })));
}
const estadoDe = async (env, c) => {
  const [d, t] = await Promise.all([env.ENLACES.get('d:' + c.h, 'json'), env.ENLACES.get('t:' + c.h, 'json')]);
  return { ...(d || {}), claimed: (t && t.claimed) || 0 };
};

export async function panel(req, env, url, code, action, H) {
  const rec = await env.ENLACES.get('p:' + await sha(code), 'json');
  if (!rec) return null;
  const cards = await tokens(code, rec.lotes);
  if (action === '/entrega') {
    if (req.method !== 'POST') return json({ error: 'método' }, 405);
    const b = await req.json().catch(() => ({})), c = Number.isInteger(b.i) && cards[b.i];
    if (!c || !Number.isFinite(b.at)) return json({ error: 'datos' }, 400);
    const cur = await estadoDe(env, c);
    if (!b.undo && ((cur.at && !cur.undo && cur.at !== b.at) || cur.claimed)) return json(cur, 409); // ya entregado o activado: no repetir
    const next = b.undo ? { at: b.at, undo: true } : { to: String(b.to || '').trim().slice(0, 60), at: b.at };
    await env.ENLACES.put('d:' + c.h, JSON.stringify(next), { expiration: Math.floor(rec.exp / 1000) + 60 * 86400 });
    return json({ ...next, claimed: cur.claimed });
  }
  const estado = await Promise.all(cards.map(c => estadoDe(env, c)));
  if (action === '/estado') return json(estado);
  const data = cards.map((c, i) => ({ p: c.plat, name: `${NAME[c.plat]} ${c.n}`, m: mensaje(c.plat, `${url.origin}/j/${c.t}/`, rec.exp), s: estado[i] }));
  return new Response(PAGE.replace('/*DATA*/null', () => JSON.stringify({ exp: rec.exp, cards: data }).replace(/</g, '\\u003c')).replace('{{EXP}}', fecha(rec.exp)), { headers: H });
}

const PAGE = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Invitaciones · Mala Tinta</title><style>
*{box-sizing:border-box}body{margin:0;background:#120a14;color:#f6efe0;font:15px/1.45 system-ui,-apple-system,sans-serif;padding:16px}main{max-width:1100px;margin:auto}
h1{font-family:Georgia,serif;color:#ffcf5a;font-size:26px;margin:4px 0}.i{color:#c9b8dc;margin:0 0 14px;font-size:14px}
.top{position:sticky;top:0;background:#120a14;padding:8px 0 10px;z-index:2}.row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.sep{flex-basis:100%;height:0}.f{flex:0 1 auto;background:#1f1530;color:#efe6f7;border:1px solid #3b2a52;border-radius:20px;padding:10px 11px;font:700 13px system-ui,sans-serif;cursor:pointer}.f[aria-pressed=true]{background:#ffcf5a;color:#1a0e08}
#cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:14px;align-items:start}
.c{background:#1f1530;border:1px solid #3b2a52;border-radius:14px;padding:14px}.c.done{background:#17101f;border-color:#2b2038}.c.done pre{display:none}
.h{display:flex;justify-content:space-between;align-items:center;gap:8px}.t{font-weight:800;padding:4px 10px;border-radius:20px;white-space:nowrap}.android{background:#2f5d3a}.iphone{background:#3a4a7a}
.s{font-size:13px;color:#c9b8dc;text-align:right;overflow-wrap:anywhere}.c.done .s{color:#ffcf5a}.c.used .s{color:#8fe0a0}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.45 system-ui,sans-serif;color:#efe6f7;margin:10px 0}
label{display:block;font-size:13px;color:#c9b8dc;margin:10px 0 4px}input{width:100%;font-size:16px;padding:11px;border-radius:10px;border:1px solid #4a3763;background:#120a14;color:#f6efe0;margin-bottom:10px}
.b{display:flex;gap:10px;margin-top:10px}.b button,.b a{flex:1;text-align:center;font:700 15px system-ui,sans-serif;border:0;border-radius:24px;padding:12px;cursor:pointer;text-decoration:none;background:#ffcf5a;color:#1a0e08}
.b a{background:#25d366;color:#06240f}.b .q{background:#33254a;color:#efe6f7}#msg{min-height:20px;color:#ffb35c;font-size:14px;margin:8px 0 0}:focus-visible{outline:3px solid #8ffff0;outline-offset:2px}
</style></head><body><main><h1>Invitaciones de Mala Tinta</h1>
<p class="i">Un enlace por persona; caducan el {{EXP}}. Al copiar o abrir WhatsApp, la tarjeta queda como entregada y pasa a «Entregadas». Esta página es solo tuya: no la compartas.</p>
<div class="top"><div class="row" id="filters"></div><div id="msg" role="status"></div></div><div id="cards"></div></main>
<script>
const D=/*DATA*/null,K='mt_panel_'+location.pathname.split('/')[2].slice(0,8),$=i=>document.getElementById(i);
let local={},plat='todas',view='libres';try{local=JSON.parse(localStorage.getItem(K))||{}}catch(e){}
const keep=()=>{try{localStorage.setItem(K,JSON.stringify(local))}catch(e){}};
// el servidor puede tardar hasta un minuto en reflejar un cambio: manda lo más reciente
const merge=()=>D.cards.forEach((c,i)=>{const l=local[i];if(l&&l.at>(c.s.at||0))c.s={...l,claimed:c.s.claimed}});
const given=c=>!!(c.s.at&&!c.s.undo),free=c=>!given(c)&&!c.s.claimed;
const when=ms=>new Date(ms).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const el=(t,cls,txt)=>{const e=document.createElement(t);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const say=t=>{$('msg').textContent=t};
async function send(i,body){
  local[i]=body.undo?{at:body.at,undo:true}:{to:body.to,at:body.at,pend:true};if(body.undo)local[i].pend=true;keep();merge();draw();
  try{const r=await fetch('entrega',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({i,...body})});
    if(r.status===409){const s=await r.json();delete local[i];keep();D.cards[i].s=s;draw();say('⚠️ '+D.cards[i].name+(s.claimed?' ya está activado':' ya se entregó'+(s.to?' a '+s.to:'')+' desde otro dispositivo')+'. Usa otra tarjeta.');return}
    if(!r.ok)throw 0;delete local[i].pend;keep();
  }catch(e){say('Sin conexión: '+D.cards[i].name+' queda apuntado en este dispositivo y se guardará al volver a abrir el panel.')}
}
const give=(i,to)=>{say(D.cards[i].name+' entregado'+(to?' a '+to:'')+'.');send(i,{to,at:Date.now()})};
async function copy(i,then){try{await navigator.clipboard.writeText(D.cards[i].m);then()}catch(e){say('No se pudo copiar: selecciona el texto y cópialo a mano.')}}
function card(c,i){
  const g=given(c),used=c.s.claimed,x=el('div','c'+(free(c)?'':' done')+(used?' used':'')),h=el('div','h');x.dataset.i=i;
  const who=g?'Entregado'+(c.s.to?' a '+c.s.to:'')+' · '+when(c.s.at):'';
  h.append(el('span','t '+c.p,c.name),el('span','s',used?'▶ Activado el '+when(used)+(who?' · '+who:''):g?'✓ '+who:'Por entregar'));x.append(h);
  const b=el('div','b');
  if(free(c)){
    x.append(el('pre','',c.m));const l=el('label','','¿A quién se lo das?'),n=el('input');n.id='n'+i;l.htmlFor=n.id;n.maxLength=60;n.placeholder='Nombre';n.autocomplete='off';x.append(l,n);
    const cp=el('button','','Copiar');cp.onclick=()=>{const to=n.value.trim();copy(i,()=>give(i,to))};
    const w=el('a','','WhatsApp');w.href='https://wa.me/?text='+encodeURIComponent(c.m);w.target='_blank';w.rel='noopener noreferrer';w.onclick=()=>{const to=n.value.trim();setTimeout(()=>give(i,to))};b.append(cp,w);
  }else if(!used){
    const a=el('button','q','Copiar otra vez');a.onclick=()=>copy(i,()=>say('Copiado: es el enlace'+(c.s.to?' de '+c.s.to:' ya entregado')+', no se lo des a otra persona.'));
    const u=el('button','q','No lo entregué');u.onclick=()=>{say(c.name+' vuelve a estar por entregar.');send(i,{undo:1,at:Date.now()})};b.append(a,u);
  }
  if(b.childNodes.length)x.append(b);return x}
function draw(){
  const inP=c=>plat==='todas'||c.p===plat,V={libres:['Por entregar',free],dadas:['Entregadas',c=>!free(c)],usadas:['Activadas',c=>!!c.s.claimed]},f=$('filters');f.textContent='';
  const btn=(t,on,fn)=>{const b=el('button','f',t);b.setAttribute('aria-pressed',on);b.onclick=fn;f.append(b)};
  for(const k in V)btn(V[k][0]+' '+D.cards.filter(c=>inP(c)&&V[k][1](c)).length,view===k,()=>{view=k;draw()});
  f.append(el('i','sep'));
  for(const [k,t] of [['todas','Todos'],['android','Android'],['iphone','iPhone']])btn(t,plat===k,()=>{plat=k;draw()});
  const typed={};document.querySelectorAll('input').forEach(e=>typed[e.id]=e.value);
  const L=D.cards.map((c,i)=>[c,i]).filter(([c])=>inP(c)&&V[view][1](c));
  $('cards').replaceChildren(...(L.length?L.map(a=>card(...a)):[el('p','i','No hay ninguna aquí.')]));
  for(const k in typed)if($(k))$(k).value=typed[k];
}
async function refresh(){try{const r=await fetch('estado');if(r.ok){(await r.json()).forEach((s,i)=>D.cards[i].s=s);merge();if(!(document.activeElement&&document.activeElement.tagName==='INPUT'))draw()}}catch(e){}}
merge();draw();for(const i in local)if(local[i].pend)send(+i,local[i].undo?{undo:1,at:local[i].at}:{to:local[i].to,at:local[i].at});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
</script></body></html>`;
