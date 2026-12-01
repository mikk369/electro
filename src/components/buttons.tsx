import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from '@/theme';

type GridProps = { label: string; active?: boolean; onPress: () => void };

/** Grid button used for toggles (active state) and navigation. */
export function GridButton({ label, active = false, onPress }: GridProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.btn, active && styles.active, pressed && styles.pressed]}>
      <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
        {active ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Square icon button (view switcher, menu, close). */
export function IconButton({
  icon,
  active = false,
  onPress,
}: {
  icon: IconName;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.icon, active && styles.active, pressed && styles.pressed]}>
      <Ionicons name={icon} size={18} color={active ? colors.accent : colors.muted} />
    </Pressable>
  );
}

/** Segmented control: one option selected. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, active && styles.segmentActive, o.disabled && styles.disabled]}>
            <Text style={[styles.segmentText, active && styles.labelActive]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Small toggle chip (multi-select). */
export function Chip({
  label,
  active,
  color = colors.accent,
  onPress,
}: {
  label: string;
  active: boolean;
  color?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && { borderColor: color, backgroundColor: `${color}22` }]}>
      <View style={[styles.chipDot, { backgroundColor: active ? color : colors.faint }]} />
      <Text style={[styles.chipText, active && styles.labelActive]}>{label}</Text>
    </Pressable>
  );
}

/** Number input with − / + buttons. */
export function Stepper({
  value,
  onChange,
  step,
  min,
  max,
  decimals = 0,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min: number;
  max: number;
  decimals?: number;
  suffix?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const clamp = (v: number) => Number(Math.min(max, Math.max(min, v)).toFixed(decimals));

  const commit = () => {
    if (text === null) return;
    const v = parseFloat(text.replace(',', '.'));
    if (!Number.isNaN(v)) onChange(clamp(v));
    setText(null);
  };

  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepBtn} onPress={() => onChange(clamp(value - step))} hitSlop={4}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <TextInput
        style={styles.stepInput}
        value={text ?? value.toFixed(decimals)}
        onChangeText={setText}
        onEndEditing={commit}
        onSubmitEditing={commit}
        keyboardType="decimal-pad"
        returnKeyType="done"
        selectTextOnFocus
      />
      {suffix ? <Text style={styles.stepSuffix}>{suffix}</Text> : null}
      <Pressable style={styles.stepBtn} onPress={() => onChange(clamp(value + step))} hitSlop={4}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

/** Full-width primary action button. */
export function PrimaryButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
      {icon ? <Ionicons name={icon} size={18} color={colors.accent} /> : null}
      <Text style={styles.primaryText}>{label}</Text>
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
    paddingHorizontal: 4,
  },
  active: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  labelActive: { color: colors.text },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  segmentText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepBtnText: { color: colors.text, fontSize: 18, fontWeight: '600' },
  stepInput: {
    minWidth: 64,
    flexGrow: 1,
    height: 34,
    textAlign: 'center',
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    fontVariant: ['tabular-nums'],
  },
  stepSuffix: { color: colors.muted, fontSize: 13 },
  primary: {
    flexDirection: 'row',
    gap: 8,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  primaryText: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
