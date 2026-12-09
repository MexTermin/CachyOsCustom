# CachyosSetup

Configuración y backup de **CachyOS** (Arch-based) con Hyprland: una parte **genérica**
(cualquier PC) y otra **exclusiva del Acer Nitro AN515-57** que se instala aparte.

## Estructura

Cada carpeta se nombra por **a dónde va** lo que contiene; dentro, la ruta es la misma que en el
sistema (`home/.config/kitty/` → `~/.config/kitty/`, `system/etc/…` → `/etc/…`).

```
CachyosSetup/
├── README.md              este índice
├── restore.sh             restaura todo (ver docs/02)
├── docs/                  documentación
├── home/                  → ~  (tu carpeta personal)
│   ├── .zshrc .bashrc .bash_profile .profile   shells (las tres activan mise)
│   ├── .config/           configs de apps: hypr, ags, kitty, fish, espanso, git, mise, Code…
│   ├── .local/bin/        scripts propios (capturas, volumen, brillo, ags-daemon…)
│   ├── .local/share/      extensión de Nautilus "Abrir terminal aquí"
│   └── Desktop/           accesos del escritorio
├── system/                → /  (archivos del sistema; requieren sudo)
│   ├── etc/               snapper, plymouth
│   └── usr/               tema del login (SDDM), hook de suspensión de ags, servicio de arch-sense
├── apps/                  apps propias independientes (cada una con su README e install.sh; se pueden sacar a su repo)
│   └── snitchcentinel/    SnitchCentinel: interfaz de OpenSnitch con AGS (conexiones, permisos, reglas, estadísticas; Super + N)
├── packages/              listas de lo que se instala
│   ├── packages.txt       paquetes oficiales (solo lo básico)
│   ├── packages-aur.txt   paquetes del AUR
│   └── enabled-*.txt      servicios habilitados (sistema y usuario)
└── hardware/
    └── an515-57/          solo para el Acer Nitro AN515-57 (restore.sh --hardware)
        ├── home/          → ~  (monitores y atajos de Hyprland de este equipo)
        ├── system/        → /  (ventilador nbfc, límite de batería, sudoers, Xorg)
        └── packages/      paquetes y servicios de este equipo
```

## Restauración

```bash
bash restore.sh            # genérico: home/ + packages/ + tema del login (cualquier PC)
bash restore.sh --hardware # + hardware/an515-57/
```

## Documentación

**Genérico (portable):**

1. [Introducción](docs/01-introduccion.md) — propósito y separación genérico/hardware
2. [Restauración](docs/02-restauracion.md) — cómo restaurar con `restore.sh`
3. [Paquetes](docs/03-paquetes.md) — paquetes oficiales y AUR
4. [Stack de software](docs/04-stack-software.md) — componentes instalados
5. [Configuraciones](docs/05-configuraciones.md) — qué hace cada carpeta de `.config`
6. [Atajos de teclado](docs/06-atajos-teclado.md) — binds de Hyprland
7. [Scripts](docs/07-scripts.md) — scripts de `~/.local/bin`
8. [Servicios](docs/08-servicios.md) — servicios de sistema y usuario
9. [mise](docs/09-mise.md) — versiones de Node/npm por proyecto (sustituye a Volta)
10. [ags](docs/10-ags.md) — arquitectura de la barra y los menús propios, convenciones y cómo extenderlos

**Específico del hardware:**

- [AN515-57](docs/AN515-57.md) — Acer Nitro AN515-57 (nbfc, batería, sudoers, atajos)
