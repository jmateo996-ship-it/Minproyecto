"""Genera una tanda de códigos de acceso para la versión web de prueba.
Uso: python3 tools/web/codes.py <tanda> <cantidad> <url_de_la_pagina> [iphone|android]
Escribe (con plataforma, el nombre lleva _iphone_ o _android_):
  web/tandas/tanda_<n>.md         enlaces para repartir (uno por móvil) y mensaje listo
  web/tandas/tanda_<n>_db.json    documentos para la base de datos de la página
                                  (solo la huella SHA‑256 de cada código)"""
import hashlib, json, os, secrets, sys

ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'  # sin 0/O ni 1/I para que no se confundan
tanda, n, url = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split('#')[0]
plat = sys.argv[4].lower() if len(sys.argv) > 4 else ''
mode = sys.argv[5].lower() if len(sys.argv) > 5 else ''  # 'campana': solo misión a misión
trial = int(sys.argv[6]) if len(sys.argv) > 6 else 0       # días de prueba desde que se abre
cap = sys.argv[7] if len(sys.argv) > 7 else ''               # fecha límite AAAAMMDD (caduca pase lo que pase)
assert plat in ('', 'iphone', 'android'), 'plataforma: iphone o android'
PN = {'iphone': 'iPhone', 'android': 'Android'}.get(plat, '')
name = (f'tanda_{plat}_{tanda}' if plat else f'tanda_{tanda}') + ('_campana' if mode else '')
root = os.path.join(os.path.dirname(__file__), '..', '..')
out = os.path.join(root, 'web', 'tandas'); os.makedirs(out, exist_ok=True)
codes = [''.join(secrets.choice(ALPHABET) for _ in range(10)) for _ in range(n)]
docs = [{'path': 'codes/' + hashlib.sha256(c.encode()).hexdigest(), 'data': {'tanda': tanda, 'n': i + 1, 'device': '', **({'platform': plat} if plat else {}), **({'mode': mode} if mode else {}), **({'trial': trial, 'cap': cap} if trial else {})}} for i, c in enumerate(codes)]
json.dump(docs, open(os.path.join(out, f'{name}_db.json'), 'w'), indent=1)
quien = PN or 'iPhone o Android'
lines = [f'# Éxodo 2942 · enlaces {PN + " " if PN else ""}tanda {tanda}', '',
         (f'Cada enlace sirve para **un solo {quien}**: se queda unido al primer móvil que lo abre.' if 'claude.ai' in url
          else f'Cada enlace es para **un {quien}**: da uno distinto a cada persona. Un código inventado o mal copiado no abre el juego.')
         + (f' En un móvil que no sea {PN} muestra «Este enlace es para {PN}».' if PN else ''),
         ('Quien lo abra necesita tener la sesión de Claude iniciada en ese móvil.' if 'claude.ai' in url
          else 'Se abre en el navegador del móvil (Safari en iPhone). No hace falta Claude ni instalar nada.'), '',
         '## Mensaje para enviar', '',
         f'> ¡Hola! Te paso tu enlace para probar **Éxodo 2942**, un matamarcianos futurista. Ábrelo en tu {quien}'
         + (' con la sesión de Claude iniciada' if 'claude.ai' in url else
            ' (se abre en Safari, tarda unos segundos en cargar la primera vez)')
         + (': se queda unido a ese móvil' if 'claude.ai' in url else ': es solo para ti') + ', así que no lo compartas. Juega con el dedo'
         ' (la nave sigue tu dedo y dispara sola). ¡Cuéntame qué te parece!', '',
         '## Enlaces', '',
         '| # | Enlace |', '|---|---|']
lines += [f'| {i + 1} | {url}#{c} |' for i, c in enumerate(codes)]
open(os.path.join(out, f'{name}.md'), 'w').write('\n'.join(lines) + '\n')
print(f'{name}: {n} códigos')
