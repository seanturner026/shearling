#!/usr/bin/env bash
# Copies the layout, mods and keys into the Herdr app's folder: Herdr doesn't reload a symlinked
# mod when it changes. Safe to run again.
set -euo pipefail

app=$(cd "$(dirname "$0")" && pwd)
herdr=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
# The main checkout, even when run from a worktree: that's where the books are.
root=${SHEARLING_ROOT:-$(git -C "$app" worktree list --porcelain | sed -n '1s/^worktree //p')}

[ -d "$herdr/mods" ] || { echo "no $herdr: open the Herdr app once first" >&2; exit 1; }
[ -d "$root/subjects" ] || { echo "no subjects/ in $root" >&2; exit 1; }
mkdir -p "$root/.context"

# Writes stdin to a file in one step, so Herdr never reads half of it.
replace() { local tmp; tmp=$(mktemp "$1.XXXXXX"); cat > "$tmp"; mv "$tmp" "$1"; }

# Where f sends comments made in Neovim here: the tutor's terminal (tree.js).
replace "$root/.context/agent.json" <<< '{"hc": "shearling-tutor"}'

for mod in "$app"/mods/*/; do
  name=$(basename "$mod")
  if [ -d "$herdr/mods/$name" ]; then
    rsync -a --delete "$mod" "$herdr/mods/$name/"
  else
    # Moved in whole: Herdr docks a new mod into the shown layout if it sees it before its mod.json.
    staging=$(mktemp -d "$herdr/.shearling.XXXXXX")
    rsync -a "$mod" "$staging/$name/"
    mv "$staging/$name" "$herdr/mods/$name"
    rmdir "$staging"
  fi
done

mkdir -p "$herdr/themes"
replace "$herdr/themes/shearling.json" < "$app/themes/shearling.json"

# Once in place, the shearling mod keeps the layout up to date (mods/shearling/tree.js).
layout=$herdr/layouts/shearling.json
if [ ! -f "$layout" ] || [ "$(jq -r '.children[0].content.props.root' "$layout")" != "$root" ]; then
  jq --arg root "$root" 'walk(if . == "$ROOT" then $root else . end)' "$app/layouts/shearling.json" | replace "$layout"
fi

# Only shearling's own section: yours stay as they are.
keys=$(jq -s '.[0] + .[1]' "$herdr/keys.json" "$app/keys.json")
if [ "$keys" != "$(jq . "$herdr/keys.json")" ]; then
  replace "$herdr/keys.json" <<< "$keys"
fi

echo "installed into $herdr, studying in $root"
