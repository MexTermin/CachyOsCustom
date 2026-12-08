#!/bin/bash
# AGS suspend/resume hook
# - pre: flag + kill AGS (daemon espera)
# - post: quita flag (daemon reinicia AGS solo)

USER_NAME=""   # lo rellena restore.sh
USER_UID=""   # lo rellena restore.sh
SUSPEND_FLAG="/tmp/ags-sleeping"

case "$1" in
    pre)
        touch "$SUSPEND_FLAG"
        chown "$USER_UID:$USER_UID" "$SUSPEND_FLAG" 2>/dev/null
        XDG_RUNTIME_DIR="/run/user/$USER_UID" \
        DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$USER_UID/bus" \
            su "$USER_NAME" -c "pkill -x ags 2>/dev/null"
        ;;
    post)
        rm -f "$SUSPEND_FLAG"
        ;;
esac

exit 0
