#!/usr/bin/env bash
# Builds an installable Android APK of "2512" locally (no Expo account needed).
# Usage: ANDROID_HOME=/path/to/sdk 2512/scripts/build-apk.sh [output-dir]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/dist-apk}"
WORK="${WORK_DIR:-$(mktemp -d)}"
: "${ANDROID_HOME:?ANDROID_HOME must point to an Android SDK}"

# Maven Central mirror (same as the FitLife build) against HTTP 429 rate limits
mkdir -p "${GRADLE_USER_HOME:-$HOME/.gradle}/init.d"
cp "$ROOT/../scripts/maven-mirror.init.gradle" "${GRADLE_USER_HOME:-$HOME/.gradle}/init.d/" 2>/dev/null || true

echo "› Copying project to $WORK"
mkdir -p "$WORK"
(cd "$ROOT" && tar --exclude=./node_modules --exclude=./android --exclude=./ios --exclude=./dist-apk -cf - .) | tar -xf - -C "$WORK"
ln -sfn "$ROOT/node_modules" "$WORK/node_modules"

cd "$WORK"
echo "› Generating native Android project"
CI=1 npx expo prebuild --platform android --no-install --clean
echo "sdk.dir=$ANDROID_HOME" > android/local.properties

echo "› Building release APK (arm64)"
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon --console=plain

mkdir -p "$OUT"
VERSION=$(node -p "require('$ROOT/app.json').expo.version")
cp app/build/outputs/apk/release/app-release.apk "$OUT/2512-$VERSION.apk"
echo "✔ APK: $OUT/2512-$VERSION.apk"
