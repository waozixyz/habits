#!/bin/sh
set -eu
cd "$(dirname "$0")/../../../.."
mkdir -p build/habits-android/res/drawable
cp apps/waozi/habits/assets/icon.png build/habits-android/res/drawable/icon.png
./ziran build apps/waozi/habits/app.tsx -o build/habits.zx
ZIRAN_ANDROID_BUILD=build/habits-android \
ZIRAN_ANDROID_MANIFEST=apps/waozi/habits/android/AndroidManifest.xml \
ZIRAN_ANDROID_RES=build/habits-android/res \
ZIRAN_ANDROID_PACKAGE=xyz.waozi.habits \
ZIRAN_ANDROID_APK=build/habits.apk \
ZIRAN_SERVICE_PATH="$PWD/modules/host${ZIRAN_SERVICE_PATH:+:$ZIRAN_SERVICE_PATH}" \
    android/build.sh "${1:-build}" build/habits.zx
