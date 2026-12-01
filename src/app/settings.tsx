import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Segmented, Stepper } from '@/components/buttons';
import { Card, ScreenHeader, SectionLabel } from '@/components/ui';
import {
  cancelReminder,
  ensureNotificationPermission,
  listPlanReminders,
  sendTestNotification,
  type PlanReminder,
} from '@/lib/alerts';
import { formatDateEt, formatHM } from '@/lib/time';
import { useSettings } from '@/state/settings';
import { colors, levelColors } from '@/theme';

export default function SettingsScreen() {
  const { settings, update } = useSettings();
  const [reminders, setReminders] = useState<PlanReminder[]>([]);

  const refreshReminders = useCallback(() => {
    listPlanReminders().then(setReminders, () => {});
  }, []);
  useEffect(refreshReminders, [refreshReminders]);

  const needPermission = async () => {
    if (await ensureNotificationPermission()) return true;
    Alert.alert('Teavitused on keelatud', 'Luba Electro teavitused telefoni seadetes.');
    return false;
  };

  const toggleAlerts = async (on: boolean) => {
    if (on && !(await needPermission())) return;
    update({ alertsOn: on });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScreenHeader title="Seaded" icon="⚙️" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card>
          <SectionLabel>HINNAD</SectionLabel>
          <Row label="Näita hindu koos KM-ga (24%)">
            <Switch value={settings.vat} onValueChange={(vat) => update({ vat })} trackColor={{ true: colors.accent }} />
          </Row>
          <Row label="15-minutilised hinnad">
            <Switch
              value={!settings.hourly}
              onValueChange={(v) => update({ hourly: !v })}
              trackColor={{ true: colors.accent }}
            />
          </Row>
          <Segmented
            value={settings.unit}
            onChange={(unit) => update({ unit })}
            options={[
              { value: 'ckwh', label: 's/kWh' },
              { value: 'mwh', label: '€/MWh' },
            ]}
          />
        </Card>

        <Card>
          <SectionLabel>HINNATEAVITUSED</SectionLabel>
          <Row label="Teavita, kui algab soodne või kallis hind">
            <Switch value={settings.alertsOn} onValueChange={toggleAlerts} trackColor={{ true: colors.accent }} />
          </Row>
          <View style={[styles.field, !settings.alertsOn && styles.disabled]}>
            <Text style={styles.fieldLabel}>
              <Text style={{ color: levelColors[0] }}>● </Text>Soodne, kui hind alla (koos KM-ga)
            </Text>
            <Stepper
              value={settings.cheapBelow}
              onChange={(v) => update({ cheapBelow: Math.min(v, settings.expensiveAbove) })}
              step={0.5}
              min={-10}
              max={100}
              decimals={1}
              suffix="s/kWh"
            />
          </View>
          <View style={[styles.field, !settings.alertsOn && styles.disabled]}>
            <Text style={styles.fieldLabel}>
              <Text style={{ color: levelColors[3] }}>● </Text>Kallis, kui hind üle (koos KM-ga)
            </Text>
            <Stepper
              value={settings.expensiveAbove}
              onChange={(v) => update({ expensiveAbove: Math.max(v, settings.cheapBelow) })}
              step={0.5}
              min={0}
              max={200}
              decimals={1}
              suffix="s/kWh"
            />
          </View>
          <Text style={styles.hint}>
            Teavitused planeeritakse teadaolevate hindade põhjal. Homsed hinnad lisanduvad pärast kella 14, kui äpp
            värskendab andmeid (avamisel või taustal).
          </Text>
        </Card>

        <Card>
          <SectionLabel>SEADME MEELDETULETUSED</SectionLabel>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Meeldetuletus enne käivitust</Text>
            <Stepper
              value={settings.reminderMin}
              onChange={(reminderMin) => update({ reminderMin })}
              step={5}
              min={0}
              max={120}
              suffix="min"
            />
          </View>
          {reminders.length === 0 ? (
            <Text style={styles.hint}>Tellitud meeldetuletusi pole. Telli need kalkulaatorist.</Text>
          ) : (
            reminders.map((r) => (
              <View key={r.id} style={styles.reminder}>
                <View style={styles.reminderText}>
                  <Text style={styles.reminderTime}>
                    {formatDateEt(r.start)} {formatHM(r.start)}
                  </Text>
                  <Text style={styles.hint}>{r.body}</Text>
                </View>
                <Pressable hitSlop={8} onPress={() => cancelReminder(r.id).then(refreshReminders)}>
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              </View>
            ))
          )}
          <Pressable
            style={styles.link}
            onPress={async () => {
              if (await needPermission()) await sendTestNotification();
            }}>
            <Ionicons name="notifications-outline" size={16} color={colors.accent} />
            <Text style={styles.linkText}>Saada testteavitus</Text>
          </Pressable>
        </Card>

        <Card>
          <SectionLabel>INFO</SectionLabel>
          <Text style={styles.hint}>
            Hinnad: Nord Pool päev-ette turg Eleringi kaudu. Tootmisandmed: Elering. Hinnad ei sisalda võrgutasusid ega
            müüja marginaali.
          </Text>
          <Text style={styles.hint}>Electro v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flex: 1, color: colors.text, fontSize: 15 },
  field: { gap: 8 },
  fieldLabel: { color: colors.muted, fontSize: 13 },
  disabled: { opacity: 0.4 },
  hint: { color: colors.faint, fontSize: 12, lineHeight: 17 },
  reminder: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reminderText: { flex: 1 },
  reminderTime: { color: colors.text, fontWeight: '700' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4 },
  linkText: { color: colors.accent, fontWeight: '600' },
});
