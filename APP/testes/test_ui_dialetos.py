"""Chromium inline, sem chamadas a bancos ou HTTP."""
import pathlib,re,os,shutil
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]/'web'
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);p=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);p.set_default_timeout(8000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(html);p.locator('[data-aba=dialetos]').click();r=p.locator('#tela-dialetos');r.locator('#dcSql').fill('SELECT TOP (5) [ID] FROM [T] ORDER BY [ID];');r.locator('#dcTarget').select_option('sqlite');r.get_by_role('button',name='Converter SELECT').click();expect(r.locator('#dcStatus')).to_contain_text('SELECT candidato');expect(r.locator('#dcResult')).to_contain_text('LIMIT 5');expect(r.locator('#dcSql')).to_have_value('SELECT TOP (5) [ID] FROM [T] ORDER BY [ID];');
 with p.expect_download() as dl:r.get_by_role('button',name='Exportar relatório JSON').click()
 assert dl.value.suggested_filename=='conversao_dialetos.json'
 r.get_by_role('button',name='Explicar candidato em português').click();e=p.locator('#tela-traducao_pt');expect(e.locator('#epSql')).to_have_value(re.compile('LIMIT 5'));p.locator('[data-aba=dialetos]').click();r.locator('#dcTarget').select_option('mysql');expect(r.locator('#dcResult')).to_be_empty();r.locator('#dcSql').fill('SELECT GETDATE() FROM T');r.get_by_role('button',name='Converter SELECT').click();expect(r.locator('#dcStatus')).to_contain_text('bloqueada');expect(r.locator('#dcResult')).to_contain_text('GETDATE');assert r.get_by_role('button',name='Exportar relatório JSON').count()==0;assert not errors,errors;b.close()
print('Chromium inline: conversão, preservação do original, exportação, encaminhamento ao explicador, invalidação e bloqueio OK.')
