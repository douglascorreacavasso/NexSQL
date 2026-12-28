from tempfile import TemporaryDirectory
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
import os,sys,json
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
with TemporaryDirectory(prefix="nexsql-cain-ui-") as t:
 os.environ["SQLP_DATA_DIR"]=t
 import servidor
 s=ThreadingHTTPServer(("127.0.0.1",0),servidor.Handler);th=Thread(target=s.serve_forever,daemon=True);th.start()
 base=f"http://127.0.0.1:{s.server_port}/"
 try:
  with sync_playwright() as w:
   b=w.chromium.launch(channel="msedge",headless=True)
   c=b.new_context(viewport={"width":1440,"height":1000});ext=[]
   def filter(r):
    if r.request.url.startswith(base):return r.continue_()
    ext.append(r.request.url);r.abort()
   c.route("**/*",filter);page=c.new_page();errs=[];page.on("pageerror",lambda e:errs.append(str(e)))
   page.goto(base)
   page.locator('[data-aba=investigacao_direta]').click()
   page.evaluate("App.definirEsquema('CREATE TABLE items (STD_ID_PERSON INTEGER, status INTEGER);')")
   page.evaluate("App.estado.dialeto='sqlite'")
   r=page.locator('#tela-investigacao_direta');f=lambda i:r.locator('#nq-'+i)
   f('sql').fill('SELECT STD_ID_PERSON, status FROM items')
   r.get_by_text('Adicionar resultado do SELECT (opcional)',exact=True).click()
   f('result').fill('STD_ID_PERSON\tstatus\n1\t0\n1\t1\n2\t0')
   r.get_by_text('Adicionar objetivo, diferença ou hipótese (opcional)',exact=True).click()
   f('goal').fill('deveria trazer 3 pessoas')
   r.get_by_role('button',name='Reanalisar',exact=True).click()
   expect(f('output')).to_contain_text('Esperado: 3 · Encontrado: 2')
   expect(f('cain').locator('pre')).to_have_count(3,timeout=30000)
   for q in f('cain').locator('pre').all():assert 'COUNT(' in q.inner_text() and 'SELECT' in q.inner_text()
   f('cain').get_by_role('button',name='Útil',exact=True).first.click()
   expect(f('status')).to_contain_text('registrada: 1')
   expected={'total_rows':'3','null_rows':'0','distinct_keys':'2','duplicate_rows':'1'}
   for field in f('cain').locator('input[type=number]').all():field.fill(expected[field.get_attribute('placeholder')])
   f('cain').locator('input[type=checkbox]').check()
   f('cain').get_by_role('button',name='Validar contagens para CAIN').click()
   expect(f('cain')).to_contain_text('Evidência coerente; rede cold_start; amostras 1')

   assert f('corrected').input_value()==''
   assert f('sql').input_value()=='SELECT STD_ID_PERSON, status FROM items'
   page.screenshot(path=str(root.parent/'QA-NEXSQL-CAIN.png'),full_page=True,animations='disabled')
   # No data from older analysis should be rendered after edits.
   f('sql').fill('SELECT 1')
   expect(f('cain')).not_to_be_visible()
   assert not errs,errs
   assert all(x.startswith('http://me.kis.v2.scr.kaspersky-labs.com/') for x in ext),ext
   b.close()
   proof={"real_http_ui":True,"alternatives":3,"automatic_mismatch":True,"feedback":True,"manual_neural_evidence_cold_start":True,"original_unchanged":True,"stale_guard":True,"external_sent":0,"blocked_antivirus":len(ext),"page_errors":len(errs)}
   (root.parent/'PROOF-UI.json').write_text(json.dumps(proof,indent=2),'utf-8')
   print(json.dumps(proof))
 finally:s.shutdown();s.server_close();th.join(5)

