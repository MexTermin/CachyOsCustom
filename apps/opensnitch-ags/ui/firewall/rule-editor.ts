import Gtk from "gi://Gtk?version=3.0"
import { addClasses, createGhostButton, createScrollArea, removeAllChildren, setClass } from "../lib/widgets"
import { saveRule, type FirewallRule, type RuleOperator, type RuleSpec } from "./bridge"
import { ACTION_LABELS, DURATIONS, ENV_OPERAND, FIELDS, conditionsOf, fieldFor, type ConditionType, type Field } from "./fields"
import { createCard, createLabel, createSegmented } from "./ui"

const TYPE_LABELS: Record<ConditionType, string> = {
    simple: "es igual a", regexp: "coincide (regex)", network: "está en la red", lists: "está en la lista",
}

export interface RuleEditor {
    widget: Gtk.Widget
    /** Abre el editor con una regla existente, o vacío (con condiciones iniciales opcionales) si es null. */
    edit(rule: FirewallRule | null, initialConditions?: RuleOperator[]): void
}

interface ConditionRow {
    widget: Gtk.Widget
    toCondition(): Omit<RuleOperator, "list">
}

function createCombo(labels: string[], active: number): Gtk.ComboBoxText {
    const combo = new Gtk.ComboBoxText({ visible: true, valign: Gtk.Align.CENTER })
    addClasses(combo, "fw-combo")
    for (const label of labels) combo.append_text(label)
    combo.set_active(Math.max(0, active))
    return combo
}

function createEntry(text: string, placeholder: string): Gtk.Entry {
    const entry = new Gtk.Entry({ visible: true, text, placeholder_text: placeholder, hexpand: true })
    addClasses(entry, "fw-entry")
    return entry
}

function createCheck(label: string, active: boolean, tooltip = ""): Gtk.CheckButton {
    const check = new Gtk.CheckButton({ visible: true, label, active, tooltip_text: tooltip || null })
    addClasses(check, "fw-check")
    return check
}

/** Una fila "campo · tipo · valor · Aa · ✕". Los campos que no conoce el editor se muestran tal cual. */
function createConditionRow(initial: RuleOperator | null, onRemove: (row: ConditionRow) => void): ConditionRow {
    const fields: Field[] = [...FIELDS]
    let field = initial ? fieldFor(initial.operand) : FIELDS[0]
    if (!fields.includes(field)) fields.push(field)

    const isEnv = initial?.operand.startsWith(ENV_OPERAND)
    const initialValue = isEnv ? `${initial!.operand.slice(ENV_OPERAND.length)}=${initial!.data}` : initial?.data ?? ""

    const fieldCombo = createCombo(fields.map((f) => f.label), fields.indexOf(field))
    const typeCombo = createCombo([], 0)
    const value = createEntry(initialValue, field.hint)
    const sensitive = createCheck("Aa", initial?.sensitive ?? false, "Distinguir mayúsculas y minúsculas")
    const removeButton = createGhostButton({ label: "✕", className: "fw-remove-btn" })

    function fillTypes(selected: string): void {
        typeCombo.remove_all()
        for (const type of field.types) typeCombo.append_text(TYPE_LABELS[type])
        typeCombo.set_active(Math.max(0, field.types.indexOf(selected as ConditionType)))
        typeCombo.sensitive = field.types.length > 1
    }
    fillTypes(initial?.type ?? field.types[0])

    fieldCombo.connect("changed", () => {
        field = fields[fieldCombo.get_active()]
        value.placeholder_text = field.hint
        fillTypes(field.types[0])
    })

    const row = new Gtk.Box({ visible: true, spacing: 8 })
    row.pack_start(fieldCombo, false, false, 0)
    row.pack_start(typeCombo, false, false, 0)
    row.pack_start(value, true, true, 0)
    row.pack_start(sensitive, false, false, 0)
    row.pack_start(removeButton, false, false, 0)

    const conditionRow: ConditionRow = {
        widget: createCard(row, "fw-condition", [8, 10]),
        toCondition() {
            const type = field.types[Math.max(0, typeCombo.get_active())]
            const text = value.get_text().trim()
            if (field.operand !== ENV_OPERAND) return { type, operand: field.operand, data: text, sensitive: sensitive.active }
            const [name, ...rest] = text.split("=")
            if (!name || rest.length === 0) throw new Error("Variable de entorno: escribe NOMBRE=valor")
            return { type, operand: ENV_OPERAND + name.trim(), data: rest.join("="), sensitive: sensitive.active }
        },
    }
    removeButton.connect("clicked", () => onRemove(conditionRow))
    return conditionRow
}

