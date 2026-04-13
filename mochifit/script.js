/* =========================================================
   MochiFit — Soft Wellness PWA
   Vanilla JS, localStorage, Chart.js
   ========================================================= */

/* ---------- Storage Helpers ---------- */
const KEYS = {
  weights:   'mf.weights',
  calories:  'mf.calories',
  workouts:  'mf.workouts',
  steps:     'mf.steps',
  bmi:       'mf.bmi',
  settings:  'mf.settings'
};

const store = {
  get(key, def = []) {
    try { return JSON.parse(localStorage.getItem(key)) ?? def; }
    catch { return def; }
  },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
};

// Default settings
const defaultSettings = {
  calGoal: 2000,
  stepGoal: 8000,
  dark: false,
  lastAchievement: null
};
let settings = { ...defaultSettings, ...store.get(KEYS.settings, {}) };

/* ---------- Date Helpers ---------- */
const todayKey = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};
const fmtShortDate = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const weekdayLabel = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { weekday: 'short' });
};

/* ---------- Built-in Food Database ---------- */
const FOOD_DB = {
  "egg": 70, "eggs": 70,
  "rice": 200, "white rice": 200, "brown rice": 215,
  "chicken breast": 165, "chicken": 165,
  "banana": 105,
  "apple": 95,
  "milk": 120, "latte": 190, "cappuccino": 120, "coffee": 5,
  "bread": 80, "toast": 80,
  "sushi": 350, "roll": 300,
  "salad": 150,
  "pasta": 220, "spaghetti": 220,
  "pizza": 285, "pizza slice": 285,
  "cookie": 150, "cookies": 150,
  "mochi": 100, "mochi ball": 100,
  "yogurt": 100, "greek yogurt": 130,
  "oatmeal": 150, "oats": 150,
  "tea": 2, "green tea": 2,
  "avocado": 240,
  "salmon": 200,
  "tofu": 144,
  "beef": 250, "steak": 280,
  "burger": 350, "cheeseburger": 400,
  "fries": 365, "french fries": 365,
  "soda": 140, "cola": 140,
  "water": 0,
  "cheese": 115, "cheese slice": 115,
  "peanut butter": 190,
  "chocolate": 150, "dark chocolate": 155,
  "ice cream": 210, "icecream": 210,
  "smoothie": 250,
  "sandwich": 300,
  "donut": 250, "doughnut": 250,
  "orange": 62,
  "grape": 3, "grapes": 60,
  "strawberry": 4, "strawberries": 50,
  "blueberry": 1, "blueberries": 85
};

const NUM_WORDS = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, "half":0.5, "a":1, "an":1 };

/* ---------- Food Parser (offline-first) ---------- */
function parseFood(text) {
  if (!text || !text.trim()) return { items: [], total: 0, unmatched: [] };
  const items = [];
  const unmatched = [];
  let total = 0;

  // Split on commas, "and", or newlines
  const parts = text.toLowerCase()
    .replace(/\band\b/g, ',')
    .split(/[,;\n]+/)
    .map(s => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    // extract quantity at start: "2 eggs", "two eggs", or default 1
    const tokens = part.split(/\s+/);
    let qty = 1;
    if (/^\d+(\.\d+)?$/.test(tokens[0])) {
      qty = parseFloat(tokens.shift());
    } else if (NUM_WORDS[tokens[0]] !== undefined) {
      qty = NUM_WORDS[tokens.shift()];
    }
    const name = tokens.join(' ').replace(/[^a-z\s]/g, '').trim();
    if (!name) continue;

    // Try exact then partial match
    let cal = FOOD_DB[name];
    let matchedName = name;
    if (cal === undefined) {
      // Try last word
      const last = tokens[tokens.length - 1];
      if (last && FOOD_DB[last] !== undefined) {
        cal = FOOD_DB[last];
        matchedName = last;
      } else {
        // Try any substring hit
        const hit = Object.keys(FOOD_DB).find(k => name.includes(k));
        if (hit) { cal = FOOD_DB[hit]; matchedName = hit; }
      }
    }

    if (cal !== undefined) {
      const kcal = Math.round(cal * qty);
      items.push({ name: matchedName, qty, kcal });
      total += kcal;
    } else {
      unmatched.push(part);
    }
  }

  return { items, total, unmatched };
}

