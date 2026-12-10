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
  r.locator('#tcPedido').fill('Listar colaborador');r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcStatus')).to_contain_text('ambígua')
  r.locator('#tfCorrigido').fill('Listar funcionário');r.get_by_role('button',name='Comparar pedidos').click();expect(r.locator('#tfStatus')).to_contain_text('Prévia pronta');expect(r.locator('#tfResult')).to_contain_text('SELECT');r.locator('#tfMotivo').fill('Corrigido no teste');r.locator('#tfConfirm').check();r.get_by_role('button',name='Registrar correção').click();expect(r.locator('#tfStatus')).to_contain_text('Feedback gravado');r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcResult')).to_contain_text('correcao_disponivel');expect(r.locator('#tcResult')).to_contain_text('Alternativa aprendida');r.get_by_role('button',name='Comparar alternativa com referência').click();expect(p.locator('#tela-equivalencia')).to_be_visible();p.locator('[data-aba=tradutor_contextual]').click()
  r.get_by_role('button',name='Histórico de correções').click();expect(r.locator('#tfResult')).to_contain_text('v1');r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcResult')).to_contain_text('Alternativa aprendida');r.get_by_role('button',name='Usar pedido corrigido').click();expect(r.locator('#tcPedido')).to_have_value('Listar funcionário');expect(r.locator('#tcStatus')).to_contain_text('SELECT candidato');r.locator('#tcPedido').fill('Listar colaborador');r.locator('#tfMotivo').fill('Retirar');r.locator('#tfConfirm').check();r.get_by_role('button',name='Desativar correção').click();expect(r.locator('#tfStatus')).to_contain_text('Feedback desativado');r.get_by_role('button',name='Histórico de correções').click();expect(r.locator('#tfResult')).to_contain_text('v2');r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcStatus')).to_contain_text('ambígua');r.locator('#tcAmbiente').fill('HML');expect(r.locator('#tfResult')).to_be_empty();r.get_by_role('button',name='Histórico de correções').click();expect(r.locator('#tfStatus')).to_contain_text('0 revisões');assert not errors,errors;b.close()
  print('Chromium inline/bridge: prévia, gravação, reaproveitamento, comparação, histórico, desativação, isolamento e ausência de erros OK.')
finally:fixture.doCleanups()
