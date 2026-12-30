# Pluma 44

No Debian do Termux, execute `bash debian.sh` nesta pasta com a pasta irmã `mobile/src/services` disponível. O instalador reaproveita Node e npm compatíveis ou baixa o Node 24 com npm no diretório pessoal, verifica o SHA-256 e executa os testes antes de publicar. Use `--rules-only` para o Firebase ou `--cloud-only` para o Worker. O login do Firebase deve administrar o projeto `eliseeo`. A conta Cloudflare precisa controlar `eliseeo.workers.dev` e permitir edição de Workers. A publicação atualiza o Worker `pluma-plums`.

O script lê as regras do Firestore padrão, guarda uma cópia privada em `~/.plums-backups`, insere ou atualiza apenas o bloco PLUMS44 e solicita a validação do Firebase. O bloco também inclui regras de leitura/envio para DMs limitadas aos dois participantes e criação atômica do servidor com o canal `geral`, além de leitura/envio em canais apenas para membros do servidor. A publicação é interrompida se a validação remota apontar erro. Se a versão mudou, interrompe a publicação. Regras já existentes continuam valendo por união. Revise permissões amplas preexistentes no console. Para reverter, publique a cópia salva no editor de regras após conferir se houve alterações posteriores. O script usa módulos internos do firebase-tools 15. Caso o CLI mude, confira os módulos antes de atualizar a dependência.

A versão 44 usa um identificador novo para os pares WebRTC. Atualize os dois aparelhos. Teste uma DM entre duas contas e um canal de voz como membro. Confirme áudio nos dois sentidos e encerramento. Confira se uma conta de fora não consegue ler participantes nem sinais.

Cada conta pode reservar explicitamente o próprio @ atual uma única vez. Alterar o nome social ou o perfil não muda a identidade reservada. Os outros aplicativos são uma prévia, sem login unificado por enquanto.

Para corrigir a configuração do Kado sem alterar as regras Firebase, execute `bash debian.sh --refresh` no Debian do Termux: o comando atualiza endpoint HTTPS, ID do modelo e chave Kado como Secrets, publica o Worker e preserva as chaves de fallback existentes. Para publicar somente as regras Firestore (votos, interesse em eventos e respostas encadeadas incluídos), execute `bash debian.sh --rules-only`.

O Worker verifica o token Firebase e usa segredos de servidor. Kado é o modelo principal: o setup do Termux solicita a URL HTTPS completa do endpoint OpenAI-compatible, o ID do modelo e a chave, guardando os três como Secrets na Cloudflare. Se Kado falhar ou atingir limite, o roteador tenta Groq e depois Gemini; configure as chaves desses provedores como Secrets `GROQ_API_KEY` e `GEMINI_API_KEY` para habilitar o fallback. O endpoint Kado deve aceitar `POST /chat/completions` no formato OpenAI e retornar `choices[0].message.content`. O limite local por ponto de presença é de 8 perguntas por minuto por UID e 60 compartilhadas. Não é teto de gastos. Configure também cotas em cada provedor. O Worker recebe a pergunta e até duas trocas anteriores. Não registre corpos, tokens ou chaves. O app salva até 24 respostas por conversa e lista as 50 conversas mais recentes. As mensagens ficam no Firestore até exclusão. No teste de produção, confira que o histórico da conta A não aparece em B e que cada modelo consegue responder.


A pesquisa web da Pluma usa Tavily. Configure a chave como Secret `TAVILY_API_KEY` no Worker Cloudflare; o instalador `bash debian.sh --refresh` solicita essa chave se ainda não existir. A chave permanece somente no backend e nunca deve ser incluída no APK. Sem a chave, o chat continua funcionando, mas não injeta resultados de pesquisa. O endpoint usado é `POST https://api.tavily.com/search`, com pesquisa básica e até seis resultados.


## Imagens com Cloudflare Workers AI

O Worker usa o binding `AI` configurado em `wrangler.toml`; não é necessária uma API Key separada para esses modelos.
- Geração de imagens: `@cf/black-forest-labs/flux-1-schnell`.
- Análise de fotos: `@cf/meta/llama-3.2-11b-vision-instruct`; Gemini permanece como alternativa.
- Antes da primeira utilização do modelo Llama Vision, o titular da conta deve aceitar a licença e a política de uso da Meta no fluxo oficial da Cloudflare.
- Workers AI tem franquia e cobrança conforme a conta; acompanhe consumo e limites no painel Cloudflare.
