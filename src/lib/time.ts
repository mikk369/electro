/** All "wall clock" logic is done in Estonian time, regardless of the phone's timezone. */
export const TZ = 'Europe/Tallinn';

const dtf = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export type TallinnParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export function tallinnParts(ms: number): TallinnParts {
  const parts = dtf.formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

/** Offset of Tallinn time from UTC at the given instant, in ms (+2h or +3h). */
function offsetMs(ms: number): number {
  const p = tallinnParts(ms);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** UTC ms of 00:00 Tallinn time on the given date (day may overflow, e.g. 32). */
export function tallinnMidnight(year: number, month: number, day: number): number {
  const guess = Date.UTC(year, month - 1, day);
  let ms = guess - offsetMs(guess);
  ms = guess - offsetMs(ms); // second pass handles DST change days
  return ms;
}

/** Start of the Tallinn day containing `ms`, shifted by `addDays`. */
export function dayStart(ms: number, addDays = 0): number {
  const p = tallinnParts(ms);
  return tallinnMidnight(p.year, p.month, p.day + addDays);
}

const pad = (n: number) => String(n).padStart(2, '0');

export function formatHM(ms: number): string {
  const p = tallinnParts(ms);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function formatHMS(ms: number): string {
  const p = tallinnParts(ms);
  return `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

const MONTHS_ET = [
  'jaanuar', 'veebruar', 'märts', 'aprill', 'mai', 'juuni',
  'juuli', 'august', 'september', 'oktoober', 'november', 'detsember',
];

export function formatDateEt(ms: number): string {
  const p = tallinnParts(ms);
  return `${p.day}. ${MONTHS_ET[p.month - 1]} ${p.year}`;
}
