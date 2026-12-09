import GLib from "gi://GLib?version=2.0"

/** Ejecuta `callback` ahora y luego cada `intervalMs` milisegundos. Devuelve el id del temporizador. */
export function runEvery(intervalMs: number, callback: () => void): number {
    callback()
    return GLib.timeout_add(GLib.PRIORITY_DEFAULT, intervalMs, () => {
        callback()
        return GLib.SOURCE_CONTINUE
    })
}
