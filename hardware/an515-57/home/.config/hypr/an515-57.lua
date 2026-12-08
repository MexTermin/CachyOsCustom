-- Configuración de Hyprland solo para este equipo: Acer Nitro AN515-57 + monitor externo por HDMI.
-- La carga hyprland.lua si existe (la copia `restore.sh --hardware`); en otro equipo no se usa y
-- Hyprland configura los monitores solo. Ver docs/AN515-57.md.

local mainMod = ...  -- lo pasa hyprland.lua

----------------------
---- MONITORS ----
----------------------
-- highrr: la frecuencia más alta que el monitor soporte (144 en el mío); auto-left: se ajusta al ancho real
hl.monitor({ output = "HDMI-A-1", mode = "highrr",    position = "auto-left", scale = 1 })
hl.monitor({ output = "eDP-1",    mode = "preferred", position = "0x0",       scale = 1 })

hl.workspace_rule({ workspace = "1", monitor = "HDMI-A-1", default = true })

----------------------
---- ENVIRONMENT ----
----------------------
-- RTX como GPU principal deshabilitado: crashea Hyprland en initServer con el driver nvidia open
-- hl.env("AQ_DRM_DEVICES", "/dev/dri/by-path/pci-0000:01:00.0-card:/dev/dri/by-path/pci-0000:00:02.0-card")

----------------------
---- KEYBINDS ----
----------------------
-- Límite de batería (80 %) y ventilador (nbfc): paquetes y script en hardware/an515-57/
hl.bind(mainMod .. " + SHIFT + B", hl.dsp.exec_cmd("sudo /usr/local/bin/toggle-battery-limit.sh"))
hl.bind(mainMod .. " + F11",       hl.dsp.exec_cmd("nbfc set -s 100"))
hl.bind(mainMod .. " + F12",       hl.dsp.exec_cmd("nbfc set -a"))

-- Comandos para el autostart de hyprland.lua: arrancar con el foco y como pantalla principal el monitor externo
return {
    startup = {
        "hyprctl dispatch 'hl.dsp.focus({ monitor = \"HDMI-A-1\" })'",
        "xrandr --output HDMI-A-1 --primary",
    },
}
