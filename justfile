set quiet := true

[private]
default:
    just --list

[doc("Copy app/ into the Herdr app's folder")]
install:
    app/install.sh

[doc("Load each installed mod once and report what's wrong")]
check:
    for mod in app/mods/*/; do herdr-app check "${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/$(basename "$mod")"; done
