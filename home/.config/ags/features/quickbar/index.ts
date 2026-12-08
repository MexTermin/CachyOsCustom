import Gdk from "gi://Gdk?version=3.0"
import Gtk from "gi://Gtk?version=3.0"
import { copyText } from "../../lib/clipboard"
import { spawn } from "../../lib/process"
import { defineModal } from "../../ui/modal"
import { addClasses, createSearchEntry } from "../../ui/widgets"
import { refreshExchangeRatesIfStale } from "./exchange-rates"
import { interpretQuery, type QuickAction } from "./query"

const BAR_WIDTH = 640
const MARGIN_TOP = 220

/** Texto de la fila de resultado: qué pasará al pulsar Enter. */
function describeAction(action: QuickAction): string {
    switch (action.kind) {
        case "calculation": return `= ${action.result}    (Enter copia)`
        case "url": return `Abrir ${action.url}`
        case "search": return `Buscar en Google: ${action.query}`
    }
}

function runAction(action: QuickAction): void {
    if (action.kind === "calculation") copyText(action.result)
    else spawn(["xdg-open", action.url])
}

let entry: Gtk.Entry

/** Barra rápida (Super + Espacio): calculadora, abrir URL o buscar en la web. */
function buildQuickBar(): Gtk.Widget {
    entry = createSearchEntry("Calcular, abrir una URL o buscar en la web…")
    const resultLabel = new Gtk.Label({ visible: false, xalign: 0, ellipsize: 3 })
    addClasses(resultLabel, "quickbar-result")

    entry.connect("changed", () => {
        const action = interpretQuery(entry.get_text())
        resultLabel.visible = action !== null
        if (action) resultLabel.label = describeAction(action)
    })
    entry.connect("key-press-event", (_: Gtk.Widget, event: Gdk.Event) => {
        const key = event.get_keyval()[1]
        if (key !== Gdk.KEY_Return && key !== Gdk.KEY_KP_Enter) return false
        const action = interpretQuery(entry.get_text())
        if (action) {
            quickBarModal.close()
            runAction(action)
        }
        return true
    })

    const container = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 8, width_request: BAR_WIDTH })
    addClasses(container, "modal-surface", "quickbar")
    container.pack_start(entry, false, false, 0)
    container.pack_start(resultLabel, false, false, 0)
    return container
}

const quickBarModal = defineModal({
    name: "quickbar",
    buildContent: buildQuickBar,
    valign: Gtk.Align.START,
    marginTop: MARGIN_TOP,
    closeOnOtherMonitors: true,
    onOpen: () => {
        refreshExchangeRatesIfStale()
        entry.set_text("")
        entry.grab_focus()
    },
})

export const toggleQuickBar = quickBarModal.toggle
