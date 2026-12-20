"""Sube el Worker de enlaces de prueba a Cloudflare (usa la API con el token del entorno; no guarda secretos).
  python3 deploy/pruebas/deploy.py                       → despliega worker + juego (game/dist/index.html)
  python3 deploy/pruebas/deploy.py enlaces android 5 10  → crea 5 enlaces Android que caducan en 10 días
Los enlaces se escriben en el fichero indicado por ENLACES_OUT (por defecto ./enlaces.txt), nunca en el repositorio."""
import json, os, secrets, subprocess, sys, time, hashlib, tempfile

ACC = os.environ.get('CF_ACCOUNT', '5ffd623e47dae155daafc261d89a010a')
API = f'https://api.cloudflare.com/client/v4/accounts/{ACC}'
NAME, KVNAME = 'ecodesal-pruebas', 'ecodesal-enlaces'
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../..'))

def cf(method, path, *args, data=None):
    cmd = ['curl', '-s', '-X', method, API + path, *args]
    if data is not None: cmd += ['-H', 'Content-Type: application/json', '--data-binary', '@-']
    out = subprocess.run(cmd, input=None if data is None else json.dumps(data).encode(), capture_output=True, check=True).stdout
    r = json.loads(out)
    if not r.get('success'): sys.exit(f'Cloudflare {method} {path}: {r.get("errors")}')
    return r['result']

def kv_id():
    for ns in cf('GET', '/storage/kv/namespaces?per_page=100'):
        if ns['title'] == KVNAME: return ns['id']
    return cf('POST', '/storage/kv/namespaces', data={'title': KVNAME})['id']

def deploy():
    ns = kv_id()
    meta = {'main_module': 'worker.js', 'compatibility_date': '2025-01-01',
            'bindings': [{'type': 'kv_namespace', 'name': 'ENLACES', 'namespace_id': ns}]}
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f: json.dump(meta, f)
    cf('PUT', f'/workers/scripts/{NAME}',
       '-F', f'metadata=@{f.name};type=application/json',
       '-F', f'worker.js=@{HERE}/worker.js;filename=worker.js;type=application/javascript+module',
       '-F', f'game.html=@{ROOT}/game/dist/index.html;filename=game.html;type=text/plain')
    cf('POST', f'/workers/scripts/{NAME}/subdomain', data={'enabled': True, 'previews_enabled': False})
    sub = cf('GET', '/workers/subdomain')['subdomain']
    print(f'Desplegado: https://{NAME}.{sub}.workers.dev  (KV {ns})')
    return sub

def enlaces(platform, n, days):
    assert platform in ('android', 'iphone')
    ns, sub = kv_id(), cf('GET', '/workers/subdomain')['subdomain']
    exp = int((time.time() + days * 86400) * 1000)
    toks = [secrets.token_urlsafe(18) for _ in range(n)]
    body = [{'key': 't:' + hashlib.sha256(t.encode()).hexdigest(), 'value': json.dumps({'platform': platform, 'exp': exp}),
             'expiration': exp // 1000 + 86400} for t in toks]
    cf('PUT', f'/storage/kv/namespaces/{ns}/bulk', data=body)
    out = os.environ.get('ENLACES_OUT', 'enlaces.txt')
    with open(out, 'a') as f:
        for t in toks: f.write(f'{platform}\t{time.strftime("%Y-%m-%d %H:%M", time.localtime(exp / 1000))}\thttps://{NAME}.{sub}.workers.dev/j/{t}/\n')
    print(f'{n} enlaces {platform} → {out}')

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'enlaces': enlaces(sys.argv[2], int(sys.argv[3]), float(sys.argv[4]))
    else: deploy()
