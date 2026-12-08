import { createState } from "ags"
import { readTextFile } from "../lib/files"
import { readCommand, runEvery, spawn } from "../lib/process"

export type NetworkKind = "wifi" | "ethernet" | "hotspot" | "none"
export type PowerProfile = "power-saver" | "balanced" | "performance"

const BATTERY_DIR = "/sys/class/power_supply/BAT1"
const WIFI_INTERFACE = "wlan0"
const REFRESH_INTERVAL_MS = 3000
const POWER_PROFILES: PowerProfile[] = ["power-saver", "balanced", "performance"]

export const [batteryLevel, setBatteryLevel] = createState(0)
export const [isCharging, setIsCharging] = createState(false)
export const [networkKind, setNetworkKind] = createState<NetworkKind>("none")
export const [wifiName, setWifiName] = createState("")
export const [isBluetoothOn, setIsBluetoothOn] = createState(false)
export const [powerProfile, setPowerProfile] = createState<PowerProfile>("balanced")

function refreshBattery(): void {
    const capacity = readTextFile(`${BATTERY_DIR}/capacity`)
    const status = readTextFile(`${BATTERY_DIR}/status`)
    if (capacity) setBatteryLevel(Number(capacity))
    if (status) setIsCharging(status === "Charging")
}

/** "AP" si la wifi está compartiendo conexión (hotspot), "managed" si es cliente. */
function readWifiMode(): string {
    const typeLine = readCommand(["iw", "dev", WIFI_INTERFACE, "info"]).split("\n").find((line) => line.includes("type "))
    return typeLine?.trim().split("type ")[1] ?? ""
}

function refreshNetwork(): void {
    const isHotspot = readWifiMode() === "AP"
    const connections = readCommand(["nmcli", "-t", "-f", "TYPE,NAME", "connection", "show", "--active"])
        .trim().split("\n").map((line) => line.split(":"))
    const wifi = connections.find(([type]) => type === "802-11-wireless")
    const hasEthernet = connections.some(([type]) => type === "802-3-ethernet")

    if (isHotspot) setNetworkKind("hotspot")
    else if (wifi) setNetworkKind("wifi")
    else if (hasEthernet) setNetworkKind("ethernet")
    else setNetworkKind("none")
    setWifiName(wifi && !isHotspot ? wifi[1] ?? "" : "")
}

function refreshBluetooth(): void {
    setIsBluetoothOn(readCommand(["bluetoothctl", "show"]).includes("Powered: yes"))
}

function refreshPowerProfile(): void {
    const profile = readCommand(["powerprofilesctl", "get"]).trim() as PowerProfile
    if (POWER_PROFILES.includes(profile)) setPowerProfile(profile)
}

/** Pasa al perfil de energía siguiente (`step` = 1) o al anterior (`step` = -1). */
export function cyclePowerProfile(step: 1 | -1 = 1): void {
    const index = POWER_PROFILES.indexOf(powerProfile())
    const next = POWER_PROFILES[(index + step + POWER_PROFILES.length) % POWER_PROFILES.length]
    spawn(["powerprofilesctl", "set", next])
    setPowerProfile(next)
}

export function startSystemService(): void {
    runEvery(REFRESH_INTERVAL_MS, () => {
        refreshBattery()
        refreshNetwork()
        refreshBluetooth()
        refreshPowerProfile()
    })
}