/* ---------- Optional AI Endpoint ---------- */
async function askAI(payload) {
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error('AI error');
    return await res.json();
  } catch {
    return null; // Fallback
  }
}

/* ---------- Toast ---------- */
const toastEl = document.getElementById('toast');
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

/* ---------- Modal ---------- */
const modal = document.getElementById('modal');
function openModal(title, bodyHTML, onSave) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHTML;
  modal.classList.add('show');
  const saveBtn = document.getElementById('modalSave');
  const cancel = () => modal.classList.remove('show');
  const saveHandler = () => { onSave(); cancel(); };
  saveBtn.onclick = saveHandler;
  document.getElementById('modalCancel').onclick = cancel;
  modal.onclick = (e) => { if (e.target === modal) cancel(); };
}

/* ---------- Navigation ---------- */
const tabs = document.querySelectorAll('.tab-btn');
tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.screen;
    tabs.forEach(t => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.toggle('active', s.id === `screen-${target}`);
    });
    // Refresh content when entering
    if (target === 'dashboard') renderDashboard();
    if (target === 'weight')    renderWeight();
    if (target === 'calories')  renderCalories();
    if (target === 'workout')   renderWorkout();
    if (target === 'steps')     renderSteps();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

/* ---------- Dark Mode ---------- */
function applyDark() {
  document.documentElement.classList.toggle('dark', settings.dark);
  document.getElementById('darkIcon').textContent = settings.dark ? '☀️' : '🌙';
  // Re-render charts for color changes
  renderAllCharts();
}
document.getElementById('darkToggle').addEventListener('click', () => {
  settings.dark = !settings.dark;
  store.set(KEYS.settings, settings);
  applyDark();
});

/* ---------- Greeting ---------- */
function setGreeting() {
  const h = new Date().getHours();
  const g = h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night';
  document.getElementById('greeting').textContent = `${g} ✨`;
}

/* =========================================================
   WEIGHT
   ========================================================= */
let weightChart;
function renderWeight() {
  const all = store.get(KEYS.weights, []).sort((a, b) => a.date.localeCompare(b.date));
  // Stats
  const last7 = all.slice(-7);
  const avg7 = last7.length ? (last7.reduce((s, x) => s + x.kg, 0) / last7.length) : null;
  document.getElementById('weightAvg').textContent = avg7 ? avg7.toFixed(1) + ' kg' : '—';

  let trend = '—', delta = '—';
  if (all.length >= 2) {
    const first = all[Math.max(0, all.length - 7)].kg;
    const last = all[all.length - 1].kg;
    const d = last - first;
    delta = (d > 0 ? '+' : '') + d.toFixed(1) + ' kg';
    trend = d > 0.1 ? '↑' : d < -0.1 ? '↓' : '→';
  }
  document.getElementById('weightTrend').textContent = trend;
  document.getElementById('weightDelta').textContent = delta;

  // List
  const list = document.getElementById('weightList');
  list.innerHTML = '';
  if (all.length === 0) {
    list.innerHTML = `<li class="py-6 text-center opacity-60">No data yet 💗</li>`;
  } else {
    [...all].reverse().forEach(entry => {
      const li = document.createElement('li');
      li.className = 'flex items-center justify-between py-3';
      li.innerHTML = `
        <div>
          <p class="font-medium">${entry.kg.toFixed(1)} kg</p>
          <p class="text-xs opacity-60">${fmtShortDate(entry.date)}</p>
        </div>
        <div class="flex gap-2">
          <button data-id="${entry.id}" class="w-edit text-xs px-3 py-1.5 rounded-full bg-mochi-100 dark:bg-mochi-700/30 text-mochi-700 dark:text-mochi-100">Edit</button>
          <button data-id="${entry.id}" class="w-del text-xs px-3 py-1.5 rounded-full bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-200">Delete</button>
        </div>`;
      list.appendChild(li);
    });
    list.querySelectorAll('.w-edit').forEach(b => b.onclick = () => editWeight(b.dataset.id));
    list.querySelectorAll('.w-del').forEach(b => b.onclick = () => deleteWeight(b.dataset.id));
  }

  // Chart
  drawWeightChart(all);
}

