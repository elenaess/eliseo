import {Welcome} from '../components/Welcome';
import {Reveal} from '../components/Motion';
import {BackHandler} from 'react-native';
import {Action, Aurora, ui, usePlums} from '../components/Plums';
import {t,useI18nVersion} from '../i18n';
import React, {
  useState,
} from 'react';

import {KeyboardAvoidingView, ScrollView, Pressable, Platform, View, Image} from 'react-native';
import {Text, TextInput} from '../components/Typography';


import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  } from 'lucide-react-native';


import {useNavigation} from '@react-navigation/native';

import {
  useSafeAreaInsets,
  } from 'react-native-safe-area-context';

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithCredential,
} from '@react-native-firebase/auth';

import {
  GoogleSignin,
} from '@react-native-google-signin/google-signin';

import {Wordmark} from '../components/LogoMark';


import {
  auth,
  ensureUserProfile,
} from '../services/firebase';


GoogleSignin.configure({
  webClientId: '205610214409-vkrq5fom050gku61rckthdhi3v2k3v5d.apps.googleusercontent.com',
});

export function LoginScreen() {
  const insets =
    useSafeAreaInsets();

  const navigation =
    useNavigation<any>();

  const [
    register,
    setRegister,
  ] =
    useState(false);

  const [
    showPassword,
    setShowPassword,
  ] =
    useState(false);

  const [
    email,
    setEmail,
  ] =
    useState('');

  const [
    password,
    setPassword,
  ] =
    useState('');

  const [
    loading,
    setLoading,
  ] =
    useState(false);

  const [
    error,
    setError,
  ] =
    useState('');

  function translateError(
    code: string,
  ) {
    if (
      code.includes(
        'invalid-email',
      )
    ) {
      return 'Digite um e-mail válido.';
    }

    if (
      code.includes(
        'email-already-in-use',
      )
    ) {
      return 'Esse e-mail já possui uma conta.';
    }

    if (
      code.includes(
        'weak-password',
      )
    ) {
      return 'Use uma senha com pelo menos 10 caracteres.';
    }

    if (
      code.includes(
        'invalid-credential',
      ) ||
      code.includes(
        'wrong-password',
      ) ||
      code.includes(
        'user-not-found',
      )
    ) {
      return 'E-mail ou senha incorretos.';
    }

    if (
      code.includes(
        'too-many-requests',
      )
    ) {
      return 'Muitas tentativas. Tente novamente em alguns minutos.';
    }

    if (
      code.includes(
        'network-request-failed',
      )
    ) {
      return 'Não foi possível conectar. Verifique sua internet.';
    }

    return register
      ? 'Não foi possível criar sua conta.'
      : 'Não foi possível entrar no Plums.';
  }

  async function submit() {
    const cleanEmail =
      email
        .trim()
        .toLowerCase();

    if (
      !cleanEmail ||
      !password
    ) {
      setError(
        'Preencha o e-mail e a senha.',
      );

      return;
    }

    if (
      register &&
      password.length < 10
    ) {
      setError(
        'Use uma senha com pelo menos 10 caracteres.',
      );

      return;
    }

    try {
      setLoading(true);

      setError('');

      if (register) {
        await createUserWithEmailAndPassword(
            auth,
            cleanEmail,
            password,
          );

        /*
         * O perfil só é criado depois do OTP.
         * RootNavigator mantém contas email/senha
         * não verificadas presas em VerifyEmail.
         */
      } else {
        const credential =
          await signInWithEmailAndPassword(
            auth,
            cleanEmail,
            password,
          );

        await ensureUserProfile(
          credential.user.uid,
          credential.user.email ??
            cleanEmail,
        );
      }

      /*
       * NÃO precisa navegar.
       *
       * RootNavigator detecta
       * automaticamente o login
       * através do Firebase Auth.
       */
    } catch (caught) {
      const firebaseError =
        caught as {
          code?: string;
        };

      setError(
        translateError(
          firebaseError.code ??
            '',
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function googleLogin() {
    try {
      setLoading(true);
      setError('');

      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog:
          true,
      });

      const result =
        await GoogleSignin.signIn();
      if(result.type==='cancelled')return;

      const idToken =
        (result as any)?.data
          ?.idToken ??
        (result as any)?.idToken ??
        null;

      if (!idToken) {
        throw new Error(
          'O Google não retornou o token de autenticação.',
        );
      }

      const googleCredential =
        GoogleAuthProvider
          .credential(
            idToken,
          );

      const credential =
        await signInWithCredential(
          auth,
          googleCredential,
        );

      await ensureUserProfile(
        credential.user.uid,
        credential.user.email ??
          '',
      );
    } catch (caught) {
      const code =
        (caught as {
          code?: string;
        })?.code ?? '';

      if (
        code.includes(
          'SIGN_IN_CANCELLED',
        ) ||
        code.includes(
          '12501',
        )
      ) {
        return;
      }

      if (
        code.includes(
          'DEVELOPER_ERROR',
        ) ||
        code === '10'
      ) {
        setError(
          'Login Google não configurado para este APK. Verifique o SHA-1 no Firebase.',
        );

        return;
      }

      setError(
        caught instanceof Error &&
        caught.message
          ? caught.message
          : 'Não foi possível entrar com Google.',
      );
    } finally {
      setLoading(false);
    }
  }

  useI18nVersion();
  const p=usePlums();
  const passwordRef=React.useRef<TextInput>(null);
  const [focus,setFocus]=useState('');
  const field=(name:string)=>[ui.field,{backgroundColor:p.panel,borderColor:focus===name?p.accent:p.field}];
  const [form,show]=useState(false);
  React.useEffect(()=>{if(!form)return;const sub=BackHandler.addEventListener('hardwareBackPress',()=>{show(false);setError('');return true});return ()=>sub.remove()},[form]);
  function enter(create:boolean){setError('');setRegister(create);setPassword('');show(true)}
  if(!form)return <Welcome google={googleLogin} busy={loading} error={error} email={()=>enter(false)} signup={()=>enter(true)}/>;
  return (<Reveal>
    <KeyboardAvoidingView style={[ui.fill,{backgroundColor:p.bg}]} behavior={Platform.OS==='ios'?'padding':undefined}>
      <Aurora height={380}/><Pressable onPress={()=>{show(false);setError('')}} style={{padding:18,marginTop:insets.top}}><Text style={{color:p.text}}>‹  Voltar</Text></Pressable>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1,paddingTop:insets.top+18,
        paddingBottom:insets.bottom+22,justifyContent:'center',alignItems:'center',paddingHorizontal:23}}>
        <View style={{width:'100%',maxWidth:408,gap:13}}>
          <View style={[ui.center,{paddingBottom:19,paddingTop:8}]}><Wordmark width={185}/></View>
          <View style={{gap:7}}>
            <Text style={[ui.hint,{color:p.textSoft,fontWeight:'700'}]}>{t('auth.email')}</Text>
            <View style={field('email')}>
              <Mail size={19} color={focus==='email'?p.accent:p.muted}/>
              <TextInput style={[ui.input,{color:p.text}]} autoCapitalize="none" autoCorrect={false} autoComplete="email"
                keyboardType="email-address" accessibilityLabel={t('auth.email')} placeholder="nome@email.com"
                placeholderTextColor={p.faint} value={email} onChangeText={setEmail} editable={!loading}
                onFocus={()=>setFocus('email')} onBlur={()=>setFocus('')} returnKeyType="next"
                onSubmitEditing={()=>passwordRef.current?.focus()}/>
            </View>
          </View>
          <View style={{gap:7}}>
            <Text style={[ui.hint,{color:p.textSoft,fontWeight:'700'}]}>{t('auth.password')}</Text>
            <View style={field('password')}>
              <LockKeyhole size={19} color={focus==='password'?p.accent:p.muted}/>
              <TextInput ref={passwordRef} style={[ui.input,{color:p.text}]} accessibilityLabel={t('auth.password')}
                autoCapitalize="none" autoCorrect={false} autoComplete={register?'new-password':'password'}
                placeholder={register?t('plums.minimum'):'••••••••'} placeholderTextColor={p.faint} secureTextEntry={!showPassword}
                onFocus={()=>setFocus('password')} onBlur={()=>setFocus('')}
                editable={!loading} value={password} onChangeText={setPassword} onSubmitEditing={submit}/>
              <Pressable accessibilityLabel={t(showPassword?'plums.hide':'plums.show')} hitSlop={9} onPress={()=>setShowPassword(v=>!v)}>
                {showPassword?<EyeOff color={p.muted} size={19}/>:<Eye color={p.muted} size={19}/>}
              </Pressable>
            </View>
          </View>
          {!register&&<Pressable hitSlop={6} style={{alignSelf:'flex-end',paddingBottom:5}} onPress={()=>navigation.navigate('PasswordReset')}>
            <Text style={[ui.hint,{color:p.accent,fontWeight:'700'}]}>{t('auth.forgotPassword')}</Text>
          </Pressable>}
          {!!error&&<Text accessibilityLiveRegion="polite" style={{color:p.danger,lineHeight:20}}>{error}</Text>}
          <Action busy={loading} label={t(register?'auth.createAccount':'auth.signIn')} onPress={submit}/>
          <View style={[ui.row,{paddingVertical:2}]}>
            <View style={{height:1,flex:1,backgroundColor:p.border}}/>
            <Text style={{fontSize:13,color:p.muted}}>{t('plums.or')}</Text>
            <View style={{height:1,flex:1,backgroundColor:p.border}}/>
          </View>
          <Pressable disabled={loading} accessibilityRole="button" onPress={googleLogin}
            style={({pressed})=>[ui.button,{backgroundColor:pressed?p.wash:p.panel,borderColor:p.field,borderWidth:1,minHeight:49}]}>
            <Image source={require('../assets/google-g.png')} style={{width:19,height:19}}/>
            <Text style={{fontSize:15,color:p.text,fontWeight:'700'}}>{t('auth.continueGoogle')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={loading} style={[ui.center,{minHeight:42}]}
            onPress={()=>{setRegister(!register);setError('');setPassword('');setShowPassword(false);}}>
            <Text style={{color:p.accent,fontSize:15,fontWeight:'700'}}>{t(register?'plums.already':'auth.createAccount')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView></Reveal>
  );
}
