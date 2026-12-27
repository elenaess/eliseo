import React, {useEffect, useRef, useState} from 'react';
import {auth} from '../services/firebase';
import {PlumaSettings} from '../components/PlumaSettings';
import {consult, readConfig, type Config} from '../services/pluma';
import {BackHandler, Share, Keyboard, View, ScrollView, Pressable, Alert} from 'react-native';
import {Share2, ArrowUp, Ellipsis, Square} from 'lucide-react-native';
import {useIsFocused} from '@react-navigation/native';
import {Action, Header, IconButton, ui, usePlums} from '../components/Plums';
import {Text, TextInput} from '../components/Typography';
import {Orbit} from '../components/Motion';
type Turn = {question: string; answer: string; source?: string};
export function NanoScreen() {
  const p = usePlums(),
    focused = useIsFocused(),
    list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [draft, setDraft] = useState(''),
    [turns, update] = useState<Turn[]>([]),
    [busy, setBusy] = useState(''),
    [error, warn] = useState('');
  const uid = auth.currentUser?.uid || '';
  const [config, configure] = useState<Config>({mode: 'Groq', keys: {}}),
    [settings, open] = useState(false);
  const request = useRef<AbortController | null>(null);
  const online =
    config.mode === 'Fusão'
      ? Object.values(config.keys).filter(Boolean).length >= 2
      : !!config.keys[config.mode];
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
  const running = useRef(false);
  useEffect(() => () => request.current?.abort(), [focused]);
  async function send() {
    const question = draft.trim();
    if (!online || !question || running.current) return;
    running.current = true;
    const controller = new AbortController();
    request.current = controller;
    setBusy(config.mode === 'Fusão' ? 'Comparando respostas…' : 'Consultando ' + config.mode + '…');
    warn('');
    setDraft('');
    Keyboard.dismiss();
    update([...turns, {question, answer: ''}]);
    try {
      const result = await consult(config, question, turns, controller.signal);
      if (controller.signal.aborted) throw Error('stop');
      update([...turns, {question, ...result}]);
    } catch (e) {
      update(turns);
      setDraft(question);
      warn(
        controller.signal.aborted
          ? 'Resposta interrompida.'
          : e instanceof Error
          ? e.message
          : 'Não foi possível responder.'
      );
    } finally {
      running.current = false;
      request.current = null;
      setBusy('');
    }
  }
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
                : 'Conecte Groq, Gemini Flash ou Mistral. Escolha Fusão para combinar respostas.'}
            </Text>
            {!online ? (
              <>
                <Action label="Configurar Pluma" onPress={() => open(true)} disabled={!!busy} />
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
      {online && (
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
