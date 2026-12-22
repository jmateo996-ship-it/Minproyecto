// Genera game/dist/index.html autocontenido y lo copia a los assets de Android
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'game/index.html'), 'utf8');
const files = [...html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g)].map(m => m[1]);
const js = files.map(f => `/* ${f} */\n` + fs.readFileSync(path.join(root, 'game', f), 'utf8')).join('\n');
const out = html.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => `<script>\n${js.replace(/<\/script/g, '<\\/script')}\n</script>`);
fs.mkdirSync(path.join(root, 'game/dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'game/dist/index.html'), out);
const assets = path.join(root, 'android/app/src/main/assets');
if (fs.existsSync(path.join(root, 'android'))) { fs.mkdirSync(assets, { recursive: true }); fs.writeFileSync(path.join(assets, 'index.html'), out); }
console.log('build OK', (out.length / 1024).toFixed(1) + ' KB', files.length + ' módulos');