/** Editor de reglas: nombre, acción, duración, opciones y condiciones (todas deben cumplirse). */
export function createRuleEditor(onClose: () => void): RuleEditor {
    let editing: FirewallRule | null = null
    let action = "allow"
    let rows: ConditionRow[] = []
    let durations = [...DURATIONS] // + la de la regla si no es una de las de siempre (p. ej. "2h")

    const title = createLabel("", "fw-editor-title")
    const name = createEntry("", "bloquear-anuncios")
    const description = createEntry("", "Opcional")
    const actionSelector = createSegmented(
        Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label })),
        (value) => action = value,
    )
    const duration = createCombo(DURATIONS.map(([, label]) => label), 0)
    const enabled = createCheck("Activada", true)
    const precedence = createCheck("Prioritaria", false, "Se evalúa antes que las demás: útil para excepciones")
    const nolog = createCheck("No registrar", false, "Sus conexiones no aparecen en el registro")
    const options = new Gtk.Box({ visible: true, spacing: 16 })
    for (const check of [enabled, precedence, nolog]) options.pack_start(check, false, false, 0)

    const form = new Gtk.Grid({ visible: true, row_spacing: 10, column_spacing: 14 })
    const formRows: [string, Gtk.Widget][] = [
        ["Nombre", name], ["Descripción", description], ["Acción", actionSelector.widget], ["Duración", duration], ["Opciones", options],
    ]
    formRows.forEach(([label, widget], index) => {
        form.attach(createLabel(label, "fw-form-label", { ellipsize: 0 }), 0, index, 1, 1)
        widget.halign = widget === name || widget === description ? Gtk.Align.FILL : Gtk.Align.START
        widget.hexpand = true
        form.attach(widget, 1, index, 1, 1)
    })

    const conditionList = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 6 })
    const addButton = createGhostButton({ label: "+ Añadir condición", className: "fw-add-btn" })
    addButton.halign = Gtk.Align.START
    addButton.connect("clicked", () => addRow(null))

    function addRow(initial: RuleOperator | null): void {
        const row = createConditionRow(initial, (removed) => {
            rows = rows.filter((r) => r !== removed)
            conditionList.remove(removed.widget)
        })
        rows.push(row)
        conditionList.pack_start(row.widget, false, false, 0)
    }

    const error = createLabel("", "fw-error", { visible: false, ellipsize: 0, wrap: true })
    const cancelButton = createGhostButton({ label: "Cancelar", className: "fw-secondary-btn" })
    cancelButton.connect("clicked", onClose)
    const saveButton = createGhostButton({ label: "Guardar", className: "fw-primary-btn" })
    saveButton.connect("clicked", save)
    const buttons = new Gtk.Box({ visible: true, spacing: 8, halign: Gtk.Align.END })
    buttons.pack_start(cancelButton, false, false, 0)
    buttons.pack_start(saveButton, false, false, 0)

    function showError(text: string): void {
        error.label = text
        error.visible = text !== ""
    }

    function save(): void {
        let spec: RuleSpec
        try {
            spec = {
                name: name.get_text().trim(), description: description.get_text().trim(), action,
                duration: durations[Math.max(0, duration.get_active())][0],
                enabled: enabled.active, precedence: precedence.active, nolog: nolog.active,
                created: editing?.created, conditions: rows.map((row) => row.toCondition()),
            }
        } catch (e) {
            return showError(String((e as Error).message ?? e))
        }
        const reply = saveRule(spec, editing?.name ?? null)
        if (reply !== "ok") return showError(reply.replace(/^error: /, ""))
        onClose()
    }

    const body = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 14 })
    body.pack_start(form, false, false, 0)
    body.pack_start(createLabel("Condiciones · deben cumplirse todas", "fw-section-title"), false, false, 4)
    body.pack_start(conditionList, false, false, 0)
    body.pack_start(addButton, false, false, 0)

    const widget = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 12 })
    widget.pack_start(title, false, false, 0)
    widget.pack_start(createScrollArea(body), true, true, 0)
    widget.pack_start(error, false, false, 0)
    widget.pack_start(buttons, false, false, 0)

    return {
        widget,
        edit(rule, initialConditions = []) {
            editing = rule
            title.label = rule ? `Editar regla · ${rule.name}` : "Nueva regla"
            name.text = rule?.name ?? ""
            description.text = rule?.description ?? ""
            action = rule?.action ?? "deny"
            actionSelector.select(action)
            const ruleDuration = rule?.duration ?? "always"
            durations = DURATIONS.some(([value]) => value === ruleDuration) ? [...DURATIONS] : [...DURATIONS, [ruleDuration, ruleDuration]]
            duration.remove_all()
            for (const [, label] of durations) duration.append_text(label)
            duration.set_active(durations.findIndex(([value]) => value === ruleDuration))
            enabled.active = rule?.enabled ?? true
            precedence.active = rule?.precedence ?? false
            nolog.active = rule?.nolog ?? false
            removeAllChildren(conditionList)
            rows = []
            const conditions = rule ? conditionsOf(rule) : initialConditions
            if (conditions.length === 0) addRow(null)
            for (const condition of conditions) addRow(condition)
            showError("")
            setClass(widget, "fw-editor--new", !rule)
            name.grab_focus()
        },
    }
}
