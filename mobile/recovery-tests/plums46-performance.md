# Plums 46 • Verificação de fluidez

Base para comparação do Plums 45 em `26e42676f499ef60d403b6549a9dc70665c0bfdc`. A alteração mantém o drawer, o native stack, o Hermes, a persistência nativa do Firestore e as regras em vigor. As metas de Android continuam pendentes até a coleta em aparelho.

## Carga determinística

A partir de mobile, com as dependências instaladas, execute `node --test recovery-tests/flow.test.cjs`. O teste transpila os próprios serviços e usa dados sintéticos. Cada teste cria uma sessão limpa.

| Cenário | Base 45 | Resultado JS 46 |
|---|---:|---:|
| 50 posts iniciais e 100 alterações individuais | 5.050 decodificações | 150 decodificações |
| 50 contatos distintos e 100 alterações individuais na lista, cache válido | 5.050 pedidos de perfil | 50 pedidos de perfil |
| Leitura de 1.000 mensagens | janela móvel crescente | 1 assinatura de 60 e 16 consultas de histórico |
| 100 pausas e retomadas simuladas | sem medição | no máximo 1 assinatura simultânea da lista |

Os dois primeiros números da base foram obtidos exercitando os callbacks antigos. A medição da caixa de entrada com 50 itens usa o caminho de compatibilidade sem índice composto. A consulta indexada usa 40. Os resultados medem trabalho no cliente. Não representam FPS, latência observada, leituras faturadas ou tráfego real.

## Coleta local sem telemetria

Use um aparelho de teste, a mesma versão do Android, a mesma taxa de atualização e a mesma conta com dados sintéticos. Compare versões assinadas de forma compatível. Separe início frio, retorno e sessão com cache. Evite Metro e monitor de desenvolvimento. Não envie traces privados nem conteúdo de conversas.

- `python3 recovery-tests/measure-plums.py --self-test` valida o parser sem ADB.
- `python3 recovery-tests/measure-plums.py --rounds 30` solicita um gesto curto por rodada. Registra p50, p95, p99 e máximo, percentual fora do prazo quando há FrameDeadline válido, amostras acima de 100 ms e memória PSS antes e depois. Zera apenas as estatísticas de renderização. Gfxinfo usa um buffer curto. Um valor ausente significa dado indisponível.
- `python3 recovery-tests/measure-plums.py --trace plums.perfetto-trace --seconds 12` solicita uma captura privada no Android 12 ou superior. Abrir localmente no Perfetto. Conferir se FrameTimeline e as faixas de CPU estão presentes. Separar atraso do app, RenderThread, GPU e SurfaceFlinger. O trace pode conter nomes de outros processos do aparelho.
- Para medir o tempo do toque ao primeiro efeito e ao conteúdo útil, alinhar o toque e o quadro apresentado por vídeo de alta velocidade ou captura de eventos e apresentação com relógio comum. Não inferir esses valores da duração do quadro. Comparar a mesma ação ao lado do drawer.

## Instrumentação opcional em Android

O módulo `:benchmark` e a variante `benchmark` só entram com a propriedade Gradle `-PplumsMeasure=true`. O APK normal exclui JankStats, o manifesto de perfilamento e o módulo de teste. A variante usa assinatura de teste. Usar aparelho dedicado, com cadastro de teste e perfil em português do Brasil. Nunca remover uma instalação com dados reais para fazer esse ensaio.

Em um ambiente de testes Android com o aparelho disponível, a tarefa Gradle é `:benchmark:connectedBenchmarkAndroidTest` com essa propriedade. O teste pressupõe o Plums de medição já autenticado, as permissões iniciais resolvidas e 50 a 100 posts variados disponíveis. StartupTimingMetric mede abertura a frio. FrameTimingMetric mede retorno às abas e rolagem do feed em 30 rodadas. A espera fixa do robô entre cliques serve para separar os gestos. A tag PlumsFrames do logcat contém totais cumulativos de quadros e jank pelo JankStats, sem texto digitado. Analisar uma ação por captura. Os critérios de jank de cada ferramenta são diferentes. O módulo de instrumentação não foi executado nesta revisão.

## Critérios de aceite no aparelho

- Pelo menos 30 repetições por cenário em 60 Hz e nas frequências superiores disponíveis. Testar alternância rápida e interrupção a meio da animação. Repetir 100 ciclos de navegação e retorno e acompanhar PSS, aquecimento e bateria em condições iguais.
- Alvos p95 de 50 ms até resposta visual, 100 ms até conteúdo útil de aba quente e 150 ms até conversa em cache. Meta de p95 de frameOverrunMs até zero e p99 de até um período de tela. Buscar menos de 1 a 2% de quadros atrasados e nenhum congelamento acima de 100 ms, crash ou ANR.
- Verificar o retorno às posições de Para você, Em alta, Mídia e perfil, a abertura de fotos, busca, post e comentários, edição, Conta Plums com e sem avatar, notificações, chamadas, teclado e troca de conversas da Pluma. Separar a duração de processamento do provedor de IA.
- Abrir chat com 1.000 mensagens em páginas. Receber mensagens durante a leitura do histórico, com teclado aberto, em canal e DM. A lista deve preservar a posição. Verificar o aviso de novas mensagens, leitura somente na ponta visível e confirmação de envio. Comparar IDs únicos enviados e recebidos em outra conta.
- Repetir em rede lenta, offline, reconexão, alternância de conta, segundo plano e encerramento do processo. Testar envio de fotos, rejeições recuperáveis, tentativa dupla e acesso revogado. Testar com índices disponíveis e com o caminho de compatibilidade em projeto de teste.

## Limites observáveis

A classificação usa as contagens do Firestore para os 50 posts mais recentes. Uma abertura sem cache pode exigir 100 agregações para likes e comentários, limitadas em concorrência. Os totais usam 45 segundos de cache e os cartões visíveis revalidam periodicamente. O ranking é recalculado ao entrar em Em alta ou mudar o conjunto. Não existe migração de contadores nesta revisão. Se o índice composto de perfil ou da caixa de entrada faltar, a consulta antiga sem paginação continua disponível. Só a janela recente recebe alterações ao vivo. Reabrir a conversa recarrega páginas antigas sob demanda.

O cache de interface é limitado e separado por sessão. A fila nativa do Firestore é responsável pelas escritas aceitas localmente. As falhas rejeitadas com reenvio manual e as fotos antes do upload ficam em memória durante a sessão. Não há garantia de recuperação desses itens após encerrar o processo. Uma confirmação de gravação não comprova entrega ou leitura pelo destinatário. Não houve alteração no Firebase, no Worker ou nos serviços de outros aplicativos.
