# Instalação e execução do NexSQL

## Fluxo oficial
- Execute **INICIAR.bat**.
- O script procura Python 3.11 ou superior.
- Se não encontrar, tenta instalar automaticamente uma versão compatível pelo WinGet.
- Em seguida, cria um ambiente virtual exclusivo em `%LOCALAPPDATA%\NexSQL\venv`.
- Por fim, instala a dependência de interface local `pywebview` e abre o aplicativo em janela própria.

## Modo legado
O modo navegador foi mantido apenas para contingência técnica. Ele não é o fluxo recomendado.

## Nome do programa
**NexSQL**

Subtítulo técnico: **SQL Perspectiva**.

## Validação desta entrega
A instalação e o ícone da barra de tarefas precisam de confirmação em Windows real. A compilação em DISTRIBUICAO é experimental; o ZIP inclui código e inicializador, não um EXE compilado. A janela usa WebView2; o servidor interno é encerrado quando a janela fecha.

## V37 — modo manual
A tela Análise rápida abre no início. O servidor local é somente o suporte da interface e da memória: as rotas de execução de SQL e conexão externa estão bloqueadas. A versão de download contém fonte e inicializador, não executável assinado. Dados existentes permanecem no diretório local; a atualização não os exclui.

## V38 — organização independente
A tela inicial oferece **Organizar SELECT** (Ctrl+Shift+Enter) e **Analisar** (Ctrl+Enter). A organização apenas gera uma prévia, sem análise, conexão ou execução. O instalador e o diretório de dados da V37 permanecem inalterados.
