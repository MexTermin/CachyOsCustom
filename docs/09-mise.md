# 09 · mise (versiones de Node/npm por proyecto)

[mise](https://mise.jdx.dev) sustituye a **Volta**: cada proyecto fija su versión
de Node (y npm) y mise la usa automáticamente al trabajar en esa carpeta.

## 1. Instalación

Viene en los repos de CachyOS (está en `packages/packages.txt`, así que
`restore.sh` ya lo instala):

```bash
sudo pacman -S mise
```

Se actualiza con el sistema (`sudo pacman -Syu`). `mise self-update` está
desactivado en esta instalación; el aviso "mise version X available" se ignora.

## 2. Configuración global

`~/.config/mise/config.toml` (copia en `home/.config/mise/config.toml`):

```toml
[tools]
node = "26"
pnpm = "11"

[settings]
idiomatic_version_file_enable_tools = ["node"]
```

- `node = "26"`: versión por defecto fuera de cualquier proyecto.
- `pnpm = "11"`: pnpm (antes venía de Volta). Se instaló con `mise use -g pnpm@11`.
- `idiomatic_version_file_enable_tools`: también respeta `.nvmrc` / `.node-version`.

Instalar lo declarado: `mise install`.

## 3. Activación en la shell (usar `--shims`)

`~/.config/fish/config.fish` (ya incluido en `home/.config/fish/config.fish`):

```fish
mise activate fish --shims | source
```

`~/.zshrc` (en `home/.zshrc`):

```zsh
eval "$(mise activate zsh --shims)"
```

`~/.bashrc` (en `home/.bashrc`):

```bash
eval "$(mise activate bash --shims)"
```

**Por qué `--shims` y no `mise activate` a secas.** El modo normal pone la carpeta
de la versión concreta (p. ej. `~/.local/share/mise/installs/node/26/bin`) al
principio del `PATH` y solo la cambia cuando haces `cd` en una shell interactiva.
Cualquier programa lanzado desde esa terminal (un process-manager,
IDEs, scripts con `/bin/sh`) hereda ese `PATH` fijo e ignora el `mise.toml` de cada
proyecto. Con `--shims` el `PATH` solo contiene `~/.local/share/mise/shims`, y cada
shim resuelve la versión según la carpeta desde la que se ejecuta.

Lo único que se pierde con `--shims` es la carga automática de variables `[env]`
de los `mise.toml` (no se usan).

Comprobar que funciona (debe salir solo la carpeta `shims`, no `installs/...`):

```fish
echo $PATH | tr ' ' '\n' | grep mise
```

Tras cambiar la activación, cerrar y volver a abrir terminales **y** las apps que
se lanzaron desde ellas (process-manager, VS Code…).

## 4. Fijar versión en un proyecto

`mise.toml` junto al `package.json`:

```toml
[tools]
"npm:npm" = "10.7.0"
node = "20.15.0"
```

- **`"npm:npm"` debe ir antes que `node`.** Si va después, gana el npm que trae
  Node (p. ej. Node 14.17.4 → npm 6.14.14) en lugar del fijado.
- Si no hace falta fijar npm, basta con `node = "..."`.
- mise pide confiar en cada archivo nuevo: `mise trust` (o `mise trust <ruta>`).
- Instalar las versiones: `mise install` dentro de la carpeta.

Comprobar:

```bash
cd <proyecto> && node -v && npm -v
```

## 5. Migrar proyectos que usaban Volta

mise **no lee** el bloque `"volta"` del `package.json`. Este comando crea un
`mise.toml` con las mismas versiones en cada carpeta que tenga ese bloque (salta
las que ya tienen `mise.toml`). Ejecutar desde la carpeta raíz de los repos:

```bash
find . -name package.json -not -path '*/node_modules/*' -maxdepth 5 \
  | xargs grep -l '"volta"' | while read f; do
    d=$(dirname "$f"); [ -e "$d/mise.toml" ] && continue
    node=$(jq -r '.volta.node' "$f"); npm=$(jq -r '.volta.npm // empty' "$f")
    { echo '[tools]'; [ -n "$npm" ] && echo "\"npm:npm\" = \"$npm\""; echo "node = \"$node\""; } > "$d/mise.toml"
    mise trust -q "$d/mise.toml"; echo "OK $d node=$node npm=${npm:--}"
  done
mise install
```

Requiere `jq` (`sudo pacman -S jq`). Si un `package.json` tiene el campo npm
desactivado con otro nombre (p. ej. `"npm_no_"` en `ShopifyApp/product-preview`),
solo se fija node.

### Que los `mise.toml` no salgan en git (solo en esta máquina)

Añadirlos al `.git/info/exclude` del repo al que pertenece cada uno (no se sube,
no afecta al equipo):

```bash
find . -name mise.toml -not -path '*/node_modules/*' -maxdepth 5 | while read f; do
  top=$(git -C "$(dirname "$f")" rev-parse --show-toplevel 2>/dev/null) || continue
  rel=$(realpath --relative-to="$top" "$f")
  ex="$(git -C "$top" rev-parse --path-format=absolute --git-common-dir)/info/exclude"
  grep -qxF "/$rel" "$ex" 2>/dev/null || echo "/$rel" >> "$ex"
done
```

Para subirlos más adelante, borrar esas líneas del `.git/info/exclude`.

## 6. Volta

Volta sigue instalado y en el `PATH` (`~/.volta/bin`), pero queda detrás de los
shims de mise, así que no interfiere. Para quitarlo del todo: borrar las líneas
`VOLTA_HOME` / `$VOLTA_HOME/bin` de `config.fish` (y de `.zshrc`/`.profile` si
están) y `rm -rf ~/.volta`.

## 7. Problemas típicos

| Síntoma | Causa | Solución |
|---|---|---|
| Un proyecto usa Node 26 aunque tenga `mise.toml` | App lanzada desde una shell con `mise activate` sin `--shims` | Ver sección 3 y reabrir la app desde una terminal nueva |
| `npm -v` no coincide con el fijado | `"npm:npm"` declarado después de `node` | Ponerlo antes |
| `mise ERROR ... not trusted` | Archivo nuevo sin confiar | `mise trust` |
| `mise.toml` aparece en los cambios del editor | Panel de git sin refrescar | VS Code: `Git: Refresh` |

## Volta (eliminado)

mise reemplazó a Volta en todo: Node, npm y pnpm. La carpeta `~/.volta` se borró (3,1 GB), pero las
shells conservan sus líneas (`VOLTA_HOME`, `~/.volta/bin` en el PATH) por si hiciera falta reinstalarlo;
sin esa carpeta no hacen nada. Ojo: si se reinstala, en bash de login (`.bash_profile`) Volta queda
**delante** de mise en el PATH.

Lo que tenía Volta instalado globalmente:

- `chrome-devtools-mcp` (MCP de Claude Code): reinstalado en el Node 26 de mise con
  `mise exec node@26 -- npm install -g chrome-devtools-mcp@1.4.0`. El MCP se lanza con la ruta directa de
  ese Node (`~/.local/share/mise/installs/node/26/bin/node …/chrome-devtools-mcp.js`), no con el shim, para
  que no dependa del Node del proyecto abierto. Si se actualiza Node 26, volver a ejecutar ese `npm install -g`.
  Lo usan dos clientes con la misma ruta: Claude Code (`~/.claude.json`, `claude mcp get chrome-devtools`)
  y Antigravity (`~/.gemini/config/mcp_config.json`, con `--isolated`).

