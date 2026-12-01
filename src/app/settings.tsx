import Constants from 'expo-constants';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton, Segmented, Stepper } from '@/components/buttons';
import { Card, ScreenHeader, SectionLabel } from '@/components/ui';
import { useNow } from '@/hooks/use-async';
import { addToCalendar, pricePeriods } from '@/lib/calendar';
import { formatHM, tallinnParts } from '@/lib/time';
import { usePrices } from '@/state/prices';
import { useSettings } from '@/state/settings';
import { colors, levelColors } from '@/theme';

export default function SettingsScreen() {
  const { settings, update } = useSettings();
  const { data } = usePrices();
  const now = useNow(60_000);

  const periods = pricePeriods(data?.ee ?? [], settings.cheapBelow, settings.expensiveAbove, now);
  const today = tallinnParts(now).day;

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
          <SectionLabel>SOODSAD JA KALLID AJAD KALENDRISSE</SectionLabel>
          <View style={styles.field}>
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
          <View style={styles.field}>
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
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Kalendri meeldetuletus enne algust</Text>
            <Stepper
              value={settings.reminderMin}
              onChange={(reminderMin) => update({ reminderMin })}
              step={5}
              min={0}
              max={120}
              suffix="min"
            />
          </View>

          {periods.length === 0 ? (
            <Text style={styles.hint}>Teadaolevate hindade järgi pole eesootavaid sooduid ega kalleid perioode.</Text>
          ) : (
            <View style={styles.periods}>
              {periods.map((p) => (
                <View key={p.start} style={styles.period}>
                  <Text style={[styles.periodDot, { color: p.kind === 'cheap' ? levelColors[0] : levelColors[3] }]}>●</Text>
                  <Text style={styles.periodTime}>
                    {tallinnParts(p.start).day === today ? 'Täna' : 'Homme'} {formatHM(p.start)}–{formatHM(p.end)}
                  </Text>
                  <Text style={styles.periodPrice}>{p.avg.toFixed(2)} s/kWh</Text>
                </View>
              ))}
            </View>
          )}
          {periods.length > 0 ? (
            <PrimaryButton
              label={`Lisa kalendrisse (${periods.length})`}
              icon="calendar-outline"
              onPress={() => addToCalendar(periods, settings.reminderMin)}
            />
          ) : null}
          <Text style={styles.hint}>
            iPhone&apos;i kalender tuletab meelde ka siis, kui Electro on suletud. Homsed hinnad lisanduvad umbes kell 14.
          </Text>
        </Card>

        <Card>
          <SectionLabel>INFO</SectionLabel>
          <Text style={styles.hint}>
            Paigalda iPhone&apos;is: Safari → Jaga → &quot;Lisa avakuvale&quot;. Viimati laaditud hinnad on nähtavad ka
            ilma internetita.
          </Text>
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
  hint: { color: colors.faint, fontSize: 12, lineHeight: 17 },
  periods: { gap: 6 },
  period: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  periodDot: { fontSize: 12 },
  periodTime: { flex: 1, color: colors.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  periodPrice: { color: colors.muted, fontSize: 13, fontVariant: ['tabular-nums'] },
});
