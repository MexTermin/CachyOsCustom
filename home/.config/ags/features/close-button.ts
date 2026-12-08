import { Astal } from "ags/gtk3"
import Gtk from "gi://Gtk?version=3.0"
import Gdk from "gi://Gdk?version=3.0"
import App from "ags/gtk3/app"
import { hyprctlJson, hyprDispatch } from "../lib/hyprctl"
import { runEvery } from "../lib/process"
import { addClasses, makeTransparent } from "../ui/widgets"

/**
 * Botón ✕ sobre la esquina superior derecha de la ventana activa.
 * Es una capa TOP del tamaño del botón movida con márgenes: una capa a pantalla completa en
 * BOTTOM deja de recibir clics en Hyprland 0.57 (sí recibe el movimiento del ratón).
 */

const BUTTON_SIZE = 20
const RIGHT_INSET = 12
const REFRESH_INTERVAL_MS = 300
// ventanas más bajas que esto (barras, popups) no llevan botón
const MIN_WINDOW_HEIGHT = 30

interface WindowGeometry {
    x: number
    y: number
    width: number
    height: number
    monitor: number
}

const overlays: Astal.Window[] = []
let lastGeometry: WindowGeometry | null = null

function readActiveWindowGeometry(): WindowGeometry | null {
    const active = hyprctlJson<{ address?: string; at: number[]; size: number[]; monitor: number }>("activewindow")
    if (!active?.address || active.size[1] < MIN_WINDOW_HEIGHT) return null
    return { x: active.at[0], y: active.at[1], width: active.size[0], height: active.size[1], monitor: active.monitor }
}

function isSameGeometry(a: WindowGeometry | null, b: WindowGeometry | null): boolean {
    return JSON.stringify(a) === JSON.stringify(b)
}

function hideAllOverlays(): void {
    for (const overlay of overlays) overlay.visible = false
}

function moveButtonTo(window: WindowGeometry): void {
    const overlay = overlays[window.monitor]
    const monitor = App.monitors[window.monitor]
    if (!overlay || !monitor) return hideAllOverlays()

    overlays.forEach((other, index) => other.visible = index === window.monitor)
    const area = monitor.get_geometry()
    const left = window.x - area.x + window.width - BUTTON_SIZE - RIGHT_INSET
    const top = window.y - area.y - BUTTON_SIZE * 0.85
    ;(overlay as any).marginLeft = Math.max(0, Math.min(area.width - BUTTON_SIZE, Math.round(left)))
    ;(overlay as any).marginTop = Math.max(0, Math.min(area.height - BUTTON_SIZE, Math.round(top)))
}

function followActiveWindow(): void {
    const geometry = readActiveWindowGeometry()
    if (isSameGeometry(geometry, lastGeometry)) return
    lastGeometry = geometry
    if (geometry) moveButtonTo(geometry)
    else hideAllOverlays()
}

/** Cursor de mano solo mientras el ratón está sobre el botón. */
function showPointerCursorOnHover(button: Gtk.Button, overlay: Astal.Window): void {
    button.connect("enter-notify-event", () => {
        const gdkWindow = (overlay as any).get_window()
        gdkWindow?.set_cursor(Gdk.Cursor.new_from_name((overlay as any).get_display(), "pointer"))
        return false
    })
    button.connect("leave-notify-event", () => {
        (overlay as any).get_window()?.set_cursor(null)
        return false
    })
}

function createCloseButton(): Gtk.Button {
    const label = new Gtk.Label({ visible: true, label: "✕", xalign: 0.5, yalign: 0.5 })
    const button = new Gtk.Button({ visible: true, relief: Gtk.ReliefStyle.NONE, can_focus: false, focus_on_click: false })
    addClasses(button, "win-close-btn")
    button.set_size_request(BUTTON_SIZE, BUTTON_SIZE)
    button.add(label)
    button.connect("clicked", () => hyprDispatch("hl.dsp.window.close()"))
    return button
}

function createOverlay(monitor: Gdk.Monitor, index: number): Astal.Window {
    const overlay = new Astal.Window({
        name: `win-close-overlay-${index}`, gdkmonitor: monitor, visible: false,
        layer: Astal.Layer.TOP, keymode: Astal.Keymode.NONE,
        anchor: Astal.WindowAnchor.TOP | Astal.WindowAnchor.LEFT,
        exclusivity: Astal.Exclusivity.IGNORE,
    }) as Astal.Window
    makeTransparent(overlay)

    const button = createCloseButton()
    showPointerCursorOnHover(button, overlay)
    const layout = new Gtk.Layout({ visible: true, hexpand: true, vexpand: true })
    layout.set_size(BUTTON_SIZE, BUTTON_SIZE)
    layout.set_size_request(BUTTON_SIZE, BUTTON_SIZE)
    layout.put(button, 0, 0)
    overlay.add(layout)
    App.add_window(overlay)
    return overlay
}

export function startCloseButton(): void {
    App.monitors.forEach((monitor, index) => overlays.push(createOverlay(monitor, index)))
    runEvery(REFRESH_INTERVAL_MS, followActiveWindow)
}
