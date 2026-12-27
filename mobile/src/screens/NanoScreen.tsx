import React, {useEffect, useRef, useState} from 'react';
import {auth} from '../services/firebase';
import {PlumaSettings} from '../components/PlumaSettings';
import {consult, readConfig, type Config} from '../services/pluma';
import {BackHandler, Share, Keyboard, View, ScrollView, Pressable, Alert} from 'react-native';
import {Share2, ArrowUp, Ellipsis, Square} from 'lucide-react-native';
import {pick, isErrorWithCode, errorCodes} from '@react-native-documents/picker';
import FS from 'react-native-fs';
import {useIsFocused} from '@react-navigation/native';
import {Action, Header, IconButton, ui, usePlums} from '../components/Plums';
import {Text, TextInput} from '../components/Typography';
import {Orbit} from '../components/Motion';
import type {LlamaContext} from 'llama.rn';

const file = FS.DocumentDirectoryPath + '/plums-nano-01.gguf';
const hashes = [
  'c747c10596727cc2e684da8a91b23f0fcefd62eb6f2826a1b978939ca1276e46',
  'a5c18a6fd4cc41476c6002b0026798968af749e7873028d0354de4704c9a4eea',
  'daf2265e832f25cd1a401e8951648644e3640f591ed5e6fec384079fef60be4c',
];
type Turn = {question: string; answer: string; source?: string};
export function NanoScreen() {
  const p = usePlums(),
    focused = useIsFocused(),
    list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [ready, setReady] = useState(false),
    [draft, setDraft] = useState(''),
    [turns, update] = useState<Turn[]>([]),
    [busy, setBusy] = useState(''),
    [error, warn] = useState('');
  const uid = auth.currentUser?.uid || '';
  const [config, configure] = useState<Config>({mode: 'Local', keys: {}}),
    [settings, open] = useState(false);
  const request = useRef<AbortController | null>(null);
  const online = config.mode !== 'Local';
  useEffect(() => {
    let here = true;
    readConfig(uid)
      .then((c) => {
        if (here) configure(c);
      })
      .catch(() => warn('Não foi possível ler as chaves.'));
    return () => {
      here = false;
      request.current?.abort();
    };
  }, [uid]);
  useEffect(() => {
    if (!settings || !focused) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      open(false);
      return true;
    });
    return () => sub.remove();
  }, [settings, focused]);
  const running = useRef(false),
    context = useRef<LlamaContext | null>(null),
    active = useRef(true);
  useEffect(() => {
    FS.exists(file)
      .then(setReady)
      .catch(() => warn('Não foi possível acessar o armazenamento.'));
  }, []);
  useEffect(() => {
    active.current = focused;
    return () => {
      active.current = false;
      request.current?.abort();
      if (running.current) context.current?.stopCompletion().catch(() => {});
      else void release();
    };
  }, [focused]);
  async function release() {
    const ctx = context.current;
    context.current = null;
    await ctx?.release().catch(() => {});
  }
  async function install() {
    if (running.current) return;
    running.current = true;
    warn('');
    setBusy('Abrindo arquivos…');
    const tmp = file + '.part';
    try {
      const [doc] = await pick({allowMultiSelection: false});
      if (doc.size != null && ![396700160, 347122176].includes(doc.size)) throw Error('wrong');
      setBusy('Conferindo o Plums Nano…');
      await FS.copyFile(doc.uri, tmp);
      if (!hashes.includes(await FS.hash(tmp, 'sha256'))) throw Error('wrong');
      await FS.moveFile(tmp, file);
      setReady(true);
    } catch (e) {
      if (!isErrorWithCode(e) || e.code !== errorCodes.OPERATION_CANCELED)
        warn(
          e instanceof Error && e.message === 'wrong'
            ? 'Selecione o GGUF original do Plums Nano 0.2 (Q4) ou 0.1 (Q4 ou Q3).'
            : 'Falha na importação. Confira o espaço livre e tente novamente.'
        );
    } finally {
      await FS.unlink(tmp).catch(() => {});
      setBusy('');
      running.current = false;
    }
  }
  async function send() {
    const question = draft.trim();
    if (!question || running.current || (!online && !ready)) return;
    running.current = true;
    Keyboard.dismiss();
    setBusy('Preparando o modelo…');
    warn('');
    setDraft('');
    const past = turns.slice(-2);
    update([...turns, {question, answer: ''}]);
    try {
      if (online) {
        setBusy(config.mode === 'Fusão' ? 'Comparando respostas…' : 'Consultando ' + config.mode + '…');
        const controller = new AbortController();
        request.current = controller;
        const result = await consult(config, question, past, controller.signal);
        if (controller.signal.aborted) throw Error('stop');
        update([...turns, {question, ...result}]);
        return;
      }
      const {initLlama} = require('llama.rn') as typeof import('llama.rn');
      const ctx =
        context.current ??
        (await initLlama({model: file, n_ctx: 2048, n_threads: 4, n_gpu_layers: 0, n_batch: 128}));
      context.current = ctx;
      if (!active.current) {
        update(turns);
        setDraft(question);
        return;
      }
      const msg = (role: string, s: string) =>
        '<|im_start|>' + role + '\n' + s.replace(/<\|/g, '') + '<|im_end|>\n';
      const system = msg(
        'system',
        'Você é a Pluma, assistente acadêmico. Responda em português brasileiro. Não invente referências ou dados. Peça o contexto que faltar.'
      );
      const prompt =
        system +
        past
          .map((x) => msg('user', x.question.slice(0, 220)) + msg('assistant', x.answer.slice(0, 300)))
          .join('') +
        msg('user', question) +
        '<|im_start|>assistant\n<think>\n\n</think>\n\n';
      if ((await ctx.tokenize(prompt)).tokens.length > 1740) throw Error('length');
      setBusy('Respondendo…');
      let text = '',
        last = 0;
      const res = await ctx.completion(
        {prompt, n_predict: 256, temperature: 0.3, stop: ['<|im_end|>', '<|im_start|>']},
        ({token}) => {
          text += token;
          if (Date.now() - last < 65) return;
          last = Date.now();
          update([...turns, {question, answer: text}]);
        }
      );
      const answer = (res.text || text).trim();
      if (!answer) throw Error('empty');
      update([...turns, {question, answer}]);
    } catch (e) {
      update(turns);
      setDraft(question);
      warn(
        online
          ? request.current?.signal.aborted
            ? 'Resposta interrompida.'
            : 'Confira a conexão, as chaves e a cota do serviço.'
          : e instanceof Error && e.message === 'length'
          ? 'Encurte a pergunta ou comece uma conversa nova.'
          : 'Não foi possível concluir a resposta. Confira a memória disponível e tente novamente.'
      );
    } finally {
      request.current = null;
      if (!active.current) await release();
      running.current = false;
      setBusy('');
    }
  }
  const local = () =>
    ready
      ? Alert.alert('Plums Nano', 'O modelo está salvo neste aparelho.', [
          {text: 'Fechar'},
          {
            text: 'Remover modelo',
            onPress: () =>
              release()
                .then(() => FS.unlink(file))
                .then(() => setReady(false))
                .catch(() => warn('Não foi possível remover o modelo.')),
          },
        ])
      : install();
  const reset = () => {
    update([]);
    setDraft('');
    warn('');
  };
  if (settings)
    return (
      <PlumaSettings
        initial={config}
        uid={uid}
        ready={ready}
        local={() => {
          open(false);
          local();
        }}
        close={() => open(false)}
        save={(c) => {
          if (c.mode !== config.mode || JSON.stringify(c.keys) !== JSON.stringify(config.keys)) reset();
          configure(c);
          open(false);
        }}
      />
    );
  return (
    <View style={{flex: 1, backgroundColor: p.bg}}>
      <Header
        title="Pluma"
        actions={
          <IconButton
            label="Opções da Pluma"
            icon={Ellipsis}
            disabled={!!busy}
            onPress={() =>
              Alert.alert('Pluma', undefined, [
                {text: 'Nova conversa', onPress: reset},
                {text: 'Configurar Pluma', onPress: () => open(true)},
                {text: 'Cancelar', style: 'cancel'},
              ])
            }
          />
        }
      />
      <ScrollView
        ref={list}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({animated: false})}
        contentContainerStyle={{flexGrow: 1, padding: 21, gap: 20}}
      >
        {!turns.length && (
          <View
            style={[
              ui.fill,
              {gap: 11, justifyContent: 'flex-end', alignItems: 'flex-start', paddingBottom: 12},
            ]}
          >
            <Text style={[ui.title, {color: p.text, textAlign: 'left', fontSize: 26}]}>
              O que vamos estudar?
            </Text>
            <Text
              style={[ui.body, {color: p.muted, textAlign: 'left', maxWidth: 330, marginBottom: 10}]}
            >
              {online
                ? config.mode + ' · Confira cálculos e referências.'
                : ready
                ? 'Rodando neste aparelho. Confira cálculos e referências.'
                : 'Conecte Groq, Gemini Flash e Mistral Large 4 ou importe o Nano para usar sem internet.'}
            </Text>
            {!online && !ready ? (
              <>
                <Action label="Configurar Pluma" onPress={() => open(true)} disabled={!!busy} />
                <Action secondary label="Importar modelo" onPress={install} disabled={!!busy} />
              </>
            ) : (
              ['Resuma este trecho', 'Revise meu texto', 'Me ajude a estudar'].map((x) => (
                <Pressable
                  key={x}
                  onPress={() => setDraft(x + ': ')}
                  style={[
                    ui.button,
                    {backgroundColor: p.panel, borderColor: p.border, borderWidth: 0.6},
                  ]}
                >
                  <Text style={{color: p.text}}>{x}</Text>
                </Pressable>
              ))
            )}
          </View>
        )}
        {turns.map((turn, i) => (
          <View key={i} style={{gap: 16}}>
            <Text
              selectable
              style={[
                ui.body,
                {
                  color: p.text,
                  backgroundColor: p.panel2,
                  borderRadius: 22,
                  padding: 14,
                  alignSelf: 'flex-end',
                  maxWidth: '88%',
                },
              ]}
            >
              {turn.question}
            </Text>
            {!!turn.answer && (
              <Text selectable style={[ui.body, {color: p.text, fontSize: 17, lineHeight: 25}]}>
                {turn.answer}
              </Text>
            )}
            {!!turn.source && <Text style={[ui.hint, {color: p.muted}]}>{turn.source}</Text>}
            {!!turn.answer && !busy && (
              <IconButton
                plain
                icon={Share2}
                label="Compartilhar resposta"
                onPress={() =>
                  Share.share({message: turn.answer}).catch(() => warn('Não foi possível compartilhar.'))
                }
              />
            )}
          </View>
        ))}
        {!!busy && (
          <View style={ui.row}>
            <Orbit />
            <Text style={{color: p.muted}}>{busy}</Text>
          </View>
        )}
        {!!error && (
          <Text accessibilityLiveRegion="polite" style={{color: p.danger}}>
            {error}
          </Text>
        )}
      </ScrollView>
      {(ready || online) && (
        <View
          style={[
            ui.field,
            {
              margin: 16,
              marginBottom: 8,
              minHeight: 56,
              borderRadius: 29,
              backgroundColor: p.panel,
              borderColor: p.field,
              paddingRight: 5,
            },
          ]}
        >
          <TextInput
            multiline
            maxLength={1500}
            editable={!busy}
            placeholder="Pergunte à Pluma"
            placeholderTextColor={p.muted}
            value={draft}
            onChangeText={setDraft}
            style={[ui.input, {color: p.text, maxHeight: 120}]}
          />
          {busy ? (
            <IconButton
              label="Parar"
              icon={Square}
              onPress={() => {
                request.current?.abort();
                context.current?.stopCompletion().catch(() => {});
              }}
            />
          ) : (
            <IconButton label="Enviar" icon={ArrowUp} active={!!draft.trim()} onPress={send} />
          )}
        </View>
      )}
    </View>
  );
}
