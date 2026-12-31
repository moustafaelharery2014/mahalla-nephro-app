import { Timestamp } from 'firebase/firestore';

const CAIRO_TZ = 'Africa/Cairo';

interface CairoParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function getCairoParts(date: Date = new Date()): CairoParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: CAIRO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  let hour = Number(map.hour ?? 0);
  if (hour === 24) hour = 0;

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute)
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Computes the hospital shift date in Africa/Cairo timezone.
 * Shift boundary is 8:00 AM Cairo time:
 * - If local hour < 8, the shift belongs to the previous calendar date (YYYY-MM-DD).
 * - If local hour >= 8, the shift belongs to today's calendar date (YYYY-MM-DD).
 */
export function getCairoShiftDate(date: Date = new Date()): string {
  const { year, month, day, hour } = getCairoParts(date);
  if (hour < 8) {
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    utcDate.setUTCDate(utcDate.getUTCDate() - 1);
    return formatYmd(
      utcDate.getUTCFullYear(),
      utcDate.getUTCMonth() + 1,
      utcDate.getUTCDate()
    );
  }
  return formatYmd(year, month, day);
}

/**
 * Given a shift date YYYY-MM-DD, returns the immediately preceding shift date YYYY-MM-DD.
 */
export function getPreviousShiftDate(shiftDate: string): string {
  const [y, m, d] = shiftDate.split('-').map(Number);
  if (!y || !m || !d) return shiftDate;
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  utcDate.setUTCDate(utcDate.getUTCDate() - 1);
  return formatYmd(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate()
  );
}

export function getCairoDateString(date: Date = new Date()): string {
  const { year, month, day } = getCairoParts(date);
  return formatYmd(year, month, day);
}

export function getCairoDateTimeLocal(date: Date = new Date()): string {
  const { year, month, day, hour, minute } = getCairoParts(date);
  return `${formatYmd(year, month, day)}T${pad2(hour)}:${pad2(minute)}`;
}

export function getCairoMonthString(date: Date = new Date()): string {
  const { year, month } = getCairoParts(date);
  return `${year}-${pad2(month)}`;
}

/**
 * Converts a YYYY-MM-DDTHH:mm string (treated as Cairo wall-clock time) into its shift date.
 */
export function getShiftDateFromCairoLocalInput(dateTimeLocal: string): string {
  if (!dateTimeLocal) return getCairoShiftDate();
  const [datePart, timePart] = dateTimeLocal.split('T');
  if (!datePart) return getCairoShiftDate();
  const hour = timePart ? Number(timePart.split(':')[0]) : 12;
  if (Number.isFinite(hour) && hour < 8) {
    return getPreviousShiftDate(datePart);
  }
  return datePart;
}

export function formatTimestampCairo(ts?: Timestamp | Date | string | null): string {
  if (!ts) return '—';
  let date: Date;
  if (ts instanceof Timestamp) {
    date = ts.toDate();
  } else if (ts instanceof Date) {
    date = ts;
  } else {
    date = new Date(ts);
  }
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: CAIRO_TZ,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

export function formatDateArabic(ymd?: string): string {
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: CAIRO_TZ,
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(date);
}
