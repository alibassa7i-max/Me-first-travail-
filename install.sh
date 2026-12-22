#!/bin/bash
set -euo pipefail
[[ $EUID == 0 && ${1:-} == --agree-tos ]] || { echo "Root et accord Let's Encrypt requis."; exit 1; }
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 3 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/fba97e9b767acb5f35d99c88dc130c05b523d97a/clipgo.zip' -o clipgo.zip
echo 'cde15bb034663aef7c4a5fe271cdab4834b9dd2857ac5e47b2ab6efb8e163756  clipgo.zip' | sha256sum -c -
if ! command -v python3 >/dev/null;then apt-get update -qq; apt-get install -y python3;fi
python3 -m zipfile -e clipgo.zip .
bash fresh/deploy --agree-tos </dev/null
