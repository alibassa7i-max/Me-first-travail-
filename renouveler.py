import http.client, ipaddress, json, pathlib, re, socket, ssl, subprocess, sys, time
path=pathlib.Path('/run/clipgo-pages/lien')
origin='https://alibassa7i-max.github.io'
pattern=re.compile(re.escape(origin)+r'/Me-first-travail-/(?:[?]v=3)?#app=([a-z0-9-]{1,63})[.]([a-f0-9]{48})')
def public_addresses(host):
    # Only the public DNS name goes to the resolver.
    addresses=[]
    status=[]
    for family in ('A','AAAA'):
        c=http.client.HTTPSConnection('cloudflare-dns.com',timeout=4)
        try:
            c.request('GET','/dns-query?name='+host+'&type='+family,headers={'Accept':'application/dns-json'})
            r=c.getresponse()
            if r.status!=200:
                status.append('HTTP '+str(r.status))
                continue
            data=json.loads(r.read(65536))
            status.append(family+'='+str(data.get('Status')))
            for a in data.get('Answer',[]):
                if a.get('type') not in (1,28): continue
                ip=ipaddress.ip_address(a['data'])
                if ip.is_global and not ip.is_multicast: addresses.append(str(ip))
            if addresses: break
        except (OSError,ValueError,http.client.HTTPException) as e:status.append(type(e).__name__)
        finally:c.close()
    return addresses,','.join(status)

class HTTPS(http.client.HTTPSConnection):
    def __init__(self,host,ip):
        super().__init__(host,timeout=5,context=ssl.create_default_context())
        self.ip=ip
    def connect(self):
        # Preserve HTTPS SNI, Host and certificate checks for the tunnel hostname.
        raw=socket.create_connection((self.ip,443),self.timeout)
        self.sock=self._context.wrap_socket(raw,server_hostname=self.host)

def check_api(host,key,ip):
    c=HTTPS(host,ip)
    try:
        for verb,endpoint in [('GET','links'),('OPTIONS','start')]:
            headers={'Origin':origin,'Cache-Control':'no-cache'}
            if verb=='OPTIONS':
                headers.update({'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'})
            c.request(verb,'/'+key+'/'+endpoint,headers=headers)
            r=c.getresponse()
            if r.status not in (200,204): return verb+' HTTP '+str(r.status)
            if r.getheader('Access-Control-Allow-Origin')!=origin:return 'origine GitHub refusée'
            data=r.read(1000000)
            if verb=='GET' and not isinstance(json.loads(data).get('links'),list):return 'réponse ClipGo invalide'
            if verb=='OPTIONS' and ('POST' not in r.getheader('Access-Control-Allow-Methods','') or 'content-type' not in r.getheader('Access-Control-Allow-Headers','').lower()):return 'prévalidation refusée'
        return 'OK'
    except (OSError,ValueError,AttributeError,http.client.HTTPException) as e:return type(e).__name__
    finally:c.close()

import os, signal

def read_link():
    try: u=path.read_text().strip()
    except FileNotFoundError: return ''
    if not pattern.fullmatch(u):raise SystemExit('Format de lien inattendu. Aucune modification.')
    return u

def main_pid():
    p=subprocess.check_output(['systemctl','show','clipgo.service','-p','MainPID','--value'],text=True).strip()
    if not p.isdigit() or int(p)<2:raise SystemExit('Service ClipGo inactif.')
    return p

def valid_local(port,key):
    c=http.client.HTTPConnection('127.0.0.1',port,timeout=3)
    try:
        c.request('GET','/'+key+'/links',headers={'Origin':origin})
        r=c.getresponse()
        return r.status==200 and r.getheader('Access-Control-Allow-Origin')==origin and isinstance(json.loads(r.read(1000000)).get('links'),list)
    except (OSError,ValueError,AttributeError,http.client.HTTPException): return False
    finally:c.close()

def renew(url):
    parent=main_pid()
    children=subprocess.run(['ps','--ppid',parent,'-o','pid='],capture_output=True,text=True).stdout.split()
    key=pattern.fullmatch(url)[2]
    for pid in children:
        try: fd=os.pidfd_open(int(pid))
        except ProcessLookupError:continue
        try:
            proc=pathlib.Path('/proc')/pid
            if (proc/'exe').resolve().name!='cloudflared':continue
            args=(proc/'cmdline').read_bytes().decode().rstrip('\0').split('\0')
            if args[1:-1] not in (['tunnel','--no-autoupdate','--url'],['tunnel','--no-autoupdate','--protocol','http2','--url']):continue
            m=re.fullmatch(r'http://127\.0\.0\.1:([0-9]{1,5})',args[-1])
            if not m or not valid_local(int(m[1]),key):continue
            if read_link()!=url or main_pid()!=parent:return
            print('API locale vérifiée. Renouvellement du tunnel de gestion…',flush=True)
            signal.pidfd_send_signal(fd,signal.SIGTERM)
            return
        except (FileNotFoundError,ProcessLookupError):continue
        finally:os.close(fd)
    if read_link()==url:raise SystemExit('Impossible de confirmer le tunnel de gestion. Aucun processus arrêté.')

def verify(url):
    m=pattern.fullmatch(url)
    host=m[1]+'.trycloudflare.com'
    try: ips=list(dict.fromkeys(a[4][0] for a in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)))
    except socket.gaierror: ips=[]
    ips=[i for i in ips if ipaddress.ip_address(i).is_global and not ipaddress.ip_address(i).is_multicast]
    detail='DNS du VPS disponible'
    if not ips:
        ips,detail=public_addresses(host)
        if not ips and detail=='A=3,AAAA=3':return 'NXDOMAIN'
    result='DNS — '+detail
    for addr in ips[:2]:
        result=check_api(host,m[2],addr)
        if result=='OK':break
    return result

def main():
    main_pid()
    old=''
    for attempt in range(3):
        end=time.monotonic()+65
        while time.monotonic()<end:
            url=read_link()
            if url and url!=old:break
            time.sleep(2)
        else:raise SystemExit('Cloudflare n’a pas fourni de nouvelle adresse dans le délai prévu.')
        if attempt:time.sleep(10)
        last=''
        for i in range(6 if attempt else 2):
            result=verify(url)
            if read_link()!=url:break
            if result!=last: print('Vérification du tunnel — '+result,flush=True)
            last=result
            if result=='OK':
                print('Lien GitHub Pages privé à ouvrir dans Chrome. Ne le partage pas.')
                print(url)
                return
            if i+1<(6 if attempt else 2):time.sleep(6)
        if read_link()!=url:
            old=url
            continue
        if result!='NXDOMAIN' or attempt==2:break
        old=url
        renew(url)
    raise SystemExit('Tunnel non confirmé. Garde les lignes « Vérification du tunnel » pour le diagnostic.')

if __name__=='__main__': main()
