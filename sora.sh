#!/bin/bash
set -euo pipefail
umask 022
app=/opt/clipgo-vps
unit=/etc/systemd/system/clipgo.service.d/zzz-sora.conf
[[ $EUID = 0 && -f $app/domain.py && -f /etc/clipgo-domain.env && -f $app/.clipgo && -x $app/venv/bin/python ]] || { echo "ClipGo avec domaine et compte root requis."; exit 1; }
cd "$app"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cat > "$tmp/sora_vps.py" <<'PYTHON'
"""ClipGo Sora extension. Store completed episodes independently of ClipGo's temporary jobs."""
import json,os,re,secrets,shutil,sys,tempfile,threading,time,urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer
import domain
from domain import app,origin
from partage import bounds
from vidmoly import normalize

ROOT=Path(os.environ.get('STATE_DIRECTORY','/var/lib/clipgo-sora'))
uploads={}
guard=threading.RLock()
published=set()
expiry=0
catalog_lock=threading.Lock()

def visible(url):
    global published,expiry
    with catalog_lock:
        if time.monotonic()>expiry:
            try:
                with urllib.request.urlopen('https://anime.alibg.indevs.in/api',timeout=8) as r:
                    shows=json.load(r)
                published={e['url'] for item in shows for e in item['episodes']}
                expiry=time.monotonic()+15
            except Exception:return False
        return url in published

def load():
    for f in ROOT.glob('*.json'):
        try:
            if re.fullmatch('[0-9a-f]{48}',f.stem) and f.with_suffix('.mp4').is_file():
                uploads[f.stem]=json.loads(f.read_text())
        except (ValueError,OSError):pass

def worker(token,job,url,h):
    j=app.jobs[job]
    rec=uploads[token]
    target=ROOT/(token+'.mp4')
    partial=ROOT/(token+'.part')
    try:
        app.process(job,url,h)
        if j['state']!='ready':
            rec.update(info=j['info'],state='error')
            return
        src=Path(j['dir'])/'video.mp4'
        if shutil.disk_usage(ROOT).free<src.stat().st_size+1300000000:raise OSError()
        rec['info']='Enregistrement sur le VPS…'
        shutil.copyfile(src,partial)
        partial.replace(target)
        data=dict(title=rec['title'],label=rec['label'],time=rec['time'],state='ready',url=origin+'/sora/'+token+'.mp4',info='Vidéo enregistrée',size=target.stat().st_size)
        tmp=ROOT/(token+'.tmp')
        tmp.write_text(json.dumps(data))
        tmp.replace(ROOT/(token+'.json'))
        with guard:uploads[token]=data
    except Exception:
        partial.unlink(missing_ok=True)
        target.unlink(missing_ok=True)
        rec.update(state='error',info='Enregistrement impossible. Vérifie l’espace disponible sur le VPS.')
    finally:
        app.cleanup(job)

def status(k,r):
    data={key:value for key,value in r.items() if key!='job'}
    data['id']=k
    j=app.jobs.get(r.get('job'))
    if r['state']=='busy' and j and j['state']=='busy':data['info']=j['info']
    return data

