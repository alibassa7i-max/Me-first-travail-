#!/bin/bash
set -euo pipefail
[[ $EUID = 0 && ${1:-} == --agree-tos ]] || { echo "Compte root et accord Let's Encrypt requis."; exit 1; }
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 3 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/a5a8218a16758c95e8435e025f3207b5f688482f/ClipGo-HTTPS.zip' -o ClipGo-HTTPS.zip
echo '3f8e8028083a4ab82c4769f7401a9bc45a3a5f2e4fad2ccb793db9d7cfbac92c  ClipGo-HTTPS.zip' | sha256sum -c -
python3 -m zipfile -e ClipGo-HTTPS.zip .
bash direct/setup.sh --agree-tos </dev/null
