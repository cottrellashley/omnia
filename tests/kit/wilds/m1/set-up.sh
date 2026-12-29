#!/bin/sh
# Builds the chip that `weigh.ts` asks: Mesa's open driver for Apple's chips, and two small programs round it.
# It needs Ubuntu 24.04 with gcc, fetches some 90 MB from Ubuntu, and installs nothing.
#
#   sh tests/kit/wilds/m1/set-up.sh
set -eu
here=$(cd "$(dirname "$0")" && pwd)
into="$HOME/.cache/omnia/m1"
mkdir -p "$into"
cd "$into"
apt-get download mesa-vulkan-drivers libvulkan-dev libdrm-dev spirv-tools
for one in *.deb; do dpkg -x "$one" .; done
version=$(dpkg-deb -f mesa-vulkan-drivers_*.deb Version | cut -d- -f1)
curl -fsSL "http://archive.ubuntu.com/ubuntu/pool/main/m/mesa/mesa_$version.orig.tar.xz" |
  tar -xJ --strip-components=3 --wildcards '*/include/drm-uapi/*.h'
gcc -O1 -o cost "$here/cost.c" -Iusr/include -l:libvulkan.so.1
gcc -O1 -shared -fPIC -o m1.so "$here/m1.c" -I. -Iusr/include -Iusr/include/libdrm
printf '{"file_format_version": "1.0.1", "ICD": {"api_version": "1.4.318", "library_path": "%s"}}\n' \
  "$into/usr/lib/x86_64-linux-gnu/libvulkan_asahi.so" >m1.json
echo "The chip is built in $into."
