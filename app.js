'use strict';

const STORAGE_KEY = 'ahorita.habits.v1';
const COLORS = ['#6d5efc', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6'];
const EMOJIS = ['💧', '📚', '🏃', '🧘', '😴', '🥗', '💊', '🦷', '✍️', '🎸', '🧹', '💻', '🌱', '🚶', '☀️', '🚭', '💪', '🧠', '🛏️', '📵', '🙏', '🎨', '💰', '❤️'];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // lunes primero (valores de Date.getDay)
const DAY_LETTER = { 1: 'L', 2: 'M', 3: 'X', 4: 'J', 5: 'V', 6: 'S', 0: 'D' };
const QUICK = [
  { name: 'Tomar agua', emoji: '💧', color: '#3b82f6' },
  { name: 'Leer', emoji: '📚', color: '#f97316' },
  { name: 'Ejercicio', emoji: '🏃', color: '#22c55e' },
  { name: 'Meditar', emoji: '🧘', color: '#6d5efc' },
  { name: 'Dormir 8 h', emoji: '😴', color: '#14b8a6' },
];

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Fechas (siempre en hora local) ---------- */
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => addDays(new Date(), 0);
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
const fmtLong = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });
const fmtWeekday = new Intl.DateTimeFormat('es', { weekday: 'long' });

/* ---------- Estado ---------- */
function sanitize(raw) {
  const habits = Array.isArray(raw && raw.habits) ? raw.habits : [];
  return {
    habits: habits.filter((h) => h && typeof h.name === 'string' && h.name.trim()).map((h) => {
      const days = Array.isArray(h.days) ? [...new Set(h.days.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))] : [];
      const done = {};
      if (h.done && typeof h.done === 'object') {
        for (const k of Object.keys(h.done)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && h.done[k]) done[k] = 1;
      }
      return {
        id: typeof h.id === 'string' && h.id ? h.id : newId(),
        name: h.name.trim().slice(0, 40),
        emoji: typeof h.emoji === 'string' && h.emoji ? h.emoji.slice(0, 8) : EMOJIS[0],
        color: /^#[0-9a-f]{6}$/i.test(h.color) ? h.color : COLORS[0],
        days: days.length ? days : [...WEEK],
        created: /^\d{4}-\d{2}-\d{2}$/.test(h.created) ? h.created : dayKey(today()),
        done,
      };
    }),
  };
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function load() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return { habits: [] };
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast('No se pudo guardar');
  }
}

let state = load();
let selected = today();
let lastToday = dayKey(selected);
let editingId = null;
let draft = null;
let popId = null;

/* ---------- Cálculos ---------- */
const isDone = (h, d) => !!h.done[dayKey(d)];
const isScheduled = (h, d) => h.days.includes(d.getDay());

function firstDay(h) {
  const keys = Object.keys(h.done);
  keys.push(h.created);
  return keys.sort()[0];
}

function streak(h) {
  const start = firstDay(h);
  let d = today();
  if (!isDone(h, d)) d = addDays(d, -1); // hoy todavía no rompe la racha
  let n = 0;
  while (dayKey(d) >= start) {
    if (isDone(h, d)) n++;
    else if (isScheduled(h, d)) break;
    d = addDays(d, -1);
  }
  return n;
}

function bestStreak(h) {
  const [y, m, dd] = firstDay(h).split('-').map(Number);
  const end = today();
  let best = 0;
  let run = 0;
  for (let d = new Date(y, m - 1, dd); d <= end; d = addDays(d, 1)) {
    if (isDone(h, d)) best = Math.max(best, ++run);
    else if (isScheduled(h, d) && d < end) run = 0;
  }
  return best;
}

function rate30(h) {
  const start = firstDay(h);
  let total = 0;
  let done = 0;
  for (let i = 0; i < 30; i++) {
    const d = addDays(today(), -i);
    if (dayKey(d) < start) break;
    if (isDone(h, d)) { total++; done++; } else if (isScheduled(h, d)) total++;
  }
  return total ? Math.round((done / total) * 100) + '%' : '–';
}

