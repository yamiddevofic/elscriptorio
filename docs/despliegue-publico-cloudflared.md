# Publicar El Scriptorio con Cloudflare Tunnel

Esta guía publica `https://scriptorio.yamid.dev` desde un servidor que ejecuta Node.js y SQLite. Cloudflare Tunnel abre conexiones salientes; la aplicación se queda enlazada a `127.0.0.1:4310`. No se expone el puerto 4310 a Internet.

## Requisitos del servidor

- Node.js 24.15 o posterior, npm y `cloudflared` instalado.
- Una cuenta de Cloudflare con `yamid.dev` administrado allí.
- Acceso de terminal al servidor y permisos para crear servicios systemd.
- Espacio persistente y copias de seguridad para `/var/lib/scriptorio/`.

El repositorio no contiene credenciales del túnel, claves de IA ni secretos de Access. Los archivos de `/etc` se preparan en el servidor durante el despliegue.

## Crear el túnel y el DNS

Inicia sesión en Cloudflare y crea un túnel con nombre estable:

```bash
cloudflared tunnel login
cloudflared tunnel create scriptorio-publico
cloudflared tunnel route dns scriptorio-publico scriptorio.yamid.dev
```

Guarda el UUID mostrado. Crea el usuario del túnel y copia la credencial y [`config.yml.example`](../deploy/cloudflared/config.yml.example) al servidor. Sustituye los marcadores por el UUID. Ambos archivos finales deben pertenecer a `cloudflared` y tener permisos `0600`.

```bash
sudo useradd --system --home-dir /var/lib/cloudflared --shell /usr/sbin/nologin cloudflared
sudo install -d -o cloudflared -g cloudflared -m 0700 /etc/cloudflared
sudo install -o cloudflared -g cloudflared -m 0600 ~/.cloudflared/UUID.json /etc/cloudflared/UUID.json
sudo install -o cloudflared -g cloudflared -m 0600 deploy/cloudflared/config.yml.example /etc/cloudflared/config.yml
```

Edita `/etc/cloudflared/config.yml` y reemplaza los dos marcadores `REEMPLAZAR_UUID_DEL_TUNEL`.

La regla de ingreso del ejemplo envía solo `scriptorio.yamid.dev` a `http://127.0.0.1:4310`; las demás rutas terminan en 404. Cloudflare exige una última regla comodín en la configuración del túnel ([documentación](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/configuration-file/)).

## Instalar la aplicación

Prepara el usuario y copia el repositorio a `/opt/scriptorio/app`. La cuenta de servicio debe poder leer el código, pero solo escribir sus datos en `/var/lib/scriptorio`:

```bash
sudo useradd --system --home-dir /var/lib/scriptorio --shell /usr/sbin/nologin scriptorio
sudo install -d -o root -g root -m 0755 /opt/scriptorio/app
cd /opt/scriptorio/app
npm ci
npm run build
```

Crea `/etc/scriptorio/scriptorio.env` como `root`, modo `0600`, con esta configuración inicial:

```dotenv
MODO=publico
ANFITRION=127.0.0.1
PUERTO=4310
URL_PUBLICA=https://scriptorio.yamid.dev
RUTA_BASE=/var/lib/scriptorio/scriptorio.db
ACCESS_TEAM_DOMAIN=https://TU-EQUIPO.cloudflareaccess.com
ACCESS_AUD_TAG=ETIQUETA_AUD_DE_LA_APLICACION_ACCESS
PREGUNTAS_POR_HORA=30
TOPE_MENSUAL_USD=5
```

Si en el mismo equipo usas también la instancia local, añade `URL_LOCAL=http://127.0.0.1:4311`: al abrir `localhost:4310` irás a ella, que es la que tiene los ajustes y el cuaderno.

El archivo no debe guardarse en Git. Las credenciales de la IA también van allí, nunca en el navegador ni en el archivo de ejemplo.

