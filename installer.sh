#!/usr/bin/env bash
set -euo pipefail
if [[ $EUID != 0 ]]; then echo 'Lance la commande depuis le compte root du VPS.'; exit 1; fi
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 3 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/f68765083129d0dfd8bfce6dd40bbfbb86e0fb9f/ClipGo-VPS.zip' -o ClipGo-VPS.zip
echo 'e7e34a61d2b1563197cebbc4e5603fd8f641113808fee5d92ccc402bed341005  ClipGo-VPS.zip' | sha256sum -c -
if ! command -v python3 >/dev/null; then
    apt-get update
    apt-get install -y python3
fi
python3 -m zipfile -e ClipGo-VPS.zip .
bash ClipGo-VPS/install.sh </dev/null
