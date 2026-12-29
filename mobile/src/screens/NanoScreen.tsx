import {livePage, type PageHandle} from '../services/pages';
import {useLiveScreen} from '../components/useStill';
import React, {useState, useEffect, useRef, useCallback} from 'react';
import {View, FlatList, Keyboard, Share, Pressable, Alert} from 'react-native';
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
import {type Mode} from '../services/pluma';
import {sharedPluma, type Turn} from '../services/sharedPluma';
import {extractPlumaAction, executePlumaAction, type PlumaAction} from '../services/plumaActions';
import {PlumaAnswer} from '../components/PlumaAnswer';
import {PlumsSheet} from '../components/PlumsSheet';
import {Header, IconButton, ui, usePlums, Action} from '../components/Plums';
import {Text, TextInput} from '../components/Typography';
import {Orbit} from '../components/Motion';
type Saved = {id: string; turns: Turn[]; mode: Mode};
const modes: Mode[] = ['Fast','Medium','High'];
const labels: Record<Mode, string> = {
  Fast: 'Rápido',
  Medium: 'Médio',
  High: 'Alto',
};
export function NanoScreen() {
  const [uid, set] = useState(auth.currentUser?.uid);
  useEffect(() => onAuthStateChanged(auth, (user) => set(user?.uid)), []);
  return uid ? <Chat key={uid} uid={uid} /> : null;
}
function Chat({uid}: {uid: string}) {
  const p = usePlums(),
    list = useRef<FlatList<Turn>>(null),
    request = useRef<AbortController | null>(null);
  const input = useRef<{set: (text: string) => void}>(null);
  const write = useCallback((text: string) => input.current?.set(text), []);
  const live = useLiveScreen();
  const historyPage = useRef<PageHandle | null>(null);
  const [hasMore, more] = useState(false);
  const [cursor, requestMore] = useState(0);
  const [turns, update] = useState<Turn[]>([]),
    [mode, select] = useState<Mode>('Medium'),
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
    if (sheet !== 'history' || !live) return;
    read(true);
    report('');
    const handle = livePage<Saved>({
      source: chats,
      size: 12,
      timestamp: 'updatedAt',
      decode: (item) => {
        const {turns, mode} = item.data();
        const valid =
          Array.isArray(turns) &&
          turns.every((t) => typeof t?.question === 'string' && typeof t?.answer === 'string');
        return {id: item.id, turns: valid ? turns : [], mode: modes.includes(mode) ? mode : 'Medium'};
      },
      receive: (page) => {
        remember(page.items.filter((item) => item.turns.length));
        more(page.more);
        read(page.loading);
        report(page.error ? 'Não foi possível acessar o histórico.' : '');
      },
    });
    historyPage.current = handle;
    return () => {
      handle.stop();
      historyPage.current = null;
    };
  }, [chats, sheet, live, cursor]);
  function open(chat?: Saved) {
    if (request.current) return;
    list.current?.scrollToOffset({offset: 0, animated: false});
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
  async function send(question: string) {
    if (!question || request.current || turns.length >= 24) return;
    const control = new AbortController();
    request.current = control;
    wait(true);
    write('');
    warn('');
    Keyboard.dismiss();
    list.current?.scrollToOffset({offset: 0, animated: false});
    update([...turns, {question, answer: ''}]);
    const timer = setTimeout(() => control.abort(), 65000);
    try {
      const result = await sharedPluma(uid, mode, question, turns, control.signal);
      if (control.signal.aborted || auth.currentUser?.uid !== uid) throw Error('stop');
      const parsed = extractPlumaAction(result.answer);
      const next = [...turns, {question, answer:parsed.answer, source:result.source, quality:mode, ...(parsed.action?{action:parsed.action,actionStatus:'pending' as const}:{})}];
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
  async function setActionStatus(index:number,status:'done'|'cancelled',actionError?:string){
    const next=turns.map((turn,i)=>i===index?{...turn,actionStatus:status,actionError}:turn);
    update(next);
    if(id)void setDoc(doc(chats,id),{mode,turns:next,updatedAt:serverTimestamp()}).catch(()=>warn('Ação atualizada na tela, mas o histórico não foi salvo.'));
  }
  async function confirmAction(index:number,action:PlumaAction){
    const current=turns[index];
    if(!current?.action||current.actionStatus!=='pending')return;
    try{
      await executePlumaAction(uid,action);
      await setActionStatus(index,'done');
    }catch(e){
      const message=e instanceof Error?e.message:'Não foi possível executar a ação.';
      const next=turns.map((turn,i)=>i===index?{...turn,actionError:message}:turn);
      update(next);
    }
  }
  const reversed = React.useMemo(() => turns.slice().reverse(), [turns]);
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
      <FlatList
        ref={list}
        inverted={turns.length > 0}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{flexGrow: 1, padding: 19, gap: 18}}
        data={reversed}
        keyExtractor={(_, index) => String(turns.length - index)}
        initialNumToRender={3}
        maxToRenderPerBatch={2}
        windowSize={5}
        maintainVisibleContentPosition={{minIndexForVisible: 0, autoscrollToTopThreshold: 40}}
        renderItem={({item,index}) => <TurnRow turn={item} onConfirmAction={()=>confirmAction(turns.length-1-index,item.action!)} onCancelAction={()=>setActionStatus(turns.length-1-index,'cancelled')} />}
        ListHeaderComponent={
          busy ? (
            <Orbit />
          ) : error ? (
            <Text accessibilityLiveRegion="polite" style={{color: p.danger}}>
              {error}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={[ui.fill, {justifyContent: 'center', alignItems: 'flex-start', gap: 12}]}>
            <View style={[ui.center, {backgroundColor: p.wash, width: 48, height: 48, borderRadius: 18}]}>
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
              Conversas salvas na sua conta. A Pluma escolhe automaticamente a combinação de modelos conforme o nível selecionado.
            </Text>
          </View>
        }
      />
      <Input
        ref={input}
        mode={mode}
        full={!busy && turns.length >= 24}
        busy={busy}
        open={() => open()}
        stop={() => request.current?.abort()}
        send={send}
        choose={() => show('model')}
      />
      {sheet && (
        <PlumsSheet title={sheet === 'model' ? 'Velocidade e qualidade' : 'Histórico'} close={close}>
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
                  <Text style={[ui.hint, {color: p.muted}]}>{m === 'Fast' ? 'Gemini · resposta mais rápida' : m === 'Medium' ? 'Kado com Gemini como apoio' : 'Kado com GPT como apoio'}</Text>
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
                      {labels[c.mode]} · {c.turns.length} {c.turns.length === 1 ? 'resposta' : 'respostas'}
                    </Text>
                  </Pressable>
                  <IconButton plain label="Excluir conversa" icon={Trash2} onPress={() => remove(c)} />
                </View>
              ))}
              {status ? (
                <Action secondary label="Tentar novamente" onPress={() => requestMore((i) => i + 1)} />
              ) : (
                hasMore &&
                !reading && (
                  <Action secondary label="Carregar mais" onPress={() => historyPage.current?.more()} />
                )
              )}
            </>
          )}
        </PlumsSheet>
      )}
    </View>
  );
}

