import { Astal, Gdk } from "ags/gtk3"
import Gtk from "gi://Gtk?version=3.0"
import { createComputed, createEffect, createState } from "ags"
import { runAfter } from "../../lib/process"
import { defineModal } from "../../ui/modal"
import { createPowerActionRow } from "../../ui/power-actions"
import {
    addClasses, createScrollArea, createSearchEntry, createSectionTitle, removeAllChildren, scrollIntoView, scrollToTop,
} from "../../ui/widgets"
import { launchApp, loadInstalledApps, type AppEntry } from "./app-catalog"
import { lastLaunchTimes, pinnedAppIds, recordLaunch, selectPinnedAndRecent, togglePinned } from "./app-history"
import { createAppTile } from "./app-tile"
import { GridNavigator } from "./grid-navigation"

const COLUMNS = 4
// el foco va al buscador cuando la ventana ya está mapeada
const FOCUS_DELAY_MS = 50

const installedApps = loadInstalledApps()
const [query, setQuery] = createState("")

/** Lo que muestra el menú: con búsqueda, solo resultados; sin ella, fijadas+recientes arriba y todas abajo. */
const visibleSections = createComputed(() => {
    const pinned = new Set(pinnedAppIds())
    const text = query().toLowerCase()
    if (text) return { top: [] as AppEntry[], all: installedApps.filter((app) => app.name.toLowerCase().includes(text)), pinned }
    return { top: selectPinnedAndRecent(installedApps, pinned, lastLaunchTimes()), all: installedApps, pinned }
})

let searchEntry: Gtk.Entry
let scrollArea: Astal.Scrollable

function openApp(app: AppEntry): void {
    recordLaunch(app.desktopId)
    launchApp(app.desktopId)
    launcherModal.close()
}

function createAppGrid(): Gtk.FlowBox {
    const grid = new Gtk.FlowBox({
        visible: true, homogeneous: true, valign: Gtk.Align.START,
        max_children_per_line: COLUMNS, min_children_per_line: COLUMNS,
        column_spacing: 6, row_spacing: 6,
        selection_mode: Gtk.SelectionMode.SINGLE, activate_on_single_click: false, can_focus: true,
    }) as Gtk.FlowBox
    addClasses(grid, "launcher-grid")
    grid.connect("child-activated", (_: Gtk.FlowBox, child: Gtk.FlowBoxChild) => (child.get_child() as Gtk.Button).clicked())
    return grid
}

function fillGrid(grid: Gtk.FlowBox, apps: AppEntry[], pinned: Set<string>): void {
    removeAllChildren(grid)
    const actions = { onLaunch: openApp, onTogglePin: (app: AppEntry) => togglePinned(app.desktopId) }
    for (const app of apps) grid.add(createAppTile(app, pinned.has(app.desktopId), actions))
    grid.show_all()
}

/** Teclas dentro de las grillas: flechas navegan, Enter abre, Esc vuelve al buscador y el resto escribe en él. */
function handleGridKey(navigator: GridNavigator, event: Gdk.Event): boolean {
    const key = event.get_keyval()[1]
    switch (key) {
        case Gdk.KEY_Up: navigator.moveVertically(-1); break
        case Gdk.KEY_Down: navigator.moveVertically(1); break
        case Gdk.KEY_Left: navigator.moveHorizontally(-1); break
        case Gdk.KEY_Right: navigator.moveHorizontally(1); break
        case Gdk.KEY_Return:
        case Gdk.KEY_KP_Enter: (navigator.selectedChild()?.get_child() as Gtk.Button | null)?.clicked(); break
        case Gdk.KEY_Escape: navigator.reset(); searchEntry.grab_focus(); break
        default:
            navigator.reset()
            searchEntry.grab_focus()
            Gtk.main_do_event(event.copy())
    }
    return true
}

function handleSearchKey(navigator: GridNavigator, event: Gdk.Event): boolean {
    const key = event.get_keyval()[1]
    if (key === Gdk.KEY_Down) navigator.select(0)
    else if (key === Gdk.KEY_Up) navigator.select(navigator.count - 1)
    else return false
    return true
}

function buildAppsPanel(): Gtk.Widget {
    const topGrid = createAppGrid()
    const allGrid = createAppGrid()
    const topTitle = createSectionTitle("Recientes")
    const allTitle = createSectionTitle("Todas", "launcher-all-title")
    const navigator = new GridNavigator([topGrid, allGrid], COLUMNS, (child) => scrollIntoView(scrollArea, child))

    const sections = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true })
    for (const widget of [topTitle, topGrid, allTitle, allGrid]) sections.pack_start(widget, false, false, 0)
    scrollArea = createScrollArea(sections)

    for (const grid of [topGrid, allGrid]) grid.connect("key-press-event", (_: Gtk.Widget, event: Gdk.Event) => handleGridKey(navigator, event))
    searchEntry = createSearchEntry("Buscar...")
    searchEntry.connect("changed", () => setQuery(searchEntry.get_text()))
    searchEntry.connect("key-press-event", (_: Gtk.Widget, event: Gdk.Event) => handleSearchKey(navigator, event))

    createEffect(() => {
        const { top, all, pinned } = visibleSections()
        navigator.reset()
        fillGrid(topGrid, top, pinned)
        fillGrid(allGrid, all, pinned)
        topGrid.visible = topTitle.visible = allTitle.visible = top.length > 0
    }, { immediate: true })

    const panel = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true })
    addClasses(panel, "modal-surface", "launcher-popup")
    panel.pack_start(searchEntry, false, false, 0)
    panel.pack_start(scrollArea, true, true, 0)
    return panel
}

/** Segundo recuadro debajo del launcher: mismas opciones que el menú de apagado, a todo el ancho. */
function buildPowerPanel(): Gtk.Widget {
    const panel = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true })
    addClasses(panel, "modal-surface", "power-panel")
    panel.pack_start(createPowerActionRow(() => launcherModal.close(), { fillWidth: true }), false, false, 0)
    return panel
}

function buildLauncher(): Gtk.Widget {
    const column = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 8 })
    column.pack_start(buildAppsPanel(), false, false, 0)
    column.pack_start(buildPowerPanel(), false, false, 0)
    return column
}

const launcherModal = defineModal({
    name: "launcher",
    buildContent: buildLauncher,
    closeOnOtherMonitors: true,
    onOpen: () => {
        searchEntry.set_text("")
        scrollToTop(scrollArea)
        runAfter(FOCUS_DELAY_MS, () => searchEntry.grab_focus())
    },
    onClose: () => searchEntry.set_text(""),
})

export const toggleLauncher = launcherModal.toggle