function dayProgress(d) {
  let total = 0;
  let done = 0;
  for (const h of state.habits) {
    if (isDone(h, d)) { total++; done++; } else if (isScheduled(h, d)) total++;
  }
  return { total, done };
}

function scheduleText(h) {
  if (h.days.length === 7) return 'Todos los días';
  const set = WEEK.filter((n) => h.days.includes(n));
  if (set.join() === '1,2,3,4,5') return 'Lunes a viernes';
  if (set.join() === '6,0') return 'Fines de semana';
  return set.map((n) => DAY_LETTER[n]).join(' · ');
}

/* ---------- Render ---------- */
const CHECK_SVG = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>';

function render() {
  const now = today();
  const isToday = dayKey(selected) === dayKey(now);
  const diff = Math.round((now - selected) / 864e5);

  $('#title').textContent = isToday ? 'Hoy' : diff === 1 ? 'Ayer' : fmtWeekday.format(selected);
  $('#dateLabel').textContent = (isToday ? fmtWeekday.format(selected) + ', ' : '') + fmtLong.format(selected);
  $('#backToday').hidden = isToday;

  // Anillo de progreso
  const p = dayProgress(selected);
  const ring = $('#ring');
  ring.hidden = !state.habits.length;
  $('#ringText').textContent = `${p.done}/${p.total}`;
  $('#ringFill').style.strokeDashoffset = String(125.66 * (1 - (p.total ? p.done / p.total : 0)));
  ring.classList.toggle('full', p.total > 0 && p.done === p.total);
  ring.setAttribute('aria-label', `${p.done} de ${p.total} hábitos completados`);

  // Semana
  const start = monday(selected);
  $('#days').innerHTML = WEEK.map((_, i) => {
    const d = addDays(start, i);
    const k = dayKey(d);
    const dp = dayProgress(d);
    const pct = dp.total ? Math.round((dp.done / dp.total) * 100) : 0;
    const cls = [
      'day',
      k === dayKey(now) ? 'is-today' : '',
      k === dayKey(selected) ? 'is-selected' : '',
      pct === 100 ? 'is-complete' : '',
    ].join(' ');
    return `<button class="${cls}" data-day="${k}" ${d > now ? 'disabled' : ''} aria-label="${esc(fmtWeekday.format(d))} ${d.getDate()}" ${k === dayKey(selected) ? 'aria-current="date"' : ''}>
      <small>${DAY_LETTER[d.getDay()]}</small><span class="num" style="--p:${pct}">${d.getDate()}</span></button>`;
  }).join('');
  $('#nextWeek').disabled = dayKey(monday(now)) === dayKey(start);

  // Lista
  const list = $('#list');
  if (!state.habits.length) {
    list.innerHTML = `<div class="empty">
      <div class="big">🌱</div>
      <h2>Empieza con un hábito</h2>
      <p>Elige algo pequeño que quieras repetir. Márcalo cada día y cuida la racha.</p>
      <div class="quick">${QUICK.map((q, i) => `<button data-quick="${i}">${q.emoji} ${esc(q.name)}</button>`).join('')}</div>
    </div>`;
    return;
  }

  const due = state.habits.filter((h) => isScheduled(h, selected) || isDone(h, selected));
  const rest = state.habits.filter((h) => !due.includes(h));

  const card = (h, off) => {
    const done = isDone(h, selected);
    const s = streak(h);
    const sub = s > 0 ? `🔥 ${s} ${s === 1 ? 'día' : 'días'} · ${scheduleText(h)}` : scheduleText(h);
    return `<article class="habit ${done ? 'done' : ''} ${off ? 'off' : ''} ${popId === h.id ? 'pop' : ''}" style="--c:${h.color}" data-id="${esc(h.id)}">
      <button class="habit-main" data-act="open" aria-label="Ver ${esc(h.name)}">
        <span class="emoji">${esc(h.emoji)}</span>
        <span class="txt"><strong>${esc(h.name)}</strong><small>${esc(sub)}</small></span>
      </button>
      <button class="check" data-act="toggle" aria-pressed="${done}" aria-label="${done ? 'Desmarcar' : 'Marcar'} ${esc(h.name)}">${CHECK_SVG}</button>
    </article>`;
  };

  let html = due.map((h) => card(h, false)).join('');
  if (!due.length) html += `<p class="all-done">Nada programado para este día 😌</p>`;
  else if (p.done === p.total) html += `<p class="all-done">¡Día completo! 🎉</p>`;
  if (rest.length) html += `<p class="section-label">Otros días</p>` + rest.map((h) => card(h, true)).join('');
  list.innerHTML = html;
  popId = null;
}

