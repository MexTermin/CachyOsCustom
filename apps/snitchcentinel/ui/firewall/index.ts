import Gdk from "gi://Gdk?version=3.0"
import Gtk from "gi://Gtk?version=3.0"
import { defineAppWindow } from "../lib/window"
import { createTabBar } from "../lib/tab-bar"
import { addClasses, createEmptyState, createGhostButton, createScrollArea, createSearchEntry, removeAllChildren, setClass } from "../lib/widgets"
import {
    clearEvents, dismissNotice, getState, onStateChange, queryHistory, queryStats, setInterception,
    type ActionFilter, type FirewallRule, type FirewallState, type HistoryFilter, type RuleOperator, type StatsGroupBy,
} from "./bridge"
import { describeRule } from "./fields"
import { createRuleEditor, type RuleEditor } from "./rule-editor"
import { createSettingsPanel, type SettingsPanel } from "./settings"
import {
    conditionsFromEvent, createAppRow, createConnectionRow, createRuleRow, createStatsRow, createTotalCard, eventKey,
    type AppSummary,
} from "./rows"
import { createCard, createLabel, createSegmented } from "./ui"

const DEFAULT_WIDTH = 940
const DEFAULT_HEIGHT = 720
// tamaño mínimo del contenido: cabe la pestaña más ancha (Estadísticas) sin cortarse
const MIN_WIDTH = 860
const MIN_HEIGHT = 560
const MAX_ROWS = 150 // la lista se redibuja entera: más filas la harían lenta
const NOTICE_SECONDS = 15

enum Tab { Connections, Apps, Rules, Stats, Settings }
const TAB_LABELS = ["Conexiones", "Apps", "Reglas", "Estadísticas", "Ajustes"]
const SEARCH_PLACEHOLDERS = ["Buscar app, dominio, IP, puerto…", "Buscar apps…", "Buscar reglas…", "Filtrar…"]
const ACTION_OPTIONS: { value: ActionFilter, label: string }[] = [
    { value: "all", label: "Todas" }, { value: "allow", label: "Permitidas" }, { value: "blocked", label: "Bloqueadas" },
]
const RANGES: [string, number][] = [["Última hora", 3600], ["24 horas", 86400], ["7 días", 7 * 86400], ["Todo", 0]]
const DEFAULT_RANGE = 1
const GROUP_OPTIONS: { value: StatsGroupBy, label: string }[] = [
    { value: "host", label: "Dominios" }, { value: "app", label: "Apps" }, { value: "port", label: "Puertos" },
    { value: "ip", label: "IPs" }, { value: "user", label: "Usuarios" }, { value: "rule", label: "Reglas" },
    { value: "proto", label: "Protocolos" },
]
// al pulsar una fila de estadísticas, qué texto se busca en Conexiones
const GROUP_SEARCH: Record<StatsGroupBy, boolean> = { host: true, app: true, port: true, ip: true, user: false, rule: true, proto: false }

let activeTab = Tab.Connections
let actionFilter: ActionFilter = "all"
let rangeIndex = DEFAULT_RANGE
let groupBy: StatsGroupBy = "host"
let isEditing = false
const expanded = new Set<string>()

let render: (force?: boolean) => void = () => {}
let selectTab: (index: number) => void
let editor: RuleEditor
let settings: SettingsPanel
let search: Gtk.Entry

function statusText(state: FirewallState): string {
    if (!state.bridgeRunning) return "Puente detenido · systemctl --user start snitchcentinel-bridge"
    if (!state.online) return "opensnitchd desconectado · sudo systemctl start opensnitchd"
    return state.interception ? `Vigilando · OpenSnitch ${state.version}` : "En pausa: todo pasa sin revisar"
}

function formatUptime(seconds = 0): string {
    const hours = Math.floor(seconds / 3600)
    return hours >= 24 ? `${Math.floor(hours / 24)} d ${hours % 24} h` : `${hours} h ${Math.floor((seconds % 3600) / 60)} min`
}

