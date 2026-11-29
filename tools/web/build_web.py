"""Genera la página web de prueba (web/exodo-web.html) para publicarla en claude.ai.
Parte de Exodo2942.html (juego completo), quita la envoltura <html>/<head>/<body>
(la pone el publicador), añade la puerta de acceso por códigos y fija el tema oscuro.
Uso: python3 tools/build_single.py && python3 tools/web/build_web.py"""
import os, re

root = os.path.join(os.path.dirname(__file__), '..', '..')
src = open(os.path.join(root, 'Exodo2942.html'), encoding='utf-8').read()
head = re.search(r'<head>(.*?)</head>', src, re.S).group(1)
body = re.search(r'<body>(.*)</body>', src, re.S).group(1)
styles = ''.join(re.findall(r'<style>.*?</style>', head, re.S))
access = open(os.path.join(os.path.dirname(__file__), 'access.js'), encoding='utf-8').read()

gate = """<div id="accessGate" data-state="ok">
  <div class="ag-card">
    <div class="ag-logo">ÉXODO <span>2942</span></div>
    <div id="accessMsg" class="ag-msg"></div>
    <div id="accessSub" class="ag-sub"></div>
  </div>
</div>
<style>
#accessGate{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:24px max(16px,env(safe-area-inset-right,0px)) 24px max(16px,env(safe-area-inset-left,0px));
  background:radial-gradient(ellipse at 50% 30%,#1c1044,#05030f 70%);color:#e8f4ff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}
#accessGate[hidden]{display:none!important}
.ag-card{max-width:420px;display:flex;flex-direction:column;gap:14px;align-items:center}
.ag-logo{font-size:44px;font-weight:900;letter-spacing:.14em;color:#8fe6ff;text-shadow:0 0 18px #4fd8ff}
.ag-logo span{display:block;font-size:26px;font-weight:300;letter-spacing:.5em;color:#ffb347;text-shadow:0 0 14px #ffb347;margin-top:4px}
.ag-msg{font-size:18px;font-weight:800;line-height:1.35}
.ag-sub{font-size:14px;opacity:.75;line-height:1.5}
#accessGate[data-state="ok"] .ag-msg{color:#9fefff}
#accessGate[data-state="stop"] .ag-msg{color:#ff8aa6}
</style>
"""
page = ('<title>Éxodo 2942</title>\n'
        '<style>:root{color-scheme:dark}html,body{background:#000}</style>\n'
        + styles + '\n' + gate + body + '\n<script>\n' + access + '\n</script>\n')
out = os.path.join(root, 'web'); os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'exodo-web.html'), 'w', encoding='utf-8').write(page)
print('web/exodo-web.html generado (%d KB)' % (len(page) // 1024))
