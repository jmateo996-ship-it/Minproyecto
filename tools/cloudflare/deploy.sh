#!/bin/bash
# Publica el juego y el servidor de enlaces en Cloudflare (la clave la pone el proxy del entorno).
# Uso: python3 tools/build_single.py && python3 tools/web/build_web.py && bash tools/cloudflare/deploy.sh
set -e
cd "$(dirname "$0")/../.."
A=5ffd623e47dae155daafc261d89a010a; NS=1677241f8a3d44b69db7693f20d5b2b7
META=$(mktemp); printf '{"main_module":"worker.js","compatibility_date":"2025-06-01","bindings":[{"type":"kv_namespace","name":"KV","namespace_id":"%s"}]}' $NS > $META
curl -s -X PUT https://api.cloudflare.com/client/v4/accounts/$A/workers/scripts/exodo-pruebas \
  -F "metadata=@$META;type=application/json" \
  -F "worker.js=@tools/cloudflare/worker.js;type=application/javascript+module" \
  -F "index.html=@docs/index.html;filename=index.html;type=text/plain" \
  -F "apple-touch-icon.png=@docs/apple-touch-icon.png;filename=apple-touch-icon.png;type=application/octet-stream" \
  -F "privacidad.html=@store/privacidad.html;filename=privacidad.html;type=text/plain" \
  | python3 -c "import json,sys;d=json.load(sys.stdin);print('Cloudflare:', 'publicado' if d['success'] else d['errors'])"
rm -f $META
