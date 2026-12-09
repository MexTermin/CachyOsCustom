import Gtk from "gi://Gtk?version=3.0"
import { addClasses, createGhostButton, setClass } from "../lib/widgets"

/** Piezas pequeñas compartidas por el modal, el aviso y el editor del firewall. */

export function createLabel(text: string, className: string, options: Record<string, unknown> = {}): Gtk.Label {
    const label = new Gtk.Label({ visible: true, label: text, xalign: 0, ellipsize: 3, ...options })
    addClasses(label, className)
    return label
}

/**
 * Recuadro con fondo (`className`) y margen interior real: GTK3 no aplica el padding CSS a una Gtk.Box,
 * así que el contenido va en una caja interior con márgenes.
 */
export function createCard(child: Gtk.Widget, className: string, padding: [number, number] = [10, 14]): Gtk.Box {
    const [vertical, horizontal] = padding
    child.margin_top = child.margin_bottom = vertical
    child.margin_start = child.margin_end = horizontal
    const card = new Gtk.Box({ visible: true })
    addClasses(card, className)
    card.pack_start(child, true, true, 0)
    return card
}

/**
 * ¿Es una consulta DNS (puerto 53)? `host` es el dominio buscado. Las apps preguntan al resolvedor local
 * (systemd-resolved, 127.0.0.53) y este reenvía la pregunta al servidor DNS de la red (p. ej. el router).
 */
export function isDnsQuery(target: { port: number }): boolean {
    return target.port === 53
}

/**
 * Destino legible: el dominio y la IP a la vez, para saber qué es y adónde va.
 *   Consulta DNS de example.com · 127.0.0.53:53 udp
 *   example.com · 93.184.215.14:443 tcp
 */
export function describeDestination(target: { host: string, ip: string, port: number, proto: string }): string {
    const address = `${target.ip}:${target.port} ${target.proto}`
    if (isDnsQuery(target)) return `Consulta DNS de ${target.host} · ${address}`
    return target.host && target.host !== target.ip ? `${target.host} · ${address}` : address
}

export function timeAgo(unixSeconds: number): string {
    const seconds = Math.max(0, Date.now() / 1000 - unixSeconds)
    if (seconds < 60) return "ahora"
    if (seconds < 3600) return `hace ${Math.floor(seconds / 60)} min`
    if (seconds < 86400) return `hace ${Math.floor(seconds / 3600)} h`
    return `hace ${Math.floor(seconds / 86400)} d`
}

export interface Segmented {
    widget: Gtk.Box
    select(value: string): void
}

/**
 * Botones juntos de los que uno queda resaltado (Permitir / Preguntar / Bloquear…).
 * Cada botón lleva la clase `fw-seg-btn--<valor>` para colorearlo según lo que significa.
 */
export function createSegmented(options: { value: string, label: string }[], onSelect: (value: string) => void): Segmented {
    const widget = new Gtk.Box({ visible: true, spacing: 2, valign: Gtk.Align.CENTER })
    addClasses(widget, "fw-seg")
    const buttons = options.map(({ value, label }) => {
        const button = createGhostButton({ label, className: "fw-seg-btn" })
        addClasses(button, `fw-seg-btn--${value.replace(/\s+/g, "-")}`)
        button.connect("clicked", () => {
            select(value)
            onSelect(value)
        })
        widget.pack_start(button, false, false, 0)
        return { value, button }
    })
    function select(value: string): void {
        for (const b of buttons) setClass(b.button, "fw-seg-btn--active", b.value === value)
    }
    return { widget, select }
}
