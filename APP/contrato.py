"""Contrato local executável. Não assume a API interna do VIGIA instalado no PC."""
import pathlib,subprocess,sys,json,shutil
ROOT=pathlib.Path(__file__).parent

def validar():
    jobs=[[sys.executable,'-m','unittest','discover','-s','testes','-p','test_servidor.py']]
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_avancado.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_bateria.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_v4.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_final.py'])
    if shutil.which('node'):jobs.extend([['node','testes/t_aula.js'],['node','testes/t_novos.js']])
    results=[]
    for job in jobs:
        p=subprocess.run(job,cwd=ROOT,capture_output=True,text=True,timeout=90)
        # Legacy course runner reports errors in stdout rather than exit code.
        ok=p.returncode==0 and ('erros:' not in p.stdout or 'erros: 0' in p.stdout)
        results.append({'command':job,'ok':ok,'stdout':p.stdout,'stderr':p.stderr})
    return {'ok':all(x['ok'] for x in results),'node_available':bool(shutil.which('node')),'results':results}
if __name__=='__main__':
    r=validar();print(json.dumps(r,ensure_ascii=True,indent=2));sys.exit(0 if r['ok'] else 1)