function drawWeightChart(data) {
  const ctx = document.getElementById('weightChart');
  if (!ctx) return;
  const labels = data.map(d => fmtShortDate(d.date));
  const points = data.map(d => d.kg);
  const color = settings.dark ? '#f29bbf' : '#e86fa0';
  const fill  = settings.dark ? 'rgba(242,155,191,0.15)' : 'rgba(248,200,220,0.45)';

  if (weightChart) weightChart.destroy();
  weightChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data: points,
        borderColor: color,
        backgroundColor: fill,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: color,
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 3
      }]
    },
    options: chartBaseOpts('kg')
  });
}

document.getElementById('weightAdd').addEventListener('click', () => {
  const input = document.getElementById('weightInput');
  const kg = parseFloat(input.value);
  if (!kg || kg <= 0 || kg > 500) return toast('Enter a valid weight');
  const all = store.get(KEYS.weights, []);
  const today = todayKey();
  const existing = all.find(w => w.date === today);
  if (existing) {
    existing.kg = kg;
  } else {
    all.push({ id: crypto.randomUUID(), date: today, kg });
  }
  store.set(KEYS.weights, all);
  input.value = '';
  toast('Weight saved 💗');
  renderWeight();
  renderDashboard();
});

function editWeight(id) {
  const all = store.get(KEYS.weights, []);
  const e = all.find(x => x.id === id);
  if (!e) return;
  openModal('Edit weight',
    `<input id="mEditWeight" type="number" step="0.1" value="${e.kg}"
       class="w-full rounded-2xl px-4 py-3 bg-mochi-50 dark:bg-mochi-dark2 border border-mochi-200 dark:border-mochi-700/40 focus:outline-none" />`,
    () => {
      const v = parseFloat(document.getElementById('mEditWeight').value);
      if (v > 0) { e.kg = v; store.set(KEYS.weights, all); renderWeight(); renderDashboard(); toast('Updated'); }
    });
}
function deleteWeight(id) {
  const all = store.get(KEYS.weights, []).filter(x => x.id !== id);
  store.set(KEYS.weights, all);
  renderWeight(); renderDashboard(); toast('Deleted');
}

/* =========================================================
   CALORIES
   ========================================================= */
let calChart;
function renderCalories() {
  const all = store.get(KEYS.calories, []);
  const today = todayKey();
  const todays = all.filter(c => c.date === today);
  const totalToday = todays.reduce((s, c) => s + c.kcal, 0);

  document.getElementById('calToday').textContent = totalToday;
  document.getElementById('calGoal').textContent = settings.calGoal;
  const pct = Math.min(100, Math.round((totalToday / settings.calGoal) * 100));
  document.getElementById('calBar').style.width = pct + '%';

  // List
  const list = document.getElementById('calList');
  list.innerHTML = '';
  if (todays.length === 0) {
    list.innerHTML = `<li class="py-6 text-center opacity-60">Nothing logged today 💗</li>`;
  } else {
    [...todays].reverse().forEach(c => {
      const li = document.createElement('li');
      li.className = 'flex items-center justify-between py-3';
      li.innerHTML = `
        <div>
          <p class="font-medium">${c.label || 'Manual entry'}</p>
          <p class="text-xs opacity-60">${new Date(c.ts).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</p>
        </div>
        <div class="flex items-center gap-2">
          <span class="font-semibold">${c.kcal} kcal</span>
          <button data-id="${c.id}" class="c-del text-xs px-2 py-1 rounded-full bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-200">✕</button>
        </div>`;
      list.appendChild(li);
    });
    list.querySelectorAll('.c-del').forEach(b => b.onclick = () => deleteCalorie(b.dataset.id));
  }

  // Chart — last 7 days
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const key = daysAgo(i);
    const sum = all.filter(c => c.date === key).reduce((s, c) => s + c.kcal, 0);
    days.push({ key, sum });
  }
  drawCalChart(days);
}

