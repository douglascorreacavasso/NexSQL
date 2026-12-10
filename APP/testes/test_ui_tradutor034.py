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
  from test_tradutor034 import CASES
  for request,_,_ in CASES:
   r.locator('#tcPedido').fill(request);r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcStatus')).to_contain_text('SELECT candidato');expect(r.locator('#tcResult')).to_contain_text('Intenção estruturada (034)');expect(r.locator('#tcResult')).to_contain_text('SELECT')
  r.locator('#tcPedido').fill('Listar remuneração limitar a 3');expect(r.locator('#tcResult')).to_be_empty();r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcStatus')).to_contain_text('ordenação explícita');r.locator('#tcAmbiente').fill('HML');r.get_by_role('button',name='Traduzir pedido').click();expect(r.locator('#tcStatus')).to_contain_text('Nenhuma estrutura');assert not errors,errors;b.close()
  print('Chromium inline/bridge: 12 pedidos avançados, intenção, recusa, limpeza e isolamento OK.')
finally:fixture.doCleanups()
