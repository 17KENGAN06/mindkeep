import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';
import { palettes, type ThemeMode } from '../../theme';
import { THEME_STORAGE_KEY, ThemeContext } from './theme-context';

function parseTheme(value: string | null): ThemeMode {
  return value === 'light' ? 'light' : 'dark';
}

export async function hydrateTheme(): Promise<ThemeMode> {
  const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
  return parseTheme(stored);
}

export function ThemeProvider({
  children,
  initialTheme,
}: {
  children: ReactNode;
  initialTheme: ThemeMode;
}) {
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme);

  useEffect(() => {
    void AsyncStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  // Keyboard, system dialogs and pickers follow the app's theme, not the phone's.
  useEffect(() => {
    Appearance.setColorScheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  const value = useMemo(
    () => ({
      theme,
      colors: palettes[theme],
      toggleTheme,
      setTheme,
    }),
    [setTheme, theme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}
