#!/bin/bash
# Instala opensnitch-ags para el usuario actual (sin sudo). Uso:
#   ./install.sh              instala o actualiza, y arranca los servicios
#   ./install.sh --uninstall  lo quita (las reglas de OpenSnitch se quedan: son del demonio)
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
BIN="$HOME/.local/bin"
SHARE="${XDG_DATA_HOME:-$HOME/.local/share}/opensnitch-ags"
UNITS="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
SERVICES=(opensnitch-ags-bridge.service opensnitch-ags-ui.service)

if [ "$1" = "--uninstall" ]; then
    systemctl --user disable --now "${SERVICES[@]}" 2>/dev/null || true
    rm -f "$BIN/opensnitch-ags-bridge" "${SERVICES[@]/#/$UNITS/}"
    rm -rf "$SHARE"
    systemctl --user daemon-reload
    echo "opensnitch-ags desinstalado."
    exit 0
fi

missing=()
command -v ags >/dev/null || missing+=("ags (Aylur's GTK Shell v3, en Arch: aylurs-gtk-shell-git del AUR)")
python3 -c "import grpc; from opensnitch.proto import ui_pb2" >/dev/null 2>&1 || missing+=("opensnitch (trae el demonio y los módulos gRPC de Python)")
if [ ${#missing[@]} -gt 0 ]; then
    printf 'Falta instalar:\n'; printf '  - %s\n' "${missing[@]}"; exit 1
fi

install -Dm755 "$SRC/bridge/opensnitch-ags-bridge" "$BIN/opensnitch-ags-bridge"
# La interfaz se compila a un solo archivo propio. Con "ags run" todas las instancias de AGS compilan a
# /run/user/<uid>/ags.js: si otra configuración de AGS arranca a la vez, esta podría cargar el código de la otra.
mkdir -p "$SHARE"
rm -rf "$SHARE/ui"  # instalaciones anteriores copiaban el código fuente
# "ags bundle" genera un script que extrae el JS (base64) a un archivo temporal y lo ejecuta: se extrae aquí
# una vez, a un archivo propio, y el servicio lo ejecuta con gjs.
bundle="$(mktemp)"
ags bundle "$SRC/ui/app.ts" "$bundle" -g 3 >/dev/null
sed -n '/<<EOF/,/^EOF$/p' "$bundle" | sed '1d;$d' | base64 --decode > "$SHARE/opensnitch-ags.js"
rm -f "$bundle" "$SHARE/opensnitch-ags"
[ -s "$SHARE/opensnitch-ags.js" ] || { echo "Error: no se pudo compilar la interfaz con ags bundle"; exit 1; }
for unit in "${SERVICES[@]}"; do install -Dm644 "$SRC/systemd/$unit" "$UNITS/$unit"; done
systemctl --user daemon-reload
systemctl --user enable "${SERVICES[@]}"
systemctl --user restart "${SERVICES[@]}"

echo "opensnitch-ags instalado."
systemctl is-active --quiet opensnitchd || echo "AVISO: opensnitchd no está activo: sudo systemctl enable --now opensnitchd"
pgrep -f "bin/opensnitch-ui" >/dev/null && echo "AVISO: cierra opensnitch-ui: compite por el mismo socket que el puente"
echo "Abre la interfaz con: ags request -i opensnitch-ags toggle  (asígnalo a un atajo de teclado)"
