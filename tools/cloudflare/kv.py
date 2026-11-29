"""Gestiona los códigos del servidor de Cloudflare (Worker «exodo-pruebas», KV «exodo-pruebas»).
La clave de la API la pone el proxy del entorno (no va en este archivo).
  python3 tools/cloudflare/kv.py cargar web/tandas/tanda_android_3_campana_db.json   sube una tanda
  python3 tools/cloudflare/kv.py liberar CODIGO     deja el enlace libre (p. ej. si alguien cambió de móvil)
  python3 tools/cloudflare/kv.py ver CODIGO         muestra a qué móvil está unido y cuándo empezó"""
import hashlib, json, subprocess, sys
ACCOUNT, NS = '5ffd623e47dae155daafc261d89a010a', '1677241f8a3d44b69db7693f20d5b2b7'
API = f'https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}/storage/kv/namespaces/{NS}'
curl = lambda *a: subprocess.run(['curl', '-s', *a], capture_output=True, text=True).stdout
def k(code): return 'c:' + hashlib.sha256(code.strip().upper().encode()).hexdigest()
cmd, arg = sys.argv[1], sys.argv[2]
if cmd == 'cargar':
    items = [{'key': 'c:' + d['path'].split('/')[1], 'value': json.dumps({x: d['data'][x] for x in ('platform', 'mode', 'trial', 'cap') if x in d['data']})}
             for d in json.load(open(arg))]
    print(curl('-X', 'PUT', API + '/bulk', '-H', 'Content-Type: application/json', '--data-binary', json.dumps(items)))
elif cmd == 'ver':
    print(curl(API + '/values/' + k(arg)))
elif cmd == 'liberar':
    rec = json.loads(curl(API + '/values/' + k(arg)))
    rec.pop('device', None); rec.pop('first', None)
    print(curl('-X', 'PUT', API + '/values/' + k(arg), '--data', json.dumps(rec)))
