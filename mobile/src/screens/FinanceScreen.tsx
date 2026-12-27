import React, {useState, useEffect} from 'react';
import {View, ScrollView} from 'react-native';
import {KeyRound, ArrowLeft} from 'lucide-react-native';
import {Text, TextInput} from '../components/Typography';
import {Group, Row} from '../components/AccountRows';
import {Header, IconButton, Action, ui, usePlums} from '../components/Plums';
import {auth} from '../services/firebase';
import {getMyPixKey, saveMyPixKey} from '../services/pix';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types/navigation';

export function FinanceScreen({navigation}: NativeStackScreenProps<RootStackParamList, 'Finance'>) {
  const p = usePlums(),
    uid = auth.currentUser?.uid;
  const [key, set] = useState(''),
    [busy, wait] = useState(true),
    [message, notify] = useState('');
  useEffect(() => {
    if (!uid) return;
    let active = true;
    getMyPixKey(uid)
      .then((x) => {
        if (active) set(x);
      })
      .catch(() => {
        if (active) notify('Não foi possível consultar a chave.');
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, [uid]);
  async function save() {
    if (!uid || busy) return;
    wait(true);
    try {
      set(await saveMyPixKey(uid, key));
      notify('Chave salva.');
    } catch {
      notify('Não foi possível salvar sua chave.');
    } finally {
      wait(false);
    }
  }
  return (
    <View style={[ui.fill, {backgroundColor: p.bg}]}>
      <Header
        title="PIX"
        leading={<IconButton icon={ArrowLeft} label="Voltar" onPress={navigation.goBack} />}
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.section}>
        <Group label="Recebimentos">
          <Row
            icon={KeyRound}
            title="Chave PIX"
            hint="Para usar nas cobranças pelo chat. Salvar atualiza a chave da sua conta."
          />
          <View style={ui.section}>
            <TextInput
              accessibilityLabel="Chave PIX"
              editable={!busy}
              style={[
                ui.field,
                {color: p.text, fontSize: 16, backgroundColor: p.bg, borderColor: p.field},
              ]}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={120}
              placeholder="E-mail, CPF, telefone ou chave aleatória"
              placeholderTextColor={p.muted}
              value={key}
              onChangeText={(x) => {
                set(x);
                notify('');
              }}
            />
            <Action label="Salvar chave" disabled={!key.trim()} busy={busy} onPress={save} />
            {!!message && <Text style={[ui.body, {color: p.textSoft}]}>{message}</Text>}
          </View>
        </Group>
      </ScrollView>
    </View>
  );
}
