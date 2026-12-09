import GLib from "gi://GLib?version=2.0"
import Gtk from "gi://Gtk?version=3.0"
import { addClasses, createGhostButton, setClass } from "../lib/widgets"
import {
    appName, appPolicy, deleteRule, setAppPolicy, toggleRule,
    type AppPolicy, type ConnectionEvent, type FirewallRule, type RuleOperator, type StatsGroup,
} from "./bridge"
import { ACTION_LABELS, describeRule, durationLabel } from "./fields"
import { createCard, createLabel, createSegmented, timeAgo } from "./ui"

/** Filas de las listas del modal: conexiones, apps, reglas y estadísticas. */

const POLICY_OPTIONS: { value: AppPolicy, label: string }[] = [
    { value: "allow", label: "Permitir" }, { value: "ask", label: "Preguntar" }, { value: "deny", label: "Bloquear" },
]

function createPolicySelector(app: string, current: AppPolicy): Gtk.Widget {
    const selector = createSegmented(POLICY_OPTIONS, (policy) => setAppPolicy(app, policy as AppPolicy))
    selector.select(current)
    return selector.widget
}

function createRowButton(label: string, className: string, tooltip: string, onClick: () => void): Gtk.Button {
    const button = createGhostButton({ label, className })
    button.tooltip_text = tooltip
    button.valign = Gtk.Align.CENTER
    button.connect("clicked", onClick)
    return button
}

function formatDate(unixSeconds: number): string {
    return GLib.DateTime.new_from_unix_local(Math.floor(unixSeconds)).format("%d/%m/%Y %H:%M:%S") ?? ""
}

/** Condiciones iniciales de "crear regla desde esta conexión": su programa y su destino. */
export function conditionsFromEvent(event: ConnectionEvent): RuleOperator[] {
    const condition = (operand: string, data: string): RuleOperator => ({ type: "simple", operand, data, sensitive: false, list: [] })
    const destination = event.host !== event.ip ? condition("dest.host", event.host) : condition("dest.ip", event.ip)
    return [condition("process.path", event.app), destination, condition("dest.port", String(event.port))]
}

export const eventKey = (event: ConnectionEvent) => `${event.time}-${event.pid}-${event.port}`

export interface ConnectionRowOptions {
    rules: FirewallRule[]
    isExpanded: boolean
    onToggleDetails(): void
    onCreateRule(): void
}

/** Conexión del historial; al pulsarla muestra sus detalles. */
export function createConnectionRow(event: ConnectionEvent, options: ConnectionRowOptions): Gtk.Widget {
    const dot = createLabel("●", "fw-dot", { ellipsize: 0 })
    setClass(dot, "fw-dot--blocked", event.action !== "allow")

    const text = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, hexpand: true })
    text.pack_start(createLabel(appName(event.app), "fw-app-name"), false, false, 0)
    text.pack_start(createLabel(`→ ${event.host}:${event.port} · ${event.proto}`, "fw-detail"), false, false, 0)

    const summary = new Gtk.Box({ visible: true, spacing: 12 })
    summary.pack_start(dot, false, false, 0)
    summary.pack_start(text, true, true, 0)
    summary.pack_start(createLabel(timeAgo(event.time), "fw-time", { ellipsize: 0 }), false, false, 0)
    if (event.app) summary.pack_start(createPolicySelector(event.app, appPolicy(event.app, options.rules)), false, false, 0)
    summary.pack_start(createRowButton("+ Regla", "fw-secondary-btn", "Crear una regla con este programa y este destino", options.onCreateRule), false, false, 0)

    const content = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 8 })
    content.pack_start(summary, false, false, 0)
    if (options.isExpanded) {
        const lines: [string, string][] = [
            ["Fecha", formatDate(event.time)],
            ["Resultado", `${ACTION_LABELS[event.action] ?? event.action}${event.rule ? ` · regla ${event.rule}` : ""}`],
            ["Programa", event.app],
            ["Comando", event.args || "—"],
            ["Proceso", `PID ${event.pid} · UID ${event.uid}`],
            ["Destino", `${event.host} · ${event.ip}:${event.port} (${event.proto})`],
        ]
        const details = new Gtk.Grid({ visible: true, row_spacing: 4, column_spacing: 12, margin_start: 22 })
        lines.forEach(([label, value], row) => {
            details.attach(createLabel(label, "fw-form-label", { ellipsize: 0 }), 0, row, 1, 1)
            details.attach(createLabel(value, "fw-detail", { selectable: true, wrap: true, ellipsize: 0, hexpand: true }), 1, row, 1, 1)
        })
        content.pack_start(details, false, false, 0)
    }

    // EventBox: una Gtk.Box no recibe clics
    const clickable = new Gtk.EventBox({ visible: true })
    clickable.add(createCard(content, "fw-row"))
    clickable.connect("button-press-event", () => {
        options.onToggleDetails()
        return false
    })
    return clickable
}

export interface AppSummary {
    app: string
    total: number
    blocked: number
    last: number // 0 si no tiene conexiones en el periodo
}

