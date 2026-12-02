#!/usr/bin/env bash
# Bouwt dist/interieur_toolkit-<versie>.rbz (een zip met de loader en de map interieur_toolkit).
set -euo pipefail
cd "$(dirname "$0")"
ruby test/layout_test.rb >/dev/null
ruby test/load_test.rb >/dev/null
version=$(ruby -e "puts File.read('src/interieur_toolkit.rb', encoding: 'UTF-8')[/VERSION = '([^']+)'/, 1]")
mkdir -p dist
out="dist/interieur_toolkit-${version}.rbz"
rm -f "$out"
(cd src && zip -qr -X "../$out" interieur_toolkit.rb interieur_toolkit -x '*.DS_Store')
echo "$out"
