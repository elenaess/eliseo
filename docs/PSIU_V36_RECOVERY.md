# Recuperação do Psiu / APK 36

Branch de recuperação, sem publicação ou alteração na main. A finalidade é recuperar a aplicação antes de qualquer rebranding.

## Evidência

- Base: commit 7c3ec89497cccd647814378304a4953bd54908bc.
- APK original fornecido pelo proprietário: versionCode 36, versionName 0.1.0-alpha, package com.eliseo.app, minSdk 24, targetSdk 36, compileSdk 37.
- SHA-256 do APK: a71a5f68199d0168f9c2fe8605cf0b494cfa919b03476430f28c2feb3af215ce.
- Hermes v98: source hash 0b5f3f51f534283a4dc8a1b011b3763db53b181e, 26.485 funções, 44.086 strings.
- Desmontado localmente com um hermesc da mesma versão (1.0.0, HBC 98), usando -b -dump-bytecode.
- Os catálogos foram recuperados dos buffers de chaves/valores de objetos Hermes, com as quatro estruturas idênticas (50 grupos; 813 entradas por idioma). Não foram traduzidos novamente.
- APK, bundle compilado, dumps integrais, assinaturas privadas, identificadores sensíveis, hashes de contas beta e dados de credenciais não são anexados a este repositório público.

## Recuperado nesta etapa

| Parte | Estado |
| --- | --- |
| Catálogos pt-BR, en, es, fr | 3.252 valores extraídos literalmente e convertidos para TS |
| Motor de tradução | Reconstituído: normalização, fallback, plural, interpolação, formatação Intl, armazenamento local com migração da chave eliseo.language para psiu.language |
| Seleção de idioma | Tela editável, integrada à navegação e configurações; tab bar traduzida; restante do app ainda tem textos fixos |
| Salas de aula | Tipos e regras de apresentação para professor/monitor/aluno, contratos de avisos, atividades, materiais, eventos de notificação e alterações de cargo; ainda não integrados às telas ou às permissões do servidor |
| Conformidade etária | Contratos da API, classificação do sinal Google Play, bridge JS e decisões de acesso reconstituídos; mantidos isolados, sem modificar login/segurança |
| Drive | Quotas de 5 e 50 GiB verificadas; visualizador interno reconstituído, EPUB aceito no cliente; limite real permanece 5 GiB |
| Feed | Eventos, oportunidades, enquetes, quizzes e anexos reconhecidos e apresentados; contratos de composição e votação recuperados, sem escritas novas |

## Contratos de salas de aula

Coleções recuperadas: `servers/{serverId}/announcements`, `assignments` e `materials`, com ordenação decrescente por `createdAt`. Os campos, limites de texto e quatro eventos de notificação foram identificados no bytecode. O módulo puro monta os documentos e descreve as operações de troca de cargo (arrayUnion/arrayRemove); nenhum documento é lido ou escrito. A checagem local de IDs, eventos e cargos inválidos é uma validação defensiva adicionada na reconstrução, não uma autorização real.

## Reconstrução nativa Android (DEX)

As quatro classes próprias abaixo foram reconstruídas pela leitura de assinaturas, instruções e referências do DEX original. Os nomes públicos e códigos de erro observados foram mantidos; a implementação fonte é reconstituída, não o Kotlin original.

| Classe | Recuperação |
| --- | --- |
| EliseoCallForegroundService | Canal eliseo-call, notificação 6406, prioridade baixa, modo IN_COMMUNICATION e restauração ao sair |
| EliseoCallServiceModule | Métodos start, stop, setSpeakerphone; seleção de dispositivo Android 12+ e compatibilidade anterior |
| EliseoGoogleWalletModule | Métodos isAvailable e savePass, resultado de Activity 6407; JSON do passe, cancelamento e erros |
| PsiuAgeSignalsModule | requestAndCheck: solicita compartilhamento via Activity, consulta somente após SHARED; três estados, faixa inferior/superior e ageRangeSource; códigos de erro recuperados |

