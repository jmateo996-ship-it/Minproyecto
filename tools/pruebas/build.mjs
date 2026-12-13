// Empaqueta www/ dentro del worker de enlaces de prueba: node tools/pruebas/build.mjs > salida.js
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const ROOT = new URL('../../www/', import.meta.url).pathname;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};
const files = {};
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (TYPES[extname(p)]) files[relative(ROOT, p)] = [TYPES[extname(p)], readFileSync(p).toString('base64')];
  }
})(ROOT);
const src = readFileSync(new URL('./worker.js', import.meta.url), 'utf8');
process.stdout.write(src.replace('__FILES__', JSON.stringify(files)));
