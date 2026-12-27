# Pluma 44

No Debian do Termux, execute `bash debian.sh` nesta pasta com a pasta irmã `mobile/src/services` disponível. O instalador reaproveita Node e npm compatíveis ou baixa o Node 24 com npm no diretório pessoal, verifica o SHA-256 e executa os testes antes de publicar. Use `--rules-only` para o Firebase ou `--cloud-only` para o Worker. O login do Firebase deve administrar o projeto `eliseeo`. A conta Cloudflare precisa controlar `eliseeo.workers.dev` e permitir edição de Workers. A publicação atualiza o Worker `pluma-plums`.

O script lê as regras do Firestore padrão, guarda uma cópia privada em `~/.plums-backups`, insere ou atualiza apenas o bloco PLUMS44 e solicita a validação do Firebase. Se a versão mudou, interrompe a publicação. Regras já existentes continuam valendo por união. Revise permissões amplas preexistentes no console. Para reverter, publique a cópia salva no editor de regras após conferir se houve alterações posteriores. O script usa módulos internos do firebase-tools 15. Caso o CLI mude, confira os módulos antes de atualizar a dependência.

A versão 44 usa um identificador novo para os pares WebRTC. Atualize os dois aparelhos. Teste uma DM entre duas contas e um canal de voz como membro. Confirme áudio nos dois sentidos e encerramento. Confira se uma conta de fora não consegue ler participantes nem sinais.

Cada conta pode reservar explicitamente o próprio @ atual uma única vez. Alterar o nome social ou o perfil não muda a identidade reservada. Os outros aplicativos são uma prévia, sem login unificado por enquanto.

O Worker verifica o token Firebase e usa segredos de servidor. O limite local por ponto de presença é de 8 perguntas por minuto por UID e 60 compartilhadas. Não é teto de gastos. Configure também cotas em cada provedor. Fusão pode consumir até quatro requisições. O Worker recebe a pergunta e até duas trocas anteriores. Não registre corpos, tokens ou chaves. O app salva até 24 respostas por conversa e lista as 50 conversas mais recentes. As mensagens ficam no Firestore até exclusão. No teste de produção, confira que o histórico da conta A não aparece em B e que cada modelo consegue responder.
