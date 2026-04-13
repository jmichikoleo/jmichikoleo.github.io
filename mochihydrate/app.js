/* ===========================================================
   MochiHydrate — core app logic
   =========================================================== */

const HYDRATION = {
  water:    { mult: 1.0,  emoji: '💧', label: 'Water' },
  tea:      { mult: 0.9,  emoji: '🍵', label: 'Tea' },
  matcha:   { mult: 0.9,  emoji: '🍵', label: 'Matcha' },
  coffee:   { mult: 0.8,  emoji: '☕', label: 'Coffee' },
  energy:   { mult: 0.7,  emoji: '⚡', label: 'Energy' },
  kombucha: { mult: 0.85, emoji: '🫖', label: 'Kombucha' },
  soda:     { mult: 0.85, emoji: '🥤', label: 'Soda' },
  beer:     { mult: 0.4,  emoji: '🍺', label: 'Beer' },
  soju:     { mult: 0.2,  emoji: '🍶', label: 'Soju' },
};

const DEFAULT_GOAL = 2000;
const XP_PER_LOG = 8;
const XP_GOAL_BONUS = 40;
const XP_LEVEL_STEP = 100;

const STORE_KEY = 'mochihydrate_v1';

// ---------- Utilities ----------
const $  = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const todayKey = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
const shiftDateKey = (dayOffset) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  return todayKey(d);
};
const fmtTime = (ts) => {
  const d = new Date(ts);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
};
const uid = () => Math.random().toString(36).slice(2, 9);

// ---------- State ----------
const defaultState = () => ({
  goal: DEFAULT_GOAL,
  xp: 0,
  level: 1,
  streak: 0,
  maxStreak: 0,
  lastGoalDay: null,
  days: {},       // { 'YYYY-MM-DD': { total: number, hydration: number, goalHit: boolean, logs: [] } }
  theme: 'light', // 'light' | 'dark'
});

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return { ...defaultState(), ...parsed };
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function getToday() {
  const key = todayKey();
  if (!state.days[key]) {
    state.days[key] = { total: 0, hydration: 0, goalHit: false, logs: [] };
  }
  return state.days[key];
}

// ---------- Computation ----------
function recomputeDay(day) {
  let total = 0, hydration = 0;
  for (const l of day.logs) {
    total += l.amount;
    hydration += l.hydration;
  }
  day.total = total;
  day.hydration = Math.round(hydration);
  const justHit = !day.goalHit && day.hydration >= state.goal;
  day.goalHit = day.hydration >= state.goal;
  return { justHit };
}

function addLog(type, amount) {
  const info = HYDRATION[type];
  if (!info) return;
  amount = Math.max(1, Math.round(amount));
  const hydration = Math.round(amount * info.mult);
  const day = getToday();
  day.logs.push({ id: uid(), type, amount, hydration, ts: Date.now() });
  const { justHit } = recomputeDay(day);

  // XP
  state.xp += XP_PER_LOG;
  if (justHit) {
    state.xp += XP_GOAL_BONUS;
    updateStreakOnGoal();
    celebrate();
    toast('Goal reached! 💗');
  }
  levelUpCheck();

  saveState();
  render();
  triggerMochiPop();
  floatHearts();
}

function deleteLog(id) {
  const day = getToday();
  const before = day.goalHit;
  day.logs = day.logs.filter(l => l.id !== id);
  recomputeDay(day);
  if (before && !day.goalHit && state.lastGoalDay === todayKey()) {
    // Revert streak counting for today
    state.lastGoalDay = null;
    state.streak = Math.max(0, state.streak - 1);
  }
  saveState();
  render();
}

function updateStreakOnGoal() {
  const t = todayKey();
  if (state.lastGoalDay === t) return;
  const y = shiftDateKey(-1);
  if (state.lastGoalDay === y) state.streak += 1;
  else state.streak = 1;
  state.lastGoalDay = t;
  if (state.streak > state.maxStreak) state.maxStreak = state.streak;
}

function levelUpCheck() {
  let leveled = false;
  while (state.xp >= state.level * XP_LEVEL_STEP) {
    state.xp -= state.level * XP_LEVEL_STEP;
    state.level += 1;
    leveled = true;
  }
  if (leveled) {
    toast(`Level ${state.level}! ✨`);
    celebrate();
  }
}

