# 02 · Restauración

## Script principal: `restore.sh`

```bash
bash restore.sh [--hardware]
```

- Sin argumentos → restaura solo la capa **genérica** (vale para cualquier PC).
- `--hardware` → además restaura la capa **específica** del Acer Nitro AN515-57
  (ver [AN515-57.md](AN515-57.md)).

## Qué hace (en orden)

1. **Carpeta personal** — copia `home/` entera sobre `~` (`cp -r home/. ~/`): configs de `.config`
   (carpetas y archivos sueltos), scripts de `.local/bin`, `.local/share` y `Desktop`. Sobrescribe
   esos archivos y no borra nada más.
2. **Paquetes oficiales** — `sudo pacman -S --needed <lista de packages/packages.txt>`.
3. **Paquetes AUR** — `yay -S --needed <lista de packages/packages-aur.txt>` (`yay` viene en
   `packages.txt`, del repo de CachyOS). Las listas van como argumentos, no por stdin, para que
   pacman/yay puedan preguntar en la terminal; si fallan se muestra un aviso y el script sigue.
4. **Extensiones de VS Code** — las de `home/.config/Code/User/extensions.txt` (si `code` está instalado).
5. **mise** — `mise install`: instala Node 26 y pnpm 11 (las versiones globales de `home/.config/mise/config.toml`).
   Las versiones de cada proyecto se instalan al entrar en él.
6. **oh-my-zsh** — si no existe `~/.oh-my-zsh`, lo instala con su script oficial
   (`--unattended --keep-zshrc`: no pisa el `.zshrc` del repo ni cambia la shell).
7. **espanso** — `espanso service register` (crea y habilita su servicio de usuario).
8. **Tema del login** — `system/usr/share/sddm/themes/hypr-lock` → `/usr/share/sddm/themes/` y
   `/etc/sddm.conf.d/theme.conf`.
9. **Hook de suspensión de ags** — `system/usr/lib/systemd/system-sleep/ags-restart.sh` →
   `/usr/lib/systemd/system-sleep/`, con el usuario y UID de quien ejecuta el script (ver [08](08-servicios.md)).
10. **Hardware** (solo con `--hardware`), desde `hardware/an515-57/`:
   - Paquetes de `packages/packages-aur.txt` (nbfc, límite de batería).
   - `home/` sobre `~` (`an515-57.lua`: monitores y atajos de Hyprland de este equipo).
   - nbfc: config del modelo → `/usr/share/nbfc/configs/` y `nbfc.json` → `/etc/nbfc/`.
   - `toggle-battery-limit.sh` → `/usr/local/bin/` y su permiso `battery-limit` → `/etc/sudoers.d/`
     (se valida con `visudo -c` antes de instalarlo: un sudoers con errores deja `sudo` inutilizable).
   - Xorg sin la NVIDIA como GPU secundaria → `/etc/X11/xorg.conf.d/`.

## Precondiciones

- Tener `sudo` y un AUR helper (`yay` o `paru`).
- Tener **Hyprland** como sesión (el `hyprland.lua` usa `~/.local/bin` y `ags`).
- Tras restaurar, instalar/verificar las dependencias nuevas que aparezcan en
  `docs/03-paquetes.md` (p. ej. `satty` para capturas).

## Notas

- De `system/`, `restore.sh` instala el tema del login y el hook de suspensión de ags. El resto
  (`snapper`, `plymouthd.conf` y el servicio de arch-sense) queda como respaldo y se copia a mano si hace
  falta: la ruta dentro de `system/` es la de destino.
