const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ENTITIES[c]);
export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const day = (date, options) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', ...options });
export const longDay = (date) => day(date, { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = (date) => day(date, { weekday: 'short', day: 'numeric', month: 'short' });
export const clock = (time) => {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
export const seatName = (s) => (/^(Classic|Prime|Recliner|Hall)$/.test(s.section) ? `Row ${s.row}, seat ${s.num}` : `${s.section.replace(/^F(?=\d)/, 'Floor ')}, row ${s.row}, seat ${s.num}`);

let timer;
export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.className = 'on';
  clearTimeout(timer);
  timer = setTimeout(() => { el.className = ''; }, 4200);
}
