/**
 * Builds a calendar file (.ics) with alarms. On iPhone, opening it shows
 * "Add to Calendar", so reminders work even when the web app is closed.
 *
 * GET /api/ics?alarm=10&ev=[{"s":startMs,"e":endMs,"t":"title","d":"description"}]
 */
type Ev = { s: number; e: number; t: string; d?: string };

const MAX_EVENTS = 50;

function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function esc(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function isEvent(x: unknown): x is Ev {
  const e = x as Ev;
  return (
    typeof e === 'object' &&
    e !== null &&
    Number.isFinite(e.s) &&
    Number.isFinite(e.e) &&
    e.e > e.s &&
    typeof e.t === 'string' &&
    (e.d === undefined || typeof e.d === 'string')
  );
}

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  let events: unknown;
  try {
    events = JSON.parse(params.get('ev') ?? '[]');
  } catch {
    return new Response('Invalid ev parameter', { status: 400 });
  }
  if (!Array.isArray(events) || events.length === 0 || events.length > MAX_EVENTS || !events.every(isEvent)) {
    return new Response('Invalid events', { status: 400 });
  }
  const alarm = Math.min(24 * 60, Math.max(0, Math.round(Number(params.get('alarm') ?? '10')) || 0));
  const now = stamp(Date.now());

  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Electro//ET', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  events.forEach((ev, i) => {
    const title = esc(ev.t.slice(0, 200));
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.s}-${i}@electro`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(ev.s)}`,
      `DTEND:${stamp(ev.e)}`,
      `SUMMARY:${title}`,
      ...(ev.d ? [`DESCRIPTION:${esc(ev.d.slice(0, 1000))}`] : []),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${title}`,
      `TRIGGER:-PT${alarm}M`,
      'END:VALARM',
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');

  return new Response(lines.join('\r\n') + '\r\n', {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="electro.ics"',
      'cache-control': 'no-store',
    },
  });
}