// Reset today if user left app across midnight
function ensureStreakRollover() {
  const t = todayKey();
  const y = shiftDateKey(-1);
  // If lastGoalDay is older than yesterday, the streak was broken
  if (state.lastGoalDay && state.lastGoalDay !== t && state.lastGoalDay !== y) {
    state.streak = 0;
  }
}

// ---------- Rendering ----------
function setMochiState(ratio) {
  const mochi = $('#mochi');
  if (!mochi) return;
  mochi.className = 'mochi';
  if (ratio <= 0)      mochi.classList.add('mochi-empty');
  else if (ratio < 0.4) mochi.classList.add('mochi-low');
  else if (ratio < 0.75) mochi.classList.add('mochi-mid');
  else if (ratio < 1)    mochi.classList.add('mochi-high');
  else                   mochi.classList.add('mochi-full');
}

function triggerMochiPop() {
  const mochi = $('#mochi');
  if (!mochi) return;
  // reapply state class after animation
  const prev = mochi.className;
  mochi.classList.add('pop');
  setTimeout(() => mochi.classList.remove('pop'), 620);
}

function render() {
  const day = getToday();
  const ratio = Math.min(1, day.hydration / state.goal);
  const remaining = Math.max(0, state.goal - day.hydration);

  // Ring
  const ring = $('#ringProgress');
  const C = 2 * Math.PI * 86; // ~540
  ring.setAttribute('stroke-dasharray', C.toFixed(1));
  ring.setAttribute('stroke-dashoffset', (C * (1 - ratio)).toFixed(1));

  // Numbers
  $('#hydrationTotal').textContent = day.hydration;
  $('#goalDisplay').textContent = state.goal;
  $('#goalInline').textContent = state.goal;

  // Message
  $('#hydrationMsg').textContent = hydrationMessage(ratio);
  $('#remainingText').textContent =
    ratio >= 1
      ? `You smashed your goal 💗`
      : remaining > 0
        ? `${remaining} ml to go 💗`
        : `Keep sipping!`;

  // Gamification
  $('#levelVal').textContent = state.level;
  $('#streakVal').textContent = state.streak;
  const xpNext = state.level * XP_LEVEL_STEP;
  $('#xpVal').textContent = state.xp;
  $('#xpNext').textContent = xpNext;
  $('#xpBar').style.width = Math.min(100, (state.xp / xpNext) * 100).toFixed(1) + '%';

  // Today's log
  const list = $('#logList');
  const empty = $('#logEmpty');
  list.innerHTML = '';
  if (!day.logs.length) {
    empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    const sorted = [...day.logs].sort((a, b) => b.ts - a.ts);
    for (const l of sorted) {
      const info = HYDRATION[l.type] || { emoji: '💧', label: l.type };
      const row = document.createElement('div');
      row.className = 'log-item';
      row.innerHTML = `
        <div class="log-emoji">${info.emoji}</div>
        <div class="log-main">
          <div class="log-title">${info.label}</div>
          <div class="log-sub">${fmtTime(l.ts)} · ×${HYDRATION[l.type]?.mult ?? 1}</div>
        </div>
        <div class="log-amount">
          <div class="amt">${l.amount} ml</div>
          <div class="hydr">+${l.hydration} hydration</div>
        </div>
        <button class="log-delete" aria-label="Delete" data-id="${l.id}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
        </button>`;
      list.appendChild(row);
    }
  }
  $('#logCount').textContent = day.logs.length;

  setMochiState(ratio);

  // Today label
  const now = new Date();
  $('#todayLabel').textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  // History view if active
  if (!$('#view-history').classList.contains('hidden')) renderHistory();
}

function hydrationMessage(ratio) {
  if (ratio <= 0) return "Let's sip!";
  if (ratio < 0.25) return "Soft start 💗";
  if (ratio < 0.5)  return "Keep going!";
  if (ratio < 0.75) return "You're glowing ✨";
  if (ratio < 1)    return "Almost there!";
  return "Fully hydrated 💗";
}

