#!/bin/bash
# Build a universal APK with the same entry point and resources as device builds.
set -euo pipefail
app=$(cd "$(dirname "$0")/.." && pwd -P)
case ${1:-} in
    standard) name=habits ;;
    fdroid|gplay) name=habits-$1 ;;
    *) echo 'Expected standard, fdroid or gplay' >&2; exit 1 ;;
esac
export ZIRAN_ANDROID_EDITION=$1 ZIRAN_ANDROID_SIGNING=unsigned
export ZIRAN_ANDROID_ABIS='armeabi-v7a arm64-v8a'
export ZIRAN_ANDROID_PACKAGE=xyz.waozi.habits
export ZIRAN_ANDROID_MANIFEST="$app/android/AndroidManifest.xml"
export ZIRAN_ANDROID_VERSION_NAME=0.1
ZIRAN_ANDROID_VERSION_CODE=$(python3 -c 'import sys, tomllib; print(tomllib.load(open(sys.argv[1],"rb"))["app"]["sequence"])' "$app/ziran.toml")
export ZIRAN_ANDROID_VERSION_CODE
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export ZIRAN_ANDROID_APK="$work/unsigned.apk" ZIRAN_ANDROID_BUILD="$work/work" ZIRAN_ANDROID_RES="$work/res"
mkdir -p "$app/build"
cd "$(dirname "${ZIRAN:?Set ZIRAN to the pinned compiler}")"
./ziran icons "$app/assets/icon.png" -o "$work/res"
sh android/build.sh build "$app/app.tsx"
# aapt2, zip and d8 use current file times and filesystem enumeration order.
# Standardise the container before alignment, leaving every payload intact.
python3 - "$work/unsigned.apk" "$work/ordered.apk" <<'PY'
import sys,zipfile
with zipfile.ZipFile(sys.argv[1]) as src, zipfile.ZipFile(sys.argv[2], 'w') as dst:
    for item in sorted(src.infolist(), key=lambda i: i.filename):
        if item.is_dir():
            continue
        info = zipfile.ZipInfo(item.filename, (2000, 1, 1, 0, 0, 0))
        dst.writestr(info, src.read(item), compress_type=item.compress_type, compresslevel=9)
PY
"${ANDROID_SDK_ROOT:-$ANDROID_HOME}/build-tools/36.0.0/zipalign" -f -P 16 4 "$work/ordered.apk" "$app/build/$name-unsigned.apk"
mv "$work/unsigned.symbols.zip" "$app/build/$name.symbols.zip"
