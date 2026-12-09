// Orden: paleta del tema → colores derivados → clases compartidas → firewall (puede sobrescribir a las compartidas).
import violeta from "./themes/violeta.css"
import negro from "./themes/negro.css"
import blanco from "./themes/blanco.css"
import theme from "./theme.css"
import base from "./base.css"
import firewall from "./firewall.css"

/** Temas disponibles. Para añadir uno: themes/<id>.css (misma paleta de variables) + una línea aquí. */
export const THEMES = [
    { id: "violeta", palette: violeta },
    { id: "negro", palette: negro },
    { id: "blanco", palette: blanco },
]

const COMPONENTS = [theme, base, firewall].join("\n")

/** CSS completo con la paleta del tema `themeId` (si no existe, el primero). */
export function buildCss(themeId: string): string {
    const selected = THEMES.find((t) => t.id === themeId) ?? THEMES[0]
    return `${selected.palette}\n${COMPONENTS}`
}
