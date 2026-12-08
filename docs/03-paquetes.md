# 03 · Paquetes

Los paquetes instalados están registrados (sin duplicar aquí) en:

| Archivo | Contenido |
|---|---|
| `packages/packages.txt` | Paquetes de los repos oficiales (CachyOS/extra), orden alfabético. **Solo oficiales**: si un nombre no existe en los repos, `pacman` cancela la instalación entera |
| `packages/packages-aur.txt` | Paquetes del AUR |
| `hardware/an515-57/packages/packages-aur.txt` | Paquetes AUR solo del AN515-57 (`acpi_call-dkms`, `nbfc-linux`, `acer-wmi-battery-dkms-git`); los instala `restore.sh --hardware` |

## Paquetes AUR destacados

- `aylurs-gtk-shell-git`, `libastal-git`, `libastal-4-git`, `libastal-io-git` — ags (UI)
- `arch-sense` — sensor/telemetría del sistema
- `visual-studio-code-bin`, `postman-bin`, `slack-desktop`, `zoom` — apps de trabajo
- `espanso-wayland-bin` — expansor de texto (tildes y ñ con teclado US)

> Los paquetes específicos del hardware (`nbfc-linux`, `acer-wmi-battery-dkms-git`)
> se documentan en [AN515-57.md](AN515-57.md).

## Dependencias del flujo de captura de pantalla

El comando de screenshot (`Super+Print`) usa estas herramientas (todas en repos oficiales):

| Paquete | Uso |
|---|---|
| `grim` | captura de pantalla (Wayland) |
| `slurp` | selección de región |
| `satty` | anotación/edición post-captura |
| `wl-clipboard` | copiar al portapapeles (`wl-copy`) |
| `cliphist` | historial de portapapeles |
| `jq` | parseo de geometría de ventana (JSON de `hyprctl`) |

## Otras dependencias de la configuración

| Paquete | Uso |
|---|---|
| `wtype` | pegar desde Super + V (simula `Ctrl+V`) |
| `libqalculate` | calculadora de la barra rápida (`qalc`, Super + Espacio) |
| `espanso-wayland-bin` (AUR) | tildes y ñ con teclado US |

> `satty` se añadió a `packages.txt` al introducir la anotación de capturas.

## Mantener la lista

Las listas guardan solo lo **básico del sistema** y lo que necesita la configuración del repo
(Hyprland, ags, capturas, portapapeles…), no todo lo instalado: las apps que se usan de forma
puntual (juegos, VMs, navegadores extra…) se instalan a mano cuando hagan falta.

Al agregar algo que la configuración necesita (p. ej. `cliphist` y `wtype` para Super + V), sumarlo a
mano a la lista que corresponda. Para ver qué hay instalado que no está en las listas:

```bash
comm -13 <(sort packages/packages.txt) <(pacman -Qqen | sort)
comm -13 <(sort packages/packages-aur.txt hardware/an515-57/packages/packages-aur.txt) <(pacman -Qqem | sort)
```

Antes de guardar cambios en las listas, comprobar que cada una tiene lo que debe:

```bash
# debe no imprimir nada: todo packages.txt existe en los repos oficiales
for p in $(cat packages/packages.txt); do pacman -Si "$p" >/dev/null 2>&1 || echo "no es oficial: $p"; done
```

## Instalado fuera de pacman

| Qué | Cómo se instala |
|---|---|
| Node / npm / pnpm | con **mise** (`mise install`, versiones globales en `home/.config/mise/config.toml`: Node 26, pnpm 11); `mise` es de los repos |
| oh-my-zsh | script oficial, lo ejecuta `restore.sh` si falta `~/.oh-my-zsh` |

El resto de lo instalado con `curl` (Claude Code, Antigravity, opencode, .NET, Rust, Bun) no es
básico: se instala a mano cuando haga falta.

