#!/usr/bin/env bash
# Enciende un Android simulado y espera a que termine de arrancar. Lo usa GitHub para probar el APK.
#
#   scripts/arrancar-simulador.sh [versión de Android, por ejemplo 36]
#
# Hace falta que la máquina pueda acelerar el simulador (en Linux, /dev/kvm).
set -euo pipefail
api=${1:-36}; imagen="system-images;android-$api;google_apis;x86_64"
sdk="$ANDROID_HOME/cmdline-tools/latest/bin"
export PATH="$ANDROID_HOME/platform-tools:$PATH"
# Quien crea el teléfono y quien lo enciende no siempre buscan en la misma carpeta: se les dice cuál.
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"

{ yes || true; } | "$sdk/sdkmanager" "platform-tools" "emulator" "$imagen" > /dev/null
echo no | "$sdk/avdmanager" create avd --force --name taller --package "$imagen" --device pixel_5 > /dev/null
# No hay placa de video: dibuja el procesador, y hay dos programas para eso. Con Android 14, el de siempre se cae (él, no la app) al mostrar
# la ficha de un pin: «RenderThread: segfault», todas las veces. Con el otro, no.
dibujante=swiftshader_indirect; if [ "$api" = 34 ]; then dibujante=swangle_indirect; fi
nohup "$ANDROID_HOME/emulator/emulator" -avd taller -no-window -gpu $dibujante -no-audio -no-boot-anim -no-snapshot -no-metrics \
  -camera-back virtualscene -memory 4096 > /tmp/simulador.log 2>&1 &
simulador=$!

limite=$((SECONDS + 600))
until [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do
  [ $SECONDS -lt $limite ] && kill -0 $simulador 2>/dev/null || { tail -20 /tmp/simulador.log; echo "✘ El simulador no arrancó"; exit 1; }
  sleep 3
done
# Sin animaciones: los toques caen donde tienen que caer.
for a in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $a 0; done
# Recién prendido va tan cargado que se traban sus propias apps, y el cartel que lo avisa tapa la pantalla. Lo de la nuestra se busca al final en el registro.
adb shell settings put global hide_error_dialogs 1
adb shell input keyevent 82
echo "✔ Android $(adb shell getprop ro.build.version.release | tr -d '\r') listo"
