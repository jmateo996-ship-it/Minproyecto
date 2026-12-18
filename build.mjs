// Compila src/ en:
//  - index.html        → versión web (carga Three.js y fuentes desde CDN)
//  - dist/artifact.html → misma versión sin <html>/<head> (para publicar como página)
//  - app/www/           → versión 100 % sin conexión para la app de Android (Capacitor) y PWA
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync, readdirSync } from 'node:fs';
const V = '0.160.0';
const parts = ['story.js', 'textures.js', 'audio.js', 'world.js', 'actors.js', 'main.js'].map(f => `// ---- ${f}\n` + readFileSync(`src/${f}`, 'utf8')).join('\n');
const head = `import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
`;
const scripts = (threeBase, extra = '') => `<script type="importmap">{"imports":{"three":"${threeBase}build/three.module.js","three/addons/":"${threeBase}examples/jsm/"}}</script>
<script type="module">
${head}
${parts}
${extra}
</script>`;
const shell = readFileSync('src/shell.html', 'utf8');
const doc = (body, headExtra = '') => `<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">\n<meta name="theme-color" content="#04070b">\n${headExtra}</head>\n<body>\n${body}\n</body>\n</html>\n`;

// --- web
const webBody = shell.replace('<!--SCRIPTS-->', () => scripts(`https://cdn.jsdelivr.net/npm/three@${V}/`));
writeFileSync('index.html', doc(webBody));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/artifact.html', webBody);

// --- app sin conexión
if (existsSync('node_modules/three')) {
  const out = 'app/www';
  rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/vendor/three/build', { recursive: true });
  cpSync('node_modules/three/build/three.module.js', out + '/vendor/three/build/three.module.js');
  for (const d of ['postprocessing', 'shaders', 'environments', 'math']) cpSync(`node_modules/three/examples/jsm/${d}`, `${out}/vendor/three/examples/jsm/${d}`, { recursive: true });
  // fuentes locales
  mkdirSync(out + '/fonts', { recursive: true });
  const fonts = [['chakra-petch', 'Chakra Petch', [400, 500, 600, 700]], ['ibm-plex-mono', 'IBM Plex Mono', [400, 500]], ['saira-stencil-one', 'Saira Stencil One', [400]], ['special-elite', 'Special Elite', [400]]];
  let css = '';
  for (const [pkg, fam, ws] of fonts) for (const w of ws) for (const sub of ['latin', 'latin-ext']) {
    const f = `${pkg}-${sub}-${w}-normal.woff2`, src = `node_modules/@fontsource/${pkg}/files/${f}`;
    if (!existsSync(src)) continue; cpSync(src, `${out}/fonts/${f}`);
    css += `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format('woff2');${sub === 'latin' ? 'unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;' : 'unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF;'}}\n`;
  }
  writeFileSync(out + '/fonts/fonts.css', css);
  if (existsSync('store/icono-512.png')) { mkdirSync(out + '/icons', { recursive: true }); for (const f of readdirSync('store')) if (/^icono-\d+\.png$/.test(f)) cpSync('store/' + f, out + '/icons/' + f); }
  const appShell = shell.replace(/<link rel="preconnect"[^>]*>\n/g, '').replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="fonts/fonts.css">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icons/icono-192.png">');
  const sw = `if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => {});`;
  writeFileSync(out + '/index.html', doc(appShell.replace('<!--SCRIPTS-->', () => scripts('./vendor/three/', sw))));
  writeFileSync(out + '/manifest.webmanifest', JSON.stringify({
    name: 'Protocolo Ceniza', short_name: 'Ceniza', lang: 'es', start_url: './index.html', display: 'fullscreen', orientation: 'landscape',
    background_color: '#04070b', theme_color: '#04070b', description: 'Infiltración y supervivencia en una isla del Atlántico Norte. 20 misiones.',
    icons: [192, 512].map(s => ({ src: `icons/icono-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any maskable' })),
  }, null, 2));
  // service worker: guarda todo para jugar sin conexión (solo PWA; la app nativa ya lleva los archivos dentro)
  const list = []; const walk = (d, rel = '') => { for (const e of readdirSync(d, { withFileTypes: true })) { const r = rel + e.name; if (e.isDirectory()) walk(d + '/' + e.name, r + '/'); else list.push('./' + r); } };
  walk(out);
  writeFileSync(out + '/sw.js', `const C='ceniza-${Date.now()}';const F=${JSON.stringify(list.concat('./'))};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request))));`);
  console.log('app/www lista:', list.length, 'archivos');
}
console.log('ok', (webBody.length / 1024).toFixed(0) + ' KB');
