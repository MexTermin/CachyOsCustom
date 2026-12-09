import Gtk from "gi://Gtk?version=3.0"
import { runEvery } from "../lib/process"
import { defineModal } from "../lib/modal"
import { addClasses, createGhostButton, removeAllChildren, setClass } from "../lib/widgets"
import { answerPrompt, appName, getState, holdPrompt, onStateChange, type Prompt, type PromptTarget } from "./bridge"
import { PROMPT_DURATIONS } from "./fields"
import { createCard, createLabel, describeDestination, isDnsQuery } from "./ui"

const POPUP_WIDTH = 560
// "este dominio" y "todo el dominio" son excluyentes: uno incluye al otro
const EXCLUSIVE: Partial<Record<PromptTarget, PromptTarget>> = { host: "domain", domain: "host" }

let current: Prompt | null = null
let isHeld = false
let isRendering = false // al rellenar el aviso, los cambios de los controles no cuentan como "tocarlo"
// avisos que cerraste sin responder (Esc o clic fuera): no se vuelven a abrir, expiran solos
const dismissedIds = new Set<number>()

interface PromptWidgets {
    title: Gtk.Label
    queue: Gtk.Label
    destination: Gtk.Label
    process: Gtk.Label
    targets: Gtk.FlowBox
    duration: Gtk.ComboBoxText
    error: Gtk.Label
    details: Gtk.Box
    countdown: Gtk.Label
}
let ui: PromptWidgets
let selectedTargets = new Set<PromptTarget>()
let targetButtons = new Map<PromptTarget, Gtk.ToggleButton>()

/** Al tocar cualquier cosa del aviso se para el contador: que no se responda solo mientras eliges. */
function hold(): void {
    if (!current || isHeld || isRendering) return
    isHeld = true
    holdPrompt(current.id)
    updateCountdown()
}

function answer(action: string): void {
    if (!current) return
    const duration = PROMPT_DURATIONS[Math.max(0, ui.duration.get_active())][0]
    const reply = answerPrompt(current.id, action, duration, [...selectedTargets])
    if (reply !== "ok") {
        ui.error.label = reply.replace(/^error: /, "")
        ui.error.visible = true
        return
    }
    dismissedIds.add(current.id) // el puente lo quitará de la lista en su próximo estado
    promptModal.close()
}

function updateCountdown(): void {
    if (!current || !promptModal.isOpen()) return
    if (isHeld || current.expires === null) {
        ui.countdown.label = "En pausa: responde cuando quieras"
        return
    }
    const seconds = Math.max(0, Math.ceil(current.expires - Date.now() / 1000))
    const outcome = getState().prefs.timeout_action === "deny" ? "se bloqueará" : "se permitirá"
    ui.countdown.label = `Sin respuesta ${outcome} una vez en ${seconds} s`
}

/** Opciones de "Aplicar a" con el valor concreto de esta conexión. */
function targetOptions(prompt: Prompt): [PromptTarget, string][] {
    const options: [PromptTarget, string][] = [["app", `Programa · ${appName(prompt.app)}`]]
    if (prompt.args) options.push(["command", "Este comando exacto"])
    if (prompt.host !== prompt.ip) options.push(["host", `Dominio · ${prompt.host}`])
    if (prompt.domain && prompt.domain !== prompt.host) options.push(["domain", `Todo *.${prompt.domain}`])
    options.push(["ip", `IP · ${prompt.ip}`], ["port", `Puerto · ${prompt.port}`])
    options.push(["user", `Usuario · ${prompt.user || prompt.uid}`])
    return options
}

function setTarget(target: PromptTarget, active: boolean): void {
    if (active) {
        selectedTargets.add(target)
        const other = EXCLUSIVE[target]
        if (other && selectedTargets.delete(other)) targetButtons.get(other)!.active = false
    } else {
        selectedTargets.delete(target)
    }
    for (const [t, button] of targetButtons) setClass(button, "fw-chip--active", selectedTargets.has(t))
}

function renderTargets(prompt: Prompt): void {
    removeAllChildren(ui.targets)
    selectedTargets = new Set(["app"])
    targetButtons = new Map()
    for (const [target, label] of targetOptions(prompt)) {
        const button = new Gtk.ToggleButton({ visible: true, label, active: selectedTargets.has(target), can_focus: false })
        addClasses(button, "fw-chip")
        setClass(button, "fw-chip--active", selectedTargets.has(target))
        button.connect("toggled", () => {
            hold()
            setTarget(target, button.active)
        })
        targetButtons.set(target, button)
        ui.targets.add(button)
    }
    ui.targets.show_all()
}

function detailLine(label: string, value: string): Gtk.Widget {
    const row = new Gtk.Box({ visible: true, spacing: 10 })
    row.pack_start(createLabel(label, "fw-form-label", { ellipsize: 0, width_chars: 9 }), false, false, 0)
    row.pack_start(createLabel(value, "fw-detail", { selectable: true, ellipsize: 0, wrap: true, hexpand: true }), true, true, 0)
    return row
}

function renderDetails(prompt: Prompt): void {
    removeAllChildren(ui.details)
    const lines: [string, string][] = [
        ["Comando", prompt.args || "—"],
        ["Carpeta", prompt.cwd || "—"],
        ["Usuario", `${prompt.user || "?"} (UID ${prompt.uid})`],
        ["Procesos", prompt.tree.map(([path, pid]) => `${pid}  ${path}`).join("\n") || `${prompt.pid}  ${prompt.app}`],
        ...Object.entries(prompt.checksums).map(([kind, sum]): [string, string] => [kind.toUpperCase(), sum]),
    ]
    for (const [label, value] of lines) ui.details.pack_start(detailLine(label, value), false, false, 0)
}

