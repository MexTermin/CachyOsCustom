import Gio from "gi://Gio?version=2.0"
import GLib from "gi://GLib?version=2.0"

/** Lee un JSON; si no existe o es inválido devuelve `fallback`. */
export function readJsonFile<T>(path: string, fallback: T): T {
    try {
        const [ok, bytes] = GLib.file_get_contents(path)
        const text = ok ? new TextDecoder().decode(bytes).trim() : ""
        return text ? JSON.parse(text) : fallback
    } catch (_) {
        return fallback
    }
}

/** Antigüedad del archivo en milisegundos (Infinity si no existe). */
export function fileAgeMs(path: string): number {
    try {
        const info = Gio.File.new_for_path(path).query_info("time::modified", Gio.FileQueryInfoFlags.NONE, null)
        return Date.now() - info.get_modification_date_time()!.to_unix() * 1000
    } catch (_) {
        return Infinity
    }
}

export function fileName(path: string): string {
    return path.split("/").pop() ?? path
}
