import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme';

type Props = { label: string; active?: boolean; onPress: () => void };

/** Grid button used for toggles (active state) and navigation. */
export function GridButton({ label, active = false, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.btn, active && styles.active, pressed && styles.pressed]}>
      <Text style={[styles.label, active && styles.labelActive]}>
        {active ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  active: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  pressed: { opacity: 0.7 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  labelActive: { color: colors.text },
});
