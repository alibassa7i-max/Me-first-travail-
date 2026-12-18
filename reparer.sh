#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 ]] || { echo "Exécute cette commande en root."; exit 1; }
dest=/opt/clipgo-vps
[[ -f "$dest/.clipgo" && -x "$dest/venv/bin/python" && -f "$dest/serveur.py" ]] || { echo "Installation ClipGo introuvable."; exit 1; }
umask 077
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
curl -fsSL --retry 3 'https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/61e5d331dbb0f7e1fe78eebab895f85b9569ca3a/ClipGo-VPS.zip' -o ClipGo-VPS.zip
echo '76d4d2bfb38f15387bf7664b77bb451058870b8b67436460d110fd9f50feba63  ClipGo-VPS.zip' | sha256sum -c -
python3 -m zipfile -e ClipGo-VPS.zip .
cmp -s ClipGo-VPS/serveur.py "$dest/serveur.py" || { echo "Version de ClipGo différente. Réparation interrompue pour préserver tes modifications."; exit 1; }
install -m 644 ClipGo-VPS/pages_api.py "$dest/pages_api.py"
(cd "$dest" && CLIPGO_KEY=check "$dest/venv/bin/python" -IB -c 'import sys; sys.path.insert(0,"/opt/clipgo-vps"); import pages_api, partage, vidmoly, serveur')
install -m 755 ClipGo-VPS/clipgo-test /usr/local/bin/clipgo-lien
install -m 755 ClipGo-VPS/clipgo-test /usr/local/bin/clipgo-test
systemctl reset-failed clipgo.service || true
systemctl restart clipgo.service
if ! /usr/local/bin/clipgo-lien; then
  echo 'Nouvelle tentative avec le transport HTTP/2…'
  install -d -m 755 /etc/systemd/system/clipgo.service.d
  printf '[Service]\nEnvironment=CLIPGO_HTTP2=1\n' > /etc/systemd/system/clipgo.service.d/clipgo-transport.conf
  systemctl daemon-reload
  systemctl restart clipgo.service
  /usr/local/bin/clipgo-lien
fi