/* ---------- Acciones ---------- */
function toggle(id) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  const k = dayKey(selected);
  if (h.done[k]) delete h.done[k];
  else {
    h.done[k] = 1;
    popId = id;
    if (navigator.vibrate) navigator.vibrate(12);
  }
  save();
  render();
}

function select(d) {
  const now = today();
  selected = d > now ? now : d;
  render();
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- Hoja de hábito ---------- */
function openHabit(id, preset) {
  const h = id ? state.habits.find((x) => x.id === id) : null;
  editingId = h ? h.id : null;
  draft = h
    ? { name: h.name, emoji: h.emoji, color: h.color, days: [...h.days] }
    : { name: '', emoji: EMOJIS[0], color: COLORS[state.habits.length % COLORS.length], days: [...WEEK], ...preset };

  $('#habitSheetTitle').textContent = h ? h.name : 'Nuevo hábito';
  $('#saveBtn').textContent = h ? 'Guardar' : 'Crear hábito';
  $('#deleteBtn').hidden = !h;
  $('#nameInput').value = draft.name;
  $('#nameInput').classList.remove('invalid');

  $('#statsBlock').hidden = !h;
  if (h) {
    const s = streak(h);
    $('#stats').innerHTML = [
      [s, 'Racha'],
      [bestStreak(h), 'Mejor'],
      [rate30(h), '30 días'],
      [Object.keys(h.done).length, 'Total'],
    ].map(([v, l]) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`).join('');

    const now = today();
    const start = addDays(monday(now), -15 * 7);
    let cells = '';
    for (let i = 0; i < 16 * 7; i++) {
      const d = addDays(start, i);
      const cls = d > now ? 'future' : isDone(h, d) ? 'on' : isScheduled(h, d) ? '' : 'rest';
      cells += `<i class="${cls}"></i>`;
    }
    const heat = $('#heat');
    heat.style.setProperty('--c', h.color);
    heat.innerHTML = cells;
  }

  renderPickers();
  $('#habitSheet').showModal();
  if (!h) $('#nameInput').focus();
  else $('#habitSheet').scrollTop = 0;
}

function renderPickers() {
  const emojis = EMOJIS.includes(draft.emoji) ? EMOJIS : [draft.emoji, ...EMOJIS.slice(0, -1)];
  $('#emojiGrid').innerHTML = emojis
    .map((e) => `<button type="button" role="radio" aria-checked="${e === draft.emoji}" data-emoji="${esc(e)}">${esc(e)}</button>`).join('');
  $('#swatches').innerHTML = COLORS
    .map((c) => `<button type="button" role="radio" aria-checked="${c === draft.color}" aria-label="Color" data-color="${c}" style="--c:${c}"></button>`).join('');
  $('#dayChips').innerHTML = WEEK
    .map((n) => `<button type="button" aria-pressed="${draft.days.includes(n)}" data-dow="${n}">${DAY_LETTER[n]}</button>`).join('');
}

function saveHabit() {
  const input = $('#nameInput');
  const name = input.value.trim();
  if (!name) {
    input.classList.remove('invalid');
    void input.offsetWidth;
    input.classList.add('invalid');
    input.focus();
    return;
  }
  if (editingId) {
    const h = state.habits.find((x) => x.id === editingId);
    Object.assign(h, { name, emoji: draft.emoji, color: draft.color, days: [...draft.days] });
  } else {
    state.habits.push({ id: newId(), name, emoji: draft.emoji, color: draft.color, days: [...draft.days], created: dayKey(today()), done: {} });
  }
  save();
  $('#habitSheet').close();
  render();
}

/* ---------- Eventos ---------- */
$('#list').addEventListener('click', (e) => {
  const quick = e.target.closest('[data-quick]');
  if (quick) return openHabit(null, QUICK[+quick.dataset.quick]);
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const id = btn.closest('.habit').dataset.id;
  if (btn.dataset.act === 'toggle') toggle(id);
  else openHabit(id);
});

$('#days').addEventListener('click', (e) => {
  const b = e.target.closest('[data-day]');
  if (!b || b.disabled) return;
  const [y, m, d] = b.dataset.day.split('-').map(Number);
  select(new Date(y, m - 1, d));
});
$('#prevWeek').addEventListener('click', () => select(addDays(selected, -7)));
$('#nextWeek').addEventListener('click', () => select(addDays(selected, 7)));
$('#backToday').addEventListener('click', () => select(today()));
$('#addBtn').addEventListener('click', () => openHabit(null));
$('#settingsBtn').addEventListener('click', () => $('#settingsSheet').showModal());

$('#habitForm').addEventListener('submit', (e) => {
  e.preventDefault();
  saveHabit();
});

$('#habitForm').addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.emoji) draft.emoji = t.dataset.emoji;
  else if (t.dataset.color) draft.color = t.dataset.color;
  else if (t.dataset.dow !== undefined) {
    const n = +t.dataset.dow;
    if (draft.days.includes(n)) {
      if (draft.days.length === 1) return toast('Elige al menos un día');
      draft.days = draft.days.filter((x) => x !== n);
    } else draft.days.push(n);
  } else return;
  renderPickers();
});

$('#deleteBtn').addEventListener('click', () => {
  const h = state.habits.find((x) => x.id === editingId);
  if (!h || !confirm(`¿Eliminar "${h.name}" y todo su historial?`)) return;
  state.habits = state.habits.filter((x) => x.id !== editingId);
  save();
  $('#habitSheet').close();
  render();
  toast('Hábito eliminado');
});

// Cerrar hojas: botón ✕ o toque fuera
document.querySelectorAll('dialog.sheet').forEach((dlg) => {
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
  });
});

/* ---------- Ajustes: exportar / importar / borrar ---------- */
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ahorita-${dayKey(today())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('#importBtn').addEventListener('click', () => $('#importFile').click());
$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (!raw || !Array.isArray(raw.habits)) throw new Error('formato');
    const next = sanitize(raw);
    if (state.habits.length && !confirm(`Se reemplazarán tus ${state.habits.length} hábitos por los ${next.habits.length} del archivo. ¿Continuar?`)) return;
    state = next;
    save();
    $('#settingsSheet').close();
    render();
    toast('Datos importados');
  } catch {
    toast('Archivo no válido');
  }
});

$('#wipeBtn').addEventListener('click', () => {
  if (!state.habits.length) return toast('No hay nada que borrar');
  if (!confirm('¿Borrar todos los hábitos y su historial? No se puede deshacer.')) return;
  state = { habits: [] };
  save();
  $('#settingsSheet').close();
  render();
});

/* ---------- Instalación (PWA) ---------- */
let installPrompt = null;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('#installBtn').hidden = false;
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  $('#installBtn').hidden = true;
  toast('App instalada 🎉');
});
$('#installBtn').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $('#installBtn').hidden = true;
});
if (!standalone && /iphone|ipad|ipod/i.test(navigator.userAgent)) $('#iosHint').hidden = false;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* ---------- Cambio de día con la app abierta ---------- */
function checkDayChange() {
  const k = dayKey(today());
  if (k === lastToday) return;
  if (dayKey(selected) === lastToday) selected = today();
  lastToday = k;
  render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDayChange(); });
setInterval(checkDayChange, 60_000);

render();
