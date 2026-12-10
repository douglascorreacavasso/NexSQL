"""Teste opcional de interface Chromium com assets inline e dispatch local (sem HTTP)."""
import sys, pathlib, tempfile, threading, shutil, os, re
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright,expect
import servidor
from http.server import ThreadingHTTPServer
with tempfile.TemporaryDirectory() as td, sync_playwright() as w:
 servidor.DATA=pathlib.Path(td); servidor.GRAPH=servidor.DATA/'aprendizado.sqlite'
 server=ThreadingHTTPServer(('127.0.0.1',0),servidor.Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']); page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));url=f'http://127.0.0.1:{server.server_port}/';root=pathlib.Path(__file__).resolve().parents[1]/'web';html=(root/'index.html').read_text(encoding='utf-8');html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html);html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
 def backend(source,route,data):
  try:return {'ok':True,'data':servidor.dispatch(route,data)}
  except Exception as e:return {'ok':False,'data':{'error':str(e)}}
 page.expose_binding('testBackend',backend);html=html.replace('<head>','<head><script>window.fetch=async (url,opt)=>{if(url==="/api/token")return {ok:true,json:async()=>({token:"test"})};const r=await testBackend(url,JSON.parse(opt.body));return {ok:r.ok,json:async()=>r.data};};</script>');page.set_content(html)
 try:
  page.locator('[data-aba=glossario]').click();r=page.locator('#tela-glossario')
  for k,v in {'glCliente':'X','glAmbiente':'PROD','glData':'2026-01-01','glTerm':'unidade de trabalho','glTable':'M4SCO_H_HR_WUNIT','glCol':'SCO_ID_WORK_UNIT'}.items():r.locator('#'+k).fill(v)
  r.get_by_role('button',name='Consultar histórico do vínculo').click();expect(r.locator('#glStatus')).to_contain_text('Novo vínculo');r.locator('#glMeaning').fill('Identificador da unidade');r.locator('#glSource').fill('Analista de teste');r.locator('#glConfirm').check();r.get_by_role('button',name='Gravar vínculo').click();expect(r.locator('#glStatus')).to_contain_text('Vínculo gravado');r.locator('#glObjective').fill('Listar unidade de trabalho');r.get_by_role('button',name='Localizar termos').click();expect(r.locator('#glMatches')).to_contain_text('M4SCO_H_HR_WUNIT.SCO_ID_WORK_UNIT');r.locator('#glAmbiente').fill('HML');expect(r.locator('#glMatches')).to_be_empty();r.get_by_role('button',name='Localizar termos').click();expect(r.locator('#glMatches')).to_contain_text('Nenhuma correspondência');r.locator('#glAmbiente').fill('PROD');r.get_by_role('button',name='Consultar glossário').click();expect(r.locator('#glList')).to_contain_text('Identificador da unidade');
  page.locator('[data-aba=investigacao_dinamica]').click();q=page.locator('#tela-investigacao_dinamica');q.locator('#idCliente').fill('X');q.locator('#idAmbiente').fill('PROD');q.get_by_role('button',name='Abrir contexto',exact=True).click();expect(q.locator('#idStatus')).to_contain_text('Contexto ativo');q.locator('#idData').fill('2026-01-01');q.locator('#idObjetivo').fill('Investigar duplicidades na unidade de trabalho');q.get_by_role('button',name='Consultar termos do cliente').click();expect(q.locator('#idIntent')).to_contain_text('M4SCO_H_HR_WUNIT.SCO_ID_WORK_UNIT');q.locator('#idData').fill('2026-02-01');expect(q.locator('#idIntent')).to_be_empty();assert not errors,errors
  print('Chromium: cadastro, consulta lexical, isolamento e integração com objetivos OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
