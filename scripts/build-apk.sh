#!/usr/bin/env bash
# Builds an installable Android APK locally (no Expo account needed).
# Usage: ANDROID_HOME=/path/to/sdk scripts/build-apk.sh [output-dir]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/dist-apk}"
WORK="${WORK_DIR:-$(mktemp -d)}"
: "${ANDROID_HOME:?ANDROID_HOME must point to an Android SDK}"

echo "› Copying project to $WORK"
mkdir -p "$WORK"
(cd "$ROOT" && tar --exclude=./node_modules --exclude=./.git --exclude=./android --exclude=./ios --exclude=./dist-apk --exclude=./2512 -cf - .) | tar -xf - -C "$WORK"
ln -sfn "$ROOT/node_modules" "$WORK/node_modules"

# without an Expo account there is no update server -> disable OTA updates in this build
node -e '
const fs=require("fs");const p=process.argv[1];const j=JSON.parse(fs.readFileSync(p));
j.expo.updates={...(j.expo.updates||{}),enabled:false};fs.writeFileSync(p,JSON.stringify(j,null,2));
' "$WORK/app.json"

cd "$WORK"
echo "› Generating native Android project"
CI=1 npx expo prebuild --platform android --no-install --clean
echo "sdk.dir=$ANDROID_HOME" > android/local.properties

echo "› Building release APK (arm64)"
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon --console=plain

mkdir -p "$OUT"
VERSION=$(node -p "require('$ROOT/app.json').expo.version")
cp app/build/outputs/apk/release/app-release.apk "$OUT/FitLife-$VERSION.apk"
echo "✔ APK: $OUT/FitLife-$VERSION.apk"
