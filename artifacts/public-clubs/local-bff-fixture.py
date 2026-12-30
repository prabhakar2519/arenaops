"""Synthetic upstream for local Caddy routing/browser checks, not a real BFF test."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  host=self.headers.get('Host','').split(':')[0]
  if self.path!='/public/club' or host not in ('speed.arenaops.test','shradha.arenaops.test'):
   self.send_response(404);self.end_headers();return
  # Edge must remove caller-supplied internal assertions.
  if self.headers.get('X-Arena-Public-Signature'):
   self.send_response(500);self.end_headers();return
  body={'name':'Speed Club' if host.startswith('speed.') else 'Shradha Club','logo':None,'cover':None,'sports':[{'name':'Snooker','code':'SNOOKER'}],'email':'club@example.test','phone':'+919876543210','address':'Test venue, India','timezone':'Asia/Kolkata','facilities':[{'id':1,'label':'E1','sport':'Snooker'}],'bookingsEnabled':True,'opensAt':'09:00:00','closesAt':'23:00:00','durations':[30,60,90]}
  self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(json.dumps(body).encode())
ThreadingHTTPServer(('127.0.0.1',7708),Handler).serve_forever()
