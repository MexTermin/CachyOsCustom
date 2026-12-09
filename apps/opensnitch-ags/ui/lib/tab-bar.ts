import Gtk from "gi://Gtk?version=3.0"
import { addClasses, createGhostButton, setClass } from "./widgets"

export interface TabBar {
    widget: Gtk.Box
    select(index: number): void
}

/** Fila de pestañas; al elegir una llama a `onSelect(index)`. Con `boxed` lleva fondo propio. */
export function createTabBar(labels: string[], onSelect: (index: number) => void, options: { boxed?: boolean } = {}): TabBar {
    const widget = new Gtk.Box({ orientation: Gtk.Orientation.HORIZONTAL, visible: true, spacing: 4 })
    addClasses(widget, "tab-bar", ...(options.boxed ? ["tab-bar--boxed"] : []))

    const buttons = labels.map((label, index) => {
        const button = createGhostButton({ label, className: "tab" })
        button.connect("clicked", () => select(index))
        widget.pack_start(button, true, true, 0)
        return button
    })

    function select(index: number): void {
        buttons.forEach((button, i) => setClass(button, "tab--active", i === index))
        onSelect(index)
    }

    return { widget, select }
}
