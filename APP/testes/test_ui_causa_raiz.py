"""Interface Chromium, sem conexão real."""
import pathlib, re, shutil, os
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]/'web'
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 try:
  page.locator('[data-aba=causa_raiz]').click();r=page.locator('#tela-causa_raiz');r.locator('#crSQL').fill('SELECT A.ID FROM P A LEFT JOIN Q B ON A.ID=B.ID WHERE B.V=0');r.locator('#crKeys').fill('ID');r.get_by_role('button',name='Decompor SELECT').click();expect(r.locator('#crDataS2')).to_be_visible()
  for i,txt in enumerate(['K1\tZ1\tN\n1\t0\t1\n2\t0\t1','K1\tZ1\tN\n1\t0\t2\n2\t0\t1','K1\tZ1\tN\n1\t0\t2']):
   r.locator('#crDataS'+str(i)).fill(txt);r.get_by_role('button',name='Registrar S'+str(i)).click()
  expect(r.locator('#crReport')).to_contain_text('Primeiro aumento observado: S1');expect(r.locator('#crReport')).to_contain_text('Primeira perda observada: S2');expect(r.locator('#crReport')).to_contain_text('Todos os estágios recebidos');r.locator('#crDataS1').fill('K1\tZ1\tN\n1\t0\t1');expect(r.locator('#crReport')).to_contain_text('Evidências pendentes');r.get_by_role('button',name='Registrar S1').click();expect(r.locator('#crReport')).to_contain_text('revisar');r.locator('#crKeys').fill('OTHER');expect(r.locator('#crReport')).to_be_empty();assert not errors,errors
  print('Chromium: geração, evidências, diagnóstico, inconsistência, invalidação e edição OK.')
 finally:b.close()
