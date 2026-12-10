"""Chromium inline com backend real de memória isolada; sem rede externa."""
import pathlib,re,os,shutil,sys
from playwright.sync_api import sync_playwright,expect
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from test_tradutor_contextual import Tradutor
import memoria_investigativa as mem
root=pathlib.Path(__file__).resolve().parents[1]/'web'
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
fixture=Tradutor();fixture.setUp()
try:
 with sync_playwright() as w:
  b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);p=b.new_page(viewport={'width':1440,'height':900});p.set_default_timeout(8000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  def backend(source,data):
   try:return {'ok':True,'data':mem.operate(fixture.path,data)}
   except Exception as e:return {'ok':False,'data':{'error':str(e)}}
  p.expose_binding('testBackend',backend);p.set_content(html.replace('<head>','<head><script>window.fetch=async (url,opt)=>{if(url==="/api/token")return {ok:true,json:async()=>({token:"test"})};const r=await testBackend(JSON.parse(opt.body));return {ok:r.ok,json:async()=>r.data};};</script>'))
  p.locator('[data-aba=tradutor_contextual]').click();r=p.locator('#tela-tradutor_contextual');r.locator('#tcCliente').fill('X');r.locator('#tcAmbiente').fill('PROD');r.locator('#tcData').fill('2026-01-01');r.locator('#tcDialect').select_option('mysql');r.locator('#tcPedido').fill('Listar funcionário de tabela Pessoa');r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcStatus')).to_contain_text('SELECT candidato');r.get_by_role('button',name='Explicar em português').click();e=p.locator('#tela-traducao_pt');expect(e.locator('#epCliente')).to_have_value('X');expect(e.locator('#epUse')).to_be_checked();e.get_by_role('button',name='Explicar SQL').click();expect(e.locator('#epStatus')).to_contain_text('Explicação estática pronta');e.locator('#epMode').select_option('functional');expect(e.locator('#epResult')).to_contain_text('funcionário');expect(e.locator('#epResult')).to_contain_text('revisão 1');e.locator('#epAmbiente').fill('HML');expect(e.locator('#epResult')).to_be_empty();e.get_by_role('button',name='Explicar SQL').click();expect(e.locator('#epResult')).to_contain_text('Sem significado confirmado');e.locator('#epUse').uncheck();e.locator('#epSql').fill('SELECT A.ID FROM P A WHERE (A.ID=1 OR A.ID=2) AND A.ID IS NOT NULL');e.locator('#epMode').select_option('technical');e.get_by_role('button',name='Explicar SQL').click();expect(e.locator('#epResult')).to_contain_text('Pelo menos uma');expect(e.locator('#epResult')).to_contain_text('Todas as condições');e.locator('#epMode').select_option('literal');expect(e.locator('#epResult')).to_contain_text('SELECT A.ID FROM P A WHERE');e.locator('#epSql').fill('DELETE FROM P');e.get_by_role('button',name='Explicar SQL').click();expect(e.locator('#epStatus')).to_contain_text('Não concluído');assert not errors,errors;b.close()
  print('Chromium inline/bridge: ida e volta, glossário, isolamento, alteração de contexto, modos técnico e literal, rejeição de DELETE e ausência de erros de página OK.')
finally:fixture.doCleanups()
