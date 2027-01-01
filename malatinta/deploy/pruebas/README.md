# Mala Tinta en Cloudflare

Mismo sistema que Eco de Sal, con Worker `malatinta-pruebas` y KV `malatinta-enlaces`. Ejecutar desde `malatinta/`.

# Enlaces de prueba privados (Cloudflare Worker)

Sirve la versión web del juego final solo a quien tenga un enlace de invitación:

- cada enlace es para **Android** o para **iPhone** (se comprueba al activarlo),
- **caduca** en una fecha fija,
- queda ligado al **primer navegador que lo activa** con el botón «Activar y jugar»; en otro móvil sale «Enlace ya en uso».
  Las vistas previas de WhatsApp o Telegram no gastan el enlace, porque solo se activa al pulsar.
- En Cloudflare KV solo se guarda la huella SHA-256 de cada código, nunca el enlace.

```bash
node scripts/build.mjs                                  # juego final → game/dist/index.html
node deploy/pruebas/worker.test.mjs                     # prueba el Worker sin red
python3 deploy/pruebas/deploy.py                        # despliega en https://malatinta-pruebas.<subdominio>.workers.dev
ENLACES_OUT=~/enlaces.txt python3 deploy/pruebas/deploy.py enlaces android 5 10   # 5 enlaces Android, 10 días
ENLACES_OUT=~/enlaces.txt python3 deploy/pruebas/deploy.py enlaces iphone 5 10    # 5 enlaces iPhone, 10 días
```

## Panel de entregas

```bash
ENLACES_OUT=~/panel.txt python3 deploy/pruebas/deploy.py panel 20 20 10   # 20 Android + 20 iPhone, 10 días
```

Crea una página privada (`/panel/<código>/`) con una tarjeta por invitación: Copiar, WhatsApp, a quién se entregó, cuándo, y si ya se activó.
Las entregas se guardan en KV (`d:<huella>`), así que se ven en cualquier dispositivo. Quien tenga la dirección del panel ve todos los enlaces: no se comparte.

Los enlaces generados no se guardan en el repositorio.
