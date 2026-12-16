const assert = require('node:assert/strict');
const test = require('node:test');
const { resolve } = require('node:path');
const load = require('./load-typescript.cjs');
const { colors } = load(resolve(__dirname, '../src/features/auth/theme.ts'));
const { calendarDays, calendarKey, calendarMonth, calendarDateAllowed, displayCalendarDate, parseCalendarDate } = load(resolve(__dirname, '../src/features/workspace/calendar.ts'));
function luminance(hex) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
test('active text colors retain readable contrast on their supported surfaces', () => {
  for (const [foreground, backgrounds] of [[colors.ink,[colors.background,colors.surface,colors.soft,colors.accent]],[colors.muted,[colors.background,colors.surface,colors.soft]],[colors.placeholder,[colors.surface]],[colors.soft,[colors.brand]],[colors.surface,[colors.dark]]]) {
    for (const background of backgrounds) assert(contrast(foreground, background) >= 4.5, `${foreground} on ${background}`);
  }
  for (const surface of [colors.surface,colors.background]) assert(contrast(colors.fieldBorder,surface)>=3,'Field boundary contrast');
});
test('date-only selection preserves its calendar date across timezones', () => {
  const previous=process.env.TZ;
  try {
    for(const zone of ['Asia/Karachi','America/New_York','Pacific/Auckland']){
      process.env.TZ=zone;
      assert.equal(calendarKey(parseCalendarDate('2026-12-17')),'2026-12-17');
      assert.equal(displayCalendarDate('2026-12-17'),'17 Dec 2026');
    }
  } finally { if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous; }
});
test('calendar handles leap years, month navigation and allowed ranges',()=>{
  assert(parseCalendarDate('2024-02-29'));
  assert.equal(parseCalendarDate('2026-02-29'),undefined);
  assert.equal(parseCalendarDate('2026-02-31'),undefined);
  assert.equal(calendarDays(new Date(2026,1,1,12)).length,28);
  assert.equal(calendarDays(new Date(2026,7,1,12)).length,42);
  assert.equal(calendarKey(calendarMonth(new Date(2026,0,31,12),1)),'2026-02-01');
  assert(calendarDateAllowed('2026-12-17','2026-12-17','2026-12-20'));
  assert(!calendarDateAllowed('2026-12-16','2026-12-17','2026-12-20'));
  assert(!calendarDateAllowed('2026-12-21','2026-12-17','2026-12-20'));
});
