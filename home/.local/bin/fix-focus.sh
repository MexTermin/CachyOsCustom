#!/bin/bash
# fix-focus.sh - re-enfoca el teclado al monitor bajo el cursor
# Remedio rapido cuando ags deja el teclado "agarrado" (sin reiniciar ags).
CUR=$(hyprctl cursorpos 2>/dev/null | tr -d ' ')
X=$(echo "$CUR" | cut -d, -f1)
Y=$(echo "$CUR" | cut -d, -f2)
MON=$(hyprctl monitors -j 2>/dev/null | jq -r --argjson x "${X:-0}" --argjson y "${Y:-0}" \
    '.[] | select($x >= .x and $x < (.x + .width) and $y >= .y and $y < (.y + .height)) | .name' | head -1)
if [ -n "$MON" ]; then
    hyprctl dispatch "hl.dsp.focus({monitor=\"$MON\"})"
fi