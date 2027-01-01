"""Sube el Worker de enlaces de prueba a Cloudflare (usa la API con el token del entorno; no guarda secretos).
  python3 deploy/pruebas/deploy.py                       → despliega worker + juego (game/dist/index.html)
  python3 deploy/pruebas/deploy.py enlaces android 5 10  → crea 5 enlaces Android que caducan en 10 días
  python3 deploy/pruebas/deploy.py panel 20 20 10        → 20 Android + 20 iPhone con panel privado de entregas
  python3 deploy/pruebas/deploy.py alargar 31            → suma 31 días a los enlaces del panel vigente (conserva entregas y activaciones)
Los enlaces se escriben en el fichero indicado por ENLACES_OUT (por defecto ./enlaces.txt), nunca en el repositorio."""
import base64, hmac, json, os, secrets, subprocess, sys, time, hashlib, tempfile

ACC = os.environ.get('CF_ACCOUNT', '5ffd623e47dae155daafc261d89a010a')
API = f'https://api.cloudflare.com/client/v4/accounts/{ACC}'
NAME, KVNAME = 'malatinta-pruebas', 'malatinta-enlaces'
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
       '-F', f'panel.js=@{HERE}/panel.js;filename=panel.js;type=application/javascript+module',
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

def panel(android, iphone, days):
    """Los enlaces se derivan del código del panel (HMAC), así en KV no queda ningún enlace en claro."""
    ns, sub = kv_id(), cf('GET', '/workers/subdomain')['subdomain']
    exp, pt, lotes = int((time.time() + days * 86400) * 1000), secrets.token_urlsafe(32), [['android', android], ['iphone', iphone]]
    h = lambda t: hashlib.sha256(t.encode()).hexdigest()
    body = [{'key': 'p:' + h(pt), 'value': json.dumps({'lotes': lotes, 'exp': exp}), 'expiration': exp // 1000 + 60 * 86400}]
    for plat, n in lotes:
        for i in range(1, n + 1):
            t = base64.urlsafe_b64encode(hmac.new(pt.encode(), f'{plat}-{i}'.encode(), 'sha256').digest()[:18]).decode()
            body.append({'key': 't:' + h(t), 'value': json.dumps({'platform': plat, 'exp': exp}), 'expiration': exp // 1000 + 86400})
    cf('PUT', f'/storage/kv/namespaces/{ns}/bulk', data=body)
    out = os.environ.get('ENLACES_OUT', 'enlaces.txt')
    with open(out, 'a') as f: f.write(f'panel\t{time.strftime("%Y-%m-%d %H:%M", time.localtime(exp / 1000))}\thttps://{NAME}.{sub}.workers.dev/panel/{pt}/\n')
    print(f'Panel con {android} Android + {iphone} iPhone → {out}')

def alargar(days):
    ns = kv_id(); base = f'/storage/kv/namespaces/{ns}'; now = time.time() * 1000
    keys = lambda p: [k['name'] for k in cf('GET', f'{base}/keys?limit=1000&prefix={p}')]
    def read(k): return json.loads(subprocess.run(['curl', '-sf', f'{API}{base}/values/{k}'], capture_output=True, check=True).stdout)
    paneles = {k: read(k) for k in keys('p:')}; vivos = {k: v for k, v in paneles.items() if v['exp'] > now}
    if len(vivos) != 1: sys.exit(f'Se esperaba un panel vigente y hay {len(vivos)}')
    (pk, pv), = vivos.items(); old, exp = pv['exp'], int(pv['exp'] + days * 86400000)
    body = [{'key': pk, 'value': json.dumps({**pv, 'exp': exp}), 'expiration': exp // 1000 + 60 * 86400}]
    for k in keys('t:'):
        v = read(k)
        if v['exp'] == old: body.append({'key': k, 'value': json.dumps({**v, 'exp': exp, 'old': old}), 'expiration': exp // 1000 + 86400})
    if len(body) - 1 != sum(n for _, n in pv['lotes']): sys.exit(f'No cuadran los enlaces: {len(body) - 1}')
    cf('PUT', f'{base}/bulk', data=body)
    print(f'{len(body) - 1} enlaces alargados hasta', time.strftime('%Y-%m-%d %H:%M', time.localtime(exp / 1000)), '· activados:', sum('"device"' in b['value'] for b in body))

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'alargar': alargar(float(sys.argv[2]))
    elif len(sys.argv) > 1 and sys.argv[1] == 'enlaces': enlaces(sys.argv[2], int(sys.argv[3]), float(sys.argv[4]))
    elif len(sys.argv) > 1 and sys.argv[1] == 'panel': panel(int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]))
    else: deploy()
