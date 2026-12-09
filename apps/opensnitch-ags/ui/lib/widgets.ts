import { Astal } from "ags/gtk3"
import Gtk from "gi://Gtk?version=3.0"

/** Ventana con fondo transparente (necesario para los fondos rgba y el blur). */
export function makeTransparent(window: Astal.Window): void {
    window.set_app_paintable(true)
    const visual = (window as any).get_screen().get_rgba_visual()
    if (visual) (window as any).set_visual(visual)
}

export function addClasses(widget: Gtk.Widget, ...classNames: string[]): void {
    const context = widget.get_style_context()
    for (const className of classNames) context.add_class(className)
}

export function setClass(widget: Gtk.Widget, className: string, enabled: boolean): void {
    const context = widget.get_style_context()
    if (enabled) context.add_class(className)
    else context.remove_class(className)
}

export function removeAllChildren(container: Gtk.Container): void {
    for (const child of container.get_children()) container.remove(child)
}

/** Botón sin fondo ni borde (estilo `.ghost-button`, ver styles/base.css). */
export function createGhostButton(options: { label?: string; className?: string } = {}): Gtk.Button {
    const button = new Gtk.Button({ visible: true, relief: Gtk.ReliefStyle.NONE, can_focus: false, label: options.label ?? null })
    addClasses(button, "ghost-button", ...(options.className ? [options.className] : []))
    return button
}

export function createSearchEntry(placeholder: string): Gtk.Entry {
    const entry = new Gtk.Entry({ visible: true, placeholder_text: placeholder, hexpand: true })
    addClasses(entry, "search-entry")
    return entry
}

export function createEmptyState(text: string): Gtk.Label {
    const label = new Gtk.Label({ visible: true, label: text, xalign: 0.5, yalign: 0.5, hexpand: true, vexpand: true })
    addClasses(label, "empty-state")
    return label
}

/**
 * Área con scroll vertical y sin bordes (`.scroll-area`).
 * Con `maxHeight` crece según el contenido hasta ese alto; sin él ocupa el espacio disponible.
 */
export function createScrollArea(child: Gtk.Widget, options: { maxHeight?: number } = {}): Astal.Scrollable {
    const scroll = new Astal.Scrollable({ visible: true, vexpand: options.maxHeight === undefined }) as any
    scroll.set_shadow_type(Gtk.ShadowType.NONE)
    scroll.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
    if (options.maxHeight !== undefined) {
        scroll.set_propagate_natural_height(true)
        scroll.set_max_content_height(options.maxHeight)
    }
    addClasses(scroll, "scroll-area")
    scroll.add(child)
    return scroll
}
