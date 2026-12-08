#!/bin/bash
# OSD for volume with mako notification

get_volume() {
    pactl get-sink-volume @DEFAULT_SINK@ | head -1 | grep -oP '\d+%' | head -1 | tr -d '%'
}

get_muted() {
    pactl get-sink-mute @DEFAULT_SINK@ | grep -o "yes"
}

STEP=5
MAX_VOL=153

case "$1" in
    up)
        VOL=$(get_volume)
        [ "$VOL" -ge "$MAX_VOL" ] && exit 0
        pactl set-sink-volume @DEFAULT_SINK@ +${STEP}%
        ;;
    down)
        pactl set-sink-volume @DEFAULT_SINK@ -${STEP}%
        ;;
    mute)
        pactl set-sink-mute @DEFAULT_SINK@ toggle
        ;;
esac

VOL=$(get_volume)
MUTED=$(get_muted)

if [ -n "$MUTED" ]; then
    ICON="audio-volume-muted"
    TEXT="Silenciado"
else
    if [ "$VOL" -ge 70 ]; then
        ICON="audio-volume-high"
    elif [ "$VOL" -ge 30 ]; then
        ICON="audio-volume-medium"
    else
        ICON="audio-volume-low"
    fi
    TEXT="Volumen ${VOL}%"
fi

BAR_LEN=20
FILLED=$((VOL * BAR_LEN / MAX_VOL))
[ $FILLED -gt $BAR_LEN ] && FILLED=$BAR_LEN
BAR=""
i=0
while [ $i -lt $FILLED ]; do
    BAR="${BAR}█"
    i=$((i + 1))
done
while [ $i -lt $BAR_LEN ]; do
    BAR="${BAR}░"
    i=$((i + 1))
done

notify-send "$TEXT" "$BAR" -i "$ICON" -h "int:value:${VOL}" -h "string:x-canonical-private-synchronous:volume" -t 2000
