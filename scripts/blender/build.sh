#!/usr/bin/env bash
# Builds a person: bash scripts/blender/build.sh <work folder>/<name in wardrobe.py>. Needs Blender 5.3 with the MPFB add-on and its CC0 packs.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; work="$1"; mkdir -p "$work/tex"
export BLENDER_USER_RESOURCES="${BLENDER_USER_RESOURCES:-$HOME/.local/opt/mpfb}"
blender="${BLENDER:-$HOME/.local/opt/blender-5.3.1-linux-x64/blender}"
data="$BLENDER_USER_RESOURCES/extensions/.user/user_default/mpfb/data"
step() { "$blender" -b -t 6 --python-exit-code 1 --python "$here/build.py" -- "$1" "$work" > "$work/$1.log" 2>&1 || { tail -15 "$work/$1.log"; exit 1; }; grep -E 'faces' "$work/$1.log" || true; }
step base
step skirt & a=$!; step top & b=$!; step hair & c=$!; wait $a; wait $b; wait $c
uv run --with pillow --with numpy python "$here/cloth_pictures.py" "$data/skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png" "$data/skins/old_caucasian_male/old_lightskinned_male_diffuse.png" "$work/tex"
step finish

# the page's copies: full size, and a lighter one for phones
if [ -n "${2:-}" ]; then
  pack() { npx --yes @gltf-transform/cli@4.5.1 optimize "$work/person.glb" "$2/$(basename "$work")$4.glb" --texture-size "$1" --compress meshopt --texture-compress webp --simplify true --simplify-ratio "$3" --simplify-error "$5" --join false --palette false --flatten false --instance false | tail -1; }
  pack 1024 "$2" 0.55 "" 0.0008 & pack 512 "$2" 0.3 "-s" 0.002 & pack 256 "$2" 0.08 "-t" 0.02 & wait
fi
