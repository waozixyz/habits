#!/bin/sh
set -eu
cd "$(dirname "$0")/../../.."
mkdir -p build/habits-android/res/drawable
cp apps/habits/assets/icon.png build/habits-android/res/drawable/icon.png
./ziran build apps/habits/habits.tsx -o build/habits.zx
ZIRAN_ANDROID_MANIFEST=apps/habits/android/AndroidManifest.xml \
ZIRAN_ANDROID_RES=build/habits-android/res \
ZIRAN_ANDROID_PACKAGE=xyz.waozi.habits \
ZIRAN_ANDROID_APK=build/habits.apk \
    android/build.sh "${1:-build}" build/habits.zx
