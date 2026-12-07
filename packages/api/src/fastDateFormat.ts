/**
 * Zero-Intl date/time formatters for hot React Native / Hermes and web render paths.
 * Avoids per-call `Intl.DateTimeFormat` allocations inside message rows and inbox cards.
 */

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function parseValidDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTime12h(dateStr?: string | null): string {
  const d = parseValidDate(dateStr);
  if (!d) return '';
  const h24 = d.getHours();
  const mins = d.getMinutes();
  const period = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 || 12;
  const mm = mins < 10 ? `0${mins}` : `${mins}`;
  return `${h12}:${mm} ${period}`;
}

export function formatDayMonth(dateStr?: string | null): string {
  const d = parseValidDate(dateStr);
  if (!d) return '';
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

export function formatWeekdayDayMonth(dateStr?: string | null): string {
  const d = parseValidDate(dateStr);
  if (!d) return '';
  return `${WEEKDAY_SHORT[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

export function formatInboxRelativeTime(dateStr?: string | null): string {
  const date = parseValidDate(dateStr);
  if (!date) return '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);

  if (date >= startOfToday) {
    return formatTime12h(dateStr);
  }
  if (date >= startOfYesterday) {
    return 'Yesterday';
  }
  return formatDayMonth(dateStr);
}
