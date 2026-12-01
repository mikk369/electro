import { useMemo, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fetchPrices, type PricePoint } from '@/api/elering';
import { PrimaryButton, Segmented, Stepper } from '@/components/buttons';
import { Card, ErrorView, Loading, ScreenHeader, SectionLabel } from '@/components/ui';
import { useAsync, useNow } from '@/hooks/use-async';
import { ensureNotificationPermission, schedulePlanReminder } from '@/lib/alerts';
import {
  convert,
  eurPerKwh,
  priceLevel,
  sliceRange,
  stats,
  toSlots,
  windowsFrom,
} from '@/lib/prices';
import { dayStart, formatDateEt, formatHM, tallinnParts } from '@/lib/time';
import { usePrices } from '@/state/prices';
import { useSettings } from '@/state/settings';
import { colors, levelColors } from '@/theme';

const MIN15 = 15 * 60_000;
const HOUR = 3_600_000;

export default function CalculatorScreen() {
  const [tab, setTab] = useState<'plan' | 'bill'>('plan');
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScreenHeader title="Kalkulaator" icon="🧮" />
      <View style={styles.tabs}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'plan', label: 'Planeeri' },
            { value: 'bill', label: 'Arve' },
          ]}
        />
      </View>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {tab === 'plan' ? <Planner /> : <BillCompare />}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/* Planner: cheapest time to run a device                              */
/* ------------------------------------------------------------------ */

function Planner() {
  const { data } = usePrices();
  const { settings } = useSettings();
  const now = useNow(30_000);
  const [watts, setWatts] = useState(2000);
  const [hours, setHours] = useState(1.5);
  const kwh = (watts / 1000) * hours;

  const points = data?.ee ?? [];
  const today = dayStart(now);
  const tomorrow = dayStart(now, 1);
  const hasTomorrow = points.some((p) => p.ts >= tomorrow);

  return (
    <>
      <Card>
        <View style={styles.inputs}>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>
              VÕIMSUS <Text style={styles.faint}>max 20 kW</Text>
            </Text>
            <Stepper value={watts} onChange={setWatts} step={100} min={100} max={20000} suffix="W" />
          </View>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>
              KESTUS <Text style={styles.faint}>max 12 h</Text>
            </Text>
            <Stepper value={hours} onChange={setHours} step={0.25} min={0.25} max={12} decimals={2} suffix="h" />
          </View>
        </View>
        <View style={styles.kwh}>
          <Text style={styles.kwhValue}>{kwh.toFixed(2)}</Text>
          <Text style={styles.faint}>kWh</Text>
        </View>
      </Card>

      {!data ? (
        <Loading />
      ) : (
        <>
          <DayPlan
            title="TÄNA"
            dayFrom={today}
            dayTo={tomorrow}
            points={points}
            now={now}
            kwh={kwh}
            hours={hours}
            vat={settings.vat}
            reminderMin={settings.reminderMin}
          />
          {hasTomorrow ? (
            <DayPlan
              title="HOMME"
              dayFrom={tomorrow}
              dayTo={dayStart(now, 2)}
              points={points}
              now={now}
              kwh={kwh}
              hours={hours}
              vat={settings.vat}
              reminderMin={settings.reminderMin}
            />
          ) : (
            <Card>
              <SectionLabel>HOMME</SectionLabel>
              <Text style={styles.muted}>Homsed hinnad avaldatakse tavaliselt umbes kell 14:00.</Text>
            </Card>
          )}
        </>
      )}
    </>
  );
}