function drawCalChart(days) {
  const ctx = document.getElementById('calChart');
  if (!ctx) return;
  const labels = days.map(d => weekdayLabel(d.key));
  const values = days.map(d => d.sum);
  const color = settings.dark ? '#f29bbf' : '#e86fa0';
  const bg    = settings.dark ? 'rgba(242,155,191,0.5)' : 'rgba(248,200,220,0.8)';
  if (calChart) calChart.destroy();
  calChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: bg,
        borderColor: color,
        borderWidth: 2,
        borderRadius: 10,
        hoverBackgroundColor: color
      }]
    },
    options: chartBaseOpts('kcal')
  });
}

document.getElementById('parseFoodBtn').addEventListener('click', () => {
  const text = document.getElementById('foodText').value;
  if (!text.trim()) return toast('Type what you ate');
  const parsed = parseFood(text);
  addCalorieEntry(text.trim(), parsed.total);
  const msg = parsed.unmatched.length
    ? `Added ${parsed.total} kcal · couldn't find: ${parsed.unmatched.join(', ')}`
    : `Added ${parsed.total} kcal ✨`;
  document.getElementById('parseResult').textContent = msg;
  document.getElementById('foodText').value = '';
  renderCalories(); renderDashboard();
});

document.getElementById('aiFoodBtn').addEventListener('click', async () => {
  const text = document.getElementById('foodText').value.trim();
  if (!text) return toast('Type food first');
  toast('Asking AI…');
  const resp = await askAI({ task: 'parse-food', text });
  let kcal, label = text;
  if (resp && typeof resp.kcal === 'number') {
    kcal = resp.kcal;
    label = resp.label || text;
  } else {
    // Fallback to local parse
    const parsed = parseFood(text);
    kcal = parsed.total || 0;
  }
  if (!kcal) return toast('Couldn\'t estimate — try manual');
  addCalorieEntry(label, kcal);
  document.getElementById('parseResult').textContent = `AI estimate: ${kcal} kcal ✨`;
  document.getElementById('foodText').value = '';
  renderCalories(); renderDashboard();
});

document.getElementById('calManualAdd').addEventListener('click', () => {
  const v = parseInt(document.getElementById('calManual').value, 10);
  if (!v || v <= 0) return toast('Enter kcal');
  addCalorieEntry('Manual entry', v);
  document.getElementById('calManual').value = '';
  renderCalories(); renderDashboard();
});

document.getElementById('calGoalBtn').addEventListener('click', () => {
  openModal('Edit daily goal',
    `<input id="mGoal" type="number" value="${settings.calGoal}"
       class="w-full rounded-2xl px-4 py-3 bg-mochi-50 dark:bg-mochi-dark2 border border-mochi-200 dark:border-mochi-700/40 focus:outline-none" />`,
    () => {
      const v = parseInt(document.getElementById('mGoal').value, 10);
      if (v > 0) { settings.calGoal = v; store.set(KEYS.settings, settings); renderCalories(); renderDashboard(); toast('Goal updated'); }
    });
});

function addCalorieEntry(label, kcal) {
  const all = store.get(KEYS.calories, []);
  all.push({
    id: crypto.randomUUID(),
    date: todayKey(),
    ts: Date.now(),
    label,
    kcal
  });
  store.set(KEYS.calories, all);
  checkAchievements();
}
function deleteCalorie(id) {
  const all = store.get(KEYS.calories, []).filter(c => c.id !== id);
  store.set(KEYS.calories, all);
  renderCalories(); renderDashboard(); toast('Removed');
}

/* =========================================================
   WORKOUT
   ========================================================= */
let woChart;
let selectedWoType = 'cardio';
document.querySelectorAll('.wo-type').forEach(btn => {
  btn.addEventListener('click', () => {
    selectedWoType = btn.dataset.type;
    document.querySelectorAll('.wo-type').forEach(b => {
      const active = b === btn;
      b.classList.toggle('bg-gradient-to-br', active);
      b.classList.toggle('from-mochi-300', active);
      b.classList.toggle('to-mochi-500', active);
      b.classList.toggle('text-white', active);
      b.classList.toggle('bg-mochi-100', !active);
      b.classList.toggle('text-mochi-700', !active);
    });
  });
});
// Activate default
document.querySelector('.wo-type[data-type="cardio"]').click();

