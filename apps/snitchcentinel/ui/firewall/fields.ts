import type { FirewallRule, RuleOperator } from "./bridge"

/** Campos de una condición de regla (operandos de opensnitchd, daemon/rule/operator.go). */

export type ConditionType = "simple" | "regexp" | "network" | "lists"

export interface Field {
    operand: string
    label: string
    types: ConditionType[] // el primero es el de por defecto
    hint: string
}

export const ENV_OPERAND = "process.env."

export const FIELDS: Field[] = [
    { operand: "process.path", label: "Programa (ruta)", types: ["simple", "regexp"], hint: "/usr/bin/curl" },
    { operand: "process.command", label: "Comando completo", types: ["regexp", "simple"], hint: "curl .*example" },
    { operand: "process.parent.path", label: "Programa padre", types: ["simple", "regexp"], hint: "/usr/bin/bash" },
    { operand: "process.id", label: "PID", types: ["simple", "regexp"], hint: "1234" },
    { operand: ENV_OPERAND, label: "Variable de entorno", types: ["simple", "regexp"], hint: "NOMBRE=valor" },
    { operand: "process.hash.md5", label: "MD5 del programa", types: ["simple"], hint: "d41d8cd98f00b204…" },
    { operand: "process.hash.sha1", label: "SHA1 del programa", types: ["simple"], hint: "da39a3ee5e6b4b0d…" },
    { operand: "user.id", label: "Usuario (UID)", types: ["simple", "regexp"], hint: "1000" },
    { operand: "user.name", label: "Usuario (nombre)", types: ["simple"], hint: "root" },
    { operand: "dest.host", label: "Dominio destino", types: ["simple", "regexp"], hint: "example.com  ·  regex: ^(.+\\.)?example\\.com$" },
    { operand: "dest.ip", label: "IP destino", types: ["simple", "regexp"], hint: "93.184.215.14" },
    { operand: "dest.network", label: "Red destino", types: ["network"], hint: "192.168.0.0/16, LAN o MULTICAST" },
    { operand: "dest.port", label: "Puerto destino", types: ["simple", "regexp"], hint: "443  ·  regex: ^(80|443)$" },
    { operand: "protocol", label: "Protocolo", types: ["simple", "regexp"], hint: "tcp, udp, tcp6, udp6, icmp…" },
    { operand: "source.ip", label: "IP origen", types: ["simple", "regexp"], hint: "192.168.1.10" },
    { operand: "source.network", label: "Red origen", types: ["network"], hint: "192.168.0.0/16 o LAN" },
    { operand: "source.port", label: "Puerto origen", types: ["simple", "regexp"], hint: "5353" },
    { operand: "iface.in", label: "Interfaz de entrada", types: ["simple", "regexp"], hint: "wlan0" },
    { operand: "iface.out", label: "Interfaz de salida", types: ["simple", "regexp"], hint: "wlan0" },
    { operand: "lists.domains", label: "Lista de dominios", types: ["lists"], hint: "carpeta con listas tipo hosts: /etc/opensnitchd/blocklists/ads" },
    { operand: "lists.domains_regexp", label: "Lista de regex de dominios", types: ["lists"], hint: "carpeta con una regex por línea" },
    { operand: "lists.ips", label: "Lista de IPs", types: ["lists"], hint: "carpeta con una IP por línea" },
    { operand: "lists.nets", label: "Lista de redes", types: ["lists"], hint: "carpeta con una red (CIDR) por línea" },
    { operand: "lists.hash.md5", label: "Lista de MD5", types: ["lists"], hint: "carpeta con un MD5 por línea" },
]

/** Campo de un operando (las variables de entorno comparten uno; desconocido → campo de solo lectura). */
export function fieldFor(operand: string): Field {
    if (operand.startsWith(ENV_OPERAND)) return FIELDS.find((f) => f.operand === ENV_OPERAND)!
    return FIELDS.find((f) => f.operand === operand) ?? { operand, label: operand, types: ["simple", "regexp"], hint: "" }
}

export const ACTION_LABELS: Record<string, string> = { allow: "Permitir", deny: "Bloquear", reject: "Rechazar" }

export const DURATIONS: [string, string][] = [
    ["always", "Siempre"], ["until restart", "Hasta reiniciar"],
    ["30s", "30 segundos"], ["5m", "5 minutos"], ["15m", "15 minutos"], ["30m", "30 minutos"],
    ["1h", "1 hora"], ["12h", "12 horas"], ["24h", "24 horas"],
]

/** Duraciones del aviso: las de las reglas más "una vez". */
export const PROMPT_DURATIONS: [string, string][] = [["once", "Una vez"], ...DURATIONS]

export function durationLabel(duration: string): string {
    return DURATIONS.find(([value]) => value === duration)?.[1] ?? duration
}

/** Condiciones de una regla como lista plana (una regla "list" agrupa varias que deben cumplirse todas). */
export function conditionsOf(rule: FirewallRule): RuleOperator[] {
    return rule.operator.type === "list" ? rule.operator.list : [rule.operator]
}

function describeCondition(op: RuleOperator): string {
    const field = fieldFor(op.operand)
    const label = op.operand.startsWith(ENV_OPERAND) ? `$${op.operand.slice(ENV_OPERAND.length)}` : field.label
    const how = op.type === "regexp" ? "~" : op.type === "lists" ? "en" : "="
    return `${label} ${how} ${op.data || "(vacío)"}`
}

/** Resumen de una línea: "Programa (ruta) = /usr/bin/curl · Dominio destino ~ …". */
export function describeRule(rule: FirewallRule): string {
    return conditionsOf(rule).map(describeCondition).join("  ·  ")
}
