#!/bin/bash
# Screenshot con anotación (satty): region | full | window

MODE="${1:-region}"
SATTY=(satty -f - --copy-command wl-copy --fullscreen)

case "$MODE" in
    region)
        grim -g "$(slurp)" -t ppm - | "${SATTY[@]}"
        ;;
    full)
        MON="$(hyprctl -j monitors | jq -r '.[] | select(.focused) | .name')"
        grim -o "$MON" -t ppm - | "${SATTY[@]}"
        ;;
    window)
        GEO="$(hyprctl -j activewindow | jq -r '"\(.at[0]),\(.at[1]) \(.size[0])x\(.size[1])"')"
        [ "${GEO%% *}" = "null,null" ] && exit 1
        grim -g "$GEO" -t ppm - | "${SATTY[@]}"
        ;;
    *) exit 1 ;;
esac