function renderWorkout() {
  const all = store.get(KEYS.workouts, []).sort((a, b) => b.ts - a.ts);
  // Weekly frequency count
  const weekAgo = Date.now() - 7 * 864e5;
  const thisWeek = all.filter(w => w.ts >= weekAgo);
  document.getElementById('woCount').textContent = thisWeek.length;
  document.getElementById('woStreak').textContent = calcStreak();

  // List
  const list = document.getElementById('woList');
  list.innerHTML = '';
  if (all.length === 0) {
    list.innerHTML = `<li class="py-6 text-center opacity-60">No workouts yet 🌸</li>`;
  } else {
    all.slice(0, 10).forEach(w => {
      const li = document.createElement('li');
      li.className = 'flex items-center justify-between py-3';
      const emoji = w.type === 'cardio' ? '🏃' : w.type === 'strength' ? '💪' : '🌸';
      li.innerHTML = `
        <div>
          <p class="font-medium">${emoji} ${capitalize(w.type)} · ${w.duration}m</p>
          <p class="text-xs opacity-60">${fmtShortDate(w.date)}${w.notes ? ' · ' + escapeHtml(w.notes) : ''}</p>
        </div>
        <button data-id="${w.id}" class="wo-del text-xs px-3 py-1.5 rounded-full bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-200">Delete</button>`;
      list.appendChild(li);
    });
    list.querySelectorAll('.wo-del').forEach(b => b.onclick = () => deleteWorkout(b.dataset.id));
  }

  // Chart — 7-day duration totals
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const key = daysAgo(i);
    const sum = all.filter(w => w.date === key).reduce((s, w) => s + w.duration, 0);
    days.push({ key, sum });
  }
  drawWoChart(days);
}

function drawWoChart(days) {
  const ctx = document.getElementById('woChart');
  if (!ctx) return;
  const labels = days.map(d => weekdayLabel(d.key));
  const values = days.map(d => d.sum);
  const color = settings.dark ? '#f29bbf' : '#e86fa0';
  const bg    = settings.dark ? 'rgba(242,155,191,0.5)' : 'rgba(248,200,220,0.8)';
  if (woChart) woChart.destroy();
  woChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: bg,
        borderColor: color,
        borderWidth: 2,
        borderRadius: 10
      }]
    },
    options: chartBaseOpts('min')
  });
}

document.getElementById('woAdd').addEventListener('click', () => {
  const duration = parseInt(document.getElementById('woDuration').value, 10);
  const notes = document.getElementById('woNotes').value.trim();
  if (!duration || duration <= 0) return toast('Enter duration');
  const all = store.get(KEYS.workouts, []);
  all.push({
    id: crypto.randomUUID(),
    date: todayKey(),
    ts: Date.now(),
    type: selectedWoType,
    duration,
    notes
  });
  store.set(KEYS.workouts, all);
  document.getElementById('woDuration').value = '';
  document.getElementById('woNotes').value = '';
  toast('Workout saved 🌸');
  checkAchievements();
  renderWorkout(); renderDashboard();
});

function deleteWorkout(id) {
  const all = store.get(KEYS.workouts, []).filter(w => w.id !== id);
  store.set(KEYS.workouts, all);
  renderWorkout(); renderDashboard(); toast('Deleted');
}

function calcStreak() {
  const all = store.get(KEYS.workouts, []);
  if (all.length === 0) return 0;
  const dates = new Set(all.map(w => w.date));
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    if (dates.has(daysAgo(i))) streak++;
    else if (i === 0) continue; // allow today rest
    else break;
  }
  return streak;
}

/* =========================================================
   STEPS
   ========================================================= */
let stepChart;
function renderSteps() {
  const all = store.get(KEYS.steps, []);
  const today = todayKey();
  const todayEntry = all.find(s => s.date === today);
  const count = todayEntry?.count || 0;

  document.getElementById('stepToday').textContent = count.toLocaleString();
  document.getElementById('stepGoal').textContent = settings.stepGoal.toLocaleString();
  const pct = Math.min(100, Math.round((count / settings.stepGoal) * 100));
  document.getElementById('stepBar').style.width = pct + '%';

  // Chart — last 7 days
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const key = daysAgo(i);
    const e = all.find(s => s.date === key);
    days.push({ key, count: e?.count || 0 });
  }
  drawStepChart(days);
}