export function createAppRow(summary: AppSummary, rules: FirewallRule[]): Gtk.Widget {
    const activity = summary.total
        ? `${summary.total} conexiones${summary.blocked ? ` (${summary.blocked} bloqueadas)` : ""} · última ${timeAgo(summary.last)}`
        : "Sin conexiones en este periodo"
    const text = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, hexpand: true })
    text.pack_start(createLabel(appName(summary.app), "fw-app-name"), false, false, 0)
    text.pack_start(createLabel(summary.app, "fw-detail"), false, false, 0)
    text.pack_start(createLabel(activity, "fw-detail"), false, false, 0)

    const row = new Gtk.Box({ visible: true, spacing: 12 })
    row.pack_start(text, true, true, 0)
    row.pack_start(createPolicySelector(summary.app, appPolicy(summary.app, rules)), false, false, 0)
    return createCard(row, "fw-row")
}

export function createRuleRow(rule: FirewallRule, onEdit: (rule: FirewallRule) => void): Gtk.Widget {
    const toggle = new Gtk.Switch({ visible: true, active: rule.enabled, valign: Gtk.Align.CENTER })
    addClasses(toggle, "fw-switch")
    toggle.connect("notify::active", () => toggleRule(rule.name, toggle.active))

    const flags = [durationLabel(rule.duration), rule.precedence ? "prioritaria" : "", rule.nolog ? "sin registro" : ""]
    const text = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, hexpand: true })
    text.pack_start(createLabel(rule.name, "fw-app-name"), false, false, 0)
    text.pack_start(createLabel(describeRule(rule), "fw-detail"), false, false, 0)
    text.pack_start(createLabel(flags.filter(Boolean).join(" · ") + (rule.description ? ` · ${rule.description}` : ""), "fw-detail"), false, false, 0)

    const badge = createLabel(ACTION_LABELS[rule.action] ?? rule.action, "fw-badge", { ellipsize: 0, valign: Gtk.Align.CENTER })
    addClasses(badge, `fw-badge--${rule.action}`)

    // borrar pide un segundo clic: no hay papelera
    let isConfirming = false
    const deleteButton = createRowButton("✕", "fw-remove-btn", "Borrar regla", () => {
        if (isConfirming) return deleteRule(rule.name)
        isConfirming = true
        deleteButton.label = "¿Borrar?"
    })

    const row = new Gtk.Box({ visible: true, spacing: 12 })
    row.tooltip_text = describeRule(rule).split("  ·  ").join("\n")
    row.pack_start(toggle, false, false, 0)
    row.pack_start(text, true, true, 0)
    row.pack_start(badge, false, false, 0)
    row.pack_start(createRowButton("Editar", "fw-secondary-btn", "Editar regla", () => onEdit(rule)), false, false, 0)
    row.pack_start(deleteButton, false, false, 0)
    const card = createCard(row, "fw-row")
    setClass(card, "fw-row--disabled", !rule.enabled)
    return card
}

/** Fila de estadísticas: nombre, barra proporcional al más visto, totales. Al pulsarla filtra Conexiones. */
export function createStatsRow(group: StatsGroup, maxTotal: number, onSelect: () => void): Gtk.Widget {
    const bar = new Gtk.LevelBar({ visible: true, min_value: 0, max_value: 1, value: group.total / Math.max(1, maxTotal), valign: Gtk.Align.CENTER })
    addClasses(bar, "fw-bar")
    setClass(bar, "fw-bar--blocked", group.blocked > group.allowed)

    const text = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, hexpand: true, spacing: 4 })
    text.pack_start(createLabel(group.label || "(vacío)", "fw-app-name"), false, false, 0)
    text.pack_start(bar, false, false, 0)

    const counts = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, valign: Gtk.Align.CENTER })
    counts.pack_start(createLabel(`${group.total}`, "fw-count", { xalign: 1, ellipsize: 0 }), false, false, 0)
    const blocked = createLabel(group.blocked ? `${group.blocked} bloqueadas` : timeAgo(group.last), "fw-detail", { xalign: 1, ellipsize: 0 })
    setClass(blocked, "fw-detail--blocked", group.blocked > 0)
    counts.pack_start(blocked, false, false, 0)

    const row = new Gtk.Box({ visible: true, spacing: 16 })
    row.pack_start(text, true, true, 0)
    row.pack_start(counts, false, false, 0)

    const clickable = new Gtk.EventBox({ visible: true, tooltip_text: "Ver estas conexiones" })
    clickable.add(createCard(row, "fw-row"))
    clickable.connect("button-press-event", () => {
        onSelect()
        return true
    })
    return clickable
}

/** Recuadro de un total (Estadísticas). */
export function createTotalCard(label: string, value: string, className = ""): Gtk.Widget {
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 2 })
    const valueLabel = createLabel(value, "fw-total-value")
    if (className) addClasses(valueLabel, className)
    box.pack_start(valueLabel, false, false, 0)
    box.pack_start(createLabel(label, "fw-detail"), false, false, 0) // con elipsis: no ensancha el modal
    const card = createCard(box, "fw-total", [10, 14])
    card.hexpand = true
    return card
}
