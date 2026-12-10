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
  r=go();scope(r,'Cliente X','Produção');r.locator('#idTitulo').fill('Cardinalidade sintética');r.locator('#idObjetivo').fill('Investigar multiplicidade');r.locator('#idSQL').fill('SELECT a.id FROM a JOIN b ON a.id=b.id');r.locator('#idDados').fill('id\n1\n1\n2');r.get_by_role('button',name='Montar / atualizar plano').click();expect(r.locator('#idPlano')).to_contain_text('3 linhas');r.get_by_role('button',name='Adicionar perfil bilateral',exact=True).click();expect(r.locator('#idStatus')).to_contain_text('Perfil bilateral acrescentado');field=r.locator('textarea[id^=idEvcard_]');card=field.locator('..');field.fill('LADO\tTOTAL\tNULAS\tCHAVES\tMAXIMO\tLINHAS_CASADAS\tCHAVES_CASADAS\tMAX_CASADO\tPARES\nA\t4\t1\t2\t2\t2\t1\t2\t6\nB\t4\t0\t2\t3\t3\t1\t3\t6');card.get_by_role('button',name='Registrar resultado').click();expect(r.locator('#idPlano')).to_contain_text('chaves com correspondência: N:N');r.locator('#idConsent').check();r.get_by_role('button',name='Gravar revisão').click();expect(r.locator('#idStatus')).to_contain_text('Revisão 1 gravada');r.get_by_role('button',name='Mapa relacional',exact=True).click();expect(r.locator('#idCatalog')).to_contain_text('Perfil registrado: Cardinalidade sintética');r.get_by_role('button',name='Gerar testes desta relação').click();expect(r.locator('#idGraphTests')).to_contain_text('Validação bilateral de cardinalidade');page.set_content('<html></html>');page.set_content(html);r=go();scope(r,'Cliente X','Produção');r.get_by_role('button',name='Abrir / atualizar').click();expect(r.locator('#idPlano')).to_contain_text('chaves com correspondência: N:N');assert not errors,errors
  print('Interface Chromium: perfil no caso atual, evidência, persistência, mapa relacional e reabertura OK.')
 finally:
  b.close();server.shutdown();server.server_close();thread.join(timeout=5)
