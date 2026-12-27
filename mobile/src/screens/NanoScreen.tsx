import React, {useState, useEffect, useRef, useCallback} from 'react';
import {View, ScrollView, Keyboard, Share, Pressable, Alert} from 'react-native';
import {
  History,
  Trash2,
  SquarePen,
  Check,
  Share2,
  ArrowUp,
  Square,
  ChevronDown,
  Sparkles,
} from 'lucide-react-native';
import {
  collection,
  doc,
  query,
  orderBy,
  limit,
  onSnapshot,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from '@react-native-firebase/firestore';
import {onAuthStateChanged} from '@react-native-firebase/auth';
import {auth, db} from '../services/firebase';
import {models, providers, type Mode} from '../services/pluma';
import {sharedPluma, type Turn} from '../services/sharedPluma';
import {PlumaAnswer} from '../components/PlumaAnswer';
import {PlumsSheet} from '../components/PlumsSheet';
import {Header, IconButton, ui, usePlums, Action} from '../components/Plums';
import {Text, TextInput} from '../components/Typography';
import {Orbit} from '../components/Motion';
type Saved = {id: string; turns: Turn[]; mode: Mode};
const modes: Mode[] = [...providers, 'Fusão'];
const labels: Record<Mode, string> = {
  Groq: 'GPT-OSS 120B',
  Gemini: 'Gemini Flash',
  Mistral: 'Mistral Large 4',
  Fusão: 'Fusão',
};
export function NanoScreen() {
  const [uid, set] = useState(auth.currentUser?.uid);
  useEffect(() => onAuthStateChanged(auth, (user) => set(user?.uid)), []);
  return uid ? <Chat key={uid} uid={uid} /> : null;
}
function Chat({uid}: {uid: string}) {
  const p = usePlums(),
    list = useRef<React.ComponentRef<typeof ScrollView>>(null),
    request = useRef<AbortController | null>(null);
  const [draft, write] = useState(''),
    [turns, update] = useState<Turn[]>([]),
    [mode, select] = useState<Mode>('Groq'),
    [id, identify] = useState(''),
    [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [sheet, show] = useState<'model' | 'history' | null>(null);
  const [saved, remember] = useState<Saved[]>([]),
    [status, report] = useState(''),
    [reading, read] = useState(false);
  const close = useCallback(() => show(null), []);
  const chats = React.useMemo(() => collection(db, 'plumaUsers', uid, 'chats'), [uid]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (sheet !== 'history') return;
    read(true);
    report('');
    return onSnapshot(
      query(chats, orderBy('updatedAt', 'desc'), limit(50)),
      (snapshot) => {
        remember(
          snapshot.docs.flatMap((item) => {
            const {turns: history, mode: model} = item.data();
            if (
              !Array.isArray(history) ||
              !history.length ||
              !history.every((t) => typeof t?.question === 'string' && typeof t?.answer === 'string')
            )
              return [];
            return [{id: item.id, turns: history, mode: modes.includes(model) ? model : 'Groq'}];
          })
        );
        read(false);
      },
      () => {
        read(false);
        report('Não foi possível acessar o histórico.');
      }
    );
  }, [chats, sheet]);
  function open(chat?: Saved) {
    identify(chat?.id || '');
    update(chat?.turns || []);
    if (chat) select(chat.mode);
    write('');
    warn('');
    close();
  }
  function remove(chat: Saved) {
    Alert.alert('Excluir conversa?', chat.turns[0].question.slice(0, 70), [
      {text: 'Cancelar'},
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => {
          deleteDoc(doc(chats, chat.id))
            .then(() => {
              if (chat.id === id) open();
            })
            .catch(() => report('Não foi possível excluir.'));
        },
      },
    ]);
  }
  async function send() {
    const question = draft.trim();
    if (!question || request.current) return;
    const control = new AbortController();
    request.current = control;
    wait(true);
    write('');
    warn('');
    Keyboard.dismiss();
    update([...turns, {question, answer: ''}]);
    const timer = setTimeout(() => control.abort(), 65000);
    try {
      const result = await sharedPluma(uid, mode, question, turns, control.signal);
      if (control.signal.aborted || auth.currentUser?.uid !== uid) throw Error('stop');
      const next = [...turns, {question, ...result}];
      update(next);
      const ref = id ? doc(chats, id) : doc(chats);
      identify(ref.id);
      void setDoc(ref, {mode, turns: next, updatedAt: serverTimestamp()}).catch(() =>
        warn('Resposta recebida, mas o histórico não foi salvo.')
      );
    } catch (e) {
      update(turns);
      write(question);
      warn(
        control.signal.aborted
          ? 'Resposta interrompida.'
          : e instanceof Error
          ? e.message
          : 'Confira sua conexão.'
      );
    } finally {
      clearTimeout(timer);
      request.current = null;
      wait(false);
    }
  }
  return (
    <View style={{flex: 1, backgroundColor: p.bg}}>
      <Header
        title="Pluma"
        actions={
          <IconButton
            icon={History}
            label="Histórico e nova conversa"
            disabled={busy}
            onPress={() => {
              Keyboard.dismiss();
              show('history');
            }}
          />
        }
      />
      <ScrollView
        ref={list}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({animated: false})}
        contentContainerStyle={{flexGrow: 1, padding: 19, gap: 18}}
      >
        {!turns.length && (
          <View style={[ui.fill, {justifyContent: 'center', alignItems: 'flex-start', gap: 12}]}>
            <View
              style={[ui.center, {backgroundColor: p.wash, width: 48, height: 48, borderRadius: 18}]}
            >
              <Sparkles color={p.accent} size={24} />
            </View>
            <Text style={[ui.title, {color: p.text, fontSize: 27}]}>O que vamos estudar?</Text>
            <Text style={[ui.body, {color: p.muted, marginBottom: 8}]}>
              Confira cálculos e referências antes de usar.
            </Text>
            {['Resuma este trecho', 'Revise meu texto', 'Monte um plano de estudos'].map((x) => (
              <Pressable
                key={x}
                onPress={() => write(x + ': ')}
                style={[ui.button, {backgroundColor: p.panel, borderColor: p.border, borderWidth: 0.6}]}
              >
                <Text style={{color: p.text}}>{x}</Text>
              </Pressable>
            ))}
            <Text style={[ui.hint, {color: p.muted, marginTop: 10}]}>
              Conversas salvas na sua conta. A pergunta e o contexto recente são enviados{' '}
              {mode === 'Fusão' ? 'aos três provedores' : mode === 'Gemini' ? 'ao Google' : 'à ' + mode}.
            </Text>
          </View>
        )}
        {turns.map((t, i) => (
          <View key={i} style={{gap: 10}}>
            <Text
              selectable
              style={[
                ui.body,
                {
                  color: p.text,
                  alignSelf: 'flex-end',
                  backgroundColor: p.panel2,
                  paddingHorizontal: 16,
                  paddingVertical: 11,
                  maxWidth: '87%',
                  borderRadius: 22,
                  borderBottomRightRadius: 6,
                },
              ]}
            >
              {t.question}
            </Text>
            {!!t.answer && (
              <>
                <PlumaAnswer text={t.answer} />
                <View style={[ui.row, {marginTop: -6}]}>
                  <Text style={[ui.hint, {color: p.muted}]}>{t.source}</Text>
                  <IconButton
                    icon={Share2}
                    plain
                    label="Compartilhar resposta"
                    onPress={() =>
                      Share.share({message: t.answer}).catch(() => warn('Falha ao compartilhar.'))
                    }
                  />
                </View>
              </>
            )}
          </View>
        ))}
        {busy && <Orbit />}
        {!!error && (
          <Text accessibilityLiveRegion="polite" style={{color: p.danger}}>
            {error}
          </Text>
        )}
      </ScrollView>
      <View
        style={{
          marginHorizontal: 14,
          marginVertical: 8,
          borderRadius: 26,
          borderWidth: 1,
          borderColor: p.field,
          backgroundColor: p.panel,
          padding: 7,
        }}
      >
        {turns.length >= 24 ? (
          <Action label="Continuar em nova conversa" onPress={() => open()} />
        ) : (
          <TextInput
            multiline
            editable={!busy}
            placeholder="Pergunte à Pluma"
            maxLength={1500}
            value={draft}
            onChangeText={write}
            placeholderTextColor={p.muted}
            style={{color: p.text, fontSize: 16, paddingHorizontal: 12, minHeight: 42, maxHeight: 120}}
          />
        )}
        <View style={[ui.row, {gap: 4}]}>
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={'Selecionar modelo, ' + labels[mode]}
            style={[
              ui.row,
              {paddingHorizontal: 12, minHeight: 42, borderRadius: 22, backgroundColor: p.panel2},
            ]}
            onPress={() => {
              Keyboard.dismiss();
              show('model');
            }}
          >
            <Text style={{color: p.text, fontWeight: '700'}}>{labels[mode]}</Text>
            <ChevronDown size={16} color={p.muted} />
          </Pressable>
          <View style={ui.fill} />
          <IconButton
            plain
            label="Nova conversa"
            icon={SquarePen}
            disabled={busy}
            onPress={() => open()}
          />
          {busy ? (
            <IconButton label="Parar" icon={Square} onPress={() => request.current?.abort()} />
          ) : (
            <IconButton
              label="Enviar"
              icon={ArrowUp}
              active={!!draft.trim()}
              disabled={!draft.trim()}
              onPress={send}
            />
          )}
        </View>
      </View>
      {sheet && (
        <PlumsSheet title={sheet === 'model' ? 'Modelo' : 'Histórico'} close={close}>
          {sheet === 'model' ? (
            modes.map((m) => (
              <Pressable
                key={m}
                onPress={() => {
                  select(m);
                  close();
                }}
                style={[
                  ui.row,
                  {padding: 16, borderRadius: 20, backgroundColor: m === mode ? p.wash : p.panel},
                ]}
              >
                <View style={ui.fill}>
                  <Text style={[ui.heading, {color: p.text}]}>{labels[m]}</Text>
                  <Text style={[ui.hint, {color: p.muted}]}>
                    {m === 'Fusão' ? 'Compara Groq, Gemini e Mistral' : m + ' · ' + models[m]}
                  </Text>
                </View>
                {mode === m && <Check color={p.accent} />}
              </Pressable>
            ))
          ) : (
            <>
              <Action label="Nova conversa" icon={SquarePen} onPress={() => open()} />
              {reading ? (
                <Orbit />
              ) : (
                <Text style={{color: status ? p.danger : p.muted}}>
                  {status || (saved.length ? 'Conversas recentes' : 'Nenhuma conversa salva.')}
                </Text>
              )}
              {saved.map((c) => (
                <View
                  key={c.id}
                  style={[
                    ui.row,
                    {backgroundColor: c.id === id ? p.wash : p.panel, borderRadius: 20, padding: 10},
                  ]}
                >
                  <Pressable style={[ui.fill, {padding: 6}]} onPress={() => open(c)}>
                    <Text numberOfLines={1} style={[ui.body, {color: p.text, fontWeight: '700'}]}>
                      {c.turns[0].question}
                    </Text>
                    <Text style={[ui.hint, {color: p.muted}]}>
                      {labels[c.mode]} · {c.turns.length}{' '}
                      {c.turns.length === 1 ? 'resposta' : 'respostas'}
                    </Text>
                  </Pressable>
                  <IconButton plain label="Excluir conversa" icon={Trash2} onPress={() => remove(c)} />
                </View>
              ))}
            </>
          )}
        </PlumsSheet>
      )}
    </View>
  );
}