class Site(domain.Web):
    def do_POST(self):
        if self.path!='/sora/import':return super().do_POST()
        if not self.valid() or not self.auth() or self.headers.get('Origin')!=origin or self.headers.get('Content-Type')!='application/json':return self.reply({},403)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<4096:raise ValueError()
            x=json.loads(self.rfile.read(n))
            url=normalize(x['link'].strip())
            h=int(x['height'])
            title=x['title'].strip()
            label=x['label'].strip()
            if h not in [360,720,1080] or not 0<len(title)<=100 or not 0<len(label)<=90:raise ValueError()
        except Exception:return self.reply({'error':'Vérifie le lien public Vidmoly et les informations de l’épisode.'},400)
        with guard:
            for k,r in uploads.items():
                if r['state']=='busy' and (title.casefold(),label)==(r['title'].casefold(),r['label']):return self.reply(status(k,r))
            if not app.slots.acquire(False):return self.reply({'error':'Trois conversions en cours. Réessaie plus tard.'},429)
            job=secrets.token_hex(12)
            token=secrets.token_hex(24)
            try:
                app.jobs[job]=dict(state='busy',info='En attente…',dir=tempfile.mkdtemp(),ext='mp4')
                uploads[token]=dict(title=title,label=label,state='busy',job=job,time=time.time(),info='Préparation…')
                threading.Thread(target=worker,args=(token,job,url,h),daemon=True).start()
            except Exception:
                app.slots.release()
                app.cleanup(job)
                uploads.pop(token,None)
                return self.reply({'error':'Impossible de démarrer le téléchargement.'},503)
            return self.reply(status(token,uploads[token]))

    def do_GET(self):
        if not self.path.startswith('/sora/'):return super().do_GET()
        if not self.valid():return self.reply({},403)
        m=re.fullmatch(r'/sora/([a-f0-9]{48})\.mp4',self.path)
        if m:return self.media(m[1])
        if not self.auth():return self.reply({},403)
        with guard:
            if self.path=='/sora/imports':
                return self.reply({'version':1,'items':[status(k,r) for k,r in sorted(uploads.items(),key=lambda it:-it[1]['time'])]})
            m=re.fullmatch('/sora/status/([a-f0-9]{48})',self.path)
            if m and m[1] in uploads:return self.reply(status(m[1],uploads[m[1]]))
        return self.reply({},404)
    def do_HEAD(self):
        if self.path.startswith('/sora/'):return self.do_GET()
        return super().do_HEAD()
    def media(self,k):
        rec=uploads.get(k)
        if not rec or rec['state']!='ready' or not(self.auth() or visible(rec['url'])):return self.reply({},404)
        try:f=(ROOT/(k+'.mp4')).open('rb')
        except OSError:return self.reply({},404)
        with f:
            size=os.fstat(f.fileno()).st_size
            header=self.headers.get('Range')
            try:a,b=bounds(header,size)
            except ValueError:
                self.send_response(416)
                self.send_header('Content-Range','bytes */'+str(size))
                self.end_headers()
                return
            self.send_response(206 if header else 200)
            self.send_header('Content-Type','video/mp4')
            self.send_header('Accept-Ranges','bytes')
            if header:self.send_header('Content-Range',f'bytes {a}-{b}/{size}')
            left=b-a+1
            self.send_header('Content-Length',str(left))
            self.end_headers()
            if self.command=='HEAD':return
            f.seek(a)
            try:
                while left:
                    data=f.read(min(131072,left))
                    if not data:break
                    self.wfile.write(data)
                    left-=len(data)
            except (ConnectionError,TimeoutError):pass

if __name__=='__main__':
    load()
    app.sharing=domain.Links()
    sys.addaudithook(app.guard)
    with ThreadingHTTPServer(('127.0.0.1',19876),Site) as s:
        s.shares=app.sharing.shares
        s.serve_forever()

PYTHON
cat > "$tmp/conf" <<'UNIT'
[Service]
StateDirectory=clipgo-sora
StateDirectoryMode=0700
ExecStart=
ExecStart=/opt/clipgo-vps/venv/bin/python -u /opt/clipgo-vps/sora_vps.py
UNIT
CLIPGO_DOMAIN=clipgo.alibg.indevs.in CLIPGO_KEY=test CLIPGO_ADMIN=$(printf '%048d' 0) "$app/venv/bin/python" -IB -c 'import sys;sys.path[:0]=[sys.argv[1],"/opt/clipgo-vps"];import sora_vps as s;assert s.app.process and s.app.cleanup and s.domain.Links()' "$tmp"
if [[ -f "$unit" ]];then cp "$unit" "$tmp/oldconf";fi
if [[ -f sora_vps.py ]];then cp sora_vps.py "$tmp/old";fi
install -m644 "$tmp/sora_vps.py" sora_vps.py
install -m644 "$tmp/conf" "$unit"
ok=0
if systemctl daemon-reload && systemctl restart clipgo.service; then
 for i in {1..15}; do
  if python3 - <<'CHECK'
from pathlib import Path
import http.client,json,sys
try:
 key=dict(x.split('=',1) for x in Path('/etc/clipgo-domain.env').read_text().splitlines())['CLIPGO_ADMIN']
 c=http.client.HTTPConnection('127.0.0.1',19876,timeout=3)
 c.request('GET','/sora/imports',headers={'Host':'clipgo.alibg.indevs.in','X-Forwarded-Proto':'https','Cookie':'__Host-clipgo='+key})
 r=c.getresponse()
 sys.exit(0 if r.status==200 and json.load(r)['version']==1 else 1)
except Exception:sys.exit(1)
CHECK
  then ok=1;break;fi
  sleep 1
 done
fi
if [[ $ok != 1 ]];then
 if [[ -e "$tmp/old" ]];then cp "$tmp/old" sora_vps.py;else rm -f sora_vps.py;fi
 if [[ -e "$tmp/oldconf" ]];then cp "$tmp/oldconf" "$unit";else rm -f "$unit";fi
 systemctl daemon-reload
 systemctl restart clipgo.service
 echo "Échec du contrôle local. Configuration précédente restaurée."
 exit 1
fi
echo "Import Sora actif sur le VPS."
echo "https://clipgo.alibg.indevs.in/admin"
