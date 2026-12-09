-- Hyprland config (Lua). Formato Lua desde 0.55; el antiguo hyprland.conf ya no se lee (0.57).
-- Secciones: variables, config del equipo, reglas, entorno, opciones, autostart, atajos.

local mainMod     = "SUPER"
local terminal    = "kitty"
local fileManager = "nautilus"
local menu        = "ags request launcher"
local lockScreen  = "pidof hyprlock || hyprlock"
local scripts     = os.getenv("HOME") .. "/.local/bin/"  -- scripts del repo (home/.local/bin)

----------------------
---- CONFIG DEL EQUIPO ----
----------------------
-- Monitores, atajos y arranque propios del equipo (hardware/an515-57/home/.config/hypr/an515-57.lua,
-- la copia `restore.sh --hardware`). Sin ese archivo, Hyprland configura los monitores solo.
local hardwareConfigPath = os.getenv("HOME") .. "/.config/hypr/an515-57.lua"
-- loadfile + pcall: si el archivo falta o tiene un error, se ignora y el resto de la config carga igual
-- (un error sin capturar cortaría hyprland.lua y dejaría la sesión sin atajos).
local loadHardwareConfig = loadfile(hardwareConfigPath)
local loaded, hardwareConfig = pcall(loadHardwareConfig or error, mainMod)
local hardware = (loaded and type(hardwareConfig) == "table" and hardwareConfig) or { startup = {} }
hardware.startup = hardware.startup or {}

----------------------
---- RULES ----
----------------------
-- Zoom: hacer flotar la barra de controles de la reunion (as_toolbar) en vez de apilarla
hl.window_rule({ name = "zoom-meeting-controls", match = { title = "as_toolbar" }, float = true })
-- Zoom: al compartir pantalla otra persona, la capa de anotacion (lapiz/flechas) y la ventana
-- principal se roban el foco en bucle con follow_mouse = 1 (parpadeo). Zoom solo toma foco con clic.
hl.window_rule({ name = "zoom-no-follow-mouse", match = { class = "^[Zz]oom.*" }, no_follow_mouse = true })

-- Blur de los menús de ags. Cada modal usa su nombre como namespace de capa (ags/ui/modal.ts).
-- ignore_alpha: solo desenfoca los recuadros (fondo 0.25), no el resto transparente de la ventana a pantalla completa.
-- La intensidad (decoration.blur.size) es global y también afecta a kitty: se deja la de por defecto.
hl.layer_rule({
    name = "ags-menus-blur",
    match = { namespace = "^(launcher|powermenu|calendar|clipboard|wallpaper|quickbar|snitchcentinel-prompt)$" },
    blur = true,
    ignore_alpha = 0.2,
})

----------------------
---- ENVIRONMENT ----
----------------------
hl.env("XDG_CURRENT_DESKTOP", "Hyprland")
hl.env("XDG_SESSION_TYPE", "wayland")
hl.env("XDG_SESSION_DESKTOP", "Hyprland")
-- Telemetría desactivada (no cambia nada de cómo funcionan; las apps lo heredan al arrancar → cerrar sesión)
-- GitKraken CLI (lo usa GitLens en VS Code): enviaba uso a otel.gitkraken.com y errores a Sentry
hl.env("GK_CLI_NO_TELEMETRY", "1")
-- Claude Code: sin telemetría (Datadog), informes de error ni actualización automática (actualizar: claude update)
hl.env("CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC", "1")

----------------------
---- CONFIG ----
----------------------
hl.config({
    input = {
        follow_mouse = 1,
        kb_options   = "compose:ralt",
    },
    layers = {
        layers_hog_keyboard_focus = false,
    },
    misc = {
        -- sin fondo/logo propio de Hyprland (en CachyOS es su imagen de marca): se veía un instante
        -- al cambiar de wallpaper, mientras hyprpaper carga la imagen nueva; ahora se ve este color liso
        force_default_wallpaper = 0,
        disable_hyprland_logo   = true,
        background_color        = 0x0b0820,
        -- si hyprlock se cae, permite relanzarlo en vez de quedar en la pantalla roja
        allow_session_lock_restore = true,
    },
    render = {
        -- no cambiar solo a HDR al poner algo en pantalla completa (causa pantallazo negro);
        -- el modo de color lo elijo a mano desde el monitor
        cm_auto_hdr = 0,
    },
})

----------------------
---- AUTOSTART ----
----------------------
hl.on("hyprland.start", function()
    for _, command in ipairs(hardware.startup) do hl.exec_cmd(command) end
    hl.exec_cmd("hyprpaper")
    hl.exec_cmd(scripts .. "ags-daemon")
    hl.exec_cmd("gnome-keyring-daemon --start --components=secrets")
    hl.exec_cmd("/usr/lib/polkit-kde-authentication-agent-1")
    hl.exec_cmd("xhost +si:localuser:root")
    hl.exec_cmd("hypridle")
    hl.exec_cmd("wl-paste --type text --watch cliphist store")
    hl.exec_cmd("wl-paste --type image --watch cliphist store")
end)

