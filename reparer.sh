#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 ]] || { echo "Exécute cette commande en root."; exit 1; }
dest=/opt/clipgo-vps
[[ -f "$dest/.clipgo" && -x "$dest/venv/bin/python" && -f "$dest/serveur.py" ]] || { echo "Installation ClipGo introuvable."; exit 1; }
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 3 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/f68765083129d0dfd8bfce6dd40bbfbb86e0fb9f/ClipGo-VPS.zip' -o ClipGo-VPS.zip
echo 'e7e34a61d2b1563197cebbc4e5603fd8f641113808fee5d92ccc402bed341005  ClipGo-VPS.zip' | sha256sum -c -
python3 -m zipfile -e ClipGo-VPS.zip .
cmp -s ClipGo-VPS/serveur.py "$dest/serveur.py" || { echo "Version de ClipGo différente. Réparation interrompue pour préserver tes modifications."; exit 1; }
install -m 644 ClipGo-VPS/pages_api.py "$dest/pages_api.py"
(cd "$dest" && CLIPGO_KEY=check "$dest/venv/bin/python" -IB -c 'import sys; sys.path.insert(0,"/opt/clipgo-vps"); import pages_api, partage, vidmoly, serveur')
install -m 755 ClipGo-VPS/clipgo-test /usr/local/bin/clipgo-lien
install -m 755 ClipGo-VPS/clipgo-test /usr/local/bin/clipgo-test
systemctl reset-failed clipgo.service || true
systemctl restart clipgo.service
/usr/local/bin/clipgo-lien
