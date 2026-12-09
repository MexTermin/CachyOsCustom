import Gtk from "gi://Gtk?version=3.0"
import { addClasses, createGhostButton, createScrollArea } from "../lib/widgets"
import { DEFAULT_PREFS, setDaemonConfig, setPrefs, type DaemonConfig, type FirewallState, type Prefs } from "./bridge"
import { PROMPT_DURATIONS } from "./fields"
import { createCard, createLabel, createSegmented } from "./ui"

/** Pestaña "Ajustes": preferencias de esta interfaz y opciones del demonio de OpenSnitch. */

const LOG_LEVELS: [number, string][] = [[0, "Depuración"], [1, "Información"], [2, "Importante"], [3, "Avisos"], [4, "Errores"]]
const MONITOR_METHODS: [string, string][] = [
    ["ebpf", "eBPF (recomendado)"], ["proc", "/proc (sin eBPF, más lento)"], ["audit", "audit (necesita auditd)"],
]
const FIREWALLS: [string, string][] = [["nftables", "nftables"], ["iptables", "iptables"]]
const DAEMON_DURATIONS: [string, string][] = [["once", "Una vez"], ["until restart", "Hasta reiniciar"], ["always", "Siempre"]]

export interface SettingsPanel {
    widget: Gtk.Widget
    /** Rellena el formulario con el estado actual (al entrar en la pestaña; no mientras se edita). */
    load(state: FirewallState): void
}

interface Choice<T> {
    widget: Gtk.ComboBoxText
    get(): T
    set(value: T | null | undefined): void
}

function createChoice<T>(options: [T, string][]): Choice<T> {
    const widget = new Gtk.ComboBoxText({ visible: true, halign: Gtk.Align.START })
    addClasses(widget, "fw-combo")
    for (const [, label] of options) widget.append_text(label)
    widget.set_active(0)
    return {
        widget,
        get: () => options[Math.max(0, widget.get_active())][0],
        set: (value) => widget.set_active(Math.max(0, options.findIndex(([v]) => v === value))),
    }
}

function createSpin(min: number, max: number, unit: string): { widget: Gtk.Widget, spin: Gtk.SpinButton } {
    const spin = Gtk.SpinButton.new_with_range(min, max, 1)
    spin.visible = true
    addClasses(spin, "fw-entry")
    const box = new Gtk.Box({ visible: true, spacing: 8, halign: Gtk.Align.START })
    box.pack_start(spin, false, false, 0)
    box.pack_start(createLabel(unit, "fw-detail", { ellipsize: 0 }), false, false, 0)
    return { widget: box, spin }
}

function createSwitch(): Gtk.Switch {
    const toggle = new Gtk.Switch({ visible: true, halign: Gtk.Align.START, valign: Gtk.Align.CENTER })
    addClasses(toggle, "fw-switch")
    return toggle
}

/** Bloque con título, filas "etiqueta · control · explicación" y botón de guardar con su mensaje de resultado. */
function createSection(title: string, rows: [string, Gtk.Widget, string][], onSave: () => string): Gtk.Widget {
    const grid = new Gtk.Grid({ visible: true, row_spacing: 12, column_spacing: 16 })
    rows.forEach(([label, control, help], index) => {
        grid.attach(createLabel(label, "fw-form-label", { ellipsize: 0, valign: Gtk.Align.START, margin_top: 6 }), 0, index, 1, 1)
        const cell = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 4, hexpand: true })
        cell.pack_start(control, false, false, 0)
        if (help) cell.pack_start(createLabel(help, "fw-detail", { wrap: true, ellipsize: 0 }), false, false, 0)
        grid.attach(cell, 1, index, 1, 1)
    })

    const result = createLabel("", "fw-detail", { hexpand: true, ellipsize: 0, wrap: true })
    const saveButton = createGhostButton({ label: "Guardar", className: "fw-primary-btn" })
    saveButton.connect("clicked", () => {
        const reply = onSave()
        result.label = reply === "ok" ? "Guardado" : reply.replace(/^error: /, "")
        result.get_style_context()[reply === "ok" ? "remove_class" : "add_class"]("fw-error")
    })
    const footer = new Gtk.Box({ visible: true, spacing: 12 })
    footer.pack_start(result, true, true, 0)
    footer.pack_start(saveButton, false, false, 0)

    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 14 })
    box.pack_start(createLabel(title, "fw-editor-title"), false, false, 0)
    box.pack_start(grid, false, false, 0)
    box.pack_start(footer, false, false, 0)
    return createCard(box, "fw-condition", [16, 18])
}

