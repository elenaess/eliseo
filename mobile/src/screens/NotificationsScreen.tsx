import {useLiveScreen} from '../components/useStill';
import {Group,Row} from '../components/AccountRows';
import {Header,IconButton} from '../components/Plums';
import {t,useI18nVersion} from '../i18n';
import React, {
  useEffect,
  useMemo,
  useState,
} from 'react';

import {ActivityIndicator, FlatList, StyleSheet, Switch, View} from 'react-native';
import {Text} from '../components/Typography';

import type {
  NativeStackScreenProps,
} from '@react-navigation/native-stack';

import {
  ArrowLeft,
  Bell,
  BellOff,
  CheckCheck,
  Hash,
  MessageCircle,
} from 'lucide-react-native';

import {
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
  NativePressable,
} from '../components/NativePressable';

import {
  useAppAppearance,
} from '../context/AppAppearanceContext';

import {
  auth,
} from '../services/firebase';

import {
  EliseoNotificationItem,
  listenToNotificationFeed,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications';

import {
  AppPreferences,
  DEFAULT_APP_PREFERENCES,
  listenToAppPreferences,
  setDmNotificationsEnabled,
  setNotificationsEnabled,
  setServerNotificationsEnabled,
} from '../services/preferences';

import {
  colors,
  radii,
  spacing,
} from '../theme';

import type {
  RootStackParamList,
} from '../types/navigation';

type Props =
  NativeStackScreenProps<
    RootStackParamList,
    'Notifications'
  >;

function formatNotificationTime(
  timestamp: any,
) {
  const date =
    timestamp?.toDate?.();

  if (!date) {
    return 'agora';
  }

  const now = new Date();

  if (
    date.toDateString() ===
    now.toDateString()
  ) {
    return date.toLocaleTimeString(
      'pt-BR',
      {
        hour: '2-digit',
        minute: '2-digit',
      },
    );
  }

  return date.toLocaleDateString(
    'pt-BR',
    {
      day: '2-digit',
      month: 'short',
    },
  );
}

export function NotificationsScreen({
  navigation,
}: Props) {
  useI18nVersion();
  const insets =
    useSafeAreaInsets();

  const {
    palette,
  } = useAppAppearance();

  const uid =
    auth.currentUser?.uid ?? '';

  const [preferences, setPreferences] =
    useState<AppPreferences>(
      DEFAULT_APP_PREFERENCES,
    );

  const [items, setItems] =
    useState<
      EliseoNotificationItem[]
    >([]);

  const [loading, setLoading] =
    useState(true);

  const live=useLiveScreen();
  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState('');

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }

    return listenToAppPreferences(
      uid,
      incoming => {
        setPreferences(incoming);
      },
    );
  }, [uid]);

  useEffect(() => {
    if(!live)return;
    if (
      !uid ||
      !preferences.notifications.enabled
    ) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    return listenToNotificationFeed(
      uid,
      incoming => {
        setItems(incoming);
        setLoading(false);
      },
    );
  }, [
    uid,
    preferences.notifications.enabled,live,
  ]);

  const visibleItems =
    useMemo(
      () =>
        items.filter(item => {
          if (
            item.kind === 'dm'
          ) {
            return preferences
              .notifications.dms;
          }

          return preferences
            .notifications.servers;
        }),
      [items, preferences],
    );

  const totalUnread =
    useMemo(
      () =>
        visibleItems.reduce(
          (sum, item) =>
            sum +
            Math.max(
              1,
              item.unreadCount,
            ),
          0,
        ),
      [visibleItems],
    );

  async function changeMaster(
    enabled: boolean,
  ) {
    if (!uid || saving) {
      return;
    }

    try {
      setSaving(true);
      setError('');
      await setNotificationsEnabled(
        uid,
        enabled,
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível atualizar as notificações.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeDms(
    enabled: boolean,
  ) {
    if (!uid || saving) {
      return;
    }

    try {
      setSaving(true);
      setError('');
      await setDmNotificationsEnabled(
        uid,
        enabled,
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível atualizar as DMs.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeServers(
    enabled: boolean,
  ) {
    if (!uid || saving) {
      return;
    }

    try {
      setSaving(true);
      setError('');
      await setServerNotificationsEnabled(
        uid,
        enabled,
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível atualizar os servidores.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function openNotification(
    item: EliseoNotificationItem,
  ) {
    if (!uid) {
      return;
    }

    try {
      await markNotificationRead(
        uid,
        item,
      );
    } catch {
      // A navegação continua mesmo se a marcação de leitura falhar.
    }

    if (item.kind === 'dm') {
      navigation.navigate(
        'Chat',
        {
          conversationId:
            item.conversationId,
          name:
            item.chatName,
          otherUid:
            item.otherUid,
        },
      );
      return;
    }

    navigation.navigate(
      'Chat',
      {
        conversationId:
          item.conversationId,
        name:
          item.chatName,
        serverId:
          item.serverId,
        channelId:
          item.channelId,
      },
    );
  }

  async function markEverything() {
    if (
      !uid ||
      saving ||
      visibleItems.length === 0
    ) {
      return;
    }

    try {
      setSaving(true);
      setError('');
      await markAllNotificationsRead(
        uid,
        visibleItems,
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível marcar tudo como lido.',
      );
    } finally {
      setSaving(false);
    }
  }

  const notificationsEnabled =
    preferences.notifications.enabled;

  return (
    <View style={{flex:1}}>
      <Header title={t('plums.notifications')} leading={<IconButton icon={ArrowLeft} label={t('common.back')} onPress={navigation.goBack}/>} actions={notificationsEnabled&&totalUnread>0?<View style={styles.badge}><Text style={styles.badgeText}>{totalUnread>99?"99+":totalUnread}</Text></View>:undefined}/>
      <FlatList data={notificationsEnabled&&!loading?visibleItems:[]} initialNumToRender={9} maxToRenderPerBatch={5} windowSize={7} keyExtractor={item=>item.id}
      style={[
        styles.root,
        {
          backgroundColor:
            palette.bg,
        },
      ]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: 0,
          paddingBottom:
            Math.max(
              insets.bottom + 26,
              34,
            ),
        },
      ]}
      showsVerticalScrollIndicator={
        false
      }
    ListHeaderComponent={<>
      <Group label="Controle">
        <Row icon={notificationsEnabled?Bell:BellOff} title="Notificações" hint="Ativa ou desativa a central de notificações." value={notificationsEnabled} change={changeMaster} disabled={saving}/>
        <Row icon={MessageCircle} title="Mensagens diretas" hint="Mostrar novas mensagens privadas." value={preferences.notifications.dms} change={changeDms} disabled={saving||!notificationsEnabled}/>
        <Row icon={Hash} title="Servidores" hint="Mostrar mensagens dos canais." value={preferences.notifications.servers} change={changeServers} disabled={saving||!notificationsEnabled}/>
      </Group>

      {!!error && (
        <Text
          style={styles.error}
        >
          {error}
        </Text>
      )}

      <View
        style={styles.notificationsHeading}
      >
        <Text
          style={[
            styles.section,
            styles.sectionNoBottom,
            {
              color:
                palette.muted,
            },
          ]}
        >
          RECENTES
        </Text>

        {notificationsEnabled &&
          visibleItems.length > 0 && (
          <NativePressable
            haptic
            disabled={saving}
            onPress={() => {
              void markEverything();
            }}
            style={styles.markAll}
          >
            <View
              style={[
                styles.markAllInner,
                {
                  backgroundColor:
                    palette.panel2,
                },
              ]}
            >
              <CheckCheck
                size={15}
                color={colors.blue}
              />

              <Text
                style={styles.markAllText}
              >
                Marcar como lidas
              </Text>
            </View>
          </NativePressable>
        )}
      </View>

      {!notificationsEnabled ? (
        <EmptyState
          palette={palette}
          icon="off"
          title="Notificações desativadas"
          description="Ative a opção acima para voltar a receber DMs e novidades dos servidores nesta tela."
        />
      ) : loading ? (
        <View
          style={styles.loading}
        >
          <ActivityIndicator
            size="small"
            color={colors.blue}
          />
        </View>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          palette={palette}
          icon="bell"
          title="Tudo em dia"
          description="Quando chegar uma nova DM ou mensagem de servidor, ela aparece aqui."
        />
      ) : null}</>}
      renderItem={({item})=>(
              <NativePressable
                key={item.id}
                haptic
                onPress={() => {
                  void openNotification(
                    item,
                  );
                }}
                style={
                  styles.notificationPressable
                }
              >
                <View
                  style={[
                    styles.notificationCard,
                    {
                      backgroundColor:
                        palette.panel,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.notificationIcon,
                      {
                        backgroundColor:
                          palette.panel2,
                      },
                    ]}
                  >
                    {item.kind ===
                    'dm' ? (
                      <MessageCircle
                        size={20}
                        color={colors.blue}
                      />
                    ) : (
                      <Hash
                        size={20}
                        color={colors.blue}
                      />
                    )}
                  </View>

                  <View
                    style={
                      styles.notificationText
                    }
                  >
                    <View
                      style={styles.notificationTitleRow}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.notificationTitle,
                          {
                            color:
                              palette.textSoft,
                          },
                        ]}
                      >
                        {item.title}
                      </Text>

                      <Text
                        style={[
                          styles.notificationTime,
                          {
                            color:
                              palette.faint,
                          },
                        ]}
                      >
                        {formatNotificationTime(
                          item.createdAt,
                        )}
                      </Text>
                    </View>

                    {item.kind ===
                      'server' && (
                      <Text
                        style={styles.channelName}
                      >
                        {item.chatName}
                      </Text>
                    )}

                    <Text
                      numberOfLines={2}
                      style={[
                        styles.notificationBody,
                        {
                          color:
                            palette.muted,
                        },
                      ]}
                    >
                      {item.body}
                    </Text>
                  </View>

                  {item.unreadCount > 1 && (
                    <View
                      style={styles.countBubble}
                    >
                      <Text
                        style={styles.countText}
                      >
                        {item.unreadCount > 99
                          ? '99+'
                          : item.unreadCount}
                      </Text>
                    </View>
                  )}
                </View>
              </NativePressable>
      )}/></View>
  );
}

type MiniPalette =
  ReturnType<
    typeof useAppAppearance
  >['palette'];

function EmptyState({
  palette,
  icon,
  title,
  description,
}: {
  palette: MiniPalette;
  icon: 'bell' | 'off';
  title: string;
  description: string;
}) {
  return (
    <View
      style={styles.empty}
    >
      <View
        style={[
          styles.emptyIcon,
          {
            backgroundColor:
              palette.panel2,
          },
        ]}
      >
        {icon === 'off' ? (
          <BellOff
            size={28}
            color={palette.muted}
          />
        ) : (
          <Bell
            size={28}
            color={colors.blue}
          />
        )}
      </View>

      <Text
        style={[
          styles.emptyTitle,
          {
            color:
              palette.text,
          },
        ]}
      >
        {title}
      </Text>

      <Text
        style={[
          styles.emptyText,
          {
            color:
              palette.faint,
          },
        ]}
      >
        {description}
      </Text>
    </View>
  );
}

const styles =
  StyleSheet.create({
    root: {
      flex: 1,
    },

    content: {
      paddingHorizontal:
        spacing.md,
    },

    badge: {
      minWidth: 28,
      height: 28,
      paddingHorizontal: 7,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.blue2,
      borderRadius: 14,
    },

    badgeText: {
      color: colors.white,
      fontSize: 12,
      fontWeight: '800',
    },

    section: {
      marginTop: 12,
      marginBottom: 8,
      paddingHorizontal: 4,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.8,
    },

    sectionNoBottom: {
      marginBottom: 0,
    },

    settingsCard: {
      overflow: 'hidden',
      borderRadius: radii.md,
    },

    settingRow: {
      minHeight: 76,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
    },

    settingIcon: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
    },

    settingText: {
      flex: 1,
      marginHorizontal: 11,
    },

    settingTitle: {
      fontSize: 12,
      fontWeight: '700',
    },

    settingDescription: {
      marginTop: 4,
      fontSize: 12,
      lineHeight: 16,
    },

    divider: {
      height: 1,
      marginLeft: 63,
    },

    error: {
      marginTop: 9,
      paddingHorizontal: 4,
      color: '#FF7085',
      fontSize: 12,
    },

    notificationsHeading: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
    },

    markAll: {
      height: 34,
    },

    markAllInner: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 10,
      borderRadius: 11,
    },

    markAllText: {
      color: colors.blue,
      fontSize: 12,
      fontWeight: '700',
    },

    loading: {
      minHeight: 220,
      alignItems: 'center',
      justifyContent: 'center',
    },

    notificationList: {
      gap: 7,
    },

    notificationPressable: {
      minHeight: 78,
    },

    notificationCard: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 11,
      borderRadius: radii.md,
    },

    notificationIcon: {
      width: 42,
      height: 42,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 13,
    },

    notificationText: {
      flex: 1,
      minWidth: 0,
      marginLeft: 11,
    },

    notificationTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },

    notificationTitle: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
    },

    notificationTime: {
      fontSize: 12,
    },

    channelName: {
      marginTop: 2,
      color: colors.blue,
      fontSize: 12,
      fontWeight: '700',
    },

    notificationBody: {
      marginTop: 3,
      fontSize: 12,
      lineHeight: 16,
    },

    countBubble: {
      minWidth: 24,
      height: 24,
      marginLeft: 8,
      paddingHorizontal: 6,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.blue2,
      borderRadius: 12,
    },

    countText: {
      color: colors.white,
      fontSize: 12,
      fontWeight: '800',
    },

    empty: {
      minHeight: 230,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 30,
    },

    emptyIcon: {
      width: 62,
      height: 62,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 20,
    },

    emptyTitle: {
      marginTop: 12,
      fontSize: 14,
      fontWeight: '700',
    },

    emptyText: {
      maxWidth: 280,
      marginTop: 5,
      fontSize: 12,
      lineHeight: 15,
      textAlign: 'center',
    },
  });
