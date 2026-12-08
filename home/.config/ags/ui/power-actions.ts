import Gtk from "gi://Gtk?version=3.0"
import { spawn } from "../lib/process"
import { addClasses } from "./widgets"

interface PowerAction {
    icon: string
    label: string
    command: string[]
    isDestructive?: boolean
}

// Iconos de Nerd Font. hyprlock.conf repite estas acciones (no puede importar código).
export const POWER_ACTIONS: PowerAction[] = [
    { icon: "", label: "Bloquear", command: ["sh", "-c", "pidof hyprlock || hyprlock"] },
    { icon: "", label: "Apagar", command: ["systemctl", "poweroff"], isDestructive: true },
    { icon: "", label: "Reiniciar", command: ["systemctl", "reboot"] },
    { icon: "", label: "Salir", command: ["hyprctl", "dispatch", "hl.dsp.exit()"] },
]

function createPowerActionButton(action: PowerAction, beforeRun: () => void): Gtk.Button {
    const icon = new Gtk.Label({ visible: true, label: action.icon, hexpand: true })
    addClasses(icon, "power-action-icon", "icon-font")
    const label = new Gtk.Label({ visible: true, label: action.label, hexpand: true })
    addClasses(label, "power-action-label")

    const content = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 4, halign: Gtk.Align.CENTER, valign: Gtk.Align.CENTER })
    content.pack_start(icon, true, true, 0)
    content.pack_start(label, false, false, 0)

    const button = new Gtk.Button({ visible: true, relief: Gtk.ReliefStyle.NONE, halign: Gtk.Align.CENTER, valign: Gtk.Align.CENTER })
    addClasses(button, "power-action")
    if (action.isDestructive) addClasses(button, "power-action--destructive")
    button.add(content)
    button.connect("clicked", () => {
        beforeRun()
        spawn(action.command)
    })
    return button
}

/**
 * Fila con los botones de energía. `beforeRun` cierra el menú que la contiene.
 * Con `fillWidth` los botones se reparten el ancho disponible en partes iguales.
 */
export function createPowerActionRow(beforeRun: () => void, options: { fillWidth?: boolean } = {}): Gtk.Box {
    const row = new Gtk.Box({ orientation: Gtk.Orientation.HORIZONTAL, visible: true, spacing: 8, homogeneous: options.fillWidth ?? false })
    for (const action of POWER_ACTIONS) row.pack_start(createPowerActionButton(action, beforeRun), false, false, 0)
    return row
}
