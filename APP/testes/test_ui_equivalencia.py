"""Interface inline Chromium; sem bancos ou servidor HTTP."""
import pathlib,re,os,shutil,json
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]/'web'
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);p=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);p.set_default_timeout(8000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(html);p.locator('[data-aba=dialetos]').click();d=p.locator('#tela-dialetos');d.locator('#dcSql').fill('SELECT TOP (5) [ID] FROM [T] ORDER BY [ID];');d.locator('#dcTarget').select_option('sqlite');d.get_by_role('button',name='Converter SELECT').click();d.get_by_role('button',name='Validar resultados da tradução').click();r=p.locator('#tela-equivalencia');expect(r.locator('#eqSqlA')).to_have_value(re.compile('TOP'));expect(r.locator('#eqSqlB')).to_have_value(re.compile('LIMIT 5'))
 j=lambda rows:json.dumps({'columns':[{'name':'ID','type':'integer'}],'rows':rows})
 r.locator('#eqOriginal').fill(j([['1'],['1'],['2']]));r.locator('#eqCandidate').fill(j([['1'],['2'],['2']]));r.locator('#eqSnapshot').check();r.locator('#eqComplete').check();r.get_by_role('button',name='Comparar resultados').click();expect(r.locator('#eqStatus')).to_contain_text('Diferenças');expect(r.locator('#eqResult')).to_contain_text('Ocorrências removidas: 1; acrescentadas: 1')
 r.locator('#eqCandidate').fill(j([['2'],['1'],['1']]));expect(r.locator('#eqResult')).to_be_empty();r.get_by_role('button',name='Comparar resultados').click();expect(r.locator('#eqStatus')).to_contain_text('Correspondência na amostra');r.locator('#eqOrder').check();r.get_by_role('button',name='Comparar resultados').click();expect(r.locator('#eqStatus')).to_contain_text('Diferenças');r.locator('#eqOrder').uncheck();r.locator('#eqComplete').uncheck();r.get_by_role('button',name='Comparar resultados').click();expect(r.locator('#eqStatus')).to_contain_text('Inconclusivo');
 with p.expect_download() as dl:r.get_by_role('button',name='Exportar relatório JSON').click()
 assert dl.value.suggested_filename=='equivalencia_amostra.json';report=json.loads(pathlib.Path(dl.value.path()).read_text());assert report['status']=='inconclusive' and 'rows' not in report
 r.locator('#eqCandidate').fill('{}');r.get_by_role('button',name='Comparar resultados').click();expect(r.locator('#eqStatus')).to_contain_text('bloqueada');assert r.get_by_role('button',name='Exportar relatório JSON').count()==0;assert not errors,errors;b.close()
print('Chromium: integração com dialetos, comparação, ordem, invalidação, exportação e rejeição OK.')
