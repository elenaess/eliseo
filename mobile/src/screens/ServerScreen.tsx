import {usePlums} from '../components/Plums';
import {KeyboardSheet as Modal} from '../components/KeyboardSheet';
import React, {
  useEffect,
  useState,
} from 'react';

import {ActivityIndicator, FlatList, ImageBackground,  StyleSheet, View} from 'react-native';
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

import Animated, {
  FadeInDown,
} from 'react-native-reanimated';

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

function ChannelRow({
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

  useEffect(() => {
    if(channel.type!=='voice')return;
    return listenToChannelCallPresence(
      serverId,
      channel.id,
      setPresence,
    );
  }, [
    serverId,
    channel.id,channel.type,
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
    <Animated.View
      entering={FadeInDown
        .duration(210)
        .delay(
          Math.min(index,4) * 18,
        )}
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

    </Animated.View>
  );
}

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

  useEffect(() => {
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
    serverId,
  ]);

  useEffect(() => {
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
    serverId,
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
        </ImageBackground>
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

      <FlatList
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
        <View
          style={
            styles.modalBackdrop
          }
        >
          <View
            style={
              styles.modalCard
            }
          >
            <View
              style={
                styles.modalHeader
              }
            >
              <Text
                style={
                  styles.modalTitle
                }
              >
                Criar canal
              </Text>

              <NativePressable
                disabled={
                  saving
                }
                onPress={() =>
                  setCreateOpen(
                    false,
                  )
                }
                style={
                  styles.close
                }
              >
                <View
                  style={
                    styles.closeInner
                  }
                >
                  <X
                    size={19}
                    color={
                      colors.muted
                    }
                  />
                </View>
              </NativePressable>
            </View>

            <View style={{flexDirection:'row',gap:8,marginVertical:14}}>
              {(['text','voice'] as const).map(k=><NativePressable key={k} disabled={saving} onPress={()=>setChannelType(k)} style={{flex:1}}>
               <View style={{padding:13,borderRadius:18,alignItems:'center',backgroundColor:k===channelType?colors.blue:colors.panel}}>
                <Text style={{fontSize:15,fontWeight:'700',color:k===channelType?colors.bg:colors.text}}>{k==='voice'?'Só voz':'Texto'}</Text>
               </View></NativePressable>)}
            </View>
            <Text
              style={
                styles.label
              }
            >
              Nome do canal
            </Text>

            <TextInput
              value={
                channelName
              }
              onChangeText={
                setChannelName
              }
              placeholder="ex: geral"
              placeholderTextColor={
                colors.faint
              }
              style={
                styles.input
              }
              maxLength={
                30
              }
              autoCapitalize="none"
              autoCorrect={
                false
              }
              autoFocus
              editable={
                !saving
              }
              onSubmitEditing={
                handleCreateChannel
              }
            />

            {!!error && (
              <Text
                style={
                  styles.error
                }
              >
                {error}
              </Text>
            )}

            <NativePressable
              haptic
              disabled={
                saving
              }
              onPress={
                handleCreateChannel
              }
              style={
                styles.submit
              }
            >
              <View
                style={
                  styles.submitInner
                }
              >
                {saving ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      colors.white
                    }
                  />
                ) : (
                  <Text
                    style={
                      styles.submitText
                    }
                  >
                    Criar canal
                  </Text>
                )}
              </View>
            </NativePressable>
          </View>
        </View>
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