export function createSettingsPanel(): SettingsPanel {
    // --- esta interfaz ---
    const timeout = createSpin(5, 100, "segundos")
    let timeoutAction: Prefs["timeout_action"] = DEFAULT_PREFS.timeout_action
    const timeoutActionSelector = createSegmented(
        [{ value: "allow", label: "Permitir una vez" }, { value: "deny", label: "Bloquear una vez" }],
        (value) => timeoutAction = value as Prefs["timeout_action"],
    )
    const promptDuration = createChoice(PROMPT_DURATIONS)
    const historyDays = createSpin(1, 365, "días")
    timeoutActionSelector.widget.halign = Gtk.Align.START

    const appSection = createSection("Avisos e historial", [
        ["Tiempo para responder", timeout.widget, "Pasado este tiempo sin tocar el aviso, se responde solo."],
        ["Si no respondes", timeoutActionSelector.widget, "Solo para esa conexión: la próxima vez vuelve a preguntar."],
        ["Duración por defecto", promptDuration.widget, "La que aparece elegida al abrirse un aviso."],
        ["Guardar historial", historyDays.widget, "Las conexiones más antiguas se borran solas."],
    ], () => setPrefs({
        prompt_timeout: timeout.spin.get_value_as_int(), timeout_action: timeoutAction,
        prompt_duration: promptDuration.get(), history_days: historyDays.spin.get_value_as_int(),
    }))

    // --- demonio ---
    let defaultAction = "allow"
    const defaultActionSelector = createSegmented(
        [{ value: "allow", label: "Permitir" }, { value: "deny", label: "Bloquear" }, { value: "reject", label: "Rechazar" }],
        (value) => defaultAction = value,
    )
    defaultActionSelector.widget.halign = Gtk.Align.START
    const defaultDuration = createChoice(DAEMON_DURATIONS)
    const interceptUnknown = createSwitch()
    const monitorMethod = createChoice(MONITOR_METHODS)
    const firewall = createChoice(FIREWALLS)
    const checksums = createSwitch()
    const logLevel = createChoice(LOG_LEVELS)
    const logUtc = createSwitch()

    const daemonSection = createSection("OpenSnitch (demonio)", [
        ["Sin interfaz conectada", defaultActionSelector.widget, "Qué hace el demonio con las apps sin regla si esta interfaz no está abierta."],
        ["Duración de esa acción", defaultDuration.widget, ""],
        ["Conexiones sin proceso", interceptUnknown, "Vigilar también las conexiones cuyo programa no se puede identificar (más avisos)."],
        ["Comprobar hash", checksums, "Las reglas pueden exigir que el programa no haya cambiado (MD5): detecta binarios sustituidos."],
        ["Monitorización", monitorMethod.widget, "Cómo averigua qué programa abre cada conexión."],
        ["Firewall", firewall.widget, "Sistema de firewall del kernel que usa para interceptar."],
        ["Nivel de log", logLevel.widget, "Detalle de /var/log/opensnitchd.log."],
        ["Log en UTC", logUtc, ""],
    ], () => setDaemonConfig({
        "DefaultAction": defaultAction, "DefaultDuration": defaultDuration.get(), "InterceptUnknown": interceptUnknown.active,
        "ProcMonitorMethod": monitorMethod.get(), "Firewall": firewall.get(), "Rules.EnableChecksums": checksums.active,
        "LogLevel": logLevel.get(), "LogUTC": logUtc.active,
    }))

    const content = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 14 })
    content.pack_start(appSection, false, false, 0)
    content.pack_start(daemonSection, false, false, 0)

    return {
        widget: createScrollArea(content),
        load(state) {
            const prefs = state.prefs
            timeout.spin.set_value(prefs.prompt_timeout)
            timeoutAction = prefs.timeout_action
            timeoutActionSelector.select(timeoutAction)
            promptDuration.set(prefs.prompt_duration)
            historyDays.spin.set_value(prefs.history_days)

            const config: Partial<DaemonConfig> = state.daemon_config
            defaultAction = config["DefaultAction"] ?? "allow"
            defaultActionSelector.select(defaultAction)
            defaultDuration.set(config["DefaultDuration"])
            interceptUnknown.active = config["InterceptUnknown"] ?? false
            monitorMethod.set(config["ProcMonitorMethod"])
            firewall.set(config["Firewall"])
            checksums.active = config["Rules.EnableChecksums"] ?? false
            logLevel.set(config["LogLevel"])
            logUtc.active = config["LogUTC"] ?? false
            daemonSection.sensitive = state.online // sin demonio no hay configuración que cambiar
        },
    }
}
