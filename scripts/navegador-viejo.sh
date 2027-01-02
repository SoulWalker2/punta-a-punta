#!/usr/bin/env bash
# Las pruebas de uso, con el navegador más viejo que la app acepta: el número está en capacitor.config.json (minWebViewVersion).
# Lo usa GitHub, en Linux. Lo baja del depósito oficial de Chromium a una carpeta temporal.
set -euo pipefail
cd "$(dirname "$0")/.."
# Cada versión tiene su número de revisión. Si cambia el mínimo, hay que buscar la suya y ponerla aquí.
revision=1097615
minimo=$(node -p "require('./capacitor.config.json').android.minWebViewVersion")
carpeta=$(mktemp -d)

curl -fsSL --retry 3 -o "$carpeta/chrome.zip" "https://storage.googleapis.com/chromium-browser-snapshots/Linux_x64/$revision/chrome-linux.zip"
unzip -q "$carpeta/chrome.zip" -d "$carpeta"
export CHROME_PATH="$carpeta/chrome-linux/chrome"
version=$("$CHROME_PATH" --version)
[[ $version == *" $minimo."* ]] || { echo "✘ La app acepta desde la versión $minimo y este es «$version»: hay que cambiar la revisión en $0"; exit 1; }

echo "== $version"
npm run build
npx playwright test