function currentFilter(): HistoryFilter {
    const seconds = RANGES[rangeIndex][1]
    return { query: search.get_text().trim(), action: actionFilter, since: seconds ? Date.now() / 1000 - seconds : 0 }
}

/** Apps del periodo (según el historial) más las que tienen regla aunque no se hayan conectado. */
function appSummaries(state: FirewallState, filter: HistoryFilter): AppSummary[] {
    const apps: AppSummary[] = queryStats("app", filter).rows.filter((g) => g.key)
        .map((g) => ({ app: g.key, total: g.total, blocked: g.blocked, last: g.last }))
    const seen = new Set(apps.map((a) => a.app))
    const query = filter.query.toLowerCase()
    for (const rule of state.rules) {
        if (rule.app && !seen.has(rule.app) && rule.app.toLowerCase().includes(query)) {
            apps.push({ app: rule.app, total: 0, blocked: 0, last: 0 })
            seen.add(rule.app)
        }
    }
    return apps
}

/** Ventana principal (atajo → `ags request -i snitchcentinel toggle`): conexiones, apps, reglas, estadísticas y ajustes. */
function buildFirewallModal(): Gtk.Widget {
    const status = createLabel("", "fw-status", { hexpand: true })
    const interceptionSwitch = new Gtk.Switch({ visible: true, valign: Gtk.Align.CENTER })
    addClasses(interceptionSwitch, "fw-switch")
    let isUpdatingSwitch = false
    interceptionSwitch.connect("notify::active", () => {
        if (!isUpdatingSwitch) setInterception(interceptionSwitch.active)
    })

    const header = new Gtk.Box({ visible: true, spacing: 10 })
    header.pack_start(createLabel("SnitchCentinel", "fw-title", { ellipsize: 0 }), false, false, 0)
    header.pack_start(status, true, true, 0)
    header.pack_start(createLabel("Protección", "fw-switch-label", { ellipsize: 0 }), false, false, 0)
    header.pack_start(interceptionSwitch, false, false, 0)

    // aviso cuando el demonio rechaza un cambio
    const noticeText = createLabel("", "fw-notice-text", { hexpand: true, ellipsize: 0, wrap: true })
    const noticeClose = createGhostButton({ label: "✕", className: "fw-remove-btn" })
    noticeClose.connect("clicked", () => dismissNotice())
    const noticeRow = new Gtk.Box({ visible: true, spacing: 8 })
    noticeRow.pack_start(noticeText, true, true, 0)
    noticeRow.pack_start(noticeClose, false, false, 0)
    const notice = createCard(noticeRow, "fw-notice", [6, 12])
    notice.visible = false

    // filtros: búsqueda, permitidas/bloqueadas y periodo
    search = createSearchEntry(SEARCH_PLACEHOLDERS[0])
    const actionSelector = createSegmented(ACTION_OPTIONS, (value) => {
        actionFilter = value as ActionFilter
        render(true)
    })
    actionSelector.select(actionFilter)
    const range = new Gtk.ComboBoxText({ visible: true, valign: Gtk.Align.CENTER })
    addClasses(range, "fw-combo")
    for (const [label] of RANGES) range.append_text(label)
    range.set_active(rangeIndex)
    range.connect("changed", () => {
        rangeIndex = Math.max(0, range.get_active())
        render(true)
    })
    const historyFilters = new Gtk.Box({ visible: true, spacing: 8 })
    historyFilters.pack_start(actionSelector.widget, false, false, 0)
    historyFilters.pack_start(range, false, false, 0)
    const filterBar = new Gtk.Box({ visible: true, spacing: 10 })
    filterBar.pack_start(search, true, true, 0)
    filterBar.pack_start(historyFilters, false, false, 0)

    // cabecera de Estadísticas: totales y agrupación
    const totals = new Gtk.Box({ visible: true, spacing: 10, homogeneous: true })
    const groupSelector = createSegmented(GROUP_OPTIONS, (value) => {
        groupBy = value as StatsGroupBy
        render(true)
    })
    groupSelector.select(groupBy)
    const statsHeader = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 10 })
    statsHeader.pack_start(totals, false, false, 0)
    statsHeader.pack_start(groupSelector.widget, false, false, 0)

    const list = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 4 })
    let isConfirmingClear = false
    const clearButton = createGhostButton({ label: "Borrar historial", className: "fw-clear-btn" })
    clearButton.connect("clicked", () => {
        if (!isConfirmingClear) {
            isConfirmingClear = true
            clearButton.label = "¿Borrar todo el historial?"
            return
        }
        clearEvents()
        isConfirmingClear = false
        clearButton.label = "Borrar historial"
        render(true)
    })
    const newRuleButton = createGhostButton({ label: "+ Nueva regla", className: "fw-primary-btn" })
    newRuleButton.connect("clicked", () => openEditor(null))
    const footer = new Gtk.Box({ visible: true, spacing: 8 })
    footer.pack_start(newRuleButton, false, false, 0)
    footer.pack_end(clearButton, false, false, 0)

    const browser = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 12 })
    browser.pack_start(filterBar, false, false, 0)
    browser.pack_start(statsHeader, false, false, 0)
    browser.pack_start(createScrollArea(list), true, true, 0)
    browser.pack_start(footer, false, false, 0)

    settings = createSettingsPanel()

    editor = createRuleEditor(() => {
        isEditing = false
        render(true)
    })

    function openEditor(rule: FirewallRule | null, initialConditions: RuleOperator[] = []): void {
        isEditing = true
        editor.edit(rule, initialConditions)
        render(true)
    }

    const tabs = createTabBar(TAB_LABELS, (index) => {
        activeTab = index
        isEditing = false
        render(true)
    }, { boxed: true })
    selectTab = tabs.select

    function buildRows(state: FirewallState): Gtk.Widget[] {
        const filter = currentFilter()
        switch (activeTab) {
            case Tab.Connections:
                return queryHistory(filter).map((event) => createConnectionRow(event, {
                    rules: state.rules,
                    isExpanded: expanded.has(eventKey(event)),
                    onToggleDetails: () => {
                        const key = eventKey(event)
                        if (!expanded.delete(key)) expanded.add(key)
                        render(true)
                    },
                    onCreateRule: () => openEditor(null, conditionsFromEvent(event)),
                }))
            case Tab.Apps:
                return appSummaries(state, filter).map((summary) => createAppRow(summary, state.rules))
            case Tab.Rules: {
                const query = filter.query.toLowerCase()
                return [...state.rules].sort((a, b) => a.name.localeCompare(b.name))
                    .filter((r) => !query || [r.name, r.description, describeRule(r)].some((f) => f.toLowerCase().includes(query)))
                    .map((rule) => createRuleRow(rule, (r) => openEditor(r)))
            }
            case Tab.Stats: {
                const result = queryStats(groupBy, filter)
                const daemon = state.daemon_stats
                removeAllChildren(totals)
                totals.pack_start(createTotalCard("conexiones en el periodo", `${result.totals.total}`), true, true, 0)
                totals.pack_start(createTotalCard("permitidas", `${result.totals.allowed}`, "fw-total-value--allow"), true, true, 0)
                totals.pack_start(createTotalCard("bloqueadas", `${result.totals.blocked}`, "fw-total-value--deny"), true, true, 0)
                totals.pack_start(createTotalCard(`reglas · ${daemon.dns_responses ?? 0} DNS`, `${state.rules.length}`), true, true, 0)
                totals.pack_start(createTotalCard("OpenSnitch activo", formatUptime(daemon.uptime)), true, true, 0)
                const max = result.rows[0]?.total ?? 1
                return result.rows.map((group) => createStatsRow(group, max, () => {
                    if (GROUP_SEARCH[groupBy]) search.set_text(group.key)
                    selectTab(Tab.Connections)
                }))
            }
        }
        return []
    }

    let lastSignature = ""
    render = (force = false) => {
        const state = getState()
        status.label = statusText(state)
        setClass(status, "fw-status--warning", !state.online || !state.interception)
        isUpdatingSwitch = true
        interceptionSwitch.active = state.online && state.interception
        interceptionSwitch.sensitive = state.online
        isUpdatingSwitch = false

        const showNotice = state.notice !== null && Date.now() / 1000 - state.notice.time < NOTICE_SECONDS
        notice.visible = showNotice
        if (showNotice) noticeText.label = state.notice!.text

        const isSettings = activeTab === Tab.Settings
        browser.visible = !isEditing && !isSettings
        editor.widget.visible = isEditing
        settings.widget.visible = isSettings && !isEditing
        if (isEditing) return // no redibujar mientras se edita: se perdería lo escrito
        if (isSettings) {
            if (force) settings.load(state) // solo al entrar en la pestaña: si no, pisaría lo que estás cambiando
            return
        }

        // solo se reconstruye la lista si cambió algo que la afecta (si no, cada Ping del demonio la redibujaría)
        const signature = JSON.stringify([
            state.events[0]?.time ?? 0, state.rules.map((r) => `${r.name}${r.enabled}${r.action}${r.duration}`),
            state.bridgeRunning,
        ])
        if (!force && signature === lastSignature) return
        lastSignature = signature

        historyFilters.visible = activeTab !== Tab.Rules
        statsHeader.visible = activeTab === Tab.Stats
        clearButton.visible = activeTab === Tab.Connections
        newRuleButton.visible = activeTab === Tab.Rules
        search.placeholder_text = SEARCH_PLACEHOLDERS[activeTab]

        const rows = buildRows(state)
        removeAllChildren(list)
        if (rows.length === 0) {
            const empty = search.get_text() ? "Sin coincidencias"
                : ["Sin conexiones en este periodo", "Sin apps todavía", "Sin reglas", "Sin datos en este periodo"][activeTab]
            list.pack_start(createEmptyState(empty), true, true, 0)
        }
        for (const row of rows.slice(0, MAX_ROWS)) list.pack_start(row, false, false, 0)
    }
    search.connect("changed", () => render(true))

    const content = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 14, margin: 22 })
    content.pack_start(header, false, false, 0)
    content.pack_start(notice, false, false, 0)
    content.pack_start(tabs.widget, false, false, 0)
    content.pack_start(browser, true, true, 0)
    content.pack_start(editor.widget, true, true, 0)
    content.pack_start(settings.widget, true, true, 0)

    // Tab / Shift+Tab cambian de pestaña; Ctrl+N crea una regla. En el editor Tab mueve el foco entre campos.
    content.connect("realize", () => content.get_toplevel().connect("key-press-event", (_: Gtk.Widget, event: Gdk.Event) => {
        const key = event.get_keyval()[1]
        const isCtrlPressed = (event.get_state()[1] & Gdk.ModifierType.CONTROL_MASK) !== 0
        if (!isEditing && isCtrlPressed && key === Gdk.KEY_n) {
            selectTab(Tab.Rules)
            openEditor(null)
            return true
        }
        if (isEditing || (key !== Gdk.KEY_Tab && key !== Gdk.KEY_ISO_Left_Tab)) return false
        const isShiftPressed = (event.get_state()[1] & Gdk.ModifierType.SHIFT_MASK) !== 0
        const step = key === Gdk.KEY_ISO_Left_Tab || isShiftPressed ? -1 : 1
        selectTab((activeTab + step + TAB_LABELS.length) % TAB_LABELS.length)
        return true
    }))

    const container = new Gtk.Box({ visible: true, width_request: MIN_WIDTH, height_request: MIN_HEIGHT })
    addClasses(container, "modal-surface", "fw-popup", "fw-window")
    container.pack_start(content, true, true, 0)
    return container
}

const firewallWindow = defineAppWindow({
    title: "SnitchCentinel",
    defaultWidth: DEFAULT_WIDTH,
    defaultHeight: DEFAULT_HEIGHT,
    buildContent: buildFirewallModal,
    onOpen: () => {
        selectTab(activeTab)
        search.grab_focus()
    },
})

onStateChange(() => {
    if (firewallWindow.isOpen()) render()
})

export const toggleFirewall = firewallWindow.toggle
export const openFirewall = firewallWindow.open
export const closeFirewall = firewallWindow.close