function DayPlan({
  title,
  dayFrom,
  dayTo,
  points,
  now,
  kwh,
  hours,
  vat,
  reminderMin,
}: {
  title: string;
  dayFrom: number;
  dayTo: number;
  points: PricePoint[];
  now: number;
  kwh: number;
  hours: number;
  vat: boolean;
  reminderMin: number;
}) {
  const earliest = Math.max(dayFrom, Math.ceil(now / MIN15) * MIN15);
  const [notBeforeRaw, setNotBefore] = useState<number | null>(null);
  const notBefore = Math.min(dayTo - MIN15, Math.max(earliest, notBeforeRaw ?? earliest));

  // Windows may run past midnight into the next day, so include everything after dayFrom.
  const slots = useMemo(() => toSlots(sliceRange(points, dayFrom, Infinity), false), [points, dayFrom]);
  const hourSlots = useMemo(() => toSlots(sliceRange(points, dayFrom, dayTo), true), [points, dayFrom, dayTo]);
  const slotLen = slots.length > 0 ? slots[0].end - slots[0].start : MIN15;
  const n = Math.ceil((hours * HOUR) / slotLen);

  const windows = useMemo(() => windowsFrom(slots, n, notBefore, dayTo), [slots, n, notBefore, dayTo]);
  if (earliest >= dayTo) return null; // day is over

  const cost = (avg: number) => kwh * eurPerKwh(avg, vat);
  const best = windows.length ? windows.reduce((a, b) => (b.avg < a.avg ? b : a)) : null;
  const worst = windows.length ? windows.reduce((a, b) => (b.avg > a.avg ? b : a)) : null;
  const first = windows[0] ?? null;

  const remind = async () => {
    if (!best) return;
    if (!(await ensureNotificationPermission())) {
      Alert.alert('Teavitused on keelatud', 'Luba teavitused telefoni seadetes, et saada meeldetuletusi.');
      return;
    }
    const fireAt = await schedulePlanReminder(
      best.start,
      reminderMin,
      `Soodne aeg algab kell ${formatHM(best.start)} (${hours} h, ~${cost(best.avg).toFixed(2)} €).`,
    );
    Alert.alert('Meeldetuletus tellitud', `Saadame teavituse kell ${formatHM(fireAt)}.`);
  };

  return (
    <Card>
      <SectionLabel right={<Text style={styles.faint}>{formatDateEt(dayFrom)}</Text>}>{title}</SectionLabel>

      <View style={styles.notBefore}>
        <Text style={styles.inputLabel}>MITTE ENNE KELLA</Text>
        <View style={styles.timePicker}>
          <Pressable hitSlop={8} onPress={() => setNotBefore(notBefore - 2 * MIN15)}>
            <Text style={styles.arrow}>‹</Text>
          </Pressable>
          <Text style={styles.timeValue}>{formatHM(notBefore)}</Text>
          <Pressable hitSlop={8} onPress={() => setNotBefore(notBefore + 2 * MIN15)}>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        </View>
      </View>

      {/* Heat strip */}
      <View>
        <View style={styles.strip}>
          {hourSlots.map((s) => {
            const inBest = best != null && s.end > best.start && s.start < best.end;
            const unavailable = s.end <= notBefore;
            return (
              <View
                key={s.start}
                style={[
                  styles.stripCell,
                  { backgroundColor: levelColors[priceLevel(s.price)], opacity: unavailable ? 0.15 : inBest ? 1 : 0.55 },
                  inBest && styles.stripBest,
                ]}
              />
            );
          })}
        </View>
        <View style={styles.stripLabels}>
          {['00', '06', '12', '18', '24'].map((l) => (
            <Text key={l} style={styles.stripLabel}>
              {l}
            </Text>
          ))}
        </View>
      </View>

      {best && worst && first ? (
        <View style={styles.result}>
          <View style={styles.resultHead}>
            <Text style={styles.resultTime}>
              🕑 {formatHM(best.start)} – {formatHM(best.end)}
            </Text>
            <Text style={[styles.resultPrice, { color: levelColors[priceLevel(best.avg)] }]}>
              {convert(best.avg, 'ckwh', vat).toFixed(2)} s/kWh
            </Text>
          </View>
          <ResultRow label="Maksumus" value={`${cost(best.avg).toFixed(3)} €`} color={levelColors[0]} />
          <ResultRow
            label="Sääst vs kalleim aeg"
            value={`${(cost(worst.avg) - cost(best.avg)).toFixed(3)} €`}
            color={levelColors[0]}
            hint={`kalleim ${formatHM(worst.start)}: ${cost(worst.avg).toFixed(3)} €`}
          />
          <ResultRow
            label={`Kohe (${formatHM(first.start)})`}
            value={`${cost(first.avg).toFixed(3)} €`}
            color={colors.text}
          />
          <PrimaryButton label="Telli teavitus" icon="notifications-outline" onPress={remind} />
        </View>
      ) : (
        <Text style={styles.muted}>Selleks ajaks pole piisavalt hinnaandmeid.</Text>
      )}
    </Card>
  );
}

