"""Fluxo Chromium inline, bridge para backend Python e download real. HTTP local via teste separado."""
import sys,pathlib,tempfile,threading,shutil,os,re
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright,expect
import servidor,cofre
from http.server import ThreadingHTTPServer
with tempfile.TemporaryDirectory() as td,sync_playwright() as w:
 servidor.DATA=pathlib.Path(td);servidor.GRAPH=servidor.DATA/'aprendizado.sqlite'
 server=ThreadingHTTPServer(('127.0.0.1',0),servidor.Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900});page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));url=f'http://127.0.0.1:{server.server_port}/'
 try:
  root=pathlib.Path(__file__).resolve().parents[1]/'web';html=(root/'index.html').read_text(encoding='utf-8');html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html);html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
  def backend(source,route,data):
   try:return {'ok':True,'data':servidor.dispatch(route,data)}
   except Exception as e:return {'ok':False,'data':{'error':str(e)}}
  page.expose_binding('testBackend',backend);html=html.replace('<head>','<head><script>window.fetch=async (url,opt)=>{if(url==="/api/token")return {ok:true,json:async()=>({token:"test"})};const r=await testBackend(url,JSON.parse(opt.body));return {ok:r.ok,json:async()=>r.data};};</script>');page.set_content(html)
  page.locator('[data-aba=cofre]').click();r=page.locator('#tela-cofre');expect(r.locator('#cfStatus')).to_contain_text('SQLite aberto');r.locator('#cfPass').fill('Senha sintética forte 2026!');r.locator('#cfRepeat').fill('Senha sintética forte 2026!');r.locator('#cfConfirm').fill('ATIVAR COFRE');r.get_by_role('button',name='Ativar cofre').click();expect(r.locator('#cfStatus')).to_contain_text('protegido e desbloqueado');
  with page.expect_download() as d:r.get_by_role('button',name='Exportar backup criptografado').click()
  assert pathlib.Path(d.value.path()).read_bytes().startswith(cofre.MAGIC)
  r.get_by_role('button',name='Consultar últimas alterações').click();expect(r.locator('#cfAudit')).to_contain_text('enable');r.locator('#cfMatrix').fill('[ ["NOME"], ["CANARIO"], ["CANARIO"] ]');
  with page.expect_download() as d:r.get_by_role('button',name='Exportar matriz pseudonimizada').click()
  import json;z=json.loads(pathlib.Path(d.value.path()).read_text());assert z[1]==z[2] and 'CANARIO' not in str(z)
  r.get_by_role('button',name='Bloquear e recarregar').click();page.wait_for_timeout(500);assert not cofre.operate(servidor.DATA/'investigacoes.sqlite',{'action':'status'})['unlocked'];page.set_content(html);page.locator('[data-aba=cofre]').click();r=page.locator('#tela-cofre');expect(r.locator('#cfStatus')).to_contain_text('protegido e bloqueado');r.locator('#cfPass').fill('Senha sintética forte 2026!');r.get_by_role('button',name='Desbloquear').click();expect(r.locator('#cfStatus')).to_contain_text('protegido e desbloqueado');assert not errors,errors
  print('Chromium inline/bridge: ativação, backup binário, auditoria, pseudonimização, bloqueio e desbloqueio OK.')
 finally:b.close();server.shutdown();server.server_close();thread.join(timeout=5)