function drawStepChart(days) {
  const ctx = document.getElementById('stepChart');
  if (!ctx) return;
  const labels = days.map(d => weekdayLabel(d.key));
  const values = days.map(d => d.count);
  const color = settings.dark ? '#f29bbf' : '#e86fa0';
  const bg    = settings.dark ? 'rgba(242,155,191,0.5)' : 'rgba(248,200,220,0.8)';
  if (stepChart) stepChart.destroy();
  stepChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: bg,
        borderColor: color,
        borderWidth: 2,
        borderRadius: 10
      }]
    },
    options: chartBaseOpts('steps')
  });
}

document.getElementById('stepAdd').addEventListener('click', () => {
  const v = parseInt(document.getElementById('stepInput').value, 10);
  if (!v || v < 0) return toast('Enter steps');
  const all = store.get(KEYS.steps, []);
  const today = todayKey();
  const existing = all.find(s => s.date === today);
  if (existing) existing.count = v;
  else all.push({ id: crypto.randomUUID(), date: today, count: v });
  store.set(KEYS.steps, all);
  document.getElementById('stepInput').value = '';
  toast('Steps saved 👟');
  checkAchievements();
  renderSteps(); renderDashboard();
});

document.getElementById('stepGoalBtn').addEventListener('click', () => {
  openModal('Edit step goal',
    `<input id="mStepGoal" type="number" value="${settings.stepGoal}"
       class="w-full rounded-2xl px-4 py-3 bg-mochi-50 dark:bg-mochi-dark2 border border-mochi-200 dark:border-mochi-700/40 focus:outline-none" />`,
    () => {
      const v = parseInt(document.getElementById('mStepGoal').value, 10);
      if (v > 0) { settings.stepGoal = v; store.set(KEYS.settings, settings); renderSteps(); renderDashboard(); toast('Goal updated'); }
    });
});

/* =========================================================
   BMI
   ========================================================= */
document.getElementById('bmiCalc').addEventListener('click', () => {
  const h = parseFloat(document.getElementById('bmiHeight').value);
  const w = parseFloat(document.getElementById('bmiWeight').value);
  if (!h || !w) return toast('Enter height & weight');
  const bmi = w / Math.pow(h / 100, 2);
  let cat = 'Normal', emoji = '🌸';
  if (bmi < 18.5) { cat = 'Underweight'; emoji = '🌱'; }
  else if (bmi < 25) { cat = 'Normal'; emoji = '🌸'; }
  else if (bmi < 30) { cat = 'Overweight'; emoji = '🌼'; }
  else { cat = 'Obese'; emoji = '🌷'; }
  document.getElementById('bmiResult').innerHTML = `
    <p class="text-3xl font-bold">${bmi.toFixed(1)} ${emoji}</p>
    <p class="opacity-70">${cat}</p>`;
  const all = store.get(KEYS.bmi, []);
  all.push({ id: crypto.randomUUID(), date: todayKey(), height: h, weight: w, bmi: +bmi.toFixed(1) });
  store.set(KEYS.bmi, all);
});

/* =========================================================
   DASHBOARD
   ========================================================= */
