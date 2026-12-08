// Tema SDDM con el mismo estilo que hyprlock (~/.config/hypr/hyprlock.conf):
// fondo desenfocado y oscurecido, hora grande, campo de usuario y de contraseña.
// Sin selector de sesión: siempre entra en hyprland.desktop (no en hyprland-uwsm).
import QtQuick
import QtQuick.Effects

Rectangle {
    id: root
    width: 1920
    height: 1080
    color: "black"

    property bool failed: false

    // Índice de hyprland.desktop en la lista de sesiones (Qt.UserRole + 2 = archivo .desktop).
    // Si no existe, la última sesión usada.
    function hyprlandSession() {
        for (var i = 0; i < sessionModel.rowCount(); i++) {
            var file = String(sessionModel.data(sessionModel.index(i, 0), Qt.UserRole + 2))
            if (file.endsWith("/hyprland.desktop")) return i
        }
        return sessionModel.lastIndex
    }

    function login() {
        if (username.text === "") { username.forceActiveFocus(); return }
        if (password.text === "") { password.forceActiveFocus(); return }
        sddm.login(username.text, password.text, root.hyprlandSession())
    }

    Connections {
        target: sddm
        function onLoginFailed() {
            password.text = ""
            root.failed = true
            password.forceActiveFocus()
        }
    }

    // background { path, blur_passes = 3, brightness = 0.6 }
    Image {
        id: bg
        anchors.fill: parent
        source: config.background
        fillMode: Image.PreserveAspectCrop
        visible: false
    }
    MultiEffect {
        anchors.fill: bg
        source: bg
        blurEnabled: true
        blur: 1.0
        blurMax: 48
        brightness: -0.4
    }

    // label { text = $TIME, font_size = 72 }
    Text {
        id: clock
        anchors.horizontalCenter: parent.horizontalCenter
        anchors.verticalCenter: parent.verticalCenter
        anchors.verticalCenterOffset: -140
        color: "white"
        font.pixelSize: 72
        text: Qt.formatTime(new Date(), "hh:mm")

        Timer {
            interval: 1000
            running: true
            repeat: true
            onTriggered: {
                clock.text = Qt.formatTime(new Date(), "hh:mm")
                dateText.text = root.dateText()
            }
        }
    }

    // Fecha abajo a la derecha (en español, sin depender del idioma del sistema); la hora ya está en el centro
    function dateText() {
        return new Date().toLocaleDateString(Qt.locale("es_ES"), "dddd, d 'de' MMMM 'de' yyyy")
    }

    Text {
        id: dateText
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        anchors.margins: 30
        color: "white"
        opacity: 0.85
        font.pixelSize: 20
        text: root.dateText()
    }

    // Campos con el estilo del input-field de hyprlock (300x50, píldora, colores por defecto)
    component Field: Rectangle {
        property alias input: txt
        property string placeholder
        property bool error: false
        width: 300
        height: 50
        radius: height / 2
        anchors.horizontalCenter: parent.horizontalCenter
        color: "#c8c8c8"
        border.width: 3
        border.color: error ? "#cc2222" : (txt.activeFocus ? "#444444" : "#111111")

        TextInput {
            id: txt
            anchors.fill: parent
            anchors.leftMargin: 20
            anchors.rightMargin: 20
            verticalAlignment: TextInput.AlignVCenter
            horizontalAlignment: TextInput.AlignHCenter
            color: "#0a0a0a"
            font.pixelSize: 16
            clip: true
        }

        Text {
            anchors.centerIn: parent
            visible: txt.text.length === 0
            text: parent.placeholder
            color: parent.error ? "#cc2222" : "#555555"
            font.pixelSize: 16
            font.italic: true
        }
    }

    Column {
        anchors.horizontalCenter: parent.horizontalCenter
        anchors.verticalCenter: parent.verticalCenter
        anchors.verticalCenterOffset: 30
        spacing: 12

        Field {
            id: userField
            placeholder: "Usuario"
            input.text: userModel.lastUser
            input.KeyNavigation.tab: password
            input.onAccepted: password.forceActiveFocus()
        }

        Field {
            id: passField
            placeholder: root.failed ? "Contraseña incorrecta" : "Contraseña"
            error: root.failed
            input.echoMode: TextInput.Password
            input.passwordCharacter: "●"
            input.KeyNavigation.backtab: username
            input.onTextEdited: root.failed = false
            input.onAccepted: root.login()
        }
    }

    property alias username: userField.input
    property alias password: passField.input

    Component.onCompleted: {
        console.log("hypr-lock sesion:", hyprlandSession(), String(sessionModel.data(sessionModel.index(hyprlandSession(), 0), Qt.UserRole + 2)))
        ;(username.text === "" ? username : password).forceActiveFocus()
    }
}
