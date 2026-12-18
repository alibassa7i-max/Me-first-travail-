#!/bin/bash
set -euo pipefail
[[ $EUID = 0 && -f /opt/clipgo-vps/pages_api.py && -s /etc/clipgo-vps.env ]] || { echo 'Lance la commande en root sur le VPS ClipGo.'; exit 1; }
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 2 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/61e5d331dbb0f7e1fe78eebab895f85b9569ca3a/ClipGo-VPS.zip' -o ClipGo-VPS.zip
echo '76d4d2bfb38f15387bf7664b77bb451058870b8b67436460d110fd9f50feba63  ClipGo-VPS.zip' | sha256sum -c -
python3 -m zipfile -e ClipGo-VPS.zip .
bash -n ClipGo-VPS/clipgo-test
install -m 755 ClipGo-VPS/clipgo-test /usr/local/bin/clipgo-lien
install -m 755 ClipGo-VPS/clipgo-test /usr/local/bin/clipgo-test
/usr/local/bin/clipgo-lien