Instala los dos servicios systemd de [`deploy/systemd/`](../deploy/systemd/), crea la cuenta de sistema `cloudflared` y comprueba las rutas de `node` y `cloudflared` del servidor. Luego:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now scriptorio.service cloudflared-scriptorio.service
sudo systemctl status scriptorio.service cloudflared-scriptorio.service
```

Comprueba primero `curl http://127.0.0.1:4310/salud` en el servidor y después `https://scriptorio.yamid.dev/salud` desde otra red. `/salud` no contiene datos personales ni credenciales.

## Instalación activa observada en este equipo

La instalación descrita arriba usa `/opt/scriptorio/app` como ejemplo de una instalación limpia. En la última publicación de `scriptorio.yamid.dev`, la unidad efectiva era distinta:

- Unidad systemd: `/etc/systemd/system/scriptorio.service`.
- Carpeta servida: `/home/yamiddevofic/Proyectos/clientes/Catecismo/Catecismo/app`.
- Node: `/home/yamiddevofic/.local/share/fnm/node-versions/v24.22.1/installation/bin/node`.
- Entorno: `/etc/scriptorio/scriptorio.env`.

Comprueba siempre la instalación efectiva antes de usar rutas o copiar archivos:

```bash
sudo systemctl show scriptorio.service -p FragmentPath -p WorkingDirectory -p ExecStart -p EnvironmentFiles --no-pager
```

En este equipo `npm` no está disponible al invocarlo con `sudo`; usa la cuenta que tiene `fnm` y ejecuta `npm ci` y `npm run build` desde la carpeta confirmada. Ejecutar `sudo git pull` puede cambiar al contexto de `root` y fallar por falta de sus claves SSH. No continúes con otros comandos si el `cd` anterior falló.

En la última comprobación no existía una unidad llamada `cloudflared-scriptorio.service`, aunque el dominio volvió a responder 200. Busca el nombre real del servicio o proceso del túnel antes de reiniciarlo; la guía de instalación no confirma qué unidad está activa en esta máquina. Comprueba tanto `/salud` local como el público y revisa el HTML servido para confirmar los nombres de recursos del build actual.

## Configurar las dos formas de cuenta

En Cloudflare Zero Trust, agrega el proveedor **One-time PIN**. Crea una aplicación Self-hosted para la ruta exacta `scriptorio.yamid.dev/auth/cloudflare/sesion`; Access permite proteger rutas específicas sin poner el reto delante de toda la biblioteca ([reglas por ruta](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)). En esa aplicación crea una política **Allow** con **Include → Login Methods → One-time PIN**. Así cualquier visitante que verifique el correo con el código puede continuar; Cloudflare solo envía el código si la política permite ese método ([OTP](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/), [políticas comunes](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/common-policies/)). Usa el nombre del equipo que aparece en `ACCESS_TEAM_DOMAIN`.

Al crear la aplicación, copia su `AUD Tag` a `ACCESS_AUD_TAG`. La aplicación valida la firma, el emisor, la audiencia y la vigencia del JWT `Cf-Access-Jwt-Assertion` que Cloudflare añade a la ruta ([verificación de JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)). No habilites el cuaderno basándote en un encabezado de correo sin esa validación.

El visitante puede:

1. Crear una cuenta de Scriptorio con correo y contraseña.
2. Verificar ese mismo correo con Cloudflare Access.
3. Entrar con la contraseña de Scriptorio o con un nuevo código de Cloudflare.

Ambos métodos llegan al mismo cuaderno cuando usan el mismo correo. La contraseña se almacena como hash scrypt; el token de sesión se guarda como huella y se entrega en una cookie `HttpOnly`, `SameSite=Lax` y `Secure`.

## Índice del Catecismo

El sitio público busca en un índice que no contiene el texto. Créalo en tu equipo, desde la carpeta del proyecto y con el Catecismo ya ingerido, y reinicia el servicio:

