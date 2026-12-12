#!/bin/sh
set -eu
cd "$(dirname "$0")/../../../.."
app=apps/waozi/habits
cache=${XDG_CACHE_HOME:-$HOME/.cache}/ziran/waozi/habits
output=${ZIRAN_HABITS_ANDROID_OUTPUT:-$app/build}
mkdir -p "$cache" "$output"
cache=$(cd "$cache" && pwd -P)
case "$cache" in
    "$(pwd -P)"|"$(pwd -P)"/*)
        echo 'Habits needs an Android build cache outside the source checkout' >&2
        exit 1 ;;
esac
work=$(mktemp -d "$cache/android.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
./ziran icons "$app/assets/icon.png" -o "$work/res"

mode=${1:-build}
# Use the compact native build and compress the app image and library together
# with the other APK entries. Play bundles are packaged separately by Gradle.
if [ "${ZIRAN_ANDROID_EDITION:-standard}" != gplay ]; then
    export ZIRAN_ANDROID_COMPRESSION=${ZIRAN_ANDROID_COMPRESSION:-maximum}
fi
case "$mode" in
    build|install|run) ;;
    *) echo 'expected build, install or run' >&2; exit 1 ;;
esac
abis=${ZIRAN_ANDROID_ABIS:-armeabi-v7a arm64-v8a}
if [ "$mode" != build ]; then
    test -n "${ANDROID_SERIAL:-}" || {
        echo 'set ANDROID_SERIAL to the device resolved from the device registry' >&2
        exit 1
    }
    device_abi=$(adb -s "$ANDROID_SERIAL" shell getprop ro.product.cpu.abi | tr -d '\r')
    matched=0
    for abi in $abis; do
        if [ "$abi" = "$device_abi" ]; then matched=1; fi
    done
    if [ "$matched" != 1 ]; then
        echo "device ABI $device_abi is not in ZIRAN_ANDROID_ABIS" >&2
        exit 1
    fi
    abis=$device_abi
fi
for abi in $abis; do
    case "$abi" in
        armeabi-v7a|arm64-v8a|x86_64) ;;
        *) echo "unsupported Android ABI: $abi" >&2; exit 1 ;;
    esac
    ZIRAN_ANDROID_ABIS="$abi" \
    ZIRAN_ANDROID_VERSION_CODE="${ZIRAN_ANDROID_VERSION_CODE:-4}" \
    ZIRAN_ANDROID_BUILD="$work" \
    ZIRAN_ANDROID_MANIFEST="$app/android/AndroidManifest.xml" \
    ZIRAN_ANDROID_RES="$work/res" \
    ZIRAN_ANDROID_PACKAGE=xyz.waozi.habits \
    ZIRAN_ANDROID_APK="$work/habits-$abi.apk" \
        android/build.sh "$mode" "$app/app.tsx"

    mv -f "$work/habits-$abi.apk" "$output/habits-$abi.apk"
    mv -f "$work/habits-$abi.symbols.zip" "$output/habits-$abi.symbols.zip"
    printf 'built %s\n' "$output/habits-$abi.apk"
done
