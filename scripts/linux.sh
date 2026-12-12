#!/bin/bash
# Package the freshly built native x86-64 program for Debian and AppImage.
set -euo pipefail
umask 022
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
out=$PWD/build
app=$work/AppDir
deb=$work/deb
mkdir -p "$app/usr/bin" "$app/usr/share/applications" "$app/usr/share/icons/hicolor/512x512/apps" "$deb/DEBIAN"
install -m755 "$out/habits" "$app/usr/bin/habits"
# A system SQLite library can be linked by its development name on some hosts.
if patchelf --print-needed "$app/usr/bin/habits" | grep -Fxq libsqlite3.so; then
    patchelf --replace-needed libsqlite3.so libsqlite3.so.0 "$app/usr/bin/habits"
fi
python3 - "$app" <<'PY'
import sys
from PIL import Image
with Image.open('assets/icon.png') as image:
    image.resize((512, 512), Image.Resampling.LANCZOS).save(sys.argv[1]+'/usr/share/icons/hicolor/512x512/apps/habits.png')
PY
cat > "$app/usr/share/applications/xyz.waozi.habits.desktop" <<'ENTRY'
[Desktop Entry]
Type=Application
Name=Habits
Exec=habits
Icon=habits
Terminal=false
Categories=Office;Utility;
ENTRY
cp -a "$app/usr" "$deb/"
cat > "$deb/DEBIAN/control" <<CONTROL
Package: waozi-habits
Version: 0.1-$(python3 -c 'import tomllib;print(tomllib.load(open("ziran.toml","rb"))["app"]["sequence"])')
Architecture: amd64
Maintainer: Waozi <waozi@proton.me>
Description: Standalone Habits tracker with Waozi account sync
Depends: libc6, libgtk-3-0t64 | libgtk-3-0, libxft2, libxrender1, libxrandr2, libx11-6, libpango-1.0-0, libpangocairo-1.0-0, libcairo2, libglib2.0-0t64 | libglib2.0-0, libgdk-pixbuf-2.0-0, libpng16-16t64 | libpng16-16, libwebp7, libsqlite3-0, libcurl4t64 | libcurl4, libssl3t64 (>= 3.5.0) | libssl3 (>= 3.5.0)
CONTROL
chmod 755 "$deb/DEBIAN"
chmod 644 "$deb/DEBIAN/control"
chmod -R a+rX "$deb/usr"
dpkg-deb --root-owner-group --build "$deb" "$out/habits.deb"
cp "$app/usr/share/applications/xyz.waozi.habits.desktop" "$app/"
cp "$app/usr/share/icons/hicolor/512x512/apps/habits.png" "$app/habits.png"
cat > "$app/AppRun" <<'RUN'
#!/bin/sh
set -eu
here=$(dirname "$(readlink -f "$0")")
export LD_LIBRARY_PATH="$here/usr/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
exec "$here/usr/bin/habits" "$@"
RUN
chmod 755 "$app/AppRun"
mkdir "$app/usr/lib"
ldd "$app/usr/bin/habits" > "$work/libraries"
if grep 'not found' "$work/libraries"; then exit 1; fi
while read -r name file; do
    case $name in libc.so.*|libm.so.*|libdl.so.*|libpthread.so.*|librt.so.*|libresolv.so.*) continue;; esac
    cp -L "$file" "$app/usr/lib/$name"
done < <(awk '$2=="=>" && $3 ~ /^\// {print $1, $3}' "$work/libraries")
chmod -R a+rX "$app"
curl -fsSL --retry 3 -H 'Accept: application/octet-stream' \
    https://api.github.com/repos/AppImage/type2-runtime/releases/assets/657374641 -o "$work/runtime"
echo "617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46  $work/runtime" | sha256sum -c -
mksquashfs "$app" "$work/root.sqfs" -all-root -noappend -processors 2 -no-progress
cat "$work/runtime" "$work/root.sqfs" > "$work/habits.AppImage"
install -m755 "$work/habits.AppImage" "$out/habits.AppImage"
