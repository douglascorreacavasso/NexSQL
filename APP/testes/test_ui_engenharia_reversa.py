"""Teste opcional de interface Chromium com assets inline e dispatch local (sem HTTP)."""
import sys, pathlib, tempfile, threading, shutil, os, re
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright,expect
import servidor
from http.server import ThreadingHTTPServer
with tempfile.TemporaryDirectory() as td, sync_playwright() as w:
 servidor.DATA=pathlib.Path(td); servidor.GRAPH=servidor.DATA/'aprendizado.sqlite'
 server=ThreadingHTTPServer(('127.0.0.1',0),servidor.Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']); page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.set_default_timeout(5000);page.on('pageerror',lambda e:errors.append(str(e)));url=f'http://127.0.0.1:{server.server_port}/';root=pathlib.Path(__file__).resolve().parents[1]/'web';html=(root/'index.html').read_text(encoding='utf-8');html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html);html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
 def backend(source,route,data):
  try:return {'ok':True,'data':servidor.dispatch(route,data)}
  except Exception as e:return {'ok':False,'data':{'error':str(e)}}
 page.expose_binding('testBackend',backend);html=html.replace('<head>','<head><script>window.fetch=async (url,opt)=>{if(url==="/api/token")return {ok:true,json:async()=>({token:"test"})};const r=await testBackend(url,JSON.parse(opt.body));return {ok:r.ok,json:async()=>r.data};};</script>');page.set_content(html)
 def go():
  page.locator('[data-aba=investigacao_dinamica]').click();return page.locator('#tela-investigacao_dinamica')
 def scope(r,c,a):
  page.wait_for_timeout(150);r.locator('#idCliente').fill(c);r.locator('#idAmbiente').fill(a);r.get_by_role('button',name='Abrir contexto').click();expect(r.locator('#idStatus')).to_contain_text('Contexto ativo')
 try:
  from test_engenharia_reversa import C,K,H
  r=go();scope(r,'Cliente X','Produção');r.get_by_role('button',name='Engenharia reversa').click();expect(r.locator('#idCatalog')).to_contain_text('catálogo do contexto');r.get_by_role('button',name='Gerar consultas de metadados').click();expect(r.locator('#idCatalog')).to_contain_text('sys.tables');r.locator('#idMetaCols').fill(C);r.locator('#idMetaKeys').fill(K);r.get_by_role('button',name='Pré-visualizar catálogo').click();expect(r.locator('#idMetaOut')).to_contain_text('4 tabelas');r.locator('#idMetaConsent').check();r.get_by_role('button',name='Gravar catálogo',exact=True).click();expect(r.locator('#idMetaOut')).to_contain_text('Catálogo v1 gravado');r.get_by_role('button',name='Mapa relacional',exact=True).click();expect(r.locator('#idCatalog')).to_contain_text('FK declarada no catálogo importado');r.locator('#idGraphFrom').select_option('dbo.Folha');r.locator('#idGraphTo').select_option('dbo.Pessoa');r.get_by_role('button',name='Descobrir caminhos').click();expect(r.locator('#idGraphPaths')).to_contain_text('dbo.Folha → dbo.Pessoa');page.set_content('<html></html>');page.set_content(html);r=go();scope(r,'Cliente X','Produção');r.get_by_role('button',name='Engenharia reversa').click();expect(r.locator('#idMetaOut')).to_contain_text('Catálogo atual v1');r.locator('#idMetaCols').fill(C);r.locator('#idMetaKeys').fill(H);r.locator('#idMetaConsent').check();r.get_by_role('button',name='Gravar catálogo',exact=True).click();expect(r.locator('#idMetaOut')).to_contain_text('Catálogo v2 gravado');r.get_by_role('button',name='Revisão 1',exact=False).click();expect(r.locator('#idMetaOut')).to_contain_text('Histórico v1');assert not errors,errors
  print('Interface: importação, prévia, persistência, caminho FK, atualização e histórico OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
