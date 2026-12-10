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
  r=go();scope(r,'Cliente X','Produção');r.locator('#idTitulo').fill('Intenção sintética');r.locator('#idObjetivo').fill('Quero descobrir quem não aparece no SELECT');r.get_by_role('button',name='Interpretar objetivo').click();expect(r.locator('#idIntent')).to_contain_text('Registros ausentes');r.get_by_role('button',name='Usar Registros ausentes').click();expect(r.locator('#idModo')).to_have_value('Registros ausentes');r.locator('#idSQL').fill('SELECT A.ID, B.STATUS FROM PESSOA A LEFT JOIN ENVIO B ON A.ID=B.ID');r.locator('#idDados').fill('ID\tSTATUS\n1\t0\n2\tNULL');r.get_by_role('button',name='Montar / atualizar plano').click();expect(r.locator('#idPlanner')).to_contain_text('Pares ausentes');r.locator('#idConsent').check();r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Revisão 1 gravada');r.locator('#idObjetivo').fill('Comparar resultados e investigar vigências');expect(r.locator('#idIntent')).to_be_empty();r.get_by_role('button',name='Interpretar objetivo').click();expect(r.locator('#idIntent')).to_contain_text('Mais de um objetivo');expect(r.locator('#idIntent')).to_contain_text('Divergências');expect(r.locator('#idIntent')).to_contain_text('Temporal');expect(r.locator('#idModo')).to_have_value('Registros ausentes');r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Monte o plano novamente');r.locator('#idObjetivo').fill('Apagar registros duplicados');r.get_by_role('button',name='Interpretar objetivo').click();expect(r.locator('#idIntent')).to_contain_text('alteração de dados');expect(r.locator('#idIntent').get_by_role('button')).to_have_count(0);assert not errors,errors
  print('Chromium: interpretação, escolha confirmada, plano, persistência, ambiguidade, invalidação e pedido de escrita OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
