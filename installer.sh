#!/usr/bin/env bash
set -euo pipefail
if [[ $EUID != 0 ]]; then echo 'Lance la commande depuis le compte root du VPS.'; exit 1; fi
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 3 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/a8e6b286faa0e7b6e3a7b2b5ddbb13237458bc47/ClipGo-VPS.zip' -o ClipGo-VPS.zip
echo 'edd8666bd50545b3af35a977d42731803079128814e1f7e871b370ecacd02734  ClipGo-VPS.zip' | sha256sum -c -
if ! command -v python3 >/dev/null; then
    apt-get update
    apt-get install -y python3
fi
python3 -m zipfile -e ClipGo-VPS.zip .
bash ClipGo-VPS/install.sh </dev/null