----------------------
---- KEYBINDS ----
----------------------
-- Apps y menús de ags
hl.bind(mainMod .. " + Q",           hl.dsp.exec_cmd(terminal))
hl.bind(mainMod .. " + E",           hl.dsp.exec_cmd(fileManager))
hl.bind(mainMod .. " + R",           hl.dsp.exec_cmd(menu))
hl.bind(mainMod .. " + D",           hl.dsp.exec_cmd(menu))
hl.bind(mainMod .. " + V",           hl.dsp.exec_cmd("ags request clipboard"))
-- Barra rápida: calculadora, abrir URL o buscar en la web
hl.bind(mainMod .. " + space",       hl.dsp.exec_cmd("ags request quickbar"))
-- SnitchCentinel (firewall OpenSnitch): app aparte en apps/snitchcentinel del repo, ventana normal con su propia instancia de AGS
hl.bind(mainMod .. " + N",           hl.dsp.exec_cmd("ags request -i snitchcentinel toggle"))
hl.bind(mainMod .. " + SHIFT + T",   hl.dsp.exec_cmd(scripts .. "nautilus-open-terminal"))

-- Ventanas
hl.bind(mainMod .. " + C",             hl.dsp.window.close())
hl.bind(mainMod .. " + SHIFT + space", hl.dsp.window.float({ action = "toggle" }))
hl.bind(mainMod .. " + B",             hl.dsp.window.swap({ next = true }))
-- mode 1 = maximizar (ocupa el layout, la app no entra en modo F11)
hl.bind(mainMod .. " + F",             hl.dsp.window.fullscreen({ mode = 1 }))
hl.bind(mainMod .. " + left",          hl.dsp.focus({ direction = "left" }))
hl.bind(mainMod .. " + right",         hl.dsp.focus({ direction = "right" }))
hl.bind(mainMod .. " + up",            hl.dsp.focus({ direction = "up" }))
hl.bind(mainMod .. " + down",          hl.dsp.focus({ direction = "down" }))

-- Workspaces 1..10 (tecla 0 = workspace 10)
for i = 1, 10 do
    local key = i % 10
    hl.bind(mainMod .. " + " .. key,         hl.dsp.focus({ workspace = i }))
    hl.bind(mainMod .. " + SHIFT + " .. key, hl.dsp.window.move({ workspace = i }))
end

-- Sesión y sistema
-- Bloquear sesion (como Win + L), las apps quedan abiertas
hl.bind(mainMod .. " + L",           hl.dsp.exec_cmd(lockScreen))
hl.bind(mainMod .. " + M",           hl.dsp.exec_cmd("command -v hyprshutdown >/dev/null 2>&1 && hyprshutdown || hyprctl dispatch 'hl.dsp.exit()'"))
-- Remedio rapido si el teclado queda "agarrado" (re-enfoca al monitor bajo el cursor)
hl.bind(mainMod .. " + SHIFT + F",   hl.dsp.exec_cmd(scripts .. "fix-focus.sh"))
-- Ocultar/mostrar la barra "compartiendo pantalla" de Chromium (su boton Hide esta roto en Wayland)
hl.bind(mainMod .. " + SHIFT + H",   hl.dsp.exec_cmd(scripts .. "meetbar"))

-- Capturas de pantalla
hl.bind(mainMod .. " + Print",         hl.dsp.exec_cmd(scripts .. "screenshot.sh region"))
hl.bind(mainMod .. " + SHIFT + Print", hl.dsp.exec_cmd(scripts .. "screenshot.sh full"))
hl.bind(mainMod .. " + ALT + Print",   hl.dsp.exec_cmd(scripts .. "screenshot.sh window"))

-- Audio y brillo (repeating == antigua "binde")
hl.bind("XF86AudioRaiseVolume",  hl.dsp.exec_cmd(scripts .. "volume.sh up"),       { repeating = true })
hl.bind("XF86AudioLowerVolume",  hl.dsp.exec_cmd(scripts .. "volume.sh down"),     { repeating = true })
hl.bind("XF86AudioMute",         hl.dsp.exec_cmd(scripts .. "volume.sh mute"))
hl.bind("XF86MonBrightnessUp",   hl.dsp.exec_cmd(scripts .. "brightness.sh up"),   { repeating = true })
hl.bind("XF86MonBrightnessDown", hl.dsp.exec_cmd(scripts .. "brightness.sh down"), { repeating = true })
