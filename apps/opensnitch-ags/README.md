# opensnitch-ags

Interfaz para [OpenSnitch](https://github.com/evilsocket/opensnitch) (firewall de aplicaciones para Linux)
hecha con [AGS](https://github.com/Aylur/ags). Reemplaza a `opensnitch-ui`: ves qué programas se conectan a
internet, das o quitas permiso a cada uno, gestionas las reglas y respondes a los avisos de "este programa
quiere conectarse", todo con un modal que se abre con un atajo de teclado.

Es independiente: tiene su propia instancia de AGS, sus propios estilos y no depende de ninguna otra
configuración. Se puede copiar esta carpeta a otro equipo o a su propio repositorio tal cual.

## Qué hace

- **Conexiones**: el historial (guardado en disco, 30 días) con búsqueda por app, dominio, IP, puerto, regla o
  comando, filtro Todas / Permitidas / Bloqueadas y periodo (última hora, 24 h, 7 días, todo). Permitidas en
  verde, bloqueadas en rojo; al pulsar una se ven sus detalles (fecha, regla, comando, PID, UID, destino). Cada
  fila tiene el permiso de su app y `+ Regla` para crear una regla con ese programa y destino ya rellenados.
- **Apps**: cada programa del periodo o con regla, con sus conexiones y Permitir / Preguntar / Bloquear.
- **Reglas**: todas las reglas del demonio (también las creadas con otras interfaces). Activar o desactivar,
  editar y borrar. El editor admite todas las condiciones de OpenSnitch: programa, comando, programa padre,
  PID, variables de entorno, hash MD5/SHA1, usuario, dominio, IP, red, puerto, protocolo, origen, interfaces y
  listas de bloqueo; cada una como valor exacto o expresión regular. Acción (permitir, bloquear, rechazar),
  duración (de 30 s a siempre), prioridad y "no registrar".
- **Aviso**: cuando un programa sin regla intenta conectarse aparece solo. Eliges a qué aplicar la regla
  (el programa, el comando exacto, el dominio, todo `*.dominio`, la IP, el puerto o el usuario, combinables),
  la duración (una vez, de 30 s a 24 h, hasta reiniciar o siempre) y Permitir / Bloquear / Rechazar. "Detalles
  del proceso" muestra comando, carpeta, usuario, la cadena de procesos padre y el hash del programa. Sin
  respuesta en 15 s se permite una vez (y queda en el registro); en cuanto tocas el aviso, el contador se para.
  Una respuesta que dura más de "una vez" responde también a los avisos pendientes que cubre.
- **Estadísticas**: totales del periodo (conexiones, permitidas, bloqueadas, reglas, tiempo activo) y ranking por
  dominio, app, puerto, IP, usuario, regla o protocolo. Al pulsar una fila se ven esas conexiones.
- **Protección**: interruptor para pausar y reanudar la vigilancia.

Teclas en el modal: `Tab` / `Shift+Tab` cambian de pestaña, `Ctrl+N` crea una regla, `Esc` cierra.

## Cómo funciona

```
opensnitchd (root) ──gRPC /tmp/osui.sock──▶ opensnitch-ags-bridge (tu usuario, Python)
                                               │ state.json   ▲ cmd.sock
                                               ▼              │
                                         interfaz AGS (instancia "opensnitch-ags")
```

- `opensnitchd` busca "su interfaz" en `/tmp/osui.sock`. El **puente** (`bridge/opensnitch-ags-bridge`) hace
  ese papel: recibe las conexiones, responde a las preguntas y manda las órdenes (cambiar reglas, pausar).
- El puente escribe el estado en `$XDG_RUNTIME_DIR/opensnitch-ags/state.json` y recibe órdenes por
  `$XDG_RUNTIME_DIR/opensnitch-ags/cmd.sock` (solo accesible para tu usuario).
- El historial va en `~/.local/state/opensnitch-ags/history.db` (SQLite, solo legible por tu usuario: contiene
  los dominios que visitas). Se borra lo de más de 30 días; "Borrar historial" lo vacía.
- Las reglas las guarda el propio demonio en `/etc/opensnitchd/rules/`: la interfaz no necesita sudo. El
  puente valida cada regla antes de pasarla (el demonio usa el nombre como nombre de archivo, como root).

## Requisitos

- OpenSnitch con su demonio activo (`sudo systemctl enable --now opensnitchd`). El paquete trae también los
  módulos gRPC de Python que usa el puente.
- AGS v3 (`ags`) con GTK 3. En Arch: `aylurs-gtk-shell-git` (AUR).
- Un compositor Wayland con layer-shell (Hyprland, Sway, river…) y systemd de usuario con la sesión gráfica
  (`graphical-session.target`), que es lo habitual.
- No usar `opensnitch-ui` a la vez: los dos quieren el mismo socket.

## Instalar

```bash
./install.sh              # copia a ~/.local, instala los servicios de usuario y los arranca
./install.sh --uninstall  # lo quita todo (las reglas se quedan en OpenSnitch)
```

Instala:

| Qué | Dónde |
|---|---|
| Puente | `~/.local/bin/opensnitch-ags-bridge` |
| Interfaz (compilada con `ags bundle`) | `~/.local/share/opensnitch-ags/opensnitch-ags.js` |
| Servicios | `~/.config/systemd/user/opensnitch-ags-{bridge,ui}.service` |

Luego asigna un atajo que ejecute `ags request -i opensnitch-ags toggle` (también `open` y `close`). Por
ejemplo, en Hyprland (`hyprland.lua`):

```lua
hl.bind("SUPER + N", hl.dsp.exec_cmd("ags request -i opensnitch-ags toggle"))
-- blur detrás del modal y del aviso (namespaces de sus capas)
hl.layer_rule({ name = "opensnitch-ags-blur", match = { namespace = "^(firewall|firewall-prompt)$" }, blur = true })
```

En Sway: `bindsym $mod+n exec ags request -i opensnitch-ags toggle`.

## Temas y personalizar

Trae tres temas, `violeta`, `negro` y `blanco` (`ui/styles/themes/`). Se cambia con
`ags request -i opensnitch-ags theme <id>` y la elección se guarda en `~/.local/state/opensnitch-ags/theme`
(así otro programa, como el botón de temas de tu barra, puede mantenerla sincronizada).

Cada tema define solo una paleta base (mismos nombres de variable en todos); `ui/styles/theme.css` deriva el
resto y `base.css` / `firewall.css` solo usan variables. Para añadir un tema: copia un archivo de `themes/`,
cambia los valores y añádelo a `THEMES` en `ui/styles/index.ts`. Tras cambiar algo: `./install.sh` de nuevo.

## Problemas

```bash
systemctl --user status opensnitch-ags-bridge opensnitch-ags-ui
journalctl --user -u opensnitch-ags-bridge -f     # puente: conexión con el demonio, órdenes rechazadas
journalctl --user -u opensnitch-ags-ui -f         # interfaz
```

- "Puente detenido" en el modal: `systemctl --user start opensnitch-ags-bridge`.
- "opensnitchd desconectado": `sudo systemctl start opensnitchd`, o hay otra interfaz ocupando el socket.
