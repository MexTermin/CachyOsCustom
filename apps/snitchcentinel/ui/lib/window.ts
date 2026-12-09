import App from "ags/gtk3/app"
import Gdk from "gi://Gdk?version=3.0"
import Gtk from "gi://Gtk?version=3.0"
import { createRoot } from "ags"

/**
 * Ventana normal (no una capa flotante): el compositor la gestiona como cualquier app, así que se puede
 * maximizar, mover de workspace o poner en mosaico. Cerrarla (botón, Esc o el atajo de cerrar ventana) solo la
 * oculta: vuelve a abrirse al instante y conserva la pestaña y los filtros.
 */
export interface AppWindowOptions {
    title: string
    defaultWidth: number
    defaultHeight: number
    buildContent: () => Gtk.Widget
    onOpen?: () => void
}

export interface AppWindow {
    open(): void
    close(): void
    /** Abre o trae al frente; si ya está al frente, la oculta. */
    toggle(): void
    isOpen(): boolean
}

export function defineAppWindow(options: AppWindowOptions): AppWindow {
    let window: Gtk.Window | null = null

    function build(): Gtk.Window {
        const win = new Gtk.Window({ title: options.title, default_width: options.defaultWidth, default_height: options.defaultHeight })
        // fondo con transparencia: el tema usa una superficie translúcida y el compositor le aplica blur
        win.set_app_paintable(true)
        const visual = win.get_screen().get_rgba_visual()
        if (visual) win.set_visual(visual)
        win.add(createRoot(() => options.buildContent()))
        win.connect("delete-event", () => {
            win.hide()
            return true // no destruirla
        })
        win.connect("key-press-event", (_: Gtk.Widget, event: Gdk.Event) => {
            if (event.get_keyval()[1] !== Gdk.KEY_Escape) return false
            win.hide()
            return true
        })
        win.connect("show", () => options.onOpen?.())
        App.add_window(win)
        return win
    }

    const appWindow: AppWindow = {
        open() {
            window ??= build()
            window.show() // no show_all(): mostraría también lo que está oculto a propósito (avisos, editor…)
            window.present()
        },
        close() {
            window?.hide()
        },
        toggle() {
            if (window?.visible && window.is_active) appWindow.close()
            else appWindow.open()
        },
        isOpen() {
            return window?.visible ?? false
        },
    }
    return appWindow
}