function ResultRow({ label, value, color, hint }: { label: string; value: string; color: string; hint?: string }) {
  return (
    <View>
      <View style={styles.resultRow}>
        <Text style={styles.muted}>{label}</Text>
        <Text style={[styles.resultValue, { color }]}>{value}</Text>
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Bill: exchange price vs fixed package                               */
/* ------------------------------------------------------------------ */

type Profile = 'flat' | 'day' | 'evening' | 'night';

const PROFILE_WEIGHTS: Record<Profile, (hour: number) => number> = {
  flat: () => 1,
  day: (h) => (h >= 7 && h < 17 ? 2 : 0.6),
  evening: (h) => (h >= 17 && h < 23 ? 2.5 : 0.7),
  night: (h) => (h >= 23 || h < 7 ? 2.5 : 0.6),
};

function BillCompare() {
  const now = useNow(3_600_000);
  const from = dayStart(now, -29);
  const to = dayStart(now, 1);
  const { data: points, error, loading } = useAsync(() => fetchPrices(from, to).then((d) => d.ee), `${from}`);

  const [kwh, setKwh] = useState(300);
  const [fixed, setFixed] = useState(14);
  const [margin, setMargin] = useState(0.6);
  const [borsFee, setBorsFee] = useState(1.5);
  const [fixedFee, setFixedFee] = useState(1.5);
  const [profile, setProfile] = useState<Profile>('flat');

  const hourly = useMemo(
    () => (points ? toSlots(points, true).map((s) => ({ price: s.price, hour: tallinnParts(s.start).hour })) : []),
    [points],
  );

  const avgEurMwh = useMemo(() => {
    const w = PROFILE_WEIGHTS[profile];
    let sum = 0;
    let weights = 0;
    for (const s of hourly) {
      sum += s.price * w(s.hour);
      weights += w(s.hour);
    }
    return weights > 0 ? sum / weights : null;
  }, [hourly, profile]);

  const plainAvg = useMemo(() => stats(hourly.map((s) => ({ start: 0, end: 0, price: s.price })))?.avg ?? null, [hourly]);

  return (
    <>
      <Card>
        <Field label="Kuu tarbimine">
          <Stepper value={kwh} onChange={setKwh} step={25} min={0} max={10000} suffix="kWh" />
        </Field>
        <Field label="Tarbimise profiil">
          <Segmented
            value={profile}
            onChange={setProfile}
            options={[
              { value: 'flat', label: 'Ühtlane' },
              { value: 'day', label: 'Päev' },
              { value: 'evening', label: 'Õhtu' },
              { value: 'night', label: 'Öö' },
            ]}
          />
        </Field>
      </Card>

      <Card>
        <SectionLabel>BÖRSIPAKETT (KOOS KM-GA)</SectionLabel>
        <Field label="Marginaal">
          <Stepper value={margin} onChange={setMargin} step={0.05} min={0} max={10} decimals={2} suffix="s/kWh" />
        </Field>
        <Field label="Kuutasu">
          <Stepper value={borsFee} onChange={setBorsFee} step={0.5} min={0} max={50} decimals={2} suffix="€" />
        </Field>
      </Card>

      <Card>
        <SectionLabel>FIKSEERITUD PAKETT (KOOS KM-GA)</SectionLabel>
        <Field label="Hind">
          <Stepper value={fixed} onChange={setFixed} step={0.1} min={0} max={100} decimals={2} suffix="s/kWh" />
        </Field>
        <Field label="Kuutasu">
          <Stepper value={fixedFee} onChange={setFixedFee} step={0.5} min={0} max={50} decimals={2} suffix="€" />
        </Field>
      </Card>

      {loading ? (
        <Loading text="Laen viimase 30 päeva hindu…" />
      ) : error || avgEurMwh == null ? (
        <ErrorView message={error ?? 'Hinnad puuduvad'} />
      ) : (
        <BillResult
          kwh={kwh}
          borsAvg={avgEurMwh}
          plainAvg={plainAvg}
          margin={margin}
          borsFee={borsFee}
          fixed={fixed}
          fixedFee={fixedFee}
        />
      )}
    </>
  );
}

function BillResult({
  kwh,
  borsAvg,
  plainAvg,
  margin,
  borsFee,
  fixed,
  fixedFee,
}: {
  kwh: number;
  borsAvg: number;
  plainAvg: number | null;
  margin: number;
  borsFee: number;
  fixed: number;
  fixedFee: number;
}) {
  const borsKwh = convert(borsAvg, 'ckwh', true) + margin; // s/kWh incl. VAT
  const borsCost = (kwh * borsKwh) / 100 + borsFee;
  const fixedCost = (kwh * fixed) / 100 + fixedFee;
  const diff = Math.abs(borsCost - fixedCost);
  const borsWins = borsCost <= fixedCost;

  return (
    <Card style={styles.billCard}>
      <SectionLabel>TULEMUS (VIIMASE 30 PÄEVA HINNAD)</SectionLabel>
      <View style={styles.compareRow}>
        <PackageBox title="Börs" cost={borsCost} perKwh={borsKwh} winner={borsWins} />
        <PackageBox title="Fikseeritud" cost={fixedCost} perKwh={fixed} winner={!borsWins} />
      </View>
      <Text style={styles.verdict}>
        {borsWins ? 'Börsipakett' : 'Fikseeritud pakett'} on sinu jaoks soodsam{' '}
        <Text style={{ color: levelColors[0] }}>{diff.toFixed(2)} € kuus</Text> ({(diff * 12).toFixed(0)} € aastas).
      </Text>
      <Text style={styles.hint}>
        Börsi keskmine sinu profiiliga {convert(borsAvg, 'ckwh', true).toFixed(2)} s/kWh
        {plainAvg != null ? ` (lihtkeskmine ${convert(plainAvg, 'ckwh', true).toFixed(2)})` : ''}. Võrgutasud on mõlemal
        paketil samad ega ole arvestatud.
      </Text>
    </Card>
  );
}

function PackageBox({ title, cost, perKwh, winner }: { title: string; cost: number; perKwh: number; winner: boolean }) {
  return (
    <View style={[styles.pkg, winner && styles.pkgWinner]}>
      <Text style={styles.pkgTitle}>
        {title} {winner ? '✓' : ''}
      </Text>
      <Text style={[styles.pkgCost, winner && { color: levelColors[0] }]}>{cost.toFixed(2)} €</Text>
      <Text style={styles.faint}>{perKwh.toFixed(2)} s/kWh</Text>
    </View>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.inputLabel}>{label.toUpperCase()}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  tabs: { paddingHorizontal: 16, paddingBottom: 8 },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  inputs: { flexDirection: 'row', gap: 16 },
  inputCol: { flex: 1, gap: 8 },
  inputLabel: { color: colors.faint, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  faint: { color: colors.faint, fontSize: 12, fontWeight: '400', letterSpacing: 0 },
  muted: { color: colors.muted, fontSize: 14 },
  kwh: { alignItems: 'center' },
  kwhValue: { color: colors.violet, fontSize: 28, fontWeight: '800' },
  notBefore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timePicker: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  arrow: { color: colors.accent, fontSize: 28, fontWeight: '600', paddingHorizontal: 6 },
  timeValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  strip: { flexDirection: 'row', gap: 2, height: 34, alignItems: 'stretch' },
  stripCell: { flex: 1, borderRadius: 3 },
  stripBest: { borderWidth: 1.5, borderColor: colors.text },
  stripLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  stripLabel: { color: colors.faint, fontSize: 10 },
  result: { gap: 10, padding: 14, borderRadius: 12, backgroundColor: colors.surface2 },
  resultHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  resultTime: { color: colors.text, fontSize: 18, fontWeight: '800' },
  resultPrice: { fontSize: 13, fontWeight: '700' },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between' },
  resultValue: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  hint: { color: colors.faint, fontSize: 12, marginTop: 2 },
  field: { gap: 8 },
  billCard: { borderColor: colors.accent },
  compareRow: { flexDirection: 'row', gap: 10 },
  pkg: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pkgWinner: { borderColor: levelColors[0] },
  pkgTitle: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  pkgCost: { color: colors.text, fontSize: 22, fontWeight: '800' },
  verdict: { color: colors.text, fontSize: 15, lineHeight: 21 },
});