const TurnRow = React.memo(function TurnRow({turn: t,onConfirmAction,onCancelAction}: {turn: Turn;onConfirmAction:()=>void;onCancelAction:()=>void}) {
  const p = usePlums();
  return (
    <View style={{gap: 10}}>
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
          {!!t.action&&<PlumaActionCard action={t.action} status={t.actionStatus||'pending'} error={t.actionError} onConfirm={onConfirmAction} onCancel={onCancelAction}/>}
          <View style={[ui.row, {marginTop: -6}]}>
            <Text style={[ui.hint, {color: p.muted}]}>{labels[t.quality || 'Medium']}</Text>
            <IconButton
              icon={Share2}
              plain
              label="Compartilhar resposta"
              onPress={() =>
                Share.share({message: t.answer}).catch(() => Alert.alert('Falha ao compartilhar.'))
              }
            />
          </View>
        </>
      )}
    </View>
  );
});
function PlumaActionCard({action,status,error,onConfirm,onCancel}:{action:PlumaAction;status:'pending'|'done'|'cancelled';error?:string;onConfirm:()=>void;onCancel:()=>void}){
  const p=usePlums();
  const [busy,setBusy]=useState(false);
  const title=action.type==='post'?'Publicar post':action.type==='poll'?'Criar enquete':'Criar evento';
  const details=action.type==='post'?action.text:action.type==='poll'?action.question+' · '+action.options.join(' / '):action.title+' · '+action.startsAt+' · '+action.location;
  return <View style={{backgroundColor:p.panel,borderColor:p.border,borderWidth:1,borderRadius:18,padding:14,gap:9}}>
    <Text style={{color:p.text,fontWeight:'700'}}>{status==='done'?'✓ '+title+' concluído':status==='cancelled'?title+' cancelado':'Confirma esta ação?'}</Text>
    <Text style={{color:p.text}}>{details}</Text>
    {action.type==='post'&&!!action.mentions?.length&&<Text style={{color:p.muted,fontSize:12}}>Menções no texto: {action.mentions.map(x=>'@'+x).join(', ')}</Text>}
    {!!error&&<Text style={{color:p.danger,fontSize:12}}>{error}</Text>}
    {status==='pending'&&<View style={[ui.row,{gap:8}]}>
      <Action compact label="Confirmar" busy={busy} onPress={async()=>{setBusy(true);try{await onConfirm()}finally{setBusy(false)}}}/>
      <Action compact secondary label="Cancelar" disabled={busy} onPress={onCancel}/>
    </View>}
  </View>;
}
const Input = React.forwardRef<
  {set: (text: string) => void},
  {
    mode: Mode;
    full: boolean;
    busy: boolean;
    open: () => void;
    stop: () => void;
    send: (text: string) => void;
    choose: () => void;
  }
>(function Input({mode, full, busy, open, stop, send, choose}, ref) {
  const [draft, write] = useState('');
  React.useImperativeHandle(ref, () => ({set: write}), []);
  const p = usePlums();
  return (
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
      {full ? (
        <Action label="Continuar em nova conversa" onPress={open} />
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
            choose();
          }}
        >
          <Text style={{color: p.text, fontWeight: '700'}}>{labels[mode]}</Text>
          <ChevronDown size={16} color={p.muted} />
        </Pressable>
        <View style={ui.fill} />
        <IconButton plain label="Nova conversa" icon={SquarePen} disabled={busy} onPress={open} />
        {busy ? (
          <IconButton label="Parar" icon={Square} onPress={stop} />
        ) : (
          <IconButton
            label="Enviar"
            icon={ArrowUp}
            active={!!draft.trim()}
            disabled={!draft.trim()}
            onPress={() => send(draft.trim())}
          />
        )}
      </View>
    </View>
  );
});
