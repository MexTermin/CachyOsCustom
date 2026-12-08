import { Astal, Gdk } from "ags/gtk3"
import Gtk from "gi://Gtk?version=3.0"
import {
    addClasses, createEmptyState, createGhostButton, createScrollArea, createSearchEntry, createSectionTitle,
    removeAllChildren, scrollIntoView, setClass,
} from "../../ui/widgets"
import { deleteClip, isImageClip, loadClipHistory, pinClip, readClipImage, readClipText, unpinClip, wipeHistory, type ClipItem } from "./history"

const PREVIEW_MAX_CHARS = 70
const PINNED_ICON = "📌"
const UNPINNED_ICON = "📍"

export interface HistoryPanel {
    widget: Gtk.Widget
    /** Recarga el historial y limpia la búsqueda (al abrir el modal). */
    reset(): void
    focusSearch(): void
}

/** Pestaña "Clipboard": historial con búsqueda, fijar/quitar, borrar y navegación con flechas + Enter. */
export interface HistoryPasteHandlers {
    onPasteText(text: string): void
    onPasteImage(bytes: Uint8Array): void
}

export function createHistoryPanel({ onPasteText, onPasteImage }: HistoryPasteHandlers): HistoryPanel {
    let items: ClipItem[] = []
    let visibleItems: ClipItem[] = []
    let rows: Gtk.Widget[] = []
    let selectedIndex = 0

    const search = createSearchEntry("Search clipboard...")
    const list = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 2 })
    const scroll: Astal.Scrollable = createScrollArea(list)

    function pasteItem(item: ClipItem): void {
        if (isImageClip(item)) {
            const bytes = readClipImage(item)
            if (bytes) onPasteImage(bytes)
            return
        }
        const text = readClipText(item)
        if (text) onPasteText(text)
    }

    /** Aplica un cambio al historial y vuelve a dibujar la lista. */
    function updateHistory(change: () => void): void {
        change()
        items = loadClipHistory()
        renderList()
    }

    function createRow(item: ClipItem): Gtk.Widget {
        const preview = new Gtk.Label({
            visible: true, label: item.preview || "(empty)", xalign: 0, ellipsize: 3,
            max_width_chars: PREVIEW_MAX_CHARS, halign: Gtk.Align.START, hexpand: true,
        })
        addClasses(preview, "clip-preview")
        const pasteButton = createGhostButton({ className: "clip-copy-btn" })
        pasteButton.add(preview)
        pasteButton.connect("clicked", () => pasteItem(item))

        const pinButton = createGhostButton({ label: item.isPinned ? PINNED_ICON : UNPINNED_ICON, className: "clip-pin-btn" })
        setClass(pinButton, "clip-pinned", item.isPinned)
        pinButton.connect("clicked", () => updateHistory(() => item.isPinned ? unpinClip(item) : pinClip(item)))

        const row = new Gtk.Box({ orientation: Gtk.Orientation.HORIZONTAL, visible: true, spacing: 4 })
        addClasses(row, "clip-row")
        row.pack_start(pasteButton, true, true, 0)
        row.pack_start(pinButton, false, false, 0)
        if (!item.isPinned) {
            const deleteButton = createGhostButton({ label: "✕", className: "clip-del-btn" })
            deleteButton.connect("clicked", () => updateHistory(() => deleteClip(item)))
            row.pack_start(deleteButton, false, false, 0)
        }
        return row
    }

    function appendRows(section: ClipItem[]): void {
        for (const item of section) {
            const row = createRow(item)
            rows.push(row)
            list.pack_start(row, false, false, 0)
        }
    }

    function renderList(): void {
        removeAllChildren(list)
        const text = search.get_text().toLowerCase()
        const matches = text ? items.filter((item) => item.preview.toLowerCase().includes(text)) : items
        const pinned = matches.filter((item) => item.isPinned)
        const others = matches.filter((item) => !item.isPinned)
        visibleItems = [...pinned, ...others]
        rows = []
        selectedIndex = 0

        if (matches.length === 0) list.pack_start(createEmptyState(text ? "No matches" : "Clipboard empty"), true, true, 0)
        if (pinned.length > 0) {
            list.pack_start(createSectionTitle("Pinned", "clip-section-header"), false, false, 0)
            appendRows(pinned)
        }
        if (pinned.length > 0 && others.length > 0) {
            const separator = new Gtk.Separator({ orientation: Gtk.Orientation.HORIZONTAL, visible: true })
            addClasses(separator, "clip-separator")
            list.pack_start(separator, false, false, 0)
        }
        appendRows(others)
        highlightSelectedRow()
        list.show_all()
    }

    function highlightSelectedRow(): void {
        rows.forEach((row, index) => setClass(row, "clip-selected", index === selectedIndex))
        if (rows[selectedIndex]) scrollIntoView(scroll, rows[selectedIndex])
    }

    function moveSelection(step: 1 | -1): void {
        if (visibleItems.length === 0) return
        selectedIndex = Math.max(0, Math.min(selectedIndex + step, visibleItems.length - 1))
        highlightSelectedRow()
    }

    search.connect("changed", renderList)
    search.connect("key-press-event", (_: Gtk.Widget, event: Gdk.Event) => {
        switch (event.get_keyval()[1]) {
            case Gdk.KEY_Down: moveSelection(1); return true
            case Gdk.KEY_Up: moveSelection(-1); return true
            case Gdk.KEY_Return:
            case Gdk.KEY_KP_Enter:
                if (visibleItems[selectedIndex]) pasteItem(visibleItems[selectedIndex])
                return true
            default: return false
        }
    })

    const clearButton = createGhostButton({ label: "Clear all", className: "clip-wipe-btn" })
    clearButton.connect("clicked", () => updateHistory(wipeHistory))
    const footer = new Gtk.Box({ visible: true, halign: Gtk.Align.END })
    footer.pack_end(clearButton, false, false, 0)

    const widget = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 10 })
    widget.pack_start(search, false, false, 0)
    widget.pack_start(scroll, true, true, 0)
    widget.pack_start(footer, false, false, 0)

    return {
        widget,
        reset() {
            items = loadClipHistory()
            search.set_text("")
            renderList()
        },
        focusSearch: () => search.grab_focus(),
    }
}
