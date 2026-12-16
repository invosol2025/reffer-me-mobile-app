// Date-only values stay as calendar keys; they never pass through local/UTC conversion.
export function parseCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}
export const calendarKey = (date: Date) => `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const calendarMonth = (date: Date, offset = 0) => new Date(date.getFullYear(), date.getMonth() + offset, 1, 12);
export function calendarDays(month: Date) {
  const start = calendarMonth(month);
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return Array.from({ length: Math.ceil((start.getDay() + count) / 7) * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - start.getDay() + 1, 12));
}
export function calendarDateAllowed(key: string, minimum?: string, maximum?: string) {
  return Boolean(parseCalendarDate(key)) && (!minimum || key >= minimum) && (!maximum || key <= maximum);
}
export function displayCalendarDate(value: string) {
  return parseCalendarDate(value)?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) || 'Choose a date';
}
