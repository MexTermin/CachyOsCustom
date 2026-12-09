import Gio from "gi://Gio?version=2.0"
import { fileAgeMs, fileName, readJsonFile } from "../lib/files"
import GLib from "gi://GLib?version=2.0"
import { runEvery } from "../lib/process"

/** Comunicación con snitchcentinel-bridge (~/.local/bin): lee su state.json y le manda órdenes por su socket. */

const RUN_DIR = `${GLib.get_user_runtime_dir()}/snitchcentinel` // lo crea snitchcentinel-bridge
const STATE_FILE = `${RUN_DIR}/state.json`
const CMD_SOCKET = `${RUN_DIR}/cmd.sock`
const POLL_MS = 500

export type RuleAction = "allow" | "deny"
export type AppPolicy = RuleAction | "ask"

export interface Destination {
    app: string
    pid: number
    args: string
    proto: string
    host: string
    ip: string
    port: number
}

export interface ConnectionEvent extends Destination {
    time: number // segundos unix
    uid: number
    action: string
    rule: string
}

/** Contadores del demonio desde que arrancó (los manda en cada Ping). */
export interface DaemonStats {
    uptime: number
    rules: number
    connections: number
    accepted: number
    dropped: number
    ignored: number
    dns_responses: number
    rule_hits: number
    rule_misses: number
}

export type ActionFilter = "all" | "allow" | "blocked"
export type StatsGroupBy = "host" | "app" | "port" | "ip" | "user" | "rule" | "proto"

export interface StatsGroup {
    key: string
    label: string
    total: number
    allowed: number
    blocked: number
    last: number
}

export interface StatsResult {
    rows: StatsGroup[]
    totals: { total: number, allowed: number, blocked: number }
}

export interface Prompt extends Destination {
    id: number
    expires: number | null // segundos unix; null = en pausa (el usuario está usando el aviso)
    uid: number
    user: string
    cwd: string
    domain: string // dominio "registrable" del destino (example.com), "" si no hay
    tree: [string, number][] // [ruta, pid] del proceso y sus padres
    checksums: Record<string, string>
}

/** A qué se aplica la respuesta a un aviso (el puente construye la regla con los datos de la conexión). */
export type PromptTarget = "app" | "command" | "host" | "domain" | "ip" | "port" | "user"

export interface RuleOperator {
    type: string // simple | regexp | network | lists | list (varias condiciones a la vez)
    operand: string
    data: string
    sensitive: boolean
    list: RuleOperator[]
}

export interface FirewallRule {
    name: string
    description: string
    app: string | null // ruta si es una regla "esta app entera"; null para el resto
    action: string // allow | deny | reject
    duration: string // always | until restart | 30s, 5m, 12h…
    enabled: boolean
    precedence: boolean
    nolog: boolean
    created: number
    operator: RuleOperator
}

/** Lo que se manda al puente para crear o cambiar una regla (él la valida y la pasa al demonio). */
export interface RuleSpec {
    name: string
    description: string
    action: string
    duration: string
    enabled: boolean
    precedence: boolean
    nolog: boolean
    created?: number
    conditions: Omit<RuleOperator, "list">[]
}

/** Preferencias de esta interfaz (las guarda el puente en ~/.config/snitchcentinel/config.json). */
export interface Prefs {
    prompt_timeout: number // s hasta que el aviso se responde solo
    timeout_action: "allow" | "deny" // qué hace entonces (una vez)
    prompt_duration: string // duración preseleccionada en el aviso
    history_days: number
}

/** Opciones del demonio que se pueden cambiar (null si el demonio aún no mandó su configuración). */
export interface DaemonConfig {
    "DefaultAction": string | null
    "DefaultDuration": string | null
    "InterceptUnknown": boolean | null
    "ProcMonitorMethod": string | null
    "LogLevel": number | null
    "LogUTC": boolean | null
    "Firewall": string | null
    "Rules.EnableChecksums": boolean | null
}

export interface FirewallState {
    bridgeRunning: boolean // lo añade AGS: el puente está escribiendo state.json
    online: boolean // el demonio (opensnitchd) está conectado al puente
    interception: boolean
    version: string
    events: ConnectionEvent[]
    rules: FirewallRule[]
    prompts: Prompt[]
    notice: { text: string, time: number } | null // último cambio que el demonio rechazó
    daemon_stats: Partial<DaemonStats>
    prefs: Prefs
    daemon_config: Partial<DaemonConfig>
}

