# 05 · Configuraciones

Todas las configuraciones de usuario viven en `home/.config/` (y se copian a
`~/.config/` con `restore.sh`). Resumen por carpeta:

| Carpeta | Qué configura |
|---|---|
| `hypr/` | Hyprland: `hyprland.lua` (binds, reglas, autostart; formato Lua, `.conf` eliminado en 0.57), `hyprpaper.conf`, `hypridle.conf`, `hyprlock.conf`, `hyprenv.conf`. Monitores y atajos del portátil: `hardware/an515-57/home/.config/hypr/an515-57.lua` |
| `ags/` | Barra y menús propios (TypeScript + CSS), ver [10-ags](10-ags.md) |
| `mako/` | Notificaciones (colores, timeout, fuentes). Solo las de blueman con opciones (autorización / emparejamiento Bluetooth) no caducan y al hacer clic abren un menú fuzzel para elegir; al elegir se cierran. El resto (Slack, Claude Code...) se comporta como siempre |
| `kitty/` | Terminal kitty |
| `fuzzel/` | fuzzel (menús puntuales, p. ej. opciones de notificaciones de blueman; el launcher es el de ags) |
| `fish/` | Shell fish (`config.fish`, `fish_variables`); la de kitty. El alias `reparar_juegos` (disco del portátil) va en `hardware/an515-57/home/.config/fish/conf.d/an515-57.fish` |
| `~/.zshrc` · `~/.bashrc` · `~/.bash_profile` · `~/.profile` | zsh (con oh-my-zsh, tema agnoster), bash y variables de sesión. Las tres shells activan mise. Conservan las líneas de Volta (`~/.volta/bin`) por si se reinstala: sin esa carpeta no hacen nada. Van en `home/` (están en `~`, no en `.config`) |
| `fastfetch/` | Info del sistema |
| `micro/` | Editor micro (settings, bindings, colorschemes, syntax) |
| `gtk-3.0/` · `gtk-4.0/` | Tema GTK |
| `htop/` | htop |
| `waypaper/` | Gestor de fondos |
| `cachyos/` | Herramientas de CachyOS (`cachyos-pi`) |
| `Code/User/` | VS Code: `settings.json`, `keybindings.json`, `snippets/` y `extensions.txt` (lista de extensiones; `restore.sh` las instala). Sin perfiles ni extensiones copiadas |
| `espanso/` | Expansor de texto: `n''` → ñ, `a''` → á, `?''` → ¿… (teclado US). En kitty pega con `Ctrl+Shift+V` |
| `Kvantum/` · `qt5ct/` | Tema de las apps Qt |
| `brave-flags.conf` · `code-flags.conf` | Flags de arranque: Brave guarda contraseñas en gnome-keyring (`--password-store=gnome-libsecret`); VS Code corre nativo en Wayland (`--ozone-platform-hint=auto`) |
| `git/ignore` | Git: archivos ignorados en todos los repos (`.claude/settings.local.json`). `~/.gitconfig` no va en el repo: nombre, email y demás se configuran a mano en cada sistema |
| `mimeapps.list` | Apps por defecto (navegador, Slack, Postman, VLC para videos…) |
| `~/Pictures/` | Imágenes por defecto: `Wallpapers/gl-wallparper.jpg` (fondo de hyprpaper y waypaper) y `milkyway.jpg` (fondo de kitty). Van en `home/Pictures/`. El logo de fastfetch (`~/Pictures/rimurov1.png`) no va en el repo: sin él, fastfetch usa su logo por defecto |

## Detalle destacado

### Hyprland (`hypr/hyprland.lua`)

- Configuración en formato **Lua** (`hl.bind`, `hl.monitor`, `hl.config`, `hl.on`).
  El antiguo `hyprland.conf` ya no existe (Hyprland 0.57 solo lee el `.lua`).
- **Config del equipo**: monitores (`HDMI-A-1` 144 Hz principal + `eDP-1`), atajos de batería/ventilador y
  arranque propio van en `an515-57.lua` ([AN515-57](AN515-57.md)). `hyprland.lua` lo carga con
  `loadfile` + `pcall` solo si existe: si falta o falla, se ignora y el resto carga igual.
- **Secciones**: variables, monitores, reglas, entorno, opciones, autostart y atajos (agrupados por tema).
- **Variables**: `mainMod=SUPER`, `terminal=kitty`, `fileManager=nautilus`,
  `menu=ags request launcher`, `lockScreen`, `scripts` (= `~/.local/bin/`, sin rutas fijas al usuario).
- **Compose**: `kb_options=compose:ralt` (AltGr como tecla Compose).
- **Entorno**: además de las variables de sesión (`XDG_*`), variables que desactivan telemetría: `GK_CLI_NO_TELEMETRY=1`
  (GitKraken CLI, `gk`, lo lanza GitLens en VS Code; enviaba uso a `otel.gitkraken.com` y errores a Sentry) y
  `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` (Claude Code: telemetría a Datadog, informes de error y
  actualización automática; se actualiza con `claude update`). Las apps las heredan al arrancar: tras cambiarlas
  hay que cerrar sesión.
- **Autostart** (`hl.on("hyprland.start", ...)`): hyprpaper, ags-daemon, hypridle,
  cliphist (texto + imagen), gnome-keyring, polkit-kde-agent.
- **Binds**: ver `docs/06-atajos-teclado.md`.
- **Blur de menús de ags** (regla `ags-menus-blur`): `hl.layer_rule` con `match = { namespace = "^(launcher|powermenu|calendar|clipboard|wallpaper|quickbar)$" }`,
  `blur = true` e `ignore_alpha = 0.2` (solo se desenfoca el recuadro, no el resto transparente de la
  ventana a pantalla completa). La intensidad (`decoration.blur.size`) es global: también afecta a kitty
  (fondo semitransparente), por eso se deja en el valor por defecto. Cada menú usa su `name` como
  namespace de capa (`ags/ui/modal.ts`) y la barra usa `bar`.
- **Sin fondo por defecto**: `misc.force_default_wallpaper = 0`, `disable_hyprland_logo = true`,
  `background_color = 0x0b0820` (si no, al cambiar de wallpaper asoma un instante el de CachyOS).
- **Reglas Zoom**: `as_toolbar` flota; todas las ventanas de Zoom con `no_follow_mouse`
  (si no, cuando otro comparte pantalla la capa de anotación y la ventana principal se
  roban el foco en bucle y parpadean).

### ags (`ags/`)

Arquitectura completa, convenciones y cómo agregar un menú en [10-ags](10-ags.md). Resumen:
`app.tsx` (entrada) · `lib/` (utilidades) · `services/` (estado del sistema) · `ui/` (componentes
reutilizables, incluido `defineModal`) · `bar/` · `features/` (un menú por carpeta) · `styles/`
(variables de color en `theme.css`, clases compartidas en `base.css`).

### mako (`mako/config`)

- Timeout 8 s (crítico: persistente), fuente Hack 11, esquema de colores oscuro
  con esquinas redondeadas.
