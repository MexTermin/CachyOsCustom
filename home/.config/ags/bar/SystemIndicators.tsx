import Gtk from "gi://Gtk?version=3.0"
import { createComputed } from "ags"
import { spawn } from "../lib/process"
import { cycleTheme, themeId, themeLabel } from "../features/theme"
import {
    batteryLevel, isCharging, networkKind, wifiName, isBluetoothOn, powerProfile, cyclePowerProfile,
    type NetworkKind, type PowerProfile,
} from "../services/system"

const BATTERY_CHARGING_ICON = "󰂄"
// [nivel mínimo, icono], de mayor a menor
const BATTERY_LEVEL_ICONS: [number, string][] = [[90, "󰁹"], [70, "󰂁"], [50, "󰁿"], [30, "󰁽"], [15, "󰁻"], [0, "󰂎"]]

const NETWORK: Record<NetworkKind, { icon: string; tooltip: string }> = {
    wifi: { icon: "󰤨", tooltip: "" }, // el tooltip es el nombre de la red
    ethernet: { icon: "󰈁", tooltip: "Ethernet conectado" },
    hotspot: { icon: "󰤁", tooltip: "Hotspot activo" },
    none: { icon: "󰤭", tooltip: "Desconectado" },
}

const POWER_PROFILES: Record<PowerProfile, { icon: string; tooltip: string }> = {
    "power-saver": { icon: "󰌪", tooltip: "Modo ahorro" },
    balanced: { icon: "󰾐", tooltip: "Equilibrado" },
    performance: { icon: "󰓅", tooltip: "Máximo rendimiento" },
}

const RIGHT_MOUSE_BUTTON = 3

function batteryIcon(level: number, charging: boolean): string {
    if (charging) return BATTERY_CHARGING_ICON
    return BATTERY_LEVEL_ICONS.find(([minimum]) => level >= minimum)![1]
}

function Battery() {
    const icon = createComputed(() => batteryIcon(batteryLevel(), isCharging()))
    const text = createComputed(() => `${batteryLevel()}%${isCharging() ? "⚡" : ""}`)
    const tooltip = createComputed(() => `${isCharging() ? "Cargando" : "Batería"} ${batteryLevel()}%`)
    return (
        <button class="sys-icon battery" tooltipText={tooltip}>
            <box spacing={4} halign={Gtk.Align.CENTER}>
                <label label={icon} valign={Gtk.Align.CENTER} />
                <label class="battery-percent" label={text} valign={Gtk.Align.CENTER} />
            </box>
        </button>
    )
}

function Network() {
    const icon = createComputed(() => NETWORK[networkKind()].icon)
    const tooltip = createComputed(() => networkKind() === "wifi" ? wifiName() : NETWORK[networkKind()].tooltip)
    return (
        <button class="sys-icon network" tooltipText={tooltip} onClicked={() => spawn(["kitty", "--class", "nmtui", "-e", "nmtui"])}>
            <box spacing={4} halign={Gtk.Align.CENTER} valign={Gtk.Align.CENTER}>
                <label label={icon} valign={Gtk.Align.CENTER} />
                <label label={wifiName} visible={createComputed(() => wifiName() !== "")} valign={Gtk.Align.CENTER} />
            </box>
        </button>
    )
}

function Volume() {
    return (
        <button class="sys-icon volume" tooltipText="Volumen" onClicked={() => spawn(["pavucontrol"])}>
            <label label="󰕾" valign={Gtk.Align.CENTER} />
        </button>
    )
}

function Bluetooth() {
    const icon = createComputed(() => isBluetoothOn() ? "󰂯" : "󰂲")
    const tooltip = createComputed(() => `Bluetooth ${isBluetoothOn() ? "activado" : "desactivado"}`)
    return (
        <button class="sys-icon bluetooth" tooltipText={tooltip} onClicked={() => spawn(["blueman-manager"])}>
            <label label={icon} valign={Gtk.Align.CENTER} />
        </button>
    )
}

/** Clic: perfil siguiente. Clic derecho: perfil anterior. */
function PowerProfileSwitch() {
    const profile = createComputed(() => POWER_PROFILES[powerProfile()])
    return (
        <button
            class={createComputed(() => `sys-icon power-profile ${powerProfile()}`)}
            tooltipText={createComputed(() => profile().tooltip)}
            onClicked={() => cyclePowerProfile(1)}
            $={(self: Gtk.Button) => self.connect("button-press-event", (_: Gtk.Widget, event: any) => {
                if (event.get_button()[1] !== RIGHT_MOUSE_BUTTON) return false
                cyclePowerProfile(-1)
                return true
            })}>
            <label label={createComputed(() => profile().icon)} valign={Gtk.Align.CENTER} />
        </button>
    )
}

/** Clic: siguiente tema de colores (vuelve al primero después del último). */
function ThemeSwitch() {
    return (
        <button class="sys-icon theme-switch" onClicked={cycleTheme}
            tooltipText={createComputed(() => `Tema: ${themeLabel(themeId())} (clic: siguiente)`)}>
            <label label="󰏘" valign={Gtk.Align.CENTER} />
        </button>
    )
}

export function SystemIndicators() {
    return (
        <box>
            <ThemeSwitch />
            <PowerProfileSwitch />
            <Network />
            <Volume />
            <Bluetooth />
            <Battery />
        </box>
    )
}
