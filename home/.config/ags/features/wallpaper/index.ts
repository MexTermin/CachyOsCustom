import Gio from "gi://Gio?version=2.0"
import Gtk from "gi://Gtk?version=3.0"
import { fileName } from "../../lib/files"
import { PATHS } from "../../lib/paths"
import { defineModal } from "../../ui/modal"
import { createTabBar, type TabBar } from "../../ui/tab-bar"
import { addClasses, createGhostButton, createScrollArea, createSectionTitle, removeAllChildren } from "../../ui/widgets"
import { FIT_MODES, listWallpapers, readSavedFitMode, setFitMode, setWallpaper } from "./hyprpaper"

export { restoreSavedWallpaper } from "./hyprpaper"

const LIST_MAX_HEIGHT = 400

let wallpaperList: Gtk.Box
let fitModeTabs: TabBar
let currentFitMode = readSavedFitMode()

function createWallpaperButton(path: string): Gtk.Button {
    const button = createGhostButton({ label: fileName(path), className: "wall-item" })
    button.connect("clicked", () => {
        setWallpaper(path)
        wallpaperPicker.close()
    })
    return button
}

function createOpenFolderButton(): Gtk.Button {
    const button = createGhostButton({ label: "Abrir carpeta", className: "wall-item" })
    addClasses(button, "wall-open")
    button.connect("clicked", () => {
        Gio.AppInfo.launch_default_for_uri(`file://${PATHS.wallpapers}`, null)
        wallpaperPicker.close()
    })
    return button
}

/** Botones de ajuste (Rellenar/Ajustar/…): se aplican al momento sobre el fondo actual. */
function createFitModeTabs(): TabBar {
    const tabs = createTabBar(
        FIT_MODES.map((fit) => fit.label),
        (index) => {
            const { mode } = FIT_MODES[index]
            if (mode === currentFitMode) return // al abrir solo se marca, sin volver a aplicar el fondo
            currentFitMode = mode
            setFitMode(mode)
        },
    )
    addClasses(tabs.widget, "wall-fit")
    return tabs
}

/** Se llama al abrir: la lista se vuelve a leer por si cambiaron las imágenes. */
function refreshWallpaperList(): void {
    removeAllChildren(wallpaperList)
    for (const path of listWallpapers()) wallpaperList.pack_start(createWallpaperButton(path), false, false, 0)
    wallpaperList.show_all()
    currentFitMode = readSavedFitMode()
    fitModeTabs.select(FIT_MODES.findIndex((fit) => fit.mode === currentFitMode))
}

function buildWallpaperPicker(): Gtk.Widget {
    wallpaperList = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true })
    const container = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 4 })
    addClasses(container, "modal-surface", "wallpaper-popup")
    container.pack_start(createSectionTitle("Wallpapers", "wallpaper-header"), false, false, 0)
    container.pack_start(createScrollArea(wallpaperList, { maxHeight: LIST_MAX_HEIGHT }), true, true, 0)
    container.pack_start(createOpenFolderButton(), false, false, 0)
    fitModeTabs = createFitModeTabs()
    container.pack_start(fitModeTabs.widget, false, false, 0)
    return container
}

const wallpaperPicker = defineModal({
    name: "wallpaper",
    buildContent: buildWallpaperPicker,
    halign: Gtk.Align.END,
    valign: Gtk.Align.START,
    onOpen: refreshWallpaperList,
})

export const toggleWallpaperPicker = wallpaperPicker.toggle
