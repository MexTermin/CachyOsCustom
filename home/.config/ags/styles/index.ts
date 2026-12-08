// Orden: variables → clases compartidas → componentes (pueden sobrescribir a las compartidas).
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

export default [theme, base, bar, launcher, clipboard, calendar, wallpaper, power, closeButton, quickbar].join("\n")
