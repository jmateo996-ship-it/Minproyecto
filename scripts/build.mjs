// Genera game/dist/index.html autocontenido (el juego que se publica, SIN modo prueba) y lo copia a los assets de Android.
// Aparte, tests/build/prueba.html: el mismo juego con el piloto automático, solo para las pruebas.
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'game/index.html'), 'utf8');
const files = [...html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g)].map(m => m[1]);
const bundle = files => { const js = files.map(f => `/* ${f} */\n` + fs.readFileSync(path.join(root, 'game', f), 'utf8')).join('\n');
return html.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => `<script>\n${js.replace(/<\/script/g, '<\\/script')}\n</script>`); };
const out = bundle(files.filter(f => !f.includes('21_auto')));
fs.mkdirSync(path.join(root, 'tests/build'), { recursive: true });
fs.writeFileSync(path.join(root, 'tests/build/prueba.html'), bundle(files));
fs.mkdirSync(path.join(root, 'game/dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'game/dist/index.html'), out);
const assets = path.join(root, 'android/app/src/main/assets');
if (fs.existsSync(path.join(root, 'android'))) { fs.mkdirSync(assets, { recursive: true }); fs.writeFileSync(path.join(assets, 'index.html'), out); }
console.log('build OK', (out.length / 1024).toFixed(1) + ' KB', files.length - 1 + ' módulos, sin modo prueba');