```bash
npm run preparar:publico -- /var/lib/scriptorio/scriptorio.db
sudo systemctl restart scriptorio
```

Se puede repetir. Se niega a escribir sobre una base que tenga el texto completo. No arranques el dominio público en `MODO=local` ni copies allí el PDF.

## Antonio en público

Responde con el catecismo de Astete, y cada visitante puede usar su propia IA. Las reglas están en [ADR-012](decisions/ADR-012-antonio-publico.md) y [ADR-013](decisions/ADR-013-catecismo-antiguo-e-ia-propia-en-publico.md).

1. En el panel de Cloudflare abre [Workers AI](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), entra a **Use REST API** y crea el token con **Create a Workers AI API Token**. Copia también el **Account ID** ([guía](https://developers.cloudflare.com/workers-ai/get-started/rest-api/)).
2. Agrega a `/etc/scriptorio/scriptorio.env`:

   ```dotenv
   IA_PUBLICA=si
   CLOUDFLARE_ACCOUNT_ID=
   CLOUDFLARE_API_TOKEN=
   # Opcional: MODELO_RESPALDO=llama3.2:3b
   ```

3. Reinicia el servicio y haz una pregunta.

`PREGUNTAS_POR_DIA` (150) evita agotar las 10.000 neuronas diarias gratuitas. En el plan gratuito, al agotarse no se cobra: Cloudflare rechaza la petición ([precios](https://developers.cloudflare.com/workers-ai/platform/pricing/)). Para apagar a Antonio, quita `IA_PUBLICA` y reinicia.

## Tu instancia completa, solo para ti

Muestra el Catecismo entero a un solo correo ([ADR-011](decisions/ADR-011-acceso-privado-por-dominio.md)). Sigue este orden, para que nunca quede abierta:

1. En Zero Trust crea una aplicación Self-hosted para **todo** el subdominio privado, sin ruta, con una sola política **Allow → Include → Emails** y tu correo. Copia su `AUD Tag`: es distinto al del sitio público.
2. Crea `/etc/scriptorio/privado.env` como `root`, modo `0600`:

   ```dotenv
   MODO=local
   ANFITRION=127.0.0.1
   PUERTO=4312
   RUTA_BASE=datos/scriptorio.db
   ACCESS_TEAM_DOMAIN=https://TU-EQUIPO.cloudflareaccess.com
   ACCESS_AUD_TAG=ETIQUETA_AUD_DE_LA_APLICACION_PRIVADA
   CORREO_PRIVADO=EL_CORREO_DE_LA_POLITICA
   ```

3. Instala [`scriptorio-privado.service`](../deploy/systemd/scriptorio-privado.service) con tu usuario, tu carpeta y la ruta de `node`, y enciéndelo.
4. Comprueba que `curl -i http://127.0.0.1:4312/` responda **403**.
5. Agrega el subdominio al túnel, como en [`config.yml.example`](../deploy/cloudflared/config.yml.example), crea su DNS y reinicia `cloudflared`.
6. Ábrelo en una ventana privada: debe pedir el código antes de mostrar nada.

Para la red doméstica, sin pasar por Cloudflare, sigue disponible la opción de [ADR-010](decisions/ADR-010-instancia-local-en-red.md).

## Mantenimiento

- Haz copias de seguridad cifradas de `/var/lib/scriptorio/` y prueba su restauración.
- No copies la base de desarrollo a producción: las notas previas permanecen sin propietario y no se asignan automáticamente a ninguna cuenta.
- Supervisa los registros de la unidad Scriptorio y de la unidad real del túnel, sin registrar preguntas ni contenidos del cuaderno.
- Actualiza Node, dependencias y `cloudflared`; reconstruye la interfaz con `npm run build` antes de reiniciar Scriptorio.
- Revisa el límite de gasto del proveedor en su propia cuenta. El tope actual de la aplicación solo es aproximado y debe verificarse para cada proveedor.
