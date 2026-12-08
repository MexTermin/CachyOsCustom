#!/bin/bash
# OSD for brightness with mako notification

SYSFS=/sys/class/backlight/intel_backlight
STEP=1000
MAX=$(cat $SYSFS/max_brightness)
CURRENT=$(cat $SYSFS/brightness)

case "$1" in
    up)
        NEW=$((CURRENT + STEP))
        [ $NEW -gt $MAX ] && NEW=$MAX
        ;;
    down)
        NEW=$((CURRENT - STEP))
        [ $NEW -lt 100 ] && NEW=100
        ;;
    *) exit 1 ;;
esac

busctl call org.freedesktop.login1 /org/freedesktop/login1/session/auto \
    org.freedesktop.login1.Session SetBrightness ssu "backlight" "intel_backlight" "$NEW" >/dev/null

PCT=$((NEW * 100 / MAX))

BAR_LEN=20
FILLED=$((PCT * BAR_LEN / 100))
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

notify-send "Brillo ${PCT}%" "$BAR" -i "display-brightness" -h "int:value:${PCT}" -h "string:x-canonical-private-synchronous:brightness" -t 1500
