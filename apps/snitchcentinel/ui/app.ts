import App from "ags/gtk3/app"
import GLib from "gi://GLib?version=2.0"
import { closeFirewall, openFirewall, toggleFirewall } from "./firewall"
import { startFirewallWatcher } from "./firewall/bridge"
import { startFirewallPrompts } from "./firewall/prompt"
import { THEMES, buildCss } from "./styles"

// tema elegido: `ags request -i snitchcentinel theme <id>` lo cambia y lo guarda aquí
const THEME_FILE = `${GLib.get_user_state_dir()}/snitchcentinel/theme`

function savedTheme(): string {
    try {
        const [ok, bytes] = GLib.file_get_contents(THEME_FILE)
        return ok ? new TextDecoder().decode(bytes).trim() : THEMES[0].id
    } catch (_) {
        return THEMES[0].id
    }
}

function setTheme(id: string): string {
    if (!THEMES.some((t) => t.id === id)) return `tema desconocido: ${id} (hay: ${THEMES.map((t) => t.id).join(", ")})`
    App.apply_css(buildCss(id), true)
    GLib.mkdir_with_parents(GLib.path_get_dirname(THEME_FILE), 0o700)
    GLib.file_set_contents(THEME_FILE, id)
    return "ok"
}

/**
 * snitchcentinel: interfaz de OpenSnitch hecha con AGS (ver ../README.md).
 * Corre como instancia propia, separada de cualquier otra configuración de AGS:
 *   ags request -i snitchcentinel toggle        (open / close)
 *   ags request -i snitchcentinel theme negro   (violeta / negro / blanco: styles/themes/)
 */
const REQUESTS: Record<string, () => void> = {
    toggle: toggleFirewall,
    open: openFirewall,
    close: closeFirewall,
}

App.start({
    instanceName: "snitchcentinel",
    css: buildCss(savedTheme()),
    gtkTheme: "Adwaita-dark",
    iconTheme: "Adwaita",

    main() {
        // identificador de la ventana para el compositor (clase / app_id); si no, se llamaría "gjs"
        GLib.set_prgname("snitchcentinel")
        startFirewallPrompts()
        startFirewallWatcher()
    },

    requestHandler(argv: string[], respond: (response: string) => void) {
        if (argv[0] === "theme") return respond(setTheme(argv[1] ?? ""))
        const request = REQUESTS[argv[0]]
        if (!request) return respond(`unknown command: ${argv[0]} (usa: ${Object.keys(REQUESTS).join(", ")})`)
        request()
        respond("ok")
    },
})
