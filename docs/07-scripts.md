# 07 · Scripts

Scripts de usuario en `~/.local/bin/` (respaldados en `home/.local/bin/`).

## `screenshot.sh`

Captura de pantalla con anotación (satty). Uso:

```bash
screenshot.sh region   # selección de región (slurp)
screenshot.sh full     # monitor enfocado
screenshot.sh window   # ventana activa (hyprctl + jq)
```

Flujo: `grim` captura → pipe a `satty -f - --copy-command wl-copy --fullscreen` →
anotas → Enter/Ctrl+C copia al portapapeles.

Dependencias: `grim`, `slurp`, `satty`, `wl-clipboard`, `hyprctl`, `jq`.

## `volume.sh`

Control de volumen con OSD (mako). Uso:

```bash
volume.sh up|down|mute
```

Lee el volumen con `pactl`, ajusta en pasos de 5 %, y muestra una barra OSD con
`notify-send` (icono dinámico según nivel/mute).

## `brightness.sh`

Control de brillo con OSD. Uso:

```bash
brightness.sh up|down
```

Ajusta `intel_backlight` vía `busctl` (logind) y muestra OSD con porcentaje y barra.

## `ags-daemon`

Daemon que mantiene ags viva y gestiona suspend/resume:

- Evita múltiples instancias con un PID file (`/tmp/ags-daemon.pid`).
- Espera mientras el sistema está suspendido (flag `/tmp/ags-sleeping`).
- Reinicia `ags run -g 3` si muere.

Se lanza desde el bloque `hl.on("hyprland.start", ...)` de `hyprland.lua`.

## `nautilus-open-terminal`

Python 3: abre kitty en la carpeta actual de nautilus cuando nautilus está enfocado
(`Super+Shift+T`). Si la ventana activa no es nautilus, abre kitty en `~`.

## Extensión nautilus "Abrir terminal aquí" / "Abrir con VS Code"

`~/.local/share/nautilus-python/extensions/open_terminal.py` (requiere el paquete
`nautilus-python`). Añade "Abrir terminal aquí" (kitty) y "Abrir con VS Code" al clic
derecho, tanto sobre una carpeta como sobre el espacio vacío de la carpeta actual.
VS Code se lanza con los mismos parámetros que su acceso del menú (`code.desktop`):
`--password-store=gnome-libsecret --ozone-platform-hint=auto --disable-telemetry`. No se usa
un script de `~/.local/share/nautilus/scripts/` porque nautilus solo muestra los
scripts cuando hay algo seleccionado. Tras cambiarla: `nautilus -q`.

## `fix-focus.sh`

Re-enfoca el teclado al monitor bajo el cursor. Remedio rápido cuando ags deja el
teclado "agarrado" (no poder escribir) sin tener que reiniciar ags. Enlazado a
`Super + Shift + F`.

## `meetbar`

Oculta/muestra la barra "compartiendo pantalla" de Chromium/Brave (su botón "Hide" no
funciona en Wayland). La mueve a un workspace especial oculto y la devuelve al workspace
donde estaba (guardado en `/tmp/meetbar-home`). Enlazado a `Super + Shift + H`. Requiere `jq`.

## Scripts del sistema (en `hardware/an515-57/system/`)

- `usr/local/bin/toggle-battery-limit.sh` — activa/desactiva el límite de carga al 80 %.
  Específico del AN515-57; ver [AN515-57.md](AN515-57.md).

## `snitchcentinel-bridge`

Ya no vive aquí: es parte de la app independiente [`apps/snitchcentinel`](../apps/snitchcentinel/README.md)
(SnitchCentinel, interfaz de OpenSnitch), que trae su propio instalador y documentación.
