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
  r=go();scope(r,'Cliente X','Produção');r.locator('#idTitulo').fill('Teste real sintético');r.locator('#idObjetivo').fill('Investigar repetição');r.locator('#idSQL').fill('SELECT A.id FROM historico A JOIN pessoa B ON A.id=B.id');r.locator('#idDados').fill('id\n1\n1\n2');r.get_by_role('button',name='Montar / atualizar plano').click();expect(r.locator('#idPlano')).to_contain_text('3 linhas');r.get_by_text('Comparar dois resultados / chaves compostas',exact=True).click();r.locator('#idAntes').fill('id\tv\n1\tX\n2\tY');r.locator('#idAgora').fill('id\tv\n1\tZ\n3\tY');r.get_by_role('button',name='Comparar fotografias',exact=True).click();expect(r.locator('#idPlano')).to_contain_text('Comparação detalhada de fotografias');r.locator('#idEvfinal').fill('CHAVE\tQUANTIDADE\n1\t2');r.locator('#idEvfinal').locator('..').get_by_role('button',name='Registrar resultado').click();expect(r.locator('#idPlano')).to_contain_text('Evidência: indício');r.locator('#idConsent').check();r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Revisão 1 gravada');
  r.get_by_role('button',name='Mapa relacional',exact=True).click();expect(r.locator('#idCatalog')).to_contain_text('historico ↔ pessoa');r.locator('#idGraphFrom').select_option('historico');r.locator('#idGraphTo').select_option('pessoa');r.get_by_role('button',name='Descobrir caminhos').click();expect(r.locator('#idGraphPaths')).to_contain_text('historico → pessoa');r.get_by_role('button',name='Gerar testes desta relação').click();expect(r.locator('#idGraphTests')).to_contain_text('Chaves repetidas');r.get_by_role('button',name='Acrescentar testes ao caso aberto').click();expect(r.locator('#idStatus')).to_contain_text('8 testes acrescentados');
  page.set_content('<html></html>');page.set_content(html);r=go();scope(r,'Cliente X','Produção');r.get_by_role('button',name='Abrir / atualizar').click();expect(r.locator('#idStatus')).to_contain_text('Caso v1 reaberto');expect(r.locator('#idPlano')).to_contain_text('3 linhas');r.locator('#idData').fill('2026-12-10');r.locator('#idDados').fill('id\n1\n2');r.get_by_role('button',name='Montar / atualizar plano').click();expect(r.locator('#idPlano')).to_contain_text('2 linhas');r.locator('#idConsent').check();r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Revisão 2 gravada');r.get_by_role('button',name='Histórico',exact=True).click();expect(r.locator('#idHist')).to_contain_text('v1');expect(r.locator('#idHist')).to_contain_text('v2');
  page.on('dialog',lambda d:d.accept());scope(r,'Cliente X','Teste');expect(r.locator('#idCasos')).to_contain_text('0 caso(s)');assert not errors,errors
  print('Interface Chromium: contexto, plano, evidência, gravação, recarga, nova versão e isolamento OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
