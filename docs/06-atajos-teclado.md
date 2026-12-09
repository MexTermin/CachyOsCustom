# 06 · Atajos de teclado

Definidos en `hypr/hyprland.lua` (`mainMod = "SUPER"`).

## Aplicaciones

| Atajo | Acción |
|---|---|
| `Super + Q` | Terminal (kitty) |
| `Super + E` | Gestor de archivos (nautilus) |
| `Super + R` / `Super + D` | Launcher de ags (clic derecho en una app = fijar/quitar) |
| `Super + V` | Modal insertar: pestañas Clipboard / Emoji / GIF/Image |
| `Super + N` | SnitchCentinel (firewall OpenSnitch, app aparte en `apps/snitchcentinel`, ventana normal: `Super + F` la maximiza): pestañas Conexiones / Apps / Reglas (`Tab` / `Shift+Tab`), permisos por app (Permitir / Preguntar / Bloquear), editor de reglas con todas las condiciones de OpenSnitch (`Ctrl+N` nueva regla, `+ Regla` desde una conexión) e interruptor de protección. Cuando una app sin regla intenta conectarse sale un aviso solo (sin respuesta en 15 s se permite una vez) |
| `Super + Espacio` | Barra rápida: calculadora completa con `qalc` (funciones, %, unidades, monedas; `Enter` copia el resultado), abrir una URL o buscar en Google |
| `Super + Shift + T` | Abrir kitty en la carpeta actual de nautilus |
| `Super + M` | Apagar / salir de sesión |

### Modal de inserción (Super+V)

Al presionar `Super + V` se abre un modal con tres pestañas (`Tab` / `Shift+Tab` para cambiar):

- **Clipboard** — historial de portapapeles (cliphist). Navegación: `↑`/`↓`
  seleccionar, `Enter` copiar/pegar, `Esc` cerrar; pin (`📌`) y borrar por ítem. Las imágenes del historial
  se pegan como imagen.
- **Emoji** — buscador de emojis dividido en categorías (Caras, Manos, Corazones,
  Animales, Comida, Objetos, Viajes). Busca por nombre en **español e inglés**.
- **GIF/Image** — rejilla de GIFs e imágenes locales (`.gif`, `.webp`, `.png`, `.jpg`) de `~/Pictures/Images`; se pegan como archivo
  (subcarpetas incluidas). Si la carpeta no existe, se muestra un aviso.

Clic en un emoji, GIF o imagen lo copia al portapapeles y lo pega en la app enfocada.

## Ventanas

| Atajo | Acción |
|---|---|
| `Super + C` | Cerrar ventana activa |
| `Super + Shift + Space` | Alternar flotante |
| `Super + B` | Intercambiar ventana (swapnext) |
| `Super + L` | Bloquear sesión con hyprlock (las apps quedan abiertas, como `Win + L`) |
| `Super + F` | Alternar maximizar (ocupa todo el layout, la app conserva pestañas y botones) |
| `Super + Shift + F` | Re-enfocar teclado al monitor bajo el cursor (remedio si el teclado queda "agarrado") |
| `Super + ←/→/↑/↓` | Mover foco |
| `Super + Shift + H` | Ocultar/mostrar la barra "compartiendo pantalla" de Chromium (`meetbar`) |

## Workspaces

| Atajo | Acción |
|---|---|
| `Super + 1..9`, `Super + 0` | Ir al workspace 1–10 |
| `Super + Shift + 1..9`, `Super + Shift + 0` | Mover ventana al workspace 1–10 |

## Capturas de pantalla

| Atajo | Acción |
|---|---|
| `Super + Print` | Capturar **región** (slurp) y anotar (satty) |
| `Super + Shift + Print` | Capturar **pantalla completa** (monitor enfocado) y anotar |
| `Super + Alt + Print` | Capturar **ventana activa** y anotar |

Tras la captura se abre **satty** en pantalla completa para anotar:

- **Enter** o **Ctrl+C** → copiar al portapapeles (y salir)
- **Ctrl+S** → guardar a archivo
- **Esc** → salir sin copiar
- Herramientas: `b` pincel, `i` línea, `z` flecha, `r` rectángulo, `e` elipse,
  `t` texto, `m` marcador, `u` difuminar, `g` resaltar, `c` recortar.

Implementado en `~/.local/bin/screenshot.sh` (ver `docs/07-scripts.md`).

## Audio y brillo

| Atajo | Acción |
|---|---|
| `XF86AudioRaiseVolume` | Subir volumen (+5 %) |
| `XF86AudioLowerVolume` | Bajar volumen (−5 %) |
| `XF86AudioMute` | Silenciar |
| `XF86MonBrightnessUp` | Subir brillo |
| `XF86MonBrightnessDown` | Bajar brillo |

## Hardware (AN515-57)

Estos binds son específicos del Acer Nitro AN515-57 y viven en `hardware/an515-57/home/.config/hypr/an515-57.lua`
(solo existen si se restauró con `--hardware`); detalle en [AN515-57.md](AN515-57.md).

| Atajo | Acción |
|---|---|
| `Super + Shift + B` | Activar/desactivar límite de batería (80 %) |
| `Super + F11` | nbfc: velocidad de ventilador a 100 % |
| `Super + F12` | nbfc: modo automático |

## Compose

`AltGr` (Right Alt) está configurado como tecla **Compose** (`compose:ralt`).
