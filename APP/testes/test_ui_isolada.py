"""Optional visual/browser test. Uses inline assets and direct dispatch, not HTTP.
Run from APP: python testes/test_ui_isolada.py
Requires Playwright + Chromium. The HTTP server has a separate real socket test.
"""
import sys, pathlib, re, tempfile, json, os, shutil
ROOT=pathlib.Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright,expect
import servidor as s
root=ROOT/'web';html=(root/'index.html').read_text(encoding='utf-8');html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',html);html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
html=html.replace('<head>','<head><script>window.fetch=async (url,opt)=>{if(url==="/api/token")return {ok:true,json:async()=>({token:"test"})};const r=await testBackend(url,JSON.parse(opt.body));return {ok:r.ok,json:async()=>r.data};};</script>')
errors=[];checks=[]
def backend(source,route,data):
 try:return {'ok':True,'data':s.dispatch(route,data)}
 except Exception as e:return {'ok':False,'data':{'error':str(e)}}
with tempfile.TemporaryDirectory() as td, sync_playwright() as w:
 s.DATA=pathlib.Path(td);s.GRAPH=s.DATA/'g.sqlite'
 executable=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('chromium-browser')
 b=w.chromium.launch(executable_path=executable,args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900});page.on('pageerror',lambda e:errors.append(str(e)));page.expose_binding('testBackend',backend);page.set_content(html)
 assert page.locator('#abas button').count()==30
 for t in page.locator('#abas button').all():
  tid=t.get_attribute('data-aba');t.click();expect(page.locator('#tela-'+tid)).to_be_visible();assert not page.locator('#tela-'+tid).get_by_text('Esta tela não abriu:',exact=False).count();checks.append('abertura '+tid)
 def go(id):page.locator('[data-aba='+id+']').click();return page.locator('#tela-'+id)
 r=go('inicio');r.locator('#inEntrada').fill('SELECT id FROM clientes WHERE id = NULL');r.locator('#btAnalisar').click();expect(r.locator('#inPronto')).to_be_visible();checks.append('análise SQL original')
 r=go('consulta');r.get_by_role('button',name='Executar SELECT').click();expect(r.get_by_text('3 linhas',exact=False)).to_be_visible();r.get_by_role('button',name='Plano EXPLAIN').click();expect(r.locator('table')).to_be_visible();checks.append('consulta e plano')
 r=go('comparar');r.get_by_role('button',name='Comparar resultados').click();expect(r.get_by_text('"equal": true',exact=False)).to_be_visible();checks.append('comparação')
 r=go('json');r.get_by_role('button',name='Validar / abrir tabela').click();expect(r.locator('table')).to_be_visible();r.get_by_role('textbox',name='id linha 1').fill('9007199254740995');r.get_by_role('button',name='Aplicar edição ao texto').click();expect(r.locator('textarea')).to_have_value(re.compile('9007199254740995'));checks.append('JSON editar número longo')
 r=go('alterar');r.get_by_role('button',name='Simular').click();expect(r.get_by_text('"affected": 1',exact=False)).to_be_visible();r.get_by_placeholder('Digite ALTERAR TESTE').fill('ALTERAR TESTE');r.get_by_role('button',name='Aplicar no TESTE').click();expect(r.get_by_text('"applied": true',exact=False)).to_be_visible();r=go('backups');r.get_by_role('button',name='Listar').click();expect(r.get_by_text('sha256',exact=False)).to_be_visible();r.get_by_placeholder('DESFAZER TESTE').fill('DESFAZER TESTE');r.get_by_role('button',name='Desfazer última mudança').click();expect(r.get_by_text('"ok": true',exact=False)).to_be_visible();checks.append('prévia, aplicação, backup e desfazer')
 r=go('busca');r.get_by_placeholder('Ex.: pago').fill('pago');r.get_by_role('button',name='Pesquisar').click();expect(r.get_by_text('pedidos.status: 2')).to_be_visible();checks.append('busca parametrizada')
 r=go('arquivo');r.locator('input[type=file]').set_input_files({'name':'dados.csv','mimeType':'text/csv','buffer':b'id,valor\n001,10\n002,20'});r.get_by_role('button',name='Importar arquivo').click();expect(r.get_by_text('ARQUIVO — cópia',exact=False)).to_be_visible();r.get_by_role('button',name='Consultar',exact=True).click();expect(r.locator('table')).to_be_visible();checks.append('importar CSV e consultar')
 r=go('planilha');r.locator('input[type=file]').set_input_files(str(ROOT/'testes/dados/planilha_teste.xlsx'));r.get_by_role('button',name='Analisar',exact=True).click();expect(r.get_by_text('achados',exact=False).first).to_be_visible(timeout=15000);checks.append('planilha XLSX')
 r=go('novo');r.get_by_placeholder('nome_tabela').fill('clientes2');r.get_by_role('button',name='Gerar DDL').click();expect(r.get_by_text('CREATE',exact=False).first).to_be_visible();checks.append('geração DDL')
 r=go('padroes');r.get_by_role('button',name='Carregar padrões e esquema').click();expect(r.locator('select').nth(1)).to_have_value('contar');r.get_by_role('button',name='Gerar e conferir').click();expect(r.get_by_text('SELECT COUNT(*)',exact=False)).to_be_visible();r.get_by_role('button',name='Executar proposta conferida em TESTE').click();expect(r.locator('table')).to_be_visible();checks.append('padrões SQL e execução')
 r=go('replica');r.get_by_role('button',name='Gerar DBML sem dados').click();expect(r.get_by_text('Table',exact=False).last).to_be_visible();checks.append('DBML da estrutura')
 r=go('clone');r.locator('textarea').fill('Código\tValor\n007\t10');r.get_by_role('button',name='Inferir estrutura').click();expect(r.get_by_text('CREATE TABLE',exact=False)).to_be_visible();checks.append('clone por grade revisada')
 r=go('receitas');r.get_by_role('button',name='Carregar catálogo').click();expect(r.locator('select option').first).to_be_attached();r.locator('select').select_option('somar');r.get_by_role('button',name='Propor',exact=True).click();expect(r.get_by_text('pending',exact=True)).to_be_visible();r.get_by_role('button',name='Executar bancada').click();expect(r.get_by_text('validated',exact=True)).to_be_visible();r.get_by_placeholder('APROVAR RECEITA').fill('APROVAR RECEITA');r.get_by_role('button',name='Aprovar recomendação').click();expect(r.get_by_text('active',exact=True)).to_be_visible();checks.append('portão de receitas supervisionadas')
 r=go('auditoria');r.get_by_role('button',name='Auditar',exact=True).click();expect(r.get_by_text('declared_relations',exact=False)).to_be_visible();r.get_by_role('button',name='Mapa de relações').click();expect(r.get_by_text('pedidos → clientes',exact=False)).to_be_visible();r.get_by_role('button',name='Histórico de transformações TESTE').click();expect(r.locator('table')).to_be_visible();checks.append('auditoria, relações e histórico')
 r=go('visualsql');r.get_by_role('button',name='Gerar consulta').click();expect(r.get_by_text('SELECT',exact=False).last).to_be_visible();r.get_by_role('button',name='Executar última proposta').click();expect(r.locator('table')).to_be_visible();checks.append('construtor visual')
 r=go('otimizacao');r.get_by_role('button',name='Comparar correção').click();expect(r.get_by_text('equivalent',exact=False)).to_be_visible();r.get_by_role('button',name='Recomendar índice').click();expect(r.get_by_text('CREATE INDEX',exact=False)).to_be_visible();checks.append('correção e índice')
 r=go('migracao');r.get_by_role('button',name='Propor migração reversível').click();expect(r.get_by_text('ALTER TABLE',exact=False)).to_be_visible();r.get_by_role('button',name='Converter estrutura / exportar JSON').click();expect(r.get_by_text('CREATE TABLE',exact=False)).to_be_visible();checks.append('migração e conversão')
 r=go('privacidade');r.get_by_role('button',name='Gerar cópia suprimida').click();expect(r.get_by_text('[removido]',exact=False)).to_be_visible();r.get_by_role('button',name='Gerar dados fictícios').click();expect(r.get_by_text('cliente_ficticio',exact=False)).to_be_visible();checks.append('privacidade e sintéticos')
 r=go('grafo');r.get_by_role('button',name='Carregar aprendizado').click();expect(r.get_by_text('Separar mudanças de forma e sentido')).to_be_visible();checks.append('grafo de regras')
 page.locator('#btTour').click();expect(page.get_by_role('dialog')).to_be_visible();page.get_by_role('button',name='Fechar',exact=True).click();checks.append('tour')
 page.locator('#btVisual').click();checks.append('tema')
 page.locator('#btVisual').click();page.locator('#btVisual').click();page.locator('#btVisual').click()
 go('auditoria');page.locator('#tela-auditoria').get_by_role('button',name='Auditar',exact=True).click();expect(page.locator('#tela-auditoria').get_by_text('declared_relations',exact=False)).to_be_visible();page.screenshot(path=os.environ.get('SQLP_SCREENSHOT','/tmp/sqlp-final.png'))
 r=go('auditoria');r.get_by_role('button',name='Medir evidência de relação').click();expect(r.get_by_text('target_unique_nonnull',exact=False)).to_be_visible();checks.append('evidência de relação')
 r=go('migracao');r.get_by_role('button',name='Validar migração em cópia').click();expect(r.get_by_text('"verified": true',exact=False)).to_be_visible();checks.append('migração validada em cópia')
 page.set_viewport_size({'width':390,'height':844});page.evaluate("App.abrir('inicio')");assert page.locator('body').evaluate("e=>e.classList.contains('nav-closed')");page.locator('#btNav').click();page.locator('[data-aba=json]').click();expect(page.locator('#tela-json')).to_be_visible();checks.append('menu mobile e responsividade')
 assert not errors,errors
 print(json.dumps({'checks':checks,'total':len(checks),'page_errors':errors},ensure_ascii=False,indent=2));b.close()
 if s.FILE_DB:s.FILE_DB.close()
 s.DB.close()
