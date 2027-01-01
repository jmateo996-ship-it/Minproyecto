# Reglas permanentes del proyecto

## Cloudflare (obligatorio)
- **Todos los juegos que hagamos tienen que estar en Cloudflare.** Cada juego nuevo o versión nueva se despliega en la cuenta de Cloudflare del usuario (el acceso a api.cloudflare.com ya lo autentica el proxy; no hace falta clave).
- Sistema de referencia: Worker de enlaces privados + KV (ver `deploy/pruebas/` para Eco de Sal y `malatinta/deploy/pruebas/` para Mala Tinta). Para un juego nuevo: copiar esa carpeta, cambiar `NAME`/`KVNAME` en `deploy.py` y los textos del Worker y del panel, pasar `worker.test.mjs` y ejecutar `python3 deploy/pruebas/deploy.py`.
- Tras cada cambio del juego: `node scripts/build.mjs` y volver a desplegar para que Cloudflare sirva la última versión.
- Los enlaces generados y los paneles no se guardan en el repositorio.

## Forma de trabajar
- Hablar siempre en español y gastar los tokens justos.
- Arquitecto senior de juegos móviles: plan por módulos, un cambio por iteración, probar antes de seguir y refactorizar. Cuidar rendimiento, batería y controles táctiles. Generar AAB para Android.
- No pedir permiso para pasos obvios; avisar solo antes de decisiones irreversibles.
- Nunca subir el keystore ni `keystore.properties`.

## Juegos
- Eco de Sal: raíz del repo (`game/`, `android/`, `deploy/pruebas/` → Worker `ecodesal-pruebas`).
- Mala Tinta (+18): `malatinta/` (`malatinta/deploy/pruebas/` → Worker `malatinta-pruebas`, https://malatinta-pruebas.exodo2942.workers.dev). Detalles en `malatinta/README.md`.
- Estado y pasos para continuar: `docs/CONTINUAR.md`.
