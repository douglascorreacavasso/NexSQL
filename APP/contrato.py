"""Contrato local executável. Não assume a API interna do VIGIA instalado no PC."""
import pathlib,subprocess,sys,json,shutil
ROOT=pathlib.Path(__file__).parent

def validar():
    jobs=[[sys.executable,'-m','unittest','discover','-s','testes','-p','test_servidor.py']]
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_avancado.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_bateria.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_v4.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_final.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_memoria_investigativa.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_grafo.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_cardinalidade.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_engenharia_reversa.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_estrategias.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_negocio.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_receitas_investigativas.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_glossario.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_cofre.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_tradutor_contextual.py'])
    if shutil.which('node'):jobs.append(['node','testes/t_pseudonimos.js'])
    if shutil.which('node'):jobs.extend([['node','testes/t_aula.js'],['node','testes/t_novos.js'],['node','testes/t_caso_corporativo.js'],['node','testes/t_investigacao_dinamica.js'],['node','testes/t_fotografias.js'],['node','testes/t_grafo.js'],['node','testes/t_linhagem.js'],['node','testes/t_cardinalidade.js'],['node','testes/t_temporal.js'],['node','testes/t_planejador.js'],['node','testes/t_autocritica.js'],['node','testes/t_evolucao.js'],['node','testes/t_preventivo.js'],['node','testes/t_auditoria.js'],['node','testes/t_intencao.js'],['node','testes/t_negocio.js'],['node','testes/t_causa_raiz.js'],['node','testes/t_filtros.js'],['node','testes/t_complexos.js'],['node','testes/t_receitas_investigativas.js'],['node','testes/t_hipoteses.js'],['node','testes/t_qualidade.js'],['node','testes/t_cooperacao.js']])
    if shutil.which('node'):jobs.append(['node','testes/t_investigacao_direta.js'])
    if shutil.which('node'):jobs.append(['node','testes/t_analise_rapida.js'])
    if shutil.which('node'):jobs.append(['node','testes/t_organizador.js'])
    if shutil.which('node'):jobs.append(['node','testes/t_auditoria026.js'])
    if shutil.which('node'):jobs.append(['node','testes/t_traducao_pt.js'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_traducao_pt.py'])
    if shutil.which('node'):jobs.append(['node','testes/t_dialetos.js'])
    if shutil.which('node'):jobs.append(['node','testes/t_equivalencia.js'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_dicionario.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_correcoes_traducao.py'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_auditoria033.py'])
    if shutil.which('node'):jobs.append(['node','testes/t_auditoria033.js'])
    jobs.append([sys.executable,'-m','unittest','discover','-s','testes','-p','test_tradutor034.py'])
    results=[]
    for job in jobs:
        p=subprocess.run(job,cwd=ROOT,capture_output=True,text=True,timeout=90)
        # Legacy course runner reports errors in stdout rather than exit code.
        ok=p.returncode==0 and ('erros:' not in p.stdout or 'erros: 0' in p.stdout)
        results.append({'command':job,'ok':ok,'stdout':p.stdout,'stderr':p.stderr})
    return {'ok':all(x['ok'] for x in results),'node_available':bool(shutil.which('node')),'results':results}
if __name__=='__main__':
    r=validar();print(json.dumps(r,ensure_ascii=True,indent=2));sys.exit(0 if r['ok'] else 1)