function renderDashboard() {
  const weights  = store.get(KEYS.weights, []);
  const calories = store.get(KEYS.calories, []);
  const workouts = store.get(KEYS.workouts, []);
  const steps    = store.get(KEYS.steps, []);
  const today    = todayKey();

  // Today cards
  const lastWeight = weights.sort((a, b) => a.date.localeCompare(b.date)).slice(-1)[0];
  document.getElementById('cardWeight').textContent = lastWeight ? lastWeight.kg.toFixed(1) : '—';
  document.getElementById('cardWeightSub').textContent = lastWeight ? `${fmtShortDate(lastWeight.date)} · kg` : 'No entry yet';

  const todayCal = calories.filter(c => c.date === today).reduce((s, c) => s + c.kcal, 0);
  document.getElementById('cardCalories').textContent = todayCal;
  document.getElementById('cardCaloriesSub').textContent = `of ${settings.calGoal} kcal`;

  const todaySteps = steps.find(s => s.date === today)?.count || 0;
  document.getElementById('cardSteps').textContent = todaySteps.toLocaleString();
  document.getElementById('cardStepsSub').textContent = `of ${settings.stepGoal.toLocaleString()}`;

  const todayWo = workouts.filter(w => w.date === today).reduce((s, w) => s + w.duration, 0);
  document.getElementById('cardWorkout').textContent = todayWo + 'm';
  document.getElementById('cardWorkoutSub').textContent = workouts.some(w => w.date === today) ? 'done today' : 'rest day';

  // Ring — weighted completion across 3 goals (calories in range, steps, workout >= 20)
  const calPct  = Math.min(1, todayCal / settings.calGoal);
  const stepPct = Math.min(1, todaySteps / settings.stepGoal);
  const woPct   = Math.min(1, todayWo / 20);
  const overall = Math.round(((calPct + stepPct + woPct) / 3) * 100);
  const ring = document.getElementById('dashRing');
  const C = 2 * Math.PI * 42;
  ring.style.strokeDasharray = C;
  ring.style.strokeDashoffset = C - (C * overall / 100);
  document.getElementById('dashRingPct').textContent = overall + '%';

  // Message
  const msg = overall >= 90 ? "You're glowing today ✨" :
              overall >= 60 ? "Lovely progress 💗" :
              overall >= 30 ? "Keep it soft & steady 🌸" :
                              "Small steps count 💕";
  document.getElementById('dashTitle').textContent = msg;
  document.getElementById('dashMessage').textContent = generateMotivation();

  // Insights
  renderInsights();

  // Streak
  const streak = calcStreak();
  document.getElementById('streakCount').textContent = streak + (streak === 1 ? ' day' : ' days');
  document.getElementById('streakEmoji').textContent =
    streak >= 30 ? '🌷' : streak >= 14 ? '🌹' : streak >= 7 ? '🌸' : streak >= 3 ? '🌼' : '🌱';
}

function renderInsights() {
  const ul = document.getElementById('insightsList');
  const insights = computeInsights();
  if (insights.length === 0) {
    ul.innerHTML = `<li class="opacity-60">Log data to see insights ✨</li>`;
    return;
  }
  ul.innerHTML = insights.map(i => `
    <li class="flex items-start gap-2">
      <span>${i.emoji}</span>
      <span>${i.text}</span>
    </li>
  `).join('');
}

function computeInsights() {
  const out = [];
  const calories = store.get(KEYS.calories, []);
  const steps    = store.get(KEYS.steps, []);
  const weights  = store.get(KEYS.weights, []).sort((a, b) => a.date.localeCompare(b.date));
  const workouts = store.get(KEYS.workouts, []);

  const now = Date.now();
  const week1Start = now - 7 * 864e5;
  const week2Start = now - 14 * 864e5;
  const inRange = (ts, a, b) => ts >= a && ts < b;

  // Steps compare
  const s1 = steps.filter(s => new Date(s.date).getTime() >= week1Start).reduce((s, x) => s + x.count, 0);
  const s2 = steps.filter(s => inRange(new Date(s.date).getTime(), week2Start, week1Start)).reduce((s, x) => s + x.count, 0);
  if (s1 > 0 || s2 > 0) {
    if (s1 > s2 * 1.05) out.push({ emoji: '👟', text: `You walked more than last week (+${Math.round(((s1 - s2) / Math.max(s2,1)) * 100)}%)` });
    else if (s2 > s1 * 1.05 && s2 > 0) out.push({ emoji: '🌿', text: `Fewer steps than last week — gentle walk today?` });
  }

  // Calories vs goal (7d avg)
  const last7Cal = calories.filter(c => new Date(c.date).getTime() >= week1Start);
  const byDay = {};
  last7Cal.forEach(c => { byDay[c.date] = (byDay[c.date] || 0) + c.kcal; });
  const daysWithData = Object.keys(byDay).length;
  if (daysWithData > 0) {
    const avgCal = Object.values(byDay).reduce((s, x) => s + x, 0) / daysWithData;
    if (avgCal > settings.calGoal * 1.1) out.push({ emoji: '🍓', text: 'Calories are above your goal this week' });
    else if (avgCal < settings.calGoal * 0.7) out.push({ emoji: '🌸', text: 'You might be eating a bit low — listen to your body' });
    else out.push({ emoji: '✨', text: `Calories are balanced (avg ${Math.round(avgCal)} kcal)` });
  }

  // Weight trend
  if (weights.length >= 3) {
    const recent = weights.slice(-5);
    const first = recent[0].kg, last = recent[recent.length - 1].kg;
    const diff = last - first;
    if (diff < -0.2) out.push({ emoji: '📉', text: 'Weight trending down' });
    else if (diff > 0.2) out.push({ emoji: '📈', text: 'Weight trending up' });
    else out.push({ emoji: '💗', text: 'Weight is staying stable' });
  }

  // Workout freq
  const wo1 = workouts.filter(w => w.ts >= week1Start).length;
  const wo2 = workouts.filter(w => inRange(w.ts, week2Start, week1Start)).length;
  if (wo1 + wo2 > 0) {
    if (wo1 > wo2) out.push({ emoji: '🌟', text: `More workouts this week (${wo1} vs ${wo2})` });
    else if (wo1 === 0) out.push({ emoji: '🌱', text: 'No workouts yet this week — a 10-min stretch counts' });
  }

  return out.slice(0, 4);
}

