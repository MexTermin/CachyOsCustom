#!/bin/bash
CFG="/usr/share/nbfc/configs/Acer Nitro AN515-57.json"
LOCK="/tmp/toggle-battery.lock"

exec 200>"$LOCK"
flock -n 200 || exit 0

if grep -q '"Value": 81' "$CFG"; then
    sed -i 's/"Value": 81/"Value": 17/' "$CFG"
    systemctl restart nbfc_service
    sudo -u "$SUDO_USER" DISPLAY=:0 DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$SUDO_UID/bus" notify-send "Batería" "Límite 80%: DESACTIVADO" -t 3000 &
else
    sed -i 's/"Value": 17/"Value": 81/' "$CFG"
    systemctl restart nbfc_service
    sudo -u "$SUDO_USER" DISPLAY=:0 DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$SUDO_UID/bus" notify-send "Batería" "Límite 80%: ACTIVADO" -t 3000 &
fi
