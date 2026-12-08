# 04 · Stack de software

## Compositor y escritorio

- **Hyprland** — compositor Wayland. Config en `~/.config/hypr/`.
- **SDDM** — display manager (login), tema `hypr-lock` (mismo estilo que hyprlock: fondo desenfocado, hora, usuario y contraseña, fecha abajo a la derecha; entra en la última sesión usada). Fuente en `system/usr/share/sddm/themes/hypr-lock/` (lo instala `restore.sh`), config en `/etc/sddm.conf.d/theme.conf`. Sin autologin (ver [08-servicios](08-servicios.md)).
- **hyprpaper** (0.8) — fondo de pantalla. Config en `hypr/hyprpaper.conf` (la escribe el widget `wallpaper`).
  hyprpaper 0.8.5 ignora `fit_mode` y lo dibuja todo ampliado y recortado ([hyprpaper#327](https://github.com/hyprwm/hyprpaper/issues/327)).
  Por eso el widget prepara con **ImageMagick** (`imagemagick`) una imagen del tamaño exacto de cada monitor, ya
  ajustada al modo elegido, en `~/.local/state/ags/wallpapers/`, y `hyprpaper.conf` apunta a esas imágenes. La imagen
  original y el modo se guardan en `~/.local/state/ags/wallpaper.json`.
  En 0.8 `hyprctl hyprpaper wallpaper ",ruta"` (monitor vacío = todos) ya no hace nada: hay que pedirlo por
  monitor (`"eDP-1,ruta"`). Hyprland tiene desactivado su fondo/logo por defecto (`misc.force_default_wallpaper = 0`,
  `disable_hyprland_logo`) para que no asome la imagen de CachyOS mientras hyprpaper carga la nueva.
- **hypridle** — gestión de inactividad (apaga monitor a los 10 min).
- **hyprlock** — pantalla de bloqueo (`Super + L` o botón "Bloquear" del powermenu). Config en `hypr/hyprlock.conf`.
  Abajo tiene botones Apagar / Reiniciar / Salir (etiquetas con `onclick`, cursor visible); no desbloquean.

## Barra y menús (ags)

**ags** (Aylur's GTK Shell) es la barra y todos los menús propios, en TypeScript
(`~/.config/ags/`). La lanza el script `~/.local/bin/ags-daemon`. Arquitectura, convenciones y cómo
agregar un menú: [10-ags](10-ags.md).

| Componente | Qué hace | Se abre con |
|---|---|---|
| Barra | una por monitor: menú, workspaces (1–10), fecha, perfil de energía, red, volumen, bluetooth, batería, wallpapers y apagado | automática |
| Launcher | rejilla de apps con buscador. Arriba **Recientes**: fijadas + hasta 8 últimas abiertas, en orden alfabético; debajo **Todas**. Clic derecho = fijar/quitar (chincheta). Debajo, la fila de botones de energía. Abre con el scroll arriba | `ags request launcher` |
| Insertar | pestañas Clipboard (historial de cliphist con fijados), Emoji (por categorías, búsqueda ES/EN) y GIF/Image (GIF e imágenes PNG, JPEG y WebP de `~/Pictures/Images`, se pegan como archivo). `Tab` / `Shift+Tab` cambian de pestaña | `ags request clipboard` |
| Barra rápida | una línea estilo PowerToys Run: si es un cálculo lo resuelve con `qalc` (paquete `libqalculate`): `sqrt(2)*10`, `20% de 150`, `10 km en mi`, `100 usd en dop`, `30 c to f`… y `Enter` copia el resultado. Las tasas de cambio se descargan en segundo plano (`qalc -e`) al abrir la barra si las guardadas tienen más de un día; quedan en `~/.local/share/qalculate/rates.json`, si es una dirección la abre en el navegador, si no busca en Google | `Super + Espacio` / `ags request quickbar` |
| Calendario | mes actual con navegación por mes/año | clic en la fecha / `ags request calendar` |
| Apagado | bloquear, apagar, reiniciar, salir (sin suspender: los targets de suspensión están enmascarados) | botón ⏻ / `ags request powermenu` |
| Wallpapers | imágenes de `~/Pictures/Wallpapers` (solo ese nivel; la crea si no existe), botón "Abrir carpeta" y modo de ajuste (Rellenar, Ajustar, Estirar, Mosaico; ver hyprpaper arriba) | botón de la barra / `ags request wallpaper` |
| Botón ✕ | cierra la ventana activa (capa TOP de 20 px movida con márgenes; una capa a pantalla completa en BOTTOM deja de recibir clics en Hyprland 0.57) | clic |

Los menús se cierran con clic fuera del recuadro o `Esc`, comparten estilo (fondo translúcido, borde
fino) y **desenfoque** (regla `ags-menus-blur` en `hyprland.lua`, ver [05](05-configuraciones.md)).

## Notificaciones y OSD

- **mako** — daemon de notificaciones. Config en `~/.config/mako/config`.
- Los scripts `volume.sh` y `brightness.sh` emiten OSD vía `notify-send`.

## Terminal, shell y editores

- **kitty** — terminal (`~/.config/kitty/kitty.conf`).
- **fish** — shell (`~/.config/fish/`).
- **micro** — editor de terminal (`~/.config/micro/`).
- **fastfetch** — info del sistema (`~/.config/fastfetch/`).

## Lanzadores y menús

- **launcher de ags** — menú de apps (`Super+R`/`Super+D` → `ags request launcher`), ver arriba.
- **fuzzel** — instalado y configurado (`~/.config/fuzzel/fuzzel.ini`); lo usan menús puntuales
  (p. ej. las opciones de notificaciones de blueman en mako), no el launcher.

## Capturas de pantalla

- **grim + slurp + satty + wl-clipboard + cliphist** — ver `docs/07-scripts.md`
  (`screenshot.sh`) y `docs/06-atajos-teclado.md`.

## Sistema y hardware

- **tlp** — ahorro de energía (servicio `tlp.service`).
- **power-profiles-daemon** — perfiles de energía (`powerprofilesctl`).
- **switcheroo-control** / **nvidia-powerd** — gráficos híbridos (Intel + NVIDIA).
- **snapper** — snapshots btrfs.

> El control de ventilador (`nbfc`) y el límite de batería son específicos del
> Acer Nitro AN515-57; ver [AN515-57.md](AN515-57.md).

## Otros

- **nautilus** — gestor de archivos (con `nautilus-open-terminal` y la extensión "Abrir terminal aquí" / "Abrir con VS Code", ver [07-scripts](07-scripts.md)).
- **pavucontrol** — mezclador de audio (clic en icono de volumen de la barra).
- **blueman** — Bluetooth (clic en icono de bluetooth abre `blueman-manager`).
- **nmtui** — red (clic en icono de red).
- **gnome-keyring** + **polkit-kde-authentication-agent-1** — secretos y permisos.
