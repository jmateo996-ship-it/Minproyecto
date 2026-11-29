"""Genera una tanda de códigos de acceso para la versión web de prueba.
Uso: python3 tools/web/codes.py <tanda> <cantidad> <url_de_la_pagina>
Escribe:
  web/tandas/tanda_<n>.md         enlaces para repartir (uno por móvil)
  web/tandas/tanda_<n>_db.json    documentos para la base de datos de la página
                                  (solo la huella SHA‑256 de cada código)"""
import hashlib, json, os, secrets, sys

ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'  # sin 0/O ni 1/I para que no se confundan
tanda, n, url = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split('#')[0]
root = os.path.join(os.path.dirname(__file__), '..', '..')
out = os.path.join(root, 'web', 'tandas'); os.makedirs(out, exist_ok=True)
codes = [''.join(secrets.choice(ALPHABET) for _ in range(10)) for _ in range(n)]
docs = [{'path': 'codes/' + hashlib.sha256(c.encode()).hexdigest(), 'data': {'tanda': tanda, 'n': i + 1, 'device': ''}} for i, c in enumerate(codes)]
json.dump(docs, open(os.path.join(out, f'tanda_{tanda}_db.json'), 'w'), indent=1)
lines = [f'# Éxodo 2942 · enlaces de prueba · tanda {tanda}', '',
         'Cada enlace sirve para **un solo móvil** (iPhone o Android): se queda unido al primero que lo abre.',
         'Quien lo abra necesita tener la sesión de Claude iniciada en ese móvil.', '',
         '| # | Enlace |', '|---|---|']
lines += [f'| {i + 1} | {url}#{c} |' for i, c in enumerate(codes)]
open(os.path.join(out, f'tanda_{tanda}.md'), 'w').write('\n'.join(lines) + '\n')
print(f'tanda {tanda}: {n} códigos')
