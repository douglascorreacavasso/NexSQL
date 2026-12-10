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
  r=go();scope(r,'Cliente X','Produção');r.locator('#idTitulo').fill('Hipóteses sintéticas');r.locator('#idObjetivo').fill('Investigar repetição');r.locator('#idSQL').fill('SELECT A.id FROM historico A INNER JOIN pessoa B ON A.id=B.id');r.locator('#idDados').fill('id\n1\n1\n2');r.get_by_role('button',name='Montar / atualizar plano').click();panel=r.locator('#idHypotheses');expect(panel).to_contain_text('2 ramo(s)');expect(panel).to_contain_text('1 teste(s) compartilhado(s)');
  panel.get_by_text('Criar hipótese alternativa',exact=True).click();panel.locator('#idHypTitle').fill('Causas combinadas');panel.get_by_label('Multiplicidade da fonte A',exact=True).check();panel.get_by_label('Multiplicidade da fonte B',exact=True).check();panel.get_by_role('button',name='Criar hipótese',exact=True).click();expect(panel).to_contain_text('3 ramo(s)');expect(panel).to_contain_text('Causas combinadas');
  def evidence(id,txt,err=False):
   x=r.locator('#idEv'+id);x.fill(txt);x.locator('..').get_by_role('button',name='Registrar erro' if err else 'Registrar resultado').click()
  evidence('final','CHAVE\tQUANTIDADE\n1\t2');evidence('fonte0','Erro sintético',True);expect(panel).to_contain_text('erro a revisar');panel.get_by_role('button',name='Abrir teste: Multiplicidade da fonte B').click();expect(r.locator('#idEvfonte1')).to_be_focused();evidence('fonte1','CHAVE\tQUANTIDADE\n1\t2');expect(panel).to_contain_text('Cruzar duplicidades');r.locator('#idConsent').check();r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Revisão 1 gravada');
  page.set_content('<html></html>');page.set_content(html);r=go();scope(r,'Cliente X','Produção');r.get_by_role('button',name='Abrir / atualizar').click();panel=r.locator('#idHypotheses');expect(panel).to_contain_text('Causas combinadas');expect(panel).to_contain_text('erro a revisar');evidence('fonte1','CHAVE\tQUANTIDADE');expect(r.locator('#idEvcruza_fonte1')).to_have_count(0);panel.get_by_role('button',name='Remover hipótese: Causas combinadas').click();expect(panel).not_to_contain_text('Causas combinadas');expect(panel).to_contain_text('2 ramo(s)');assert not errors,errors
  print('Interface Chromium: ramos, compartilhamento, hipótese manual, erro isolado, navegação, persistência, invalidação e retirada OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
