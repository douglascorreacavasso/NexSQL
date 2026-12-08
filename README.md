# NexSQL

Aplicativo local para Windows baseado no projeto **SQL Perspectiva**.

## O que mudou nesta entrega
- Visual renovado: vidro, azul neon, aparência futurista e animações suaves.
- Execução principal em **janela própria do Windows** com o nome **NexSQL**.
- O navegador externo deixou de ser o fluxo padrão. Agora ele só existe como modo legado.
- Inicializador único na raiz: `INICIAR.bat`.
- Ícone e identidade visual preservados a partir do logo já existente no projeto.

## Como executar
1. Extraia o ZIP inteiro.
2. Clique em `INICIAR.bat`.
3. O instalador valida Python 3.11+ e cria um ambiente exclusivo.
4. Se necessário, instala automaticamente a dependência `pywebview` para abrir a janela local.
5. O programa abre como aplicativo local do Windows.

## Observação importante
O núcleo ainda usa um servidor interno local para a comunicação entre interface e motores, mas **ele não deve abrir o navegador** no uso normal. A interface é encapsulada em uma janela do aplicativo.

## GitHub Pages
Publique os arquivos deste ZIP diretamente na raiz do repositório e habilite Pages nessa raiz. O `index.html` público oferece `downloads/NexSQL_Windows.zip`; a interface local está em `APP/web/index.html`.

## Identidade
O símbolo original foi extraído da prancha `assets/logo.png` e convertido para PNG e ICO multirresolução. A janela usa WinForms/Icon e identificação própria do aplicativo. O executável experimental utiliza o mesmo ICO.
