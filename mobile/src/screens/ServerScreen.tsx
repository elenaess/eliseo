import {useLiveScreen,useWarmSubscription} from '../components/useStill';
import {buildFileViewerParams,isSafeRemoteFileUrl} from '../recovered/v36/fileViewer';
import {Action,IconButton,ui,usePlums} from '../components/Plums';
import {KeyboardSheet as Modal} from '../components/KeyboardSheet';
import React, {
  useEffect,
  useState,
} from 'react';

import {Pressable,ScrollView,ActivityIndicator, FlatList, ImageBackground,  StyleSheet, View} from 'react-native';
import {Text, TextInput} from '../components/Typography';

import type {
  NativeStackScreenProps,
} from '@react-navigation/native-stack';

import {
  ArrowLeft,
  ChevronRight,
  Hash,
  MoreHorizontal,
  Phone,
  Plus,
  X,
} from 'lucide-react-native';

import LinearGradient from 'react-native-linear-gradient';



import {
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
  Avatar,
} from '../components/Avatar';

import {
  NativePressable,
} from '../components/NativePressable';

import {
  ServerSettingsEditor,
} from '../components/ServerSettingsEditor';

import {
  ScreenHeader,
} from '../components/ScreenHeader';

import {
  auth,
  createServerChannel,
  EliseoChannel,
  EliseoServer,
  listenToServer,
  listenToServerChannels,
} from '../services/firebase';

import {
  listenToChannelCallPresence,
  makeChannelCallRoomId,
} from '../services/calls';

import type {
  EliseoCallPresence,
} from '../services/calls';

import {
  colors as baseColors,
  radii,
  spacing,
} from '../theme';

import type {
  RootStackParamList,
} from '../types/navigation';

type Props =
  NativeStackScreenProps<
    RootStackParamList,
    'Server'
  >;

function getAccent(
  serverId: string,
) {
  const accents = [
    '#15776E',
    '#A85A3E',
    '#285678',
    '#977041',
    '#456E5A',
  ];

  let total = 0;

  for (
    let index = 0;
    index < serverId.length;
    index++
  ) {
    total +=
      serverId.charCodeAt(
        index,
      );
  }

  return accents[
    total %
      accents.length
  ];
}

const ChannelRow=React.memo(function ChannelRow({
  serverId,
  channel,
  navigation,
  index,
}: {
  serverId: string;
  channel: EliseoChannel;
  navigation: Props['navigation'];
  index: number;
}) {
  const skin=usePlums();
  const colors=React.useMemo(()=>({...baseColors,...skin,blue:skin.accent,red:skin.danger}),[skin]);
  const styles=React.useMemo(()=>makeStyles(colors),[colors]);

  const [
    presence,
    setPresence,
  ] =
    useState<
      EliseoCallPresence | null
    >(null);

  const live=useLiveScreen();
  useEffect(() => {
    if(!live||channel.type!=='voice')return;
    return listenToChannelCallPresence(
      serverId,
      channel.id,
      setPresence,
    );
  }, [
    serverId,
    channel.id,channel.type,live,
  ]);

  const KindIcon=channel.type==='voice'?Phone:Hash;
  const activeParticipants =
    presence?.active
      ? presence.participants
      : [];

  function openTextChannel() {
    navigation.navigate(
      'Chat',
      {
        conversationId:
          `channel:${serverId}:${channel.id}`,
        name:
          `# ${channel.name}`,
        serverId,
        channelId:
          channel.id,
      },
    );
  }

  function openVoiceCall() {
    navigation.navigate(
      'Call',
      {
        roomId:
          makeChannelCallRoomId(
            serverId,
            channel.id,
          ),
        contextType:
          'server',
        serverId,
        channelId:
          channel.id,
        title: channel.name,
        startWithVideo:
          false,
      },
    );
  }

  return (
    <View
      style={
        styles.channelRow
      }
    >
      <NativePressable
        haptic
        onPress={
          channel.type==='voice'?openVoiceCall:openTextChannel
        }
        style={
          styles.channelMain
        }
      >
        <View
          style={
            styles.channelInner
          }
        >
          <View
            style={
              styles.hash
            }
          >
            <KindIcon
              size={18}
              color={
                colors.blue
              }
            />
          </View>

          <View
            style={
              styles.channelText
            }
          >
            <Text
              numberOfLines={1}
              style={
                styles.channelName
              }
            >
              {channel.name}
            </Text>
            {channel.type==='voice'&&<Text style={{fontSize:13,color:colors.textSoft}}>Canal de voz · Toque para entrar</Text>}

            {activeParticipants.length >
              0 && (
              <View
                style={
                  styles.callPresence
                }
              >
                <View
                  style={
                    styles.callAvatars
                  }
                >
                  {activeParticipants
                    .slice(0, 3)
                    .map(
                      participant => (
                        <View
                          key={
                            `${participant.uid}-${participant.sessionId}`
                          }
                          style={
                            styles.callAvatar
                          }
                        >
                          <Avatar
                            name={
                              participant.username
                            }
                            uri={
                              participant.avatar
                            }
                            accent={
                              colors.blue2
                            }
                            size={18}
                          />
                        </View>
                      ),
                    )}
                </View>

                <Text
                  numberOfLines={1}
                  style={
                    styles.callPresenceText
                  }
                >
                  Em chamada
                  {activeParticipants.length >
                  3
                    ? ` +${
                        activeParticipants.length -
                        3
                      }`
                    : ''}
                </Text>
              </View>
            )}
          </View>

          <ChevronRight
            size={19}
            color={
              colors.faint
            }
          />
        </View>
      </NativePressable>

    </View>
  );
});

