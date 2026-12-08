import Gtk from "gi://Gtk?version=3.0"
import { defineModal } from "../ui/modal"
import { createPowerActionRow } from "../ui/power-actions"
import { addClasses } from "../ui/widgets"

function buildPowerMenu(): Gtk.Widget {
    const container = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true })
    addClasses(container, "modal-surface", "power-panel")
    container.pack_start(createPowerActionRow(() => powerMenuModal.close()), false, false, 0)
    return container
}

const powerMenuModal = defineModal({ name: "powermenu", buildContent: buildPowerMenu })

export const togglePowerMenu = powerMenuModal.toggle
