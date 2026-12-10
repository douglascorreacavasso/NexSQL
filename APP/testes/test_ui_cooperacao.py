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
  r=go();scope(r,'Cliente X','Produção');r.locator('#idTitulo').fill('Cooperação sintética');r.locator('#idObjetivo').fill('Investigar repetição');r.locator('#idSQL').fill("SELECT A.ID, CASE WHEN C.V IS NULL THEN 'AUSENTE' ELSE 'PRESENTE' END SIT FROM P A LEFT JOIN (SELECT X.* FROM T X WHERE X.V=(SELECT MAX(Y.V) FROM T Y WHERE Y.ID=X.ID AND Y.DT BETWEEN 2 AND 6)) C ON C.ID=A.ID");r.locator('#idDados').fill('ID\tSIT\n1\tPRESENTE\n1\tPRESENTE\n2\tAUSENTE');r.get_by_role('button',name='Montar / atualizar plano').click();panel=r.locator('#idCooperacao');expect(panel).to_contain_text('central de investigação');panel.get_by_role('button',name='Atualizar contexto cooperativo').click();expect(panel).to_contain_text('mapa relacional e contratos');panel.locator('summary').filter(has_text='Motores e descobertas cruzadas').click();expect(panel).to_contain_text('Prevenção + SQL complexo');panel.locator('summary').filter(has_text='Diagnósticos complementares').click();assert panel.locator('input[type=checkbox]').count()==4
  for c in panel.locator('input[type=checkbox]').all():c.check()
  panel.get_by_role('button',name='Incorporar testes selecionados').click();expect(r.locator('#idEvcoop_T4')).to_be_visible();expect(panel).not_to_contain_text('Diagnósticos complementares')
  def evidence(id,txt,quality='mesma fotografia e completa'):
   x=r.locator('#idEv'+id);x.fill(txt);r.locator('#idQual'+id).select_option(quality);x.locator('..').get_by_role('button',name='Registrar resultado').click()
  evidence('coop_T1','N\n3');evidence('coop_T2','N\n2');evidence('coop_T3','N\n3');evidence('coop_T4','N\n1');expect(panel).to_contain_text('Conflito de contagens');panel.get_by_role('button',name='Abrir ação cooperativa').click();expect(r.locator('#idEvcoop_T2')).to_be_focused()
  for id in ['final','fonte0','fonte1','empate1']:
   if r.locator('#idEv'+id).count(): evidence(id,'CHAVE\tQUANTIDADE\n1\t2' if id=='final' else 'CHAVE\tQUANTIDADE')
  r.locator('#idConclusao').fill('Resultado sintético.');r.locator('#idEstado').select_option('validado');r.locator('#idConsent').check();r.locator('#idReviewAck').check();r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Cooperação: revise')
  r.locator('#idEstado').select_option('inconclusivo');r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Revisão 1 gravada');page.set_content('<html></html>');page.set_content(html);r=go();scope(r,'Cliente X','Produção');r.get_by_role('button',name='Abrir / atualizar').click();panel=r.locator('#idCooperacao');expect(panel).to_contain_text('Conflito de contagens');evidence('coop_T2','N\n5');expect(panel).not_to_contain_text('Conflito de contagens');r.locator('#idObjetivo').fill('Objetivo alterado');expect(panel).to_contain_text('Remonte o plano');assert not errors,errors
  print('Interface Chromium: contexto, encaminhamentos, incorporação, contagens, conflito, bloqueio de validação, persistência, correção e invalidação OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
