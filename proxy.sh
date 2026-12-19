#!/bin/bash
set -euo pipefail
umask 022
host=clipgo.alibg.indevs.in
conf=/etc/nginx/conf.d/clipgo-proxy.conf
web=/var/www/clipgo-check
die(){ echo "$1" >&2; exit 1; }
[[ $EUID == 0 && ${1:-} == --agree-tos ]] || die "Root et accord Let's Encrypt requis."
ip -o -4 addr show | awk '{print $4}' | cut -d/ -f1 | grep -Fxq "${2:?IPv4 manquante}" || die 'IPv4 différente, vérifie le VPS.'
check(){ curl -fsS --max-time 6 "$@" | grep -q 'ClipGo · Accès privé'; }
check -H "Host: $host" -H 'X-Forwarded-Proto: https' http://127.0.0.1:19876/ || die 'ClipGo local indisponible.'
if [[ ! -f $conf ]]; then
 if ss -Hltn '( sport = :80 or sport = :443 )' | grep -q . && ! systemctl is-active -q nginx; then die 'Autre serveur web actif, arrêt.'; fi
 if [[ -d /etc/nginx ]] && grep -rFsq "$host" /etc/nginx; then die 'Nom déjà configuré dans Nginx.'; fi
else
 grep -qxF '# ClipGo proxy v1' "$conf" || die 'Configuration existante protégée.'
fi
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends nginx certbot ca-certificates openssl
install -d -m755 "$web/.well-known/acme-challenge" /etc/nginx/conf.d
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
apply_config(){
 rm -f "$tmp/backup"
 if [[ -f $conf ]]; then cp "$conf" "$tmp/backup"; fi
 install -m644 "$tmp/site" "$conf"
 if ! nginx -t || ! systemctl enable --now nginx || ! systemctl reload nginx; then
  if [[ -f $tmp/backup ]]; then cp "$tmp/backup" "$conf"; else rm -f "$conf"; fi
  die 'Erreur Nginx, configuration précédente restaurée.'
 fi
}
cat > "$tmp/site" <<'HTTP'
# ClipGo proxy v1
server {
 listen 80;
 server_name clipgo.alibg.indevs.in;
 access_log off;
 location ^~ /.well-known/acme-challenge/ { root /var/www/clipgo-check; }
 location / { return 301 https://clipgo.alibg.indevs.in$request_uri; }
}
HTTP
if [[ ! -s $conf ]]; then apply_config; else systemctl enable --now nginx; fi
echo 'Vérification du port 80 via Cloudflare…'
id=$(openssl rand -hex 16)
file="$web/.well-known/acme-challenge/$id"
printf '%s' "$id" > "$file"
ok=0
for i in {1..4}; do
 if [[ $(curl -fsS --max-time 12 "http://$host/.well-known/acme-challenge/$id" || true) == "$id" ]]; then ok=1; break; fi
 sleep 3
done
rm -f "$file"
[[ $ok == 1 ]] || die 'Échec HTTP via Cloudflare. Vérifie le port TCP 80 entrant chez ton hébergeur.'
certbot certonly --non-interactive --agree-tos --register-unsafely-without-email --keep-until-expiring --webroot -w "$web" --cert-name clipgo-domain -d "$host"
cat >> "$tmp/site" <<'TLS'
server {
 listen 443 ssl;
 server_name clipgo.alibg.indevs.in;
 ssl_certificate /etc/letsencrypt/live/clipgo-domain/fullchain.pem;
 ssl_certificate_key /etc/letsencrypt/live/clipgo-domain/privkey.pem;
 ssl_protocols TLSv1.2 TLSv1.3;
 access_log off;
 if ($host != clipgo.alibg.indevs.in) { return 404; }
 location / {
  client_max_body_size 4k;
  proxy_buffering off;
  proxy_read_timeout 120s;
  proxy_set_header Host clipgo.alibg.indevs.in;
  proxy_set_header X-Forwarded-Proto https;
  proxy_pass http://127.0.0.1:19876;
 }
}
TLS
apply_config
install -d -m755 /etc/letsencrypt/renewal-hooks/deploy
printf '%s\n' '#!/bin/sh' '/usr/sbin/nginx -t && /usr/bin/systemctl reload nginx' > "$tmp/hook"
install -m755 "$tmp/hook" /etc/letsencrypt/renewal-hooks/deploy/clipgo-reload
systemctl enable --now certbot.timer
check --noproxy '*' --resolve "$host:443:127.0.0.1" "https://$host/" || die 'Erreur HTTPS locale.'
for i in {1..5}; do
 if check "https://$host/"; then
  systemctl disable --now clipgo-tunnel.service || true
  echo 'HTTPS vérifié via Cloudflare.'
  /usr/local/bin/clipgo-lien
  exit 0
 fi
 sleep 3
done
die 'HTTPS local valide. Vérifie le port TCP 443 entrant chez ton hébergeur.'
