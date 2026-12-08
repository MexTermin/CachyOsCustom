import { Astal, Gdk } from "ags/gtk3"
import Gtk from "gi://Gtk?version=3.0"
import { addClasses } from "../../ui/widgets"
import type { AppEntry } from "./app-catalog"

const PIN_ICON = ""
const FALLBACK_ICON = "application-x-executable"
const RIGHT_MOUSE_BUTTON = 3

interface AppTileActions {
    onLaunch: (app: AppEntry) => void
    onTogglePin: (app: AppEntry) => void
}

function createTileContent(app: AppEntry): Gtk.Widget {
    const icon = new Astal.Icon({ visible: true, icon: app.icon || FALLBACK_ICON, halign: Gtk.Align.CENTER })
    addClasses(icon, "launcher-icon")
    const name = new Astal.Label({ visible: true, label: app.name, max_width_chars: 16, wrap: true, lines: 2, ellipsize: 3, xalign: 0.5 })
    const content = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, halign: Gtk.Align.CENTER, spacing: 4 })
    content.pack_start(icon, false, false, 0)
    content.pack_start(name, false, false, 0)
    return content
}

function createPinBadge(): Gtk.Label {
    const badge = new Gtk.Label({ visible: true, label: PIN_ICON, halign: Gtk.Align.END, valign: Gtk.Align.START })
    addClasses(badge, "launcher-pin", "icon-font")
    return badge
}

/** Botón de una app: clic la abre, clic derecho la fija o la quita. Las fijadas llevan una chincheta. */
export function createAppTile(app: AppEntry, isPinned: boolean, actions: AppTileActions): Gtk.Button {
    const overlay = new Gtk.Overlay({ visible: true })
    overlay.add(createTileContent(app))
    if (isPinned) overlay.add_overlay(createPinBadge())

    const tile = new Gtk.Button({ visible: true, relief: Gtk.ReliefStyle.NONE, can_focus: false })
    addClasses(tile, "launcher-item")
    tile.add(overlay)
    tile.set_tooltip_text(isPinned ? "Clic derecho: quitar de fijadas" : "Clic derecho: fijar")
    tile.connect("clicked", () => actions.onLaunch(app))
    tile.connect("button-press-event", (_: Gtk.Widget, event: Gdk.Event) => {
        if (event.get_button()[1] !== RIGHT_MOUSE_BUTTON) return false
        actions.onTogglePin(app)
        return true
    })
    return tile
}
