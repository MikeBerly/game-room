// week.js — weeks, for things that change every Monday (the weekly challenge, Worm Genius's daily puzzles).
/** Monday of the week a date falls in, as 'YYYY-MM-DD' (this device's own calendar). */
export function weekOf(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`;
}
