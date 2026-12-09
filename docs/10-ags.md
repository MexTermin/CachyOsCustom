# 10 · ags: arquitectura de la barra y los menús

La barra y todos los menús propios (launcher, Super + V, calendario, apagado, wallpapers) son
**ags 3** (Aylur's GTK Shell, GTK 3) escritos en TypeScript, en `home/.config/ags/`
(→ `~/.config/ags/`). Los arranca `~/.local/bin/ags-daemon` (lo reinicia si muere).

## Estructura

```
ags/
├── app.tsx                 Punto de entrada: arranca servicios, barras, botón ✕ y atiende `ags request`
├── lib/                    Utilidades sin interfaz (no importan nada de ui/ ni features/)
│   ├── process.ts          spawn, readCommand, writeToCommand, runAfter, runEvery
│   ├── files.ts            leer/escribir texto y JSON, listar archivos por extensión
│   ├── hyprctl.ts          hyprctlJson, hyprDispatch, listMonitorNames
│   ├── clipboard.ts        copiar y pegar en la ventana activa (wl-copy + wtype)
│   └── paths.ts            PATHS: todas las rutas de datos del usuario en un solo lugar
├── services/               Estado del sistema expuesto como estados reactivos (createState)
│   ├── hyprland.ts         workspaces (sondeo cada 500 ms)
│   └── system.ts           batería, red, bluetooth, perfil de energía (cada 3 s)
├── ui/                     Componentes reutilizables
│   ├── modal.ts            defineModal(): ventana a pantalla completa, clic fuera / Esc cierran
│   ├── widgets.ts          botón "ghost", buscador, área con scroll, título, estado vacío, helpers de clases
│   ├── tab-bar.ts          fila de pestañas
│   └── power-actions.ts    POWER_ACTIONS + fila de botones Bloquear/Apagar/Reiniciar/Salir
├── bar/                    La barra (una por monitor)
│   ├── Bar.tsx             ventana y disposición
│   ├── bar-manager.ts      crea/quita barras al cambiar monitores y re-mapea las que se pierden
│   ├── Workspaces.tsx · Clock.tsx · SystemIndicators.tsx
├── features/               Un menú o funcionalidad por carpeta/archivo
│   ├── launcher/           index (armado) · app-catalog (apps instaladas) · app-history (recientes y fijadas)
│   │                       · app-tile (botón de app) · grid-navigation (flechas entre grillas)
│   ├── clipboard/          index (modal con pestañas) · history (datos cliphist + fijados) · history-panel
│   │                       · emoji-panel + emoji-data · gif-panel
│   ├── wallpaper/          index (selector) · hyprpaper (aplicar, guardar, restaurar)
│   ├── quickbar/           index (barra) · query (decide: cálculo con qalc, URL o búsqueda; filtra las palabras
│   │                       antes de llamar a qalc, que tomaría "hola" como unidades) · exchange-rates
│   │                       (descarga tasas de cambio nuevas si tienen más de un día)
│   ├── calendar.ts · powermenu.ts
│   └── close-button.ts     botón ✕ sobre la ventana activa
└── styles/                 CSS; index.ts los concatena en orden
    ├── themes/             un archivo por tema con su paleta base (violeta.css, negro.css, blanco.css)
    ├── theme.css           colores derivados de la paleta (hover, seleccionado, foco…)
    ├── base.css            clases compartidas (.modal-surface, .ghost-button, .search-entry, …)
    └── bar · launcher · clipboard · calendar · wallpaper · power · close-button · quickbar .css
```

Dependencias en un solo sentido: `features/` y `bar/` usan `ui/`, `services/` y `lib/`;
`ui/` usa `lib/`; `lib/` no depende de nada del proyecto.

## Convenciones

- **Una responsabilidad por archivo**: los datos (`app-history`, `history`, `hyprpaper`) van separados
  de la interfaz que los muestra.
- **Nombres que dicen qué hacen**: `toggleX` abre/cierra un menú, `createX` construye un widget,
  `startX` arranca un servicio o temporizador, `readX`/`writeX` leen o escriben datos.
- **Constantes con nombre** arriba de cada archivo en vez de números sueltos (`COLUMNS`, `RECENT_LIMIT`,
  `REFRESH_INTERVAL_MS`…). Las rutas de datos van todas en `lib/paths.ts`.
- **Comandos externos** siempre por `lib/process.ts` (nunca `Gio.Subprocess` directo).
- **Estilos**: colores solo como variables (paleta de `themes/` y derivados de `theme.css`) (`@text`, `@surface`, `alpha(@text, 0.6)`…);
  lo que comparten varios menús va en `base.css`, lo propio de cada uno en su archivo.

## Menús (modales)

Todos se crean con `defineModal()` de `ui/modal.ts`:

```ts
const myModal = defineModal({
    name: "mymenu",                 // nombre de ventana y namespace de capa
    buildContent: () => widget,     // se construye la primera vez que se abre
    halign: Gtk.Align.END,          // posición (por defecto centrado)
    valign: Gtk.Align.START,
    onOpen: () => { /* refrescar datos */ },
})
export const toggleMyMenu = myModal.toggle
```

El contenido debe llevar la clase `modal-surface` (fondo translúcido y borde comunes).

Para que un menú nuevo tenga **blur**, agregar su `name` a la regla `ags-menus-blur` de
`hypr/hyprland.lua`. Para abrirlo con `ags request mymenu` (p. ej. desde un atajo), agregarlo a
`REQUESTS` en `app.tsx`.

| Menú | `name` / request | Se abre con |
|---|---|---|
| Launcher | `launcher` | `Super + R` / `Super + D`, botón "Menu" |
| Insertar (Clipboard / Emoji / GIF) | `clipboard` | `Super + V` |
| Barra rápida | `quickbar` | `Super + Espacio` |
| Firewall (OpenSnitch) | SnitchCentinel, app aparte (ventana normal): `ags request -i snitchcentinel toggle` | `Super + N` (ver `apps/snitchcentinel`) |
| Calendario | `calendar` | clic en la fecha |
| Apagado | `powermenu` | botón ⏻ |
| Wallpapers | `wallpaper` | botón de imagen |

## Temas de colores

El botón de la paleta (󰏘) en la barra pasa al siguiente tema y, tras el último, vuelve al primero
(también `ags request theme`). La elección se guarda en `~/.local/state/ags/theme.json` y se avisa a la
interfaz de OpenSnitch (`apps/snitchcentinel`, otra instancia de AGS con su propia copia de los temas).

- Cada tema es un archivo en `styles/themes/` que define **solo la paleta base**, con los mismos nombres en
  todos: `text`, `text_strong`, `surface` (fondo translúcido de barra y menús), `surface_solid`,
  `surface_border`, `overlay` (color de las capas de hover / seleccionado), `shade`, `accent` (foco y
  botones principales), `danger`, `warning`, `success` y los tres de los números de workspace.
- `styles/theme.css` calcula a partir de ella el resto (`hover`, `selected`, `divider`, `focus_ring`…).
  Los componentes usan esas variables, nunca colores fijos.
- **Añadir un tema**: copiar un archivo de `themes/`, cambiar sus valores y añadir una línea en `THEMES`
  (`styles/index.ts`). Para que el firewall lo tenga también: lo mismo en `apps/snitchcentinel/ui/styles/`.
- Ojo con `surface`: por debajo de ~0.65 de opacidad el texto deja de leerse sobre ventanas blancas.
- En los comentarios CSS no escribir `/*` (p. ej. una ruta con comodín): GTK lo toma como comentario anidado
  y AGS no arranca.

## Datos del usuario (no van al repo)

| Archivo | Qué guarda |
|---|---|
| `~/.cache/ags/recent-apps.json` | `{desktopId: timestamp}` de cada app abierta desde el launcher |
| `~/.local/state/ags/pinned-apps.json` | apps fijadas en el launcher |
| `~/.cache/cliphist/pinned.json` | elementos fijados del portapapeles |
| `~/Pictures/Wallpapers/` | imágenes del selector de wallpapers |
| `~/.local/state/ags/theme.json` | tema de colores elegido |
| `~/.local/state/ags/wallpaper.json` y `wallpapers/` | wallpaper elegido, modo de ajuste e imágenes preparadas para cada monitor |
| `~/Pictures/Images/` | GIFs e imágenes de la pestaña GIF/Image de Super + V |

## Probar cambios

```bash
ags quit                     # ags-daemon lo vuelve a arrancar en 1 s con el código nuevo
ags run -g 3 ~/.config/ags   # o en primer plano, para ver errores de compilación
ags request launcher         # abrir un menú desde la terminal
```
