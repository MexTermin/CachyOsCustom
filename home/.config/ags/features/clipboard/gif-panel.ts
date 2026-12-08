import Gtk from "gi://Gtk?version=3.0"
import GdkPixbuf from "gi://GdkPixbuf?version=2.0"
import { listFilesByExtension } from "../../lib/files"
import { PATHS } from "../../lib/paths"
import { addClasses, createEmptyState, createGhostButton, createScrollArea, removeAllChildren } from "../../ui/widgets"

const GIF_EXTENSIONS = ["gif", "webp", "png", "jpg", "jpeg"]
const THUMBNAIL_SIZE = 100

export interface GifPanel {
    widget: Gtk.Widget
    /** Vuelve a leer la carpeta (al abrir el modal). */
    refresh(): void
}

function createGifButton(path: string, onPick: (path: string) => void): Gtk.Button {
    const image = Gtk.Image.new()
    try {
        image.set_from_pixbuf(GdkPixbuf.Pixbuf.new_from_file_at_size(path, THUMBNAIL_SIZE, THUMBNAIL_SIZE))
    } catch (_) {
        image.set_from_icon_name("image-x-generic", Gtk.IconSize.DIALOG)
    }
    const button = createGhostButton({ className: "gif-btn" })
    button.add(image)
    button.connect("clicked", () => onPick(path))
    return button
}

/** Pestaña "GIF/Image": miniaturas de GIF e imágenes (WebP, PNG, JPEG) de ~/Pictures/Images (incluye subcarpetas). */
export function createGifPanel(onPick: (path: string) => void): GifPanel {
    const grid = new Gtk.FlowBox({ visible: true, valign: Gtk.Align.START, homogeneous: true, min_children_per_line: 3, max_children_per_line: 5, selection_mode: Gtk.SelectionMode.NONE })
    addClasses(grid, "gif-grid")
    const scroll = createScrollArea(grid)
    const hint = createEmptyState("Coloca tus GIFs e imágenes en\n~/Pictures/Images")

    const widget = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 10 })
    widget.pack_start(scroll, true, true, 0)
    widget.pack_start(hint, true, true, 0)

    function refresh(): void {
        removeAllChildren(grid)
        const files = listFilesByExtension(PATHS.images, GIF_EXTENSIONS, true)
        scroll.visible = files.length > 0
        hint.visible = files.length === 0
        for (const path of files) grid.add(createGifButton(path, onPick))
        grid.show_all()
    }

    refresh()
    return { widget, refresh }
}
