# Plums 43 · Fluidez e avaliação de Rust

A unidade de teste é o intervalo do toque até o primeiro quadro útil. Os 88 ms da animação de aba, os 74 ms da barra de seleção e os 125 ms do deslocamento entre telas Android são durações configuradas. Não medem a espera por dados ou pelo primeiro quadro.

## Como medir

1. No mesmo aparelho e na mesma taxa de atualização, compare as versões 42 e 43 em modo release. Separe a primeira abertura das seguintes. Use as mesmas contas e conversas, sem gravador de tela.
2. Grave no Perfetto os eventos de entrada, FrameTimeline, escalonamento das threads e memória. Teste 30 ciclos de Início, Comunidades, Pluma, Mensagens e Perfil. Repita nas três seções do feed e ao voltar de um chat longo. Separe o tempo até exibir a tela do tempo até aparecer conteúdo da rede.
3. Compare mediana e percentil 95 do toque ao quadro, quadros atrasados e memória máxima. A 60 Hz cada quadro dispõe de 16,7 ms. A 120 Hz são 8,3 ms. Verifique se trocar rapidamente de aba mantém uma única assinatura por consulta e se voltar ao feed conserva a posição.
4. Se o JavaScript ocupar o tempo crítico, use o perfil do Hermes para distinguir renderizações de cálculos. Se a thread gráfica estiver sobrecarregada, verifique imagens, transparências e sobreposição de telas.

## Decisão sobre Rust

Adiar a integração. A versão 42 abria consultas ao recuperar foco, resolvia autores repetidamente e tentava inferência no aparelho. Uma biblioteca Rust não elimina latência de API, leituras do Firestore ou renderizações React. A versão 43 atua nesses pontos diretamente.

Um experimento futuro só se justifica se o perfil mostrar custo alto de CPU em trabalho isolado, como indexação de um acervo offline grande. Comparar uma versão em JavaScript com processamento em lote num módulo nativo assíncrono, incluindo custo de cópia, JNI ou ponte C++, tamanho por ABI, memória e latência. Evitar chamadas por linha do feed. Nenhum código Rust foi adicionado.

- https://reactnative.dev/docs/performance
- https://reactnative.dev/docs/the-new-architecture/pure-cxx-modules
- https://developer.android.com/ndk/guides/memory-debug
