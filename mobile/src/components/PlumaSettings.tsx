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
  local,
  ready,
}: {
  initial: Config;
  uid: string;
  close: () => void;
  save: (c: Config) => void;
  local: () => void;
  ready: boolean;
}) {
  const p = usePlums(),
    [mode, choose] = useState<Mode>(initial.mode),
    [keys, set] = useState(initial.keys);
  const [error, warn] = useState(''),
    [busy, wait] = useState(false);
  const valid =
    mode === 'Local' || (mode === 'Fusão' ? providers.filter((n) => keys[n]).length >= 2 : !!keys[mode]);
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
          {(['Local', ...providers, 'Fusão'] as const).map((n) => (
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
        <Action
          secondary
          label={ready ? 'Gerenciar Nano local' : 'Importar modelo GGUF'}
          onPress={local}
        />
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
              onChangeText={(x) => set({...keys, [n]: x.trim()})}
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
        <Action label="Salvar" busy={busy} disabled={!valid} onPress={submit} />
      </ScrollView>
    </View>
  );
}
