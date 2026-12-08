import Gdk from "gi://Gdk?version=3.0"
import Gtk from "gi://Gtk?version=3.0"
import { pasteFile, pasteImage, pasteText } from "../../lib/clipboard"
import { defineModal } from "../../ui/modal"
import { createTabBar } from "../../ui/tab-bar"
import { addClasses } from "../../ui/widgets"
import { createEmojiPanel } from "./emoji-panel"
import { createGifPanel } from "./gif-panel"
import { createHistoryPanel, type HistoryPanel } from "./history-panel"
import type { GifPanel } from "./gif-panel"

const POPUP_WIDTH = 600
const POPUP_HEIGHT = 550
const HISTORY_TAB = 0

let historyPanel: HistoryPanel
let gifPanel: GifPanel
let selectTab: (index: number) => void

/** Cierra el modal y pega en la ventana que tenía el foco. */
function closeAndPasteText(text: string): void {
    insertModal.close()
    pasteText(text)
}

function closeAndPasteImage(bytes: Uint8Array): void {
    insertModal.close()
    pasteImage(bytes)
}

function closeAndPasteGif(path: string): void {
    insertModal.close()
    pasteFile(path)
}

/** Modal "insertar" (Super + V): pestañas Clipboard / Emoji / GIF. */
function buildInsertModal(): Gtk.Widget {
    historyPanel = createHistoryPanel({ onPasteText: closeAndPasteText, onPasteImage: closeAndPasteImage })
    gifPanel = createGifPanel(closeAndPasteGif)
    const panels = [historyPanel.widget, createEmojiPanel(closeAndPasteText), gifPanel.widget]

    let activeTab = HISTORY_TAB
    const tabs = createTabBar(["Clipboard", "Emoji", "GIF/Image"], (index) => {
        activeTab = index
        panels.forEach((panel, i) => panel.visible = i === index)
    }, { boxed: true })
    selectTab = tabs.select

    const container = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 10, border_width: 16,
        width_request: POPUP_WIDTH, height_request: POPUP_HEIGHT,
    })
    addClasses(container, "modal-surface", "clipboard-popup")
    container.pack_start(tabs.widget, false, false, 0)
    for (const panel of panels) container.pack_start(panel, true, true, 0)

    // Tab / Shift+Tab cambian de pestaña. Se escucha en la ventana porque GTK usa Tab para mover el foco
    // antes de que la tecla llegue al contenido.
    container.connect("realize", () => container.get_toplevel().connect("key-press-event", (_: Gtk.Widget, event: Gdk.Event) => {
        const key = event.get_keyval()[1]
        if (key !== Gdk.KEY_Tab && key !== Gdk.KEY_ISO_Left_Tab) return false
        const isShiftPressed = (event.get_state()[1] & Gdk.ModifierType.SHIFT_MASK) !== 0
        const step = key === Gdk.KEY_ISO_Left_Tab || isShiftPressed ? -1 : 1
        selectTab((activeTab + step + panels.length) % panels.length)
        return true
    }))
    return container
}

const insertModal = defineModal({
    name: "clipboard",
    buildContent: buildInsertModal,
    onOpen: () => {
        historyPanel.reset()
        selectTab(HISTORY_TAB)
        gifPanel.refresh()
        historyPanel.focusSearch()
    },
})

export const toggleClipboard = insertModal.toggle
