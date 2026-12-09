#!/bin/bash
# Restaura la configuración de CachyOS + Hyprland desde este repo.
# Uso: bash restore.sh [--hardware]
#   --hardware  Incluye lo exclusivo del Acer Nitro AN515-57 (hardware/an515-57/)
#
# Estructura que usa (ver README.md):
#   home/       → se copia sobre ~ (configs, scripts, escritorio)
#   packages/   → listas de paquetes a instalar
#   system/     → archivos del sistema (tema del login)
#   hardware/an515-57/{home,packages,system} → lo mismo, solo de este equipo

set -e
BASE="$(cd "$(dirname "$0")" && pwd)"

# 1. Carpeta personal: home/ se copia entera sobre ~ (sobrescribe esos archivos, no borra nada más)
echo "=== Copiando home/ a $HOME ==="
cp -r "$BASE/home/." "$HOME/"

# 2. Paquetes
echo ""
echo "=== Instalando paquetes ==="
# Las listas se pasan como argumentos (no por stdin) para que pacman/yay puedan preguntar en la terminal.
# Si falla, se avisa y se sigue: pacman cancela TODO si un solo nombre no existe en los repos, por eso
# packages.txt solo lleva paquetes oficiales y los del AUR van en packages-aur.txt.
mapfile -t official_packages < "$BASE/packages/packages.txt"
mapfile -t aur_packages < "$BASE/packages/packages-aur.txt"
echo "Paquetes oficiales (${#official_packages[@]}):"
sudo pacman -S --needed "${official_packages[@]}" || echo "AVISO: pacman falló, revisa el mensaje de arriba"
echo "Paquetes AUR (${#aur_packages[@]}, con yay):"
yay -S --needed "${aur_packages[@]}" || echo "AVISO: yay falló, revisa el mensaje de arriba"

# Extensiones de VS Code (después de los paquetes: necesita code instalado)
if command -v code >/dev/null; then
    echo "Instalando extensiones de VS Code..."
    xargs -r -n1 code --install-extension < "$BASE/home/.config/Code/User/extensions.txt" >/dev/null || true
fi

# mise: instala las versiones globales de home/.config/mise/config.toml (Node 26, pnpm 11).
# Las de cada proyecto (mise.toml / .nvmrc) se instalan al entrar en él.
if command -v mise >/dev/null; then
    echo "Instalando herramientas de mise (Node, pnpm)..."
    mise install || true
fi

# oh-my-zsh (tema y plugins de zsh; lo carga home/.zshrc). No es un paquete: se instala con su script
# oficial. --keep-zshrc: no pisa el .zshrc ya copiado; --unattended: no cambia la shell ni abre zsh.
if [ ! -d "$HOME/.oh-my-zsh" ]; then
    echo "Instalando oh-my-zsh..."
    sh -c "$(curl -fsSL https://raw.githubusercontent.com/ohmyzsh/ohmyzsh/master/tools/install.sh)" "" --unattended --keep-zshrc \
        || echo "AVISO: no se pudo instalar oh-my-zsh"
fi

# espanso (tildes y ñ con teclado US): crea y habilita su servicio de usuario
if command -v espanso >/dev/null; then
    espanso service register || true
fi

# SnitchCentinel: interfaz propia de OpenSnitch (Super + N). Es una app aparte en apps/, con su propio instalador
# (copia a ~/.local y arranca sus servicios de usuario). El demonio opensnitchd hay que activarlo a mano (ver docs/08).
echo "Instalando SnitchCentinel..."
bash "$BASE/apps/snitchcentinel/install.sh" || echo "AVISO: no se pudo instalar SnitchCentinel, revisa el mensaje de arriba"

# 3. Sistema: tema del login (SDDM, mismo estilo que hyprlock), sin autologin, y hook de suspensión
echo ""
echo "=== Instalando tema SDDM hypr-lock ==="
sudo cp -r "$BASE/system/usr/share/sddm/themes/hypr-lock" /usr/share/sddm/themes/
sudo mkdir -p /etc/sddm.conf.d
printf '[Theme]\nCurrent=hypr-lock\n' | sudo tee /etc/sddm.conf.d/theme.conf >/dev/null

# Hook de suspensión: cierra ags antes de suspender y ags-daemon lo relanza al volver (si no, la
# barra queda rota tras el resume). Lleva el usuario escrito: se ajusta al que ejecuta este script.
echo "Instalando hook de suspensión de ags..."
sed -e "s/^USER_NAME=.*/USER_NAME=\"$(id -un)\"/" -e "s/^USER_UID=.*/USER_UID=$(id -u)/" \
    "$BASE/system/usr/lib/systemd/system-sleep/ags-restart.sh" \
    | sudo install -m 755 /dev/stdin /usr/lib/systemd/system-sleep/ags-restart.sh

# 4. Hardware: Acer Nitro AN515-57 (solo con --hardware)
if [ "$1" = "--hardware" ]; then
    echo ""
    echo "=== Restaurando lo exclusivo del Acer Nitro AN515-57 ==="
    H="$BASE/hardware/an515-57"

    # Paquetes: nbfc (ventilador) y límite de batería. acpi_call-dkms va en la lista porque nbfc-linux
    # pide acpi_call y el de los repos arrastra el kernel `linux` de Arch (sin módulos NVIDIA)
    mapfile -t hardware_packages < "$H/packages/packages-aur.txt"
    yay -S --needed "${hardware_packages[@]}" || echo "AVISO: yay falló, revisa el mensaje de arriba"

    # Hyprland: monitores, atajos de batería/ventilador y arranque de este equipo (lo carga hyprland.lua)
    cp -r "$H/home/." "$HOME/"

    # nbfc: config del ventilador de este modelo
    sudo cp "$H/system/usr/share/nbfc/configs/Acer Nitro AN515-57.json" /usr/share/nbfc/configs/
    sudo cp "$H/system/etc/nbfc/nbfc.json" /etc/nbfc/ 2>/dev/null || true

    # Límite de batería: script + permiso de sudo sin contraseña para Super + Shift + B
    sudo install -m 755 "$H/system/usr/local/bin/toggle-battery-limit.sh" /usr/local/bin/
    # se valida antes de instalar: un sudoers con errores deja sudo inutilizable
    # (el archivo lleva USUARIO como marcador: se cambia por quien ejecuta este script)
    SUDOERS_TMP="$(mktemp)"
    sed "s/^USUARIO /$(id -un) /" "$H/system/etc/sudoers.d/battery-limit" > "$SUDOERS_TMP"
    sudo visudo -cf "$SUDOERS_TMP"
    sudo install -m 440 -o root -g root "$SUDOERS_TMP" /etc/sudoers.d/battery-limit
    rm -f "$SUDOERS_TMP"

    # Xorg (solo lo usa el login de SDDM) sin la NVIDIA como GPU secundaria: evita que se caiga al arrancar
    sudo mkdir -p /etc/X11/xorg.conf.d
    sudo cp "$H/system/etc/X11/xorg.conf.d/20-sin-gpu-secundaria.conf" /etc/X11/xorg.conf.d/
fi

echo ""
echo "=== Restauración completa ==="
