export function getMondayOfWeek(date: Date): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return toDateStr(d);
}

export function addWeeks(weekStart: string, n: number): string {
  const [y, m, day] = weekStart.split('-').map(Number);
  const d = new Date(y, m - 1, day);
  d.setDate(d.getDate() + n * 7);
  return toDateStr(d);
}

export function addDays(dateStr: string, n: number): string {
  const [y, m, day] = dateStr.split('-').map(Number);
  const d = new Date(y, m - 1, day);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function toDateStr(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatWeekLabel(weekStart: string): string {
  const start = new Date(weekStart + 'T00:00:00');
  const end = new Date(weekStart + 'T00:00:00');
  end.setDate(end.getDate() + 6);
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${start.toLocaleDateString('en-US', opts)} – ${end.toLocaleDateString('en-US', { ...opts, year: 'numeric' })}`;
}

export function getWeekStartsInMonth(year: number, month: number): string[] {
  const result: string[] = [];
  const d = new Date(year, month - 1, 1);
  while (d.getMonth() === month - 1) {
    const monday = getMondayOfWeek(d);
    if (!result.includes(monday)) result.push(monday);
    d.setDate(d.getDate() + 7);
  }
  return result;
}

export function getDatesInRange(from: string, to: string): string[] {
  const dates: string[] = [];
  const start = new Date(from + 'T00:00:00');
  const end = new Date(to + 'T00:00:00');
  const cur = new Date(start);
  while (cur <= end) {
    dates.push(toDateStr(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

// ─── Ethiopian / Amharic Calendar Conversion ──────────────────────────────────
// Ethiopic calendar (GC to EC conversion)
const ETHIOPIC_MONTHS = [
  'መስከረም', 'ጥቅምት', 'ህዳር', 'ታህሳስ', 'ጥር', 'የካቲት',
  'መጋቢት', 'ሚያዚያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሃሴ', 'ጳጉሜ',
];

const ETHIOPIC_MONTHS_EN = [
  'Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit',
  'Megabit', 'Miyazya', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume',
];

const ETHIOPIC_NUMS = ['፩','፪','፫','፬','፭','፮','፯','፰','፱','፲','፲፩','፲፪','፲፫','፲፬','፲፭','፲፮','፲፯','፲፰','፲፱','፳','፳፩','፳፪','፳፫','፳፬','፳፭','፳፮','፳፯','፳፰','፳፱','፴'];

function gcToEc(gcYear: number, gcMonth: number, gcDay: number): { year: number; month: number; day: number } {
  // Julian Day Number
  const jdn = Math.floor((1461 * (gcYear + 4800 + Math.floor((gcMonth - 14) / 12))) / 4)
    + Math.floor((367 * (gcMonth - 2 - 12 * Math.floor((gcMonth - 14) / 12))) / 12)
    - Math.floor((3 * Math.floor((gcYear + 4900 + Math.floor((gcMonth - 14) / 12)) / 100)) / 4)
    + gcDay - 32075;

  const r = jdn - 1723856;
  const n = r % 1461;
  const year = Math.floor(r / 1461) * 4 + Math.floor(n / 365) - (n === 1460 ? 1 : 0);
  const remaining = n % 365 + (n === 1460 ? 1 : 0);
  const month = Math.floor(remaining / 30) + 1;
  const day = (remaining % 30) + 1;

  return { year, month: Math.min(month, 13), day };
}

export function toEthiopicDate(gregorianDate: string): string {
  const [y, m, d] = gregorianDate.split('-').map(Number);
  const ec = gcToEc(y, m, d);
  const monthName = ETHIOPIC_MONTHS[ec.month - 1] ?? '';
  const dayNum = ETHIOPIC_NUMS[ec.day - 1] ?? String(ec.day);
  return `${dayNum} ${monthName} ${ec.year}`;
}

export function toEthiopicDateEn(gregorianDate: string): string {
  const [y, m, d] = gregorianDate.split('-').map(Number);
  const ec = gcToEc(y, m, d);
  const monthName = ETHIOPIC_MONTHS_EN[ec.month - 1] ?? '';
  return `${ec.day} ${monthName} ${ec.year} E.C.`;
}

export function formatWeekLabelWithEthiopic(weekStart: string): { gregorian: string; ethiopic: string } {
  const weekEnd = addDays(weekStart, 6);
  const gregorian = formatWeekLabel(weekStart);
  const ecStart = toEthiopicDate(weekStart);
  const ecEnd = toEthiopicDate(weekEnd);
  return { gregorian, ethiopic: `${ecStart} – ${ecEnd}` };
}

export function getMonthLabel(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}
