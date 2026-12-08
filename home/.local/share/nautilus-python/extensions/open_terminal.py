# Nautilus: "Abrir terminal aquí" (kitty) y "Abrir con VS Code" en el clic derecho,
# tanto sobre una carpeta como sobre el espacio vacío de la carpeta actual.
# Requiere el paquete nautilus-python. Reiniciar nautilus tras cambios: nautilus -q
import subprocess

from gi.repository import GObject, Nautilus

# Mismos parámetros que el Exec de /usr/share/applications/code.desktop
VSCODE = ["code", "--password-store=gnome-libsecret", "--ozone-platform-hint=auto",
          "--disable-telemetry"]

ACTIONS = [
    ("Terminal", "Abrir terminal aquí", lambda p: ["kitty", "--directory", p]),
    ("VSCode", "Abrir con VS Code", lambda p: VSCODE + [p]),
]


def _items(kind, path):
    items = []
    for key, label, cmd in ACTIONS:
        item = Nautilus.MenuItem(name=f"OpenHere::{key}::{kind}", label=label)
        item.connect("activate", lambda *_, c=cmd(path): subprocess.Popen(
            c, start_new_session=True))
        items.append(item)
    return items


class OpenHere(GObject.GObject, Nautilus.MenuProvider):
    def get_file_items(self, files):
        if len(files) == 1 and files[0].is_directory():
            path = files[0].get_location().get_path()  # None en ubicaciones remotas
            if path:
                return _items("file", path)
        return []

    def get_background_items(self, folder):
        path = folder.get_location().get_path()
        return _items("background", path) if path else []