// ---------- History ----------
function renderHistory() {
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(shiftDateKey(-i));

  const chart = $('#chart');
  chart.innerHTML = '';
  let max = state.goal;
  const vals = days.map(k => state.days[k]?.hydration || 0);
  max = Math.max(max, ...vals);

  let total = 0, best = 0, hits = 0;
  days.forEach((k, i) => {
    const v = state.days[k]?.hydration || 0;
    const hit = v >= state.goal;
    total += v;
    if (v > best) best = v;
    if (hit) hits++;

    const h = max > 0 ? (v / max) * 100 : 0;
    const d = new Date(k);
    const label = d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0,2);

    const col = document.createElement('div');
    col.className = 'bar-col';
    col.innerHTML = `
      <div class="bar-wrap">
        <div class="bar ${hit ? 'hit' : ''}" style="height: ${h}%"></div>
      </div>
      <div class="bar-label">${label}</div>
    `;
    chart.appendChild(col);
  });

  $('#avg7').textContent = Math.round(total / 7);
  $('#best7').textContent = best;
  $('#hits7').textContent = hits;
  $('#maxStreak').textContent = state.maxStreak;

  // History list (all days with logs, newest first)
  const list = $('#historyList');
  list.innerHTML = '';
  const keys = Object.keys(state.days).sort().reverse();
  if (!keys.length) {
    list.innerHTML = `<p class="text-sm text-center opacity-70 py-4">No history yet — log your first sip 💗</p>`;
    return;
  }
  for (const k of keys) {
    const day = state.days[k];
    if (!day.logs?.length) continue;
    const d = new Date(k);
    const label = d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
    const hit = day.hydration >= state.goal;
    const row = document.createElement('div');
    row.className = 'log-item';
    row.innerHTML = `
      <div class="log-emoji">${hit ? '🏆' : '💧'}</div>
      <div class="log-main">
        <div class="log-title" style="text-transform:none">${label}</div>
        <div class="log-sub">${day.logs.length} drinks · ${day.total} ml total</div>
      </div>
      <div class="log-amount">
        <div class="amt">${day.hydration} ml</div>
        <div class="hydr">${hit ? 'goal hit' : Math.round((day.hydration / state.goal)*100)+'%'}</div>
      </div>
    `;
    list.appendChild(row);
  }
}

// ---------- FX ----------
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), 1800);
}

function floatHearts() {
  const fx = $('#fx');
  const ring = $('#ring');
  if (!fx || !ring) return;
  const rect = ring.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  for (let i = 0; i < 5; i++) {
    const h = document.createElement('div');
    h.className = 'heart';
    h.textContent = ['💗','💖','💕','✨'][Math.floor(Math.random()*4)];
    h.style.left = (cx + (Math.random() - 0.5) * 40) + 'px';
    h.style.top  = (cy + (Math.random() - 0.5) * 20) + 'px';
    h.style.setProperty('--x', ((Math.random() - 0.5) * 90) + 'px');
    h.style.animationDelay = (i * 60) + 'ms';
    fx.appendChild(h);
    setTimeout(() => h.remove(), 1600);
  }
}

function celebrate() {
  const fx = $('#fx');
  if (!fx) return;
  const colors = ['#f8c8dc','#ec7aaa','#fcd3e4','#d85a90','#ffe8f1'];
  for (let i = 0; i < 48; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.background = colors[i % colors.length];
    c.style.left = (Math.random() * window.innerWidth) + 'px';
    c.style.top = (window.innerHeight * 0.3) + 'px';
    c.style.setProperty('--x', ((Math.random() - 0.5) * 260) + 'px');
    c.style.animationDelay = (Math.random() * 200) + 'ms';
    fx.appendChild(c);
    setTimeout(() => c.remove(), 1800);
  }
}

// ---------- UI events ----------
function initNav() {
  $$('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.view;
      $$('.nav-btn').forEach(b => b.classList.toggle('active', b === btn));
      $('#view-home').classList.toggle('hidden', v !== 'home');
      $('#view-history').classList.toggle('hidden', v !== 'history');
      if (v === 'history') renderHistory();
    });
  });
}

