import { Astal, Gdk } from "ags/gtk3"
import Gtk from "gi://Gtk?version=3.0"
import App from "ags/gtk3/app"
import { createRoot } from "ags"
import { addClasses, makeTransparent } from "./widgets"

export interface ModalOptions {
    /** Nombre de la ventana y namespace de su capa (la regla de blur de hyprland.lua lo usa). */
    name: string
    buildContent: () => Gtk.Widget
    halign?: Gtk.Align
    valign?: Gtk.Align
    marginTop?: number
    /** Cierra también al hacer clic en los otros monitores (capa transparente en cada uno). */
    closeOnOtherMonitors?: boolean
    onOpen?: () => void
    onClose?: () => void
}

export interface Modal {
    open(): void
    close(): void
    toggle(): void
    isOpen(): boolean
}

const FULLSCREEN = Astal.WindowAnchor.TOP | Astal.WindowAnchor.BOTTOM | Astal.WindowAnchor.LEFT | Astal.WindowAnchor.RIGHT

// keymode NONE al cerrar: si no, un modal ON_DEMAND puede dejar el teclado "agarrado".
function showWindow(window: Astal.Window): void {
    window.visible = true
    window.keymode = Astal.Keymode.ON_DEMAND
}

function hideWindow(window: Astal.Window): void {
    window.keymode = Astal.Keymode.NONE
    window.visible = false
}

/** Fondo transparente a pantalla completa que cierra el modal al hacer clic. */
function createClickCatcher(onClick: () => void): Gtk.EventBox {
    const catcher = new Gtk.EventBox({ visible: true })
    addClasses(catcher, "modal-backdrop")
    catcher.connect("button-press-event", () => {
        onClick()
        return true
    })
    return catcher
}

function createOtherMonitorCatchers(name: string, onClick: () => void): Astal.Window[] {
    return App.monitors.map((monitor, index) => {
        const window = new Astal.Window({
            name: `${name}-backdrop-${index}`, gdkmonitor: monitor, visible: false,
            anchor: FULLSCREEN, layer: Astal.Layer.TOP, keymode: Astal.Keymode.NONE,
        }) as Astal.Window
        makeTransparent(window)
        window.add(createClickCatcher(onClick))
        App.add_window(window)
        return window
    })
}

/**
 * Modal a pantalla completa: el contenido se posiciona con halign/valign y un clic fuera
 * de él o `Esc` lo cierra. La ventana se construye la primera vez que se abre.
 */
export function defineModal(options: ModalOptions): Modal {
    let window: Astal.Window | null = null
    let otherMonitorCatchers: Astal.Window[] = []

    function build(): Astal.Window {
        const content = new Gtk.EventBox({
            visible: true,
            halign: options.halign ?? Gtk.Align.CENTER,
            valign: options.valign ?? Gtk.Align.CENTER,
            margin_top: options.marginTop ?? 0,
        })
        // createRoot: el contenido puede usar createEffect/createComputed aunque se construya fuera de la barra
        content.add(createRoot(() => options.buildContent()))
        content.connect("button-press-event", () => true) // los clics dentro no llegan al fondo

        const backdrop = createClickCatcher(modal.close)
        backdrop.add(content)

        const modalWindow = new Astal.Window({
            name: options.name, namespace: options.name, visible: false,
            anchor: FULLSCREEN, layer: Astal.Layer.OVERLAY, keymode: Astal.Keymode.NONE,
        }) as Astal.Window
        makeTransparent(modalWindow)
        modalWindow.add(backdrop)
        modalWindow.connect("key-press-event", (_: Gtk.Widget, event: Gdk.Event) => {
            if (event.get_keyval()[1] === Gdk.KEY_Escape) modal.close()
            return false
        })
        modalWindow.connect("notify::visible", () => {
            for (const catcher of otherMonitorCatchers) catcher.visible = modalWindow.visible
            if (modalWindow.visible) options.onOpen?.()
            else options.onClose?.()
        })
        App.add_window(modalWindow)

        if (options.closeOnOtherMonitors) otherMonitorCatchers = createOtherMonitorCatchers(options.name, modal.close)
        return modalWindow
    }

    const modal: Modal = {
        open() {
            window ??= build()
            showWindow(window)
        },
        close() {
            if (window) hideWindow(window)
        },
        toggle() {
            if (modal.isOpen()) modal.close()
            else modal.open()
        },
        isOpen() {
            return window?.visible ?? false
        },
    }
    return modal
}
