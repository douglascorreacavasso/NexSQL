import pathlib,sys,tempfile,threading,http.client,json
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
import servidor as s
from http.server import ThreadingHTTPServer
with tempfile.TemporaryDirectory() as td:
 s.DATA=pathlib.Path(td);srv=ThreadingHTTPServer(('127.0.0.1',0),s.Handler);t=threading.Thread(target=srv.serve_forever,daemon=True);t.start()
 def request(route,p,token,origin=None):
  c=http.client.HTTPConnection('127.0.0.1',srv.server_port,timeout=15);h={'X-SQLP-Token':token,'Content-Type':'application/json'}
  if origin:h['Origin']=origin
  c.request('POST',route,json.dumps(p),h);r=c.getresponse();data=json.loads(r.read());c.close();return r.status,data
 try:
  route='/api/investigation/security';assert request(route,{'action':'status'},'bad')[0]==403;assert request(route,{'action':'status'},s.TOKEN,'https://example.org')[0]==403;assert request(route,{'action':'status'},s.TOKEN)[0]==200
  pw='Senha teste via HTTP 025';assert request(route,{'action':'enable','confirm':'ATIVAR COFRE','password':pw,'repeat':pw},s.TOKEN)[0]==200;assert request('/api/investigation/memory',{'action':'scopes'},s.TOKEN)[0]==200;assert request(route,{'action':'lock'},s.TOKEN)[0]==200;assert request('/api/investigation/memory',{'action':'scopes'},s.TOKEN)[0]==400
  print('HTTP local: 7 verificações de sessão, origem, ativação e bloqueio OK.')
 finally:srv.shutdown();srv.server_close();t.join(timeout=5)
