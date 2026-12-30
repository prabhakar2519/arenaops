"""Local HTTP fixture, not a real Core database: validates actual BFF host signatures."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hashlib,hmac,time,json,base64
KEY=b'local-preview-integration-test-only-1234567890'
class Handler(BaseHTTPRequestHandler):
 def do_POST(self):
  if self.path!='/api/public/club/reservations':self.send_response(404);self.end_headers();return
  host=self.headers.get('X-Arena-Public-Host','');stamp=self.headers.get('X-Arena-Public-Time','');signature=self.headers.get('X-Arena-Public-Signature','')
  expected=hmac.new(KEY,(host+'\n'+stamp).encode(),hashlib.sha256).hexdigest()
  if not hmac.compare_digest(signature,expected) or host not in ('shradha.arenaops.in','speed.arenaops.in'):
   self.send_response(404);self.end_headers();return
  self.rfile.read(int(self.headers.get('Content-Length','0')))
  self.send_response(201);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(b'{"status":"PENDING","reference":"fixture-approval-reference"}')
 def do_GET(self):
  host=self.headers.get('X-Arena-Public-Host','');stamp=self.headers.get('X-Arena-Public-Time','');signature=self.headers.get('X-Arena-Public-Signature','')
  expected=hmac.new(KEY,(host+'\n'+stamp).encode(),hashlib.sha256).hexdigest()
  try: valid=abs(time.time()-int(stamp))<60 and hmac.compare_digest(signature,expected)
  except ValueError:valid=False
  slug=host.split('.')[0]
  if not valid or slug not in ('shradha','speed') or host!=slug+'.arenaops.in' or self.headers.get('Authorization') or self.headers.get('Cookie'):
   self.send_response(404);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(b'{"errorCode":"RESOURCE_NOT_FOUND"}');return
  if self.path=='/api/public/club/logo':
   self.send_response(200);self.send_header('Content-Type','image/png');self.end_headers();self.wfile.write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZyoAAAAASUVORK5CYII='));return
  if self.path!='/api/public/club':self.send_response(404);self.end_headers();return
  body={'name':'Shradha Club' if slug=='shradha' else 'Speed Club','logo':'/api/public/club/logo','cover':None,'sports':[{'name':'Snooker','code':'SNOOKER'}],'email':'public@example.test','phone':'+919876543210','address':'Test venue','timezone':'Asia/Kolkata','facilities':[{'id':1,'label':'E1','sport':'Snooker'}],'bookingsEnabled':True,'opensAt':'09:00:00','closesAt':'23:00:00','durations':[30,60,90]}
  self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(json.dumps(body).encode())
ThreadingHTTPServer(('127.0.0.1',7711),Handler).serve_forever()