export function ServerScreen({
  navigation,
  route,
}: Props) {
  const skin=usePlums();
  const colors=React.useMemo(()=>({...baseColors,...skin,blue:skin.accent,red:skin.danger}),[skin]);
  const styles=React.useMemo(()=>makeStyles(colors),[colors]);

  const insets =
    useSafeAreaInsets();

  const serverId =
    route.params.serverId;

  const [
    server,
    setServer,
  ] =
    useState<
      EliseoServer | null
    >(null);

  const [
    channels,
    setChannels,
  ] =
    useState<
      EliseoChannel[]
    >([]);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    createOpen,
    setCreateOpen,
  ] =
    useState(false);

  const [
    channelName,
    setChannelName,
  ] =
    useState('');

  const [
    saving,
    setSaving,
  ] =
    useState(false);

  const [
    error,
    setError,
  ] =
    useState('');

  const warm=useWarmSubscription();
  useEffect(() => {
    if(!warm)return;
    const unsubscribe =
      listenToServer(
        serverId,

        incoming => {
          setServer(
            incoming,
          );

          setLoading(
            false,
          );
        },
      );

    return unsubscribe;
  }, [
    serverId,warm,
  ]);

  useEffect(() => {
    if(!warm)return;
    const unsubscribe =
      listenToServerChannels(
        serverId,

        incoming => {
          setChannels(
            incoming,
          );
        },
      );

    return unsubscribe;
  }, [
    serverId,warm,
  ]);

  const currentUid =
    auth.currentUser?.uid ??
    '';

  const owner =
    !!server &&
    server.ownerId ===
      currentUid;

  const [channelType,setChannelType]=useState<'text'|'voice'>('text');
  async function handleCreateChannel() {
    if (
      !currentUid
    ) {
      return;
    }

    try {
      setSaving(true);
      setError('');

      await createServerChannel(
        serverId,
        currentUid,
        channelName,channelType,
      );

      setChannelName('');
      setCreateOpen(false);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível criar o canal.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (
    loading
  ) {
    return (
      <View
        style={
          styles.loading
        }
      >
        <ActivityIndicator
          size="small"
          color={
            colors.blue
          }
        />
      </View>
    );
  }

  if (
    !server
  ) {
    return (
      <View
        style={[
          styles.root,

          {
            paddingTop:
              insets.top,
          },
        ]}
      >
        <ScreenHeader
          title="Servidor"
          left={
            <NativePressable
              haptic
              onPress={() =>
                navigation.goBack()
              }
              style={
                styles.headerAction
              }
            >
              <View
                style={
                  styles.headerActionInner
                }
              >
                <ArrowLeft
                  size={22}
                  color={
                    colors.textSoft
                  }
                />
              </View>
            </NativePressable>
          }
        />

        <View
          style={
            styles.notFound
          }
        >
          <Text
            style={
              styles.notFoundTitle
            }
          >
            Servidor não encontrado
          </Text>
        </View>
      </View>
    );
  }

  const accent =
    getAccent(
      server.id,
    );

  const heroContent = (
    <>
      <Text
        style={
          styles.heroTitle
        }
      >
        {server.name}
      </Text>

      <Text
        style={
          styles.heroMeta
        }
      >
        PLUMS · COMUNIDADE
      </Text>
    </>
  );

  return (
    <View
      style={[
        styles.root,

        {
          paddingTop:
            insets.top,

          paddingBottom:
            insets.bottom,
        },
      ]}
    >
      <ScreenHeader
        title={
          server.name
        }
        subtitle={`${
          server.members.length
        } ${
          server.members.length ===
          1
            ? 'membro'
            : 'membros'
        }`}
        left={
          <NativePressable
            haptic
            onPress={() =>
              navigation.goBack()
            }
            style={
              styles.headerAction
            }
          >
            <View
              style={
                styles.headerActionInner
              }
            >
              <ArrowLeft
                size={22}
                color={
                  colors.textSoft
                }
              />
            </View>
          </NativePressable>
        }
        right={
          owner ? (
            <ServerSettingsEditor
              server={server}
            />
          ) : null
        }
      />

      {!!server.banner ? (
        <Pressable accessibilityRole="imagebutton" accessibilityLabel="Abrir capa" onPress={()=>{
          if(isSafeRemoteFileUrl(server.banner))navigation.navigate('FileViewer',buildFileViewerParams({url:server.banner,title:server.name,contentType:'image/jpeg',fileName:'capa.jpg'}))
        }}>
        <ImageBackground
          source={{
            uri:
              server.banner,
          }}
          resizeMode="cover"
          style={
            styles.hero
          }
          imageStyle={
            styles.heroImage
          }
        >
          <View
            style={
              styles.heroOverlay
            }
          >
            {
              heroContent
            }
          </View>
        </ImageBackground></Pressable>
      ) : (
        <LinearGradient
          colors={[
            accent,
            '#152A2F',
          ]}
          start={{
            x: 0,
            y: 0,
          }}
          end={{
            x: 1,
            y: 1,
          }}
          style={
            styles.hero
          }
        >
          {
            heroContent
          }
        </LinearGradient>
      )}

      <View
        style={
          styles.sectionRow
        }
      >
        <Text
          style={
            styles.sectionTitle
          }
        >
          Canais
        </Text>

        {owner && (
          <NativePressable
            haptic
            onPress={() => {
              setChannelType('text');setChannelName('');
              setError('');
              setCreateOpen(true);
            }}
            style={
              styles.plus
            }
          >
            <View
              style={
                styles.plusInner
              }
            >
              <Plus
                size={18}
                color={
                  colors.muted
                }
              />
            </View>
          </NativePressable>
        )}
      </View>

      <FlatList initialNumToRender={10} maxToRenderPerBatch={6} windowSize={7}
        data={
          channels
        }
        keyExtractor={
          item =>
            item.id
        }
        contentContainerStyle={
          styles.list
        }
        ListEmptyComponent={
          <View
            style={
              styles.empty
            }
          >
            <Text
              style={
                styles.emptyText
              }
            >
              Nenhum canal neste servidor.
            </Text>
          </View>
        }
        renderItem={({
          item,
          index,
        }) => (
          <ChannelRow
            serverId={
              server.id
            }
            channel={
              item
            }
            navigation={
              navigation
            }
            index={
              index
            }
          />
        )}
      />

      <Modal
        visible={
          createOpen
        }
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (
            !saving
          ) {
            setCreateOpen(
              false,
            );
          }
        }}
      >
        <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1,backgroundColor:'#08080799'}} contentContainerStyle={{flexGrow:1,justifyContent:'flex-end',padding:12}}>
          <View style={[ui.section,{borderRadius:28,backgroundColor:skin.panel,paddingBottom:24,gap:16}]}>
            <View style={ui.row}>
              <Text style={[ui.heading,ui.fill,{color:skin.text}]}>Criar canal</Text>
              <IconButton label="Fechar" icon={X} disabled={saving} onPress={()=>setCreateOpen(false)}/>
            </View>
            <View style={[ui.row,{minHeight:54}]} accessibilityRole="radiogroup">
              {(['text','voice'] as const).map(k=>{
                const active=channelType===k,Icon=k==='text'?Hash:Phone,color=active?skin.bg:skin.text;
                return <Pressable key={k} accessibilityRole="radio" accessibilityState={{checked:active}} disabled={saving} onPress={()=>setChannelType(k)} style={[ui.fill,ui.row,ui.center,{minHeight:52,borderRadius:18,backgroundColor:active?skin.text:skin.panel3}]}>
                 <Icon size={19} color={color}/><Text style={{fontSize:16,fontWeight:'700',color}}>{k==='text'?'Texto':'Só voz'}</Text>
                </Pressable>})}
            </View>
            <Text style={[ui.body,{color:skin.textSoft}]}>{channelType==='voice'?'Sala de áudio sem mensagens.':'Canal de mensagens sem chamadas.'}</Text>
            <TextInput style={[ui.field,{fontSize:16,color:skin.text,borderColor:skin.field,backgroundColor:skin.bg}]} placeholder="Nome do canal" placeholderTextColor={skin.muted} editable={!saving} value={channelName} onChangeText={setChannelName} autoCorrect={false} maxLength={30} onSubmitEditing={()=>{if(!saving&&channelName.trim())void handleCreateChannel()}}/>
            {!!error&&<Text style={{color:skin.danger}}>{error}</Text>}
            <Action label={channelType==='voice'?'Criar canal de voz':'Criar canal de texto'} disabled={!channelName.trim()} busy={saving} onPress={handleCreateChannel}/>
          </View>
        </ScrollView>
      </Modal>
    </View>
  );
}

