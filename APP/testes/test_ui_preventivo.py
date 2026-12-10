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
 def go():
  page.locator('[data-aba=investigacao_dinamica]').click();return page.locator('#tela-investigacao_dinamica')
 def scope(r,c,a):
  page.wait_for_timeout(150);r.locator('#idCliente').fill(c);r.locator('#idAmbiente').fill(a);r.get_by_role('button',name='Abrir contexto').click();expect(r.locator('#idStatus')).to_contain_text('Contexto ativo')
 try:
  r=go();scope(r,'Cliente X','Produção');r.locator('#idTitulo').fill('Prevenção sintética');r.locator('#idObjetivo').fill('Verificar perdas');sql='SELECT A.id FROM pessoa A LEFT JOIN envio B ON A.id=B.id WHERE B.id=1';r.locator('#idSQL').fill(sql);r.get_by_role('button',name='Investigar antes de executar').click();expect(r.locator('#idPreventive')).to_contain_text('rejeita a extensão nula');expect(r.locator('#idDados')).to_have_value('');expect(r.locator('#idSQL')).to_have_value(sql);r.locator('#idSQL').fill(sql+' OR B.id IS NULL');expect(r.locator('#idPreventive')).to_be_empty();r.get_by_role('button',name='Investigar antes de executar').click();expect(r.locator('#idPreventive')).to_contain_text('não foi demonstrada eliminação');r.get_by_role('button',name='Montar plano com este SQL').click();expect(r.locator('#idPlanner')).to_be_visible();assert not errors,errors
  print('Interface Chromium: pré-análise sem dados, edição invalida relatório, novo resultado, transição para plano e SQL preservado OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
