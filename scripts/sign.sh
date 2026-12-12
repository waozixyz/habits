#!/bin/bash
# Only invoked in the signing job on the trusted master branch.
set -euo pipefail
umask 077
tools=${ANDROID_SDK_ROOT:-$ANDROID_HOME}/build-tools/36.0.0
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
printf '%s' "${KEYSTORE:?Missing Habits keystore}" | base64 --decode > "$work/release.p12"
unset KEYSTORE
: "${PASSWORD:?Missing Habits keystore password}"
expected=8ec3e7b7b4907cb3c76c40a3876f6f0d2f0995b3bfa7caee70d3182277a122ef
for name in habits habits-fdroid habits-gplay; do
    src="build/$name-unsigned.apk"
    dest="build/$name.apk"
    "$tools/apksigner" sign --ks "$work/release.p12" --ks-key-alias habits --ks-pass env:PASSWORD \
        --alignment-preserved true --v4-signing-enabled false --out "$dest" "$src"
    "$tools/apksigner" verify --verbose --print-certs "$dest" > "$work/cert"
    grep -Fx "Signer #1 certificate SHA-256 digest: $expected" "$work/cert"
    grep -Fx 'Number of signers: 1' "$work/cert"
    "$tools/zipalign" -c -P 16 4 "$dest"
    "$tools/aapt" dump badging "$dest" > "$work/package"
    grep -F "package: name='xyz.waozi.habits'" "$work/package"
    for abi in armeabi-v7a arm64-v8a; do unzip -tq "$dest" "lib/$abi/libziran.so"; done
    unzip -tq "$dest" assets/app.zx classes.dex
    sha256sum "$dest"
done
