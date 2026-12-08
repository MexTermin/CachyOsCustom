# 01 · Introducción

## Propósito

`CachyosSetup` es un respaldo modular de una instalación de **CachyOS** (Arch-based).

El repositorio separa en dos capas todo lo almacenado:

1. **Genérico / portable** — configs que valen para cualquier PC con CachyOS + Hyprland
   (barra ags, terminal, shell, atajos, paquetes de software, scripts, etc.).
   Vive en `home/` (→ `~`), `system/` (→ `/`) y `packages/`.
2. **Específico del hardware** — lo que depende de la máquina concreta (el portátil
   Acer Nitro AN515-57: control de ventilador nbfc, límite de batería, sudoers).
   Vive en `hardware/an515-57/` (con la misma división `home/`, `system/`, `packages/`) y se
   instala **aparte** con `restore.sh --hardware`.

El objetivo es doble:

1. **Restaurar** el sistema a su estado actual tras un formateo o cambio de máquina.
2. **Documentar** qué hay instalado y cómo está configurado, sin depender de la memoria.

## Qué es qué

| Si vas a instalar en… | Capa | Ver |
|---|---|---|
| Cualquier PC (misma distro) | Genérico (`home/` + `system/` + `packages/`) | docs 02–10 |
| El Acer Nitro AN515-57 | Además, específico (`hardware/an515-57/`) | [AN515-57.md](AN515-57.md) |

## Dónde va cada cosa nueva

Antes de añadir un paquete, config, servicio o paso manual, pregúntate si serviría igual en otra PC:

- **Sí** → capa genérica (`home/`, `system/`, `packages/`).
- **No, depende de este portátil** (ventiladores, batería, GPU NVIDIA, monitores, workarounds de
  arranque…) → `hardware/an515-57/` y se documenta en [AN515-57.md](AN515-57.md). Esto incluye
  las **dependencias** de esos paquetes (p. ej. `acpi_call-dkms` para `nbfc-linux`).

## Si cambias de equipo

- **Restaurar en otra PC**: `bash restore.sh` sin `--hardware`. Nada de `hardware/an515-57/` se instala.
- **Nuevo equipo con cosas propias**: crea `hardware/<modelo>/` con la misma división
  (`home/`, `system/`, `packages/`) y su doc en `docs/<MODELO>.md`. `restore.sh` tiene la ruta
  `hardware/an515-57` fija en la sección `--hardware`, así que hay que cambiarla (o generalizarla
  si se usan varios equipos a la vez).

## Componentes clave (genéricos)

- **WM/Compositor**: Hyprland (config en `hyprland.lua`, formato Lua desde 0.55;
  el formato `.conf` se elimina en 0.57)
- **Barra/UI**: ags (Aylur's GTK Shell) con widgets en TypeScript
- **Notificaciones**: mako
- **Terminal**: kitty
- **Launcher**: propio de ags (recientes, fijadas y botones de energía)
- **Shell**: fish
- **Capturas de pantalla**: grim + slurp + satty + wl-clipboard + cliphist

Consulta el resto de secciones para el detalle.
