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
  r=go();scope(r,'Cliente X','Produção');r.locator('#idTitulo').fill('Qualidade sintética');r.locator('#idObjetivo').fill('Investigar repetição');r.locator('#idSQL').fill('SELECT A.id FROM historico A INNER JOIN pessoa B ON A.id=B.id');r.locator('#idDados').fill('id\n1\n1\n2');r.get_by_role('button',name='Montar / atualizar plano').click();panel=r.locator('#idQuality');expect(panel).to_contain_text('Qualidade das evidências')
  def evidence(id,txt,quality='mesma fotografia e completa'):
   x=r.locator('#idEv'+id);x.fill(txt);r.locator('#idQual'+id).select_option(quality);x.locator('..').get_by_role('button',name='Registrar resultado').click()
  evidence('final','CHAVE\tQUANTIDADE\n1\t2','parcial');expect(panel).to_contain_text('incompleta');expect(panel).to_contain_text('Validação bloqueada');panel.get_by_role('button',name='Abrir recomendação de qualidade').click();expect(r.locator('#idEvfinal')).to_be_focused()
  evidence('fonte0','CHAVE\tQUANTIDADE');evidence('fonte1','CHAVE\tQUANTIDADE');r.locator('#idConclusao').fill('Sem indícios nas fontes; revisar referência.');r.locator('#idEstado').select_option('validado');r.locator('#idConsent').check();r.locator('#idReviewAck').check();r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Qualidade:');r.locator('#idEstado').select_option('inconclusivo');r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Revisão 1 gravada');page.set_content('<html></html>');page.set_content(html);r=go();scope(r,'Cliente X','Produção');r.get_by_role('button',name='Abrir / atualizar').click();panel=r.locator('#idQuality');expect(panel).to_contain_text('incompleta');evidence('final','CHAVE\tQUANTIDADE\n1\t2');expect(panel).not_to_contain_text('Validação bloqueada');expect(panel).to_contain_text('documentação conferida');evidence('fonte1','CHAVE\tQUANTIDADE','outra fotografia');expect(panel).to_contain_text('desatualizada');evidence('fonte1','CHAVE\tQUANTIDADE');expect(panel).not_to_contain_text('Validação bloqueada');r.locator('#idConclusao').fill('Testes sem indícios, alternativas revisadas.');r.locator('#idEstado').select_option('validado');r.locator('#idConsent').check();r.locator('#idReviewAck').check();r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Revisão 2 gravada');assert not errors,errors
  print('Interface Chromium: qualidade parcial, recomendação, bloqueio de validação, gravação e reabertura, fotografia incompatível, correção e validação OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
