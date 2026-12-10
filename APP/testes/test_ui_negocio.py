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
  page.locator('[data-aba=negocio]').click();r=page.locator('#tela-negocio')
  r.locator('#bnCliente').fill('X');r.locator('#bnAmbiente').fill('PROD');r.locator('#bnData').fill('2026-01-01');sql="SELECT CASE WHEN A.STATUS IS NULL THEN 'NÃO ENVIADO' ELSE 'ENVIADO' END ROTULO FROM ENVIO A";r.locator('#bnSQL').fill(sql);r.get_by_role('button',name='Analisar regras').click();expect(r.locator('#bnReport')).to_contain_text('Observado — sem contrato');r.get_by_role('button',name='Revisar / cadastrar contrato').click();expect(r.locator('#bnMeaning')).to_be_visible();r.locator('#bnMeaning').fill('Classificação projetada');r.locator('#bnSource').fill('Analista de teste');r.locator('#bnConfirm').check();r.get_by_role('button',name='Gravar contrato').click();expect(r.locator('#bnReport')).to_contain_text('Compatível com contrato');expect(r.locator('#bnStatus')).to_contain_text('Contrato gravado');r.locator('#bnSQL').fill(sql.replace('NÃO ENVIADO','PENDENTE'));expect(r.locator('#bnReport')).to_be_empty();r.get_by_role('button',name='Analisar regras').click();expect(r.locator('#bnReport')).to_contain_text('Divergência de rótulos');r.locator('#bnData').fill('2026-02-01');r.get_by_role('button',name='Analisar regras').click();expect(r.locator('#bnReport')).to_contain_text('Divergência de rótulos');r.get_by_role('button',name='Revisar / cadastrar contrato').click();expect(r.locator('#bnNull')).to_have_value('NÃO ENVIADO');r.locator('#bnNull').fill('PENDENTE');r.locator('#bnConfirm').check();r.get_by_role('button',name='Gravar contrato').click();expect(r.locator('#bnReport')).to_contain_text('Compatível com contrato');r.locator('#bnData').fill('2026-01-15');r.get_by_role('button',name='Analisar regras').click();expect(r.locator('#bnReport')).to_contain_text('Divergência de rótulos');r.locator('#bnAmbiente').fill('HML');r.get_by_role('button',name='Analisar regras').click();expect(r.locator('#bnReport')).to_contain_text('Observado — sem contrato');assert not errors,errors
  print('Chromium: cadastro, confirmação, divergência, revisão, fotografia histórica, isolamento e invalidação OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