Registrados no pacote PsiuV36NativePackage. O APK declara as bibliotecas `com.google.android.play:age-signals:0.0.4` e `com.google.android.gms:play-services-pay:16.5.0` (ver arquivos properties dentro do APK); versões fixadas no Gradle. As assinaturas públicas foram comparadas com a [documentação Play Age Signals](https://developer.android.com/google/play/age-signals/request-age-signals) e [documentação Wallet](https://developers.google.com/wallet/generic/android). A configuração WebRTC passa a usar USAGE_VOICE_COMMUNICATION, valor 2 no DEX; a base usava USAGE_MEDIA.

O manifesto declara o serviço interno, não exportado, do tipo microphone. A tela de chamada existente inicia o serviço após obter microfone e entrar na sala; o coordenador JS serializa início/fim e impede que outra sessão encerre a atual. Quando o serviço é iniciado, o botão de alto-falante controla a rota de áudio em vez de mutar faixas remotas. Se o módulo estiver indisponível, mantém-se a alternativa anterior. Quando a chamada é encerrada, a desmontagem solicita parada do serviço. O início aceito pelo SO não confirma funcionamento do áudio.

Diferenças deliberadas em relação ao APK: START_NOT_STICKY em vez de START_STICKY, permissão de microfone checada e nenhuma reinicialização automática; seleção de rota expõe erros, não confirma sucesso em caso de falha; Wallet inicia na UI thread e limpa promise pendente ao invalidar a bridge. A exibição de eventos e oportunidades está recuperada no feed (ver próxima seção); continuam pendentes emissão de passes de um servidor confiável e interface de ingressos, deep links de perfil/responsável e integração do fluxo etário com login. Nenhuma idade é inventada e nenhum passe é emitido por esta etapa.

## Publicações de eventos e oportunidades

Identificadas as shapes Hermes 3323-3326 e 3302: documentos em `posts` com `kind: event` ou `kind: opportunity`, payload aninhado e interesse em `posts/{postId}/interests/{uid}`. Recuperados campos, tamanhos, validação de campos obrigatórios, tratamento de oportunidade voluntária e intenção de adicionar/remover interesse. O parser usa somente os tipos explícitos e seus objetos, com validação defensiva de strings e IDs (limites do tipo e modo de oportunidade são defensivos). Os serviços de leitura `feed.ts` e `media.ts` preservam o payload estruturado em vez de descartá-lo. Card de evento/oportunidade, busca de conteúdo e traduções foram integrados à tela de feed existente, sem adicionar consulta nova ao banco. O repost antigo perderia o conteúdo estruturado; a republicação desses tipos está desabilitada até recuperar o contrato correspondente. O código de composição é puro; novas escritas, interesse real, botão de ingresso e regras de autorização não foram ativados.

## Enquetes, quizzes, anexos e Drive

Shapes Hermes 3320–3322 confirmam os documentos de arquivo, enquete/questão e voto. Os arquivos têm `fileUrl`, `fileKey`, `fileName`, `fileSize` e `fileContentType`; enquetes/questões têm `choiceQuestion` (até 500 caracteres), `choiceOptions` (2 a 6 opções válidas) e `correctOptionId` (nulo para enquetes), além dos mesmos campos comuns do post. Cada voto é um documento em `posts/{postId}/votes/{uid}` com `optionId` e `votedAt`. A reconstrução adiciona validação defensiva de IDs, limite de texto das opções, tamanho e URL HTTPS; inclui agregação por ID do votante. São contratos puros, não chamadas ao banco. O feed reconhece os três novos tipos, apresenta enunciado/opções ou nome do arquivo, integra anexos ao visualizador e inclui seu texto na busca. Não expõe a resposta correta na interface. Votação, contagem ao vivo e composição ainda não ligadas ao backend.

A lista original de 23 extensões do Drive e os tipos MIME foram recuperados, incluindo EPUB; o mesmo helper é usado nas verificações do Drive e serviço de upload, mas a aceitação do worker ainda não foi testada. O visualizador classifica imagens, PDF, EPUB, texto/HTML/vídeo, Office e incompatíveis. A rota é compartilhada com o feed e usa as bibliotecas de leitura já declaradas no projeto. PDF/EPUB são baixados para cache temporário por visualização, com limpeza ao sair e sem persistir cache compartilhado entre contas; EPUB bloqueia scripts e popups. WebView de texto/vídeo desativa JavaScript, cookies de terceiros, armazenamento e acesso local, limitando navegações de página à mesma origem HTTPS (isso não garante isolamento de todos os subrecursos HTML). Office e formatos sem leitor usam abertura externa mediante toque, em vez de enviar a URL ao Google Docs automaticamente como no APK original. O leitor e o upload ainda precisam de teste em Android. Nenhuma alteração de quota, serviço remoto, publicação ou regra de armazenamento foi realizada.

## Decisões de segurança e limites

O APK tinha lógica de compatibilidade para contas legadas. A versão de recuperação **não trata ausência de perfil como conta antiga**, não aceita estado inconsistente, não fabrica sinais etários, não tenta conceder Plus por hash de e-mail, e não usa regras do cliente como autorização real. O backend, regras do Firestore e integrações do Google Play devem ser revisados antes de conectar esses módulos. A bridge JS devolve erro quando a implementação nativa estiver ausente.

Os oito caminhos HTTP e os nomes dos campos foram obtidos do bytecode; GET/POST e a estrutura das respostas precisam ser verificados com o worker real antes de ligar o cliente. Os testes de transporte usam mocks, não dados reais. Nenhum endpoint em produção foi chamado.

## Pendências de recuperação

- Validar os módulos Kotlin reconstruídos com Gradle e aparelho, especialmente áudio e permissões de serviço em Android 14+. Revisar deep links e API real de eventos/ingressos.
- Recuperação integral de chamadas, controles de volume, carteiras, servidores, materiais e tarefas de sala de aula, notificações, exclusão de conta, fluxos de idade/responsável; revisar o comportamento do código já existente.
- Levar a tradução às demais telas e verificar os contratos/segurança de Firestore, Workers e autenticação.
- Testar build Android e comparar contra APK 36 em um aparelho. Não mudar versionCode, app ID ou assinatura antes desta validação. O versionCode da base permanece 2; para atualização no Play será necessário um código superior ao maior já enviado (pelo menos 37 conforme evidência conhecida), além da chave de upload apropriada.

## Testes

No diretório mobile, com dependências instaladas: `node recovery-tests/v36.test.cjs`. Testa compilação TypeScript estrita dos módulos puros, 813 chaves por idioma, os valores do catálogo, classificação etária e permissões, limites de Drive, contratos de sala de aula, serialização de início/parada/roteamento de chamadas nativas com mocks, documentos de evento/oportunidade e interesses, enquetes/questões/votos, anexos, classificação de arquivos, validação de URL e chamadas HTTP mockadas. Nesta etapa: 3.484 verificações aprovadas.

As telas TSX e arquivos adaptadores foram verificados por transpilação de sintaxe, mas não foi executado o build Android ou TypeScript integral: as dependências completas da versão do repositório não estavam instaladas no ambiente de recuperação.
