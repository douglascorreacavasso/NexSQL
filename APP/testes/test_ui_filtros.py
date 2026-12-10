"""Interface Chromium: filtros cumulativos, sem banco real."""
import pathlib,re,shutil,os
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]/'web'
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 try:
  page.locator('[data-aba=causa_raiz]').click();r=page.locator('#tela-causa_raiz');sql='SELECT A.ID FROM P A LEFT JOIN Q B ON A.ID=B.ID WHERE (B.V=0 OR B.ID IS NULL) AND A.ID BETWEEN 1 AND 2 AND (NULL IS NULL OR A.ID=NULL)';r.locator('#crSQL').fill(sql);r.locator('#crKeys').fill('ID');r.locator('#crSplit').check();r.get_by_role('button',name='Decompor SELECT').click();expect(r.locator('#crStages')).to_contain_text('Mapa dos filtros');expect(r.locator('#crStages')).to_contain_text('NULL IS NULL: verdadeiro');expect(r.locator('#crStages')).to_contain_text('BETWEEN inclui os dois limites');expect(r.locator('#crDataS4')).to_be_visible()
  for i,txt in enumerate(['K1\tZ1\tN\n1\t0\t1\n3\t0\t1','K1\tZ1\tN\n1\t0\t2\n3\t0\t1','K1\tZ1\tN\n1\t0\t1\n3\t0\t1','K1\tZ1\tN\n1\t0\t1','K1\tZ1\tN\n1\t0\t1']):
   r.locator('#crDataS'+str(i)).fill(txt);r.get_by_role('button',name='Registrar S'+str(i)).click()
  expect(r.locator('#crReport')).to_contain_text('Primeira perda observada: S2');expect(r.locator('#crReport')).to_contain_text('Todos os estágios recebidos');expect(r.locator('#crSQL')).to_have_value(sql);r.locator('#crSplit').uncheck();expect(r.locator('#crReport')).to_be_empty();r.get_by_role('button',name='Decompor SELECT').click();expect(r.locator('#crDataS2')).to_be_visible();expect(r.locator('#crDataS3')).to_have_count(0);assert not errors,errors
  print('Chromium: mapa, opção cumulativa, evidências, preservação do SQL e retorno ao modo anterior OK.')
 finally:b.close()
