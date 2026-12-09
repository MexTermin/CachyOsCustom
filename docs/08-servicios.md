# 08 · Servicios

## Servicios de sistema (habilitados)

Registrados en `packages/enabled-services.txt`:

- **Red**: `NetworkManager`, `systemd-resolved`, `cachyos-iw-set-regdomain.path`
- **Bluetooth**: `bluetooth`
- **Energía**: `tlp`, `nvidia-powerd`, `switcheroo-control`
- **Pantalla**: `sddm` (display manager), **sin autologin**. No crear
  `/etc/sddm.conf.d/autologin.conf`: el `sddm-helper` del autologin crashea a los
  pocos segundos, SDDM muestra el greeter igual y el Hyprland del autologin queda
  vivo en tty1. Su `ags-daemon` bloquea al de la sesión real, y esta arranca sin barra.
  SDDM lee **todos** los archivos de `/etc/sddm.conf.d/` (no solo `*.conf`): renombrar el
  archivo a `.disabled` no lo desactiva; hay que sacarlo de esa carpeta o borrarlo.
  No instalar ni habilitar `ly` (el instalador de CachyOS lo dejó habilitado en `ly@tty2` junto
  a SDDM): compite con SDDM por la VT2, el primer Xorg de SDDM falla (`Switching VT failed`) y
  la pantalla de login se relanza. Se desinstaló.
- **Varios**: `ananicy-cpp` (scheduler), `arch-sense`, `avahi-daemon`, `docker`,
  `lm_sensors`, `ufw` (firewall), `systemd-timesyncd`, `getty@`
- **Mantenimiento**: `fstrim.timer`, `snapper-cleanup.timer`, `cachyos-rate-mirrors.timer`,
  `limine-snapper-sync.service`

> El servicio `nbfc_service` (ventilador) es específico del AN515-57: está en
> `hardware/an515-57/packages/enabled-services.txt` y se cubre en
> [AN515-57.md](AN515-57.md).

## Servicios de usuario (habilitados)

Registrados en `packages/enabled-user-services.txt`:

- `wireplumber`, `pipewire`, `pipewire-pulse` (audio)
- `espanso` (expansor de texto: tildes y ñ con teclado US; config en `home/.config/espanso/`).
  Lo registra `restore.sh` con `espanso service register`
- `xdg-user-dirs`
- `opensnitch-ags-bridge` y `opensnitch-ags-ui` (interfaz de OpenSnitch, `Super + N`): los instala
  `apps/opensnitch-ags/install.sh`, que llama `restore.sh`. Necesitan también el servicio de sistema
  `opensnitchd` (`sudo systemctl enable --now opensnitchd`). Ver [apps/opensnitch-ags](../apps/opensnitch-ags/README.md)
- `gnome-keyring-daemon.socket`, `p11-kit-server.socket`

`hyprpaper` (fondo) no es un servicio: lo arranca Hyprland en el autostart de `hyprland.lua`.

## Suspend / resume (ags)

- `system/usr/lib/systemd/system-sleep/ags-restart.sh` — hook de systemd (lo instala `restore.sh`,
  ajustando `USER_NAME`/`USER_UID` al usuario que lo ejecuta):
  - `pre`: crea `/tmp/ags-sleeping` y mata `ags`.
  - `post`: borra el flag; `~/.local/bin/ags-daemon` reinicia `ags` (con 3 s de margen
    para que Hyprland re-inicialice los monitores).
- `ags/bar/bar-manager.ts` re-sincroniza las barras al detectar monitores (`notify::monitors` +
  polling de `hyprctl`), y re-mapea la barra si su layer surface se pierde tras
  apagar/encender un monitor, para que la barra del segundo monitor aparezca sola
  tras el resume o un re-encendido del display.
