#!/usr/bin/env bash
# Builds the horse: bash scripts/blender/horse.sh <riggedHorse.blend> <work folder>/horse [public/people]. The model is "Rigged Horse" by Lyndon Daniels / ChadM (CC0), opengameart.org/content/rigged-horse.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; model="$1"; work="$2"; mkdir -p "$work/tex"
blender="${BLENDER:-$HOME/.local/opt/blender-5.3.1-linux-x64/blender}"
uv run --with pillow --with numpy python "$here/horse_pictures.py" "$work/tex"
# the file came from the web: nothing inside it may run
"$blender" --factory-startup --disable-autoexec -b "$model" -t 8 --python-exit-code 1 --python "$here/horse.py" -- "$work" > "$work/horse.log" 2>&1 || { grep -v Deprec "$work/horse.log" | tail -20; exit 1; }
grep HORSE "$work/horse.log"
if [ -n "${3:-}" ]; then
  pack() { npx --yes @gltf-transform/cli@4.5.1 optimize "$work/horse.glb" "$3/horse$2.glb" --texture-size "$1" --compress meshopt --texture-compress webp --simplify true --simplify-ratio "$4" --simplify-error "$5" --join false --palette false --flatten false --instance false | tail -1; }
  pack 2048 "" "$3" 0.7 0.0006 & pack 1024 "-s" "$3" 0.35 0.0015 & wait
fi
