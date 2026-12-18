#!/usr/bin/env bash
set -euo pipefail
if [[ $EUID != 0 ]]; then echo 'Lance la commande depuis le compte root du VPS.'; exit 1; fi
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 3 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/fdf9708048613741889754f193f19ce9fbb33ea9/ClipGo-VPS.zip' -o ClipGo-VPS.zip
echo '490e600474d0de2b1876cdaa1808a8e8d01782138b485e70f9c3908e00f985dc  ClipGo-VPS.zip' | sha256sum -c -
if ! command -v python3 >/dev/null; then
    apt-get update
    apt-get install -y python3
fi
python3 -m zipfile -e ClipGo-VPS.zip .
bash ClipGo-VPS/install.sh </dev/null