function showPrompt(prompt: Prompt, queued: number): void {
    isRendering = true
    current = prompt
    isHeld = prompt.expires === null
    ui.title.label = isDnsQuery(prompt)
        ? `${appName(prompt.app)} quiere buscar la IP de un dominio`
        : `${appName(prompt.app)} quiere conectarse`
    ui.destination.label = describeDestination(prompt)
    ui.process.label = `${prompt.app} · PID ${prompt.pid} · ${prompt.user || `UID ${prompt.uid}`}`
    updateQueue(queued)
    renderTargets(prompt)
    renderDetails(prompt)
    const preferred = getState().prefs.prompt_duration // la de Ajustes
    ui.duration.set_active(Math.max(0, PROMPT_DURATIONS.findIndex(([value]) => value === preferred)))
    ui.error.visible = false
    isRendering = false
    updateCountdown()
}

function updateQueue(queued: number): void {
    ui.queue.label = queued > 0 ? `+${queued} en cola` : ""
    ui.queue.visible = queued > 0
}

function createActionButton(label: string, action: string): Gtk.Button {
    const button = createGhostButton({ label, className: "fw-prompt-btn" })
    addClasses(button, `fw-prompt-btn--${action}`)
    button.connect("clicked", () => answer(action))
    return button
}

/** Aviso "esta app quiere conectarse": a qué aplicar la regla, por cuánto tiempo, y Permitir / Bloquear / Rechazar. */
function buildPrompt(): Gtk.Widget {
    ui = {
        title: createLabel("", "fw-prompt-title"),
        queue: createLabel("", "fw-prompt-queue", { xalign: 1, ellipsize: 0 }),
        destination: createLabel("", "fw-prompt-destination"),
        process: createLabel("", "fw-detail"),
        targets: new Gtk.FlowBox({ visible: true, selection_mode: Gtk.SelectionMode.NONE, column_spacing: 6, row_spacing: 6, max_children_per_line: 3 }),
        duration: new Gtk.ComboBoxText({ visible: true }),
        error: createLabel("", "fw-error", { visible: false, wrap: true, ellipsize: 0 }),
        details: new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 6 }),
        countdown: createLabel("", "fw-detail"),
    }
    addClasses(ui.duration, "fw-combo")
    for (const [, label] of PROMPT_DURATIONS) ui.duration.append_text(label)
    ui.duration.connect("changed", hold)
    ui.duration.connect("popup", hold)

    const titleRow = new Gtk.Box({ visible: true, spacing: 8 })
    titleRow.pack_start(ui.title, true, true, 0)
    titleRow.pack_start(ui.queue, false, false, 0)

    const durationRow = new Gtk.Box({ visible: true, spacing: 12 })
    durationRow.pack_start(createLabel("Duración", "fw-form-label", { ellipsize: 0 }), false, false, 0)
    durationRow.pack_start(ui.duration, false, false, 0)

    const expander = new Gtk.Expander({ visible: true, label: "Detalles del proceso" })
    addClasses(expander, "fw-expander")
    expander.add(createCard(ui.details, "fw-condition", [10, 12]))
    expander.connect("notify::expanded", hold)

    const buttons = new Gtk.Box({ visible: true, spacing: 8 })
    buttons.pack_start(createActionButton("Rechazar", "reject"), false, false, 0)
    buttons.pack_start(createActionButton("Bloquear", "deny"), true, true, 0)
    buttons.pack_start(createActionButton("Permitir", "allow"), true, true, 0)

    const content = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, visible: true, spacing: 10, margin: 22 })
    content.pack_start(titleRow, false, false, 0)
    content.pack_start(ui.destination, false, false, 0)
    content.pack_start(ui.process, false, false, 0)
    content.pack_start(createLabel("Aplicar a", "fw-section-title"), false, false, 6)
    content.pack_start(ui.targets, false, false, 0)
    content.pack_start(durationRow, false, false, 4)
    content.pack_start(expander, false, false, 0)
    content.pack_start(ui.error, false, false, 0)
    content.pack_start(buttons, false, false, 4)
    content.pack_start(ui.countdown, false, false, 0)

    const container = new Gtk.Box({ visible: true, width_request: POPUP_WIDTH })
    addClasses(container, "modal-surface", "fw-prompt")
    container.pack_start(content, true, true, 0)
    return container
}

const promptModal = defineModal({
    name: "snitchcentinel-prompt",
    buildContent: buildPrompt,
    onClose: () => {
        if (current) dismissedIds.add(current.id)
        current = null
    },
})

/** Abre el aviso cuando el puente tiene preguntas pendientes y lo cierra cuando ya no quedan. */
export function startFirewallPrompts(): void {
    onStateChange((state) => {
        const pending = state.prompts.filter((p) => !dismissedIds.has(p.id))
        if (pending.length === 0) {
            if (promptModal.isOpen()) promptModal.close()
            return
        }
        const stillShown = current && pending.find((p) => p.id === current!.id)
        if (stillShown) {
            current = stillShown // trae "expires" actualizado (null si está en pausa)
            updateQueue(pending.length - 1)
            return
        }
        promptModal.open() // construye el contenido la primera vez: después ya existe `ui`
        showPrompt(pending[0], pending.length - 1)
    })
    runEvery(1000, updateCountdown)
}