const makeStyles = (colors:typeof baseColors) => StyleSheet.create({
    root: {
      flex: 1,

      backgroundColor: 'transparent',
    },

    loading: {
      flex: 1,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor: 'transparent',
    },

    headerAction: {
      width: 44,
      height: 44,
    },

    headerActionInner: {
      flex: 1,

      alignItems:
        'center',

      justifyContent:
        'center',

      borderRadius:
        14,

      backgroundColor:
        colors.panel2,
    },

    hero: {
      minHeight: 170,

      marginHorizontal:
        spacing.md,

      marginTop: 4,

      padding: 18,

      justifyContent:
        'flex-end',

      borderRadius:
        radii.xl,

      overflow:
        'hidden',
    },

    heroImage: {
      borderRadius:
        radii.xl,
    },

    heroOverlay: {
      position:
        'absolute',

      left: 0,
      right: 0,
      top: 0,
      bottom: 0,

      padding: 18,

      justifyContent:
        'flex-end',

      backgroundColor:
        'rgba(5,10,20,0.36)',
    },

    heroTitle: {
      color:
        colors.white,

      fontSize: 26,

      fontWeight:
        '800',

      letterSpacing:
        -0.7,
    },

    heroMeta: {
      marginTop: 5,

      color:
        'rgba(255,255,255,0.68)',

      fontSize: 12,

      fontWeight:
        '700',

      letterSpacing:
        1.5,
    },

    sectionRow: {
      minHeight: 52,

      marginTop: 12,

      flexDirection:
        'row',

      alignItems:
        'center',

      paddingHorizontal:
        spacing.lg,
    },

    sectionTitle: {
      color:
        colors.muted,

      fontSize: 12,

      fontWeight:
        '700',

      textTransform:
        'uppercase',

      letterSpacing:
        0.7,
    },

    plus: {
      width: 38,
      height: 38,

      marginLeft:
        'auto',
    },

    plusInner: {
      flex: 1,

      alignItems:
        'center',

      justifyContent:
        'center',

      borderRadius:
        12,
    },

    list: {
      paddingHorizontal:
        spacing.md,

      gap: 6,

      paddingBottom: 24,
    },

    channelRow: {
      minHeight: 58,

      flexDirection:
        'row',

      alignItems:
        'stretch',

      gap: 6,
    },

    channelMain: {
      flex: 1,

      minHeight: 58,
    },

    channelInner: {
      flex: 1,

      flexDirection:
        'row',

      alignItems:
        'center',

      paddingHorizontal:
        11,

      backgroundColor:
        colors.panel,

      borderRadius:
        radii.md,
    },

    hash: {
      width: 36,
      height: 36,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        'rgba(125,59,205,0.08)',

      borderRadius:
        12,
    },

    channelText: {
      flex: 1,

      minWidth: 0,

      marginLeft: 10,
    },

    channelName: {
      color:
        colors.textSoft,

      fontSize: 14,

      fontWeight:
        '600',
    },

    callPresence: {
      height: 20,

      marginTop: 2,

      flexDirection:
        'row',

      alignItems:
        'center',

      gap: 6,
    },

    callAvatars: {
      flexDirection:
        'row',

      alignItems:
        'center',
    },

    callAvatar: {
      marginRight: -4,

      borderWidth: 1.5,

      borderColor:
        colors.panel,

      borderRadius: 10,
    },

    callPresenceText: {
      color:
        colors.blue,

      fontSize: 12,

      fontWeight:
        '600',
    },

    callButton: {
      width: 48,

      minHeight: 58,
    },

    callButtonInner: {
      flex: 1,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        colors.panel,

      borderRadius:
        radii.md,
    },

    callButtonActive: {
      backgroundColor:
        'rgba(125,59,205,0.09)',
    },

    empty: {
      paddingVertical:
        30,

      alignItems:
        'center',
    },

    emptyText: {
      color:
        colors.faint,

      fontSize: 12,
    },

    notFound: {
      flex: 1,

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    notFoundTitle: {
      color:
        colors.text,

      fontSize: 16,

      fontWeight:
        '700',
    },

    modalBackdrop: {
      flex: 1,

      justifyContent:
        'center',

      paddingHorizontal:
        22,

      backgroundColor:
        'rgba(3,7,13,0.78)',
    },

    modalCard: {
      width: '100%',

      maxWidth: 440,

      alignSelf:
        'center',

      padding: 18,

      backgroundColor:
        colors.panel,

      borderRadius:
        radii.xl,
    },

    modalHeader: {
      minHeight: 44,

      flexDirection:
        'row',

      alignItems:
        'center',

      marginBottom: 15,
    },

    modalTitle: {
      flex: 1,

      color:
        colors.text,

      fontSize: 18,

      fontWeight:
        '700',
    },

    close: {
      width: 40,
      height: 40,
    },

    closeInner: {
      flex: 1,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        colors.panel2,

      borderRadius:
        13,
    },

    label: {
      marginBottom: 7,

      color:
        colors.textSoft,

      fontSize: 12,

      fontWeight:
        '600',
    },

    input: {
      height: 50,

      paddingHorizontal:
        14,

      color:
        colors.text,

      backgroundColor:
        colors.panel2,

      borderRadius:
        14,

      fontSize: 13,
    },

    error: {
      marginTop: 10,

      color:
        '#FF8798',

      fontSize: 12,
    },

    submit: {
      height: 49,

      marginTop: 16,
    },

    submitInner: {
      flex: 1,

      alignItems:
        'center',

      justifyContent:
        'center',

      backgroundColor:
        colors.blue2,

      borderRadius:
        14,
    },

    submitText: {
      color:
        colors.white,

      fontSize: 13,

      fontWeight:
        '700',
    },
  });