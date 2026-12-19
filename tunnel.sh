#!/bin/bash
set -euo pipefail
umask 077
export DOMAIN=clipgo.alibg.indevs.in
app=/opt/clipgo-vps
[[ $EUID = 0 && -f $app/.clipgo && -x $app/venv/bin/python && -f $app/serveur.py && -f $app/partage.py ]] || { echo "Installation ClipGo existante et accès root requis."; exit 1; }
cf=$(command -v cloudflared) || { echo "cloudflared absent."; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
cat > domain.py <<'PYTHON'
import os, secrets, sys, time, re
from http.server import ThreadingHTTPServer
import serveur as app
from partage import Player, Sharing

host=os.environ['CLIPGO_DOMAIN']
origin='https://'+host
key=os.environ['CLIPGO_ADMIN']
assert re.fullmatch('[a-f0-9]{48}',key)
class Links(Sharing):
    def connect(self): pass
    def close(self): pass
    def listing(self):
        with self.lock:
            return [dict(key=x['key'],title=x['title'],expires=x['expires'],url=origin+'/v/'+t+'/') for t,x in self.shares.items() if x['expires']>time.time()]

gate="""<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClipGo · Accès privé</title>
<style>body{display:grid;place-items:center;min-height:96vh;font:18px system-ui;color:#1b2028;background:#fffaef}main{max-width:380px;padding:2rem;background:white;border:3px solid;border-radius:22px;box-shadow:7px 7px}b{background:#ffde78;padding:5px 12px;border-radius:10px}</style>
<main><b>ClipGo</b><h1>Accès privé</h1><p>Ouvre ton lien privé pour connecter cet appareil.</p></main>
<script>const k=location.hash.slice(1);if(/^[a-f0-9]{48}$/.test(k)){history.replaceState(null,'','/');fetch('/session',{method:'POST',headers:{Authorization:'Bearer '+k}}).then(r=>{if(r.ok)location.reload();else document.querySelector('p').textContent='Lien invalide.'})}</script></html>"""
class Web(app.Site,Player):
    timeout=30
    def end_headers(self):
        self.send_header('Cache-Control','private, no-store, no-transform')
        self.send_header('X-Robots-Tag','noindex, nofollow')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY')
        app.http.BaseHTTPRequestHandler.end_headers(self)
    def valid(self):
        return self.headers.get('Host')==host and self.headers.get('X-Forwarded-Proto')=='https'
    def auth(self):
        return any(secrets.compare_digest(x.strip().encode(),('__Host-clipgo='+key).encode()) for x in self.headers.get('Cookie','').split(';'))
    def do_GET(self):
        if not self.valid():return self.reply({},403)
        if self.path.startswith('/v/'):return Player.do_GET(self)
        if not self.auth():return self.reply(gate.encode()) if self.path=='/' else self.reply({},403)
        self.path=app.prefix+self.path[1:]
        app.Site.do_GET(self)
    def do_HEAD(self):
        if self.valid() and self.path.startswith('/v/'):return Player.do_GET(self)
        self.send_error(404)
    def do_POST(self):
        if not self.valid() or self.headers.get('Origin')!=origin:return self.reply({},403)
        if self.path=='/session' and secrets.compare_digest(self.headers.get('Authorization','').encode(),('Bearer '+key).encode()):
            self.send_response(204)
            self.send_header('Set-Cookie','__Host-clipgo='+key+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000')
            self.end_headers()
            return
        if not self.auth():return self.reply({},403)
        self.path=app.prefix+self.path[1:]
        app.Site.do_POST(self)

if __name__=='__main__':
    app.sharing=Links()
    sys.addaudithook(app.guard)
    with ThreadingHTTPServer(('127.0.0.1',19876),Web) as server:
        server.shares=app.sharing.shares
        server.serve_forever()

PYTHON
install -m 644 domain.py "$app/domain.py"
(cd "$app" && CLIPGO_KEY=test CLIPGO_DOMAIN=localhost CLIPGO_ADMIN=$(printf '%048d' 0) "$app/venv/bin/python" -IB -c 'import sys; sys.path.insert(0,"/opt/clipgo-vps"); import domain')
test -c /dev/tty
python3 - <<'PY'
import getpass,base64,json,re,secrets,pathlib,os
p=pathlib.Path('/etc/clipgo-tunnel.token')
if not p.exists():
 with open('/dev/tty','r') as tty:
  if not tty.isatty():raise SystemExit('Terminal interactif requis.')
 raw=getpass.getpass('Colle la commande Cloudflare de clipgo-alibg ou son jeton (saisie masquée), puis Entrée : ')
 for token in re.findall(r'eyJ[A-Za-z0-9_+/=-]{70,}',raw):
  try:
   obj=json.loads(base64.urlsafe_b64decode(token+'==='))
   if obj['t']=='b74dcb86-47fe-4640-bf27-daf003c44eb3' and obj['s']:break
  except Exception:pass
 else:raise SystemExit('Jeton non reconnu. Copie la commande Linux du tunnel clipgo-alibg.')
 with p.open('x') as f:f.write(token)
env=pathlib.Path('/etc/clipgo-domain.env')
if env.exists() and 'CLIPGO_DOMAIN='+os.environ['DOMAIN'] not in env.read_text().splitlines():raise SystemExit('Autre domaine déjà configuré.')
if not env.exists():
 with env.open('x') as f:f.write('CLIPGO_DOMAIN='+os.environ['DOMAIN']+'\nCLIPGO_ADMIN='+secrets.token_hex(24)+'\n')
PY
chmod 600 /etc/clipgo-domain.env /etc/clipgo-tunnel.token
cat > tunnel.service <<EOF
[Unit]
Description=ClipGo Cloudflare
After=network-online.target clipgo.service
Wants=network-online.target
[Service]
DynamicUser=yes
LoadCredential=tunnel:/etc/clipgo-tunnel.token
ExecStart=$cf tunnel --no-autoupdate run --token-file %d/tunnel
Restart=always
RestartSec=5
NoNewPrivileges=yes
ProtectHome=yes
ProtectSystem=strict
PrivateTmp=yes
[Install]
WantedBy=multi-user.target
EOF
cat > override.conf <<'EOF'
[Service]
EnvironmentFile=/etc/clipgo-domain.env
ExecStart=
ExecStart=/opt/clipgo-vps/venv/bin/python -u /opt/clipgo-vps/domain.py
EOF
cat > lien <<'EOF'
#!/bin/bash
set -eu
source /etc/clipgo-domain.env
echo "Lien privé à garder pour toi"
printf 'https://%s/#%s\n' "$CLIPGO_DOMAIN" "$CLIPGO_ADMIN"
EOF
install -d -m755 /etc/systemd/system/clipgo.service.d
override=/etc/systemd/system/clipgo.service.d/zz-domain.conf
if [[ -f $override ]]; then cp "$override" old; fi
install -m644 override.conf "$override"
install -m644 tunnel.service /etc/systemd/system/clipgo-tunnel.service
systemctl daemon-reload
systemctl enable clipgo.service
systemctl restart clipgo.service
ok=0
for i in {1..10}; do
 if curl -fsS --max-time 3 -H "Host: $DOMAIN" -H 'X-Forwarded-Proto: https' http://127.0.0.1:19876/ 2>/dev/null | grep -q 'ClipGo · Accès privé'; then ok=1; break; fi
 sleep 1
done
if [[ $ok != 1 ]]; then
 if [[ -f old ]]; then cp old "$override"; else rm -f "$override"; fi
 systemctl daemon-reload
 systemctl restart clipgo.service
 echo "Échec local, configuration précédente restaurée."
 exit 1
fi
install -m755 lien /usr/local/bin/clipgo-lien
install -m755 lien /usr/local/bin/clipgo-test
systemctl enable clipgo-tunnel.service
systemctl restart clipgo-tunnel.service
echo 'Vérification HTTPS du domaine…'
for i in {1..15}; do
 if curl -fsS --max-time 5 "https://$DOMAIN/" 2>/dev/null | grep -q 'ClipGo · Accès privé'; then
 echo 'ClipGo répond en HTTPS.'
 /usr/local/bin/clipgo-lien
 exit 0
 fi
 sleep 3
done
echo 'ClipGo local prêt, accès public non confirmé. Vérifie le tunnel clipgo-alibg et le DNS.'
echo 'Pour retrouver le lien privé après activation, tape clipgo-lien.'
exit 1
