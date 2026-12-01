import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

export const FLAGS = { ee: '🇪🇪', lv: '🇱🇻', lt: '🇱🇹', fi: '🇫🇮' } as const;
export const COUNTRY_NAMES = { ee: 'Eesti', lv: 'Läti', lt: 'Leedu', fi: 'Soome' } as const;
export const COUNTRY_COLORS = { ee: '#00C2A8', lv: '#7C8CFF', lt: '#FFC233', fi: '#5BC0EB' } as const;

export function closeScreen() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Title bar for sub-screens with a close button. */
export function ScreenHeader({ title, icon }: { title: string; icon?: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>
        {icon ? `${icon} ` : ''}
        {title}
      </Text>
      <Pressable onPress={closeScreen} hitSlop={10} style={styles.close}>
        <Ionicons name="close" size={22} color={colors.muted} />
      </Pressable>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionLabel({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.section}>{children}</Text>
      {right}
    </View>
  );
}

export function Loading({ text }: { text?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} />
      {text ? <Text style={styles.muted}>{text}</Text> : null}
    </View>
  );
}

export function ErrorView({ message }: { message: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.muted}>Andmeid ei õnnestunud laadida.</Text>
      <Text style={styles.faint}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { color: colors.faint, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  center: { flex: 1, minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  muted: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  faint: { color: colors.faint, fontSize: 12, textAlign: 'center' },
});
