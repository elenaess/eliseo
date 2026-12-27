import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  onAuthStateChanged,
} from '@react-native-firebase/auth';

import {
  auth,
} from '../services/firebase';

import {
  AppBackground,
  listenToAppPreferences,
  setAppBackground,
} from '../services/preferences';

import {
  colors,
} from '../theme';

export type AppPalette = {
  bg: string;
  panel: string;
  panel2: string;
  panel3: string;
  text: string;
  textSoft: string;
  muted: string;
  faint: string;
  border: string;
};

type AppAppearanceContextValue = {
  background: AppBackground;
  backgroundColor: string;
  isWhite: boolean;
  loading: boolean;
  dataSaver: boolean;
  palette: AppPalette;
  setBackground: (
    background: AppBackground,
  ) => Promise<void>;
};

const darkPalette: AppPalette = {
  bg: colors.bg,
  panel: colors.panel,
  panel2: colors.panel2,
  panel3: colors.panel3,
  text: colors.text,
  textSoft: colors.textSoft,
  muted: colors.muted,
  faint: colors.faint,
  border: colors.border,
};

const whitePalette: AppPalette = {
  bg: '#F8FAF8',
  panel: '#FFFFFF',
  panel2: '#EEF4F1',
  panel3: '#E4EFEA',
  text: '#172A2B',
  textSoft: '#334D4C',
  muted: '#526C6B',
  faint: '#647C7D',
  border: '#DDE8E4',
};

const AppAppearanceContext =
  createContext<
    AppAppearanceContextValue | null
  >(null);

export function AppAppearanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [
    background,
    setBackgroundState,
  ] =
    useState<AppBackground>(
      'white',
    );

  const [dataSaver,setDataSaver] = useState(false);
  const [loading, setLoading] =
    useState(true);

  const [uid, setUid] =
    useState(
      auth.currentUser?.uid ??
        '',
    );

  useEffect(() => {
    return onAuthStateChanged(
      auth,
      user => {
        setUid(
          user?.uid ?? '',
        );
      },
    );
  }, []);

  useEffect(() => {
    if (!uid) {
      setBackgroundState(
        'white',
      );
      setDataSaver(false);
      setLoading(false);
      return;
    }

    setLoading(true);

    return listenToAppPreferences(
      uid,
      preferences => {
        setDataSaver(preferences.settings.dataSaver);
        setBackgroundState(
          preferences.background,
        );
        setLoading(false);
      },
    );
  }, [uid]);

  const isWhite =
    background === 'white';

  const palette =
    useMemo(
      () =>
        isWhite
          ? whitePalette
          : darkPalette,
      [isWhite],
    );

  async function setBackground(
    nextBackground: AppBackground,
  ) {
    if (!uid) {
      return;
    }

    // Atualização otimista para o app mudar na hora.
    setBackgroundState(
      nextBackground,
    );

    try {
      await setAppBackground(
        uid,
        nextBackground,
      );
    } catch (error) {
      setBackgroundState(background);
      throw error;
    }
  }

  const value =
    useMemo<
      AppAppearanceContextValue
    >(
      () => ({
        background,
        backgroundColor:
          palette.bg,
        isWhite,
        dataSaver,
        loading,
        palette,
        setBackground,
      }),
      [
        background,
        isWhite,
        dataSaver,
        loading,
        palette,
      ],
    );

  return (
    <AppAppearanceContext.Provider
      value={value}
    >
      {children}
    </AppAppearanceContext.Provider>
  );
}

export function useAppAppearance() {
  const context =
    useContext(
      AppAppearanceContext,
    );

  if (!context) {
    throw new Error(
      'useAppAppearance precisa estar dentro de AppAppearanceProvider.',
    );
  }

  return context;
}
