"""Teste opcional da tela de auditoria em Chromium, sem banco ou dados reais."""
import pathlib, re, os, shutil, json
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]/'web'
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.set_content(html);page.locator('[data-aba=auditoria_motores]').click();r=page.locator('#tela-auditoria_motores');expect(r.get_by_role('button',name='Exportar relatório JSON')).to_be_disabled();r.locator('#audit014Run').click();expect(r.locator('#audit014Result')).to_contain_text('25/25 critérios atendidos');expect(r.locator('#audit014Result tbody tr')).to_have_count(25)
  with page.expect_download() as info:r.get_by_role('button',name='Exportar relatório JSON').click()
  d=json.loads(info.value.path().read_text(encoding='utf-8'));assert d['totais']=={'passou':25,'falhou':0,'indisponivel':0};assert not errors,errors
  r.locator('#audit026Run').click();expect(r.locator('#audit026Result')).to_contain_text('48/48 critérios atendidos');expect(r.locator('#audit026Result tbody tr')).to_have_count(48)
  with page.expect_download() as info26:r.get_by_role('button',name='Exportar auditoria 026').click()
  d26=json.loads(info26.value.path().read_text(encoding='utf-8'));assert d26['totais']=={'passou':48,'falhou':0,'indisponivel':0};assert not errors,errors
  r.locator('#audit033Run').click();expect(r.locator('#audit033Result')).to_contain_text('44/44 critérios atendidos');expect(r.locator('#audit033Result tbody tr')).to_have_count(44)
  with page.expect_download() as info33:r.get_by_role('button',name='Exportar auditoria 033').click()
  d33=json.loads(info33.value.path().read_text(encoding='utf-8'));assert d33['totais']=={'passou':44,'falhou':0};assert not errors,errors
  print('Auditoria 033: 44 linhas, exportação e ausência de erros de página OK.')
  print('Auditoria 026: 48 linhas, exportação JSON e ausência de erros de página OK.')
  print('Chromium: navegação, execução, 25 linhas, exportação JSON e ausência de erros de página OK.')
 finally:b.close()
