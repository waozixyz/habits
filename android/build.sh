#!/bin/sh
set -eu
cd "$(dirname "$0")/../../../.."
app=apps/waozi/habits
cache=${XDG_CACHE_HOME:-$HOME/.cache}/ziran/waozi/habits
mkdir -p "$cache" "$app/build"
cache=$(cd "$cache" && pwd -P)
case "$cache" in
    "$(pwd -P)"|"$(pwd -P)"/*)
        echo 'Habits needs an Android build cache outside the source checkout' >&2
        exit 1 ;;
esac
work=$(mktemp -d "$cache/android.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/res/drawable"
cp "$app/assets/icon.png" "$work/res/drawable/icon.png"

ZIRAN_ANDROID_BUILD="$work" \
ZIRAN_ANDROID_MANIFEST="$app/android/AndroidManifest.xml" \
ZIRAN_ANDROID_RES="$work/res" \
ZIRAN_ANDROID_PACKAGE=xyz.waozi.habits \
ZIRAN_ANDROID_APK="$work/habits.apk" \
    android/build.sh "${1:-build}" "$app/app.tsx"

mv -f "$work/habits.apk" "$app/build/habits.apk"
printf 'built %s\n' "$app/build/habits.apk"
