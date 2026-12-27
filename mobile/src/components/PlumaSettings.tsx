import {pick, isErrorWithCode, errorCodes} from '@react-native-documents/picker';
import FS from 'react-native-fs';
import React, {useState} from 'react';
import {Pressable, ScrollView, View} from 'react-native';
import {X} from 'lucide-react-native';
import {Action, Header, IconButton, ui, usePlums} from './Plums';
import {Text, TextInput} from './Typography';
import {providers, writeConfig, models, type Config, type Mode} from '../services/pluma';

export function PlumaSettings({
  initial,
  uid,
  close,
  save,
}: {
  initial: Config;
  uid: string;
  close: () => void;
  save: (c: Config) => void;
}) {
  const p = usePlums(),
    [mode, choose] = useState<Mode>(initial.mode),
    [keys, set] = useState(initial.keys);
  const [error, warn] = useState(''),
    [busy, wait] = useState(false);
  const valid =
    !providers.some((n) => keys[n]) ||
    (mode === 'Fusão' ? providers.filter((n) => keys[n]).length >= 2 : !!keys[mode]);
  async function load() {
    wait(true);
    warn('');
    try {
      const [file] = await pick({allowMultiSelection: false});
      if (!file.name?.endsWith('.json') || (file.size ?? 0) > 4096) throw Error();
      const input = JSON.parse(await FS.read(file.uri, 4097, 0, 'utf8'));
      const next: Config['keys'] = {};
      for (const n of providers) {
        const v = input?.[n];
        if (!v) continue;
        if (typeof v !== 'string' || !/^[-A-Za-z0-9_.]{12,512}$/.test(v)) throw Error();
        next[n] = v;
      }
      const first = providers.find((n) => next[n]);
      if (!first) throw Error();
      set(next);
      choose(first);
    } catch (e) {
      if (!isErrorWithCode(e) || e.code !== errorCodes.OPERATION_CANCELED)
        warn('Selecione o arquivo pluma.json gerado no Termux.');
    } finally {
      wait(false);
    }
  }
  async function submit() {
    wait(true);
    try {
      await writeConfig(uid, {mode, keys});
      save({mode, keys});
    } catch {
      warn('Não foi possível salvar as chaves no aparelho.');
    } finally {
      wait(false);
    }
  }
  return (
    <View style={[ui.fill, {backgroundColor: p.bg}]}>
      <Header
        leading={<IconButton icon={X} label="Fechar" onPress={close} />}
        title="Configurar Pluma"
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[ui.section, {paddingBottom: 52}]}
      >
        <Text style={[ui.body, {color: p.muted}]}>
          O modo online envia a pergunta e até duas trocas anteriores ao serviço escolhido. Na Fusão,
          todos os serviços com chave recebem esse contexto e um deles compara as respostas. Até quatro
          chamadas por pergunta, sujeitas a cotas e cobranças.
        </Text>
        <View style={[ui.row, {flexWrap: 'wrap'}]}>
          {([...providers, 'Fusão'] as const).map((n) => (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityState={{selected: mode === n}}
              onPress={() => choose(n)}
              style={[ui.button, {backgroundColor: n === mode ? p.text : p.panel}]}
            >
              <Text style={{color: n === mode ? p.bg : p.text, fontWeight: '700'}}>{n}</Text>
            </Pressable>
          ))}
        </View>
        <Action secondary label="Importar do Termux" disabled={busy} onPress={load} />
        <Text style={[ui.hint, {color: p.muted}]}>
          Selecione pluma.json, escolha o modo e salve. A importação substitui as chaves anteriores.
          Apague o arquivo no Termux depois.
        </Text>
        <Text style={[ui.hint, {color: p.muted}]}>
          As chaves ficam no armazenamento seguro deste aparelho. Apague o campo e salve para remover uma
          chave. Mudar de modo inicia outra conversa.
        </Text>
        {providers.map((n) => (
          <View key={n} style={{gap: 6}}>
            <Text style={[ui.body, {color: p.text}]}>
              {n} · {models[n]}
            </Text>
            <TextInput
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              accessibilityLabel={'Chave ' + n}
              placeholder={'Chave da API ' + n}
              placeholderTextColor={p.muted}
              style={[
                ui.field,
                {fontSize: 16, color: p.text, backgroundColor: p.panel, borderColor: p.border},
              ]}
              value={keys[n] || ''}
              onChangeText={(x) => {
                if (!providers.some((k) => keys[k]) && x.trim()) choose(n);
                set({...keys, [n]: x.trim()});
              }}
            />
          </View>
        ))}
        {!valid && (
          <Text style={{color: p.muted}}>
            {mode === 'Fusão'
              ? 'Adicione pelo menos duas chaves.'
              : 'Adicione a chave do serviço escolhido.'}
          </Text>
        )}
        {!!error && <Text style={{color: p.danger}}>{error}</Text>}
        <Action
          label={providers.some((n) => keys[n]) ? 'Salvar' : 'Remover chaves'}
          busy={busy}
          disabled={
            !valid || (!providers.some((n) => keys[n]) && !providers.some((n) => initial.keys[n]))
          }
          onPress={submit}
        />
      </ScrollView>
    </View>
  );
}