export const DEFAULT_PREFS: Prefs = { prompt_timeout: 15, timeout_action: "allow", prompt_duration: "always", history_days: 30 }

const EMPTY_STATE: FirewallState = { bridgeRunning: false, online: false, interception: false, version: "", events: [], rules: [], prompts: [], notice: null, daemon_stats: {}, prefs: DEFAULT_PREFS, daemon_config: {} }
// el puente refresca el archivo cada 2 s: si lleva más sin cambiar, el puente no está corriendo
const BRIDGE_STALE_MS = 6000

let state = EMPTY_STATE
const listeners: ((state: FirewallState) => void)[] = []

export function getState(): FirewallState {
    return state
}

export function onStateChange(listener: (state: FirewallState) => void): void {
    listeners.push(listener)
}

/** Vigila state.json (sondeo: el puente puede arrancar después que AGS y crear la carpeta más tarde). */
export function startFirewallWatcher(): void {
    let lastText = ""
    runEvery(POLL_MS, () => {
        const isRunning = fileAgeMs(STATE_FILE) < BRIDGE_STALE_MS
        const next = isRunning ? { ...readJsonFile<FirewallState>(STATE_FILE, EMPTY_STATE), bridgeRunning: true } : EMPTY_STATE
        const text = JSON.stringify(next)
        if (text === lastText) return
        lastText = text
        state = next
        for (const listener of listeners) listener(state)
    })
}

/** Manda una orden al puente; devuelve su respuesta ("ok" o "error: …"). */
function sendCommand(command: Record<string, unknown>): string {
    try {
        const connection = new Gio.SocketClient().connect(Gio.UnixSocketAddress.new(CMD_SOCKET), null)
        connection.get_output_stream().write_all(new TextEncoder().encode(JSON.stringify(command) + "\n"), null)
        const input = new Gio.DataInputStream({ base_stream: connection.get_input_stream() })
        const [reply] = input.read_line_utf8(null)
        connection.close(null)
        return reply ?? "error: sin respuesta"
    } catch (error) {
        return `error: ${error}`
    }
}

/** Consulta al historial del puente (SQLite): responde JSON en una línea. */
function sendQuery<T>(command: Record<string, unknown>, fallback: T): T {
    const reply = sendCommand(command)
    try {
        const parsed = JSON.parse(reply)
        return parsed.error ? fallback : parsed
    } catch (_) {
        return fallback // puente detenido o respuesta de error en texto
    }
}

export interface HistoryFilter {
    query: string
    action: ActionFilter
    since: number // segundos unix; 0 = todo
}

export const queryHistory = (filter: HistoryFilter) =>
    sendQuery<{ rows: ConnectionEvent[] }>({ cmd: "history", ...filter }, { rows: [] }).rows
export const queryStats = (by: StatsGroupBy, filter: HistoryFilter) =>
    sendQuery<StatsResult>({ cmd: "stats", by, ...filter }, { rows: [], totals: { total: 0, allowed: 0, blocked: 0 } })

export const answerPrompt = (id: number, action: string, duration: string, targets: PromptTarget[]) =>
    sendCommand({ cmd: "answer", id, action, duration, targets })
export const holdPrompt = (id: number) => sendCommand({ cmd: "hold", id })
export const setAppPolicy = (app: string, action: AppPolicy) => sendCommand({ cmd: "set_app", app, action })
export const setInterception = (enabled: boolean) => sendCommand({ cmd: "interception", enabled })
export const clearEvents = () => sendCommand({ cmd: "clear_events" })
export const saveRule = (rule: RuleSpec, oldName: string | null) => sendCommand({ cmd: "save_rule", rule, old_name: oldName })
export const deleteRule = (name: string) => sendCommand({ cmd: "delete_rule", name })
export const toggleRule = (name: string, enabled: boolean) => sendCommand({ cmd: "toggle_rule", name, enabled })
export const dismissNotice = () => sendCommand({ cmd: "dismiss_notice" })
export const setPrefs = (prefs: Partial<Prefs>) => sendCommand({ cmd: "set_prefs", prefs })
export const setDaemonConfig = (config: Partial<DaemonConfig>) => sendCommand({ cmd: "set_daemon_config", config })

/** Política actual de una app según sus reglas (sin regla → "ask"). */
export function appPolicy(app: string, rules: FirewallRule[]): AppPolicy {
    const rule = rules.find((r) => r.app === app && r.enabled)
    return rule?.action === "allow" ? "allow" : rule ? "deny" : "ask"
}

export const appName = (path: string) => fileName(path) || "(desconocido)"