/* =========================================================
   MOTIVATION
   ========================================================= */
const MOTIVATION = [
  "Small, soft steps — always enough.",
  "You're doing more than you think 💗",
  "Kindness to your body is discipline too.",
  "Progress is quiet. Keep going.",
  "Your future self is rooting for you 🌸",
  "One glass of water. One deep breath.",
  "Soft, steady, strong. That's the vibe.",
  "Rest is part of the work, too.",
  "Today doesn't need to be perfect ✨",
  "You showed up. That's the win."
];
function generateMotivation() {
  const idx = new Date().getDate() % MOTIVATION.length;
  return MOTIVATION[idx];
}

/* =========================================================
   ACHIEVEMENTS
   ========================================================= */
function checkAchievements() {
  const streak = calcStreak();
  const steps = store.get(KEYS.steps, []);
  const todaySteps = steps.find(s => s.date === todayKey())?.count || 0;

  let achievement = null;
  if (streak === 7)  achievement = '7-day streak! 🌸';
  else if (streak === 30) achievement = '30-day streak! 🌷';
  else if (todaySteps >= settings.stepGoal && (!settings.lastAchievement || settings.lastAchievement.date !== todayKey() || settings.lastAchievement.kind !== 'step-goal')) {
    achievement = 'Step goal reached! 👟✨';
    settings.lastAchievement = { kind: 'step-goal', date: todayKey() };
    store.set(KEYS.settings, settings);
  }
  if (achievement) toast(achievement);
}

/* =========================================================
   CHART OPTIONS
   ========================================================= */
function chartBaseOpts(unit = '') {
  const gridColor = settings.dark ? 'rgba(255,255,255,0.06)' : 'rgba(232,111,160,0.08)';
  const textColor = settings.dark ? '#fdd0e4' : '#95406a';
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 800, easing: 'easeOutCubic' },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#281822',
        titleColor: '#fff',
        bodyColor: '#fff',
        padding: 10,
        borderRadius: 10,
        callbacks: {
          label: (ctx) => ` ${ctx.parsed.y} ${unit}`
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: textColor, font: { size: 11 } }
      },
      y: {
        grid: { color: gridColor, drawBorder: false },
        ticks: { color: textColor, font: { size: 11 } },
        beginAtZero: true
      }
    }
  };
}

function renderAllCharts() {
  const active = document.querySelector('.screen.active')?.id;
  if (active === 'screen-weight')   drawWeightChart(store.get(KEYS.weights, []).sort((a,b)=>a.date.localeCompare(b.date)));
  if (active === 'screen-calories') renderCalories();
  if (active === 'screen-workout')  renderWorkout();
  if (active === 'screen-steps')    renderSteps();
}

/* =========================================================
   UTIL
   ========================================================= */
const capitalize = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/* =========================================================
   SERVICE WORKER
   ========================================================= */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  });
}

/* =========================================================
   INIT
   ========================================================= */
setGreeting();
applyDark();
renderDashboard();
// First visit welcome
if (!localStorage.getItem('mf.welcomed')) {
  setTimeout(() => toast('Welcome to MochiFit 🌸'), 400);
  localStorage.setItem('mf.welcomed', '1');
}
