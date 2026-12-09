// Orden: paleta del tema → colores derivados → clases compartidas → componentes (pueden sobrescribir a las compartidas).
import violeta from "./themes/violeta.css"
import negro from "./themes/negro.css"
import blanco from "./themes/blanco.css"
import theme from "./theme.css"
import base from "./base.css"
import bar from "./bar.css"
import launcher from "./launcher.css"
import clipboard from "./clipboard.css"
import calendar from "./calendar.css"
import wallpaper from "./wallpaper.css"
import power from "./power.css"
import closeButton from "./close-button.css"
import quickbar from "./quickbar.css"

/** Temas en el orden en que los recorre el botón de la barra. Para añadir uno: themes/<id>.css + una línea aquí. */
export const THEMES = [
    { id: "violeta", label: "Violeta", palette: violeta },
    { id: "negro", label: "Negro", palette: negro },
    { id: "blanco", label: "Blanco", palette: blanco },
]

const COMPONENTS = [theme, base, bar, launcher, clipboard, calendar, wallpaper, power, closeButton, quickbar].join("\n")

/** CSS completo con la paleta del tema `themeId` (si no existe, el primero). */
export function buildCss(themeId: string): string {
    const selected = THEMES.find((t) => t.id === themeId) ?? THEMES[0]
    return `${selected.palette}\n${COMPONENTS}`
}
