"""Interface Chromium do investigador complexo, sem conexão externa."""
import pathlib,re,shutil,os
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]/'web'
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 try:
  page.locator('[data-aba=complexos]').click();r=page.locator('#tela-complexos');sql='SELECT A.ID FROM P A LEFT JOIN (SELECT X.* FROM T X WHERE X.V=(SELECT MAX(Y.V) FROM T Y WHERE Y.ID=X.ID)) C ON C.ID=A.ID';r.locator('#cxSQL').fill(sql);r.get_by_role('button',name='Investigar escopos').click();expect(r.locator('#cxStatus')).to_have_text('3 escopos · 4 testes candidatos');expect(r.locator('#cxOutput')).to_contain_text('Dependências externas: X.ID');expect(r.locator('#cxOutput')).to_contain_text('Correlacionada: não executar isoladamente');
  for i,v in enumerate([5,10,5,2],1):
   r.locator('#cxDataT'+str(i)).fill('N\n'+str(v));r.get_by_role('button',name='Registrar T'+str(i),exact=True).click()
  expect(r.locator('#cxReport')).to_contain_text('Evidências: 4/4');expect(r.locator('#cxReport')).to_contain_text('Redução observada no WHERE interno: 5 linhas.');expect(r.locator('#cxReport')).to_contain_text('2 grupos de candidatos repetidos');r.locator('#cxDataT3').fill('11');r.get_by_role('button',name='Registrar T3').click();expect(r.locator('#cxReport')).to_contain_text('Contagens incompatíveis');expect(r.locator('#cxReport')).to_contain_text('contagens da saída e população selecionada divergem');expect(r.locator('#cxSQL')).to_have_value(sql)
  r.locator('#cxSQL').fill('SELECT X.ID FROM T X');expect(r.locator('#cxReport')).to_be_empty();expect(r.locator('#cxOutput')).to_be_empty();page.evaluate("App.abrir('complexos',{cliente:'Teste',ambiente:'Homologacao',sql:'SELECT X.ID FROM T X',observado:'2026-12-09'})");expect(r.locator('#cxContext')).to_contain_text('Teste · Homologacao');assert not errors,errors
  print('Chromium: escopos, dependências, evidências, inconsistências, invalidação e contexto OK.')
 finally:b.close()
