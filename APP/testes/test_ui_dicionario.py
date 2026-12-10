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
  p.locator('[data-aba=tradutor_contextual]').click();r=p.locator('#tela-tradutor_contextual');r.locator('#tcCliente').fill('X');r.locator('#tcAmbiente').fill('PROD');r.locator('#tcData').fill('2026-01-01');r.locator('#tcDialect').select_option('mysql')
  r.get_by_role('button',name='Carregar dicionário').click();expect(r.locator('#tdStatus')).to_contain_text('0 variantes');r.locator('#tdVariant').fill('colaborador');r.locator('#tdTarget').select_option(label='funcionário — dbo.Pessoa.nome (v1)');r.locator('#tdSource').fill('Teste UI');r.locator('#tdConfirm').check();r.get_by_role('button',name='Salvar variante').click();expect(r.locator('#tdList')).to_contain_text('colaborador → funcionário');expect(r.locator('#tdStatus')).to_contain_text('Revisão gravada')
  r.locator('#tdType').select_option('acao');r.locator('#tdVariant').fill('exibir dados');r.locator('#tdTarget').select_option(label='listar');r.locator('#tdSource').fill('Teste UI');r.locator('#tdConfirm').check();r.get_by_role('button',name='Salvar variante').click();expect(r.locator('#tdList')).to_contain_text('exibir dados → listar');r.locator('#tcPedido').fill('Exibir dados colaborador');r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcResult')).to_contain_text('Dicionário: colaborador');expect(r.locator('#tcResult')).to_contain_text('SELECT');r.get_by_role('button',name='Validar contra resultado de referência').click();expect(p.locator('#tela-equivalencia')).to_be_visible();p.locator('[data-aba=tradutor_contextual]').click()
  r.get_by_role('button',name='Editar colaborador').click();r.locator('#tdSource').fill('Desativação UI');r.locator('#tdConfirm').check();r.get_by_role('button',name='Desativar variante').click();expect(r.locator('#tdList')).to_contain_text('inativo');r.get_by_role('button',name='Histórico colaborador').click();expect(r.locator('#tdStatus')).to_contain_text('v2');expect(r.locator('#tdStatus')).to_contain_text('v1');r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcStatus')).to_contain_text('ambígua');r.locator('#tcAmbiente').fill('HML');expect(r.locator('#tdList')).to_be_empty();r.get_by_role('button',name='Carregar dicionário').click();expect(r.locator('#tdStatus')).to_contain_text('0 variantes');assert not errors,errors;b.close()
  print('Chromium inline/bridge: cadastro de sinônimo e ação, tradução, atalho de equivalência, desativação, histórico, isolamento e ausência de erros OK.')
finally:fixture.doCleanups()
