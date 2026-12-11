"""Desktop viewport, loopback HTTP, screenshots using synthetic data only. No user SQL execution."""
import argparse,base64,io,json,os,pathlib,re,shutil,subprocess,sys,tempfile,urllib.request,urllib.error
from playwright.sync_api import sync_playwright,expect,Error as PlaywrightError
ROOT=pathlib.Path(__file__).resolve().parents[1]; PROJECT=ROOT.parent
parser=argparse.ArgumentParser();parser.add_argument('--prints',action='store_true');args=parser.parse_args()
with tempfile.TemporaryDirectory() as tmp:
 env={**os.environ,'SQLP_DATA_DIR':tmp};proc=subprocess.Popen([sys.executable,'-u','servidor.py','--no-browser'],cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  url=proc.stdout.readline().strip();assert url.startswith('http://127.0.0.1:'),url
  token=json.load(urllib.request.urlopen(url+'api/token',timeout=4))['token'];blocked=['sqlserver/query','sqlserver/schema','mysql/query','mysql/schema','query','compare','alter','file/query','v4/query','v4/correction','pattern/query','find','v4/migration_verify']
  for route in blocked:
   req=urllib.request.Request(url+'api/'+route,data=b'{}',headers={'Content-Type':'application/json','X-SQLP-Token':token})
   try:urllib.request.urlopen(req,timeout=4);raise AssertionError('Route accessible: '+route)
   except urllib.error.HTTPError as e:assert e.code==400 and 'Modo manual' in e.read().decode(),route
  with sync_playwright() as w:
   b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce');errs=[];failed=[];posts=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('request',lambda r:posts.append(r.url) if r.method=='POST' else None);p.on('response',lambda r:failed.append((r.status,r.url)) if r.status>=400 else None)
   transport='http'
   try:p.goto(url,wait_until='networkidle')
   except PlaywrightError as e:
    if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(e):raise
    transport='inline (Chromium bloqueou navegação localhost; HTTP verificado separadamente)'
    web=ROOT/'web';html=(web/'index.html').read_text(encoding='utf-8')
    html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (web/m[1]).read_text(encoding='utf-8')+'</style>',html)
    html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (web/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',html)
    html=html.replace('src="icone.png"','src="data:image/png;base64,'+base64.b64encode((web/'icone.png').read_bytes()).decode()+'"')
    p.close();p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce');p.on('pageerror',lambda e:errs.append(str(e)));p.on('request',lambda r:posts.append(r.url) if r.method=='POST' else None);p.set_content(html)
   r=p.locator('#tela-investigacao_direta');f=lambda k:r.locator('#nq-'+k);expect(r).to_be_visible();expect(f('sql')).to_be_visible();assert p.locator('[data-aba=mysql]').count()==0
   shots=PROJECT/'DOCUMENTACAO'/'PRINTS';shots.mkdir(exist_ok=True)
   def shot(name):
    if args.prints:
     from PIL import Image
     Image.open(io.BytesIO(p.screenshot(animations='disabled'))).save(shots/(name+'.webp'),quality=91,method=5)
   original="select a,b from [MinhaTabela] where status=0 and nome=N'  Pessoa A  '";f('sql').fill(original);r.get_by_role('button',name='Organizar SELECT',exact=True).click();expect(f('format-panel')).to_be_visible();expect(f('output')).not_to_contain_text('Resultado da análise');expect(f('sql')).to_have_value(original);organized=f('formatted').input_value();assert "N'  Pessoa A  '" in organized and '\n' in organized;shot('08_organizar_select');r.get_by_role('button',name='Aplicar no editor').click();expect(f('sql')).to_have_value(organized);r.get_by_role('button',name='Desfazer organização').click();expect(f('sql')).to_have_value(original);
   f('sql').fill('Querry = ""\nQuerry = Querry + " SELECT a,b FROM t WHERE status=0 "');r.get_by_role('button',name='Organizar SELECT',exact=True).click();assert f('formatted').input_value().count('Querry = Querry +')>1;shot('09_organizar_querry');f('sql').fill('SELECT a FROM outra');expect(f('format-panel')).not_to_be_visible();f('sql').fill("SELECT 'aberto");r.get_by_role('button',name='Organizar SELECT',exact=True).click();expect(f('status')).to_contain_text('não fechado');expect(f('sql')).to_have_value("SELECT 'aberto");r.get_by_role('button',name='Limpar análise').click();p.locator('[data-aba=inicio]').click();p.locator('#inEntrada').fill('SELECT id,nome FROM t');p.locator('#tela-inicio').get_by_role('button',name='Organizar SELECT',exact=True).click();expect(f('format-panel')).to_be_visible();expect(f('sql')).to_have_value('SELECT id,nome FROM t');r.get_by_role('button',name='Limpar análise').click();
   shot('01_analise_rapida');f('sql').fill('SELECT p.ID_FUNCIONARIO, p.NOME, s.STATUS\nFROM funcionarios p\nLEFT JOIN envios s ON s.ID_FUNCIONARIO = p.ID_FUNCIONARIO\nWHERE p.UNIDADE = 110;');r.get_by_role('button',name='Analisar',exact=True).click();expect(f('status')).to_contain_text('Análise concluída');
   r.get_by_text('Adicionar resultado do SELECT (opcional)',exact=True).click();f('result').fill('ID_FUNCIONARIO\tNOME\tSTATUS\n001\tPessoa A\t0\n001\tPessoa A\t0\n002\tPessoa B\t3\n003\tPessoa C\tNULL');r.get_by_role('button',name='Analisar com resultado').click();expect(f('output')).to_contain_text('3 pessoas distintas');expect(f('output')).to_contain_text('1 linhas integralmente repetidas');shot('02_resultado_colado');
   f('result').fill('ID_FUNCIONARIO\tNOME\tSTATUS\n001\tPessoa A\t0');expect(f('output')).to_have_class('nq-stale');f('result').fill('ID_FUNCIONARIO\tNOME\tSTATUS\n001\tPessoa A\t0\n001\tPessoa A\t0\n002\tPessoa B\t3\n003\tPessoa C\tNULL');r.get_by_role('button',name='Analisar com resultado').click();
   r.get_by_text('Adicionar resultado do SELECT (opcional)',exact=True).click();r.get_by_text('Adicionar objetivo, diferença ou hipótese (opcional)',exact=True).click();f('goal').fill('deveria trazer 2 pessoas');r.get_by_role('button',name='Reanalisar',exact=True).click();expect(f('output')).to_contain_text('Esperado: 2 · Encontrado: 3');f('output').scroll_into_view_if_needed();shot('03_diagnostico');assert abs(p.locator('#topo').bounding_box()['y'])<2,'Header desapareceu na rolagem';
   r.get_by_text('Extrair dados de tabelas',exact=True).click();f('tables').locator('input[value=envios]').uncheck();r.get_by_role('button',name='Gerar consultas para as tabelas encontradas').click();expect(f('queries')).to_contain_text('funcionarios');assert f('queries').locator('textarea').count()==1;f('queries').scroll_into_view_if_needed();shot('04_geracao_select');
   r.get_by_text('Informar erro de execução (opcional)',exact=True).click();f('error').fill('Mensagem 8124, Nível 16');r.get_by_role('button',name='Analisar erro',exact=True).click();expect(f('output')).to_contain_text('COUNT(*)');f('output').scroll_into_view_if_needed();shot('05_erro_sql');
   r.get_by_role('button',name='Abrir investigação avançada (3 listas e cruzamento)').click();expect(r.locator('#nd-original')).to_have_value(f('sql').input_value());r.locator('.nd-advanced').scroll_into_view_if_needed();shot('06_investigacao_avancada');
   r.get_by_role('button',name='Limpar análise',exact=True).click();expect(f('sql')).to_have_value('');expect(f('output')).not_to_have_text('Resultado da análise');
   f('sql').fill('SELECT id, situacao FROM exemplo');r.get_by_text('Adicionar resultado do SELECT (opcional)',exact=True).click();r.locator('.nq-main input[type=file]').set_input_files({'name':'exportacao.tsv','mimeType':'text/plain','buffer':'id\tsituacao\n001\t0\n002\tNULL'.encode('utf-16')});expect(f('status')).to_contain_text('utf-16le');r.get_by_role('button',name='Analisar com resultado').click();f('person').select_option('id');f('statuscol').select_option('situacao');r.get_by_role('button',name='Analisar com resultado').click();expect(f('output')).to_contain_text('2 pessoas distintas');expect(f('output')).to_contain_text('0: 1');r.get_by_role('button',name='Limpar análise',exact=True).click();assert not posts,posts
   # check every available screen for mount failures and document horizontal overflow at two desktop sizes
   names=p.locator('#abas button[data-aba]').evaluate_all('(a)=>a.map(b=>({id:b.dataset.aba,name:b.innerText}))');issues=[]
   for size in [(1440,900),(1024,768)]:
    p.set_viewport_size({'width':size[0],'height':size[1]})
    for t in names:
     p.locator('[data-aba='+t['id']+']').click();panel=p.locator('#tela-'+t['id']);expect(panel).to_be_visible();assert 'Esta tela não abriu:' not in panel.inner_text(),t['id'];p.wait_for_timeout(40)
     if p.evaluate('document.documentElement.scrollWidth > innerWidth + 2'):issues.append((t['id'],size))
     if size[0]==1440:shot('tela_'+t['id'])
   assert not errs,errs;assert not issues,issues
   p.set_viewport_size({'width':1440,'height':900});p.locator('[data-aba=investigacao_direta]').click();p.locator('#btVisual').click();shot('07_tema_claro');expect(r).to_be_visible();b.close()
  print(json.dumps({'routes_blocked':len(blocked),'screens':len(names),'desktop_sizes':[1440,1024],'js_errors':errs,'overflow':issues,'http_errors':failed,'screenshots':len(list(shots.glob('*.webp'))) if args.prints else 0,'sql_execution':False,'transport':transport},ensure_ascii=False))
 finally:
  proc.terminate();proc.wait(timeout=5)
