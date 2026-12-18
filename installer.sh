#!/usr/bin/env bash
set -euo pipefail
if [[ $EUID != 0 ]]; then echo 'Lance la commande depuis le compte root du VPS.'; exit 1; fi
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 3 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/61e5d331dbb0f7e1fe78eebab895f85b9569ca3a/ClipGo-VPS.zip' -o ClipGo-VPS.zip
echo '76d4d2bfb38f15387bf7664b77bb451058870b8b67436460d110fd9f50feba63  ClipGo-VPS.zip' | sha256sum -c -
if ! command -v python3 >/dev/null; then
    apt-get update
    apt-get install -y python3
fi
python3 -m zipfile -e ClipGo-VPS.zip .
bash ClipGo-VPS/install.sh </dev/null
