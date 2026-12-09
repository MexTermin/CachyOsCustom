import App from "ags/gtk3/app"
import { createState } from "ags"
import { readJsonFile, writeJsonFile } from "../lib/files"
import { PATHS } from "../lib/paths"
import { spawn } from "../lib/process"
import { THEMES, buildCss } from "../styles"

/** Tema de colores: se guarda al cambiarlo y se restaura al arrancar ags. */

function savedThemeId(): string {
    const id = readJsonFile<{ id?: string }>(PATHS.theme, {}).id
    return THEMES.some((t) => t.id === id) ? id! : THEMES[0].id
}

export const [themeId, setThemeId] = createState(savedThemeId())

/** CSS inicial (App.start): el del tema guardado. */
export const initialCss = () => buildCss(themeId())

export const themeLabel = (id: string) => THEMES.find((t) => t.id === id)?.label ?? id

/** Pasa al siguiente tema de la lista; después del último vuelve al primero. */
export function cycleTheme(): void {
    const index = THEMES.findIndex((t) => t.id === themeId())
    const next = THEMES[(index + 1) % THEMES.length].id
    App.apply_css(buildCss(next), true) // true: quita el CSS anterior antes de aplicar el nuevo
    setThemeId(next)
    writeJsonFile(PATHS.theme, { id: next })
    // SnitchCentinel (apps/snitchcentinel, interfaz de OpenSnitch) es otra instancia de AGS con sus propios temas: se le avisa
    spawn(["ags", "request", "-i", "snitchcentinel", "theme", next])
}
