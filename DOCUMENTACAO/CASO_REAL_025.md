# Caso real 025 — Segurança da memória investigativa

## Uso
1. Feche outras instâncias, especialmente versões anteriores. Abra Segurança da memória.
2. Escolha uma senha exclusiva (mín. 12 caracteres), repita e digite `ATIVAR COFRE`. A base SQLite atual é copiada para um cofre cifrado, sem eliminar o original. A partir daí o servidor 025 não usa o SQLite aberto para investigações.
3. Verifique casos e glossário, exporte o backup integral `.nexvault`, teste a restauração em outro diretório vazio (configure `SQLP_DATA_DIR` antes de abrir o servidor). Não compartilhe esse backup: contém todos os clientes.
4. Só então, se autorizado, digite `REMOVER COPIA ABERTA`. A operação compara as linhas antigas com as do cofre e recusa divergências ou sidecars. Se casos foram removidos depois da migração, pode recusar a retirada mesmo quando intencional. A exclusão é lógica, não apagamento seguro. Revise também cópias antigas de outras versões, backups, exportações e pastas migradas.
5. Bloqueie e recarregue ao sair. A senha não é armazenada; sem ela não há recuperação. A chave fica na memória do processo desbloqueado. A expiração de 15 minutos é aplicada na próxima operação, não por limpeza física da RAM; outras abas podem manter resultados já exibidos. Feche o programa ao terminar.

## Implementação
- AES-256-GCM, nonce aleatório de 96 bits por gravação, scrypt N=131072/r=8/p=1 com salt aleatório de 128 bits. Usa `cryptography`; inicializador tenta instalar a dependência se ausente. Sem ela, cofre protegido não abre em claro.
- SQLite em memória, serialização integral de até 10 MiB, escrita em temporário cifrado, fsync e substituição atômica; marcador de proteção impede fallback se arquivo cifrado desaparecer. O lock de arquivo coordena processos 025 (não versões antigas). Backup integral é a própria imagem autenticada. Não há sobrescrita de base em restauração. Em caso de falha durante ativação, a cópia anterior permanece; se marcador existir sem cofre, recuperar em diretório separado.
- Auditoria local de alterações bem-sucedidas (tipo e data, últimos 1000 eventos; exibição dos últimos 100). Não é log inviolável, não autentica identidade, não registra todas as leituras ou acessos malsucedidos.
- Pseudonimização de matriz JSON local no navegador: nomes e todos os valores não nulos são substituídos por identificadores aleatórios por coluna e por exportação. Preserva igualdade intra-coluna, nulos e linhas repetidas, mas não tipos nem relações entre colunas. Não garante anonimato (frequência e ordem permanecem); não envia dados a servidor e não grava mapa. Não substitui políticas de tratamento de dados pessoais.

## Validação
38 conjuntos de regressão, 7 testes específicos Python, 10 verificações JS; Chromium inline com bridge ao backend (ativação, download binário, auditoria, pseudonimização, bloqueio/desbloqueio). Navegação HTTP no Chromium bloqueada por política da bancada; teste HTTP Python separado. Ver relatórios CASO_REAL_025*.

## Limites
Protege somente `investigacoes.sqlite` migrado, incluindo casos, regras, glossário, metadados e receitas. Não protege arquivos antigos, grafo de aprendizado separado, outros arquivos, downloads, dados em tela, memória RAM/swap, credenciais de conexões ou backups anteriores. Não constitui controle de acesso individual por cliente: uma senha desbloqueia toda a base no processo local. Não há proteção contra malware ou usuário com acesso ao processo desbloqueado. Não há rotação de senha nem recuperação automática; não há homologação Windows, avaliação externa de segurança, teste de perda física de energia ou banco de produção. O limite de 10 MiB do cofre pode exigir outra estratégia de armazenamento para bases grandes. A restauração deve ocorrer em diretório separado vazio; não substitui a base existente. As traduções SQL não mudaram.
