# Revisão da distribuição

- Falha reportada: UnauthorizedAccess em script PowerShell baixado e não assinado. O novo INICIAR.bat utiliza exclusivamente CMD, WinGet (somente se necessário) e o interpretador Python. Não modifica políticas de segurança.
- Um BAT na raiz. A receita experimental de compilação fica em DISTRIBUICAO. APP contém todos os motores e testes. Os 18 protótipos antigos TELAS_V2 e suas imagens foram excluídos da distribuição, não eram dependências de execução. Pesquisas e registros históricos permanecem separados na documentação.
- Regressão: contrato Python executado no ambiente Linux, 7 grupos aprovados (5 Python e 2 Node). Inicializador Python validado criando ambiente virtual novo e reutilizando-o em segunda execução, em pasta temporária isolada. Não foi executado CMD/WinGet no Windows.
- Página pública: index.html separado da interface local APP/web/index.html. Link relativo para o ZIP de execução em downloads. Nenhum endereço de repositório foi presumido.
- O código dos motores permanece inalterado; esta é uma revisão de instalação e organização.
