"""Interface de chamada local, sem acesso ao banco real. Entrada e saída JSON."""
import json,sys
import servidor as s
ROUTES={'json2tab':'/api/json/table','tab2json':'/api/json/rebuild','json_reparo':'/api/json/repair','consulta_teste':'/api/query','comparar_teste':'/api/compare','criar_ddl':'/api/design','pergunta_guiada':'/api/pattern/question','gerar_padrao':'/api/pattern/build','executar_padrao_teste':'/api/pattern/query','esquema_dbml':'/api/schema/dbml','inferir_tabela':'/api/clone/infer'}
if __name__=='__main__':
 try:
  req=json.load(sys.stdin);route=ROUTES[req['action']];data=req.get('data',{});print(json.dumps({'ok':True,'result':s.dispatch(route,data)},ensure_ascii=True))
 except Exception as e:
  print(json.dumps({'ok':False,'error':str(e)},ensure_ascii=True));sys.exit(1)
 finally:s.DB.close();s.SALES.close()
