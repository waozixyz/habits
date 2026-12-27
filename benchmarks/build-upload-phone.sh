#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
work=$(mktemp -d "${TMPDIR:-/tmp}/habits-upload.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
export ZIRAN_ANDROID_ABIS=armeabi-v7a ZIRAN_ANDROID_SIGNING=debug
export ZIRAN_ANDROID_PACKAGE=xyz.waozi.habits.uploadcheck
export ZIRAN_ANDROID_APK="$PWD/build/upload-check.apk"
export ZIRAN_ANDROID_JOBS=1 ZIRAN_BUILD_JOBS=1 MAKEFLAGS=-j1
export ZIRAN_ANDROID_MANIFEST="$work/manifest.xml"
sed -e 's|<manifest |<manifest xmlns:tools="http://schemas.android.com/tools" |' \
    -e '/<uses-sdk/i\    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />' \
    -e 's/android:label="Ziran"/android:label="Offline upload check"/' \
    ../../ziran/ziran/android/ZxManifest.xml > "$ZIRAN_ANDROID_MANIFEST"
../../ziran/ziran/android/build.sh build ../../waozi/habits/benchmarks/upload-phone.tsx
