# Origem e dependências

- Código anterior preservado: RAR fornecido pelo usuário, PROGRAMA_V1. Direitos do projeto original não foram alterados; nenhuma licença nova do projeto foi atribuída.
- Código novo desta revisão: módulos de backend Python e interface JS/CSS, testes e documentação.
- Runtime local: Python 3.11+ com sqlite3, bibliotecas padrão e navegador moderno. Não há pacote Python externo obrigatório.
- PyMySQL (MIT): opcional para conector MySQL/MariaDB. Versão sugerida 1.1.2; pacote não baixado nem incluído, compatibilidade com servidores reais não verificada. Consulte a licença original do pacote ao instalar.
- Node.js, Playwright, Chromium, openpyxl: ferramentas de validação opcionais; não redistribuídas. openpyxl foi usado para confirmar o XLSX gerado.
- Referências antigas em DOCUMENTACAO/REFERENCIAS/INDICE.md preservadas; protótipos removidos. Clones de terceiros do RAR original não são necessários ao aplicativo e não foram redistribuídos. Não executar scripts de terceiros sem revisão. Pesquisa e plano históricos mantêm suas referências e eventuais informações de licença não verificadas.

V3: cryptography (Apache-2.0/BSD-3-Clause conforme distribuição) 46.0.4 foi usada na bancada; não incluída. Tesseract (Apache-2.0) e Pillow (HPND) opcionais, usados em teste OCR sintético; não incluídos. pyodbc (MIT), Microsoft ODBC Driver 18 (licença própria da Microsoft) são dependências externas opcionais não homologadas nem redistribuídas. Verificar os termos da versão efetivamente instalada. README não atribui licença ao código original.