function initQuickAdd() {
  $('#quickAdd').addEventListener('click', (e) => {
    const btn = e.target.closest('.quick-btn');
    if (!btn) return;
    addLog(btn.dataset.type, +btn.dataset.amt);
  });
}

function initLogDelete() {
  $('#logList').addEventListener('click', (e) => {
    const btn = e.target.closest('.log-delete');
    if (!btn) return;
    deleteLog(btn.dataset.id);
  });
}

function initAddModal() {
  const modal = $('#addModal');
  const input = $('#amountInput');
  let selectedType = 'water';

  const setType = (type) => {
    selectedType = type;
    $$('.type-pill', modal).forEach(p => p.classList.toggle('selected', p.dataset.type === type));
    updatePreview();
  };
  const updatePreview = () => {
    const amt = Math.max(1, +input.value || 0);
    const mult = HYDRATION[selectedType]?.mult ?? 1;
    $('#hydrationPreview').textContent = `= ${Math.round(amt * mult)} ml hydration (${HYDRATION[selectedType].label} × ${mult})`;
  };

  const open = () => {
    modal.classList.remove('hidden');
    setType('water');
    input.value = 250;
    updatePreview();
  };
  const close = () => modal.classList.add('hidden');

  $('#fabAdd').addEventListener('click', open);
  $('#openCustom').addEventListener('click', open);
  $('#cancelAdd').addEventListener('click', close);
  modal.querySelector('.modal-backdrop').addEventListener('click', close);

  $$('.type-pill', modal).forEach(p => p.addEventListener('click', () => setType(p.dataset.type)));
  $$('.stepper', modal).forEach(s => s.addEventListener('click', () => {
    const step = +s.dataset.step;
    input.value = Math.max(10, (+input.value || 0) + step);
    updatePreview();
  }));
  $$('.preset-chip[data-preset]', modal).forEach(p => p.addEventListener('click', () => {
    input.value = +p.dataset.preset;
    updatePreview();
  }));
  input.addEventListener('input', updatePreview);

  $('#confirmAdd').addEventListener('click', () => {
    const amt = Math.max(1, +input.value || 0);
    addLog(selectedType, amt);
    close();
  });
}

function initSettings() {
  const modal = $('#settingsModal');
  const open = () => {
    $('#goalInput').value = state.goal;
    modal.classList.remove('hidden');
  };
  const close = () => {
    const g = Math.max(500, Math.min(5000, +$('#goalInput').value || DEFAULT_GOAL));
    state.goal = g;
    // recompute today's goalHit
    const day = getToday();
    recomputeDay(day);
    saveState();
    render();
    modal.classList.add('hidden');
  };
  $('#settingsBtn').addEventListener('click', open);
  $('#closeSettings').addEventListener('click', close);
  modal.querySelector('.modal-backdrop').addEventListener('click', close);

  $$('.preset-chip[data-goal]', modal).forEach(p => p.addEventListener('click', () => {
    $('#goalInput').value = +p.dataset.goal;
  }));

  $('#resetData').addEventListener('click', () => {
    if (!confirm('Reset all MochiHydrate data? This cannot be undone.')) return;
    state = defaultState();
    saveState();
    modal.classList.add('hidden');
    render();
    toast('Fresh start 💗');
  });
}

function initTheme() {
  const apply = () => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#3b1628' : '#f8c8dc');
    const icon = $('#themeIcon');
    if (icon) {
      icon.innerHTML = state.theme === 'dark'
        ? '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
        : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>';
    }
  };
  apply();
  $('#themeToggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    apply();
  });
}

// ---------- Init ----------
function init() {
  ensureStreakRollover();
  initTheme();
  initNav();
  initQuickAdd();
  initLogDelete();
  initAddModal();
  initSettings();
  render();

  // Midnight rollover check
  setInterval(() => {
    const now = new Date();
    // If date has changed, re-render to update day
    if (init._lastDay !== todayKey()) {
      init._lastDay = todayKey();
      ensureStreakRollover();
      render();
    }
  }, 60000);
  init._lastDay = todayKey();
}

document.addEventListener('DOMContentLoaded', init);
