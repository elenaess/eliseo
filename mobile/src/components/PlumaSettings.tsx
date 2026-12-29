import React, {useState} from 'react';
import {Pressable, ScrollView, View} from 'react-native';
import {X} from 'lucide-react-native';
import {Action, Header, IconButton, ui, usePlums} from './Plums';
import {Text, TextInput} from './Typography';
import {writeConfig, type Config, type Mode} from '../services/pluma';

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
    [keys] = useState(initial.keys);
  const [error, warn] = useState(''),
    [busy, wait] = useState(false);
  const modes: Mode[] = ['Fast','Medium','High'];
  const valid = true;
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
        <Text style={[ui.body,{color:p.muted}]}>
          Escolha o equilíbrio entre velocidade e profundidade. A Pluma seleciona os provedores automaticamente; os nomes dos modelos ficam ocultos.
        </Text>
        <View style={{gap:10}}>
          {modes.map((n)=>(
            <Pressable key={n} accessibilityRole="radio" accessibilityState={{selected:mode===n}} onPress={()=>choose(n)}
              style={[ui.row,{padding:16,borderRadius:18,backgroundColor:mode===n?p.wash:p.panel,borderWidth:1,borderColor:mode===n?p.accent:p.border}]}>
              <View style={ui.fill}>
                <Text style={{color:p.text,fontWeight:'700'}}>{n==='Fast'?'Rápido':n==='Medium'?'Médio':'Alto'}</Text>
                <Text style={{color:p.muted,fontSize:12}}>{n==='Fast'?'Prioriza respostas rápidas.':n==='Medium'?'Equilibra velocidade e qualidade.':'Prioriza raciocínio mais aprofundado.'}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        {!!error && <Text style={{color: p.danger}}>{error}</Text>}
        <Action
          label="Salvar preferência"
          busy={busy}
          disabled={!valid}
          onPress={submit}
        />
      </ScrollView>
    </View>
  );
}
