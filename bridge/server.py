import os, time, signal, shutil, json, hmac, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

def metrics():
    with open('/proc/meminfo') as f:
        mem = {a: int(b.split()[0]) for a,b in (s.split(':',1) for s in f)}
    disk = shutil.disk_usage('/')
    return dict(cpu=round(os.getloadavg()[0],2), cores=os.cpu_count(),
                ram=round(100*(1-mem['MemAvailable']/mem['MemTotal'])),
                disk=round(100*disk.used/disk.total), left=max(0,int(end-time.monotonic())))

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.headers.get('Host') != '127.0.0.1:18765':
            return self.send_error(403)
        if self.path == '/':
            return self.reply('text/html; charset=utf-8',page)
        if not hmac.compare_digest(self.headers.get('Authorization',''), 'Bearer '+token):
            return self.send_error(403)
        if self.path == '/metrics':
            return self.reply('application/json',json.dumps(metrics()).encode())
        self.send_error(404)
    def do_POST(self):
        if self.path != '/stop' or self.headers.get('Host') != '127.0.0.1:18765' or not hmac.compare_digest(self.headers.get('Authorization',''), 'Bearer '+token):
            return self.send_error(403)
        self.reply('text/plain',b'OK')
        self.server.shutdown()
    def reply(self,kind,data):
        self.send_response(200)
        self.send_header('Content-Type',kind)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

def run(key,html):
    global token,page,end
    token,page,end=key,html,time.monotonic()+3600
    signal.alarm(3600)
    with ThreadingHTTPServer(('127.0.0.1',18765),Handler) as srv:
        print('Nexus Bridge ready',flush=True)
        srv.serve_forever()
